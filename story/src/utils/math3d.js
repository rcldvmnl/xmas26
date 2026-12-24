// Shared 3D geometry constants & math tuned for native 9:16 Instagram Story (1080x1920)
export const TAU = Math.PI * 2;
export const GROUND = -0.92;
export const Y0 = -0.64; // lowest branch whorl
export const Y1 = 1.14; // apex of tree foliage
export const STAR_Y = Y1 + 0.14;

export const CAM_DIST = 3.52;
export const CAM_ELEV = 0.08;
export const FOV = 49.0;
export const GRID_COLS = 90;
export const GRID_ROWS = 101;
export const CELL_ASPECT = 19 / 12; // matches 12x19 Story glyph cells (1080x1919 padded to 1920)

export function clamp(x, min, max) {
  return x < min ? min : x > max ? max : x;
}

export function normalize3(x, y, z) {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

// Graceful conical spruce silhouette matching @dwcminh.ascii reference video
export function envelope(y) {
  const u = clamp((y - Y0) / (Y1 - Y0), 0, 1);
  const cone = 0.78 * Math.pow(1 - u, 0.9);
  const tier = 1 + 0.085 * Math.sin(u * 18.0 * Math.PI);
  return Math.max(0.0, cone * tier);
}

// Uniform points on unit sphere (used for baubles, fairy bulbs, gift bows)
export function fibSphere(n) {
  const out = new Float32Array(n * 3);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / Math.max(1, n - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    out[i * 3] = Math.cos(theta) * r;
    out[i * 3 + 1] = y;
    out[i * 3 + 2] = Math.sin(theta) * r;
  }
  return out;
}

// Perspective camera projection tuned for Instagram Story safe zones:
// Star & rays stay cleanly below top 10%, presents settle around 63%, banner sits in 65%-82%
export function projectPoint(
  x,
  y,
  z,
  cols = GRID_COLS,
  rows = GRID_ROWS,
  aspect = CELL_ASPECT
) {
  const depth = CAM_DIST - z;
  const f = (rows * 0.325) / Math.tan(((FOV * Math.PI) / 180) * 0.5);
  const inv = depth > 0.2 ? f / depth : f / 0.2;
  const py = y - 0.02;
  return {
    x: cols * 0.5 + x * inv * aspect,
    y: rows * 0.385 - py * inv,
    depth,
    scale: inv,
  };
}
