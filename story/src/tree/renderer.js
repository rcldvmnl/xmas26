import { createPostFX } from "./postfx.js";
import { createBannerArt } from "./bannerArt.js";

// ============================================================================
//  HiDPI 60fps ASCII Glyph-Atlas + WebGL Cinema PostFX Renderer (1080x1920)
//  Draws the subtle monospace HUD directly onto the offscreen 2D canvas so
//  MediaRecorder 9:16 exports preserve every detail inside IG safe zones.
// ============================================================================

const CW_PX = 12;
const CH_PX = 19;
const FIRST_CHAR = 32;
const LAST_CHAR = 126;
const CHAR_COUNT = LAST_CHAR - FIRST_CHAR + 1;

const STORY_WIDTH = 1080;
const STORY_HEIGHT = 1920;

function buildGlyphAtlas(fontFamily) {
  const off = document.createElement("canvas");
  off.width = CW_PX;
  off.height = CH_PX;
  const ctx = off.getContext("2d", { willReadFrequently: true });

  const atlas = new Array(CHAR_COUNT);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.font = `600 16px ${fontFamily}`;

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
  {
    handle = "@rcldvmnl",
    titleText = "2026",
    subLabel = "DEC 25",
    onTapSparkle,
    onTapTimer,
    onSupernova,
    onFirefly,
    onBannerCelebrate,
  } = {}
) {
  const width = STORY_WIDTH;
  const height = STORY_HEIGHT;
  canvas.width = width;
  canvas.height = height;

  const bannerArt = createBannerArt({
    titleText,
    subLabel,
    width,
    height,
  });

  const postfx = createPostFX(canvas, width, height, scene.cols, scene.rows);
  const target2d = postfx ? document.createElement("canvas") : canvas;
  target2d.width = width;
  target2d.height = height;

  const ctx = target2d.getContext("2d", { alpha: false });
  const imgData = ctx.createImageData(width, height);
  const pixels = imgData.data;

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
  let showHud = true;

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

    userPitch = Math.max(-0.28, Math.min(0.28, userPitch + dy * 0.0042));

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
      // Tapping top-right timer restarts cleanly on phone screen recording
      if (showHud && nx > 0.68 && ny > 0.07 && ny < 0.16) {
        if (onTapTimer) onTapTimer();
        return;
      }
      if (bannerArt.hitTest(nx, ny, currentT)) {
        bannerArt.triggerCelebrate(currentT);
        if (onBannerCelebrate) onBannerCelebrate();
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

  function drawHud(info) {
    if (!showHud) return;
    const cols = scene.cols;
    const rows = scene.rows;

    ctx.save();
    ctx.textBaseline = "middle";

    // Top-right timer (inside IG Story safe zone, ~10.8% from top)
    const timerText = `t ${info.t.toFixed(2).padStart(5, "0")}s`;
    ctx.font = `600 26px ${fontStack}`;
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(4, 6, 16, 0.72)";
    ctx.fillText(timerText, width - 62 + 2, 208 + 2);
    ctx.fillStyle = "#ffc857";
    ctx.fillText(timerText, width - 62, 208);

    // Bottom-left minimal telemetry (safely above IG bottom reply bar, 87%-93%)
    ctx.textAlign = "left";
    const leftX = 64;
    const yHandle = 1676;
    const yRot = 1718;
    const yLetters = 1756;

    // Whisper-soft shadow pool so falling snow never reduces HUD legibility
    const hudGrad = ctx.createRadialGradient(255, 1718, 24, 255, 1718, 250);
    hudGrad.addColorStop(0, "rgba(4, 6, 16, 0.78)");
    hudGrad.addColorStop(0.65, "rgba(4, 6, 16, 0.48)");
    hudGrad.addColorStop(1, "rgba(4, 6, 16, 0)");
    ctx.fillStyle = hudGrad;
    ctx.fillRect(0, 1630, 560, 170);

    const rotLine = `rotation ${info.rotationDeg.toFixed(2).padStart(6, "0")}°   lights ${info.activeLights}`;
    const letterLine = `letters ${info.letterCount.toLocaleString("en-US")}`;

    ctx.font = `600 24px ${fontStack}`;
    ctx.fillStyle = "rgba(4, 6, 16, 0.75)";
    ctx.fillText(handle, leftX + 2, yHandle + 2);
    ctx.fillStyle = "rgba(232, 238, 250, 0.88)";
    ctx.fillText(handle, leftX, yHandle);

    ctx.font = `500 22px ${fontStack}`;
    ctx.fillStyle = "rgba(4, 6, 16, 0.75)";
    ctx.fillText(rotLine, leftX + 2, yRot + 2);
    ctx.fillText(letterLine, leftX + 2, yLetters + 2);
    ctx.fillStyle = "rgba(176, 188, 212, 0.76)";
    ctx.fillText(rotLine, leftX, yRot);
    ctx.fillText(letterLine, leftX, yLetters);

    ctx.restore();

    // Keep HUD text razor sharp in WebGL DoF focal plane
    const markSharp = (c0, c1, r0, r1) => {
      for (let rr = r0; rr <= r1; rr++) {
        for (let cc = c0; cc <= c1; cc++) {
          const idx = (rr * cols + cc) * 4;
          auxBytes[idx] = 128;
        }
      }
    };
    markSharp(66, cols - 1, 9, 13);
    markSharp(3, 56, 86, 95);
  }

  function drawFrame(t, dt = 0.016, opts = {}) {
    currentT = t;
    const beatPulse = opts.beatPulse || 0;

    if (!dragging) {
      if (Math.abs(yawVelocity) > 0.001) {
        userYaw += yawVelocity * dt;
        yawVelocity *= Math.pow(0.08, dt);
      }
      if (Math.abs(userPitch) > 0.001) {
        userPitch *= Math.pow(0.22, dt);
      }
    }

    const info = scene.render(t, userYaw, {
      ambientOnly: false,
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

    // Clear full 1080x1920 buffer (including the bottom 1px pad row)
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

    bannerArt.draw(ctx, t, beatPulse);
    bannerArt.injectAux(auxBytes, cols, rows, t);
    drawHud(info);

    if (postfx) {
      postfx.render(target2d, auxBytes, {
        starX: info.starScreen.x,
        starY: info.starScreen.y,
        starIntensity: info.starScreen.intensity,
        starFlash: info.starScreen.flash,
        dofStrength: 0.42,
        focusDepth: 0.5,
        time: t,
        beatPulse,
        supernova: Math.max(info.supernova, bannerArt.getCelebrateBoost(t) * 0.45),
        ambientMix: 0,
      });
    }

    return info;
  }

  function resetYaw() {
    userYaw = 0;
    yawVelocity = 0;
    userPitch = 0;
  }

  function setShowHud(value) {
    showHud = Boolean(value);
    return showHud;
  }

  function isHudVisible() {
    return showHud;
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
    setShowHud,
    isHudVisible,
    destroy,
    width,
    height,
    hasWebGL: Boolean(postfx),
  };
}
