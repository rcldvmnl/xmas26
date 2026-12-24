import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createScene } from "../src/tree/scene.js";
import { GRID_COLS, GRID_ROWS } from "../src/utils/math3d.js";

describe("ASCII scene rasterizer", () => {
  const banner = "M E R R Y   C H R I S T M A S   B E L A";
  const scene = createScene({ bannerMessage: banner });

  it("allocates reusable typed buffers for 88x74 grid", () => {
    assert.equal(scene.cols, GRID_COLS);
    assert.equal(scene.rows, GRID_ROWS);
    assert.equal(scene.chars.length, GRID_COLS * GRID_ROWS);
    assert.equal(scene.r.length, GRID_COLS * GRID_ROWS);
    assert.equal(scene.g.length, GRID_COLS * GRID_ROWS);
    assert.equal(scene.b.length, GRID_COLS * GRID_ROWS);
  });

  it("shows only snow & ground during prelude (t = 0.4s)", () => {
    const info = scene.render(0.4, 0);
    assert.equal(info.activeLights, 0);
    assert.ok(info.letterCount > 100 && info.letterCount < 2000);
  });

  it("grows tree foliage and advances active lights from 0 to 170", () => {
    const early = scene.render(3.5, 0);
    assert.equal(early.activeLights, 0);
    assert.ok(early.letterCount > 800);

    const midLights = scene.render(9.2, 0);
    assert.ok(midLights.activeLights > 20 && midLights.activeLights < 170);

    const full = scene.render(18.5, 0);
    assert.equal(full.activeLights, 170);
    assert.ok(full.letterCount > 2500);
  });

  it("renders banner message characters after T_MSG", () => {
    scene.render(19.0, 0);
    const row = GRID_ROWS - 14;
    let line = "";
    for (let x = 0; x < GRID_COLS; x++) {
      const code = scene.chars[row * GRID_COLS + x];
      line += code ? String.fromCharCode(code) : " ";
    }
    assert.ok(line.includes("M E R R Y"), `expected banner in row, got: ${line}`);
    assert.ok(line.includes("B E L A"), `expected Bela in row, got: ${line}`);
  });

  it("supports sparkle ripple wave and beat pulse without throwing or NaN colors", () => {
    scene.triggerRipple(19.0);
    const info = scene.render(19.25, 0.5, { beatPulse: 0.85 });
    assert.ok(Number.isFinite(info.rotationDeg));
    for (let i = 0; i < scene.chars.length; i++) {
      assert.ok(scene.r[i] >= 0 && scene.r[i] <= 255);
      assert.ok(scene.g[i] >= 0 && scene.g[i] <= 255);
      assert.ok(scene.b[i] >= 0 && scene.b[i] <= 255);
    }
  });
});
