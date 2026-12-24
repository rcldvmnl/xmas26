import { createScene } from "./tree/scene.js";
import { createTreeRenderer } from "./tree/renderer.js";
import { createSoundEngine } from "./audio/sound.js";
import {
  beatPulseAt,
  T_BALLS,
  T_DROP,
  T_GARLAND,
  T_GIFTS,
  T_GROW,
  T_LIGHTS,
  T_STAR,
} from "./tree/timeline.js";

const STORY_DURATION_SEC = 24;
const LOOP_DURATION_SEC = 34;

const canvas = document.getElementById("tree-canvas");
const btnRecord = document.getElementById("btn-record");
const recordLabel = document.getElementById("record-label");
const studioStatus = document.getElementById("studio-status");
const statusText = document.getElementById("status-text");
const btnReplay = document.getElementById("btn-replay");
const btnSound = document.getElementById("btn-sound");
const soundLabel = document.getElementById("sound-label");
const btnSnow = document.getElementById("btn-snow");
const btnWish = document.getElementById("btn-wish");
const btnHud = document.getElementById("btn-hud");
const hudLabel = document.getElementById("hud-label");

const scene = createScene({
  bannerMessage: "M E R R Y   C H R I S T M A S   2 0 2 6",
});

const sound = createSoundEngine({
  mp3Path: "../assets/audio/song.mp3",
  startOffset: 39.4,
  loopStart: 56.8,
  volume: 0.78,
  enableMusicBoxFallback: true,
  enableSfx: true,
});

const renderer = createTreeRenderer(canvas, scene, {
  handle: "@rcldvmnl",
  titleText: "2026",
  subLabel: "DEC 25",
  onTapSparkle: () => {
    sound.unlockAndStart();
    sound.playSparkle();
  },
  onTapTimer: () => {
    restartStory();
  },
  onSupernova: () => {
    sound.unlockAndStart();
    sound.playSupernova();
  },
  onBannerCelebrate: () => {
    sound.unlockAndStart();
    sound.playCelebrateChime();
  },
});

let startPerf = performance.now();
let lastPerf = startPerf;
let currentT = 0;
let lastPhase = "snowfall";
let lastSfxState = resetSfxFlags();

// MediaRecorder state for 1-click desktop 9:16 export
let recorder = null;
let recordedChunks = [];
let recordStopTimer = null;
let recordStartPerf = 0;
let recordMime = "";
let recordingActive = false;

function resetSfxFlags() {
  return {
    frost: false,
    tinsel: false,
    balls: 0,
    lights: 0,
    gifts: 0,
    star: false,
    drop: false,
  };
}

function updateSoundUi(enabled) {
  if (!btnSound || !soundLabel) return;
  btnSound.setAttribute("aria-pressed", String(enabled));
  soundLabel.textContent = enabled ? "Sound On" : "Sound Off";
}

function updateHudUi(visible) {
  if (!btnHud || !hudLabel) return;
  btnHud.setAttribute("aria-pressed", String(visible));
  hudLabel.textContent = visible ? "HUD On" : "HUD Off";
}

function restartStory() {
  startPerf = performance.now();
  lastPerf = startPerf;
  currentT = 0;
  lastSfxState = resetSfxFlags();
  renderer.resetYaw();
  sound.restartFromCue();
}

function triggerSnow() {
  sound.unlockAndStart();
  scene.triggerBlizzard(currentT);
  sound.playSnowWind();
}

function triggerWish() {
  sound.unlockAndStart();
  scene.triggerSupernova(currentT);
  sound.playSupernova();
}

function toggleSound() {
  sound.unlockAndStart();
  const enabled = sound.toggleMute();
  updateSoundUi(enabled);
}

function toggleHud() {
  const next = renderer.setShowHud(!renderer.isHudVisible());
  updateHudUi(next);
}

function runCues(t) {
  if (!lastSfxState.frost && t >= T_GROW[0] + 0.15) {
    lastSfxState.frost = true;
    sound.playFrostShimmer();
  }
  if (!lastSfxState.tinsel && t >= T_GARLAND[0]) {
    lastSfxState.tinsel = true;
    sound.playTinselGlissando();
  }
  if (t >= T_BALLS[0] && t <= T_BALLS[1]) {
    const bucket = Math.floor((t - T_BALLS[0]) / 0.42) + 1;
    if (bucket > lastSfxState.balls) {
      lastSfxState.balls = bucket;
      sound.playOrnamentPop();
    }
  }
  if (t >= T_LIGHTS[0] && t <= T_LIGHTS[1]) {
    const bucket = Math.floor((t - T_LIGHTS[0]) / 0.72) + 1;
    if (bucket > lastSfxState.lights) {
      lastSfxState.lights = bucket;
      sound.playLightsTwinkle();
    }
  }
  if (t >= T_GIFTS[0] && t <= T_GIFTS[1]) {
    const bucket = Math.floor((t - T_GIFTS[0]) / 0.45) + 1;
    if (bucket > lastSfxState.gifts) {
      lastSfxState.gifts = bucket;
      sound.playGiftPop();
    }
  }
  if (!lastSfxState.star && t >= T_STAR) {
    lastSfxState.star = true;
    sound.playStarBurst();
  }
  if (!lastSfxState.drop && t >= T_DROP) {
    lastSfxState.drop = true;
    scene.triggerRipple(t);
    sound.playSleighDrop();
  }
}

function pickSupportedMime() {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return "";
  }
  const candidates = [
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    "video/mp4",
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp9",
    "video/webm",
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return "";
}

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `00:${String(s).padStart(2, "0")}`;
}

function setRecordingUi(active) {
  recordingActive = active;
  if (btnRecord) btnRecord.classList.toggle("is-recording", active);
  if (recordLabel) recordLabel.textContent = active ? "Stop & Save" : "Record 9:16";
  if (studioStatus) studioStatus.classList.toggle("is-recording", active);
}

function stopRecording() {
  if (recordStopTimer) {
    clearTimeout(recordStopTimer);
    recordStopTimer = null;
  }
  if (recorder && recorder.state !== "inactive") {
    try {
      recorder.stop();
    } catch {}
  }
  setRecordingUi(false);
}

function startRecording() {
  if (typeof canvas.captureStream !== "function" || typeof MediaRecorder === "undefined") {
    if (statusText) statusText.textContent = "export unsupported";
    return;
  }

  sound.unlockAndStart();
  restartStory();

  const videoStream = canvas.captureStream(60);
  const tracks = [...videoStream.getVideoTracks()];

  // Mix in Web Audio track if available on same-origin HTTP(S)
  const audioStream = sound.connectExportStream();
  if (audioStream) {
    const audioTracks = audioStream.getAudioTracks();
    if (audioTracks.length > 0) tracks.push(audioTracks[0]);
  }

  const combined = new MediaStream(tracks);
  recordMime = pickSupportedMime();
  recordedChunks = [];

  try {
    recorder = recordMime
      ? new MediaRecorder(combined, {
          mimeType: recordMime,
          videoBitsPerSecond: 12_000_000,
        })
      : new MediaRecorder(combined);
  } catch {
    try {
      recorder = new MediaRecorder(combined);
      recordMime = recorder.mimeType || "video/webm";
    } catch {
      if (statusText) statusText.textContent = "recorder failed";
      return;
    }
  }

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) recordedChunks.push(ev.data);
  };

  recorder.onstop = () => {
    if (recordedChunks.length === 0) return;
    const type = recordMime || recordedChunks[0].type || "video/webm";
    const ext = type.includes("mp4") ? "mp4" : "webm";
    const blob = new Blob(recordedChunks, { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `christmas-tree-story-2026.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    if (statusText) statusText.textContent = `saved .${ext}`;
  };

  recordStartPerf = performance.now();
  setRecordingUi(true);
  recorder.start(250);

  recordStopTimer = window.setTimeout(() => {
    stopRecording();
  }, STORY_DURATION_SEC * 1000);
}

// Unlock audio on first user interaction anywhere
window.addEventListener(
  "pointerdown",
  () => {
    sound.unlockAndStart();
  },
  { once: true, passive: true }
);

if (btnRecord) {
  btnRecord.addEventListener("click", () => {
    if (recordingActive) stopRecording();
    else startRecording();
  });
}
if (btnReplay) btnReplay.addEventListener("click", restartStory);
if (btnSound) btnSound.addEventListener("click", toggleSound);
if (btnSnow) btnSnow.addEventListener("click", triggerSnow);
if (btnWish) btnWish.addEventListener("click", triggerWish);
if (btnHud) btnHud.addEventListener("click", toggleHud);

window.addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const key = e.key.toLowerCase();
  if (key === "r") restartStory();
  else if (key === "m") toggleSound();
  else if (key === "s") triggerSnow();
  else if (key === "w") triggerWish();
  else if (key === "h") toggleHud();
});

function tick(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastPerf) / 1000));
  lastPerf = now;

  let elapsed = (now - startPerf) / 1000;
  // Auto-loop smoothly when not recording so preview stays alive
  if (!recordingActive && elapsed >= LOOP_DURATION_SEC) {
    restartStory();
    elapsed = 0;
  }

  currentT = elapsed;
  runCues(currentT);

  const beatPulse = beatPulseAt(currentT);
  const info = renderer.drawFrame(currentT, dt, { beatPulse });
  lastPhase = info.phase;

  if (statusText) {
    if (recordingActive) {
      const recElapsed = (now - recordStartPerf) / 1000;
      statusText.textContent = `REC ${formatClock(recElapsed)} / ${formatClock(STORY_DURATION_SEC)}`;
    } else {
      statusText.textContent = `${currentT.toFixed(2).padStart(5, "0")}s · ${lastPhase}`;
    }
  }

  window.requestAnimationFrame(tick);
}

// Optional query param ?t=21 for quick visual snapshots without waiting
const params = new URLSearchParams(window.location.search);
if (params.has("t")) {
  const jump = parseFloat(params.get("t"));
  if (Number.isFinite(jump) && jump >= 0) {
    startPerf = performance.now() - jump * 1000;
    lastSfxState.frost = jump > T_GROW[0];
    lastSfxState.tinsel = jump > T_GARLAND[0];
    lastSfxState.star = jump > T_STAR;
    lastSfxState.drop = jump > T_DROP;
  }
}

window.requestAnimationFrame(tick);
