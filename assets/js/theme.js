(() => {
  const KEY = "theme";

  const stored = () => {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null;
    }
  };

  const resolve = () => {
    const value = stored();
    if (value === "light" || value === "dark") return value;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  };

  const themeColor = () => {
    const value = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
    return value || "#f4f3ee";
  };

  const apply = (theme) => {
    if (document.documentElement.hasAttribute("data-star-mode")) theme = "dark";
    document.documentElement.setAttribute("data-theme", theme);
    const bg = themeColor();
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
      meta.content = bg;
      meta.removeAttribute("media");
    });
    document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
      const toDark = theme !== "dark";
      btn.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
      btn.setAttribute("aria-label", toDark ? "Switch to dark theme" : "Switch to light theme");
      const locked = document.documentElement.hasAttribute("data-star-mode");
      btn.disabled = locked;
      if (locked) btn.setAttribute("aria-label", "Dark theme locked while star mode is on");
    });
  };

  apply(resolve());
  let previousTheme;
  document.addEventListener("star-mode-change", (event) => {
    if (event.detail.active) {
      previousTheme = document.documentElement.getAttribute("data-theme") || resolve();
      try {
        const saved = sessionStorage.getItem("portfolio_star_previous_theme");
        if (saved === "dark" || saved === "light") previousTheme = saved;
        sessionStorage.setItem("portfolio_star_previous_theme", previousTheme);
      } catch { /* keep in-memory preference */ }
      document.documentElement.setAttribute("data-star-mode", "");
      apply("dark");
    } else {
      document.documentElement.removeAttribute("data-star-mode");
      apply(previousTheme || resolve());
      try { sessionStorage.removeItem("portfolio_star_previous_theme"); } catch { /* storage may be unavailable */ }
    }
  });

  let transitioning = false;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (transitioning || document.documentElement.hasAttribute("data-star-mode")) return;
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(KEY, next);
      } catch {
        /* ignore */
      }
      if (reducedMotion.matches || !document.startViewTransition) {
        apply(next);
        return;
      }

      transitioning = true;
      const rect = btn.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      const transition = document.startViewTransition(() => apply(next));
      try {
        await transition.ready;
        // The new theme spreads from the toggle like an expanding event horizon.
        await document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 400, easing: "linear", pseudoElement: "::view-transition-new(root)" }
        ).finished;
        await transition.finished;
      } catch {
        transition.skipTransition();
      } finally {
        transitioning = false;
      }
    });
  });

  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (event) => {
    const value = stored();
    if (value === "light" || value === "dark") return;
    apply(event.matches ? "dark" : "light");
  });
})();
