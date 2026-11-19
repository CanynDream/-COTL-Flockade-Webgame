import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  describeGameResult,
  displayPlayerName,
  displayPlayerRole,
  localizedBlessing,
  localizedBot,
  localizedCategory,
  localizedErrorMessage,
  localizedPiece,
  tr,
} from "../shared/i18n.js";
import { BLESSING, BOTS, PIECES } from "../shared/pieces.js";

const HAN_TEXT = /[\u3400-\u9fff]/;

test("English UI uses the game's standard Flockade terms", () => {
  assert.equal(tr("en", "rules.title"), "Flockade Rules");
  assert.equal(tr("en", "landing.gameTitle"), "FLOCKADE");
  assert.equal(
    tr("en", "landing.title"),
    "A strike, block, parry strategy game with a twist",
  );
  assert.equal(tr("en", "codex.title"), "Pieces Unlocked");
  assert.equal(tr("en", "opponent.standard"), "Play (normal)");
  assert.equal(tr("en", "opponent.hard"), "Play (advanced)");
  assert.equal(localizedCategory("sword", "en").name, "Sword");
  assert.equal(localizedCategory("shield", "en").name, "Shield");
  assert.equal(localizedCategory("scribe", "en").name, "Scribe");
});

test("Chinese UI uses the translations shipped with the game", () => {
  assert.equal(localizedCategory("sword", "zh-CN").name, "利剑");
  assert.equal(localizedCategory("shield", "zh-CN").name, "盾牌");
  assert.equal(localizedCategory("scribe", "zh-CN").name, "文书");
  assert.equal(localizedPiece(PIECES.find((piece) => piece.id === "sword"), "zh-CN").name, "羊肉利剑");
  assert.equal(
    localizedPiece(PIECES.find((piece) => piece.id === "sword-just"), "zh-CN").name,
    "乌西乌，正义利剑",
  );
  assert.equal(
    localizedPiece(PIECES.find((piece) => piece.id === "scribe-marked"), "zh-CN").name,
    "安戈尔，标记文书",
  );
  assert.equal(
    localizedBlessing(BLESSING.just, "zh-CN").short,
    "如果与另一个[KIND]决斗，平局也算获胜。",
  );
  assert.equal(tr("zh-CN", "brand.subtitle"), "羊群之围");
  assert.equal(tr("zh-CN", "landing.gameTitle"), "羊群之围");
  assert.equal(
    tr("zh-CN", "landing.title"),
    "一款需要攻击、拦截和格挡的策略游戏，还有一点扭曲",
  );
  assert.equal(tr("zh-CN", "codex.title"), "棋子已解锁");
  const categorySuffixes = {
    sword: "利剑",
    shield: "盾牌",
    scribe: "文书",
    shepherd: "牧羊人",
  };
  for (const piece of PIECES) {
    const display = localizedPiece(piece, "zh-CN");
    assert.ok(
      display.name.endsWith(categorySuffixes[piece.category]),
      `${piece.id} does not use the canonical Chinese kind name: ${display.name}`,
    );
    assert.doesNotMatch(
      `${display.name} ${display.description} ${display.lore}`,
      /书记|腐化|斥候/,
      `${piece.id} still uses retired Chinese terminology`,
    );
  }
});

test("all Flockade pieces have complete English names, lore and rules text", () => {
  assert.equal(PIECES.length, 36);
  for (const sourcePiece of PIECES) {
    const piece = localizedPiece(sourcePiece, "en");
    assert.ok(piece.name, `${sourcePiece.id} has no English name`);
    assert.ok(piece.description, `${sourcePiece.id} has no English rules text`);
    assert.ok(piece.lore, `${sourcePiece.id} has no English lore`);
    assert.doesNotMatch(
      `${piece.name} ${piece.title} ${piece.description} ${piece.lore}`,
      HAN_TEXT,
      `${sourcePiece.id} still contains Chinese text in English mode`,
    );
  }
});

test("all blessing explanations have English game terminology", () => {
  for (const sourceBlessing of Object.values(BLESSING)) {
    const blessing = localizedBlessing(sourceBlessing, "en");
    assert.ok(blessing.name, `${sourceBlessing.id} has no English name`);
    assert.ok(blessing.short, `${sourceBlessing.id} has no English explanation`);
    assert.doesNotMatch(
      `${blessing.name} ${blessing.short}`,
      HAN_TEXT,
      `${sourceBlessing.id} still contains Chinese text in English mode`,
    );
  }
});

test("blessing display assets are trimmed and available for colored rendering", () => {
  for (const blessing of Object.values(BLESSING)) {
    assert.match(blessing.icon, /\/assets\/ui\/blessings\/display\//);
    assert.match(blessing.icon, /\?v=color-2$/);
    const assetPath = path.join(
      process.cwd(),
      "public",
      blessing.icon.replace(/^\/assets\//, "assets/").replace(/\?.*$/, ""),
    );
    assert.equal(fs.existsSync(assetPath), true, `${blessing.icon} is missing`);
    const png = fs.readFileSync(assetPath);
    const width = png.readUInt32BE(16);
    const height = png.readUInt32BE(20);
    assert.ok(width < 112 && height < 112, `${blessing.icon} is not trimmed`);
  }
});

test("PVE uses the exact original NPC identity for 2P", () => {
  const expected = [
    ["ananiel", "Aniel", "安尼尔"],
    ["baraqiel", "Baraq", "巴拉克"],
    ["ratau", "Koka", "科卡"],
    ["ramiel", "Rami", "拉米"],
    ["chazaqiel", "Chazaq", "查扎克"],
    ["armaros", "Sariel", "萨里尔"],
  ];
  assert.deepEqual(
    BOTS.map((bot) => [bot.id, bot.nameEn, bot.name]),
    expected,
  );
  const snapshot = {
    players: {
      p1: { name: "Lamb", avatar: "lamb" },
      p2: {
        name: BOTS[5].name,
        avatar: BOTS[5].id,
        botId: BOTS[5].id,
        difficulty: BOTS[5].difficulty,
        isBot: true,
      },
    },
  };
  assert.equal(displayPlayerName(snapshot, "p2", "en", false), "Sariel");
  assert.equal(displayPlayerName(snapshot, "p2", "zh-CN", false), "萨里尔");
  assert.equal(displayPlayerRole(snapshot, "p2", "en", false), "NPC · Sariel");
  assert.doesNotMatch(displayPlayerRole(snapshot, "p2", "en", false), /Goat/);
});

test("English match results are localized without changing game state", () => {
  assert.equal(
    describeGameResult({ matchWinner: "p1" }, "p1", "en"),
    "Victory",
  );
  assert.equal(
    describeGameResult({ matchWinner: "p2" }, "p1", "en"),
    "Defeat",
  );
  assert.equal(localizedBot("ramiel", "en").name, "Rami");
});

test("known local game and room errors are localized for English", () => {
  assert.equal(
    localizedErrorMessage("这枚棋子不能放在目标格。", "en"),
    "This piece cannot be placed on that square.",
  );
  assert.equal(
    localizedErrorMessage("房间已满。", "en"),
    "The room is full.",
  );
  assert.equal(
    localizedErrorMessage("这枚棋子不能放在目标格。", "zh-CN"),
    "这枚棋子不能放在目标格。",
  );
});
