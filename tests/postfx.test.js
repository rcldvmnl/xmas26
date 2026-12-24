import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createScene } from "../src/tree/scene.js";
import { GRID_COLS, GRID_ROWS, projectPoint } from "../src/utils/math3d.js";

describe("optical scene buffers and interactive effects", () => {
  const scene = createScene({ bannerMessage: "M E R R Y   C H R I S T M A S   B E L A" });

  it("exposes depthMap and emissive typed buffers matching grid dimensions", () => {
    assert.equal(scene.depthMap.length, GRID_COLS * GRID_ROWS);
    assert.equal(scene.emissive.length, GRID_COLS * GRID_ROWS);
    assert.ok(scene.depthMap instanceof Uint8Array);
    assert.ok(scene.emissive instanceof Uint8Array);
  });

  it("returns normalized starScreen coordinates and emissive energy after T_STAR", () => {
    const before = scene.render(4.0, 0);
    assert.equal(before.starScreen.intensity, 0);

    const burst = scene.render(11.6, 0);
    assert.ok(burst.starScreen.x > 0.2 && burst.starScreen.x < 0.8);
    assert.ok(burst.starScreen.y > 0.0 && burst.starScreen.y < 0.4);
    assert.ok(burst.starScreen.intensity > 0.5);
    assert.ok(burst.starScreen.flash > 0.3);

    let maxEmissive = 0;
    for (let i = 0; i < scene.emissive.length; i++) {
      if (scene.emissive[i] > maxEmissive) maxEmissive = scene.emissive[i];
    }
    assert.ok(maxEmissive > 180, `expected bright emissive pixels, got ${maxEmissive}`);
  });

  it("populates depthMap across foreground, focal plane, and background", () => {
    scene.render(19.0, 0);
    let minD = 255;
    let maxD = 0;
    for (let i = 0; i < scene.depthMap.length; i++) {
      const d = scene.depthMap[i];
      if (d < minD) minD = d;
      if (d > maxD) maxD = d;
    }
    assert.ok(minD < 120, `expected foreground/focal depth < 120, got ${minD}`);
    assert.ok(maxD > 160, `expected background depth > 160, got ${maxD}`);
  });

  it("handles blizzard, supernova, fireflies, and 3D pitch cleanly without NaN", () => {
    scene.triggerBlizzard(19.0);
    scene.triggerSupernova(19.0);
    scene.addFirefly(0.5, 0.4, 19.0);
    scene.addFirefly(0.55, 0.38, 19.05);

    const info = scene.render(19.25, 0.6, { pitch: 0.22, beatPulse: 0.7 });
    assert.ok(info.supernova > 0.4);
    assert.ok(Number.isFinite(info.starScreen.x));
    assert.ok(Number.isFinite(info.starScreen.y));
    for (let i = 0; i < scene.chars.length; i++) {
      assert.ok(scene.r[i] >= 0 && scene.r[i] <= 255);
      assert.ok(scene.g[i] >= 0 && scene.g[i] <= 255);
      assert.ok(scene.b[i] >= 0 && scene.b[i] <= 255);
      assert.ok(scene.depthMap[i] >= 0 && scene.depthMap[i] <= 255);
      assert.ok(scene.emissive[i] >= 0 && scene.emissive[i] <= 255);
    }
  });

  it("shifts projection smoothly with vertical pitch angle", () => {
    const neutral = projectPoint(0, 0.5, 0, GRID_COLS, GRID_ROWS);
    const tilted = projectPoint(0, 0.5, 0.3, GRID_COLS, GRID_ROWS);
    assert.ok(Math.abs(neutral.y - tilted.y) > 0.1 || Math.abs(neutral.depth - tilted.depth) > 0.1);
  });
});
