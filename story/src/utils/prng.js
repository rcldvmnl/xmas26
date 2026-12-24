// Deterministic Mulberry32 PRNG + Box-Muller gaussian helper
export function createRng(seed = 20261225) {
  let state = seed >>> 0;
  let spare = null;

  function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function uniform(a, b) {
    return a + (b - a) * random();
  }

  function normal() {
    if (spare !== null) {
      const val = spare;
      spare = null;
      return val;
    }
    let u = 0;
    let v = 0;
    while (u === 0) u = random();
    while (v === 0) v = random();
    const mag = Math.sqrt(-2.0 * Math.log(u));
    spare = mag * Math.sin(2.0 * Math.PI * v);
    return mag * Math.cos(2.0 * Math.PI * v);
  }

  function sampleIndices(total, count) {
    const k = Math.min(total, count);
    const pool = new Int32Array(total);
    for (let i = 0; i < total; i++) pool[i] = i;
    const out = new Int32Array(k);
    for (let i = 0; i < k; i++) {
      const j = i + Math.floor(random() * (total - i));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
      out[i] = pool[i];
    }
    return out;
  }

  function weightedChoice(cdf) {
    const r = random();
    for (let i = 0; i < cdf.length; i++) {
      if (r <= cdf[i]) return i;
    }
    return cdf.length - 1;
  }

  return { random, uniform, normal, sampleIndices, weightedChoice };
}
