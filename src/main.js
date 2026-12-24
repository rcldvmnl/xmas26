import { CONFIG } from "./config.js";
import { createScene } from "./tree/scene.js";
import { createTreeRenderer } from "./tree/renderer.js";
import { createCodePanel } from "./tree/codePanel.js";
import {
  bannerCharsShown,
  beatPulseAt,
  T_DROP,
  T_READY,
  T_STAR,
} from "./tree/timeline.js";
import { createSoundEngine } from "./audio/sound.js";
import { createGallery } from "./ui/gallery.js";
import { createEnvelope } from "./ui/envelope.js";
import { createLetter } from "./ui/letter.js";
import { burstAsciiParticles } from "./ui/particles.js";

// ============================================================================
//  Personalize DOM labels from src/config.js
// ============================================================================
const appEl = document.getElementById("app");
const acts = {
  prelude: document.getElementById("act-prelude"),
  tree: document.getElementById("act-tree"),
  gallery: document.getElementById("act-gallery"),
  envelope: document.getElementById("act-envelope"),
  letter: document.getElementById("act-letter"),
};

document.title = `Merry Christmas, ${CONFIG.recipientName} ✦`;
document.getElementById("prelude-name").textContent = CONFIG.recipientName;
const preludeFullEl = document.getElementById("prelude-fullname");
if (preludeFullEl && CONFIG.fullName) {
  preludeFullEl.textContent = `(${CONFIG.fullName})`;
}
document.getElementById("prelude-date").textContent = "2026-12-25";
document.getElementById("hud-sign").textContent = `for ${CONFIG.recipientName.toLowerCase()} ♥`;

// Populate live miniature Polaroid previews inside the Tree CTA card
const memThumb1 = document.getElementById("mem-thumb-1");
const memThumb2 = document.getElementById("mem-thumb-2");
if (memThumb1 && CONFIG.photos[0]) {
  memThumb1.src = CONFIG.photos[0].src;
  memThumb1.style.objectPosition = CONFIG.photos[0].focalPoint || "50% 50%";
}
if (memThumb2 && (CONFIG.photos[1] || CONFIG.photos[0])) {
  const p = CONFIG.photos[1] || CONFIG.photos[0];
  memThumb2.src = p.src;
  memThumb2.style.objectPosition = p.focalPoint || "50% 50%";
}

// Elements
const hudTimer = document.getElementById("hud-timer");
const hudRot = document.getElementById("hud-rot");
const hudLights = document.getElementById("hud-lights");
const hudLetters = document.getElementById("hud-letters");
const treeHint = document.getElementById("tree-hint");
const treeFxBar = document.getElementById("tree-fx-bar");
const wishToast = document.getElementById("wish-toast");
const btnBlizzard = document.getElementById("btn-blizzard");
const btnWish = document.getElementById("btn-wish");
const btnToGallery = document.getElementById("btn-to-gallery");
const btnUnwrap = document.getElementById("btn-unwrap");
const btnBackTree = document.getElementById("btn-back-tree");
const btnToEnvelope = document.getElementById("btn-to-envelope");
const audioToggle = document.getElementById("audio-toggle");
const preludeStar = document.getElementById("prelude-star");
const preludeBurst = document.getElementById("prelude-burst");
const termBoot = document.getElementById("term-boot");
const codeFps = document.getElementById("code-fps");

// Initialize core engines
const sound = createSoundEngine(CONFIG.audio);
const scene = createScene({ bannerMessage: CONFIG.bannerMessage });
let wishTimer = null;
function showWishToast(msg) {
  if (!wishToast) return;
  wishToast.textContent = msg;
  wishToast.classList.add("is-visible");
  if (wishTimer) clearTimeout(wishTimer);
  wishTimer = setTimeout(() => wishToast.classList.remove("is-visible"), 2600);
}

const renderer = createTreeRenderer(document.getElementById("tree-canvas"), scene, {
  recipientName: CONFIG.recipientName,
  onTapSparkle() {
    if (currentAct === "tree") {
      sound.playSparkle();
    }
  },
  onSupernova() {
    if (currentAct === "tree") {
      sound.playSupernova();
      showWishToast(`wish made for ${CONFIG.recipientName.toLowerCase()} ♥`);
    }
  },
  onNameCelebrate() {
    if (currentAct === "tree") {
      sound.playHeartPop();
      sound.playStarBurst();
      showWishToast(`merry christmas, ${CONFIG.recipientName.toLowerCase()} ♥`);
    }
  },
});
const codePanel = createCodePanel({
  bodyEl: document.getElementById("code-body"),
  linesEl: document.getElementById("code-lines"),
  enabled: CONFIG.showCodePanel,
});

const gallery = createGallery({
  photos: CONFIG.photos,
  deckEl: document.getElementById("polaroid-deck"),
  dotsEl: document.getElementById("gallery-dots"),
  counterEl: document.getElementById("gallery-counter"),
  hintEl: document.getElementById("gallery-hint"),
  nextBtnEl: btnToEnvelope,
  burstCanvas: document.getElementById("gallery-burst"),
  onSwipe: () => sound.playCardSwipe(),
  onLove: () => sound.playHeartPop(),
});

const envelope = createEnvelope({
  envelopeConfig: CONFIG.envelope,
  tiltEl: document.getElementById("envelope-tilt"),
  cardEl: document.getElementById("envelope-card"),
  sealEl: document.getElementById("wax-seal"),
  burstCanvas: document.getElementById("wax-burst"),
  promptEl: document.getElementById("envelope-prompt"),
  toEl: document.getElementById("envelope-to"),
  fromEl: document.getElementById("envelope-from"),
  stampEl: document.getElementById("envelope-stamp-text"),
  monogramEl: document.getElementById("wax-monogram"),
  onWaxBreak: () => sound.playWaxBreak(),
  onPaperOpen: () => sound.playPaperOpen(),
  onOpened: () => setAct("letter"),
});

const letter = createLetter({
  letterConfig: CONFIG.letter,
  headingEl: document.getElementById("letter-heading"),
  salutationEl: document.getElementById("letter-salutation"),
  bodyEl: document.getElementById("letter-body"),
  closingEl: document.getElementById("letter-closing"),
  signatureEl: document.getElementById("letter-signature"),
  psEl: document.getElementById("letter-ps"),
  paperEl: document.getElementById("letter-paper"),
  scrollEl: document.getElementById("letter-scroll"),
  secretHeartEl: document.getElementById("secret-heart"),
  burstCanvas: document.getElementById("heart-burst"),
  onHeartTap: () => sound.playSparkle(),
});

// ============================================================================
//  State Machine & Transitions
// ============================================================================
let currentAct = "prelude";
let treeTime = 0; // choreographed time inside Act I
let treeStarted = false;
let ctaShown = false;
let lastFrame = performance.now();
let fpsFrames = 0;
let fpsLast = performance.now();
let ambientSnowTime = 0;

// Synced animation SFX cue table locked to the tree timeline
const SFX_CUES = [
  { t: 1.6, fn: "playFrostShimmer" },
  { t: 3.1, fn: "playFrostShimmer" },
  { t: 4.5, fn: "playFrostShimmer" },
  { t: 6.0, fn: "playTinselGlissando" },
  { t: 7.2, fn: "playOrnamentPop" },
  { t: 7.8, fn: "playOrnamentPop" },
  { t: 8.4, fn: "playOrnamentPop" },
  { t: 8.2, fn: "playLightsTwinkle" },
  { t: 9.2, fn: "playLightsTwinkle" },
  { t: 10.2, fn: "playLightsTwinkle" },
  { t: 9.6, fn: "playGiftPop" },
  { t: 10.3, fn: "playGiftPop" },
  { t: 10.9, fn: "playGiftPop" },
  { t: T_STAR, fn: "playStarBurst" },
  { t: T_DROP, fn: "playSleighDrop", ripple: true },
];
let firedCues = new Set();
let lastBannerCount = 0;

function resetCues() {
  firedCues = new Set();
  lastBannerCount = 0;
}

function runCues(t) {
  for (let i = 0; i < SFX_CUES.length; i++) {
    if (firedCues.has(i)) continue;
    const cue = SFX_CUES[i];
    if (t >= cue.t) {
      firedCues.add(i);
      if (sound[cue.fn]) sound[cue.fn]();
      if (cue.ripple) scene.triggerRipple(t);
    }
  }
  const shown = bannerCharsShown(t, CONFIG.bannerMessage.length);
  if (shown > lastBannerCount && shown % 3 === 1) {
    sound.playBannerTick();
  }
  lastBannerCount = shown;
}

function setAct(nextAct) {
  currentAct = nextAct;
  appEl.dataset.act = nextAct;

  for (const [name, el] of Object.entries(acts)) {
    if (name === "tree") continue; // tree canvas stays mounted persistently
    const active = name === nextAct;
    el.classList.toggle("is-active", active);
    el.setAttribute("aria-hidden", String(!active));
  }

  codePanel.setVisible(nextAct === "tree" && CONFIG.showCodePanel);

  if (nextAct === "tree") {
    const show = treeTime >= T_READY;
    btnToGallery.classList.toggle("is-visible", show);
    treeHint.classList.toggle("is-visible", show);
    treeFxBar?.classList.toggle("is-visible", show);
  } else {
    btnToGallery.classList.remove("is-visible");
    treeHint.classList.remove("is-visible");
    treeFxBar?.classList.remove("is-visible");
  }

  if (nextAct === "gallery") {
    gallery.enter();
  } else if (nextAct === "envelope") {
    envelope.reset();
  } else if (nextAct === "letter") {
    letter.enter();
  }
}

// ============================================================================
//  User Interactions
// ============================================================================
let unwrapping = false;
function appendBootLine(text, ok = false) {
  if (!termBoot) return;
  const line = document.createElement("div");
  line.className = "boot-line";
  line.innerHTML = ok
    ? `&gt; ${text} <span class="boot-ok">ok</span>`
    : `&gt; ${text}`;
  termBoot.appendChild(line);
}

function unwrapGift() {
  if (unwrapping) return;
  unwrapping = true;
  btnUnwrap.disabled = true;

  // Unlock iOS Safari AudioContext synchronously inside the tap gesture
  sound.unlockAndStart();
  sound.playUnwrapChime();

  // Authentic terminal boot feedback as the star bursts into sparks
  if (termBoot) termBoot.innerHTML = "";
  appendBootLine(`loading ${CONFIG.photos.length} memories ...`, true);
  setTimeout(() => appendBootLine("syncing song @ 00:39.4 ...", true), 120);
  setTimeout(() => appendBootLine("starting tree_3d @ 60 fps ..."), 240);

  const starRect = preludeStar.getBoundingClientRect();
  burstAsciiParticles(preludeBurst, {
    x: starRect.left + starRect.width * 0.5,
    y: starRect.top + 26,
    count: 42,
    glyphs: ["✦", "*", "+", "·", "✧"],
    colors: ["#ffc45a", "#ffe6a6", "#ffffff", "#f6bd60"],
    speedMin: 100,
    speedMax: 300,
    gravity: 160,
    duration: 1050,
    fontSize: 15,
  });

  // Preload photos silently while Act I runs so Act II is instant
  gallery.preload();

  treeTime = 0;
  treeStarted = true;
  ctaShown = false;
  resetCues();
  renderer.resetYaw();

  setTimeout(() => {
    acts.prelude.classList.add("is-bursting");
  }, 360);

  setTimeout(() => {
    setAct("tree");
  }, 560);
}

btnUnwrap.addEventListener("click", unwrapGift);
acts.prelude.addEventListener("click", (e) => {
  if (e.target.closest("#btn-unwrap")) return;
  unwrapGift();
});

btnToGallery.addEventListener("click", () => {
  sound.playCardSwipe();
  setAct("gallery");
});

btnBackTree.addEventListener("click", () => {
  setAct("tree");
});

btnBlizzard?.addEventListener("click", () => {
  scene.triggerBlizzard(treeTime);
  sound.playSnowWind();
});

btnWish?.addEventListener("click", () => {
  scene.triggerSupernova(treeTime);
  sound.playSupernova();
  showWishToast(`wish made for ${CONFIG.recipientName.toLowerCase()} ♥`);
});

btnToEnvelope.addEventListener("click", () => {
  sound.playPaperOpen();
  setAct("envelope");
});

audioToggle.addEventListener("click", () => {
  const enabled = sound.toggleMute();
  audioToggle.setAttribute("aria-pressed", String(enabled));
});

// Keepsake replay dock inside Act IV
document.getElementById("dock-tree").addEventListener("click", () => {
  treeTime = 0;
  ctaShown = false;
  resetCues();
  renderer.resetYaw();
  sound.restartFromCue();
  sound.playUnwrapChime();
  setAct("tree");
});

document.getElementById("dock-photos").addEventListener("click", () => {
  gallery.reset();
  setAct("gallery");
});

document.getElementById("dock-envelope").addEventListener("click", () => {
  setAct("envelope");
});

// ============================================================================
//  Main 60fps Animation Loop
// ============================================================================
function tick(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
  lastFrame = now;

  // Smooth FPS readout in code panel header
  fpsFrames++;
  if (now - fpsLast >= 900) {
    const fps = Math.round((fpsFrames * 1000) / (now - fpsLast));
    if (codeFps) codeFps.textContent = `running · ${fps} fps`;
    fpsFrames = 0;
    fpsLast = now;
  }

  let displayTime = 0;
  let ambientOnly = false;

  if (currentAct === "prelude") {
    ambientSnowTime += dt;
    displayTime = ambientSnowTime % 1.3; // gentle snow before tree begins
    ambientOnly = true;
  } else if (currentAct === "tree" && treeStarted) {
    const musicT = sound.getPlaybackTime();
    if (musicT !== null && musicT < 26) {
      treeTime = musicT;
    } else {
      treeTime += dt;
    }
    displayTime = treeTime;
    runCues(displayTime);
  } else {
    // Keep the finished tree softly rotating & twinkling behind gallery/envelope/letter
    treeTime += dt * 0.45;
    displayTime = Math.max(treeTime, 19.0);
    ambientOnly = true;
  }

  const beatPulse = currentAct === "tree" ? beatPulseAt(displayTime) : 0;
  const info = renderer.drawFrame(displayTime, dt, { ambientOnly, beatPulse });

  if (currentAct === "tree") {
    hudTimer.textContent = `t ${displayTime.toFixed(2).padStart(5, "0")}s`;
    hudRot.textContent = `rotation ${info.rotationDeg.toFixed(2).padStart(6, "0")}°`;
    hudLights.textContent = `lights ${info.activeLights}`;
    hudLetters.textContent = `letters ${info.letterCount.toLocaleString()}`;
    codePanel.update(displayTime);

    if (!ctaShown && displayTime >= T_READY) {
      ctaShown = true;
      btnToGallery.classList.add("is-visible");
      treeHint.classList.add("is-visible");
      treeFxBar?.classList.add("is-visible");
    }
  }

  // Subtle beat-synced scale pulse on the music pill during the 150 BPM chorus
  if (audioToggle && beatPulse > 0.05) {
    audioToggle.style.transform = `scale(${(1 + beatPulse * 0.075).toFixed(3)})`;
  } else if (audioToggle && audioToggle.style.transform) {
    audioToggle.style.transform = "";
  }

  requestAnimationFrame(tick);
}

// Kick off animation loop immediately so Act 0 already has gentle falling ASCII snow
requestAnimationFrame(tick);
