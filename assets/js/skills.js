(() => {
  const section = document.getElementById("skills");
  if (!section) return;
  const enabled = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  const stage = section.querySelector(".skills-stage");
  const spatial = matchMedia("(min-width: 600px)");
  let planeFrame = 0;
  let rotateX = 0;
  let rotateY = 0;
  const resetPlane = () => {
    cancelAnimationFrame(planeFrame);
    planeFrame = 0;
    stage.style.removeProperty("--space-x");
    stage.style.removeProperty("--space-y");
  };
  stage.addEventListener("pointermove", (event) => {
    if (!enabled.matches || !spatial.matches) return;
    const rect = stage.getBoundingClientRect();
    rotateX = Math.max(-1, Math.min(1, (event.clientY - rect.top) / rect.height * 2 - 1)) * -4;
    rotateY = Math.max(-1, Math.min(1, (event.clientX - rect.left) / rect.width * 2 - 1)) * 5;
    if (planeFrame) return;
    planeFrame = requestAnimationFrame(() => {
      stage.style.setProperty("--space-x", `${rotateX}deg`);
      stage.style.setProperty("--space-y", `${rotateY}deg`);
      planeFrame = 0;
    });
  });
  stage.addEventListener("pointerleave", resetPlane);
  stage.addEventListener("pointercancel", resetPlane);
  enabled.addEventListener("change", resetPlane);
  spatial.addEventListener("change", resetPlane);
  const pills = section.querySelectorAll(".skill-list__item");
  pills.forEach((pill) => {
    let frame = 0;
    let x = 0;
    let y = 0;
    const reset = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      pill.style.removeProperty("--pill-x");
      pill.style.removeProperty("--pill-y");
      pill.style.removeProperty("--pill-tilt");
    };
    pill.addEventListener("pointermove", (event) => {
      if (!enabled.matches) return;
      const rect = pill.getBoundingClientRect();
      x = Math.max(-1, Math.min(1, (event.clientX - rect.left) / rect.width * 2 - 1));
      y = Math.max(-1, Math.min(1, (event.clientY - rect.top) / rect.height * 2 - 1));
      if (frame) return;
      frame = requestAnimationFrame(() => {
        pill.style.setProperty("--pill-x", `${x * 3}px`);
        pill.style.setProperty("--pill-y", `${y * 2}px`);
        pill.style.setProperty("--pill-tilt", `${x * 3}deg`);
        frame = 0;
      });
    });
    pill.addEventListener("pointerleave", reset);
    pill.addEventListener("pointercancel", reset);
    enabled.addEventListener("change", reset);
  });
})();
