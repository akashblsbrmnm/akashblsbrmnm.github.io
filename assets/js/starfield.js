(() => {
  const buttons = document.querySelectorAll("[data-stars-toggle]");
  if (!buttons.length) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const MODE_KEY = "portfolio_star_mode";
  const remember = (active) => {
    try { sessionStorage.setItem(MODE_KEY, active ? "on" : "off"); } catch { /* storage may be unavailable */ }
  };
  let canvas, ctx, frame = 0, stars = [], width = 0, height = 0;
  let pointer = { x: 0, y: 0, active: false };
  let travel = 0;
  const resize = () => {
    if (!canvas) return;
    width = innerWidth; height = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = width * dpr; canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stars = Array.from({ length: Math.min(380, Math.max(100, Math.round(width * height / 3200))) }, () => ({
      x: Math.random() * width, y: Math.random() * height,
      radius: 0.6 + Math.random() * 1.4, phase: Math.random() * Math.PI * 2,
      depth: 0.3 + Math.random() * 0.7,
    }));
  };
  const draw = (time = 0) => {
    frame = 0;
    if (!canvas || document.hidden) return;
    ctx.clearRect(0, 0, width, height);
    const dark = document.documentElement.dataset.theme === "dark";
    const rgb = dark ? "208,220,255" : "72,91,143";
    const targetTravel = scrollY / Math.max(1, document.documentElement.scrollHeight - height) * 4;
    const velocity = (targetTravel - travel) * 0.12;
    travel += velocity;
    for (const star of stars) {
      const motion = reduced.matches ? 0 : 1;
      // Scroll advances the camera through repeating depth layers, in either direction.
      const depth = motion ? 1 - ((star.depth + travel) % 1) : star.depth;
      const scale = 0.35 / (depth + 0.15);
      const fade = Math.min(1, depth * 8, (1 - depth) * 8);
      const x = width / 2 + (star.x - width / 2) * scale
        + (pointer.active ? (pointer.x - width / 2) * star.depth * 0.018 * motion : 0);
      const y = height / 2 + (star.y - height / 2) * scale;
      const nearby = pointer.active && Math.hypot(pointer.x - x, pointer.y - y) < 110;
      const alpha = 0.25 + (Math.sin(time / 1800 * motion + star.phase) + 1) * 0.18;
      const opacity = (nearby ? 0.9 : alpha) * (motion ? fade : 1);
      const trail = Math.min(65, Math.abs(velocity) * 2600) * Math.min(1.5, scale) * motion;
      if (trail > 0.5) {
        const dx = x - width / 2, dy = y - height / 2;
        const distance = Math.hypot(dx, dy) || 1;
        const direction = Math.sign(velocity);
        const tailX = x - dx / distance * trail * direction;
        const tailY = y - dy / distance * trail * direction;
        const streak = ctx.createLinearGradient(tailX, tailY, x, y);
        streak.addColorStop(0, `rgba(${rgb},0)`);
        streak.addColorStop(1, `rgba(${rgb},${opacity * 0.7})`);
        ctx.strokeStyle = streak;
        ctx.lineWidth = Math.max(0.6, star.radius * scale * 0.65);
        ctx.lineCap = "round";
        ctx.shadowColor = `rgba(${rgb},0.65)`;
        ctx.shadowBlur = 7;
        ctx.beginPath(); ctx.moveTo(tailX, tailY); ctx.lineTo(x, y); ctx.stroke();
      }
      ctx.beginPath();
      ctx.fillStyle = `rgba(${rgb},${opacity})`;
      ctx.shadowColor = `rgba(${rgb},0.8)`;
      ctx.shadowBlur = nearby ? 18 : 9;
      ctx.arc(x, y, star.radius * Math.min(2, scale) * (nearby ? 1.4 : 1), 0, Math.PI * 2); ctx.fill();
      if (nearby && motion) {
        ctx.shadowBlur = 0;
        ctx.strokeStyle = `rgba(${rgb},0.12)`;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(pointer.x, pointer.y); ctx.stroke();
      }
    }
    if (!reduced.matches) frame = requestAnimationFrame(draw);
  };
  const restart = () => { cancelAnimationFrame(frame); frame = 0; draw(performance.now()); };
  const setActive = (active) => {
    if (active === !!canvas) return;
    if (!active) {
      cancelAnimationFrame(frame); canvas.remove(); canvas = null;
      document.dispatchEvent(new CustomEvent("star-mode-change", { detail: { active: false } }));
    }
    else {
      canvas = document.createElement("canvas"); canvas.className = "starfield";
      canvas.setAttribute("aria-hidden", "true"); document.body.append(canvas);
      ctx = canvas.getContext("2d");
      if (!ctx) { canvas.remove(); canvas = null; return; }
      document.dispatchEvent(new CustomEvent("star-mode-change", { detail: { active: true } }));
      travel = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight) * 4;
      resize(); draw();
    }
    buttons.forEach((btn) => {
      btn.setAttribute("aria-pressed", String(!!canvas));
      btn.setAttribute("aria-label", canvas ? "Turn off starfield" : "Turn on starfield");
    });
    remember(!!canvas);
  };
  buttons.forEach((button) => button.addEventListener("click", () => setActive(!canvas)));
  try { if (sessionStorage.getItem(MODE_KEY) === "on") setActive(true); } catch { /* use default off */ }
  window.addEventListener("pointermove", (event) => {
    pointer = { x: event.clientX, y: event.clientY, active: event.pointerType === "mouse" };
  }, { passive: true });
  document.addEventListener("pointerleave", () => { pointer.active = false; });
  window.addEventListener("resize", () => { resize(); restart(); });
  document.addEventListener("visibilitychange", restart);
  window.addEventListener("pageshow", restart);
  reduced.addEventListener("change", restart);
  new MutationObserver(() => { if (canvas && reduced.matches) restart(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
})();
