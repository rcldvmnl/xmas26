import { createRng } from "../utils/prng.js";
import {
  CELL_ASPECT,
  clamp,
  GRID_COLS,
  GRID_ROWS,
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

const TINY_RAMP = ".,-~+=*#";
const GIFT_RAMP = " .:=+oxX#%";
const GIFT_RAMP_CODES = new Uint8Array(GIFT_RAMP.length);
for (let i = 0; i < GIFT_RAMP.length; i++) GIFT_RAMP_CODES[i] = GIFT_RAMP.charCodeAt(i);

const LIGHT_DIR = normalize3(0.45, 0.55, 0.7);
const BG_R = 6;
const BG_G = 8;
const BG_B = 18;

const BANNER_COLORS = [
  [248, 70, 74],   // RED
  [255, 196, 86],  // GOLD
  [70, 206, 114],  // GREEN_BOX
];

function byte(v) {
  return v <= 0 ? 0 : v >= 255 ? 255 : v | 0;
}

export function createScene({
  bannerMessage = "M E R R Y   C H R I S T M A S   2 0 2 6",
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

  // Pre-build twinkling starfield matching the deep midnight sky in the video
  const STAR_COUNT = 185;
  const stars = [];
  const starGlyphs = [46, 43, 42, 46, 43, 46]; // . + *
  for (let i = 0; i < STAR_COUNT; i++) {
    stars.push({
      x: Math.floor(rng.random() * cols),
      y: Math.floor(rng.random() * Math.floor(rows * 0.58)),
      glyph: starGlyphs[Math.floor(rng.random() * starGlyphs.length)],
      phase: rng.random() * TAU,
      speed: 1.0 + rng.random() * 2.2,
      bright: 0.45 + rng.random() * 0.55,
    });
  }

  // Pre-build drifting parallax ASCII snowflakes
  const FLAKE_COUNT = 95;
  const flakes = [];
  const flakeGlyphs = [42, 43, 46, 111, 46, 43]; // * + . o
  for (let i = 0; i < FLAKE_COUNT; i++) {
    const depth = 0.35 + rng.random() * 0.85;
    flakes.push({
      x: rng.random() * cols,
      y: rng.random() * rows,
      vy: (1.6 + rng.random() * 3.2) * depth,
      drift: 0.4 + rng.random() * 1.4,
      phase: rng.random() * TAU,
      glyph: flakeGlyphs[Math.floor(rng.random() * flakeGlyphs.length)],
      alpha: 0.38 + 0.55 * depth,
    });
  }

  // Interactive sparkle ripple state (triggered by tapping the tree)
  let rippleStart = -99;

  function triggerRipple(t) {
    rippleStart = t;
  }

  function put(col, row, code, cr, cg, cb, depth = 0.1) {
    if (col < 0 || col >= cols || row < 0 || row >= rows) return;
    const idx = row * cols + col;
    if (depth < zBuf[idx]) {
      zBuf[idx] = depth;
      chars[idx] = code;
      r[idx] = byte(cr);
      g[idx] = byte(cg);
      b[idx] = byte(cb);
    }
  }

  function putForce(col, row, code, cr, cg, cb) {
    if (col < 0 || col >= cols || row < 0 || row >= rows) return;
    const idx = row * cols + col;
    chars[idx] = code;
    r[idx] = byte(cr);
    g[idx] = byte(cg);
    b[idx] = byte(cb);
  }

  function drawSkyAndGround(t) {
    // Twinkling stars
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const tw = 0.55 + 0.45 * Math.sin(t * s.speed + s.phase);
      const val = s.bright * tw;
      putForce(
        s.x,
        s.y,
        s.glyph,
        BG_R + 195 * val,
        BG_G + 206 * val,
        BG_B + 235 * val
      );
    }

    // Receding perspective snow ground plane below horizon
    const horizon = Math.floor(rows * 0.56);
    for (let row = horizon; row < rows; row++) {
      const d = (row - horizon) / Math.max(1, rows - horizon);
      for (let col = 0; col < cols; col++) {
        const wave = Math.sin(col * 0.21 + row * 0.55 + t * 0.35);
        const density = 0.28 + 0.52 * d;
        const hash = ((col * 73856093) ^ (row * 19349663)) & 255;
        if (hash < density * 155) {
          const code = (col + row) % 7 === 0 ? 45 : d > 0.6 && wave > 0.72 ? 58 : 46; // - : .
          const fade = 0.32 + 0.44 * d;
          putForce(
            col,
            row,
            code,
            BG_R + 94 * fade,
            BG_G + 108 * fade,
            BG_B + 148 * fade
          );
        }
      }
    }

    // Falling ASCII snow across whole viewport (sits far back in Z-buffer)
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      const fx = ((f.x + Math.sin(t * 0.8 + f.phase) * f.drift) % cols + cols) % cols;
      const fy = (f.y + t * f.vy) % rows;
      const col = fx | 0;
      const row = fy | 0;
      const bright = f.alpha * (row > horizon ? 0.65 : 1.0);
      putForce(
        col,
        row,
        f.glyph,
        BG_R + 225 * bright,
        BG_G + 232 * bright,
        BG_B + 250 * bright
      );
    }
  }

  function drawStar(t, beatPulse = 0) {
    const st = starState(t);
    if (st.on <= 0.01) return;

    const proj = projectPoint(0, STAR_Y, 0, cols, rows, CELL_ASPECT);
    const tx = Math.round(proj.x);
    const ty = Math.round(proj.y);
    const pulse = 1 + 0.08 * Math.sin(t * 3.8) + beatPulse * 0.16;
    const reach = (2.0 + 2.6 * st.on) * pulse + st.flash * 3.4;

    // 8 rotating ASCII light rays
    const rayChars = [45, 47, 124, 92]; // - / | \
    for (let k = 0; k < 8; k++) {
      const ang = (k * TAU) / 8 + 0.14 * Math.sin(t * 0.9);
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const rayCode = rayChars[Math.round(((ang % Math.PI) + Math.PI) % Math.PI / (Math.PI / 4)) % 4];
      const rLen = (k % 2 === 0 ? reach : reach * 0.68) * (1 + 0.18 * Math.sin(t * 3 + k));
      for (let s = 1.0; s <= rLen; s += 0.6) {
        const rx = Math.round(tx + ca * s * CELL_ASPECT * 0.85);
        const ry = Math.round(ty - sa * s);
        const fade = clamp(1 - s / (rLen + 0.5), 0.15, 1);
        const cr = (255 * (1 - st.flash) + 255 * st.flash) * (0.65 + 0.35 * fade + beatPulse * 0.14);
        const cg = (205 * (1 - st.flash) + 255 * st.flash) * (0.65 + 0.35 * fade + beatPulse * 0.12);
        const cb = (86 * (1 - st.flash) + 255 * st.flash) * (0.65 + 0.35 * fade + beatPulse * 0.2);
        putForce(rx, ry, s < 1.8 ? 35 : st.flash > 0.35 ? 42 : rayCode, cr, cg, cb);
      }
    }

    // Crisp golden core diamond
    const coreColor = [
      255,
      215 + 40 * st.flash,
      105 + 150 * st.flash,
    ];
    putForce(tx, ty, 64, coreColor[0], coreColor[1], coreColor[2]); // @
    putForce(tx - 1, ty, 35, coreColor[0], coreColor[1], coreColor[2]); // #
    putForce(tx + 1, ty, 35, coreColor[0], coreColor[1], coreColor[2]);
    putForce(tx, ty - 1, 35, coreColor[0], coreColor[1] * 0.96, coreColor[2] * 0.9);
    putForce(tx, ty + 1, 35, coreColor[0], coreColor[1] * 0.96, coreColor[2] * 0.9);
    putForce(tx - 2, ty, 42, coreColor[0] * 0.95, coreColor[1] * 0.92, coreColor[2] * 0.78);
    putForce(tx + 2, ty, 42, coreColor[0] * 0.95, coreColor[1] * 0.92, coreColor[2] * 0.78);
  }

  function drawBanner(t) {
    if (t < T_MSG || !bannerMessage) return;
    const row = rows - 7;
    const x0 = Math.floor((cols - bannerMessage.length) / 2);
    const shown = bannerCharsShown(t, bannerMessage.length);

    // Clear dark breathing band behind typed banner (just like the reference .mp4)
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
        tint[2] * shimmer
      );
    }
  }

  function render(t, userYaw = 0, { ambientOnly = false, beatPulse = 0 } = {}) {
    // Clear frame buffers
    chars.fill(0);
    r.fill(BG_R);
    g.fill(BG_G);
    b.fill(BG_B);
    zBuf.fill(999.0);

    drawSkyAndGround(t);

    const rotDeg = ((t * ROTATION_SPEED_DEG) + (userYaw * 180) / Math.PI);
    const rotRad = (rotDeg * Math.PI) / 180;
    const cosY = Math.cos(rotRad);
    const sinY = Math.sin(rotRad);

    // Sparkle ripple traveling up tree (Y0 -> Y1) when tapped
    const rippleAge = t - rippleStart;
    const rippleActive = rippleAge >= 0 && rippleAge < 1.8;
    const rippleY = Y0 + (rippleAge / 1.45) * (Y1 + 0.25 - Y0);

    const lx = LIGHT_DIR[0];
    const ly = LIGHT_DIR[1];
    const lz = LIGHT_DIR[2];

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

    const fadeScale = ambientOnly ? 0.65 : 1.0;

    for (let i = 0; i < count; i++) {
      const age = t - t0Arr[i];
      if (age < 0) continue;

      const i3 = i * 3;
      let px = pos[i3];
      let py = pos[i3 + 1];
      let pz = pos[i3 + 2];

      const kind = kindArr[i];

      // Pop-in scale bounce for baubles, bulbs, and gifts
      if (popArr[i] && age < 0.32) {
        const p = age / 0.32;
        const scale = p < 0.7 ? p / 0.7 * 1.18 : 1.18 - ((p - 0.7) / 0.3) * 0.18;
        const cx = center[i3];
        const cy = center[i3 + 1];
        const cz = center[i3 + 2];
        px = cx + (px - cx) * scale;
        py = cy + (py - cy) * scale;
        pz = cz + (pz - cz) * scale;
      }

      // Rotate around Y axis
      const rx = px * cosY + pz * sinY;
      const rz = -px * sinY + pz * cosY;

      const proj = projectPoint(rx, py, rz, cols, rows, CELL_ASPECT);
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
      const nz = -nx0 * sinY + nz0 * cosY;

      const ndotl = Math.max(0, nx * lx + ny0 * ly + nz * lz);
      const ao = aoArr[i];

      let cr = col[i3];
      let cg = col[i3 + 1];
      let cb = col[i3 + 2];
      let lum = (0.3 + 0.78 * ndotl) * ao;
      let glyphCode = 0;

      if (kind === KIND.NEEDLE || kind === KIND.SNOW) {
        // Signature bright frosted growth wave from the reference .mp4
        if (age < 0.36) {
          const w = 1 - age / 0.36;
          cr = cr + (0.94 - cr) * w * 0.88;
          cg = cg + (0.98 - cg) * w * 0.88;
          cb = cb + (1.0 - cb) * w * 0.88;
          lum = Math.max(lum, 0.85 + 0.25 * w);
        }
        const rIdx = Math.min(RAMP_CODES.length - 1, Math.max(1, (lum * (RAMP_CODES.length - 1)) | 0));
        glyphCode = RAMP_CODES[rIdx];
      } else if (kind === KIND.INNER) {
        glyphCode = 46; // .
        lum *= 0.6;
      } else if (kind === KIND.TRUNK) {
        glyphCode = ndotl > 0.45 ? 124 : 35; // | or #
        lum = 0.45 + 0.65 * ndotl;
      } else if (kind === KIND.TINSEL) {
        const spec = Math.pow(Math.max(0, nz * 0.85 + ny0 * 0.4), 5);
        const glint = 0.85 + 0.3 * Math.sin(t * 4.5 + phaseArr[i]) + beatPulse * 0.16;
        lum = (0.58 + 0.55 * ndotl + spec * 0.6) * glint;
        glyphCode = spec > 0.4 ? 64 : ndotl > 0.45 ? 35 : 61; // @ # =
      } else if (kind === KIND.BALL) {
        const spec = Math.pow(Math.max(0, ndotl), 10);
        lum = 0.42 + 0.72 * ndotl + spec * 0.75;
        cr += spec * 0.6;
        cg += spec * 0.6;
        cb += spec * 0.6;
        glyphCode = spec > 0.45 ? 64 : ndotl > 0.55 ? 79 : ndotl > 0.25 ? 111 : 43; // @ O o +
      } else if (kind === KIND.LIGHT) {
        const tw = 0.58 + 0.42 * Math.sin(t * 4.2 + phaseArr[i]);
        const flash = age < 0.25 ? 1.35 : 1.0;
        lum = (0.78 + 0.45 * tw + beatPulse * 0.42) * flash;
        glyphCode = tw > 0.72 || beatPulse > 0.55 ? 64 : tw > 0.45 ? 42 : 111; // @ * o
      } else if (kind === KIND.GIFT) {
        const gIdx = Math.min(GIFT_RAMP_CODES.length - 1, Math.max(2, ((0.25 + 0.75 * ndotl) * (GIFT_RAMP_CODES.length - 1)) | 0));
        glyphCode = GIFT_RAMP_CODES[gIdx];
        lum = (0.45 + 0.75 * ndotl) * ao;
      }

      // Apply golden ripple sparkle wave when user taps the tree
      if (rippleActive) {
        const dist = Math.abs(py - rippleY);
        if (dist < 0.14) {
          const boost = (1 - dist / 0.14) * (1 - rippleAge / 1.8);
          cr += 0.9 * boost;
          cg += 0.72 * boost;
          cb += 0.25 * boost;
          lum += 0.7 * boost;
          if (boost > 0.48 && kind !== KIND.INNER) glyphCode = 42; // *
        }
      }

      zBuf[idx] = proj.depth;
      chars[idx] = glyphCode;
      r[idx] = byte(cr * lum * 255 * fadeScale);
      g[idx] = byte(cg * lum * 255 * fadeScale);
      b[idx] = byte(cb * lum * 255 * fadeScale);
    }

    drawStar(t, beatPulse);
    if (!ambientOnly) drawBanner(t);

    // Count telemetry matching reference HUD
    let activeLights = 0;
    for (let i = 0; i < geo.lights.length; i++) {
      if (t >= geo.lights[i].t0) activeLights++;
    }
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
    };
  }

  return {
    cols,
    rows,
    chars,
    r,
    g,
    b,
    render,
    triggerRipple,
    bannerMessage,
  };
}
