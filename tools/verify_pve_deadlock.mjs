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
const baseUrl = process.env.FLOCKADE_URL || "http://localhost:3000";
let reproduced = false;

try {
  for (const seed of [11]) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.addInitScript((value) => {
      let state = value >>> 0;
      Math.random = () => {
        state ^= state << 13;
        state ^= state >>> 17;
        state ^= state << 5;
        return (state >>> 0) / 0x1_0000_0000;
      };
    }, seed);
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await page.locator("#pveButton").click();
    await page.locator("#startPveButton").click();

    for (let move = 0; move < 24; move += 1) {
      if (await page.locator("#resultDialog[open]").count()) break;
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
      const log = await page.locator("#roundLog").innerText();
      if (log.includes("的棋盘已满，本回合自动跳过")) {
        reproduced = true;
        await page.waitForTimeout(250);
        const choices = await page.locator(".piece-choice").count();
        const banner = await page.locator("#turnBanner").innerText();
        if (choices === 0) {
          throw new Error(`Deadlock after skipped full board: ${banner}`);
        }
        console.log(`PASS seed=${seed} move=${move} choices=${choices}`);
        break;
      }
    }
    await page.close();
  }
  if (!reproduced) {
    throw new Error("No skipped-board scenario was reached in the seeded search.");
  }
} finally {
  await browser.close();
}
