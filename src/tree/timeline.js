import { clamp, GROUND, Y1 } from "../utils/math3d.js";

// Exact choreography synced to "All I Want for Christmas Is You" (startOffset = 39.4s)
//  t = 0.0s  -> song 39.4s ("All I want for Christmas...")
//  t = 11.4s -> song 50.8s ("...YOOOOUUUUU!" + chime run -> starburst flash)
//  t = 15.2s -> song 54.6s (drums + sleigh bell drop -> golden wave + banner types!)
//  t = 17.6s -> song 57.0s (full 150 BPM chorus -> beat-reactive fairy lights!)
export const T_GROW = [1.4, 5.8];
export const T_GARLAND = [6.0, 7.6];
export const T_BALLS = [7.0, 8.8];
export const T_LIGHTS = [7.8, 10.6];
export const T_GIFTS = [9.4, 11.2];
export const T_STAR = 11.4;
export const T_DROP = 15.2;
export const T_MSG = 15.2;
export const T_CHORUS = 17.6;
export const T_READY = 18.8;

export const CHORUS_BPM = 150;
export const ROTATION_SPEED_DEG = 17.75; // ~301 deg around 17s, matches video HUD

export function smoothstep(x) {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}

export function growTime(y) {
  const u = clamp((y - GROUND) / (Y1 - GROUND), 0, 1);
  return T_GROW[0] + (T_GROW[1] - T_GROW[0]) * u;
}

export function starState(t) {
  if (t < T_STAR) return { on: 0, flash: 0 };
  const on = smoothstep((t - T_STAR) / 0.3);
  const f = clamp(1 - (t - T_STAR) / 1.15, 0, 1);
  return { on, flash: f * f };
}

export function bannerCharsShown(t, totalLen) {
  if (t < T_MSG) return 0;
  return Math.min(totalLen, Math.floor((t - T_MSG) * 13));
}

// Live beat-reactive pulse once the 150 BPM chorus hits at T_CHORUS
export function beatPulseAt(t) {
  if (t < T_CHORUS) return 0;
  const beatsPerSec = CHORUS_BPM / 60;
  const phase = ((t - T_CHORUS) * beatsPerSec) % 1;
  return Math.pow(1 - phase, 2.4);
}

// Maps animation time `t` to the active line in the bottom scrolling Python code panel
export function getCodeScrollLine(t) {
  if (t < 1.4) return Math.min(18, Math.floor(4 + t * 10));
  if (t < 5.8) return Math.floor(20 + ((t - 1.4) / 4.4) * 30);
  if (t < 7.6) return Math.floor(50 + ((t - 5.8) / 1.8) * 16);
  if (t < 8.8) return Math.floor(66 + ((t - 7.6) / 1.2) * 12);
  if (t < 10.6) return Math.floor(78 + ((t - 8.8) / 1.8) * 14);
  if (t < 11.4) return Math.floor(92 + ((t - 10.6) / 0.8) * 10);
  if (t < 15.2) return Math.floor(102 + ((t - 11.4) / 3.8) * 16);
  if (t < 18.8) return Math.floor(118 + ((t - 15.2) / 3.6) * 20);
  // Gentle looping scroll after tree finishes
  return Math.floor(134 + (((t - 18.8) * 0.6) % 10));
}

export function getPhaseLabel(t) {
  if (t < T_GROW[0]) return "snowfall";
  if (t < T_GROW[1]) return "growing";
  if (t < T_GARLAND[1]) return "tinsel";
  if (t < T_LIGHTS[0]) return "baubles";
  if (t < T_GIFTS[0]) return "lights";
  if (t < T_STAR) return "presents";
  if (t < T_DROP) return "starlight";
  if (t < T_READY) return "greeting";
  return "ready";
}
