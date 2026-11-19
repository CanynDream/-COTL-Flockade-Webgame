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
  await page.goto(process.env.FLOCKADE_URL || "http://localhost:3000", {
    waitUntil: "networkidle",
  });
  await page.locator("#pveButton").click();
  await page.locator("#startPveButton").click();
  for (let move = 0; move < 10; move += 1) {
    if (await page.locator("#gameScreen.is-settling").count()) break;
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
  await page.locator("#gameScreen.is-settling").waitFor({ timeout: 6000 });
  if (await page.locator("#duelCinematic").count()) {
    throw new Error("Duel overlay started before board movement completed.");
  }
  const running = await page.evaluate(
    () =>
      document
        .getAnimations()
        .filter((animation) => animation.playState === "running").length,
  );
  if (running === 0) {
    throw new Error("No on-board movement animation is running.");
  }
  console.log("PASS board movement plays before the duel overlay.");
} finally {
  await browser.close();
}
