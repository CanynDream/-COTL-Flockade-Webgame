import test from "node:test";
import assert from "node:assert/strict";
import { RoomRegistry, ROOM_TTL_MS } from "../server/rooms.js";

test("new rooms receive a three-minute close deadline", () => {
  let now = 1000;
  const registry = new RoomRegistry({ now: () => now });
  const { room } = registry.create("standard");
  assert.equal(room.closeAt, now + ROOM_TTL_MS);
  registry.close(room, "test-cleanup");
});

test("a second present player starts the authoritative game", () => {
  let now = 1000;
  const registry = new RoomRegistry({ now: () => now });
  const created = registry.create("hard");
  const joined = registry.join(created.room.id, "Goat");
  assert.equal(joined.side, "p2");
  const makeStream = () => ({
    writeHead() {},
    write() {},
    end() {},
    on() {},
  });
  registry.attachStream(created.room.id, created.token, makeStream());
  registry.attachStream(created.room.id, joined.token, makeStream());
  assert.ok(joined.room.game);
  assert.equal(joined.room.status, "playing");
  assert.equal(joined.room.closeAt, null);
  registry.close(joined.room, "test-cleanup");
});

test("a third player cannot join an occupied room", () => {
  const registry = new RoomRegistry({ now: () => 1000 });
  const created = registry.create("standard");
  registry.join(created.room.id, "Goat");
  const third = registry.join(created.room.id, "Another Goat");
  assert.equal(third.status, 409);
  registry.close(created.room, "test-cleanup");
});

test("a disconnect restarts the three-minute retention timer", () => {
  let now = 1000;
  const registry = new RoomRegistry({ now: () => now });
  const created = registry.create("standard");
  const joined = registry.join(created.room.id, "Goat");
  const makeStream = () => {
    const handlers = {};
    return {
      handlers,
      writeHead() {},
      write() {},
      end() {},
      on(event, callback) {
        handlers[event] = callback;
      },
    };
  };
  const hostStream = makeStream();
  const guestStream = makeStream();
  registry.attachStream(created.room.id, created.token, hostStream);
  registry.attachStream(created.room.id, joined.token, guestStream);
  assert.equal(created.room.closeAt, null);
  now = 5000;
  guestStream.handlers.close();
  assert.equal(created.room.closeAt, now + ROOM_TTL_MS);
  registry.close(created.room, "test-cleanup");
});

test("expired waiting rooms close and report a reason", () => {
  let now = 0;
  let closedReason = null;
  const registry = new RoomRegistry({
    now: () => now,
    onRoomClosed: (room) => {
      closedReason = room.closedReason;
    },
  });
  const { room } = registry.create("standard");
  now = ROOM_TTL_MS + 1;
  registry.prune();
  assert.equal(room.status, "closed");
  assert.equal(closedReason, "timer");
});
