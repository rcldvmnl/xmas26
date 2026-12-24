import { getCodeScrollLine } from "./timeline.js";

// Curated Python source lines styled like the reference video's bottom IDE strip
const SOURCE_LINES = [
  "# christmas_for_bela.py - made with love for Bela",
  "import math, numpy as np",
  "from heart import memories, wish",
  "",
  "TAU = math.pi * 2",
  "GROUND, Y0, Y1 = -0.95, -0.68, 1.05",
  "T_GROW    = (1.4, 5.8)",
  "T_GARLAND = (6.0, 7.6)",
  "T_BALLS   = (7.0, 8.8)",
  "T_LIGHTS  = (7.8, 10.6)",
  "T_GIFTS   = (9.4, 11.2)",
  "T_STAR, T_DROP, T_MSG = 11.4, 15.2, 15.2",
  "",
  "def envelope(y):",
  "    u = np.clip((y - Y0) / (Y1 - Y0), 0, 1)",
  "    return 0.94 * (1 - u) ** 0.88 * (1 + 0.07 * np.sin(u * 18 * math.pi))",
  "",
  "def grow_time(y):",
  "    return T_GROW[0] + (T_GROW[1] - T_GROW[0]) * ((y - GROUND) / (Y1 - GROUND))",
  "",
  "def build_tree(recipient):",
  "    rng = np.random.default_rng(20261225)",
  "    q, tips = Parts(), []",
  "",
  "    # needles: whorls of drooping branches, denser at the bottom",
  "    for i, y in enumerate(np.linspace(Y0 + 0.02, Y1 - 0.06, 24)):",
  "        u = (y - Y0) / (Y1 - Y0)",
  "        R = envelope(y) + 0.05",
  "        nb = int(6 + 12 * (1 - u))",
  "        for b in range(nb):",
  "            a = TAU * (b + 0.5 * rng.random()) / nb + i * 0.77",
  "            L = R * rng.uniform(0.85, 1.08)",
  "            n = int(14 + 78 * L)",
  "            s = rng.random(n) ** 0.65",
  "            d = np.array([np.cos(a), 0, np.sin(a)])",
  "            side = np.array([-np.sin(a), 0, np.cos(a)])",
  "            sl = s * L",
  "            p = d * sl[:, None] + side * spread[:, None]",
  "            p[:, 1] = y + 0.06 * sl - 0.20 * sl ** 2",
  "            snow = (s > 0.52) & (rng.random(n) < 0.068 * s)",
  "            green = np.array([0.10, 0.46, 0.16]) + rng.random((n, 3)) * 0.2",
  "            q.add(p, nrm, np.where(snow[:, None], SNOW, green))",
  "            tips.append(d * 0.99 * L + [0, y - 0.14 * L ** 2, 0])",
  "",
  "    # dark inner cone so falling snow stays behind the branches",
  "    m = 3200",
  "    y = Y0 + (Y1 - 0.10 - Y0) * rng.random(m)",
  "    phi = rng.random(m) * TAU",
  "    r = 0.60 * envelope(y)",
  "    q.add(np.stack([np.cos(phi) * r, y, np.sin(phi) * r], 1), out, INNER)",
  "",
  "    # textured bark trunk",
  "    y, phi = GROUND + rng.random(800) * (Y0 + 0.1 - GROUND), rng.random(800) * TAU",
  "    bark = 0.75 + 0.25 * np.sign(np.sin(phi * 30 + y * 5))",
  "    q.add(trunk_pts(y, phi), TRUNK_COLOR * bark, grow_time(y))",
  "",
  "    # tinsel garland: gold spiral drooping in catenary swags",
  "    u = np.linspace(0, 1, 420)",
  "    turns = 3.6",
  "    yg = Y0 + 0.15 + (Y1 - Y0 - 0.38) * u",
  "    ag = TAU * turns * u + 0.9",
  "    swag = -0.07 * np.abs(np.sin(ag * 2.5))",
  "    rg = envelope(yg) + 0.075",
  "    q.add(spiral(rg, yg + swag, ag), GOLD, TINSEL, T_GARLAND)",
  "",
  "    # baubles: red, warm gold, and winter silver",
  "    sphere = fib_sphere(28)",
  "    for k in range(54):",
  "        u = (k + rng.random()) / 54",
  "        y = Y0 + 0.08 + u * (Y1 - Y0 - 0.36)",
  "        a = k * 2.39996 + rng.random() * 0.4",
  "        col = RED if k % 2 == 0 else BAUBLE_GOLD",
  "        q.add(pos(a, y) + sphere * rad, col, BALL, pop=True)",
  "",
  "    # 170 fairy lights twinkling along the branch tips",
  "    pick = rng.choice(len(tips), min(170, len(tips)), replace=False)",
  "    light_t0 = np.linspace(T_LIGHTS[0], T_LIGHTS[1], len(pick))",
  "    for tip, t0 in zip(tips[pick], light_t0):",
  "        col = WARM if rng.random() < 0.8 else COOL_WHITE",
  "        q.add(tip + bulb * 0.028, col, LIGHT, t0, phase=rng.random() * TAU)",
  "",
  "    # presents: 7 wrapped boxes with crossed ribbons & 3D bows",
  "    gifts = [",
  "        (0.30, 1.02, 0.30, 0.24, 0.28, RED, GOLD),",
  "        (1.35, 1.08, 0.26, 0.30, 0.26, BLUE, GOLD),",
  "        (2.35, 1.00, 0.34, 0.20, 0.26, GOLD, RED),",
  "        (3.35, 1.06, 0.28, 0.26, 0.26, RED, SILVER),",
  "        (4.25, 1.02, 0.30, 0.22, 0.28, GREEN, RED),",
  "    ]",
  "    for box in gifts:",
  "        q.add(wrap_box(box), ribbon_bow(box), GIFT, T_GIFTS)",
  "    return q",
  "",
  "def draw_star(t, flash):",
  "    # white starburst flash that settles into glowing gold",
  "    tint = GOLD * (1 - flash) + WHITE * flash",
  "    for k in range(8):",
  "        ang = k * TAU / 8 + 0.14 * np.sin(t * 0.9)",
  "        draw_ray(cx, cy, ang, reach * (1 + 0.18 * np.sin(t * 3 + k)), tint)",
  "",
  "def draw_banner(t, message):",
  "    shown = min(len(message), int((t - T_MSG) * 10))",
  "    clear_band(row - 1, row + 1, x0 - 3, x0 + shown + 3)",
  "    for i, ch in enumerate(message[:shown]):",
  "        tint = (RED, GOLD, GREEN)[(i // 2 + int(t * 1.5)) % 3]",
  "        put(row, x0 + i, ch, tint * (0.85 + 0.25 * np.sin(t * 5 + i)))",
  "",
  "# ======================================================",
  "#   next up: our memories, an envelope, and my heart",
  "# ======================================================",
  "def open_memories(memories):",
  "    for polaroid in memories:",
  "        reveal_ascii_to_color(polaroid)",
  "",
  "def unseal_envelope(seal):",
  "    shatter_gold_wax(seal, particles=38)",
  "    unfold_flap_3d(duration=0.9)",
  "    return read_letter(to='Bela', with_love=True)",
  "",
  "# window - retina 2x glyph atlas @ 60 fps",
  "TITLE = 'Christmas For Bela'",
  "COLS, ROWS = 88, 74",
  "CW_PX, CH_PX = 14, 22",
  "MONO = 'JetBrains Mono, SF Mono, Menlo, monospace'",
  "",
  "class GiftRenderer:",
  "    def __init__(self, cols=COLS, rows=ROWS):",
  "        self.atlas = build_glyph_atlas(MONO, CW_PX, CH_PX)",
  "        self.frame = np.zeros((rows * CH_PX, cols * CW_PX, 4))",
  "",
  "    def present(self, scene, t):",
  "        info = scene.render(t)",
  "        # for Bela (Isabela La Sangre) - Merry Christmas 2026",
  "        return blit_image_data(self.atlas, info)",
];

function escapeHtml(s) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// Single-pass tokenizer so HTML attributes like class="..." are never re-highlighted
const PY_TOKEN_RE = /('[^']*')|\b(def|for|in|if|else|return|import|from|class|and|or|not)\b|\b(True|False|None)\b|\b(\d+(?:\.\d+)?)\b/g;

function highlightPython(raw) {
  const esc = escapeHtml(raw);
  const trimmed = esc.trimStart();
  if (trimmed.startsWith("#")) {
    return `<span class="tok-cmt">${esc}</span>`;
  }

  return esc.replace(PY_TOKEN_RE, (match, str, kw, bool, num) => {
    if (str !== undefined) return `<span class="tok-str">${match}</span>`;
    if (kw !== undefined) return `<span class="tok-kw">${match}</span>`;
    if (bool !== undefined) return `<span class="tok-bool">${match}</span>`;
    if (num !== undefined) return `<span class="tok-num">${match}</span>`;
    return match;
  });
}

export function createCodePanel({ bodyEl, linesEl, enabled = true }) {
  const panelEl = bodyEl.closest(".code-panel");
  if (!enabled && panelEl) {
    panelEl.classList.add("is-hidden");
    return { update() {}, setVisible() {} };
  }

  const rowEls = SOURCE_LINES.map((text, idx) => {
    const div = document.createElement("div");
    div.className = "code-line";
    div.innerHTML = `<span class="ln">${String(idx + 1).padStart(3, " ")}</span><span class="src">${highlightPython(text)}</span>`;
    linesEl.appendChild(div);
    return div;
  });

  let activeIndex = -1;
  const LINE_H = 18;

  function update(t) {
    if (!enabled) return;
    const targetLine = Math.min(rowEls.length - 1, Math.max(0, getCodeScrollLine(t)));
    if (targetLine !== activeIndex) {
      if (activeIndex >= 0) rowEls[activeIndex].classList.remove("is-active");
      activeIndex = targetLine;
      rowEls[activeIndex].classList.add("is-active");
    }

    // Smoothly keep active line near lower-middle of panel
    const viewH = bodyEl.clientHeight || 160;
    const maxScroll = Math.max(0, rowEls.length * LINE_H - viewH);
    const desired = Math.min(maxScroll, Math.max(0, targetLine * LINE_H - viewH * 0.48));
    linesEl.style.transform = `translate3d(0, ${-desired}px, 0)`;
  }

  function setVisible(show) {
    if (!panelEl || !enabled) return;
    panelEl.classList.toggle("is-collapsed", !show);
  }

  return { update, setVisible };
}
