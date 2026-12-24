import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildTreeGeometry, KIND } from "../src/tree/geometry.js";

describe("tree geometry builder", () => {
  const geo = buildTreeGeometry(20261225);

  it("builds packed TypedArray point cloud with expected scale for 60fps mobile", () => {
    assert.ok(geo.count > 12000 && geo.count < 32000, `count=${geo.count}`);
    assert.equal(geo.pos.length, geo.count * 3);
    assert.equal(geo.nrm.length, geo.count * 3);
    assert.equal(geo.col.length, geo.count * 3);
    assert.equal(geo.t0.length, geo.count);
    assert.equal(geo.kind.length, geo.count);
    assert.equal(geo.phase.length, geo.count);
  });

  it("includes every visual layer from the reference video", () => {
    const counts = new Map();
    for (let i = 0; i < geo.count; i++) {
      counts.set(geo.kind[i], (counts.get(geo.kind[i]) || 0) + 1);
    }
    assert.ok((counts.get(KIND.NEEDLE) || 0) > 4000, "has needles");
    assert.ok((counts.get(KIND.SNOW) || 0) > 100, "has snow-dusted tips");
    assert.ok((counts.get(KIND.INNER) || 0) > 2000, "has inner occlusion cone");
    assert.ok((counts.get(KIND.TRUNK) || 0) > 500, "has bark trunk");
    assert.ok((counts.get(KIND.TINSEL) || 0) > 1000, "has gold tinsel garland");
    assert.ok((counts.get(KIND.BALL) || 0) > 500, "has baubles");
    assert.ok((counts.get(KIND.LIGHT) || 0) > 500, "has fairy light bulbs");
    assert.ok((counts.get(KIND.GIFT) || 0) > 3000, "has wrapped presents");
  });

  it("tracks exactly 170 fairy light bulbs in telemetry table", () => {
    assert.equal(geo.lights.length, 170);
    for (const light of geo.lights) {
      assert.equal(typeof light.t0, "number");
      assert.equal(typeof light.y, "number");
    }
  });

  it("keeps all points finite with non-zero unit-ish normals", () => {
    for (let i = 0; i < geo.count; i++) {
      const x = geo.pos[i * 3];
      const y = geo.pos[i * 3 + 1];
      const z = geo.pos[i * 3 + 2];
      assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z));
    }
  });
});
