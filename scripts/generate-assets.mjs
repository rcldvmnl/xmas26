import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { createScene } from "../src/tree/scene.js";
import { CONFIG } from "../src/config.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS_DIR = path.join(ROOT, "assets");
fs.mkdirSync(ASSETS_DIR, { recursive: true });

// Minimal pure-Node PNG encoder (RGB, zero dependencies)
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePngRgb(width, height, rgb) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const stride = width * 3;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    Buffer.from(rgb.buffer, rgb.byteOffset + y * stride, stride).copy(
      raw,
      y * (stride + 1) + 1
    );
  }
  const idat = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

function drawDisc(rgb, w, h, cx, cy, rad, r, g, b, alpha = 1) {
  const x0 = Math.max(0, Math.floor(cx - rad - 1));
  const x1 = Math.min(w - 1, Math.ceil(cx + rad + 1));
  const y0 = Math.max(0, Math.floor(cy - rad - 1));
  const y1 = Math.min(h - 1, Math.ceil(cy + rad + 1));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dist = Math.hypot(x - cx, y - cy);
      if (dist > rad) continue;
      const falloff = Math.pow(1 - dist / rad, 1.55) * alpha;
      const idx = (y * w + x) * 3;
      rgb[idx] = Math.min(255, rgb[idx] + r * falloff);
      rgb[idx + 1] = Math.min(255, rgb[idx + 1] + g * falloff);
      rgb[idx + 2] = Math.min(255, rgb[idx + 2] + b * falloff);
    }
  }
}

function renderTreePng(filePath, w, h, { glowScale = 1.0, showBorder = true } = {}) {
  const rgb = new Uint8Array(w * h * 3);
  for (let y = 0; y < h; y++) {
    const t = y / h;
    for (let x = 0; x < w; x++) {
      const dx = (x / w - 0.5) * 2;
      const dy = (y / h - 0.45) * 2;
      const vig = Math.max(0, 1 - (dx * dx * 0.55 + dy * dy * 0.7));
      const idx = (y * w + x) * 3;
      rgb[idx] = Math.min(255, 5 + vig * 10 + t * 2);
      rgb[idx + 1] = Math.min(255, 7 + vig * 15 + t * 3);
      rgb[idx + 2] = Math.min(255, 16 + vig * 28 + t * 6);
    }
  }

  const scene = createScene({ bannerMessage: CONFIG.bannerMessage });
  scene.render(19.2, 0.25, { beatPulse: 0.45 });

  const aspect = 22 / 14;
  const targetH = h * 0.88;
  const stepY = targetH / scene.rows;
  const stepX = stepY / aspect;
  const offsetX = (w - scene.cols * stepX) * 0.5;
  const offsetY = (h - scene.rows * stepY) * 0.5;

  if (showBorder) {
    for (let i = 0; i < 140; i++) {
      const sx = ((i * 197 + 43) % (w - 80)) + 40;
      const sy = ((i * 131 + 29) % Math.floor(h * 0.62)) + 30;
      if (sx > offsetX - 10 && sx < offsetX + scene.cols * stepX + 10) continue;
      const br = 0.35 + ((i * 37) % 65) / 100;
      drawDisc(rgb, w, h, sx, sy, 2.2, 210 * br, 222 * br, 250 * br, 0.8);
    }
  }

  for (let row = 0; row < scene.rows; row++) {
    for (let col = 0; col < scene.cols; col++) {
      const i = row * scene.cols + col;
      const code = scene.chars[i];
      if (!code) continue;
      const cr = scene.r[i];
      const cg = scene.g[i];
      const cb = scene.b[i];
      const lum = (cr + cg + cb) / 765;
      if (lum < 0.08) continue;

      const px = offsetX + col * stepX;
      const py = offsetY + row * stepY;
      const dotR = Math.max(1.2, stepX * (0.44 + lum * 0.34) * glowScale);
      drawDisc(rgb, w, h, px, py, dotR * 1.9, cr, cg, cb, 0.2);
      drawDisc(rgb, w, h, px, py, dotR, cr, cg, cb, 0.94);
    }
  }

  if (showBorder) {
    const pad = Math.floor(Math.min(w, h) * 0.045);
    const gr = 225, gg = 180, gb = 92;
    for (let x = pad; x < w - pad; x++) {
      for (const y of [pad, h - pad - 1]) {
        const idx = (y * w + x) * 3;
        rgb[idx] = Math.round(rgb[idx] * 0.4 + gr * 0.6);
        rgb[idx + 1] = Math.round(rgb[idx + 1] * 0.4 + gg * 0.6);
        rgb[idx + 2] = Math.round(rgb[idx + 2] * 0.4 + gb * 0.6);
      }
    }
    for (let y = pad; y < h - pad; y++) {
      for (const x of [pad, w - pad - 1]) {
        const idx = (y * w + x) * 3;
        rgb[idx] = Math.round(rgb[idx] * 0.4 + gr * 0.6);
        rgb[idx + 1] = Math.round(rgb[idx + 1] * 0.4 + gg * 0.6);
        rgb[idx + 2] = Math.round(rgb[idx + 2] * 0.4 + gb * 0.6);
      }
    }
  }

  fs.writeFileSync(filePath, encodePngRgb(w, h, rgb));
}

// Only regenerate Open Graph & Apple Touch icons (never touch Bela's real photos!)
renderTreePng(path.join(ASSETS_DIR, "og-preview.png"), 1200, 630, { glowScale: 1.05, showBorder: true });
renderTreePng(path.join(ASSETS_DIR, "apple-touch-icon.png"), 180, 180, { glowScale: 1.4, showBorder: false });

console.log("Regenerated assets/og-preview.png and assets/apple-touch-icon.png for Bela.");
