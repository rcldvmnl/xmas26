// Lightweight Canvas ASCII particle bursts (for prelude star, wax seal shatter & secret heart shower)
export function burstAsciiParticles(
  canvas,
  {
    x,
    y,
    count = 36,
    glyphs = ["*", "+", "✦", "·", "♥"],
    colors = ["#ffc45a", "#ffe6a6", "#f2994a", "#ffffff"],
    speedMin = 90,
    speedMax = 290,
    gravity = 240,
    duration = 1100,
    fontSize = 16,
  } = {}
) {
  if (!canvas) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth || window.innerWidth;
  const h = canvas.clientHeight || window.innerHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);

  const originX = x ?? w * 0.5;
  const originY = y ?? h * 0.5;

  const particles = [];
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.55;
    const speed = speedMin + Math.random() * (speedMax - speedMin);
    particles.push({
      x: originX,
      y: originY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      glyph: glyphs[i % glyphs.length],
      color: colors[i % colors.length],
      size: fontSize * (0.75 + Math.random() * 0.7),
      spin: (Math.random() - 0.5) * 6,
      rot: Math.random() * Math.PI,
      life: 0.7 + Math.random() * 0.4,
    });
  }

  const start = performance.now();
  let last = start;

  function step(now) {
    const elapsed = now - start;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, w, h);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    for (const p of particles) {
      const progress = elapsed / (duration * p.life);
      if (progress >= 1) continue;
      p.vy += gravity * dt;
      p.vx *= Math.pow(0.45, dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;

      const alpha = Math.pow(1 - progress, 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.font = `600 ${p.size}px "JetBrains Mono", Menlo, monospace`;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 10;
      ctx.fillText(p.glyph, 0, 0);
      ctx.restore();
    }

    if (elapsed < duration * 1.15) {
      requestAnimationFrame(step);
    } else {
      ctx.clearRect(0, 0, w, h);
    }
  }

  requestAnimationFrame(step);
}
