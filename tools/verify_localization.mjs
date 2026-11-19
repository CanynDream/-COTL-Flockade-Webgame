import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const workspaceRoot = path.resolve(projectRoot, "..");
const playwrightPath = path.join(
  workspaceRoot,
  "ModDev",
  ".scratch",
  "node_modules",
  "playwright",
  "index.mjs",
);
const { chromium } = await import(pathToFileURL(playwrightPath).href);
const browser = await chromium.launch({
  headless: true,
  executablePath:
    process.env.CHROMIUM_PATH ||
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const HAN_TEXT = /[\u3400-\u9fff]/;

try {
  await page.addInitScript(() => {
    localStorage.setItem("flockade-language", "zh-CN");
  });
  await page.goto(process.env.FLOCKADE_URL || "http://localhost:3000", {
    waitUntil: "networkidle",
  });

  assert(
    (await page.locator(".brand small").innerText()) === "羊群之围",
    "Chinese branding does not use the original game translation.",
  );
  assert(
    (await page.locator(".landing-copy h1 > span").innerText()) === "羊群之围",
    "The Chinese landing title is not 羊群之围.",
  );
  assert(
    (await page.locator(".landing-copy h1 > em").innerText()) ===
      "一款需要攻击、拦截和格挡的策略游戏，还有一点扭曲",
    "The Chinese landing subtitle is not the original game subtitle.",
  );
  assert(
    (await page.locator(".landing-footer .turn-chain").count()) === 0,
    "The removed counter-cycle footer is still present.",
  );
  const chineseLandingSpacing = await page.evaluate(() => {
    const eyebrow = document.querySelector(".landing-copy .eyebrow");
    const title = document.querySelector(".landing-copy h1 > span");
    return {
      eyebrowBottom: eyebrow.getBoundingClientRect().bottom,
      titleTop: title.getBoundingClientRect().top,
    };
  });
  assert(
    chineseLandingSpacing.titleTop - chineseLandingSpacing.eyebrowBottom >= 20,
    `Chinese title overlaps its eyebrow: ${JSON.stringify(chineseLandingSpacing)}`,
  );
  assert(
    !/书记|腐化|斥候/.test(await page.locator("#app").innerText()),
    "Retired Chinese terminology remains visible.",
  );
  if (process.env.FLOCKADE_LANDING_ZH_SCREENSHOT) {
    await page.screenshot({
      path: process.env.FLOCKADE_LANDING_ZH_SCREENSHOT,
      fullPage: true,
    });
  }

  await page.locator("#languageSelect").selectOption("en");
  assert(
    (await page.locator("html").getAttribute("lang")) === "en",
    "Selecting English did not update the document language.",
  );
  assert(
    (await page.locator("#rulesButton").innerText()) === "Rules",
    "English header labels were not applied.",
  );
  assert(
    (await page.locator(".landing-copy .lede").innerText()).includes("Sword, Shield and Scribe"),
    "English landing copy does not use the standard Flockade kinds.",
  );
  assert(
    (await page.locator(".landing-copy h1 > span").innerText()) === "FLOCKADE",
    "The English landing title changed.",
  );
  assert(
    (await page.locator(".landing-copy h1 > em").innerText()) ===
      "A strike, block, parry strategy game with a twist",
    "The English landing subtitle is not the original game subtitle.",
  );
  await page.evaluate(() => document.fonts.ready);
  const englishFonts = await page.evaluate(() => ({
    body: getComputedStyle(document.body).fontFamily,
    heading: getComputedStyle(document.querySelector(".landing-copy h1 > span"))
      .fontFamily,
    nativeLoaded: document.fonts.check('16px "Lamb Native Sans"'),
    headingLoaded: document.fonts.check('16px "Lamb Heading"'),
  }));
  assert(
    englishFonts.body.includes("Lamb Native Sans") &&
      englishFonts.heading.includes("Lamb Heading") &&
      englishFonts.nativeLoaded &&
      englishFonts.headingLoaded,
    `English does not use the native game fonts: ${JSON.stringify(englishFonts)}`,
  );
  assert(
    !HAN_TEXT.test(await page.locator("#app").innerText()),
    "Chinese text remains visible in the English title screen.",
  );
  const colorlessBlessings = await page.evaluate(async () => {
    const { BLESSING } = await import("/shared/pieces.js");
    const failures = [];
    for (const blessing of Object.values(BLESSING)) {
      const image = new Image();
      image.src = blessing.icon;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      let sample = null;
      for (let index = 0; index < pixels.length; index += 4) {
        if (pixels[index + 3] > 200) {
          sample = [pixels[index], pixels[index + 1], pixels[index + 2]];
          break;
        }
      }
      if (!sample || Math.max(...sample) - Math.min(...sample) <= 24) {
        failures.push({ id: blessing.id, source: blessing.icon, sample });
      }
    }
    return failures;
  });
  assert(
    colorlessBlessings.length === 0,
    `Some blessing icons are still white/gray: ${JSON.stringify(colorlessBlessings)}`,
  );
  if (process.env.FLOCKADE_LANDING_EN_SCREENSHOT) {
    await page.screenshot({
      path: process.env.FLOCKADE_LANDING_EN_SCREENSHOT,
      fullPage: true,
    });
  }

  await page.locator("#rulesButton").click();
  assert(
    !HAN_TEXT.test(await page.locator("#rulesDialog").innerText()),
    "Chinese text remains visible in the English rules window.",
  );
  await page.locator("#rulesCloseButton").click();

  await page.locator("#codexButton").click();
  assert(
    (await page.locator("#codexDialog").innerText()).includes("Mutton Sword"),
    "The English piece archive does not use the original piece names.",
  );
  assert(
    !HAN_TEXT.test(await page.locator("#codexDialog").innerText()),
    "Chinese text remains visible in the English piece archive.",
  );
  await page.locator("#codexCloseButton").click();

  await page.locator("#pvpButton").click();
  assert(
    (await page.locator("#pvpDialog").innerText()).includes("Create Invitation Link"),
    "The English online room dialog was not localized.",
  );
  assert(
    !HAN_TEXT.test(await page.locator("#pvpDialog").innerText()),
    "Chinese text remains visible in the English online room dialog.",
  );
  await page.locator("#pvpDialog .dialog-close").click();

  await page.locator("#pveButton").click();
  await page.locator('[data-bot="armaros"]').click();
  assert(
    (await page.locator("#opponentDetail h3").innerText()) === "Sariel",
    "The opponent screen does not use the original NPC name.",
  );
  await page.locator("#startPveButton").click();
  await page.locator(".piece-choice").first().waitFor({ timeout: 6000 });

  const p2Name = await page.locator("#p2Name").innerText();
  const p2Role = await page.locator("#p2Role").innerText();
  const p2Line = await page.locator("#p2Line").innerText();
  assert(p2Name === "Sariel", `PVE 2P name is ${p2Name}, expected Sariel.`);
  assert(
    p2Role === "NPC · Sariel",
    `PVE 2P role is ${p2Role}, expected the NPC identity.`,
  );
  assert(!p2Line.includes("Goat"), "PVE 2P still reports the Goat identity.");
  assert(
    !HAN_TEXT.test(await page.locator("#gameScreen").innerText()),
    "Chinese text remains visible in the English game screen.",
  );

  const candidateIndex = await page.locator(".piece-choice").evaluateAll((cards) =>
    cards.findIndex((card) => card.querySelector(".piece-choice__blessing")),
  );
  assert(candidateIndex >= 0, "No blessed candidate was offered for the icon check.");
  const candidate = page.locator(".piece-choice").nth(candidateIndex);
  const candidateIcon = candidate.locator(".piece-choice__blessing");
  const candidateBox = await candidateIcon.boundingBox();
  assert(candidateBox?.width >= 54, `Candidate blessing icon is only ${candidateBox?.width}px.`);
  const tint = await candidateIcon.evaluate(async (image) => {
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    for (let index = 0; index < pixels.length; index += 4) {
      if (pixels[index + 3] > 200) {
        return [pixels[index], pixels[index + 1], pixels[index + 2]];
      }
    }
    return null;
  });
  assert(
    tint && Math.max(...tint) - Math.min(...tint) > 24,
    `Blessing icon is missing its original color tint: ${tint}`,
  );

  await candidate.click();
  const target = page.locator(".tile.is-actionable").first();
  await target.click();
  const previewButton = page.locator('[data-preview-side="p1"]');
  if (await previewButton.isVisible()) {
    if (await previewButton.isEnabled()) {
      await target.click();
    }
  }
  await page.locator(".tile-blessing").first().waitFor({ timeout: 4000 });
  const boardBox = await page.locator(".tile-blessing").first().boundingBox();
  assert(boardBox?.width >= 46, `Board blessing icon is only ${boardBox?.width}px.`);
  await page.locator(".tile[data-piece-id]").first().hover();
  await page.locator("#pieceInspector:not([hidden])").waitFor();
  const inspectorText = await page.locator("#pieceInspector").innerText();
  assert(
    !inspectorText.includes("[KIND]") && !HAN_TEXT.test(inspectorText),
    `English piece inspector contains unresolved or Chinese copy: ${inspectorText}`,
  );
  if (process.env.FLOCKADE_SCREENSHOT) {
    await page.screenshot({
      path: process.env.FLOCKADE_SCREENSHOT,
      fullPage: true,
    });
  }

  await page.locator("#languageSelect").selectOption("zh-CN");
  assert(
    (await page.locator("#p2Name").innerText()) === "萨里尔",
    "Switching back to Chinese did not restore the NPC name.",
  );
  assert(
    (await page.locator("#p2Role").innerText()) === "NPC · 萨里尔",
    "Switching back to Chinese did not restore the NPC role.",
  );
  assert(
    (await page.locator("#p1Role").innerText()) === "玩家 1 · 圣羊",
    "Chinese P1 role does not use the original game terminology.",
  );
  assert(
    !/书记|腐化|斥候/.test(await page.locator("#gameScreen").innerText()),
    "Retired Chinese terminology remains visible in the game screen.",
  );
  if (process.env.FLOCKADE_ZH_SCREENSHOT) {
    await page.waitForTimeout(3800);
    await page.screenshot({
      path: process.env.FLOCKADE_ZH_SCREENSHOT,
      fullPage: true,
    });
  }

  const compactPage = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  await compactPage.addInitScript(() => {
    localStorage.setItem("flockade-language", "en");
  });
  await compactPage.goto(process.env.FLOCKADE_URL || "http://localhost:3000", {
    waitUntil: "networkidle",
  });
  await compactPage.locator("#pveButton").click();
  await compactPage.locator('[data-board-mode="hard"]').click();
  await compactPage.locator("#startPveButton").click();
  await compactPage.locator(".piece-choice").first().waitFor({ timeout: 6000 });
  const compactLayout = await compactPage.evaluate(() => {
    const dock = document.querySelector("#choiceDock").getBoundingClientRect();
    const card = document.querySelector(".piece-choice").getBoundingClientRect();
    const arena = document.querySelector(".arena-shell").getBoundingClientRect();
    const boardFrame = document.querySelector(".board-frame").getBoundingClientRect();
    const matchBar = document.querySelector(".match-bar").getBoundingClientRect();
    const choiceHeading = document.querySelector(".choice-heading").getBoundingClientRect();
    return {
      dockBottom: dock.bottom,
      cardBottom: card.bottom,
      dockHeight: dock.height,
      boardBottom: boardFrame.bottom,
      boardHeight: boardFrame.height,
      arenaBottom: arena.bottom,
      arenaHeight: arena.height,
      matchBarBottom: matchBar.bottom,
      choiceHeadingBottom: choiceHeading.bottom,
      viewportHeight: innerHeight,
      pageWidth: document.documentElement.scrollWidth,
      viewportWidth: innerWidth,
      headerFont: parseFloat(getComputedStyle(document.querySelector("#rulesButton")).fontSize),
      playerMetaFont: parseFloat(
        getComputedStyle(document.querySelector(".player-meta small")).fontSize,
      ),
      choiceNameFont: parseFloat(
        getComputedStyle(document.querySelector(".piece-choice__name")).fontSize,
      ),
    };
  });
  assert(
    compactLayout.dockBottom <= compactLayout.viewportHeight &&
      compactLayout.cardBottom <= compactLayout.viewportHeight,
    `English advanced layout does not fit: ${JSON.stringify(compactLayout)}`,
  );
  assert(
    compactLayout.pageWidth <= compactLayout.viewportWidth,
    `English layout overflows horizontally: ${JSON.stringify(compactLayout)}`,
  );
  assert(
    compactLayout.headerFont >= 13 &&
      compactLayout.playerMetaFont >= 12 &&
      compactLayout.choiceNameFont >= 18,
    `English compact typography is too small: ${JSON.stringify(compactLayout)}`,
  );
  await compactPage.close();

  const mobilePage = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await mobilePage.addInitScript(() => {
    localStorage.setItem("flockade-language", "en");
  });
  await mobilePage.goto(process.env.FLOCKADE_URL || "http://localhost:3000", {
    waitUntil: "networkidle",
  });
  assert(
    await mobilePage.locator("#languageSelect").isVisible(),
    "The language selector is not reachable on mobile.",
  );
  const mobileWidth = await mobilePage.evaluate(() => ({
    pageWidth: document.documentElement.scrollWidth,
    viewportWidth: innerWidth,
    titleGap:
      document.querySelector(".landing-copy h1 > span").getBoundingClientRect().top -
      document.querySelector(".landing-copy .eyebrow").getBoundingClientRect().bottom,
  }));
  assert(
    mobileWidth.pageWidth <= mobileWidth.viewportWidth,
    `Mobile English title screen overflows: ${JSON.stringify(mobileWidth)}`,
  );
  assert(
    mobileWidth.titleGap >= 20,
    `Mobile title spacing is too tight: ${JSON.stringify(mobileWidth)}`,
  );
  await mobilePage.locator("#languageSelect").selectOption("zh-CN");
  const mobileChineseGap = await mobilePage.evaluate(
    () =>
      document.querySelector(".landing-copy h1 > span").getBoundingClientRect().top -
      document.querySelector(".landing-copy .eyebrow").getBoundingClientRect().bottom,
  );
  assert(
    mobileChineseGap >= 20,
    `Mobile Chinese title spacing is too tight: ${mobileChineseGap}`,
  );
  await mobilePage.close();
  console.log("PASS English UI, official NPC identity and enlarged blessing icons.");
} finally {
  await browser.close();
}
