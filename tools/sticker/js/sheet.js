// One sheet for both the standalone study and the site's focused viewer.
// The host owns navigation, the outer flight, and renderer lifetime.
Sticker.mountSheet = function mountSheet(options) {
  "use strict";
  const {
    button, flight, surface, edge, viewer, sample, draw, defaults, reduced,
    opening, press, ignorePointer, onFace, onStart, onStop
  } = options;
  const turn = Sticker.createTurn();
  const controller = new AbortController();
  const { signal } = controller;
  const clamp = v => Math.max(-1, Math.min(1, v));
  const neutral = () => ({ x: 0, y: 0 });
  const lightX = defaults.x / 100, lightY = defaults.y / 100;
  let angle = 12, gain = 1, smoothing = 50, duration = turn.referenceDuration, mode = "both";
  let follow = !reduced.matches, back, landing, leaving = false;
  // The site's static button may already hold a pointer while its map loads.
  let drag = press && button.hasPointerCapture(press.id) ? { ...press, origin: neutral() } : null;
  let suppressClick = press?.dragged;
  let frame = 0, lastTime = 0, position = neutral(), target = neutral(), bounds;

  // Exclude the transparent margin when viewing the paper edge-on.
  const { printed, width, height } = sample;
  const opaque = (value, i) => i % 4 === 3 && value >= 128;
  const top = Math.floor(printed.findIndex(opaque) / (4 * width));
  const bottom = Math.floor(printed.findLastIndex(opaque) / (4 * width)) + 1;
  edge.style.insetBlock = `${100 * top / height}% ${100 * (height - bottom) / height}%`;

  function schedule() {
    if (frame || leaving || document.hidden) return;
    if (!lastTime) {
      lastTime = performance.now();
      onStart?.();
    }
    frame = requestAnimationFrame(tick);
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = lastTime = 0;
  }
  function flip(instant = false) {
    if (leaving) return;
    turn.reverse(instant || reduced.matches);
    schedule();
  }
  function pose(dt, period = duration) {
    turn.advance(dt, period);
    const yaw = position.x * angle, pitch = -position.y * angle * 0.8;
    const visualYaw = turn.angle + (mode === "light" ? 0 : yaw);
    const visualPitch = mode === "light" ? 0 : pitch;
    const facing = Math.cos(visualYaw * Math.PI / 180);
    if (back !== (facing < 0)) {
      back = facing < 0;
      button.dataset.side = back ? "special" : "paper";
      button.setAttribute("aria-pressed", String(back));
      if (!leaving) onFace?.(back);
    }
    surface.style.transform = visualYaw || visualPitch
      ? `perspective(1000px) rotateX(${visualPitch}deg) rotateY(${visualYaw}deg)` : "";
    edge.style.opacity = Math.max(0, 1 - 14 * Math.abs(facing));
    const light = follow && mode !== "tilt" && gain
      ? Sticker.sheetLight(turn.angle, yaw, pitch, gain, lightX, lightY)
      : { x: back ? -lightX : lightX, y: lightY, shadowX: 0, shadowY: 0, grazing: 0 };
    flight.style.setProperty("--shadow-x", `${1 - 3 * clamp(light.shadowX)}px`);
    flight.style.setProperty("--shadow-y", `${2 - 3 * clamp(light.shadowY)}px`);
    draw(back, light.x, light.y, light.grazing);
  }
  function tick(now) {
    frame = 0;
    const dt = Math.max(0, Math.min(50, now - lastTime));
    lastTime = Math.max(lastTime, now);
    const fraction = smoothing ? 1 - Math.exp(-dt / (smoothing * 1.5)) : 1;
    for (const key of ["x", "y"]) {
      const delta = target[key] - position[key];
      position[key] = Math.abs(delta) < 0.0015 ? target[key] : position[key] + delta * fraction;
    }
    pose(dt);
    if (turn.moving || position.x !== target.x || position.y !== target.y) schedule();
    else {
      lastTime = 0;
      onStop?.();
    }
  }
  function refresh(settings) {
    if (leaving) return;
    if (settings) ({ angle, gain, smoothing, duration, mode } = settings);
    follow = !reduced.matches && (settings?.follow ?? true);
    if (reduced.matches) turn.settle();
    if (!follow) {
      position = neutral();
      target = neutral();
    }
    schedule();
  }
  // Sample the existing flight clock. A second, mirrored drawing would
  // double the silhouette; instead, turn this sheet back once it is small.
  function leave(animation) {
    leaving = true;
    stop();
    drag = null;
    if (!animation || reduced.matches || document.hidden) return;
    landing = animation;
    const start = position, period = Math.min(duration, turn.referenceDuration);
    const delay = turn.moving ? 0 : Math.max(0, animation.effect.getTiming().duration - period);
    turn.returnToFront();
    let elapsed = 0;
    function land() {
      const time = animation.currentTime ?? 0;
      const tilt = Math.max(0, 1 - time / 160) ** 3;
      position = { x: start.x * tilt, y: start.y * tilt };
      const nextTime = Math.max(0, time - delay);
      pose(nextTime - elapsed, period);
      elapsed = nextTime;
      if (turn.moving || position.x || position.y) frame = requestAnimationFrame(land);
    }
    frame = requestAnimationFrame(land);
  }
  function center() {
    target = neutral();
    schedule();
  }
  function measure() {
    // The flight itself can be scaled during opening. Re-read only after
    // layout changes or entry, never for every pointer sample.
    bounds = button.getBoundingClientRect();
  }
  const observer = new ResizeObserver(measure);
  observer.observe(viewer.querySelector("figure"));
  viewer.addEventListener("scroll", measure, { signal, passive: true });
  measure();
  opening?.finished.then(measure, () => {});

  button.addEventListener("click", event => {
    if (!suppressClick || !event.detail) flip(!event.detail);
    suppressClick = false;
  }, { signal });
  button.addEventListener("keydown", event => {
    if (!follow || leaving || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "Home") {
      event.preventDefault();
      center();
    } else if (event.shiftKey && event.key.startsWith("Arrow")) {
      event.preventDefault();
      const dx = Number(event.key === "ArrowRight") - Number(event.key === "ArrowLeft");
      const dy = Number(event.key === "ArrowDown") - Number(event.key === "ArrowUp");
      target = { x: clamp(target.x + dx / 4), y: clamp(target.y + dy / 4) };
      schedule();
    }
  }, { signal });
  button.addEventListener("pointerdown", event => {
    if (leaving || !event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, origin: { ...position } };
    suppressClick = false;
    button.setPointerCapture(event.pointerId);
  }, { signal });
  viewer.addEventListener("pointermove", event => {
    if (leaving || !event.isPrimary || ignorePointer?.(event)) return;
    const dx = event.clientX - (drag ? drag.x : bounds.x + bounds.width / 2);
    const dy = event.clientY - (drag ? drag.y : bounds.y + bounds.height / 2);
    if (drag) {
      if (event.pointerId !== drag.id) return;
      if (Math.hypot(dx, dy) > 6) suppressClick = true;
      if (!suppressClick) return;
    } else if (event.pointerType !== "mouse" || opening?.playState === "running") return;
    if (!follow) return;
    const range = drag ? bounds.width * 0.4 : bounds.width * 0.85;
    if (!range) return;
    target = { x: clamp((drag?.origin.x ?? 0) + dx / range), y: clamp((drag?.origin.y ?? 0) + dy / range) };
    schedule();
  }, { signal, passive: true });
  const release = event => {
    if (drag?.id !== event.pointerId) return;
    drag = null;
    if (event.type !== "pointerup") suppressClick = true;
    if (event.pointerType !== "mouse" || suppressClick) center();
  };
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) button.addEventListener(event, release, { signal });
  viewer.addEventListener("pointerleave", () => { if (!drag) center(); }, { signal });
  window.addEventListener("blur", center, { signal });
  window.addEventListener("resize", () => {
    measure();
    center();
  }, { signal });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      landing?.cancel();
      stop();
    } else center();
  }, { signal });

  function destroy() {
    leaving = true;
    stop();
    controller.abort();
    observer.disconnect();
    surface.style.transform = "";
    edge.style.opacity = 0;
    flight.style.removeProperty("--shadow-x");
    flight.style.removeProperty("--shadow-y");
  }
  return { refresh, flip, leave, destroy, redraw: () => pose(0) };
};
