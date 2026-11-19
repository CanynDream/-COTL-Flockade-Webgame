import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { P2PRoomRegistry } from "./p2p-rooms.js";
import { RoomRegistry } from "./rooms.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");
const PUBLIC_ROOT = path.join(PROJECT_ROOT, "public");
const SHARED_ROOT = path.join(PROJECT_ROOT, "shared");
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";
const PUBLIC_URL = (process.env.PUBLIC_URL || "").replace(/\/+$/, "");
const rooms = new RoomRegistry();
const p2pRooms = new P2PRoomRegistry();
const DEFAULT_ICE_SERVERS = [
  {
    urls: [
      "stun:stun.l.google.com:19302",
      "stun:stun1.l.google.com:19302",
    ],
  },
];

function iceServers() {
  if (!process.env.P2P_ICE_SERVERS) return DEFAULT_ICE_SERVERS;
  try {
    const configured = JSON.parse(process.env.P2P_ICE_SERVERS);
    return Array.isArray(configured) ? configured : DEFAULT_ICE_SERVERS;
  } catch {
    return DEFAULT_ICE_SERVERS;
  }
}

const MIME = {
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".otf": "font/otf",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

function sendJson(response, status, value) {
  const body = JSON.stringify(value);
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Length": Buffer.byteLength(body),
  });
  response.end(body);
}

function sendError(response, status, message) {
  sendJson(response, status, { error: message });
}

async function readJson(request) {
  const chunks = [];
  for await (const chunk of request) {
    chunks.push(chunk);
    if (Buffer.concat(chunks).length > 64 * 1024) {
      throw new Error("请求体过大。");
    }
  }
  if (chunks.length === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function localInterfaces() {
  const interfaces = [];
  for (const [name, entries] of Object.entries(os.networkInterfaces())) {
    for (const entry of entries ?? []) {
      if (entry.family !== "IPv4" || entry.internal || entry.address.startsWith("169.254.")) {
        continue;
      }
      const lowerName = name.toLowerCase();
      const virtualPenalty =
        /vethernet|vmware|virtualbox|hyper-v|wsl|tailscale|zerotier|wintun|openvpn|tap|tun|vpn/.test(
          lowerName,
        )
          ? 100
          : 0;
      const wiredPenalty = /wi-?fi|wlan|wireless/.test(lowerName) ? 0 : 8;
      const privateBonus = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(
        entry.address,
      )
        ? 0
        : 30;
      interfaces.push({
        name,
        address: entry.address,
        score: virtualPenalty + wiredPenalty + privateBonus,
      });
    }
  }
  return interfaces.sort(
    (left, right) => left.score - right.score || left.address.localeCompare(right.address),
  );
}

function localAddresses() {
  return localInterfaces().map((entry) => entry.address);
}

function shareBaseFor(request) {
  if (PUBLIC_URL) return PUBLIC_URL;
  const forwardedProto = request.headers["x-forwarded-proto"];
  const protocol = forwardedProto ? String(forwardedProto).split(",")[0] : "http";
  const hostHeader = request.headers.host || `localhost:${PORT}`;
  const hostname = hostHeader.replace(/:\d+$/, "");
  if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1") {
    const lan = localAddresses()[0];
    if (lan) return `${protocol}://${lan}:${PORT}`;
  }
  return `${protocol}://${hostHeader}`;
}

async function handleApi(request, response, pathname, url) {
  if (request.method === "GET" && pathname === "/api/health") {
    return sendJson(response, 200, { ok: true });
  }
  if (request.method === "GET" && pathname === "/api/info") {
    return sendJson(response, 200, {
      shareBase: shareBaseFor(request),
      lanUrls: localAddresses().map((address) => `http://${address}:${PORT}`),
      lanInterfaces: localInterfaces(),
      port: PORT,
    });
  }
  if (request.method === "POST" && pathname === "/api/rooms") {
    const body = await readJson(request);
    const mode = body.mode === "hard" ? "hard" : "standard";
    const name = String(body.name || "").slice(0, 24) || "Lamb";
    const { room, token, side } = rooms.create(mode, name);
    return sendJson(response, 201, {
      roomId: room.id,
      token,
      side,
      mode: room.mode,
      closeAt: room.closeAt,
      shareBase: shareBaseFor(request),
      lanUrls: localAddresses().map((address) => `http://${address}:${PORT}`),
    });
  }

  if (request.method === "POST" && pathname === "/api/p2p/rooms") {
    const body = await readJson(request);
    const mode = body.mode === "hard" ? "hard" : "standard";
    const name = String(body.name || "").slice(0, 24) || "Lamb";
    const { room, token, side, inviteKey } = p2pRooms.create(mode, name);
    return sendJson(response, 201, {
      roomId: room.id,
      token,
      inviteKey,
      side,
      mode: room.mode,
      closeAt: room.closeAt,
      shareBase: shareBaseFor(request),
      lanUrls: localAddresses().map((address) => `http://${address}:${PORT}`),
      iceServers: iceServers(),
    });
  }

  const p2pMatch = pathname.match(
    /^\/api\/p2p\/rooms\/([A-Za-z0-9]+)(?:\/(join|events|signal|close))?$/,
  );
  if (p2pMatch) {
    const [, id, action] = p2pMatch;
    if (request.method === "POST" && action === "join") {
      const body = await readJson(request);
      const result = p2pRooms.join(
        id,
        String(body.name || "").slice(0, 24) || "Goat",
        body.token || null,
        body.key || null,
      );
      if (result.error) return sendError(response, result.status, result.error);
      return sendJson(response, 200, {
        roomId: result.room.id,
        token: result.token,
        side: result.side,
        mode: result.room.mode,
        closeAt: result.room.closeAt,
        shareBase: shareBaseFor(request),
        lanUrls: localAddresses().map((address) => `http://${address}:${PORT}`),
        iceServers: iceServers(),
        players: p2pRooms.serialize(result.room).players,
        inviteKey: result.room.inviteKey,
      });
    }
    if (request.method === "GET" && action === "events") {
      const requestedToken = url.searchParams.get("token");
      const result = p2pRooms.attachStream(id, requestedToken, response);
      if (result.error) return sendError(response, result.status, result.error);
      return true;
    }
    if (request.method === "POST" && action === "signal") {
      const body = await readJson(request);
      const result = p2pRooms.signal(id, body.token, body.payload);
      if (result.error) return sendError(response, result.status, result.error);
      return sendJson(response, 200, { ok: true });
    }
    if (request.method === "POST" && action === "close") {
      const body = await readJson(request);
      const result = p2pRooms.closeByToken(id, body.token);
      if (result.error) return sendError(response, result.status, result.error);
      return sendJson(response, 200, { ok: true });
    }
    return sendError(response, 405, "不支持的请求方法。");
  }

  const match = pathname.match(/^\/api\/rooms\/([A-Za-z0-9]+)(?:\/(join|events|action|close))?$/);
  if (!match) return false;
  const [, id, action] = match;
  if (request.method === "POST" && action === "join") {
    const body = await readJson(request);
    const result = rooms.join(
      id,
      String(body.name || "").slice(0, 24) || "Goat",
      body.token || null,
    );
    if (result.error) return sendError(response, result.status, result.error);
    return sendJson(response, 200, {
      roomId: result.room.id,
      token: result.token,
      side: result.side,
      mode: result.room.mode,
      closeAt: result.room.closeAt,
      shareBase: shareBaseFor(request),
      lanUrls: localAddresses().map((address) => `http://${address}:${PORT}`),
    });
  }
  if (request.method === "GET" && action === "events") {
    const requestedToken = url.searchParams.get("token");
    const result = rooms.attachStream(id, requestedToken, response);
    if (result.error) return sendError(response, result.status, result.error);
    return true;
  }
  if (request.method === "POST" && action === "action") {
    const body = await readJson(request);
    const result = rooms.action(id, body.token, body.action);
    if (result.error) return sendError(response, result.status, result.error);
    return sendJson(response, 200, { ok: true });
  }
  if (request.method === "POST" && action === "close") {
    const body = await readJson(request);
    const result = rooms.closeByToken(id, body.token);
    if (result.error) return sendError(response, result.status, result.error);
    return sendJson(response, 200, { ok: true });
  }
  return sendError(response, 405, "不支持的请求方法。");
}

function safeStaticPath(root, relative) {
  const decoded = decodeURIComponent(relative).replaceAll("\\", "/");
  const normalized = path.posix.normalize(`/${decoded}`).replace(/^\/+/, "");
  const absolute = path.resolve(root, normalized);
  return absolute.startsWith(root + path.sep) || absolute === root ? absolute : null;
}

function serveStatic(response, pathname) {
  let root = PUBLIC_ROOT;
  let relative = pathname === "/" ? "index.html" : pathname.slice(1);
  if (pathname.startsWith("/shared/")) {
    root = SHARED_ROOT;
    relative = pathname.slice("/shared/".length);
  }
  let absolute = safeStaticPath(root, relative);
  if (!absolute) return sendError(response, 403, "禁止访问。");
  if (fs.existsSync(absolute) && fs.statSync(absolute).isDirectory()) {
    absolute = path.join(absolute, "index.html");
  }
  if (!fs.existsSync(absolute) || !fs.statSync(absolute).isFile()) {
    if (!path.extname(absolute)) {
      absolute = path.join(PUBLIC_ROOT, "index.html");
    } else {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return response.end("Not found");
    }
  }
  const extension = path.extname(absolute).toLowerCase();
  const isColorizedBlessing = relative.startsWith(
    "assets/ui/blessings/display/",
  );
  response.writeHead(200, {
    "Content-Type": MIME[extension] || "application/octet-stream",
    "Cache-Control": isColorizedBlessing
      ? "no-cache"
      : [".html", ".js", ".css"].includes(extension)
      ? "no-cache"
      : "public, max-age=3600",
  });
  fs.createReadStream(absolute).pipe(response);
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
  try {
    if (url.pathname.startsWith("/api/")) {
      const handled = await handleApi(request, response, url.pathname, url);
      if (handled === false) sendError(response, 404, "接口不存在。");
      return;
    }
    if (url.pathname === "/favicon.ico") {
      response.writeHead(204);
      return response.end();
    }
    serveStatic(response, url.pathname);
  } catch (error) {
    if (!response.headersSent) {
      sendError(response, 500, error instanceof Error ? error.message : "服务器错误。");
    } else {
      response.end();
    }
  }
});

setInterval(() => rooms.prune(), 1000).unref();
setInterval(() => p2pRooms.prune(), 1000).unref();

server.listen(PORT, HOST, () => {
  const urls = localAddresses().map((address) => `http://${address}:${PORT}`);
  console.log(`Flockade Webgame running at http://localhost:${PORT}`);
  for (const url of urls) console.log(`LAN share URL: ${url}`);
});

export { p2pRooms, server, rooms };
