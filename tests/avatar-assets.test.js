import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { BOTS } from "../shared/pieces.js";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("every NPC uses one complete rendered portrait instead of atlas fragments", () => {
  for (const bot of BOTS) {
    assert.equal(typeof bot.avatarImage, "string", `${bot.id} has no complete avatar`);
    assert.equal("avatarLayers" in bot, false, `${bot.id} still references loose atlas layers`);
    const file = path.join(
      projectRoot,
      "public",
      bot.avatarImage.replace(/^\//, "").replaceAll("/", path.sep),
    );
    assert.equal(fs.existsSync(file), true, `${bot.id} portrait is missing`);
    assert.equal(fs.statSync(file).size > 10_000, true, `${bot.id} portrait is unexpectedly empty`);
  }
});
