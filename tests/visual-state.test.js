import test from "node:test";
import assert from "node:assert/strict";
import { musicTrackForPhase } from "../public/js/audio.js";
import { stanceForDuelResult } from "../shared/duel-view.js";

test("Flockade setup phase uses the in-game setup music, not the title track", () => {
  assert.equal(musicTrackForPhase("placing"), "excited");
  assert.equal(musicTrackForPhase("round-result"), "epic");
});

test("duel stances are computed independently for each side", () => {
  assert.equal(stanceForDuelResult(1, "left"), "attacking");
  assert.equal(stanceForDuelResult(1, "right"), "flinching");
  assert.equal(stanceForDuelResult(-1, "left"), "flinching");
  assert.equal(stanceForDuelResult(-1, "right"), "attacking");
});

test("duel ties use normal art for both pieces", () => {
  assert.equal(stanceForDuelResult(0, "left"), "normal");
  assert.equal(stanceForDuelResult(0, "right"), "normal");
});
