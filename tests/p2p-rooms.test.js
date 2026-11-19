import test from "node:test";
import assert from "node:assert/strict";
import { P2PRoomRegistry, ROOM_TTL_MS } from "../server/p2p-rooms.js";

function makeStream() {
  const handlers = {};
  const writes = [];
  return {
    handlers,
    writes,
    writeHead() {},
    write(chunk) {
      writes.push(String(chunk));
    },
    end() {},
    on(event, callback) {
      handlers[event] = callback;
    },
  };
}

test("P2P rooms provide a three-minute signaling window", () => {
  let now = 1000;
  const registry = new P2PRoomRegistry({ now: () => now });
  const { room } = registry.create("standard");
  assert.equal(room.closeAt, now + ROOM_TTL_MS);
  registry.close(room, "test-cleanup");
});

test("the second player joins by opening the link without a token", () => {
  const registry = new P2PRoomRegistry({ now: () => 1000 });
  const created = registry.create("standard", "Lamb");
  const wrongKey = registry.join(created.room.id, "Intruder", null, "wrong");
  assert.equal(wrongKey.status, 403);
  const joined = registry.join(created.room.id, "Goat", null, created.inviteKey);
  assert.equal(joined.side, "p2");
  assert.equal(joined.room.slots.p2.name, "Goat");
  assert.equal("inviteKey" in registry.serialize(joined.room), false);
  assert.equal(
    registry.join(created.room.id, "Third", null, created.inviteKey).status,
    409,
  );
  registry.close(created.room, "test-cleanup");
});

test("two signaling streams make the room ready without creating server game state", () => {
  const registry = new P2PRoomRegistry({ now: () => 1000 });
  const created = registry.create("hard");
  const joined = registry.join(created.room.id, "Goat", null, created.inviteKey);
  registry.attachStream(created.room.id, created.token, makeStream());
  registry.attachStream(created.room.id, joined.token, makeStream());
  assert.equal(created.room.status, "ready");
  assert.equal(created.room.closeAt, null);
  assert.equal("game" in created.room, false);
  registry.close(created.room, "test-cleanup");
});

test("host signaling is forwarded only to the guest", () => {
  const registry = new P2PRoomRegistry({ now: () => 1000 });
  const created = registry.create("standard");
  const joined = registry.join(created.room.id, "Goat", null, created.inviteKey);
  const hostStream = makeStream();
  const guestStream = makeStream();
  registry.attachStream(created.room.id, created.token, hostStream);
  registry.attachStream(created.room.id, joined.token, guestStream);
  const result = registry.signal(created.room.id, created.token, {
    type: "description",
    description: { type: "offer", sdp: "v=0\r\n" },
  });
  assert.equal(result.side, "p1");
  assert.match(guestStream.writes.join(""), /event: signal/);
  assert.match(guestStream.writes.join(""), /"type":"offer"/);
  assert.doesNotMatch(hostStream.writes.join(""), /"type":"offer"/);
  registry.close(created.room, "test-cleanup");
});

test("invalid signaling payloads and disconnected targets are rejected", () => {
  const registry = new P2PRoomRegistry({ now: () => 1000 });
  const created = registry.create("standard");
  const joined = registry.join(created.room.id, "Goat", null, created.inviteKey);
  registry.attachStream(created.room.id, created.token, makeStream());
  assert.equal(
    registry.signal(created.room.id, created.token, {
      type: "description",
      description: { type: "offer", sdp: "v=0" },
    }).status,
    409,
  );
  registry.attachStream(created.room.id, joined.token, makeStream());
  assert.equal(
    registry.signal(created.room.id, created.token, {
      type: "unknown",
    }).status,
    400,
  );
  registry.close(created.room, "test-cleanup");
});

test("a signaling disconnect restarts room retention", () => {
  let now = 1000;
  const registry = new P2PRoomRegistry({ now: () => now });
  const created = registry.create("standard");
  const joined = registry.join(created.room.id, "Goat", null, created.inviteKey);
  const hostStream = makeStream();
  const guestStream = makeStream();
  registry.attachStream(created.room.id, created.token, hostStream);
  registry.attachStream(created.room.id, joined.token, guestStream);
  now = 5000;
  guestStream.handlers.close();
  assert.equal(created.room.status, "waiting");
  assert.equal(created.room.closeAt, now + ROOM_TTL_MS);
  registry.close(created.room, "test-cleanup");
});
