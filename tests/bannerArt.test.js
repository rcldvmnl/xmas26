import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createBannerArt, buildMosaicGlyphs } from "../src/tree/bannerArt.js";
import { T_MSG, T_READY } from "../src/tree/timeline.js";

describe("bannerArt illuminated ASCII centerpiece", () => {
  it("builds sculpted 7-row ASCII-mosaic cells for BELA", () => {
    const mosaic = buildMosaicGlyphs("BELA");
    assert.equal(mosaic.letters.length, 4);
    assert.ok(mosaic.totalCols > 20);
    assert.equal(mosaic.rows, 7);
    assert.ok(mosaic.cells.length > 70, `expected rich mosaic cells, got ${mosaic.cells.length}`);
    for (const c of mosaic.cells) {
      assert.ok(c.row >= 0 && c.row < 7);
      assert.ok(c.col >= 0 && c.col < mosaic.totalCols);
      assert.equal(typeof c.glyph, "string");
    }
  });

  it("supports fallback names cleanly without throwing", () => {
    const custom = buildMosaicGlyphs("LOVE 2026");
    assert.ok(custom.cells.length > 40);
  });

  it("tracks reveal progress from 0 before T_MSG to 1 by T_READY", () => {
    const banner = createBannerArt({ recipientName: "Bela", width: 1232, height: 1628 });
    assert.equal(banner.getProgress(T_MSG - 0.5).overall, 0);
    const mid = banner.getProgress(T_MSG + 1.5);
    assert.ok(mid.overall > 0.25 && mid.overall < 0.95);
    const done = banner.getProgress(T_READY + 0.5);
    assert.equal(done.overall, 1);
  });

  it("hitTests taps accurately inside the BELA banner zone vs tree zone", () => {
    const banner = createBannerArt({ recipientName: "Bela", width: 1232, height: 1980 });
    assert.equal(banner.hitTest(0.5, 0.3, T_READY + 1), false, "tree top should not hit banner");
    assert.equal(banner.hitTest(0.5, 0.78, T_READY + 1), true, "center of BELA banner should hit");
    assert.equal(banner.hitTest(0.5, 0.78, 5.0), false, "hidden banner before T_MSG should not hit");
  });

  it("triggers celebration burst safely", () => {
    const banner = createBannerArt({ recipientName: "Bela", width: 1232, height: 1628 });
    banner.triggerCelebrate(T_READY + 1);
    assert.ok(banner.getCelebrateBoost(T_READY + 1.1) > 0.5);
    assert.equal(banner.getCelebrateBoost(T_READY + 5.0), 0);
  });
});
