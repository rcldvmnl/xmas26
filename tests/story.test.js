import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { GRID_COLS, GRID_ROWS, projectPoint, STAR_Y } from "../story/src/utils/math3d.js";
import { buildMosaicGlyphs } from "../story/src/tree/bannerArt.js";
import { createScene } from "../story/src/tree/scene.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STORY_DIR = path.resolve(__dirname, "..", "story");

function walkFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else out.push(full);
  }
  return out;
}

test("story folder contains all required standalone files", () => {
  const required = [
    "index.html",
    "styles/story.css",
    "src/main.js",
    "src/utils/prng.js",
    "src/utils/math3d.js",
    "src/tree/timeline.js",
    "src/tree/geometry.js",
    "src/tree/scene.js",
    "src/tree/postfx.js",
    "src/tree/bannerArt.js",
    "src/tree/renderer.js",
    "src/audio/sound.js",
  ];
  for (const rel of required) {
    assert.ok(fs.existsSync(path.join(STORY_DIR, rel)), `Missing story/${rel}`);
  }
});

test("story contains zero references to Bela or Isabela", () => {
  const files = walkFiles(STORY_DIR);
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    const rel = path.relative(STORY_DIR, file);
    assert.ok(!/isabela/i.test(content), `Found "isabela" in story/${rel}`);
    assert.ok(!/\bbela\b/i.test(content), `Found "bela" in story/${rel}`);
  }
});

test("story HTML excludes gallery, envelope, letter, code-panel, and em-dashes", () => {
  const html = fs.readFileSync(path.join(STORY_DIR, "index.html"), "utf8");
  for (const forbidden of ["gallery", "envelope", "code-panel", "memories", "—"]) {
    assert.ok(
      !html.toLowerCase().includes(forbidden.toLowerCase()),
      `Found forbidden token "${forbidden}" in story/index.html`
    );
  }
  // Also make sure there is no letter button/panel (note "letters" HUD telemetry only lives in renderer.js)
  assert.ok(!/\bletter\b/i.test(html), "Found 'letter' in story/index.html");
});

test("story math3d uses native 9:16 Story grid and keeps star below IG top safe zone", () => {
  assert.equal(GRID_COLS, 90);
  assert.equal(GRID_ROWS, 101);
  const starProj = projectPoint(0, STAR_Y, 0, GRID_COLS, GRID_ROWS);
  const starNormY = starProj.y / GRID_ROWS;
  assert.ok(starNormY > 0.1 && starNormY < 0.18, `starNormY out of safe zone: ${starNormY}`);
});

test("story bannerArt builds clean 7-row ASCII-mosaic 2026", () => {
  const mosaic = buildMosaicGlyphs("2026");
  assert.equal(mosaic.rows, 7);
  assert.equal(mosaic.letters.length, 4);
  assert.equal(mosaic.letters.map((l) => l.ch).join(""), "2026");
  assert.ok(mosaic.cells.length > 40, `Expected >40 mosaic cells, got ${mosaic.cells.length}`);
  for (const c of mosaic.cells) {
    assert.ok(Number.isFinite(c.sx) && Number.isFinite(c.sy), "Non-finite spark offset");
  }
});

test("story scene renders valid buffers and starScreen at t=21.5 without NaN", () => {
  const scene = createScene();
  assert.ok(scene.bannerMessage.includes("2 0 2 6"));
  const info = scene.render(21.5, 0, { beatPulse: 0.4, skipGridBanner: true });
  assert.equal(info.activeLights, 170);
  assert.ok(info.letterCount > 1800, `Expected >1800 letters, got ${info.letterCount}`);
  assert.ok(Number.isFinite(info.starScreen.x) && Number.isFinite(info.starScreen.y));
  assert.ok(info.starScreen.intensity > 0.5);
  assert.equal(scene.depthMap.length, GRID_COLS * GRID_ROWS);
  assert.equal(scene.emissive.length, GRID_COLS * GRID_ROWS);
});
