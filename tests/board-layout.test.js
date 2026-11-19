import test from "node:test";
import assert from "node:assert/strict";
import { tileDisplayOrder } from "../shared/board-layout.js";

test("standard p2 board is mirrored so same indices face as inner-inner and outer-outer", () => {
  assert.deepEqual(tileDisplayOrder("p1", "standard"), [2, 0, 3, 1]);
  assert.deepEqual(tileDisplayOrder("p2", "standard"), [0, 2, 1, 3]);
});

test("hard p2 board is mirrored so same indices face across the table", () => {
  assert.deepEqual(tileDisplayOrder("p1", "hard"), [3, 0, 4, 1, 5, 2]);
  assert.deepEqual(tileDisplayOrder("p2", "hard"), [0, 3, 1, 4, 2, 5]);
});
