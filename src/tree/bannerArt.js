import { T_MSG } from "./timeline.js";

// ============================================================================
//  Illuminated 7-Row ASCII-Mosaic Centerpiece for "MERRY CHRISTMAS BELA"
//  Pure JS layout builder (testable in Node) + HiDPI Canvas2D renderer
//  designed to feed straight into WebGL Dual-Kawase Bloom & 35mm Halation.
// ============================================================================

const BIG_FONT = {
  A: [
    "  ###  ",
    " #   # ",
    "#     #",
    "#######",
    "#     #",
    "#     #",
    "#     #",
  ],
  B: [
    "###### ",
    "#     #",
    "#     #",
    "###### ",
    "#     #",
    "#     #",
    "###### ",
  ],
  C: [
    " ##### ",
    "#     #",
    "#      ",
    "#      ",
    "#      ",
    "#     #",
    " ##### ",
  ],
  D: [
    "###### ",
    "#     #",
    "#     #",
    "#     #",
    "#     #",
    "#     #",
    "###### ",
  ],
  E: [
    "#######",
    "#      ",
    "#      ",
    "###### ",
    "#      ",
    "#      ",
    "#######",
  ],
  F: [
    "#######",
    "#      ",
    "#      ",
    "###### ",
    "#      ",
    "#      ",
    "#      ",
  ],
  G: [
    " ##### ",
    "#     #",
    "#      ",
    "#  ####",
    "#     #",
    "#     #",
    " ##### ",
  ],
  H: [
    "#     #",
    "#     #",
    "#     #",
    "#######",
    "#     #",
    "#     #",
    "#     #",
  ],
  I: [
    " ##### ",
    "   #   ",
    "   #   ",
    "   #   ",
    "   #   ",
    "   #   ",
    " ##### ",
  ],
  J: [
    "  #####",
    "     # ",
    "     # ",
    "     # ",
    "#    # ",
    "#    # ",
    " ####  ",
  ],
  K: [
    "#    # ",
    "#   #  ",
    "#  #   ",
    "###    ",
    "#  #   ",
    "#   #  ",
    "#    # ",
  ],
  L: [
    "#      ",
    "#      ",
    "#      ",
    "#      ",
    "#      ",
    "#      ",
    "#######",
  ],
  M: [
    "#     #",
    "##   ##",
    "# # # #",
    "#  #  #",
    "#     #",
    "#     #",
    "#     #",
  ],
  N: [
    "#     #",
    "##    #",
    "# #   #",
    "#  #  #",
    "#   # #",
    "#    ##",
    "#     #",
  ],
  O: [
    " ##### ",
    "#     #",
    "#     #",
    "#     #",
    "#     #",
    "#     #",
    " ##### ",
  ],
  P: [
    "###### ",
    "#     #",
    "#     #",
    "###### ",
    "#      ",
    "#      ",
    "#      ",
  ],
  R: [
    "###### ",
    "#     #",
    "#     #",
    "###### ",
    "#   #  ",
    "#    # ",
    "#     #",
  ],
  S: [
    " ##### ",
    "#     #",
    "#      ",
    " ##### ",
    "      #",
    "#     #",
    " ##### ",
  ],
  T: [
    "#######",
    "   #   ",
    "   #   ",
    "   #   ",
    "   #   ",
    "   #   ",
    "   #   ",
  ],
  U: [
    "#     #",
    "#     #",
    "#     #",
    "#     #",
    "#     #",
    "#     #",
    " ##### ",
  ],
  V: [
    "#     #",
    "#     #",
    "#     #",
    "#     #",
    " #   # ",
    "  # #  ",
    "   #   ",
  ],
  W: [
    "#     #",
    "#     #",
    "#     #",
    "#  #  #",
    "# # # #",
    "##   ##",
    "#     #",
  ],
  X: [
    "#     #",
    " #   # ",
    "  # #  ",
    "   #   ",
    "  # #  ",
    " #   # ",
    "#     #",
  ],
  Y: [
    "#     #",
    " #   # ",
    "  # #  ",
    "   #   ",
    "   #   ",
    "   #   ",
    "   #   ",
  ],
  Z: [
    "#######",
    "     # ",
    "    #  ",
    "   #   ",
    "  #    ",
    " #     ",
    "#######",
  ],
  "0": [
    " ##### ",
    "#   ## ",
    "#  # # ",
    "# #  # ",
    "##   # ",
    "#    # ",
    " ##### ",
  ],
  "2": [
    " ##### ",
    "#     #",
    "      #",
    "  #### ",
    " #     ",
    "#      ",
    "#######",
  ],
  "6": [
    " ##### ",
    "#      ",
    "#      ",
    "###### ",
    "#     #",
    "#     #",
    " ##### ",
  ],
  " ": [
    "   ",
    "   ",
    "   ",
    "   ",
    "   ",
    "   ",
    "   ",
  ],
};

const MOSAIC_GLYPHS = ["@", "#", "%", "W", "*", "+", "&"];
const RIBBON_COLORS = [
  "#ff5258", // festive crimson
  "#ffc857", // warm gold
  "#47d47c", // emerald pine
];

function seededNoise(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function easeOutBack(x) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function easeOutCubic(x) {
  return 1 - Math.pow(1 - x, 3);
}

function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}

export function buildMosaicGlyphs(text = "BELA") {
  const upper = String(text || "BELA").toUpperCase().slice(0, 10);
  const letters = [];
  const cells = [];
  const rows = 7;
  const letterGap = 3; // spacious kerning for monumental holiday typography

  let cursor = 0;
  for (let li = 0; li < upper.length; li++) {
    const ch = upper[li];
    const grid = BIG_FONT[ch] || BIG_FONT[" "];
    const w = grid[0].length;
    letters.push({ ch, startCol: cursor, width: w, index: li });

    for (let r = 0; r < rows; r++) {
      const line = grid[r];
      for (let c = 0; c < w; c++) {
        if (line[c] === " ") continue;
        const n = seededNoise(li * 101 + r * 31 + c * 7);
        const isBulb = n > 0.82;
        const glyph = isBulb ? "*" : MOSAIC_GLYPHS[Math.floor(n * (MOSAIC_GLYPHS.length - 1))];
        // Deterministic spiral entry offset for assembly animation
        const ang = n * Math.PI * 2;
        const dist = 120 + seededNoise(li * 59 + r * 17 + c * 23) * 260;
        cells.push({
          letterIndex: li,
          row: r,
          col: cursor + c,
          glyph,
          isBulb,
          phase: n * Math.PI * 2,
          sx: Math.cos(ang) * dist,
          sy: Math.sin(ang) * dist * 0.65 - 40,
          seed: n,
        });
      }
    }
    cursor += w + (li < upper.length - 1 ? letterGap : 0);
  }

  return { letters, cells, totalCols: Math.max(1, cursor), rows };
}

export function createBannerArt({
  recipientName = "Bela",
  year = "2026",
  width = 1232,
  height = 1628,
} = {}) {
  const ribbonText = "MERRY CHRISTMAS";
  const mosaic = buildMosaicGlyphs(recipientName);
  const sparks = [];
  let celebrateStart = -99;
  const lockedLetters = new Set();

  // Layout zone positioned spaciously beneath the 7 rotating presents & above bottom HUD (full-bleed 88x90)
  const centerX = width * 0.5;
  const topFiligreeY = height * 0.675;
  const ribbonY = height * 0.708;
  const mosaicTopY = height * 0.734;
  const cellW = Math.min(24, (width * 0.76) / Math.max(1, mosaic.totalCols));
  const cellH = cellW * 1.12;
  const mosaicW = mosaic.totalCols * cellW;
  const mosaicH = mosaic.rows * cellH;
  const mosaicLeft = centerX - mosaicW * 0.5;
  const bottomFiligreeY = mosaicTopY + mosaicH + 34;

  // Normalized interactive hit-box for tapping BELA
  const hitBox = {
    x0: Math.max(0.08, (mosaicLeft - 60) / width),
    x1: Math.min(0.92, (mosaicLeft + mosaicW + 60) / width),
    y0: Math.max(0.62, (topFiligreeY - 24) / height),
    y1: Math.min(0.92, (bottomFiligreeY + 34) / height),
  };

  function getProgress(t) {
    const elapsed = t - T_MSG;
    if (elapsed <= 0) {
      return { elapsed: 0, filigree: 0, ribbon: 0, mosaic: 0, bottom: 0, overall: 0 };
    }
    const filigree = clamp(elapsed / 0.65, 0, 1);
    const ribbon = clamp((elapsed - 0.15) / 1.15, 0, 1);
    const mosaicP = clamp((elapsed - 0.75) / 1.85, 0, 1);
    const bottom = clamp((elapsed - 2.15) / 0.75, 0, 1);
    const overall = clamp(elapsed / 3.0, 0, 1);
    return { elapsed, filigree, ribbon, mosaic: mosaicP, bottom, overall };
  }

  function spawnLetterSparks(letterIdx, nowT, count = 14) {
    const l = mosaic.letters[letterIdx];
    if (!l) return;
    const lx = mosaicLeft + (l.startCol + l.width * 0.5) * cellW;
    const ly = mosaicTopY + mosaicH * 0.5;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.35;
      const spd = 65 + Math.random() * 175;
      sparks.push({
        x: lx + (Math.random() - 0.5) * l.width * cellW * 0.6,
        y: ly + (Math.random() - 0.5) * mosaicH * 0.5,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 45,
        birth: nowT,
        life: 0.9 + Math.random() * 0.75,
        glyph: i % 4 === 0 ? "♥" : i % 3 === 0 ? "✦" : i % 2 === 0 ? "*" : "+",
        color: i % 4 === 0 ? "#ff6b8b" : i % 3 === 0 ? "#fff4cc" : "#ffc45a",
        size: 16 + Math.random() * 14,
      });
    }
    while (sparks.length > 96) sparks.shift();
  }

  function triggerCelebrate(t) {
    celebrateStart = t;
    const glyphs = ["♥", "✦", "*", "+", "✧", "♡"];
    const colors = ["#ff5c7c", "#ffc45a", "#fff6d6", "#4ce088", "#ff9bb3"];
    for (let i = 0; i < 40; i++) {
      const a = Math.PI * 1.15 + Math.random() * Math.PI * 0.7; // fan upward across screen
      const spd = 140 + Math.random() * 290;
      sparks.push({
        x: mosaicLeft + Math.random() * mosaicW,
        y: mosaicTopY + mosaicH * (0.25 + Math.random() * 0.5),
        vx: Math.cos(a) * spd + (Math.random() - 0.5) * 140,
        vy: Math.sin(a) * spd - 60,
        birth: t,
        life: 1.2 + Math.random() * 0.9,
        glyph: glyphs[i % glyphs.length],
        color: colors[i % colors.length],
        size: 18 + Math.random() * 18,
      });
    }
    while (sparks.length > 120) sparks.shift();
  }

  function getCelebrateBoost(t) {
    const age = t - celebrateStart;
    if (age < 0 || age > 1.8) return 0;
    return Math.pow(1 - age / 1.8, 1.8);
  }

  function hitTest(nx, ny, t) {
    if (t < T_MSG + 0.8) return false;
    return nx >= hitBox.x0 && nx <= hitBox.x1 && ny >= hitBox.y0 && ny <= hitBox.y1;
  }

  // Write sharp focal depth (128) + elevated emissive energy into WebGL 88x74 aux texture
  function injectAux(auxBytes, cols, rows, t) {
    const prog = getProgress(t);
    if (prog.overall <= 0.01) return;
    const cel = getCelebrateBoost(t);
    const r0 = Math.max(0, Math.floor((topFiligreeY / height) * rows) - 1);
    const r1 = Math.min(rows - 1, Math.ceil((bottomFiligreeY / height) * rows) + 1);
    const c0 = Math.max(0, Math.floor(hitBox.x0 * cols));
    const c1 = Math.min(cols - 1, Math.ceil(hitBox.x1 * cols));
    const emBoost = Math.min(255, Math.round((90 + cel * 135) * prog.overall));

    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const idx = (r * cols + c) * 4;
        auxBytes[idx] = 128; // always razor sharp inside focal plane
        if (emBoost > auxBytes[idx + 1]) {
          auxBytes[idx + 1] = Math.round(auxBytes[idx + 1] * 0.4 + emBoost * 0.6);
        }
      }
    }
  }

  function draw(ctx, t, beatPulse = 0) {
    const prog = getProgress(t);
    if (prog.elapsed <= 0) {
      lockedLetters.clear();
      return;
    }

    const cel = getCelebrateBoost(t);
    const fontStack = '"JetBrains Mono", "SF Mono", Menlo, Consolas, monospace';

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Soft grounded shadow pool so the entire banner pops cleanly over snow drifts
    const gradBg = ctx.createRadialGradient(
      centerX,
      mosaicTopY + mosaicH * 0.35,
      40,
      centerX,
      mosaicTopY + mosaicH * 0.35,
      mosaicW * 0.66
    );
    gradBg.addColorStop(0, `rgba(4, 6, 14, ${0.72 * Math.min(1, prog.filigree * 1.4)})`);
    gradBg.addColorStop(0.65, `rgba(4, 6, 14, ${0.42 * prog.filigree})`);
    gradBg.addColorStop(1, "rgba(4, 6, 14, 0)");
    ctx.fillStyle = gradBg;
    ctx.fillRect(0, topFiligreeY - 50, width, bottomFiligreeY - topFiligreeY + 115);

    // 1. Expanding Ornamental Top Filigree Divider (with holly berries & pine sprigs)
    if (prog.filigree > 0) {
      const fEase = easeOutCubic(prog.filigree);
      const halfSpan = Math.min(width * 0.42, mosaicW * 0.56) * fEase;
      ctx.strokeStyle = `rgba(255, 198, 92, ${0.65 * fEase})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(centerX - 58, topFiligreeY);
      ctx.lineTo(centerX - 58 - halfSpan, topFiligreeY);
      ctx.moveTo(centerX + 58, topFiligreeY);
      ctx.lineTo(centerX + 58 + halfSpan, topFiligreeY);
      ctx.stroke();

      // Center diamond snowflake emblem
      ctx.font = `600 22px ${fontStack}`;
      ctx.fillStyle = `rgba(255, 228, 150, ${fEase})`;
      ctx.fillText("✦", centerX, topFiligreeY);

      // Emerald sprigs & crimson holly berries flanking center
      ctx.font = `600 18px ${fontStack}`;
      ctx.fillStyle = `rgba(68, 206, 118, ${fEase})`;
      ctx.fillText("«", centerX - 28, topFiligreeY);
      ctx.fillText("»", centerX + 28, topFiligreeY);
      ctx.fillStyle = `rgba(255, 82, 92, ${fEase})`;
      ctx.fillText("•", centerX - 44, topFiligreeY);
      ctx.fillText("•", centerX + 44, topFiligreeY);

      // End diamond caps
      if (fEase > 0.3) {
        ctx.fillStyle = `rgba(255, 212, 128, ${fEase})`;
        ctx.font = `600 16px ${fontStack}`;
        ctx.fillText("◆", centerX - 58 - halfSpan - 12, topFiligreeY);
        ctx.fillText("◆", centerX + 58 + halfSpan + 12, topFiligreeY);
      }
    }

    // 2. Monumental Shimmering "MERRY CHRISTMAS" Ribbon Line
    if (prog.ribbon > 0) {
      const len = ribbonText.length;
      const stepX = 36;
      const startX = centerX - ((len - 1) * stepX) * 0.5;
      ctx.font = `700 34px ${fontStack}`;

      for (let i = 0; i < len; i++) {
        const ch = ribbonText[i];
        if (ch === " ") continue;
        const localT = clamp((prog.elapsed - 0.14 - i * 0.055) / 0.34, 0, 1);
        if (localT <= 0) continue;

        const scale = easeOutBack(localT);
        const flash = Math.pow(1 - localT, 2);
        const baseColor = RIBBON_COLORS[(i + Math.floor(t * 1.6)) % 3];
        const bob = Math.sin(t * 3.4 + i * 0.5) * 3.2;

        ctx.save();
        ctx.translate(startX + i * stepX, ribbonY + bob);
        ctx.scale(scale, scale);

        // Crisp dark outline so letters read effortlessly over snow
        ctx.fillStyle = "rgba(4, 6, 16, 0.85)";
        ctx.fillText(ch, 2, 3);

        ctx.fillStyle = flash > 0.45 ? "#ffffff" : baseColor;
        ctx.globalAlpha = Math.min(1, localT * 1.4);
        ctx.fillText(ch, 0, 0);
        ctx.restore();
      }
    }

    // 3. Giant Illuminated 7-Row ASCII-Mosaic "B E L A" with Particle Assembly & Specular Gleam
    const sweepPos = ((t * 0.42 + cel * 0.6) % 1.8) - 0.4; // diagonal liquid-gold gleam
    ctx.font = `700 ${Math.round(cellW * 1.08)}px ${fontStack}`;

    for (let i = 0; i < mosaic.cells.length; i++) {
      const cell = mosaic.cells[i];
      const letterDelay = 0.72 + cell.letterIndex * 0.28 + cell.seed * 0.22;
      const localP = clamp((prog.elapsed - letterDelay) / 0.58, 0, 1);
      if (localP <= 0) continue;

      // Trigger celebratory burst when each letter locks into place
      if (localP >= 0.96 && !lockedLetters.has(cell.letterIndex)) {
        lockedLetters.add(cell.letterIndex);
        spawnLetterSparks(cell.letterIndex, t, 14);
      }

      const ease = easeOutCubic(localP);
      const targetX = mosaicLeft + (cell.col + 0.5) * cellW;
      const waveY = Math.sin(t * 2.8 + cell.col * 0.26) * 4.5 * ease;
      const targetY = mosaicTopY + (cell.row + 0.5) * cellH + waveY;

      const x = targetX + cell.sx * (1 - ease);
      const y = targetY + cell.sy * (1 - ease);

      // Diagonal liquid-gold specular gleam sweeping smoothly across BELA
      const normX = cell.col / Math.max(1, mosaic.totalCols);
      const diag = normX - cell.row * 0.04;
      const gleamDist = Math.abs(diag - sweepPos);
      const gleam = gleamDist < 0.14 ? Math.pow(1 - gleamDist / 0.14, 2) : 0;

      // Beat-reactive embedded bulb twinkle
      const twinkle = cell.isBulb
        ? 0.55 + 0.45 * Math.sin(t * 5.2 + cell.phase) + beatPulse * 0.55
        : 0;
      const bright = Math.min(1, gleam * 1.2 + twinkle * 0.8 + cel * 0.75 + (1 - ease) * 0.9);

      // Rich champagne -> warm gold -> rose-gold vertical gradient
      let cr, cg, cb;
      const rowT = cell.row / 6;
      if (rowT < 0.35) {
        cr = 255; cg = 244 - rowT * 80; cb = 200 - rowT * 240;
      } else {
        const u = (rowT - 0.35) / 0.65;
        cr = 255 - u * 10; cg = 216 - u * 82; cb = 116 - u * 26;
      }

      cr = Math.min(255, Math.round(cr + (255 - cr) * bright));
      cg = Math.min(255, Math.round(cg + (250 - cg) * bright));
      cb = Math.min(255, Math.round(cb + (230 - cb) * bright));

      const glyph = bright > 0.62 ? "@" : cell.isBulb && twinkle > 0.7 ? "*" : cell.glyph;

      ctx.save();
      ctx.globalAlpha = Math.min(1, localP * 1.5);
      // Soft dark extrusion shadow for razor depth over snow
      ctx.fillStyle = "rgba(18, 8, 12, 0.75)";
      ctx.fillText(glyph, x + 2.5, y + 3.5);
      ctx.fillStyle = `rgb(${cr}, ${cg}, ${cb})`;
      ctx.fillText(glyph, x, y);
      ctx.restore();
    }

    // 4. Flanking Pulsing Hearts & Bottom Year Flourish
    if (prog.bottom > 0) {
      const bEase = easeOutCubic(prog.bottom);
      const heartPulse = 1 + 0.14 * Math.sin(t * 4.2) + beatPulse * 0.22 + cel * 0.28;
      const heartOffset = mosaicW * 0.5 + 48;

      ctx.save();
      ctx.translate(centerX - heartOffset, mosaicTopY + mosaicH * 0.52);
      ctx.scale(heartPulse * bEase, heartPulse * bEase);
      ctx.font = `700 30px ${fontStack}`;
      ctx.fillStyle = "#ff5c7c";
      ctx.fillText("♥", 0, 0);
      ctx.restore();

      ctx.save();
      ctx.translate(centerX + heartOffset, mosaicTopY + mosaicH * 0.52);
      ctx.scale(heartPulse * bEase, heartPulse * bEase);
      ctx.font = `700 30px ${fontStack}`;
      ctx.fillStyle = "#ff5c7c";
      ctx.fillText("♥", 0, 0);
      ctx.restore();

      // Orbiting star glints above corners of BELA
      const orbY = Math.sin(t * 3.1) * 6;
      ctx.font = `600 18px ${fontStack}`;
      ctx.fillStyle = `rgba(255, 240, 185, ${0.82 * bEase})`;
      ctx.fillText("✦", centerX - heartOffset - 10, mosaicTopY + 4 + orbY);
      ctx.fillText("✦", centerX + heartOffset + 10, mosaicTopY + 4 - orbY);

      // Bottom ornamental year divider
      const span = Math.min(width * 0.32, mosaicW * 0.36) * bEase;
      ctx.strokeStyle = `rgba(255, 198, 92, ${0.48 * bEase})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(centerX - 78, bottomFiligreeY);
      ctx.lineTo(centerX - 78 - span, bottomFiligreeY);
      ctx.moveTo(centerX + 78, bottomFiligreeY);
      ctx.lineTo(centerX + 78 + span, bottomFiligreeY);
      ctx.stroke();

      ctx.font = `600 18px ${fontStack}`;
      ctx.fillStyle = `rgba(245, 211, 143, ${0.9 * bEase})`;
      ctx.fillText(`♥  ${year}  ♥`, centerX, bottomFiligreeY);
    }

    // 5. Render burst sparks & celebratory ASCII hearts
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      const age = t - s.birth;
      if (age < 0 || age > s.life) {
        sparks.splice(i, 1);
        continue;
      }
      const p = age / s.life;
      const sx = s.x + s.vx * age;
      const sy = s.y + s.vy * age + 130 * age * age;
      ctx.save();
      ctx.globalAlpha = Math.pow(1 - p, 1.35);
      ctx.font = `700 ${Math.round(s.size)}px ${fontStack}`;
      ctx.fillStyle = s.color;
      ctx.fillText(s.glyph, sx, sy);
      ctx.restore();
    }

    ctx.restore();
  }

  return {
    draw,
    injectAux,
    hitTest,
    triggerCelebrate,
    getCelebrateBoost,
    getProgress,
    hitBox,
  };
}
