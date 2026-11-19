import fs from "node:fs";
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
const runtimePath = path.join(
  workspaceRoot,
  ".moddev-cache",
  "3b30-spine-runtimes-js",
  "spine-ts",
  "build",
  "spine-webgl.js",
);
const edgePath = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";

if (!fs.existsSync(playwrightPath)) {
  throw new Error(`Playwright runtime not found: ${playwrightPath}`);
}
if (!fs.existsSync(runtimePath)) {
  throw new Error(`Spine WebGL runtime not found: ${runtimePath}`);
}

const { chromium } = await import(pathToFileURL(playwrightPath).href);
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM_PATH || edgePath,
});
const page = await browser.newPage();
const baseUrl = process.env.FLOCKADE_URL || "http://localhost:3000";

try {
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.addScriptTag({ path: runtimePath });
  const images = await page.evaluate(async () => {
    const width = 512;
    const height = 512;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    document.body.append(canvas);
    const gl = canvas.getContext("webgl", {
      alpha: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
    });
    const manager = new spine.webgl.AssetManager(gl, "/assets/avatars/");
    const load = (loader, assetPath) =>
      new Promise((resolve, reject) => loader.call(manager, assetPath, resolve, reject));
    await Promise.all([
      load(manager.loadTextureAtlas, "GhostLamb.atlas"),
      load(manager.loadBinary, "GhostLamb.skel"),
    ]);
    const skeletonData = new spine.SkeletonBinary(
      new spine.AtlasAttachmentLoader(manager.get("GhostLamb.atlas")),
    ).readSkeletonData(manager.get("GhostLamb.skel"));
    const renderer = new spine.webgl.SceneRenderer(canvas, gl, false);
    renderer.camera.viewportWidth = width;
    renderer.camera.viewportHeight = height;
    const specs = [
      ["ananiel", "Flockade/LambWar"],
      ["baraqiel", "Flockade/Farmer"],
      ["ramiel", "Flockade/Blacksmith"],
      ["ratau", "Flockade/TarotReader"],
      ["chazaqiel", "Flockade/Merchant"],
      ["armaros", "Flockade/Priest"],
    ];
    const output = {};
    for (const [id, skinName] of specs) {
      const skeleton = new spine.Skeleton(skeletonData);
      skeleton.setSkinByName(skinName);
      skeleton.setSlotsToSetupPose();
      const animationState = new spine.AnimationState(
        new spine.AnimationStateData(skeletonData),
      );
      animationState.setAnimation(0, `${skinName}/idle`, true);
      animationState.update(0.1);
      animationState.apply(skeleton);
      skeleton.updateWorldTransform();
      const offset = new spine.Vector2();
      const size = new spine.Vector2();
      skeleton.getBounds(offset, size, []);
      renderer.camera.zoom = Math.max(size.x / width, size.y / height) * 1.18;
      renderer.camera.position.x = offset.x + size.x / 2;
      renderer.camera.position.y = offset.y + size.y / 2;
      renderer.camera.update();
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      renderer.begin();
      renderer.drawSkeleton(skeleton, true);
      renderer.end();
      gl.finish();
      output[id] = canvas.toDataURL("image/png");
    }
    return output;
  });

  for (const [id, dataUrl] of Object.entries(images)) {
    fs.writeFileSync(
      path.join(projectRoot, "public", "assets", "avatars", `npc-${id}.png`),
      Buffer.from(dataUrl.split(",")[1], "base64"),
    );
  }
  console.log(`Rendered ${Object.keys(images).length} NPC avatars.`);
} finally {
  await browser.close();
}
