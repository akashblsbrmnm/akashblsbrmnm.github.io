(() => {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!AudioEngine) return;
  let context, master, active = document.documentElement.hasAttribute("data-star-mode");
  let muted = false;
  let playing = false;
  let lastHoverSound = -Infinity;
  try { muted = sessionStorage.getItem("space_audio_muted") === "true"; } catch { /* optional preference */ }
  const button = document.createElement("button");
  button.type = "button";
  button.className = "space-audio-toggle";
  const update = () => {
    const audible = playing && !muted && context?.state === "running";
    button.hidden = !active;
    button.textContent = audible ? "Sound: on" : "Sound: off";
    button.setAttribute("aria-label", audible ? "Mute space sounds" : "Enable space sounds");
    button.setAttribute("aria-pressed", String(!!audible));
  };
  document.body.append(button);
  const prepare = () => {
    if (!context || context.state === "closed") {
      context = new AudioEngine();
      master = context.createGain();
      master.gain.value = 0;
      master.connect(context.destination);
      // A gently detuned synth bed with slow frequency modulation.
      [120, 120.6, 240].forEach((frequency, index) => {
        const oscillator = context.createOscillator();
        const volume = context.createGain();
        oscillator.type = index === 2 ? "sine" : "triangle";
        oscillator.frequency.value = frequency;
        volume.gain.value = [0.045, 0.04, 0.018][index];
        const modulation = context.createOscillator();
        const modulationDepth = context.createGain();
        modulation.frequency.value = 0.15 + index * 0.04;
        modulationDepth.gain.value = 0.35;
        modulation.connect(modulationDepth).connect(oscillator.frequency);
        modulation.start();
        oscillator.connect(volume).connect(master);
        oscillator.start();
      });
      const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      const air = context.createBufferSource();
      air.buffer = buffer; air.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = "bandpass"; filter.frequency.value = 400; filter.Q.value = 0.8;
      const airVolume = context.createGain(); airVolume.gain.value = 0.012;
      air.connect(filter).connect(airVolume).connect(master); air.start();
      context.addEventListener("statechange", update);
    }
    return context.resume();
  };
  const volume = (on) => {
    if (!context || !master) return;
    master.gain.cancelScheduledValues(context.currentTime);
    master.gain.setTargetAtTime(on ? 0.7 : 0, context.currentTime, 0.15);
  };
  const stop = () => {
    playing = false;
    if (context) {
      const old = context;
      context = null; master = null;
      old.close().catch(() => {});
    }
    update();
  };
  document.addEventListener("space-audio-unlock", () => {
    if (!muted) { try { prepare().catch(() => update()); } catch { update(); } }
  });
  document.addEventListener("space-audio-launch", async () => {
    if (!active || muted || playing) return;
    try {
      await prepare();
      if (!active || muted || !context) return;
      playing = true; volume(true);
      const launch = context.createOscillator();
      const envelope = context.createGain();
      const now = context.currentTime;
      launch.type = "triangle";
      launch.frequency.setValueAtTime(440, now);
      launch.frequency.exponentialRampToValueAtTime(130, now + 0.8);
      envelope.gain.setValueAtTime(0, now);
      envelope.gain.linearRampToValueAtTime(0.1, now + 0.12);
      envelope.gain.exponentialRampToValueAtTime(0.001, now + 1);
      launch.connect(envelope).connect(master);
      launch.start(); launch.stop(now + 1.05);
      launch.onended = () => { launch.disconnect(); envelope.disconnect(); };
      update();
    } catch { update(); }
  });
  document.addEventListener("star-mode-change", (event) => {
    active = event.detail.active;
    if (!active) stop();
    update();
  });
  button.addEventListener("click", async () => {
    if (!active) return;
    if (playing && !muted && context?.state === "running") {
      muted = true; volume(false);
    } else {
      muted = false;
      try { await prepare(); if (active) { playing = true; volume(true); } } catch { /* browser may block audio */ }
    }
    try { sessionStorage.setItem("space_audio_muted", String(muted)); } catch { /* optional preference */ }
    update();
  });
  document.addEventListener("pointerover", (event) => {
    if (event.pointerType !== "mouse" || !active || muted || !playing || context?.state !== "running" || document.hidden) return;
    const target = event.target.closest?.("button, [role='button'], .profile__action, .about__btn");
    if (!target || target.disabled || target.getAttribute("aria-disabled") === "true" || target.contains(event.relatedTarget)) return;
    const timestamp = performance.now();
    if (timestamp - lastHoverSound < 140) return;
    lastHoverSound = timestamp;
    const tone = context.createOscillator();
    const envelope = context.createGain();
    const now = context.currentTime;
    tone.type = "sine";
    tone.frequency.setValueAtTime(950, now);
    tone.frequency.exponentialRampToValueAtTime(1350, now + 0.055);
    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(0.035, now + 0.008);
    envelope.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    tone.connect(envelope).connect(master);
    tone.start(); tone.stop(now + 0.09);
    tone.onended = () => { tone.disconnect(); envelope.disconnect(); };
  });
  document.addEventListener("visibilitychange", () => {
    if (!context) return;
    if (document.hidden) context.suspend().catch(() => {});
    else if (active && playing && !muted) context.resume().catch(() => update());
  });
  window.addEventListener("pagehide", stop);
  update();
})();
