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

try {
  await page.goto(process.env.FLOCKADE_URL || "http://localhost:3000", {
    waitUntil: "networkidle",
  });
  await page.locator("#pveButton").click();
  await page.locator("#startPveButton").click();

  const choice = page.locator(".piece-choice").first();
  if (!(await choice.count())) {
    await page.waitForTimeout(1300);
  }
  await page.locator(".piece-choice").first().hover();
  await page.locator("#pieceInspector:not([hidden])").waitFor();
  if ((await page.locator(".inspector-cycle .cycle-node").count()) !== 3) {
    throw new Error("Candidate inspector does not show the category cycle.");
  }
  const candidateName = await page.locator(".inspector-heading strong").innerText();
  if (!candidateName) throw new Error("Candidate inspector has no piece name.");

  if (await page.locator(".piece-choice").count()) {
    await page.locator(".piece-choice").first().click();
    await page.locator(".tile.is-actionable").first().click();
    await page.waitForTimeout(1400);
  }
  const boardPiece = page.locator(".tile[data-piece-id]").first();
  await boardPiece.waitFor({ timeout: 6000 });
  await boardPiece.hover();
  await page.locator("#pieceInspector:not([hidden])").waitFor();
  console.log(`PASS inspector shows ${candidateName} and board piece descriptions.`);
} finally {
  await browser.close();
}
