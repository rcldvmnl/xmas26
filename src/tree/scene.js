import { createRng } from "../utils/prng.js";
import {
  CELL_ASPECT,
  clamp,
  GRID_COLS,
  GRID_ROWS,
  GROUND,
  normalize3,
  projectPoint,
  STAR_Y,
  TAU,
  Y0,
  Y1,
} from "../utils/math3d.js";
import { buildTreeGeometry, KIND } from "./geometry.js";
import {
  bannerCharsShown,
  getPhaseLabel,
  ROTATION_SPEED_DEG,
  starState,
  T_MSG,
} from "./timeline.js";

const RAMP = " .:-=+~*^voX%&W#@";
const RAMP_CODES = new Uint8Array(RAMP.length);
for (let i = 0; i < RAMP.length; i++) RAMP_CODES[i] = RAMP.charCodeAt(i);

const GIFT_RAMP = " .:=+oxX#%";
const GIFT_RAMP_CODES = new Uint8Array(GIFT_RAMP.length);
for (let i = 0; i < GIFT_RAMP.length; i++) GIFT_RAMP_CODES[i] = GIFT_RAMP.charCodeAt(i);

const LIGHT_DIR = normalize3(0.45, 0.58, 0.68);
const BG_R = 6;
const BG_G = 8;
const BG_B = 18;

const BANNER_COLORS = [
  [248, 76, 80],   // RED
  [255, 200, 92],  // GOLD
  [76, 212, 120],  // GREEN_BOX
];

// Ground gift positions matching geometry.js for soft contact shadows & color bounce
const GIFT_FOOTPRINTS = [
  { a: 0.3, dist: 0.8, rad: 0.28, r: 240, g: 55, b: 60 },
  { a: 1.35, dist: 0.84, rad: 0.25, r: 50, g: 112, b: 240 },
  { a: 2.35, dist: 0.78, rad: 0.29, r: 255, g: 196, b: 78 },
  { a: 3.35, dist: 0.83, rad: 0.26, r: 240, g: 60, b: 65 },
  { a: 4.25, dist: 0.79, rad: 0.27, r: 50, g: 185, b: 92 },
  { a: 5.05, dist: 0.84, rad: 0.22, r: 235, g: 238, b: 248 },
  { a: 5.75, dist: 0.82, rad: 0.26, r: 255, g: 198, b: 84 },
];

function byte(v) {
  return v <= 0 ? 0 : v >= 255 ? 255 : v | 0;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1), 0, 1);
  return t * t * (3 - 2 * t);
}

export function createScene({
  bannerMessage = "M E R R Y   C H R I S T M A S   B E L A",
  cols = GRID_COLS,
  rows = GRID_ROWS,
  seed = 20261225,
} = {}) {
  const geo = buildTreeGeometry(seed);
  const rng = createRng(seed + 77);
  const total = cols * rows;

  const chars = new Uint8Array(total);
  const r = new Uint8Array(total);
  const g = new Uint8Array(total);
  const b = new Uint8Array(total);
  const zBuf = new Float32Array(total);

  // Optical auxiliary buffers for WebGL Depth-of-Field, Bloom, Halation & Flare
  // depthMap: 128 = focal plane (sharp), < 128 = foreground, > 128 = background
  const depthMap = new Uint8Array(total);
  const emissive = new Uint8Array(total);

  // Fast local screen-grid subsurface light scattering accumulator
  const scatR = new Float32Array(total);
  const scatG = new Float32Array(total);
  const scatB = new Float32Array(total);
  const scatTmp = new Float32Array(total);

  // Deep twinkling starfield spanning full sky right up to row 0
  const STAR_COUNT = 260;
  const stars = [];
  const starGlyphs = [46, 43, 42, 46, 43, 46, 183]; // . + *
  for (let i = 0; i < STAR_COUNT; i++) {
    stars.push({
      x: Math.floor(rng.random() * cols),
      y: Math.floor(rng.random() * Math.floor(rows * 0.54)),
      glyph: starGlyphs[Math.floor(rng.random() * (starGlyphs.length - 1))],
      phase: rng.random() * TAU,
      speed: 1.0 + rng.random() * 2.4,
      bright: 0.42 + rng.random() * 0.58,
    });
  }

  // Multi-depth drifting snowflakes (background, mid, and close bokeh foreground)
  const FLAKE_COUNT = 128;
  const flakes = [];
  const flakeGlyphs = [42, 43, 46, 111, 46, 43];
  for (let i = 0; i < FLAKE_COUNT; i++) {
    const isForeground = i < 20;
    const isMid = !isForeground && i < 72;
    const depth = isForeground
      ? 1.15 + rng.random() * 0.45
      : isMid
      ? 0.65 + rng.random() * 0.4
      : 0.25 + rng.random() * 0.35;
    flakes.push({
      x: rng.random() * cols,
      y: rng.random() * rows,
      vy: (1.5 + rng.random() * 3.4) * depth,
      drift: (0.45 + rng.random() * 1.55) * depth,
      phase: rng.random() * TAU,
      glyph: isForeground ? (i % 2 === 0 ? 79 : 42) : flakeGlyphs[Math.floor(rng.random() * flakeGlyphs.length)],
      alpha: isForeground ? 0.85 : 0.32 + 0.55 * depth,
      depthByte: isForeground ? 26 + (i % 18) : isMid ? 148 + (i % 25) : 210 + (i % 35),
      foreground: isForeground,
    });
  }

  // Periodic graceful ASCII shooting stars across the upper sky
  const SHOOTING_PERIOD = 9.5;

  // Interactive states
  let rippleStart = -99;
  let blizzardStart = -99;
  let supernovaStart = -99;
  const fireflies = []; // { x, y, birth, vx, vy, hue }
  const MAX_FIREFLIES = 42;

  function triggerRipple(t) {
    rippleStart = t;
  }

  function triggerBlizzard(t) {
    blizzardStart = t;
  }

  function triggerSupernova(t) {
    supernovaStart = t;
    rippleStart = t;
    // Burst luminous wish fireflies outward around the star
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * TAU + Math.random() * 0.3;
      const spd = 8 + Math.random() * 14;
      fireflies.push({
        x: cols * 0.5,
        y: rows * 0.14,
        vx: Math.cos(ang) * spd * 1.3,
        vy: Math.sin(ang) * spd * 0.7 - 2,
        birth: t,
        life: 2.2 + Math.random() * 1.4,
        glyph: i % 3 === 0 ? 42 : i % 3 === 1 ? 43 : 111, // * + o
      });
    }
    while (fireflies.length > MAX_FIREFLIES) fireflies.shift();
  }

  function addFirefly(nx, ny, t) {
    fireflies.push({
      x: clamp(nx, 0, 1) * cols,
      y: clamp(ny, 0, 1) * rows,
      vx: (Math.random() - 0.5) * 4.5,
      vy: -2.2 - Math.random() * 3.5,
      birth: t,
      life: 1.4 + Math.random() * 0.9,
      glyph: Math.random() < 0.45 ? 42 : Math.random() < 0.75 ? 43 : 46, // * + .
    });
    while (fireflies.length > MAX_FIREFLIES) fireflies.shift();
  }

  function putForce(col, row, code, cr, cg, cb, depthByte = 225, em = 0) {
    if (col < 0 || col >= cols || row < 0 || row >= rows) return;
    const idx = row * cols + col;
    chars[idx] = code;
    r[idx] = byte(cr);
    g[idx] = byte(cg);
    b[idx] = byte(cb);
    depthMap[idx] = depthByte;
    if (em > emissive[idx]) emissive[idx] = byte(em);
  }

  function addScatter(col, row, cr, cg, cb, radius = 2) {
    for (let dy = -radius; dy <= radius; dy++) {
      const rr = row + dy;
      if (rr < 0 || rr >= rows) continue;
      for (let dx = -radius; dx <= radius; dx++) {
        const cc = col + dx;
        if (cc < 0 || cc >= cols) continue;
        const d2 = dx * dx + dy * dy;
        if (d2 > radius * radius + 0.5) continue;
        const w = 1 / (1 + d2 * 0.9);
        const idx = rr * cols + cc;
        scatR[idx] += cr * w;
        scatG[idx] += cg * w;
        scatB[idx] += cb * w;
      }
    }
  }

  function diffuseScatter(arr) {
    // Fast separable 3-tap box blur for soft organic SSS light bleeding
    for (let row = 0; row < rows; row++) {
      const base = row * cols;
      for (let col = 1; col < cols - 1; col++) {
        const i = base + col;
        scatTmp[i] = (arr[i - 1] + arr[i] * 2 + arr[i + 1]) * 0.25;
      }
    }
    for (let row = 1; row < rows - 1; row++) {
      const base = row * cols;
      for (let col = 1; col < cols - 1; col++) {
        const i = base + col;
        arr[i] = (scatTmp[i - cols] + scatTmp[i] * 2 + scatTmp[i + cols]) * 0.25;
      }
    }
  }

  function drawShootingStar(t) {
    const phase = (t + 2.8) % SHOOTING_PERIOD;
    if (phase > 1.35) return;
    const p = phase / 1.35;
    const sx = cols * (0.14 + p * 0.62);
    const sy = rows * (0.06 + p * 0.22);
    const tailLen = 9;
    const fade = Math.sin(p * Math.PI);
    for (let k = 0; k < tailLen; k++) {
      const tx = Math.round(sx - k * 1.1);
      const ty = Math.round(sy - k * 0.42);
      const w = Math.pow(1 - k / tailLen, 1.45) * fade;
      const code = k === 0 ? 64 : k < 3 ? 42 : k < 6 ? 61 : 46; // @ * = .
      putForce(
        tx,
        ty,
        code,
        255 * w,
        232 * w,
        175 * w,
        235,
        220 * w
      );
    }
  }

  function drawSkyAndGround(t, rotRad, cosY, sinY, cosP, sinP, blizzardFactor, activeLightsRatio) {
    // Twinkling night stars (distant background depth -> softly blurred by DoF!)
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const tw = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
      const val = s.bright * tw;
      const em = val > 0.78 ? (val - 0.6) * 240 : 0;
      putForce(
        s.x,
        s.y,
        s.glyph,
        BG_R + 205 * val,
        BG_G + 216 * val,
        BG_B + 245 * val,
        238,
        em
      );
    }

    drawShootingStar(t);

    // Pre-project gift ground positions for soft contact shadows & colored snow bounce
    const giftProj = [];
    for (let i = 0; i < GIFT_FOOTPRINTS.length; i++) {
      const gf = GIFT_FOOTPRINTS[i];
      const gx = Math.cos(gf.a) * gf.dist;
      const gz = Math.sin(gf.a) * gf.dist;
      const rx = gx * cosY + gz * sinY;
      const rz = -gx * sinY + gz * cosY;
      const ry = GROUND * cosP - rz * sinP;
      const fz = GROUND * sinP + rz * cosP;
      const p = projectPoint(rx, ry, fz, cols, rows, CELL_ASPECT);
      giftProj.push({ x: p.x, y: p.y, rad: gf.rad * p.scale, r: gf.r, g: gf.g, b: gf.b });
    }

    // Center of tree ground shadow
    const cyBase = GROUND * cosP;
    const czBase = GROUND * sinP;
    const treeShadowCenter = projectPoint(0, cyBase, czBase, cols, rows, CELL_ASPECT);

    // Receding perspective snow ground plane with SOFT SHADOWS & COLOR BOUNCE
    const horizon = Math.floor(rows * 0.54);
    const giftsVisible = smoothstep(9.2, 11.4, t);

    for (let row = horizon; row < rows; row++) {
      const d = (row - horizon) / Math.max(1, rows - horizon);
      const depthByte = byte(175 - d * 68);
      for (let col = 0; col < cols; col++) {
        const wave = Math.sin(col * 0.21 + row * 0.55 + t * 0.35);
        const density = 0.28 + 0.54 * d;
        const hash = ((col * 73856093) ^ (row * 19349663)) & 255;
        if (hash >= density * 158) continue;

        // Soft elliptical tree canopy shadow directly beneath tree
        const sdx = (col - treeShadowCenter.x) / 21.0;
        const sdy = (row - (treeShadowCenter.y + 1.0)) / 5.5;
        const sDist = Math.hypot(sdx, sdy);
        const treeShadow = 1.0 - 0.68 * (1.0 - smoothstep(0.32, 1.15, sDist));

        // Soft contact shadows + colored light bounce under each rotating present
        let giftShadow = 1.0;
        let bounceR = 0;
        let bounceG = 0;
        let bounceB = 0;
        if (giftsVisible > 0.01) {
          for (let gIdx = 0; gIdx < giftProj.length; gIdx++) {
            const gp = giftProj[gIdx];
            const gdx = (col - gp.x) / (gp.rad * 1.18 + 0.5);
            const gdy = (row - (gp.y + 0.8)) / (gp.rad * 0.34 + 0.5);
            const gd = Math.hypot(gdx, gdy);
            if (gd < 1.25) {
              const pen = 1.0 - smoothstep(0.18, 1.05, gd);
              giftShadow = Math.min(giftShadow, 1.0 - 0.62 * pen * giftsVisible);
            }
            if (gd < 2.2) {
              const bw = (1.0 - gd / 2.2) * 0.22 * giftsVisible;
              bounceR += gp.r * bw;
              bounceG += gp.g * bw;
              bounceB += gp.b * bw;
            }
          }
        }

        // Warm golden fairy-light pool spilling softly onto surrounding snow
        const glowPool = (1.0 - smoothstep(0.2, 1.65, sDist)) * activeLightsRatio * 0.48;
        const shadow = Math.min(treeShadow, giftShadow);

        const code = (col + row) % 7 === 0 ? 45 : d > 0.6 && wave > 0.72 ? 58 : 46;
        const fade = (0.34 + 0.44 * d) * shadow;

        const cr = BG_R + 98 * fade + bounceR + 125 * glowPool;
        const cg = BG_G + 112 * fade + bounceG + 96 * glowPool;
        const cb = BG_B + 152 * fade + bounceB + 46 * glowPool;
        putForce(col, row, code, cr, cg, cb, depthByte, glowPool > 0.16 ? 70 : 0);
      }
    }

    // Background & midground falling snow (wind-swirled during Blizzard!)
    const wind = blizzardFactor * 16.5;
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      if (f.foreground) continue;
      const fx =
        ((f.x + t * wind * (0.4 + 0.6 * (f.alpha)) + Math.sin(t * (0.85 + blizzardFactor * 1.4) + f.phase) * f.drift) %
          cols +
          cols) %
        cols;
      const fy = (f.y + t * f.vy * (1 + blizzardFactor * 1.35)) % rows;
      const bright = f.alpha * (1 + blizzardFactor * 0.35) * ((fy | 0) > horizon ? 0.68 : 1.0);
      putForce(
        fx | 0,
        fy | 0,
        f.glyph,
        BG_R + 225 * bright,
        BG_G + 232 * bright,
        BG_B + 252 * bright,
        f.depthByte,
        bright > 0.72 ? 95 : 0
      );
    }
  }

  function drawForegroundSnow(t, blizzardFactor) {
    const wind = blizzardFactor * 22.0;
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      if (!f.foreground) continue;
      const fx =
        ((f.x + t * wind + Math.sin(t * (1.1 + blizzardFactor * 1.6) + f.phase) * (f.drift + 1.5)) %
          cols +
          cols) %
        cols;
      const fy = (f.y + t * f.vy * (1 + blizzardFactor * 1.5)) % rows;
      const col = fx | 0;
      const row = fy | 0;
      const pulse = 0.72 + 0.28 * Math.sin(t * 2.2 + f.phase);
      putForce(col, row, f.glyph, 226 * pulse, 236 * pulse, 255 * pulse, f.depthByte, 115 * pulse);
    }
  }

  function drawFireflies(t) {
    for (let i = fireflies.length - 1; i >= 0; i--) {
      const ff = fireflies[i];
      const age = t - ff.birth;
      if (age < 0 || age > ff.life) {
        fireflies.splice(i, 1);
        continue;
      }
      const p = age / ff.life;
      const alpha = Math.sin(p * Math.PI);
      const x = ff.x + ff.vx * age + Math.sin(age * 6 + i) * 1.2;
      const y = ff.y + ff.vy * age;
      const col = Math.round(x);
      const row = Math.round(y);
      if (col < 0 || col >= cols || row < 0 || row >= rows) continue;
      putForce(
        col,
        row,
        ff.glyph,
        255 * alpha,
        220 * alpha,
        130 * alpha,
        122,
        245 * alpha
      );
      addScatter(col, row, 0.35 * alpha, 0.24 * alpha, 0.08 * alpha, 2);
    }
  }

  function drawStar(t, cosP, sinP, beatPulse, supernovaBoost) {
    const st = starState(t);
    if (st.on <= 0.01) return { x: 0.5, y: 0.14, intensity: 0, flash: 0 };

    const py = STAR_Y * cosP;
    const pz = STAR_Y * sinP;
    const proj = projectPoint(0, py, pz, cols, rows, CELL_ASPECT);
    const tx = Math.round(proj.x);
    const ty = Math.round(proj.y);
    const flash = Math.min(1, st.flash + supernovaBoost * 0.95);
    const pulse = 1 + 0.08 * Math.sin(t * 3.8) + beatPulse * 0.18 + supernovaBoost * 0.45;
    const reach = (2.0 + 2.8 * st.on) * pulse + flash * 3.8;

    // 8 rotating ASCII light rays
    const rayChars = [45, 47, 124, 92]; // - / | \
    for (let k = 0; k < 8; k++) {
      const ang = (k * TAU) / 8 + 0.14 * Math.sin(t * 0.9) + supernovaBoost * 0.6;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const rayCode = rayChars[Math.round(((ang % Math.PI) + Math.PI) % Math.PI / (Math.PI / 4)) % 4];
      const rLen = (k % 2 === 0 ? reach : reach * 0.72) * (1 + 0.18 * Math.sin(t * 3 + k));
      for (let s = 1.0; s <= rLen; s += 0.58) {
        const rx = Math.round(tx + ca * s * CELL_ASPECT * 0.85);
        const ry = Math.round(ty - sa * s);
        const fade = clamp(1 - s / (rLen + 0.5), 0.15, 1);
        const cr = (255 * (1 - flash) + 255 * flash) * (0.68 + 0.32 * fade + beatPulse * 0.14);
        const cg = (205 * (1 - flash) + 255 * flash) * (0.68 + 0.32 * fade + beatPulse * 0.12);
        const cb = (86 * (1 - flash) + 255 * flash) * (0.68 + 0.32 * fade + beatPulse * 0.2);
        putForce(rx, ry, s < 1.8 ? 35 : flash > 0.35 ? 42 : rayCode, cr, cg, cb, 126, 235 * fade + flash * 40);
      }
    }

    // Crisp luminous core diamond
    const coreG = 215 + 40 * flash;
    const coreB = 105 + 150 * flash;
    putForce(tx, ty, 64, 255, coreG, coreB, 128, 255);
    putForce(tx - 1, ty, 35, 255, coreG, coreB, 128, 255);
    putForce(tx + 1, ty, 35, 255, coreG, coreB, 128, 255);
    putForce(tx, ty - 1, 35, 255, coreG * 0.96, coreB * 0.9, 128, 245);
    putForce(tx, ty + 1, 35, 255, coreG * 0.96, coreB * 0.9, 128, 245);
    putForce(tx - 2, ty, 42, 245, coreG * 0.92, coreB * 0.78, 128, 220);
    putForce(tx + 2, ty, 42, 245, coreG * 0.92, coreB * 0.78, 128, 220);

    addScatter(tx, ty, 0.55 + flash * 0.4, 0.42 + flash * 0.35, 0.16 + flash * 0.3, 4);

    return {
      x: proj.x / cols,
      y: proj.y / rows,
      intensity: Math.min(1.6, st.on * (0.72 + 0.28 * beatPulse + flash * 0.65)),
      flash,
    };
  }

  function drawBanner(t) {
    if (t < T_MSG || !bannerMessage) return;
    const row = rows - 14;
    const x0 = Math.floor((cols - bannerMessage.length) / 2);
    const shown = bannerCharsShown(t, bannerMessage.length);

    const padStart = Math.max(0, x0 - 3);
    const padEnd = Math.min(cols, x0 + shown + 3);
    for (let rr = row - 1; rr <= row + 1; rr++) {
      if (rr < 0 || rr >= rows) continue;
      for (let cc = padStart; cc < padEnd; cc++) {
        const idx = rr * cols + cc;
        chars[idx] = 0;
        r[idx] = BG_R;
        g[idx] = BG_G;
        b[idx] = BG_B;
        depthMap[idx] = 128; // keep banner razor sharp
        emissive[idx] = 0;
      }
    }

    for (let i = 0; i < shown; i++) {
      const ch = bannerMessage[i];
      if (ch === " ") continue;
      const tint = BANNER_COLORS[(Math.floor(i / 2) + Math.floor(t * 1.5)) % 3];
      const shimmer = 0.85 + 0.25 * Math.sin(t * 5.0 + i * 0.55);
      putForce(
        x0 + i,
        row,
        ch.charCodeAt(0),
        tint[0] * shimmer,
        tint[1] * shimmer,
        tint[2] * shimmer,
        128,
        145 * shimmer
      );
    }
  }

  function render(
    t,
    userYaw = 0,
    { ambientOnly = false, beatPulse = 0, pitch = 0, skipGridBanner = false } = {}
  ) {
    chars.fill(0);
    r.fill(BG_R);
    g.fill(BG_G);
    b.fill(BG_B);
    zBuf.fill(999.0);
    depthMap.fill(238);
    emissive.fill(0);
    scatR.fill(0);
    scatG.fill(0);
    scatB.fill(0);

    const rotDeg = t * ROTATION_SPEED_DEG + (userYaw * 180) / Math.PI;
    const rotRad = (rotDeg * Math.PI) / 180;
    const cosY = Math.cos(rotRad);
    const sinY = Math.sin(rotRad);
    const safePitch = clamp(pitch, -0.32, 0.32);
    const cosP = Math.cos(safePitch);
    const sinP = Math.sin(safePitch);

    // Count active lights for snow warm bounce pool
    let activeLights = 0;
    for (let i = 0; i < geo.lights.length; i++) {
      if (t >= geo.lights[i].t0) activeLights++;
    }
    const activeLightsRatio = activeLights / Math.max(1, geo.lights.length);

    // Blizzard wind intensity curve
    const blizAge = t - blizzardStart;
    const blizzardFactor =
      blizAge >= 0 && blizAge < 4.5
        ? Math.sin((blizAge / 4.5) * Math.PI) * 1.15
        : 0;

    // Supernova wish intensity curve
    const supAge = t - supernovaStart;
    const supernovaBoost =
      supAge >= 0 && supAge < 2.2 ? Math.pow(1 - supAge / 2.2, 1.8) : 0;

    drawSkyAndGround(t, rotRad, cosY, sinY, cosP, sinP, blizzardFactor, activeLightsRatio);

    // Interactive golden ripple wave traveling up tree
    const rippleAge = t - rippleStart;
    const rippleActive = rippleAge >= 0 && rippleAge < 1.9;
    const rippleY = Y0 + (rippleAge / 1.45) * (Y1 + 0.25 - Y0);

    const pos = geo.pos;
    const nrm = geo.nrm;
    const col = geo.col;
    const aoArr = geo.ao;
    const t0Arr = geo.t0;
    const kindArr = geo.kind;
    const phaseArr = geo.phase;
    const center = geo.center;
    const popArr = geo.pop;
    const count = geo.count;

    // First mini-pass: deposit warm golden light from active fairy lights into local SSS scatter field
    for (let i = 0; i < geo.lights.length; i++) {
      const l = geo.lights[i];
      if (t < l.t0) continue;
      const rx = l.x * cosY + l.z * sinY;
      const rz = -l.x * sinY + l.z * cosY;
      const ry = l.y * cosP - rz * sinP;
      const fz = l.y * sinP + rz * cosP;
      const proj = projectPoint(rx, ry, fz, cols, rows, CELL_ASPECT);
      const tw = 0.65 + 0.35 * Math.sin(t * 4.2 + l.phase) + beatPulse * 0.45;
      addScatter(Math.round(proj.x), Math.round(proj.y), 0.22 * tw, 0.16 * tw, 0.055 * tw, 2);
    }

    // Smoothly diffuse SSS field across neighboring pine needles & ornaments
    diffuseScatter(scatR);
    diffuseScatter(scatG);
    diffuseScatter(scatB);

    const lx = LIGHT_DIR[0];
    const ly = LIGHT_DIR[1];
    const lz = LIGHT_DIR[2];
    const fadeScale = ambientOnly ? 0.72 : 1.0;

    for (let i = 0; i < count; i++) {
      const age = t - t0Arr[i];
      if (age < 0) continue;

      const i3 = i * 3;
      let px = pos[i3];
      let py = pos[i3 + 1];
      let pz = pos[i3 + 2];

      const kind = kindArr[i];

      if (popArr[i] && age < 0.32) {
        const p = age / 0.32;
        const scale = p < 0.7 ? (p / 0.7) * 1.18 : 1.18 - ((p - 0.7) / 0.3) * 0.18;
        const cx = center[i3];
        const cy = center[i3 + 1];
        const cz = center[i3 + 2];
        px = cx + (px - cx) * scale;
        py = cy + (py - cy) * scale;
        pz = cz + (pz - cz) * scale;
      }

      // Rotate Y then X (interactive 3D pitch orbit)
      const rx = px * cosY + pz * sinY;
      const rz0 = -px * sinY + pz * cosY;
      const ry = py * cosP - rz0 * sinP;
      const rz = py * sinP + rz0 * cosP;

      const proj = projectPoint(rx, ry, rz, cols, rows, CELL_ASPECT);
      const colIdx = Math.round(proj.x);
      const rowIdx = Math.round(proj.y);
      if (colIdx < 0 || colIdx >= cols || rowIdx < 0 || rowIdx >= rows) continue;
      const idx = rowIdx * cols + colIdx;
      if (proj.depth >= zBuf[idx]) continue;

      // Rotate normal
      const nx0 = nrm[i3];
      const ny0 = nrm[i3 + 1];
      const nz0 = nrm[i3 + 2];
      const nx = nx0 * cosY + nz0 * sinY;
      const nz1 = -nx0 * sinY + nz0 * cosY;
      const ny = ny0 * cosP - nz1 * sinP;
      const nz = ny0 * sinP + nz1 * cosP;

      const ndotlRaw = nx * lx + ny * ly + nz * lz;
      const ndotl = Math.max(0, ndotlRaw);
      const ao = aoArr[i];

      let cr = col[i3];
      let cg = col[i3 + 1];
      let cb = col[i3 + 2];
      let lum = (0.3 + 0.78 * ndotl) * ao;
      let glyphCode = 0;
      let em = 0;

      // Read local subsurface scattering light from nearby fairy lights & star
      const sR = scatR[idx];
      const sG = scatG[idx];
      const sB = scatB[idx];

      if (kind === KIND.NEEDLE || kind === KIND.SNOW) {
        // Wrap diffuse + back-lit subsurface translucency for glowing evergreen silhouette
        const wrap = Math.max(0, (ndotlRaw + 0.45) / 1.45);
        const sssBack = Math.pow(Math.max(0, -ndotlRaw), 2.2) * 0.42;
        lum = (0.28 + 0.74 * wrap) * ao;
        cr += sssBack * 0.14 + sR * 0.42;
        cg += sssBack * 0.48 + sG * 0.42;
        cb += sssBack * 0.22 + sB * 0.34;

        // Signature frosted growth wave from the reference .mp4
        if (age < 0.38) {
          const w = 1 - age / 0.38;
          cr = cr + (0.95 - cr) * w * 0.88;
          cg = cg + (0.98 - cg) * w * 0.88;
          cb = cb + (1.0 - cb) * w * 0.88;
          lum = Math.max(lum, 0.85 + 0.25 * w);
          em = Math.max(em, 185 * w);
        } else if (kind === KIND.SNOW) {
          em = 55;
        }
        const rIdx = Math.min(RAMP_CODES.length - 1, Math.max(1, (lum * (RAMP_CODES.length - 1)) | 0));
        glyphCode = RAMP_CODES[rIdx];
      } else if (kind === KIND.INNER) {
        glyphCode = 46; // .
        lum *= 0.58;
        cr += sR * 0.18;
        cg += sG * 0.18;
        cb += sB * 0.12;
      } else if (kind === KIND.TRUNK) {
        glyphCode = ndotl > 0.45 ? 124 : 35; // | #
        lum = 0.42 + 0.62 * ndotl;
        cr += sR * 0.22;
        cg += sG * 0.16;
      } else if (kind === KIND.TINSEL) {
        const spec = Math.pow(Math.max(0, nz * 0.85 + ny * 0.4), 5);
        const glint = 0.85 + 0.32 * Math.sin(t * 4.5 + phaseArr[i]) + beatPulse * 0.2;
        lum = (0.58 + 0.58 * ndotl + spec * 0.65) * glint;
        glyphCode = spec > 0.4 ? 64 : ndotl > 0.45 ? 35 : 61;
        em = 95 + spec * 145;
      } else if (kind === KIND.BALL) {
        // Translucent glass ornament with Fresnel rim glow + specular highlight
        const spec = Math.pow(Math.max(0, ndotl), 10);
        const fresnel = Math.pow(1 - Math.abs(nz), 2.4) * 0.6;
        lum = 0.42 + 0.72 * ndotl + spec * 0.75 + fresnel * 0.35;
        cr += spec * 0.65 + fresnel * 0.28 + sR * 0.3;
        cg += spec * 0.62 + fresnel * 0.24 + sG * 0.26;
        cb += spec * 0.65 + fresnel * 0.32 + sB * 0.22;
        glyphCode = spec > 0.45 ? 64 : ndotl > 0.55 ? 79 : ndotl > 0.25 ? 111 : 43;
        em = spec * 235 + fresnel * 95;
      } else if (kind === KIND.LIGHT) {
        const tw = 0.58 + 0.42 * Math.sin(t * 4.2 + phaseArr[i]);
        const flash = age < 0.25 ? 1.4 : 1.0;
        lum = (0.82 + 0.48 * tw + beatPulse * 0.46 + supernovaBoost * 0.55) * flash;
        glyphCode = tw > 0.72 || beatPulse > 0.55 ? 64 : tw > 0.45 ? 42 : 111;
        em = 195 + tw * 60;
      } else if (kind === KIND.GIFT) {
        const gIdx = Math.min(GIFT_RAMP_CODES.length - 1, Math.max(2, ((0.25 + 0.75 * ndotl) * (GIFT_RAMP_CODES.length - 1)) | 0));
        glyphCode = GIFT_RAMP_CODES[gIdx];
        lum = (0.45 + 0.76 * ndotl) * ao;
        cr += sR * 0.2;
        cg += sG * 0.18;
        cb += sB * 0.16;
      }

      if (rippleActive) {
        const dist = Math.abs(py - rippleY);
        if (dist < 0.15) {
          const boost = (1 - dist / 0.15) * (1 - rippleAge / 1.9);
          cr += 0.92 * boost;
          cg += 0.74 * boost;
          cb += 0.28 * boost;
          lum += 0.72 * boost;
          em = Math.max(em, 235 * boost);
          if (boost > 0.48 && kind !== KIND.INNER) glyphCode = 42;
        }
      }

      zBuf[idx] = proj.depth;
      chars[idx] = glyphCode;
      r[idx] = byte(cr * lum * 255 * fadeScale);
      g[idx] = byte(cg * lum * 255 * fadeScale);
      b[idx] = byte(cb * lum * 255 * fadeScale);
      // Focal plane at depth ~3.35 -> byte 128; closer < 128, farther > 128
      depthMap[idx] = byte(128 + (proj.depth - 3.35) * 62);
      emissive[idx] = byte(em * fadeScale);
    }

    const starScreen = drawStar(t, cosP, sinP, beatPulse, supernovaBoost);
    drawFireflies(t);
    drawForegroundSnow(t, blizzardFactor);
    if (!ambientOnly && !skipGridBanner) drawBanner(t);

    let letterCount = 0;
    for (let i = 0; i < total; i++) {
      if (chars[i] > 0) letterCount++;
    }

    return {
      t,
      rotationDeg: ((rotDeg % 360) + 360) % 360,
      activeLights,
      letterCount,
      phase: getPhaseLabel(t),
      totalLights: geo.lights.length,
      starScreen,
      supernova: supernovaBoost,
      blizzard: blizzardFactor,
    };
  }

  return {
    cols,
    rows,
    chars,
    r,
    g,
    b,
    depthMap,
    emissive,
    render,
    triggerRipple,
    triggerBlizzard,
    triggerSupernova,
    addFirefly,
    bannerMessage,
  };
}
