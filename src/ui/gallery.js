// ============================================================================
//  Act II: Swipeable Polaroid Memory Deck with "ASCII-to-Color" Develop Reveal
// ============================================================================

const ASCII_MATRIX = [
  "* + · . ✦ * · + . ✦ * · + . * +",
  "· # @ * + . : = # * + · . @ * ·",
  "+ · * = : # % * · + # * . = + ·",
  "✦ . + * % @ · + = * # . + * ✦ .",
  ". # * + · = * # . + @ * · % . +",
  "* + · # % . * + ✦ . # * + · = *",
  "· * = + . @ # * · + % . * # + ·",
  "+ · ✦ # * . + = * # · + * @ . +",
  ". % * · + # * = · . + * # . ✦ *",
].join("\n");

export function createGallery({
  photos = [],
  deckEl,
  dotsEl,
  counterEl,
  hintEl,
  nextBtnEl,
  onSwipe,
}) {
  let index = 0;
  let cards = [];
  let dots = [];
  let preloaded = false;
  let dragStartX = 0;
  let dragDeltaX = 0;
  let dragging = false;

  const restingTilt = [-2.4, 2.0, -1.5, 2.6, -1.2];

  function preload() {
    if (preloaded) return;
    preloaded = true;
    for (const photo of photos) {
      const img = new Image();
      img.decoding = "async";
      img.src = photo.src;
    }
  }

  function build() {
    deckEl.innerHTML = "";
    dotsEl.innerHTML = "";
    cards = [];
    dots = [];

    photos.forEach((photo, i) => {
      const card = document.createElement("article");
      card.className = "polaroid";
      card.dataset.index = String(i);
      card.setAttribute("role", "group");
      card.setAttribute("aria-label", `Memory ${i + 1} of ${photos.length}: ${photo.title}`);

      const tilt = restingTilt[i % restingTilt.length];
      card.style.setProperty("--tilt", `${tilt}deg`);

      card.innerHTML = `
        <div class="polaroid-frame">
          <div class="polaroid-photo-wrap">
            <img
              class="polaroid-img"
              src="${photo.src}"
              alt="${photo.title || `Memory ${i + 1}`}"
              draggable="false"
              style="object-position: ${photo.focalPoint || "50% 50%"}"
            />
            <div class="polaroid-ascii-veil" aria-hidden="true">${ASCII_MATRIX}</div>
          </div>
          <div class="polaroid-meta">
            <div class="polaroid-head">
              <span class="polaroid-title">${photo.title || ""}</span>
              <span class="polaroid-date">${photo.date || ""}</span>
            </div>
            <p class="polaroid-caption">${photo.caption || ""}</p>
          </div>
        </div>
      `;

      // Wire drag/swipe physics on each card
      card.addEventListener("pointerdown", (e) => {
        if (i !== index) return;
        dragging = true;
        dragStartX = e.clientX;
        dragDeltaX = 0;
        card.classList.add("is-dragging");
        card.setPointerCapture?.(e.pointerId);
      });

      card.addEventListener("pointermove", (e) => {
        if (!dragging || i !== index) return;
        dragDeltaX = e.clientX - dragStartX;
        const rot = dragDeltaX * 0.045;
        card.style.transform = `translate3d(${dragDeltaX}px, ${Math.abs(dragDeltaX) * 0.06}px, 0) rotate(${rot}deg)`;
      });

      const endDrag = (e) => {
        if (!dragging || i !== index) return;
        dragging = false;
        card.classList.remove("is-dragging");
        card.style.transform = "";

        if (dragDeltaX < -65 && index < photos.length - 1) {
          goTo(index + 1, "left");
        } else if (dragDeltaX > 65 && index > 0) {
          goTo(index - 1, "right");
        } else if (Math.abs(dragDeltaX) < 8) {
          // Gentle tap left/right edge navigation
          const rect = deckEl.getBoundingClientRect();
          const relX = e.clientX - rect.left;
          if (relX > rect.width * 0.58 && index < photos.length - 1) {
            goTo(index + 1, "left");
          } else if (relX < rect.width * 0.42 && index > 0) {
            goTo(index - 1, "right");
          }
        }
        dragDeltaX = 0;
      };

      card.addEventListener("pointerup", endDrag);
      card.addEventListener("pointercancel", endDrag);

      deckEl.appendChild(card);
      cards.push(card);

      const dot = document.createElement("button");
      dot.className = "gallery-dot";
      dot.type = "button";
      dot.setAttribute("role", "tab");
      dot.setAttribute("aria-label", `Go to memory ${i + 1}`);
      dot.addEventListener("click", () => goTo(i));
      dotsEl.appendChild(dot);
      dots.push(dot);
    });

    layout();
  }

  function triggerDevelop(card) {
    card.classList.remove("is-developed");
    // Force reflow so ASCII-to-color reveal replays crisply when arriving on top
    void card.offsetWidth;
    requestAnimationFrame(() => {
      card.classList.add("is-developed");
    });
  }

  function layout({ playDevelop = false } = {}) {
    cards.forEach((card, i) => {
      const rel = i - index;
      card.classList.remove("is-active", "is-prev", "is-next", "is-far", "is-hidden");

      if (rel === 0) {
        card.classList.add("is-active");
        card.style.zIndex = "10";
        if (playDevelop) triggerDevelop(card);
      } else if (rel < 0) {
        card.classList.add("is-prev");
        card.style.zIndex = String(10 + rel);
      } else if (rel === 1) {
        card.classList.add("is-next");
        card.style.zIndex = "8";
      } else if (rel === 2) {
        card.classList.add("is-far");
        card.style.zIndex = "6";
      } else {
        card.classList.add("is-hidden");
        card.style.zIndex = "1";
      }
    });

    dots.forEach((dot, i) => {
      dot.classList.toggle("is-active", i === index);
      dot.setAttribute("aria-selected", String(i === index));
    });

    counterEl.textContent = `${String(index + 1).padStart(2, "0")} / ${String(
      photos.length
    ).padStart(2, "0")}`;

    const isLast = index === photos.length - 1;
    nextBtnEl.classList.toggle("is-highlighted", isLast);
    if (hintEl) {
      hintEl.textContent = isLast
        ? "ready for your letter?"
        : "swipe or tap edges to turn";
    }
  }

  function goTo(target) {
    const next = Math.max(0, Math.min(photos.length - 1, target));
    if (next === index) return;
    index = next;
    if (onSwipe) onSwipe(index);
    layout({ playDevelop: true });
  }

  function enter() {
    preload();
    if (!cards.length) build();
    layout({ playDevelop: true });
  }

  function reset() {
    index = 0;
    if (cards.length) layout({ playDevelop: false });
  }

  return { preload, enter, reset, goTo };
}
