// ============================================================================
//  iOS-Safe Holiday Audio Engine with Song Sync & Animation Sound Effects
//  - Preloads ./assets/audio/song.mp3 and starts right at startOffset (39.4s)
//  - Loops chorus smoothly at loopStart (56.8s)
//  - Falls back to warm polyphonic Web Audio music box if MP3 unavailable
//  - Choreographed subtle animation SFX synced to the tree build & song drop
// ============================================================================

const NOTE_HZ = {
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, B5: 987.77,
  C6: 1046.5, D6: 1174.66, E6: 1318.51, G6: 1567.98,
};

const MUSIC_BOX_SCORE = [
  [0, "E5", 1.5, 0.55], [0, "C4", 4, 0.22], [0, "G4", 4, 0.16],
  [1.5, "G5", 1.0, 0.48], [2.5, "E5", 1.0, 0.46], [3.5, "D5", 0.5, 0.35],
  [4, "C5", 2.0, 0.55], [4, "A3", 4, 0.22], [4, "E4", 4, 0.16],
  [6, "E5", 1.0, 0.45], [7, "A5", 1.0, 0.52],
  [8, "G5", 1.5, 0.54], [8, "F3", 4, 0.22], [8, "C4", 4, 0.16],
  [9.5, "F5", 1.0, 0.44], [10.5, "E5", 1.5, 0.46],
  [12, "D5", 2.5, 0.52], [12, "G3", 4, 0.22], [12, "D4", 4, 0.16],
  [14.5, "G4", 0.75, 0.35], [15.25, "B4", 0.75, 0.4],
  [16, "C5", 1.5, 0.56], [16, "C4", 4, 0.22], [16, "E4", 4, 0.15],
  [17.5, "E5", 1.0, 0.48], [18.5, "G5", 1.5, 0.54],
  [20, "B5", 1.5, 0.52], [20, "E3", 4, 0.2], [20, "B3", 4, 0.15],
  [21.5, "A5", 1.0, 0.46], [22.5, "G5", 1.5, 0.48],
  [24, "F5", 1.5, 0.5], [24, "D3", 4, 0.2], [24, "A3", 4, 0.15],
  [25.5, "E5", 1.0, 0.44], [26.5, "D5", 1.5, 0.45],
  [28, "E5", 1.0, 0.46], [28, "G3", 2, 0.2],
  [29, "D5", 1.0, 0.44],
  [30, "C5", 3.5, 0.56], [30, "C3", 4, 0.24], [30, "G3", 4, 0.18], [30, "E4", 4, 0.15],
];

const LOOP_BEATS = 34;
const TEMPO_BPM = 76;

function createReverbBuffer(ctx, duration = 2.2, decay = 2.8) {
  const rate = ctx.sampleRate;
  const len = Math.floor(rate * duration);
  const impulse = ctx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
  }
  return impulse;
}

export function createSoundEngine(audioConfig = {}) {
  const {
    mp3Path = "./assets/audio/song.mp3",
    startOffset = 39.4,
    loopStart = 56.8,
    volume = 0.78,
    enableMusicBoxFallback = true,
    enableSfx = true,
  } = audioConfig;

  let ctx = null;
  let masterGain = null;
  let reverbNode = null;
  let musicGain = null;
  let mp3El = null;
  let usingMp3 = false;
  let muted = false;
  let started = false;
  let loopTimer = null;

  function ensureContext() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 1;
      masterGain.connect(ctx.destination);

      musicGain = ctx.createGain();
      musicGain.gain.value = 0.42;
      musicGain.connect(masterGain);

      reverbNode = ctx.createConvolver();
      reverbNode.buffer = createReverbBuffer(ctx);
      const wet = ctx.createGain();
      wet.gain.value = 0.34;
      reverbNode.connect(wet);
      wet.connect(masterGain);
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function prepareMp3() {
    if (!mp3Path || mp3El) return;
    try {
      const el = new Audio(mp3Path);
      el.preload = "auto";
      el.playsInline = true;
      el.volume = 0;
      el.addEventListener("ended", () => {
        if (!usingMp3) return;
        try {
          el.currentTime = loopStart;
          el.play().catch(() => {});
        } catch {}
      });
      mp3El = el;
    } catch {
      mp3El = null;
    }
  }

  // Preload silently so seeking to startOffset is instant on first tap
  prepareMp3();

  function playBell(freq, startTime, dur = 1.4, vel = 0.32, dest = masterGain) {
    if (!ctx || !dest) return;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const env = ctx.createGain();

    osc1.type = "sine";
    osc1.frequency.setValueAtTime(freq, startTime);
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(freq * 2.0, startTime);

    const g2 = ctx.createGain();
    g2.gain.value = 0.14;

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.exponentialRampToValueAtTime(Math.max(0.001, vel * 0.42), startTime + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    osc1.connect(env);
    osc2.connect(g2);
    g2.connect(env);
    env.connect(dest);
    if (reverbNode) env.connect(reverbNode);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + dur + 0.05);
    osc2.stop(startTime + dur + 0.05);
  }

  function playNoiseBurst({ freq = 3500, Q = 1.2, type = "bandpass", dur = 0.18, gain = 0.08, delay = 0 }) {
    if (!ctx || !masterGain) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t0);
    filter.Q.value = Q;

    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(masterGain);
    if (reverbNode) g.connect(reverbNode);
    src.start(t0);
  }

  function scheduleMusicBoxLoop() {
    if (!enableMusicBoxFallback || usingMp3 || !ctx) return;
    const secPerBeat = 60 / TEMPO_BPM;
    const base = ctx.currentTime + 0.08;
    for (const [beat, note, durBeats, vel] of MUSIC_BOX_SCORE) {
      const freq = NOTE_HZ[note];
      if (!freq) continue;
      playBell(freq, base + beat * secPerBeat, Math.max(0.9, durBeats * secPerBeat * 1.4), vel, musicGain);
    }
    loopTimer = window.setTimeout(scheduleMusicBoxLoop, LOOP_BEATS * secPerBeat * 1000);
  }

  function seekElement(el, seconds) {
    if (!el) return;
    const apply = () => {
      try {
        if (!Number.isFinite(el.duration) || seconds < el.duration) {
          el.currentTime = seconds;
        }
      } catch {}
    };
    if (el.readyState >= 1) {
      apply();
    } else {
      el.addEventListener("loadedmetadata", apply, { once: true });
    }
  }

  function fadeMp3In(durationMs = 550) {
    if (!mp3El) return;
    const target = muted ? 0 : volume;
    const start = performance.now();
    const step = () => {
      if (!mp3El) return;
      const p = Math.min(1, (performance.now() - start) / durationMs);
      mp3El.volume = muted ? 0 : target * p;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  async function tryStartMp3(offset = startOffset) {
    prepareMp3();
    if (!mp3El) return false;
    try {
      seekElement(mp3El, offset);
      mp3El.volume = 0;
      await mp3El.play();
      usingMp3 = true;
      fadeMp3In(550);
      return true;
    } catch {
      return false;
    }
  }

  function unlockAndStart() {
    if (started) return;
    started = true;
    ensureContext();
    tryStartMp3(startOffset).then((ok) => {
      if (!ok && enableMusicBoxFallback && !loopTimer) {
        scheduleMusicBoxLoop();
      }
    });
  }

  function restartFromCue() {
    if (!mp3El || !usingMp3) return;
    try {
      mp3El.currentTime = startOffset;
      mp3El.play().catch(() => {});
    } catch {}
  }

  function getPlaybackTime() {
    if (!usingMp3 || !mp3El || mp3El.paused || mp3El.ended) return null;
    const rel = mp3El.currentTime - startOffset;
    return rel >= -0.05 ? Math.max(0, rel) : null;
  }

  function toggleMute() {
    muted = !muted;
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.08);
    }
    if (mp3El) {
      mp3El.volume = muted ? 0 : volume;
    }
    return !muted;
  }

  function isEnabled() {
    return !muted;
  }

  // ---- Subtle Choreographed Animation SFX (mixed softly beneath the song) ----

  function playUnwrapChime() {
    if (!enableSfx || muted) return;
    const c = ensureContext();
    if (!c) return;
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((hz, i) => {
      playBell(hz, c.currentTime + i * 0.06, 1.2, 0.2, masterGain);
    });
  }

  function playFrostShimmer() {
    if (!enableSfx || muted) return;
    const c = ensureContext();
    if (!c) return;
    [1318.5, 1567.9, 1975.5].forEach((hz, i) => {
      playBell(hz, c.currentTime + i * 0.055, 0.65, 0.08, masterGain);
    });
  }

  function playTinselGlissando() {
    if (!enableSfx || muted) return;
    const c = ensureContext();
    if (!c) return;
    const notes = [783.99, 987.77, 1174.66, 1318.51, 1567.98, 1975.53];
    notes.forEach((hz, i) => {
      playBell(hz, c.currentTime + i * 0.055, 0.85, 0.1, masterGain);
    });
  }

  function playOrnamentPop() {
    if (!enableSfx || muted) return;
    const c = ensureContext();
    if (!c) return;
    const pool = [1174.66, 1396.91, 1567.98, 1760.0];
    const hz = pool[Math.floor(Math.random() * pool.length)];
    playBell(hz, c.currentTime, 0.45, 0.11, masterGain);
  }

  function playLightsTwinkle() {
    if (!enableSfx || muted) return;
    const c = ensureContext();
    if (!c) return;
    const pool = [1567.98, 1760.0, 2093.0, 2349.32];
    for (let i = 0; i < 3; i++) {
      const hz = pool[(i + Math.floor(Math.random() * pool.length)) % pool.length];
      playBell(hz, c.currentTime + i * 0.075, 0.5, 0.075, masterGain);
    }
  }

  function playGiftPop() {
    if (!enableSfx || muted) return;
    const c = ensureContext();
    if (!c) return;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(220, c.currentTime);
    osc.frequency.exponentialRampToValueAtTime(480, c.currentTime + 0.08);
    g.gain.setValueAtTime(0.08, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.12);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(c.currentTime);
    osc.stop(c.currentTime + 0.13);
    playBell(1046.5, c.currentTime + 0.02, 0.45, 0.08, masterGain);
  }

  function playStarBurst() {
    if (!enableSfx || muted) return;
    const c = ensureContext();
    if (!c) return;
    // Radiant harmonic chord burst right on "YOOOOUUUUU!"
    [523.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0].forEach((hz, i) => {
      playBell(hz, c.currentTime + i * 0.035, 1.85, 0.14, masterGain);
    });
    playNoiseBurst({ freq: 5200, Q: 0.9, type: "highpass", dur: 0.28, gain: 0.06 });
  }

  function playSleighDrop() {
    if (!enableSfx || muted) return;
    const c = ensureContext();
    if (!c) return;
    // Delicate shimmering sleigh-bell jingle on the beat drop
    for (let i = 0; i < 4; i++) {
      playNoiseBurst({ freq: 6200 + i * 450, Q: 2.2, dur: 0.14, gain: 0.065, delay: i * 0.065 });
    }
    [1046.5, 1318.51, 1567.98].forEach((hz, i) => {
      playBell(hz, c.currentTime + i * 0.05, 1.1, 0.12, masterGain);
    });
  }

  function playBannerTick() {
    if (!enableSfx || muted) return;
    const c = ensureContext();
    if (!c) return;
    playBell(2093.0, c.currentTime, 0.12, 0.035, masterGain);
  }

  function playSparkle() {
    if (!enableSfx || muted) return;
    const c = ensureContext();
    if (!c) return;
    const pool = [1046.5, 1174.66, 1318.51, 1567.98];
    const f = pool[Math.floor(Math.random() * pool.length)];
    playBell(f, c.currentTime, 0.85, 0.15, masterGain);
  }

  function playCameraShutter() {
    if (!enableSfx || muted) return;
    playNoiseBurst({ freq: 2600, Q: 1.8, dur: 0.055, gain: 0.055 });
    playNoiseBurst({ freq: 1800, Q: 1.4, dur: 0.065, gain: 0.045, delay: 0.06 });
  }

  function playCardSwipe() {
    if (!enableSfx || muted) return;
    playNoiseBurst({ freq: 1400, Q: 1.5, dur: 0.16, gain: 0.07 });
    playCameraShutter();
  }

  function playWaxBreak() {
    if (!enableSfx || muted) return;
    const c = ensureContext();
    if (!c) return;
    playNoiseBurst({ freq: 2400, Q: 1.0, type: "highpass", dur: 0.12, gain: 0.13 });
    playBell(659.25, c.currentTime + 0.03, 1.25, 0.2, masterGain);
    playBell(987.77, c.currentTime + 0.09, 1.45, 0.18, masterGain);
    playBell(1318.51, c.currentTime + 0.15, 1.65, 0.17, masterGain);
  }

  function playPaperOpen() {
    if (!enableSfx || muted) return;
    playNoiseBurst({ freq: 1100, Q: 0.9, dur: 0.34, gain: 0.085 });
  }

  function playSnowWind() {
    if (!enableSfx || muted) return;
    const c = ensureContext();
    if (!c) return;
    playNoiseBurst({ freq: 1800, Q: 0.55, type: "bandpass", dur: 0.95, gain: 0.095 });
    [1567.98, 2093.0, 2349.32, 1975.53].forEach((hz, i) => {
      playBell(hz, c.currentTime + i * 0.14, 0.8, 0.055, masterGain);
    });
  }

  function playSupernova() {
    if (!enableSfx || muted) return;
    const c = ensureContext();
    if (!c) return;
    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0].forEach((hz, i) => {
      playBell(hz, c.currentTime + i * 0.04, 2.2, 0.16, masterGain);
    });
    playNoiseBurst({ freq: 4800, Q: 0.7, type: "highpass", dur: 0.42, gain: 0.08 });
  }

  function playHeartPop() {
    if (!enableSfx || muted) return;
    const c = ensureContext();
    if (!c) return;
    playBell(987.77, c.currentTime, 0.45, 0.15, masterGain);
    playBell(1318.51, c.currentTime + 0.055, 0.65, 0.16, masterGain);
  }

  function destroy() {
    if (loopTimer) clearTimeout(loopTimer);
    if (mp3El) {
      mp3El.pause();
      mp3El = null;
    }
    if (ctx) {
      ctx.close().catch(() => {});
      ctx = null;
    }
  }

  return {
    unlockAndStart,
    restartFromCue,
    getPlaybackTime,
    toggleMute,
    isEnabled,
    playUnwrapChime,
    playFrostShimmer,
    playTinselGlissando,
    playOrnamentPop,
    playLightsTwinkle,
    playGiftPop,
    playStarBurst,
    playSleighDrop,
    playBannerTick,
    playSparkle,
    playCardSwipe,
    playWaxBreak,
    playPaperOpen,
    playSnowWind,
    playSupernova,
    playHeartPop,
    destroy,
  };
}
