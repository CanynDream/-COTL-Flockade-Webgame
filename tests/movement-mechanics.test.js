import test from "node:test";
import assert from "node:assert/strict";
import { FlockadeGame } from "../shared/game-core.js";
import { PIECE_BY_ID } from "../shared/pieces.js";
import { tileDisplayOrder } from "../shared/board-layout.js";

function gameWithMode(mode) {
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

function tile(pieceId, uid) {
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

function visualPosition(side, mode, index) {
  const displayIndex = tileDisplayOrder(side, mode).indexOf(index);
  return {
    row: Math.floor(displayIndex / 2),
    column: displayIndex % 2,
    badge: index + 1,
  };
}

test("the displayed duel badges map to the same physical positions as the original board", () => {
  assert.deepEqual(
    {
      p1TopLeft: visualPosition("p1", "standard", 2),
      p1TopRight: visualPosition("p1", "standard", 0),
      p1BottomLeft: visualPosition("p1", "standard", 3),
      p1BottomRight: visualPosition("p1", "standard", 1),
    },
    {
      p1TopLeft: { row: 0, column: 0, badge: 3 },
      p1TopRight: { row: 0, column: 1, badge: 1 },
      p1BottomLeft: { row: 1, column: 0, badge: 4 },
      p1BottomRight: { row: 1, column: 1, badge: 2 },
    },
  );
  assert.deepEqual(
    {
      p2TopLeft: visualPosition("p2", "standard", 0),
      p2TopRight: visualPosition("p2", "standard", 2),
      p2BottomLeft: visualPosition("p2", "standard", 1),
      p2BottomRight: visualPosition("p2", "standard", 3),
    },
    {
      p2TopLeft: { row: 0, column: 0, badge: 1 },
      p2TopRight: { row: 0, column: 1, badge: 3 },
      p2BottomLeft: { row: 1, column: 0, badge: 2 },
      p2BottomRight: { row: 1, column: 1, badge: 4 },
    },
  );
});

test("Fallen and Risen move on the vertical axis for every column", () => {
  for (const [mode, rows] of [
    ["standard", 2],
    ["hard", 3],
  ]) {
    for (const side of ["p1", "p2"]) {
      for (let index = 0; index < rows * 2; index += 1) {
        const game = gameWithMode(mode);
        const pieceId = index % 2 === 0 ? "shield-fallen" : "sword-risen";
        const direction = index % 2 === 0 ? 1 : -1;
        game.board[side] = Array.from({ length: rows * 2 }, (_, tileIndex) =>
          tile("sword", `${side}-${tileIndex}`),
        );
        game.board[side][index] = tile(pieceId, `${side}-moving`);

        game.applyDuelPhaseBlessing(side, index);

        const columnStart = index - (index % rows);
        const destinationRow = (index % rows + direction + rows) % rows;
        const expectedIndex = columnStart + destinationRow;
        assert.equal(
          game.board[side][expectedIndex]?.pieceId,
          pieceId,
          `${mode} ${side} index ${index} did not move to ${expectedIndex}`,
        );
        assert.equal(
          visualPosition(side, mode, expectedIndex).column,
          visualPosition(side, mode, index).column,
          `${mode} ${side} index ${index} changed visual columns`,
        );
        assert.notEqual(
          visualPosition(side, mode, expectedIndex).row,
          visualPosition(side, mode, index).row,
          `${mode} ${side} index ${index} did not change visual rows`,
        );
      }
    }
  }
});

test("Mercenary only mirrors pieces on its horizontal row", () => {
  for (const mode of ["standard", "hard"]) {
    const rows = mode === "hard" ? 3 : 2;
    for (const side of ["p1", "p2"]) {
      for (let index = 0; index < rows * 2; index += 1) {
        const game = gameWithMode(mode);
        game.board[side] = Array.from({ length: rows * 2 }, (_, tileIndex) =>
          tile("shield", `${side}-${tileIndex}`),
        );
        game.board[side][index] = tile("sword-mercenary", `${side}-moving`);

        game.applyDuelPhaseBlessing(side, index);

        const destination = index < rows ? index + rows : index - rows;
        assert.equal(
          game.board[side][destination]?.pieceId,
          "sword-mercenary",
          `${mode} ${side} index ${index} did not swap with ${destination}`,
        );
        assert.equal(
          visualPosition(side, mode, destination).row,
          visualPosition(side, mode, index).row,
          `${mode} ${side} index ${index} changed visual rows`,
        );
        assert.notEqual(
          visualPosition(side, mode, destination).column,
          visualPosition(side, mode, index).column,
          `${mode} ${side} index ${index} did not change visual columns`,
        );
      }
    }
  }
});

test("the reported badge pairs match the original axis rules", () => {
  const p1Badge2 = visualPosition("p1", "standard", 1);
  const p1Badge4 = visualPosition("p1", "standard", 3);
  assert.equal(p1Badge2.row, p1Badge4.row);
  assert.notEqual(p1Badge2.column, p1Badge4.column);

  const p2Badge3 = visualPosition("p2", "standard", 2);
  const p2Badge4 = visualPosition("p2", "standard", 3);
  assert.notEqual(p2Badge3.row, p2Badge4.row);
  assert.equal(p2Badge3.column, p2Badge4.column);
});
