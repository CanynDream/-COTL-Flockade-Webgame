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
const baseUrl = process.env.FLOCKADE_URL || "http://localhost:3000";
await page.addInitScript((seed) => {
  let state = seed >>> 0;
  Math.random = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 0x1_0000_0000;
  };
}, 2);

try {
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.locator("#pveButton").click();
  await page.locator("#startPveButton").click();
  for (let move = 0; move < 10; move += 1) {
    if (await page.locator("#duelCinematic").count()) break;
    if (await page.locator(".piece-choice").count()) {
      await page.locator(".piece-choice").first().click();
      const target = page.locator(".tile.is-actionable").first();
      const side = await target.getAttribute("data-side");
      const index = await target.getAttribute("data-index");
      await target.click();
      if (await page.locator(".tile.is-pending-target").count()) {
        await page
          .locator(`.tile[data-side="${side}"][data-index="${index}"]`)
          .click();
      }
    }
    await page.waitForTimeout(1100);
  }
  await page.locator("#duelCinematic").waitFor({ timeout: 20000 });
  const rightMirror = await page
    .locator("#duelCinematic .cinematic-piece--right img")
    .evaluate((element) => getComputedStyle(element).transform);
  if (rightMirror !== "matrix(-1, 0, 0, 1, 0, 0)") {
    throw new Error(`2P duel piece is not mirrored: ${rightMirror}`);
  }
  await page.waitForFunction(
    () => document.querySelector("#duelCinematic")?.classList.contains("is-impact"),
    null,
    { timeout: 10000 },
  );
  await page.waitForTimeout(260);
  const stanceState = await page.locator("#duelCinematic").evaluate((overlay) => ({
    result: overlay.dataset.result,
    left: overlay.querySelector(".cinematic-piece--left img")?.src ?? "",
    right: overlay.querySelector(".cinematic-piece--right img")?.src ?? "",
    stageCenter:
      overlay.querySelector(".cinematic-stage").getBoundingClientRect().left +
      overlay.querySelector(".cinematic-stage").getBoundingClientRect().width / 2,
    beamCenter:
      overlay.querySelector(".cinematic-beam").getBoundingClientRect().left +
      overlay.querySelector(".cinematic-beam").getBoundingClientRect().width / 2,
  }));
  if (stanceState.result === "tie") {
    if (/Attacking|Flinching/.test(stanceState.left + stanceState.right)) {
      throw new Error("Tie duel used an attacking or flinching stance.");
    }
  } else if (stanceState.result === "left") {
    if (stanceState.beamCenter >= stanceState.stageCenter) {
      throw new Error("Victory beam does not point to the left winner.");
    }
    if (
      !stanceState.left.includes("Attacking") ||
      !stanceState.right.includes("Flinching")
    ) {
      throw new Error(`Winner/loser stances are incorrect: ${JSON.stringify(stanceState)}`);
    }
  } else {
    if (stanceState.beamCenter <= stanceState.stageCenter) {
      throw new Error("Victory beam does not point to the right winner.");
    }
    if (
      !stanceState.left.includes("Flinching") ||
      !stanceState.right.includes("Attacking")
    ) {
      throw new Error(`Winner/loser stances are incorrect: ${JSON.stringify(stanceState)}`);
    }
  }
  if (await page.locator("#resultDialog[open]").count()) {
    throw new Error("Result dialog opened before duel animation.");
  }
  await page.locator("#resultDialog[open]").waitFor({ timeout: 30000 });
  if (await page.locator("#duelCinematic").count()) {
    throw new Error("Duel animation did not clean up after completion.");
  }
  console.log("PASS duel cinematic played before result dialog.");
} finally {
  await browser.close();
}
