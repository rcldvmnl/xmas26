import { burstAsciiParticles } from "./particles.js";

// ============================================================================
//  Act IV: Ivory Cotton Stationery Love Letter & Keepsake Heart Shower
// ============================================================================

export function createLetter({
  letterConfig,
  headingEl,
  salutationEl,
  bodyEl,
  closingEl,
  signatureEl,
  psEl,
  paperEl,
  scrollEl,
  secretHeartEl,
  burstCanvas,
  onHeartTap,
}) {
  if (headingEl) headingEl.textContent = letterConfig.heading;
  if (salutationEl) salutationEl.textContent = letterConfig.salutation;
  if (closingEl) closingEl.textContent = letterConfig.closing;
  if (signatureEl) signatureEl.textContent = letterConfig.signature;
  if (psEl) {
    psEl.textContent = letterConfig.postscript || "";
    psEl.style.display = letterConfig.postscript ? "block" : "none";
  }

  bodyEl.innerHTML = "";
  const paraEls = letterConfig.paragraphs.map((text, idx) => {
    const p = document.createElement("p");
    p.className = "letter-para";
    p.style.transitionDelay = `${220 + idx * 320}ms`;
    p.textContent = text;
    bodyEl.appendChild(p);
    return p;
  });

  function revealNow() {
    paraEls.forEach((p) => {
      p.style.transitionDelay = "0ms";
    });
    paperEl.classList.add("is-revealed");
  }

  paperEl.addEventListener("click", (e) => {
    if (e.target.closest("#secret-heart")) return;
    revealNow();
  });

  if (secretHeartEl) {
    secretHeartEl.addEventListener("click", () => {
      const rect = secretHeartEl.getBoundingClientRect();
      if (onHeartTap) onHeartTap();
      burstAsciiParticles(burstCanvas, {
        x: rect.left + rect.width * 0.5,
        y: rect.top + rect.height * 0.5,
        count: 34,
        glyphs: ["♥", "✦", "*", "+", "♡"],
        colors: ["#e03152", "#ffc45a", "#ff8fa3", "#ffe6a6", "#ffffff"],
        speedMin: 110,
        speedMax: 320,
        gravity: 190,
        duration: 1450,
        fontSize: 18,
      });
    });
  }

  function enter() {
    if (scrollEl) scrollEl.scrollTop = 0;
    paraEls.forEach((p, idx) => {
      p.style.transitionDelay = `${200 + idx * 320}ms`;
    });
    paperEl.classList.remove("is-revealed");
    void paperEl.offsetWidth;
    requestAnimationFrame(() => {
      paperEl.classList.add("is-revealed");
    });
  }

  function reset() {
    paperEl.classList.remove("is-revealed");
  }

  return { enter, reset, revealNow };
}
