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
}, 17);

try {
  await page.goto(process.env.FLOCKADE_URL || "http://localhost:3000", {
    waitUntil: "networkidle",
  });
  await page.locator("#pveButton").click();
  await page.locator("#startPveButton").click();
  if (!(await page.locator(".piece-choice").count())) {
    await page.waitForTimeout(1400);
  }
  const firstChoice = page.locator(".piece-choice").first();
  if ((await firstChoice.getAttribute("data-piece-id")) !== "scribe-risen") {
    throw new Error("Seeded movement-piece candidate was not found.");
  }
  await firstChoice.click();
  const target = page.locator(".tile.is-actionable").first();
  const targetSide = await target.getAttribute("data-side");
  const targetIndex = await target.getAttribute("data-index");
  await target.click();

  const previewButton = page.locator(`[data-preview-side="${targetSide}"]`);
  await previewButton.waitFor();
  if (await previewButton.isDisabled()) {
    throw new Error("Preview button should be enabled after tentative placement.");
  }
  await previewButton.click();
  await page.locator("#gameScreen.is-settling").waitFor({ timeout: 5000 });
  await page.locator("#gameScreen.is-settling").waitFor({ state: "detached", timeout: 15000 });
  if ((await previewButton.innerText()) !== "重新推演") {
    throw new Error("Preview did not finish in a replayable state.");
  }
  if ((await page.locator('.tile[data-piece-id="scribe-risen"]').count()) !== 1) {
    throw new Error("Previewed piece is missing from the displayed board.");
  }

  await page.locator(`.tile[data-side="${targetSide}"][data-index="${targetIndex}"]`).click();
  if (await page.locator(".tile.is-pending-target").count()) {
    throw new Error("Second click did not confirm the placement.");
  }
  console.log("PASS movement preview and second-click confirmation.");
} finally {
  await browser.close();
}
