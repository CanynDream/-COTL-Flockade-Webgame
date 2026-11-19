import test from "node:test";
import assert from "node:assert/strict";
import { FlockadeGame, categoryMatchup } from "../shared/game-core.js";
import { PIECES, PIECE_BY_ID } from "../shared/pieces.js";

function tile(pieceId, uid = pieceId) {
  const piece = PIECE_BY_ID[pieceId];
  return {
    uid,
    pieceId,
    originalId: pieceId,
    nullified: false,
    ownerAtPlacement: "p1",
    category: piece.category,
    blessing: piece.blessing,
  };
}

function gameWithMode(mode = "standard") {
  const game = new FlockadeGame({
    mode,
    rng: () => 0.25,
    players: {
      p1: { id: "p1", name: "Lamb", avatar: "lamb" },
      p2: { id: "p2", name: "Goat", avatar: "goat" },
    },
  });
  game.phase = "duel";
  return game;
}

test("sword beats scribe, scribe beats shield, shield beats sword", () => {
  assert.equal(categoryMatchup(PIECE_BY_ID.sword, PIECE_BY_ID.scribe), 1);
  assert.equal(categoryMatchup(PIECE_BY_ID.scribe, PIECE_BY_ID.shield), 1);
  assert.equal(categoryMatchup(PIECE_BY_ID.shield, PIECE_BY_ID.sword), 1);
  assert.equal(categoryMatchup(PIECE_BY_ID.sword, PIECE_BY_ID.sword), 0);
  assert.equal(categoryMatchup(PIECE_BY_ID.shepherd, PIECE_BY_ID.sword), -1);
});

test("Just turns a same-category tie into a win", () => {
  const game = gameWithMode();
  const result = game.duelResult(
    tile("sword-just", "left"),
    tile("sword", "right"),
  );
  assert.equal(result.result, 1);
});

test("Prize scores two base points", () => {
  const game = gameWithMode();
  game.resolveDuel(0, tile("sword-prize", "left"), tile("scribe", "right"), 1);
  assert.equal(game.points.p1, 2);
});

test("Golden Shepherd doubles duel points", () => {
  const game = gameWithMode();
  game.board.p1[0] = tile("shepherd-golden", "golden");
  game.resolveDuel(0, tile("sword-prize", "left"), tile("scribe", "right"), 1);
  assert.equal(game.points.p1, 4);
});

test("Marked gives one point and steals one available point", () => {
  const game = gameWithMode();
  game.points.p2 = 1;
  game.resolveDuel(0, tile("sword-marked", "left"), tile("scribe", "right"), 1);
  assert.equal(game.points.p1, 1);
  assert.equal(game.points.p2, 0);
});

test("False Shepherd scores two when it loses", () => {
  const game = gameWithMode();
  game.resolveDuel(0, tile("sword", "left"), tile("scribe", "right"), -1);
  assert.equal(game.points.p1, 0);
  assert.equal(game.points.p2, 1);

  game.points = { p1: 0, p2: 0 };
  game.resolveDuel(0, tile("shepherd-false", "left"), tile("scribe", "right"), -1);
  assert.equal(game.points.p1, 2);
});

test("Fallen rolls pieces down within their column", () => {
  const game = gameWithMode();
  game.board.p1[0] = tile("shield-fallen", "fallen");
  game.board.p1[1] = tile("scribe", "scribe");
  game.applyDuelPhaseBlessing("p1", 0);
  assert.equal(game.board.p1[0].pieceId, "scribe");
  assert.equal(game.board.p1[1].pieceId, "shield-fallen");
});

test("duel settlement records an on-board state after column movement", () => {
  const game = gameWithMode();
  game.board.p1[0] = tile("shield-fallen", "fallen");
  game.board.p1[1] = tile("scribe", "scribe");
  game.board.p2[0] = tile("sword", "enemy-top");
  game.board.p2[1] = tile("shield", "enemy-bottom");
  game.runDuelPhase();
  assert.equal(game.settlement.initialBoard.p1[0].pieceId, "shield-fallen");
  assert.equal(game.settlement.initialBoard.p1[1].pieceId, "scribe");
  assert.equal(game.settlement.steps.length > 0, true);
  assert.equal(game.settlement.steps[0].boardAfter.p1[0].pieceId, "scribe");
  assert.equal(game.settlement.steps[0].boardAfter.p1[1].pieceId, "shield-fallen");
});

test("Wandering Shepherd scores when moved by another blessing", () => {
  const game = gameWithMode();
  game.board.p1[0] = tile("shield-fallen", "fallen");
  game.board.p1[1] = tile("shepherd-wandering", "wandering");
  game.applyDuelPhaseBlessing("p1", 0);
  assert.equal(game.points.p1, 2);
});

test("Lone Shepherd limits the opponent to one drawn piece", () => {
  const game = gameWithMode();
  game.phase = "placing";
  game.board.p1[0] = tile("shepherd-lone", "lone");
  game.bag = ["sword", "shield", "scribe", "scribe"];
  game.currentPlayer = "p2";
  game.beginTurn();
  assert.equal(game.choices.length, 1);
});

test("Mercenary swaps with the other tile in its row", () => {
  const game = gameWithMode();
  game.board.p1[0] = tile("sword-mercenary", "mercenary");
  game.board.p1[2] = tile("shield", "neighbor");
  game.applyDuelPhaseBlessing("p1", 0);
  assert.equal(game.board.p1[0].pieceId, "shield");
  assert.equal(game.board.p1[2].pieceId, "sword-mercenary");
});

test("Trickster transforms into a different base category", () => {
  const game = gameWithMode();
  game.rng = () => 0;
  game.board.p1[0] = tile("shield-trickster", "trickster");
  game.applyDuelPhaseBlessing("p1", 0);
  assert.notEqual(game.board.p1[0].pieceId, "shield-trickster");
  assert.notEqual(PIECE_BY_ID[game.board.p1[0].pieceId].category, "shield");
});

test("Scout is forced onto an occupied enemy tile when one exists", () => {
  const game = gameWithMode();
  game.phase = "placing";
  game.board.p2[0] = tile("shield", "enemy");
  const targets = game.availableTiles("p1", "sword-scout");
  assert.deepEqual(targets, [{ side: "p2", index: 0, replaces: "enemy" }]);
});

test("a full player board is skipped after Scout replaces an enemy piece", () => {
  const game = gameWithMode();
  game.phase = "placing";
  game.currentPlayer = "p1";
  game.choices = [{ uid: "choice", pieceId: "sword-scout" }];
  game.board.p1 = [
    tile("sword", "p1-0"),
    tile("shield", "p1-1"),
    tile("scribe", "p1-2"),
    null,
  ];
  game.board.p2 = [
    tile("scribe", "p2-0"),
    tile("sword", "p2-1"),
    tile("shield", "p2-2"),
    tile("scribe", "p2-3"),
  ];
  game.bag = ["sword", "shield", "scribe", "scribe"];
  game.place("p1", "choice", "p2", 0);
  assert.equal(game.currentPlayer, "p1");
  assert.equal(game.choices.length > 0, true);
});

test("Rotten nullifies the opposing row, not the whole board", () => {
  const game = gameWithMode();
  game.phase = "placing";
  game.currentPlayer = "p1";
  game.choices = [{ uid: "choice", pieceId: "sword-rotten" }];
  game.board.p2[0] = tile("sword-just", "top-right");
  game.board.p2[1] = tile("shield-just", "bottom-right");
  game.board.p2[2] = tile("scribe-just", "top-left");
  game.place("p1", "choice", "p1", 0);
  assert.equal(game.board.p2[0].nullified, true);
  assert.equal(game.board.p2[2].nullified, true);
  assert.equal(game.board.p2[1].nullified, false);
});

test("Rotten Shepherd nullifies every blessing on the opposing board", () => {
  const game = gameWithMode();
  game.phase = "placing";
  game.currentPlayer = "p1";
  game.choices = [{ uid: "choice", pieceId: "shepherd-rotten" }];
  game.board.p2[0] = tile("sword-just", "a");
  game.board.p2[1] = tile("shield-marked", "b");
  game.board.p2[2] = tile("scribe-prize", "c");
  game.place("p1", "choice", "p1", 0);
  assert.equal(game.board.p2.filter(Boolean).every((entry) => entry.nullified), true);
});

test("Guardian wins the round and stops duel scoring", () => {
  const game = gameWithMode();
  game.board.p1[0] = tile("shepherd-guardian", "guardian");
  game.board.p2[0] = tile("sword-marked", "marked");
  game.runDuelPhase();
  assert.equal(game.points.p1, 0);
  assert.equal(game.victories.p1, 1);
  assert.equal(game.victories.p2, 0);
});

test("a full placement round proceeds to a resolved round", () => {
  const game = new FlockadeGame({
    mode: "standard",
    rng: () => 0.17,
    players: {
      p1: { id: "p1", name: "Lamb", avatar: "lamb" },
      p2: { id: "p2", name: "Goat", avatar: "goat" },
    },
  });
  game.start();
  let safety = 0;
  while (game.phase === "placing" && safety < 20) {
    safety += 1;
    const side = game.currentPlayer;
    const choice = game.choices[0];
    const target = game.availableTiles(side, choice.pieceId)[0];
    game.place(side, choice.uid, target.side, target.index);
  }
  assert.equal(game.phase === "round-result" || game.phase === "game-over", true);
  assert.equal(game.victories.p1 + game.victories.p2 >= 1, true);
});

test("hard mode resolves six duels", () => {
  const game = gameWithMode("hard");
  game.board.p1 = Array.from({ length: 6 }, (_, index) =>
    tile("sword", `left-${index}`),
  );
  game.board.p2 = Array.from({ length: 6 }, (_, index) =>
    tile("scribe", `right-${index}`),
  );
  game.runDuelPhase();
  assert.equal(game.events.filter((event) => event.type === "duel").length, 6);
  assert.equal(game.points.p1, 6);
});

test("the no-blessing Shepherd is an internal fallback, not a collectible or pool card", () => {
  assert.equal(PIECES.some((piece) => piece.id === "shepherd"), false);
  assert.equal(PIECES.length, 36);
  assert.equal(PIECE_BY_ID.shepherd.hidden, true);
  const game = gameWithMode();
  assert.equal(game.piecePool().includes("shepherd"), false);
});
