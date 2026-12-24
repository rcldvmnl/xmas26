import { createPostFX } from "./postfx.js";
import { createBannerArt } from "./bannerArt.js";

// ============================================================================
//  HiDPI 60fps ASCII Glyph-Atlas + WebGL Cinema PostFX Renderer
//  Pre-bakes glyph alpha masks into a 1232x1628 offscreen ImageData buffer,
//  then runs real-time WebGL DoF, Dual-Kawase Bloom, Halation & Lens Flare.
//  Falls back smoothly to pure 2D Canvas if WebGL is unavailable.
// ============================================================================

const CW_PX = 14;
const CH_PX = 22;
const FIRST_CHAR = 32;
const LAST_CHAR = 126;
const CHAR_COUNT = LAST_CHAR - FIRST_CHAR + 1;

function buildGlyphAtlas(fontFamily) {
  const off = document.createElement("canvas");
  off.width = CW_PX;
  off.height = CH_PX;
  const ctx = off.getContext("2d", { willReadFrequently: true });

  const atlas = new Array(CHAR_COUNT);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.font = `600 19px ${fontFamily}`;

  for (let i = 0; i < CHAR_COUNT; i++) {
    ctx.clearRect(0, 0, CW_PX, CH_PX);
    ctx.fillText(String.fromCharCode(FIRST_CHAR + i), CW_PX * 0.5, CH_PX * 0.52);
    const data = ctx.getImageData(0, 0, CW_PX, CH_PX).data;
    const mask = new Uint8Array(CW_PX * CH_PX);
    for (let p = 0; p < CW_PX * CH_PX; p++) {
      mask[p] = data[p * 4 + 3];
    }
    atlas[i] = mask;
  }
  return atlas;
}

export function createTreeRenderer(
  canvas,
  scene,
  { recipientName = "Bela", onTapSparkle, onSupernova, onFirefly, onNameCelebrate } = {}
) {
  const width = scene.cols * CW_PX;
  const height = scene.rows * CH_PX;
  canvas.width = width;
  canvas.height = height;

  const bannerArt = createBannerArt({
    recipientName,
    year: "2026",
    width,
    height,
  });

  // Try WebGL Cinema PostFX on display canvas; feed it via offscreen 2D canvas
  const postfx = createPostFX(canvas, width, height, scene.cols, scene.rows);
  const target2d = postfx ? document.createElement("canvas") : canvas;
  target2d.width = width;
  target2d.height = height;

  const ctx = target2d.getContext("2d", { alpha: false });
  const imgData = ctx.createImageData(width, height);
  const pixels = imgData.data;

  // Compact 88x74 RGBA auxiliary buffer (R=depth, G=emissive, B=0, A=255)
  const auxBytes = new Uint8Array(scene.cols * scene.rows * 4);

  const BG_R = 6;
  const BG_G = 8;
  const BG_B = 18;

  const fontStack =
    '"JetBrains Mono", "SF Mono", Menlo, Consolas, "Courier New", monospace';
  let atlas = buildGlyphAtlas(fontStack);

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      atlas = buildGlyphAtlas(fontStack);
    });
  }

  // Interactive 2D drag orbit (yaw + spring-back pitch), firefly trail, tap & hold-to-wish!
  let userYaw = 0;
  let yawVelocity = 0;
  let userPitch = 0;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let downX = 0;
  let downY = 0;
  let downTime = 0;
  let lastFireflyAt = 0;
  let holdTimer = null;
  let holdTriggered = false;
  let currentT = 0;
  let ambientMixSmooth = 0;

  // Map pointer position accurately onto the object-fit: cover canvas content area
  function normPos(e) {
    const rect = canvas.getBoundingClientRect();
    const imgAspect = width / height;
    const boxAspect = rect.width / Math.max(1, rect.height);
    let drawW = rect.width;
    let drawH = rect.height;
    let offX = 0;
    let offY = 0;
    if (boxAspect < imgAspect) {
      drawW = rect.height * imgAspect;
      offX = (rect.width - drawW) * 0.5;
    } else {
      drawH = rect.width / imgAspect;
      offY = (rect.height - drawH) * 0.5;
    }
    return {
      nx: (e.clientX - rect.left - offX) / Math.max(1, drawW),
      ny: (e.clientY - rect.top - offY) / Math.max(1, drawH),
    };
  }

  function clearHold() {
    if (holdTimer) {
      clearTimeout(holdTimer);
      holdTimer = null;
    }
  }

  function onPointerDown(e) {
    dragging = true;
    holdTriggered = false;
    lastX = e.clientX;
    lastY = e.clientY;
    downX = e.clientX;
    downY = e.clientY;
    downTime = performance.now();
    yawVelocity = 0;

    // Long press (~550ms) triggers Wish Supernova burst!
    clearHold();
    holdTimer = window.setTimeout(() => {
      if (!dragging) return;
      holdTriggered = true;
      scene.triggerSupernova(currentT);
      if (onSupernova) onSupernova();
    }, 550);
  }

  function onPointerMove(e) {
    const now = performance.now();
    const { nx, ny } = normPos(e);

    if (!dragging) {
      // Subtle desktop mouse hover fireflies
      if (e.pointerType === "mouse" && now - lastFireflyAt > 95) {
        lastFireflyAt = now;
        scene.addFirefly(nx, ny, currentT);
      }
      return;
    }

    const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
    if (dist > 14) clearHold();

    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;

    const deltaYaw = dx * 0.009;
    userYaw += deltaYaw;
    yawVelocity = deltaYaw * 60;

    // Smooth vertical tilt clamped to +-16 deg
    userPitch = Math.max(-0.28, Math.min(0.28, userPitch + dy * 0.0042));

    // Glowing touch firefly trail while dragging
    if (now - lastFireflyAt > 48) {
      lastFireflyAt = now;
      scene.addFirefly(nx, ny, currentT);
      if (onFirefly) onFirefly();
    }
  }

  function onPointerUp(e) {
    clearHold();
    if (!dragging) return;
    dragging = false;
    if (holdTriggered) return;

    const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
    const dt = performance.now() - downTime;
    if (dist < 10 && dt < 280) {
      const { nx, ny } = normPos(e);
      if (bannerArt.hitTest(nx, ny, currentT)) {
        bannerArt.triggerCelebrate(currentT);
        if (onNameCelebrate) onNameCelebrate();
        return;
      }
      scene.triggerRipple(currentT);
      for (let i = 0; i < 4; i++) {
        scene.addFirefly(nx + (Math.random() - 0.5) * 0.08, ny + (Math.random() - 0.5) * 0.06, currentT);
      }
      if (onTapSparkle) onTapSparkle();
    }
  }

  canvas.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerup", onPointerUp, { passive: true });
  window.addEventListener("pointercancel", onPointerUp, { passive: true });

  function drawFrame(t, dt = 0.016, opts = {}) {
    currentT = t;
    const ambientOnly = Boolean(opts.ambientOnly);
    const beatPulse = opts.beatPulse || 0;

    if (!dragging) {
      if (Math.abs(yawVelocity) > 0.001) {
        userYaw += yawVelocity * dt;
        yawVelocity *= Math.pow(0.08, dt);
      }
      // Gently relax pitch back toward level when released
      if (Math.abs(userPitch) > 0.001) {
        userPitch *= Math.pow(0.22, dt);
      }
    }

    // Smoothly ramp ambient Bokeh Depth-of-Field when showing Polaroids/Envelope/Letter
    const targetAmb = ambientOnly ? 1.0 : 0.0;
    ambientMixSmooth += (targetAmb - ambientMixSmooth) * Math.min(1, dt * 2.8);

    const info = scene.render(t, userYaw, {
      ambientOnly,
      beatPulse,
      pitch: userPitch,
      skipGridBanner: true,
    });

    const cols = scene.cols;
    const rows = scene.rows;
    const chars = scene.chars;
    const rArr = scene.r;
    const gArr = scene.g;
    const bArr = scene.b;
    const dArr = scene.depthMap;
    const eArr = scene.emissive;

    // Fast background clear
    for (let i = 0; i < pixels.length; i += 4) {
      pixels[i] = BG_R;
      pixels[i + 1] = BG_G;
      pixels[i + 2] = BG_B;
      pixels[i + 3] = 255;
    }

    for (let row = 0; row < rows; row++) {
      const rowCellOffset = row * cols;
      const pyBase = row * CH_PX;

      for (let col = 0; col < cols; col++) {
        const idx = rowCellOffset + col;

        // Pack depth + emissive into 88x74 auxiliary WebGL texture
        const aIdx = idx * 4;
        auxBytes[aIdx] = dArr[idx];
        auxBytes[aIdx + 1] = eArr[idx];
        auxBytes[aIdx + 2] = 0;
        auxBytes[aIdx + 3] = 255;

        const code = chars[idx];
        if (code < FIRST_CHAR || code > LAST_CHAR || code === FIRST_CHAR) continue;

        const mask = atlas[code - FIRST_CHAR];
        const cr = rArr[idx];
        const cg = gArr[idx];
        const cb = bArr[idx];
        const pxBase = col * CW_PX;

        for (let gy = 0; gy < CH_PX; gy++) {
          let dst = ((pyBase + gy) * width + pxBase) * 4;
          const mRow = gy * CW_PX;
          for (let gx = 0; gx < CW_PX; gx++) {
            const a = mask[mRow + gx];
            if (a > 0) {
              const inv = 255 - a;
              pixels[dst] = (cr * a + BG_R * inv) >> 8;
              pixels[dst + 1] = (cg * a + BG_G * inv) >> 8;
              pixels[dst + 2] = (cb * a + BG_B * inv) >> 8;
            }
            dst += 4;
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);

    // Draw monumental illuminated ASCII-mosaic "MERRY CHRISTMAS BELA" right before WebGL Bloom/Halation
    if (!ambientOnly) {
      bannerArt.draw(ctx, t, beatPulse);
      bannerArt.injectAux(auxBytes, cols, rows, t);
    }

    if (postfx) {
      postfx.render(target2d, auxBytes, {
        starX: info.starScreen.x,
        starY: info.starScreen.y,
        starIntensity: info.starScreen.intensity,
        starFlash: info.starScreen.flash,
        // Gentle optical DoF on active tree; dreamy bokeh blur behind Photos/Envelope/Letter
        dofStrength: 0.42 + ambientMixSmooth * 0.78,
        focusDepth: 0.5,
        time: t,
        beatPulse,
        supernova: Math.max(info.supernova, bannerArt.getCelebrateBoost(t) * 0.45),
        ambientMix: ambientMixSmooth,
      });
    }

    return info;
  }

  function resetYaw() {
    userYaw = 0;
    yawVelocity = 0;
    userPitch = 0;
  }

  function destroy() {
    clearHold();
    canvas.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerUp);
  }

  return {
    drawFrame,
    resetYaw,
    destroy,
    width,
    height,
    hasWebGL: Boolean(postfx),
  };
}
