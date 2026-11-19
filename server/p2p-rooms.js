import crypto from "node:crypto";

const ROOM_TTL_MS = 3 * 60 * 1000;
const CLOSED_RETENTION_MS = 30 * 1000;

function token() {
  return crypto.randomBytes(18).toString("base64url");
}

function roomId() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(6);
  return [...bytes].map((byte) => alphabet[byte % alphabet.length]).join("");
}

export class P2PRoomRegistry {
  constructor(options = {}) {
    this.rooms = new Map();
    this.now = options.now ?? (() => Date.now());
    this.closedRetentionMs = options.closedRetentionMs ?? CLOSED_RETENTION_MS;
  }

  create(mode = "standard", name = "Lamb") {
    let id = roomId();
    while (this.rooms.has(id)) id = roomId();
    const now = this.now();
    const hostToken = token();
    const inviteKey = token();
    const room = {
      id,
      mode: mode === "hard" ? "hard" : "standard",
      status: "waiting",
      createdAt: now,
      updatedAt: now,
      closeAt: now + ROOM_TTL_MS,
      inviteKey,
      slots: {
        p1: { token: hostToken, name: name || "Lamb", connected: false },
        p2: null,
      },
      eventStreams: new Map(),
      closeTimer: null,
    };
    this.rooms.set(id, room);
    this.scheduleClose(room);
    return { room, token: hostToken, side: "p1", inviteKey };
  }

  join(id, name = "Goat", existingToken = null, inviteKey = null) {
    const room = this.get(id);
    if (!room) return { error: "房间不存在或已经关闭。", status: 404 };
    if (room.status === "closed") return { error: "房间已经关闭。", status: 410 };
    const entries = Object.entries(room.slots);
    const existing = entries.find(([, slot]) => slot?.token === existingToken);
    if (existing) {
      const [side, slot] = existing;
      if (name) slot.name = name;
      this.touch(room);
      return { room, token: existingToken, side };
    }
    if (room.slots.p2) return { error: "房间已满。", status: 409 };
    if (!inviteKey || inviteKey !== room.inviteKey) {
      return { error: "邀请链接密钥无效。", status: 403 };
    }
    const guestToken = token();
    room.slots.p2 = {
      token: guestToken,
      name: name || "Goat",
      connected: false,
    };
    this.touch(room);
    return { room, token: guestToken, side: "p2" };
  }

  get(id) {
    return this.rooms.get(String(id || "").toUpperCase()) ?? null;
  }

  tokenContext(id, requestedToken) {
    const room = this.get(id);
    if (!room) return { error: "房间不存在或已经关闭。", status: 404 };
    if (room.status === "closed") return { error: "房间已经关闭。", status: 410 };
    const entry = Object.entries(room.slots).find(
      ([, slot]) => slot?.token === requestedToken,
    );
    if (!entry) return { error: "房间凭证无效。", status: 403 };
    return { room, side: entry[0], slot: entry[1] };
  }

  attachStream(id, requestedToken, response) {
    const context = this.tokenContext(id, requestedToken);
    if (context.error) return context;
    const { room, side, slot } = context;
    response.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    response.write(": connected\n\n");
    room.eventStreams.set(side, response);
    slot.connected = true;
    this.touch(room);
    this.broadcastRoom(room);

    const keepAlive = setInterval(() => {
      try {
        response.write(": keepalive\n\n");
      } catch {
        clearInterval(keepAlive);
      }
    }, 15000);
    keepAlive.unref?.();
    response.on("close", () => {
      clearInterval(keepAlive);
      if (room.eventStreams.get(side) === response) room.eventStreams.delete(side);
      slot.connected = false;
      this.touch(room);
      this.broadcastRoom(room);
    });
    return { room, side };
  }

  signal(id, requestedToken, payload) {
    const context = this.tokenContext(id, requestedToken);
    if (context.error) return context;
    const { room, side } = context;
    if (room.eventStreams.size < 2) {
      return { error: "另一位玩家尚未连接。", status: 409 };
    }
    if (!this.isValidSignal(payload)) {
      return { error: "无效的联机信令。", status: 400 };
    }
    const targetSide = side === "p1" ? "p2" : "p1";
    const target = room.eventStreams.get(targetSide);
    if (!target) return { error: "另一位玩家尚未连接。", status: 409 };
    this.writeEvent(target, "signal", { from: side, payload });
    this.touch(room);
    return { room, side };
  }

  closeByToken(id, requestedToken) {
    const context = this.tokenContext(id, requestedToken);
    if (context.error) return context;
    if (context.side !== "p1") {
      return { error: "只有房主可以关闭房间。", status: 403 };
    }
    this.close(context.room, "host");
    return { room: context.room, side: context.side };
  }

  isValidSignal(payload) {
    if (!payload || typeof payload !== "object") return false;
    if (payload.type === "description") {
      return (
        (payload.description?.type === "offer" ||
          payload.description?.type === "answer") &&
        typeof payload.description.sdp === "string"
      );
    }
    return (
      payload.type === "candidate" &&
      typeof payload.candidate === "string" &&
      payload.candidate.length < 8192
    );
  }

  connectedCount(room) {
    return Object.values(room.slots).filter((slot) => slot?.connected).length;
  }

  touch(room) {
    const now = this.now();
    room.updatedAt = now;
    if (this.connectedCount(room) >= 2) {
      room.status = "ready";
      room.closeAt = null;
      this.clearCloseTimer(room);
      return;
    }
    if (room.status !== "closed") {
      room.status = "waiting";
      room.closeAt = now + ROOM_TTL_MS;
      this.scheduleClose(room);
    }
  }

  scheduleClose(room) {
    this.clearCloseTimer(room);
    if (!room.closeAt || room.status === "closed") return;
    const delay = Math.max(0, room.closeAt - this.now());
    room.closeTimer = setTimeout(() => this.prune(), Math.min(delay + 20, 2 ** 31 - 1));
    room.closeTimer.unref?.();
  }

  clearCloseTimer(room) {
    if (!room.closeTimer) return;
    clearTimeout(room.closeTimer);
    room.closeTimer = null;
  }

  close(room, reason = "expired") {
    if (room.status === "closed") return;
    room.status = "closed";
    room.closedReason = reason;
    room.closedAt = this.now();
    room.closeAt = null;
    this.clearCloseTimer(room);
    this.broadcastRoom(room, "closed");
    for (const stream of room.eventStreams.values()) {
      try {
        stream.end();
      } catch {
        // The stream may already be closed.
      }
    }
    room.eventStreams.clear();
  }

  prune() {
    const now = this.now();
    for (const room of this.rooms.values()) {
      if (room.status !== "closed" && room.closeAt && room.closeAt <= now) {
        this.close(room, "timer");
      }
      if (
        room.status === "closed" &&
        room.closedAt &&
        room.closedAt + this.closedRetentionMs <= now
      ) {
        this.rooms.delete(room.id);
      }
    }
  }

  serialize(room) {
    return {
      roomId: room.id,
      mode: room.mode,
      status: room.status,
      closeAt: room.closeAt,
      closedReason: room.closedReason ?? null,
      connectedCount: this.connectedCount(room),
      players: {
        p1: room.slots.p1
          ? { name: room.slots.p1.name, connected: room.slots.p1.connected }
          : null,
        p2: room.slots.p2
          ? { name: room.slots.p2.name, connected: room.slots.p2.connected }
          : null,
      },
    };
  }

  writeEvent(stream, eventName, value) {
    stream.write(`event: ${eventName}\n`);
    stream.write(`data: ${JSON.stringify(value)}\n\n`);
  }

  broadcastRoom(room, eventName = "room") {
    const value = this.serialize(room);
    for (const stream of room.eventStreams.values()) {
      try {
        this.writeEvent(stream, eventName, value);
      } catch {
        // A dropped stream is cleaned up by its close handler.
      }
    }
  }
}

export { ROOM_TTL_MS };
