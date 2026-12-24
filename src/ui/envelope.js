import { burstAsciiParticles } from "./particles.js";

// ============================================================================
//  Act III: 3D Crimson Linen Envelope with Embossed Gold Wax Seal Shatter
// ============================================================================

export function createEnvelope({
  envelopeConfig,
  tiltEl,
  cardEl,
  sealEl,
  burstCanvas,
  promptEl,
  toEl,
  fromEl,
  stampEl,
  monogramEl,
  onWaxBreak,
  onPaperOpen,
  onOpened,
}) {
  if (toEl) toEl.textContent = envelopeConfig.toLabel;
  if (fromEl) fromEl.textContent = envelopeConfig.fromLabel;
  if (stampEl) stampEl.textContent = envelopeConfig.stampText;
  if (monogramEl) monogramEl.textContent = envelopeConfig.sealMonogram;

  let opening = false;
  let openTimer = null;

  // Subtle interactive 3D tilt + directional soft shadow shift
  function handleMove(e) {
    if (opening) return;
    const rect = tiltEl.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    tiltEl.style.transform = `perspective(950px) rotateY(${nx * 9}deg) rotateX(${-ny * 7}deg)`;
    cardEl.style.setProperty("--sh-x", `${-nx * 14}px`);
    cardEl.style.setProperty("--sh-y", `${16 - ny * 8}px`);
  }

  function handleLeave() {
    if (opening) return;
    tiltEl.style.transform = "";
    cardEl.style.setProperty("--sh-x", "0px");
    cardEl.style.setProperty("--sh-y", "14px");
  }

  function handleOpen() {
    if (opening) return;
    opening = true;
    tiltEl.style.transform = "";

    const sealRect = sealEl.getBoundingClientRect();
    const cx = sealRect.left + sealRect.width * 0.5;
    const cy = sealRect.top + sealRect.height * 0.5;

    // 1. Shatter embossed gold wax seal into ASCII star particles
    cardEl.classList.add("is-seal-broken");
    if (promptEl) promptEl.classList.add("is-hidden");
    if (onWaxBreak) onWaxBreak();

    burstAsciiParticles(burstCanvas, {
      x: cx,
      y: cy,
      count: 38,
      glyphs: ["*", "+", "✦", "·", "♥", "✧"],
      colors: ["#ffc45a", "#ffe6a6", "#e09f3e", "#ffccd5", "#ffffff"],
      speedMin: 80,
      speedMax: 270,
      gravity: 220,
      duration: 1200,
      fontSize: 16,
    });

    // 2. Unfold top triangular flap in 3D + slide letter out
    setTimeout(() => {
      cardEl.classList.add("is-flap-open");
      if (onPaperOpen) onPaperOpen();
    }, 280);

    // 3. Hand off smoothly to Act IV ivory stationery letter
    openTimer = setTimeout(() => {
      if (onOpened) onOpened();
    }, 1280);
  }

  tiltEl.addEventListener("pointermove", handleMove);
  tiltEl.addEventListener("pointerleave", handleLeave);
  cardEl.addEventListener("click", handleOpen);

  function reset() {
    if (openTimer) clearTimeout(openTimer);
    opening = false;
    tiltEl.style.transform = "";
    cardEl.classList.remove("is-seal-broken", "is-flap-open");
    if (promptEl) promptEl.classList.remove("is-hidden");
  }

  return { reset };
}
