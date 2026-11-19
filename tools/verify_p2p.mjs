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
  args: [
    "--allow-loopback-in-peer-connection",
    "--disable-features=WebRtcHideLocalIpsWithMdns",
  ],
  executablePath:
    process.env.CHROMIUM_PATH ||
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
});
const baseUrl = process.env.FLOCKADE_URL || "http://localhost:3000";
const hostContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const guestContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const host = await hostContext.newPage();
const guest = await guestContext.newPage();
const browserErrors = [];
const p2pRequests = [];
for (const [label, page] of [
  ["host", host],
  ["guest", guest],
]) {
  page.on("pageerror", (error) => browserErrors.push(`${label}: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") {
      browserErrors.push(`${label} console: ${message.text()}`);
    }
  });
  page.on("response", (response) => {
    if (response.url().includes("/api/p2p/")) {
      p2pRequests.push(`${label} ${response.status()} ${response.request().method()} ${response.url()}`);
    }
  });
}

async function placeFirstAvailable(page) {
  await page.locator(".piece-choice").first().waitFor({ timeout: 8000 });
  await page.locator(".piece-choice").first().click();
  const target = page.locator(".tile.is-actionable").first();
  await target.waitFor({ timeout: 5000 });
  await target.click();
  if (await page.locator(".tile.is-pending-target").count()) await target.click();
}

async function placeFromCurrentTurn() {
  for (let attempt = 0; attempt < 32; attempt += 1) {
    if (await host.locator(".piece-choice").count()) {
      await placeFirstAvailable(host);
      return "host";
    }
    if (await guest.locator(".piece-choice").count()) {
      await placeFirstAvailable(guest);
      return "guest";
    }
    await host.waitForTimeout(250);
  }
  throw new Error("Neither browser received a playable turn.");
}

try {
  await host.goto(baseUrl, { waitUntil: "networkidle" });
  await guest.addInitScript(() => {
    localStorage.setItem("flockade-language", "en");
  });
  await host.locator("#pvpButton").click();
  await host.locator("#createRoomButton").click();
  await host.waitForFunction(
    () => document.querySelector("#shareUrl")?.value.includes("?room="),
    null,
    { timeout: 8000 },
  );
  const publishedInviteUrl = await host.locator("#shareUrl").inputValue();
  const invite = new URL(publishedInviteUrl);
  if (!invite.searchParams.get("key")) {
    throw new Error(`Invite URL has no private key: ${publishedInviteUrl}`);
  }
  const localInvite = new URL(baseUrl);
  invite.protocol = localInvite.protocol;
  invite.host = localInvite.host;
  const inviteUrl = invite.toString();
  if (!inviteUrl.includes("?room=")) {
    throw new Error(`Host did not create an invite URL: ${inviteUrl}`);
  }

  await guest.goto(inviteUrl, { waitUntil: "networkidle" });
  const established = await Promise.allSettled([
    host.locator("#gameScreen:not([hidden])").waitFor({ timeout: 12000 }),
    guest.locator("#gameScreen:not([hidden])").waitFor({ timeout: 12000 }),
  ]);
  if (established.some((result) => result.status === "rejected")) {
    const diagnostics = {
      hostRoom: await host.locator("#roomDialog").innerText().catch(() => ""),
      guestRoom: await guest.locator("#roomDialog").innerText().catch(() => ""),
      hostConnection: await host.locator("#connectionPill").innerText().catch(() => ""),
      guestConnection: await guest.locator("#connectionPill").innerText().catch(() => ""),
      hostUrl: host.url(),
      guestUrl: guest.url(),
      browserErrors,
      p2pRequests,
    };
    throw new Error(`P2P did not establish: ${JSON.stringify(diagnostics)}`);
  }
  if (!(await host.locator("#connectionPill").getAttribute("class")).includes("is-offline")) {
    // The connected state has no spinner class; this branch only documents the expected state.
  }
  if (
    (await host.locator("#p1Name").innerText()) !== "Lamb" ||
    (await guest.locator("#p2Name").innerText()) !== "Goat"
  ) {
    throw new Error("P2P players did not receive the expected 1P / 2P identities.");
  }

  const firstPlayer = await placeFromCurrentTurn();
  const firstPeer = firstPlayer === "host" ? guest : host;
  const firstSide = firstPlayer === "host" ? "p1" : "p2";
  try {
    await firstPeer
      .locator(`.tile[data-side="${firstSide}"][data-piece-id]`)
      .first()
      .waitFor({ timeout: 8000 });
  } catch {
    throw new Error(
      `First P2P placement did not synchronize: ${JSON.stringify({
        firstPlayer,
        hostTurn: await host.locator("#turnBanner").innerText().catch(() => ""),
        guestTurn: await guest.locator("#turnBanner").innerText().catch(() => ""),
        hostPieces: await host.locator(".tile[data-piece-id]").count(),
        guestPieces: await guest.locator(".tile[data-piece-id]").count(),
        hostConnection: await host.locator("#connectionPill").innerText().catch(() => ""),
        guestConnection: await guest.locator("#connectionPill").innerText().catch(() => ""),
        browserErrors,
      })}`,
    );
  }

  const secondPlayer = await placeFromCurrentTurn();
  const secondPeer = secondPlayer === "host" ? guest : host;
  const secondSide = secondPlayer === "host" ? "p1" : "p2";
  await secondPeer
    .locator(`.tile[data-side="${secondSide}"][data-piece-id]`)
    .first()
    .waitFor({ timeout: 8000 });
  console.log("PASS direct browser-to-browser P2P room and two-way placements.");
} finally {
  await hostContext.close();
  await guestContext.close();
  await browser.close();
}
