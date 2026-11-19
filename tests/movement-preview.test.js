import test from "node:test";
import assert from "node:assert/strict";
import { buildMovementPreview, isMovementPiece } from "../shared/movement-preview.js";
import { PIECE_BY_ID } from "../shared/pieces.js";

function tile(pieceId) {
  const piece = PIECE_BY_ID[pieceId];
  return {
    uid: pieceId,
    pieceId,
    originalId: pieceId,
    nullified: false,
    ownerAtPlacement: "p1",
    category: piece.category,
    blessing: piece.blessing,
  };
}

test("movement preview only treats row or column movers as confirmable", () => {
  assert.equal(isMovementPiece(PIECE_BY_ID["sword-fallen"]), true);
  assert.equal(isMovementPiece(PIECE_BY_ID["shield-risen"]), true);
  assert.equal(isMovementPiece(PIECE_BY_ID["scribe-mercenary"]), true);
  assert.equal(isMovementPiece(PIECE_BY_ID["sword-prize"]), false);
  assert.equal(isMovementPiece(PIECE_BY_ID["shield-trickster"]), false);
});

test("movement preview applies the tentative placement on a cloned board", () => {
  const snapshot = {
    mode: "standard",
    board: {
      p1: [null, null, tile("sword"), tile("shield")],
      p2: [tile("scribe"), tile("shield"), null, null],
    },
  };
  const preview = buildMovementPreview(
    snapshot,
    { side: "p1", index: 0 },
    PIECE_BY_ID["sword-fallen"],
  );
  assert.equal(preview.initialBoard.p1[0].pieceId, "sword-fallen");
  assert.equal(snapshot.board.p1[0], null);
  assert.equal(preview.steps.length, 1);
  assert.equal(preview.finalBoard.p1[1].pieceId, "sword-fallen");
});
