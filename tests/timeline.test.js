import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  smoothstep,
  growTime,
  starState,
  bannerCharsShown,
  beatPulseAt,
  getCodeScrollLine,
  T_GROW,
  T_GARLAND,
  T_BALLS,
  T_LIGHTS,
  T_GIFTS,
  T_STAR,
  T_DROP,
  T_MSG,
  T_CHORUS,
  T_READY,
} from "../src/tree/timeline.js";
import { GROUND, Y1 } from "../src/utils/math3d.js";

describe("timeline choreography", () => {
  it("orders phases in exact song-synced sequence", () => {
    assert.ok(T_GROW[0] > 0.8 && T_GROW[1] < T_GARLAND[0]);
    assert.ok(T_GARLAND[0] < T_BALLS[1]);
    assert.ok(T_BALLS[0] < T_LIGHTS[1]);
    assert.ok(T_LIGHTS[0] < T_GIFTS[1]);
    assert.ok(T_GIFTS[1] <= T_STAR);
    assert.equal(T_STAR, 11.4);
    assert.equal(T_DROP, 15.2);
    assert.equal(T_MSG, 15.2);
    assert.ok(T_DROP < T_CHORUS);
    assert.ok(T_CHORUS < T_READY);
  });

  it("smoothstep clamps smoothly between 0 and 1", () => {
    assert.equal(smoothstep(-1), 0);
    assert.equal(smoothstep(0), 0);
    assert.equal(smoothstep(0.5), 0.5);
    assert.equal(smoothstep(1), 1);
    assert.equal(smoothstep(2), 1);
  });

  it("growTime rises monotonically from GROUND to Y1", () => {
    assert.ok(Math.abs(growTime(GROUND) - T_GROW[0]) < 1e-5);
    assert.ok(Math.abs(growTime(Y1) - T_GROW[1]) < 1e-5);
    assert.ok(growTime(0) > growTime(GROUND) && growTime(0) < growTime(Y1));
  });

  it("starState flashes white at T_STAR and settles to warm gold", () => {
    assert.equal(starState(T_STAR - 0.1).on, 0);
    const burst = starState(T_STAR + 0.02);
    assert.ok(burst.flash > 0.9);
    const settled = starState(T_STAR + 2.0);
    assert.ok(settled.on > 0.99);
    assert.equal(settled.flash, 0);
  });

  it("bannerCharsShown types at ~13 chars/sec after T_MSG", () => {
    assert.equal(bannerCharsShown(T_MSG - 0.2, 39), 0);
    assert.equal(bannerCharsShown(T_MSG + 1.0, 39), 13);
    assert.equal(bannerCharsShown(T_MSG + 10.0, 39), 39);
  });

  it("beatPulseAt stays 0 before chorus and pulses at 150 BPM after", () => {
    assert.equal(beatPulseAt(T_CHORUS - 0.5), 0);
    assert.equal(beatPulseAt(T_CHORUS), 1);
    const midBeat = beatPulseAt(T_CHORUS + 0.2);
    assert.ok(midBeat > 0 && midBeat < 0.5);
  });

  it("getCodeScrollLine advances smoothly through the script", () => {
    const l0 = getCodeScrollLine(0);
    const l1 = getCodeScrollLine(5);
    const l2 = getCodeScrollLine(16);
    assert.ok(l1 > l0);
    assert.ok(l2 > l1);
  });
});
