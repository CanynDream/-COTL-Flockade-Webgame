import crypto from "node:crypto";
import { createGame } from "../shared/game-core.js";

const ROOM_TTL_MS = 3 * 60 * 1000;
const CLOSED_RETENTION_MS = 30 * 1000;
const AUTO_ADVANCE_MS = 32000;

function token() {
  return crypto.randomBytes(18).toString("base64url");
}

function roomId() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(6);
  return [...bytes].map((byte) => alphabet[byte % alphabet.length]).join("");
}

export class RoomRegistry {
  constructor(options = {}) {
    this.rooms = new Map();
    this.now = options.now ?? (() => Date.now());
    this.autoAdvanceMs = options.autoAdvanceMs ?? AUTO_ADVANCE_MS;
    this.closedRetentionMs = options.closedRetentionMs ?? CLOSED_RETENTION_MS;
    this.onRoomClosed = options.onRoomClosed ?? (() => {});
  }

  create(mode = "standard", name = "Lamb") {
    let id = roomId();
    while (this.rooms.has(id)) id = roomId();
    const now = this.now();
    const hostToken = token();
    const room = {
      id,
      mode,
      status: "waiting",
      createdAt: now,
      updatedAt: now,
      closeAt: now + ROOM_TTL_MS,
      slots: {
        p1: { token: hostToken, name: name || "Lamb", connected: false },
        p2: null,
      },
      game: null,
      eventStreams: new Map(),
      advanceTimer: null,
      closeTimer: null,
    };
    this.rooms.set(id, room);
    this.scheduleClose(room);
    return { room, token: hostToken, side: "p1" };
  }

  join(id, name = "Goat", existingToken = null) {
    const room = this.get(id);
    if (!room) return { error: "房间不存在或已经关闭。", status: 404 };
    if (room.status === "closed") return { error: "房间已经关闭。", status: 410 };
    const slots = Object.entries(room.slots);
    const existing = slots.find(([, slot]) => slot?.token === existingToken);
    if (existing) {
      const [side, slot] = existing;
      if (name) slot.name = name;
      this.touch(room);
      this.maybeStartGame(room);
      return { room, token: existingToken, side };
    }
    if (!room.slots.p2) {
      const guestToken = token();
      room.slots.p2 = {
        token: guestToken,
        name: name || "Goat",
        connected: false,
      };
      this.touch(room);
      this.maybeStartGame(room);
      return { room, token: guestToken, side: "p2" };
    }
    return { error: "房间已满。", status: 409 };
  }

  get(id) {
    return this.rooms.get(String(id || "").toUpperCase()) ?? null;
  }

  tokenContext(id, requestedToken) {
    const room = this.get(id);
    if (!room) return { error: "房间不存在或已经关闭。", status: 404 };
    if (room.status === "closed") return { error: "房间已经关闭。", status: 410 };
    const entry = Object.entries(room.slots).find(([, slot]) => slot?.token === requestedToken);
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
    this.maybeStartGame(room);
    this.broadcast(room);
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
      if (room.status === "playing" || room.status === "waiting") {
        this.beginCloseCountdown(room);
      }
      this.broadcast(room);
    });
    return { room, side };
  }

  maybeStartGame(room) {
    if (
      room.game ||
      !room.slots.p2 ||
      !room.slots.p1.connected ||
      !room.slots.p2.connected ||
      room.status === "closed"
    ) {
      return;
    }
    room.game = createGame({
      mode: room.mode,
      players: {
        p1: {
          id: "p1",
          name: room.slots.p1.name || "Lamb",
          avatar: "lamb",
        },
        p2: {
          id: "p2",
          name: room.slots.p2.name || "Goat",
          avatar: "goat",
        },
      },
    });
    room.status = "playing";
    room.closeAt = null;
    this.clearCloseTimer(room);
    this.scheduleAdvance(room);
    this.touch(room);
  }

  action(id, requestedToken, action) {
    const context = this.tokenContext(id, requestedToken);
    if (context.error) return context;
    const { room, side } = context;
    if (!room.game) return { error: "对局尚未开始。", status: 409 };
    if (room.game.phase === "game-over") return { error: "对局已经结束。", status: 409 };
    try {
      if (action?.type === "place") {
        room.game.place(side, action.choiceUid, action.tileSide, Number(action.index));
      } else if (action?.type === "forfeit") {
        room.game.forfeit(side);
      } else {
        return { error: "未知操作。", status: 400 };
      }
    } catch (error) {
      return { error: error.message || "操作无效。", status: 409 };
    }
    this.touch(room);
    this.scheduleAdvance(room);
    this.broadcast(room);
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

  scheduleAdvance(room) {
    if (room.advanceTimer) {
      clearTimeout(room.advanceTimer);
      room.advanceTimer = null;
    }
    if (room.game?.phase !== "round-result") return;
    room.advanceTimer = setTimeout(() => {
      room.advanceTimer = null;
      if (room.status === "closed" || room.game?.phase !== "round-result") return;
      if (this.connectedCount(room) < 2) return;
      room.game.advanceRound();
      this.touch(room);
      this.scheduleAdvance(room);
      this.broadcast(room);
    }, this.autoAdvanceMs);
    room.advanceTimer.unref?.();
  }

  beginCloseCountdown(room) {
    if (room.status === "closed") return;
    const now = this.now();
    const proposed = now + ROOM_TTL_MS;
    if (!room.closeAt || proposed < room.closeAt) room.closeAt = proposed;
    this.scheduleClose(room);
  }

  scheduleClose(room) {
    this.clearCloseTimer(room);
    if (!room.closeAt || room.status === "closed") return;
    const delay = Math.max(0, room.closeAt - this.now());
    room.closeTimer = setTimeout(() => this.prune(), Math.min(delay + 20, 2 ** 31 - 1));
    room.closeTimer.unref?.();
  }

  clearCloseTimer(room) {
    if (room.closeTimer) {
      clearTimeout(room.closeTimer);
      room.closeTimer = null;
    }
  }

  connectedCount(room) {
    return Object.values(room.slots).filter((slot) => slot?.connected).length;
  }

  touch(room) {
    const now = this.now();
    room.updatedAt = now;
    if (this.connectedCount(room) >= 2 && room.game) {
      room.closeAt = null;
      this.clearCloseTimer(room);
    } else if (room.status === "waiting" && !room.closeAt) {
      room.closeAt = now + ROOM_TTL_MS;
      this.scheduleClose(room);
    }
  }

  close(room, reason = "expired") {
    if (room.status === "closed") return;
    room.status = "closed";
    room.closedReason = reason;
    room.closedAt = this.now();
    room.closeAt = null;
    this.clearCloseTimer(room);
    if (room.advanceTimer) {
      clearTimeout(room.advanceTimer);
      room.advanceTimer = null;
    }
    this.broadcast(room, "closed");
    for (const stream of room.eventStreams.values()) {
      try {
        stream.end();
      } catch {
        // The socket may already be gone.
      }
    }
    room.eventStreams.clear();
    this.onRoomClosed(room);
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

  serialize(room, side) {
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
      game: room.game ? room.game.snapshotFor(side) : null,
    };
  }

  broadcast(room, eventName = "room") {
    for (const [side, stream] of room.eventStreams.entries()) {
      try {
        stream.write(`event: ${eventName}\n`);
        stream.write(`data: ${JSON.stringify(this.serialize(room, side))}\n\n`);
      } catch {
        // A dropped stream is cleaned up by its close handler.
      }
    }
  }
}

export { ROOM_TTL_MS };
