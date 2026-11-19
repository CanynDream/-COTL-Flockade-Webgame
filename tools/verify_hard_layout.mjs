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
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });

try {
  await page.goto(process.env.FLOCKADE_URL || "http://localhost:3000", {
    waitUntil: "networkidle",
  });
  await page.locator("#pveButton").click();
  await page.locator('[data-board-mode="hard"]').click();
  await page.locator("#startPveButton").click();
  if (!(await page.locator(".piece-choice").count())) {
    await page.waitForTimeout(1400);
  }
  await page.locator(".piece-choice").first().waitFor({ timeout: 5000 });
  const layout = await page.evaluate(() => {
    const board = document.querySelector('.board[data-mode="hard"]').getBoundingClientRect();
    const dock = document.querySelector("#choiceDock").getBoundingClientRect();
    const card = document.querySelector(".piece-choice").getBoundingClientRect();
    return {
      boardBottom: board.bottom,
      dockBottom: dock.bottom,
      cardBottom: card.bottom,
      viewportHeight: window.innerHeight,
    };
  });
  if (
    layout.boardBottom > layout.viewportHeight ||
    layout.dockBottom > layout.viewportHeight ||
    layout.cardBottom > layout.viewportHeight
  ) {
    throw new Error(`Hard-mode layout does not fit: ${JSON.stringify(layout)}`);
  }
  console.log("PASS 2x3 board and candidate cards fit a 1366x768 viewport.");
} finally {
  await browser.close();
}
