import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createRng } from "../src/utils/prng.js";
import {
  envelope,
  fibSphere,
  normalize3,
  projectPoint,
  Y0,
  Y1,
} from "../src/utils/math3d.js";

describe("prng", () => {
  it("produces deterministic sequence for same seed", () => {
    const a = createRng(20261225);
    const b = createRng(20261225);
    for (let i = 0; i < 20; i++) {
      assert.equal(a.random(), b.random());
    }
  });

  it("samples without replacement without duplicates", () => {
    const rng = createRng(42);
    const picks = rng.sampleIndices(100, 25);
    assert.equal(picks.length, 25);
    assert.equal(new Set(picks).size, 25);
    assert.ok(picks.every((i) => i >= 0 && i < 100));
  });

  it("uniform respects bounds", () => {
    const rng = createRng(7);
    for (let i = 0; i < 50; i++) {
      const v = rng.uniform(-2.5, 4.5);
      assert.ok(v >= -2.5 && v <= 4.5);
    }
  });
});

describe("math3d", () => {
  it("normalizes 3D vectors to unit length", () => {
    const [nx, ny, nz] = normalize3(3, 4, 0);
    assert.ok(Math.abs(Math.hypot(nx, ny, nz) - 1) < 1e-6);
    assert.ok(Math.abs(nx - 0.6) < 1e-6);
    assert.ok(Math.abs(ny - 0.8) < 1e-6);
  });

  it("fibSphere distributes unit points evenly across sphere", () => {
    const pts = fibSphere(40);
    assert.equal(pts.length, 40 * 3);
    for (let i = 0; i < 40; i++) {
      const len = Math.hypot(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]);
      assert.ok(Math.abs(len - 1) < 1e-4);
    }
  });

  it("envelope tapers from wide base at Y0 to point at Y1", () => {
    const base = envelope(Y0);
    const mid = envelope((Y0 + Y1) / 2);
    const tip = envelope(Y1);
    assert.ok(base > 0.75 && base < 1.15);
    assert.ok(mid > 0.25 && mid < base);
    assert.ok(tip < 0.05);
  });

  it("projects tree origin near center of 88x74 ASCII grid", () => {
    const p = projectPoint(0, 0, 0, 88, 74, 1.55);
    assert.ok(p.x > 38 && p.x < 50, `expected centered x, got ${p.x}`);
    assert.ok(p.y > 28 && p.y < 46, `expected centered y, got ${p.y}`);
    assert.ok(p.depth > 0);
  });
});
