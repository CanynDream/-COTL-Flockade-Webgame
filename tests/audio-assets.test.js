import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { MUSIC, SFX } from "../public/js/audio.js";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("all original Flockade audio mappings point to non-empty WAV assets", () => {
  const soundFiles = new Set();
  for (const files of Object.values(SFX)) {
    for (const file of files) soundFiles.add(path.join(projectRoot, "public", "assets", "audio", "sfx", file));
  }
  for (const file of soundFiles) {
    assert.equal(fs.existsSync(file), true, `Missing sound: ${file}`);
    assert.equal(fs.statSync(file).size > 1_000, true, `Empty sound: ${file}`);
    const sample = fs.readFileSync(file).subarray(44, 44 + 64_000);
    assert.equal(sample.some((byte) => byte !== 0), true, `Silent sound: ${file}`);
  }
  for (const file of Object.values(MUSIC)) {
    const absolute = path.join(
      projectRoot,
      "public",
      file.replace(/^\//, "").replaceAll("/", path.sep),
    );
    assert.equal(fs.existsSync(absolute), true, `Missing music: ${file}`);
    assert.equal(fs.statSync(absolute).size > 100_000, true, `Empty music: ${file}`);
    const sample = fs.readFileSync(absolute).subarray(44, 44 + 64_000);
    assert.equal(sample.some((byte) => byte !== 0), true, `Silent music: ${file}`);
  }
});
