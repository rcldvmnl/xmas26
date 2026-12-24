// ============================================================================
//  HiDPI 60fps ASCII Glyph-Atlas Canvas Renderer
//  Mirrors @dwcminh.ascii's pre-baked glyph atlas architecture, compositing
//  straight into a single ImageData buffer for locked 60fps on iPhone 11 Pro Max.
// ============================================================================

const CW_PX = 14; // 88 * 14 = 1232px wide (matches iPhone 11 Pro Max 1242px Retina!)
const CH_PX = 22; // 74 * 22 = 1628px tall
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

export function createTreeRenderer(canvas, scene, { onTapSparkle } = {}) {
  const width = scene.cols * CW_PX;
  const height = scene.rows * CH_PX;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d", { alpha: false });
  const imgData = ctx.createImageData(width, height);
  const pixels = imgData.data;

  // Background color bytes (#060812)
  const BG_R = 6;
  const BG_G = 8;
  const BG_B = 18;

  const fontStack =
    '"JetBrains Mono", "SF Mono", Menlo, Consolas, "Courier New", monospace';
  let atlas = buildGlyphAtlas(fontStack);

  // Rebuild atlas once webfonts finish loading for maximum crispness
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      atlas = buildGlyphAtlas(fontStack);
    });
  }

  // Interactive pointer/touch drag spin + inertia + tap sparkle
  let userYaw = 0;
  let yawVelocity = 0;
  let dragging = false;
  let lastX = 0;
  let downX = 0;
  let downY = 0;
  let downTime = 0;
  let currentT = 0;

  function onPointerDown(e) {
    dragging = true;
    lastX = e.clientX;
    downX = e.clientX;
    downY = e.clientY;
    downTime = performance.now();
    yawVelocity = 0;
  }

  function onPointerMove(e) {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    const deltaYaw = dx * 0.0085;
    userYaw += deltaYaw;
    yawVelocity = deltaYaw * 60; // radians/sec
  }

  function onPointerUp(e) {
    if (!dragging) return;
    dragging = false;
    const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
    const dt = performance.now() - downTime;
    if (dist < 10 && dt < 280) {
      scene.triggerRipple(currentT);
      if (onTapSparkle) onTapSparkle();
    }
  }

  canvas.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerup", onPointerUp, { passive: true });
  window.addEventListener("pointercancel", onPointerUp, { passive: true });

  function drawFrame(t, dt = 0.016, opts = {}) {
    currentT = t;
    if (!dragging && Math.abs(yawVelocity) > 0.001) {
      userYaw += yawVelocity * dt;
      yawVelocity *= Math.pow(0.08, dt); // smooth exponential damping
    }

    const info = scene.render(t, userYaw, opts);
    const cols = scene.cols;
    const rows = scene.rows;
    const chars = scene.chars;
    const rArr = scene.r;
    const gArr = scene.g;
    const bArr = scene.b;

    // Fast background clear
    for (let i = 0; i < pixels.length; i += 4) {
      pixels[i] = BG_R;
      pixels[i + 1] = BG_G;
      pixels[i + 2] = BG_B;
      pixels[i + 3] = 255;
    }

    // Blit every non-empty glyph mask tinted by its cell RGB
    for (let row = 0; row < rows; row++) {
      const rowCellOffset = row * cols;
      const pyBase = row * CH_PX;

      for (let col = 0; col < cols; col++) {
        const idx = rowCellOffset + col;
        const code = chars[idx];
        if (code < FIRST_CHAR || code > LAST_CHAR) continue;
        if (code === FIRST_CHAR) continue; // space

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
    return info;
  }

  function resetYaw() {
    userYaw = 0;
    yawVelocity = 0;
  }

  function destroy() {
    canvas.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerUp);
  }

  return { drawFrame, resetYaw, destroy, width, height };
}
