(() => {
  const buttons = document.querySelectorAll("[data-stars-toggle]");
  if (!buttons.length) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const MODE_KEY = "portfolio_star_mode";
  const remember = (active) => {
    try { sessionStorage.setItem(MODE_KEY, active ? "on" : "off"); } catch { /* storage may be unavailable */ }
  };
  let canvas, ctx, frame = 0, stars = [], width = 0, height = 0;
  let progressBar;
  const updateProgress = () => {
    if (!progressBar) return;
    const distance = document.documentElement.scrollHeight - innerHeight;
    const progress = distance > 0 ? Math.max(0, Math.min(1, scrollY / distance)) : 1;
    progressBar.style.transform = `scaleX(${progress})`;
  };
  progressBar = document.createElement("div");
  progressBar.className = "page-progress";
  progressBar.setAttribute("aria-hidden", "true");
  document.body.append(progressBar);
  updateProgress();
  let pointer = { x: 0, y: 0, active: false };
  let travel = 0;
  let idleTravel = 0;
  let lastFrameTime = null;
  const starColors = [
    "232,238,255", "232,238,255", "255,247,229", "255,247,229",
    "170,205,255", "255,210,153", "237,186,214", "200,185,255",
  ];
  const resize = () => {
    if (!canvas) return;
    width = innerWidth; height = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = width * dpr; canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    updateProgress();
    stars = Array.from({ length: Math.min(380, Math.max(100, Math.round(width * height / 3200))) }, () => ({
      x: Math.random() * width, y: Math.random() * height,
      radius: 0.6 + Math.random() * 1.4, phase: Math.random() * Math.PI * 2,
      depth: 0.3 + Math.random() * 0.7,
      color: starColors[Math.floor(Math.random() * starColors.length)],
    }));
  };
  const draw = (time = 0) => {
    frame = 0;
    if (!canvas || document.hidden) return;
    const elapsed = lastFrameTime === null ? 0 : Math.max(0, Math.min(50, time - lastFrameTime));
    lastFrameTime = time;
    if (!reduced.matches) idleTravel += elapsed / 100000;
    ctx.clearRect(0, 0, width, height);
    const targetTravel = scrollY / Math.max(1, document.documentElement.scrollHeight - height) * 4;
    const velocity = (targetTravel - travel) * 0.12;
    travel += velocity;
    for (const star of stars) {
      const rgb = star.color;
      const motion = reduced.matches ? 0 : 1;
      // Scroll advances the camera through repeating depth layers, in either direction.
      const depth = motion ? 1 - ((star.depth + travel + idleTravel) % 1) : star.depth;
      const scale = 0.35 / (depth + 0.15);
      const fade = Math.min(1, depth * 8, (1 - depth) * 8);
      const x = width / 2 + (star.x - width / 2) * scale
        + Math.sin(time / 9000 + star.phase) * 7 * star.depth * motion
        + (pointer.active ? (pointer.x - width / 2) * star.depth * 0.018 * motion : 0);
      const y = height / 2 + (star.y - height / 2) * scale
        + Math.cos(time / 11000 + star.phase) * 5 * star.depth * motion;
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
  const restart = () => { cancelAnimationFrame(frame); frame = 0; lastFrameTime = null; draw(performance.now()); };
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
      idleTravel = 0; lastFrameTime = null;
      resize(); draw(performance.now());
    }
    buttons.forEach((btn) => {
      btn.setAttribute("aria-pressed", String(!!canvas));
      btn.setAttribute("aria-label", canvas ? "Turn off starfield" : "Turn on starfield");
    });
    remember(!!canvas);
  };
  let entering = false;
  buttons.forEach((button) => button.addEventListener("click", async () => {
    if (entering) return;
    if (canvas) { setActive(false); return; }
    document.dispatchEvent(new Event("space-audio-unlock"));
    entering = true;
    const popup = document.createElement("dialog");
    popup.className = "space-discovery";
    popup.setAttribute("aria-labelledby", "space-discovery-heading");
    const sticker = document.createElement("img");
    sticker.className = "space-discovery__sticker";
    sticker.src = "/images/space-smiley.svg";
    sticker.alt = "";
    sticker.width = 88;
    sticker.height = 88;
    const message = document.createElement("strong");
    message.textContent = "Oh hey, space explorer!";
    message.id = "space-discovery-heading";
    const caption = document.createElement("span");
    caption.textContent = "You found my little corner of the cosmos. Drag your ship and let’s go stargazing!";
    const loading = document.createElement("input");
    loading.className = "space-discovery__progress";
    loading.type = "range";
    loading.min = "0"; loading.max = "100"; loading.value = "0";
    loading.setAttribute("aria-label", "Slide right to enter outer space");
    const launch = document.createElement("div");
    launch.className = "space-launch";
    const ship = document.createElement("span");
    ship.className = "space-launch__ship";
    ship.setAttribute("aria-hidden", "true");
    const destination = document.createElement("span");
    destination.className = "space-launch__destination";
    destination.setAttribute("aria-hidden", "true");
    launch.append(destination, ship, loading);
    const panel = document.createElement("div");
    panel.className = "space-discovery__panel";
    const footer = document.createElement("span");
    footer.className = "space-discovery__footer";
    footer.textContent = "Drag the ship to launch. Keyboard: arrows or End.";
    const launchStatus = document.createElement("span");
    launchStatus.className = "space-launch__status";
    launchStatus.textContent = "Ready for liftoff";
    const cancel = document.createElement("button");
    cancel.className = "space-discovery__cancel";
    cancel.type = "button";
    cancel.textContent = "Return to portfolio";
    const decision = new Promise((resolve) => {
      loading.addEventListener("input", () => {
        const value = Number(loading.value);
        launch.style.setProperty("--launch-position", value / 100);
        const status = value === 100 ? "Liftoff!" : value > 65 ? "Destination in sight…" : value > 10 ? "Engines warming up…" : "Ready for liftoff";
        launchStatus.textContent = status;
        loading.setAttribute("aria-valuetext", `${value}% — ${status}`);
        if (value === 100) {
          document.dispatchEvent(new Event("space-audio-launch"));
          launch.classList.add("is-launched");
          resolve(true);
        }
      });
      cancel.addEventListener("click", () => resolve(false));
      popup.addEventListener("cancel", (event) => { event.preventDefault(); resolve(false); });
    });
    panel.append(sticker, message, caption, launch, launchStatus, footer, cancel);
    popup.append(panel);
    document.body.append(popup);
    popup.showModal();
    loading.focus();
    try {
      // Paint the cover before changing the page's typography and colors.
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      setActive(true);
      const fontsReady = Promise.allSettled([
        document.fonts.load('400 16px "Geist Mono"'),
        document.fonts.load('700 16px "Geist Mono"'),
      ]);
      if (await decision) await fontsReady;
      else setActive(false);
    } finally {
      popup.classList.add("is-leaving");
      setTimeout(() => {
        popup.close(); popup.remove();
        button.focus();
        entering = false;
      }, reduced.matches ? 0 : 300);
    }
  }));
  try { if (sessionStorage.getItem(MODE_KEY) === "on") setActive(true); } catch { /* use default off */ }
  window.addEventListener("pointermove", (event) => {
    pointer = { x: event.clientX, y: event.clientY, active: event.pointerType === "mouse" };
  }, { passive: true });
  document.addEventListener("pointerleave", () => { pointer.active = false; });
  window.addEventListener("resize", () => { resize(); updateProgress(); restart(); });
  window.addEventListener("load", updateProgress);
  window.addEventListener("scroll", updateProgress, { passive: true });
  document.addEventListener("visibilitychange", restart);
  window.addEventListener("pageshow", restart);
  reduced.addEventListener("change", restart);
  new MutationObserver(() => { if (canvas && reduced.matches) restart(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
})();
