import { createRng } from "../utils/prng.js";
import {
  envelope,
  fibSphere,
  GROUND,
  normalize3,
  TAU,
  Y0,
  Y1,
} from "../utils/math3d.js";
import {
  growTime,
  T_BALLS,
  T_GARLAND,
  T_GIFTS,
  T_LIGHTS,
} from "./timeline.js";

export const KIND = {
  NEEDLE: 0,
  SNOW: 1,
  INNER: 2,
  TRUNK: 3,
  TINSEL: 4,
  BALL: 5,
  LIGHT: 6,
  GIFT: 7,
};

// Palette matching the reference .mp4 (normalized 0..1 RGB)
const PALETTE = {
  SNOW: [0.91, 0.95, 1.0],
  GOLD: [1.0, 0.78, 0.3],
  BAUBLE_GOLD: [1.0, 0.72, 0.24],
  RED: [0.94, 0.2, 0.22],
  SILVER: [0.84, 0.88, 0.96],
  GREEN_BOX: [0.16, 0.68, 0.32],
  BLUE_BOX: [0.18, 0.42, 0.92],
  WHITE_BOX: [0.92, 0.93, 0.97],
  WARM: [1.0, 0.89, 0.56],
  COOL_LIGHT: [1.0, 0.96, 0.86],
  TRUNK: [0.42, 0.26, 0.14],
  INNER: [0.06, 0.25, 0.1],
};

class PointBuilder {
  constructor() {
    this.pos = [];
    this.nrm = [];
    this.col = [];
    this.ao = [];
    this.t0 = [];
    this.kind = [];
    this.phase = [];
    this.center = [];
    this.pop = [];
  }

  add({ x, y, z, nx, ny, nz, r, g, b, ao = 1, t0 = 0, kind = 0, phase = 0, cx = x, cy = y, cz = z, pop = 0 }) {
    this.pos.push(x, y, z);
    this.nrm.push(nx, ny, nz);
    this.col.push(r, g, b);
    this.ao.push(ao);
    this.t0.push(t0);
    this.kind.push(kind);
    this.phase.push(phase);
    this.center.push(cx, cy, cz);
    this.pop.push(pop);
  }

  pack() {
    const count = this.ao.length;
    return {
      count,
      pos: new Float32Array(this.pos),
      nrm: new Float32Array(this.nrm),
      col: new Float32Array(this.col),
      ao: new Float32Array(this.ao),
      t0: new Float32Array(this.t0),
      kind: new Uint8Array(this.kind),
      phase: new Float32Array(this.phase),
      center: new Float32Array(this.center),
      pop: new Uint8Array(this.pop),
    };
  }
}

export function buildTreeGeometry(seed = 20261225) {
  const rng = createRng(seed);
  const pb = new PointBuilder();
  const tips = [];

  // 1. Whorls of drooping pine branches (denser and longer at the bottom)
  const WHORLS = 24;
  for (let i = 0; i < WHORLS; i++) {
    const y = Y0 + 0.02 + (Y1 - 0.06 - (Y0 + 0.02)) * (i / (WHORLS - 1));
    const u = (y - Y0) / (Y1 - Y0);
    const R = envelope(y) + 0.05;
    const nb = Math.floor(6 + 12 * (1 - u));

    for (let b = 0; b < nb; b++) {
      const a = (TAU * (b + 0.5 * rng.random())) / nb + i * 0.77;
      const L = R * rng.uniform(0.85, 1.08);
      const n = Math.floor(14 + 78 * L);
      const dx = Math.cos(a);
      const dz = Math.sin(a);
      const sx = -dz;
      const sz = dx;

      for (let k = 0; k < n; k++) {
        const s = Math.pow(rng.random(), 0.65);
        const sl = s * L;
        const spread = (0.025 + 0.088 * s) * rng.normal();
        const px = dx * sl + sx * spread;
        const pz = dz * sl + sz * spread;
        const py = y + 0.06 * sl - 0.2 * sl * sl + 0.012 * rng.normal();

        const [nx, ny, nz] = normalize3(
          0.75 * dx + 0.3 * rng.normal(),
          0.75 * 0.55 + 0.3 * rng.normal(),
          0.75 * dz + 0.3 * rng.normal()
        );
        const ao = (0.35 + 0.68 * Math.pow(s, 1.25)) * rng.uniform(0.76, 1.1);
        const isSnow = s > 0.52 && rng.random() < 0.068 * s && ny > 0.42;

        const r = isSnow ? PALETTE.SNOW[0] : 0.1 + 0.12 * rng.random();
        const g = isSnow ? PALETTE.SNOW[1] : 0.46 + 0.36 * rng.random();
        const bl = isSnow ? PALETTE.SNOW[2] : 0.16 + 0.14 * rng.random();

        pb.add({
          x: px,
          y: py,
          z: pz,
          nx,
          ny,
          nz,
          r,
          g,
          b: bl,
          ao: isSnow ? 1.0 : ao,
          t0: growTime(py) + 0.38 * s,
          kind: isSnow ? KIND.SNOW : KIND.NEEDLE,
        });
      }

      const tl = 0.99 * L;
      tips.push([dx * tl, y + 0.06 * tl - 0.2 * tl * tl, dz * tl]);
    }
  }

  // 2. Dark inner cone so falling snow doesn't bleed through the branches
  const INNER_COUNT = 3200;
  for (let i = 0; i < INNER_COUNT; i++) {
    const y = Y0 + (Y1 - 0.1 - Y0) * rng.random();
    const phi = rng.random() * TAU;
    const r = 0.6 * envelope(y);
    const cp = Math.cos(phi);
    const sp = Math.sin(phi);
    const [nx, ny, nz] = normalize3(cp, 0.3, sp);
    pb.add({
      x: cp * r,
      y,
      z: sp * r,
      nx,
      ny,
      nz,
      r: PALETTE.INNER[0],
      g: PALETTE.INNER[1],
      b: PALETTE.INNER[2],
      ao: 0.72,
      t0: growTime(y),
      kind: KIND.INNER,
    });
  }

  // 3. Textured bark trunk
  const TRUNK_COUNT = 800;
  for (let i = 0; i < TRUNK_COUNT; i++) {
    const y = GROUND + rng.random() * (Y0 + 0.1 - GROUND);
    const phi = rng.random() * TAU;
    const cp = Math.cos(phi);
    const sp = Math.sin(phi);
    const bark = 0.75 + 0.25 * Math.sign(Math.sin(phi * 30 + y * 5));
    pb.add({
      x: cp * 0.085,
      y,
      z: sp * 0.085,
      nx: cp,
      ny: 0,
      nz: sp,
      r: PALETTE.TRUNK[0] * bark,
      g: PALETTE.TRUNK[1] * bark,
      b: PALETTE.TRUNK[2] * bark,
      ao: 0.9,
      t0: growTime(y),
      kind: KIND.TRUNK,
    });
  }

  // 4. Gold tinsel garland spiraling upward in draped swags
  const GARLAND_STEPS = 420;
  const turns = 3.6;
  for (let i = 0; i < GARLAND_STEPS; i++) {
    const u = i / (GARLAND_STEPS - 1);
    const yg = Y0 + 0.15 + (Y1 - Y0 - 0.38) * u;
    const ag = TAU * turns * u + 0.9;
    const swag = -0.07 * Math.abs(Math.sin(ag * 2.5));
    const rg = envelope(yg) + 0.075;
    const cp = Math.cos(ag);
    const sp = Math.sin(ag);
    const t0 = T_GARLAND[0] + u * (T_GARLAND[1] - T_GARLAND[0]);

    for (let strand = 0; strand < 3; strand++) {
      const [nx, ny, nz] = normalize3(
        cp + 0.55 * rng.normal(),
        0.3 + 0.55 * rng.normal(),
        sp + 0.55 * rng.normal()
      );
      pb.add({
        x: cp * rg + 0.016 * rng.normal(),
        y: yg + swag + 0.016 * rng.normal(),
        z: sp * rg + 0.016 * rng.normal(),
        nx,
        ny,
        nz,
        r: PALETTE.GOLD[0],
        g: PALETTE.GOLD[1],
        b: PALETTE.GOLD[2],
        ao: 1.0,
        t0,
        kind: KIND.TINSEL,
        phase: rng.random() * TAU,
      });
    }
  }

  // 5. 54 Baubles (mostly red, some gold and silver)
  const baubleSphere = fibSphere(28);
  const BAUBLE_COUNT = 54;
  for (let k = 0; k < BAUBLE_COUNT; k++) {
    const u = (k + rng.random()) / BAUBLE_COUNT;
    const y = Y0 + 0.08 + u * (Y1 - Y0 - 0.36);
    const a = k * 2.39996 + rng.random() * 0.4;
    const rad = envelope(y) + 0.04;
    const cx = Math.cos(a) * rad;
    const cy = y;
    const cz = Math.sin(a) * rad;
    const br = 0.056 + 0.028 * (1 - u);
    const col =
      k % 2 === 0
        ? PALETTE.RED
        : k % 4 === 1
        ? PALETTE.BAUBLE_GOLD
        : PALETTE.SILVER;
    const t0 = T_BALLS[0] + rng.random() * (T_BALLS[1] - T_BALLS[0]);

    for (let j = 0; j < 28; j++) {
      const sx = baubleSphere[j * 3];
      const sy = baubleSphere[j * 3 + 1];
      const sz = baubleSphere[j * 3 + 2];
      pb.add({
        x: cx + sx * br,
        y: cy + sy * br,
        z: cz + sz * br,
        nx: sx,
        ny: sy,
        nz: sz,
        r: col[0],
        g: col[1],
        b: col[2],
        ao: 1.0,
        t0,
        kind: KIND.BALL,
        cx,
        cy,
        cz,
        pop: 1,
      });
    }
  }

  // 6. Exactly 170 twinkling fairy lights on branch tips
  const LIGHT_TARGET = 170;
  const pick = rng.sampleIndices(tips.length, Math.min(LIGHT_TARGET, tips.length));
  const bulbSphere = fibSphere(8);
  const lights = [];

  // Ensure exact count of 170 even if tips were fewer
  for (let i = 0; i < LIGHT_TARGET; i++) {
    const tip = tips[pick[i % pick.length]];
    const t0 = T_LIGHTS[0] + (i / LIGHT_TARGET) * (T_LIGHTS[1] - T_LIGHTS[0]);
    const isWarm = rng.random() < 0.8;
    const col = isWarm ? PALETTE.WARM : PALETTE.COOL_LIGHT;
    const phase = rng.random() * TAU;

    lights.push({ x: tip[0], y: tip[1], z: tip[2], t0, phase });

    for (let j = 0; j < 8; j++) {
      const sx = bulbSphere[j * 3];
      const sy = bulbSphere[j * 3 + 1];
      const sz = bulbSphere[j * 3 + 2];
      pb.add({
        x: tip[0] + sx * 0.028,
        y: tip[1] + sy * 0.028,
        z: tip[2] + sz * 0.028,
        nx: sx,
        ny: sy,
        nz: sz,
        r: col[0],
        g: col[1],
        b: col[2],
        ao: 1.0,
        t0,
        kind: KIND.LIGHT,
        phase,
        cx: tip[0],
        cy: tip[1],
        cz: tip[2],
        pop: 1,
      });
    }
  }

  // 7. 7 Wrapped 3D Presents around the tree base with crossed ribbons & bows
  const gifts = [
    { a: 0.3, dist: 0.8, w: 0.26, h: 0.22, d: 0.24, rot: 0.4, body: PALETTE.RED, rib: PALETTE.GOLD },
    { a: 1.35, dist: 0.84, w: 0.23, h: 0.26, d: 0.23, rot: -0.3, body: PALETTE.BLUE_BOX, rib: PALETTE.GOLD },
    { a: 2.35, dist: 0.78, w: 0.29, h: 0.19, d: 0.23, rot: 0.8, body: PALETTE.GOLD, rib: PALETTE.RED },
    { a: 3.35, dist: 0.83, w: 0.25, h: 0.23, d: 0.23, rot: 0.2, body: PALETTE.RED, rib: PALETTE.SILVER },
    { a: 4.25, dist: 0.79, w: 0.26, h: 0.2, d: 0.24, rot: -0.5, body: PALETTE.GREEN_BOX, rib: PALETTE.RED },
    { a: 5.05, dist: 0.84, w: 0.2, h: 0.24, d: 0.2, rot: 0.4, body: PALETTE.WHITE_BOX, rib: PALETTE.RED },
    { a: 5.75, dist: 0.82, w: 0.26, h: 0.2, d: 0.23, rot: -0.2, body: PALETTE.GOLD, rib: PALETTE.GREEN_BOX },
  ];

  const bowSphere = fibSphere(26);
  const faceNormals = [
    [0, 1, 0],
    [1, 0, 0],
    [-1, 0, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];

  for (let gIdx = 0; gIdx < gifts.length; gIdx++) {
    const g = gifts[gIdx];
    const gx = Math.cos(g.a) * g.dist;
    const gz = Math.sin(g.a) * g.dist;
    const cr = Math.cos(g.rot);
    const sr = Math.sin(g.rot);
    const cx = gx;
    const cy = GROUND + g.h * 0.5;
    const cz = gz;
    const t0 = T_GIFTS[0] + (gIdx / gifts.length) * (T_GIFTS[1] - T_GIFTS[0]);

    const areas = [g.w * g.d, g.h * g.d, g.h * g.d, g.h * g.w, g.h * g.w];
    const sumArea = areas.reduce((acc, v) => acc + v, 0);
    const cdf = [];
    let acc = 0;
    for (const a of areas) {
      acc += a / sumArea;
      cdf.push(acc);
    }

    const GIFT_PTS = 560;
    for (let i = 0; i < GIFT_PTS; i++) {
      const face = rng.weightedChoice(cdf);
      const fa = rng.random() - 0.5;
      const fb = rng.random() - 0.5;
      let lx = 0;
      let ly = 0;
      let lz = 0;

      if (face === 0) {
        lx = fa * g.w;
        ly = g.h * 0.5;
        lz = fb * g.d;
      } else if (face === 1) {
        lx = g.w * 0.5;
        ly = fa * g.h;
        lz = fb * g.d;
      } else if (face === 2) {
        lx = -g.w * 0.5;
        ly = fa * g.h;
        lz = fb * g.d;
      } else if (face === 3) {
        lx = fa * g.w;
        ly = fb * g.h;
        lz = g.d * 0.5;
      } else {
        lx = fa * g.w;
        ly = fb * g.h;
        lz = -g.d * 0.5;
      }

      const fn = faceNormals[face];
      const onX = Math.abs(lx) < 0.026;
      const onZ = Math.abs(lz) < 0.026;
      const isRibbon =
        (face === 0 && (onX || onZ)) ||
        ((face === 1 || face === 2) && onZ) ||
        ((face === 3 || face === 4) && onX);
      const col = isRibbon ? g.rib : g.body;

      // Rotate around Y by g.rot
      const wx = gx + lx * cr - lz * sr;
      const wy = cy + ly;
      const wz = gz + lx * sr + lz * cr;
      const nx = fn[0] * cr - fn[2] * sr;
      const ny = fn[1];
      const nz = fn[0] * sr + fn[2] * cr;

      pb.add({
        x: wx,
        y: wy,
        z: wz,
        nx,
        ny,
        nz,
        r: col[0],
        g: col[1],
        b: col[2],
        ao: isRibbon ? 1.05 : 0.92,
        t0,
        kind: KIND.GIFT,
        cx,
        cy,
        cz,
        pop: 1,
      });
    }

    // 3D Bow loops on top
    for (let side = -1; side <= 1; side += 2) {
      for (let j = 0; j < 26; j++) {
        const sx = bowSphere[j * 3] * 0.038 + side * 0.032;
        const sy = bowSphere[j * 3 + 1] * 0.026 + g.h * 0.5 + 0.028;
        const sz = bowSphere[j * 3 + 2] * 0.022;
        const wx = gx + sx * cr - sz * sr;
        const wy = cy + sy;
        const wz = gz + sx * sr + sz * cr;
        pb.add({
          x: wx,
          y: wy,
          z: wz,
          nx: bowSphere[j * 3],
          ny: bowSphere[j * 3 + 1],
          nz: bowSphere[j * 3 + 2],
          r: g.rib[0],
          g: g.rib[1],
          b: g.rib[2],
          ao: 1.08,
          t0,
          kind: KIND.GIFT,
          cx,
          cy,
          cz,
          pop: 1,
        });
      }
    }
  }

  return {
    ...pb.pack(),
    lights,
    tipsCount: tips.length,
  };
}
