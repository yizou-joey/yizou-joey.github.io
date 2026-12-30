(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const viewer = $("viewer"), sticker = $("sticker"), surface = $("surface"), flight = $("flight");
  const edge = $("paper-edge"), turn = Sticker.createTurn();
  const tuning = $("tuning"), adjust = $("adjust");
  const materials = Sticker.createMaterials(Sticker.core);
  const lightX = materials.defaults.x / 100, lightY = materials.defaults.y / 100;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const items = Sticker.samples;
  const renderer = Sticker.createRenderer(surface, materials, () => {
    if (!active) return;
    bind();
    // A context can also be lost during the flight back to the thumbnail.
    if (closing) pose(0);
  });
  const flightOptions = { duration: 340, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };
  const clamp = v => Math.max(-1, Math.min(1, v));
  const neutral = () => ({ x: 0, y: 0 });
  let active, bounds, drag, suppressClick, opening, closing, landing, frame = 0, lastTime = 0;
  let position = neutral(), target = neutral(), back = false;
  let backend, mode, angle, gain, smoothing, duration, follow;
  let drawMs = 0, drawCount = 0;

  function readSettings() {
    mode = tuning.elements.mode.value;
    angle = +$("angle").value;
    gain = +$("intensity").value / 100;
    smoothing = +$("damping").value;
    duration = +$("duration").value;
    follow = $("engine").value !== "static" && !reduce.matches;
    tuning.querySelector("fieldset").disabled = !follow;
    $("angle").disabled = $("damping").disabled = !follow;
    $("intensity").disabled = !follow || mode === "tilt";
    $("duration").disabled = reduce.matches;
    $("reduced").hidden = !reduce.matches;
    for (const input of tuning.querySelectorAll("[type=range]")) {
      const unit = { angle: "°", damping: "%", intensity: "%", duration: " ms" }[input.id];
      input.nextElementSibling.value = `${input.value}${unit}`;
    }
  }
  function schedule() {
    if (frame || !active || closing || document.hidden) return;
    if (!lastTime) {
      lastTime = performance.now();
      $("metrics").textContent = `${backend} · 更新中`;
    }
    frame = requestAnimationFrame(tick);
  }
  function face(value) {
    back = value;
    sticker.dataset.side = back ? "special" : "paper";
    sticker.setAttribute("aria-pressed", String(back));
    if (!closing) $("announcement").textContent = `${active.name} · ${back ? active.special : "纸质压凸"}`;
  }
  function flip(instant) {
    if (!active || closing) return;
    turn.reverse(instant || reduce.matches);
    schedule();
  }
  // The canvas stays on the same plane throughout the turn. Only its ink and
  // finish change at the edge, so the silhouette naturally mirrors on the back.
  function pose(dt, period = duration) {
    turn.advance(dt, period);
    const yaw = position.x * angle, pitch = -position.y * angle * 0.8;
    const visualYaw = turn.angle + (mode === "light" ? 0 : yaw);
    const visualPitch = mode === "light" ? 0 : pitch;
    const facing = Math.cos(visualYaw * Math.PI / 180);
    if (back !== (facing < 0)) face(facing < 0);
    surface.style.transform = visualYaw || visualPitch
      ? `perspective(1000px) rotateX(${visualPitch}deg) rotateY(${visualYaw}deg)` : "";
    edge.style.opacity = Math.max(0, 1 - 14 * Math.abs(facing));

    const light = follow && mode !== "tilt" && gain
      ? Sticker.sheetLight(turn.angle, yaw, pitch, gain, lightX, lightY)
      : { x: back ? -lightX : lightX, y: lightY, shadowX: 0, shadowY: 0, grazing: 0 };
    flight.style.setProperty("--shadow-x", `${1 - 3 * clamp(light.shadowX)}px`);
    flight.style.setProperty("--shadow-y", `${2 - 3 * clamp(light.shadowY)}px`);
    const cost = renderer.draw(back, light.x, light.y, light.grazing);
    if (cost !== undefined) {
      drawMs += cost;
      drawCount++;
    }
  }
  function stopped() {
    lastTime = 0;
    const avg = drawMs / drawCount;
    const cost = avg < 0.1 ? "<0.1" : avg.toFixed(2);
    $("metrics").textContent = drawCount
      ? `${backend} · 平均${backend === "WebGL 2" ? "提交" : "绘制"} ${cost} ms · 已停帧`
      : "打开大图后测量";
  }
  function tick(now) {
    frame = 0;
    if (!active || closing) return;
    const dt = Math.max(0, Math.min(50, now - lastTime));
    lastTime = Math.max(lastTime, now);
    const fraction = smoothing ? 1 - Math.exp(-dt / (smoothing * 1.5)) : 1;
    for (const key of ["x", "y"]) {
      if (!follow) position[key] = target[key] = 0;
      const delta = target[key] - position[key];
      position[key] = Math.abs(delta) < 0.0015 ? target[key] : position[key] + delta * fraction;
    }
    pose(dt);
    if (turn.moving || position.x !== target.x || position.y !== target.y) schedule();
    else stopped();
  }
  function bind() {
    if (reduce.matches) turn.settle();
    drawMs = drawCount = 0;
    backend = renderer.bind(active.sample, follow ? $("engine").value : "static");
    schedule();
  }
  function changeSettings(rebind) {
    readSettings();
    if (!active || closing) {
      if (rebind) $("metrics").textContent = "打开大图后测量";
      return;
    }
    if (rebind) bind();
    else schedule();
  }
  tuning.addEventListener("input", event => changeSettings(event.target === $("engine")));
  // Native reset restores the controls after dispatching the event.
  tuning.addEventListener("reset", () => requestAnimationFrame(() => changeSettings(true)));
  tuning.addEventListener("submit", e => e.preventDefault());
  reduce.addEventListener("change", () => {
    opening?.cancel();
    landing?.cancel();
    changeSettings(true);
  });
  readSettings();

  function measure() {
    bounds = sticker.getBoundingClientRect();
  }
  function originPose() {
    const rect = active.thumb.getBoundingClientRect();
    const x = rect.x + rect.width / 2 - bounds.x - bounds.width / 2;
    const y = rect.y + rect.height / 2 - bounds.y - bounds.height / 2;
    return `translate(${x}px, ${y}px) rotate(${getComputedStyle(active.thumb).rotate}) scale(${active.thumb.offsetWidth / bounds.width})`;
  }
  function refreshNavigation() {
    const single = items.filter(item => item.sample).length < 2;
    $("previous").disabled = $("next").disabled = single;
  }
  function show(item, fromPointer) {
    opening?.cancel();
    opening = null;
    if (active) active.button.removeAttribute("aria-expanded");
    active = item;
    item.button.setAttribute("aria-expanded", "true");
    drag = null;
    suppressClick = false;
    turn.settle(false);
    face(false);
    position = neutral();
    target = neutral();
    $("caption").textContent = item.caption;
    $("note").textContent = item.message || "";
    sticker.setAttribute("aria-label", `${item.name} · 翻面，正面纸质压凸，背面${item.special}`);
    sticker.style.aspectRatio = `${item.sample.width} / ${item.sample.height}`;
    edge.style.insetBlock = item.edgeInsets;
    const entering = !viewer.open;
    if (entering) {
      viewer.classList.toggle("from-pointer", fromPointer);
      viewer.classList.toggle("preserve-gutter", document.documentElement.clientWidth < innerWidth);
      $("bench").style.minHeight = `${$("bench").offsetHeight}px`;
      adjust.append(tuning);
      viewer.showModal();
    }
    bind();
    refreshNavigation();
    measure();
    if (entering && fromPointer && !reduce.matches) {
      const entry = flight.animate([{ transform: originPose() }, { transform: "none" }], flightOptions);
      opening = entry;
      const end = () => { if (opening === entry) opening = null; };
      entry.finished.then(end, end);
    }
  }
  function next(step) {
    if (!active || closing) return;
    const available = items.filter(item => item.sample);
    if (available.length < 2) return;
    const index = (available.indexOf(active) + step + available.length) % available.length;
    show(available[index], false);
  }
  function returnToThumbnail() {
    // A crossfade between mirrored silhouettes would show two drawings.
    // Let a resting back shrink first; brake an ongoing turn immediately.
    const start = position, period = Math.min(duration, turn.referenceDuration);
    const delay = turn.moving ? 0 : flightOptions.duration - period;
    turn.returnToFront();
    let elapsed = 0;
    function land() {
      const time = landing.currentTime ?? 0;
      const tilt = Math.max(0, 1 - time / 160) ** 3;
      position = { x: start.x * tilt, y: start.y * tilt };
      const nextTime = Math.max(0, time - delay);
      pose(nextTime - elapsed, period);
      elapsed = nextTime;
      if (turn.moving || position.x || position.y) frame = requestAnimationFrame(land);
    }
    frame = requestAnimationFrame(land);
  }
  async function close(animate) {
    if (!active || closing) return;
    closing = true;
    cancelAnimationFrame(frame);
    frame = 0;
    const startPose = getComputedStyle(flight).transform;
    opening?.cancel();
    opening = drag = null;
    if (animate && !reduce.matches) {
      viewer.classList.add("is-closing");
      measure();
      const destination = active.thumb.getBoundingClientRect();
      const visible = destination.bottom > 0 && destination.top < innerHeight;
      landing = flight.animate([{ transform: startPose }, visible ? { transform: originPose() } : { opacity: 0 }], flightOptions);
      if (visible) returnToThumbnail();
      await landing.finished.catch(() => {});
      cancelAnimationFrame(frame);
      frame = 0;
      landing = null;
    }
    stopped();
    active.button.removeAttribute("aria-expanded");
    viewer.close();
    adjust.open = false;
    viewer.classList.remove("is-closing");
    renderer.clear();
    surface.style.transform = "";
    edge.style.opacity = 0;
    flight.style.removeProperty("--shadow-x");
    flight.style.removeProperty("--shadow-y");
    $("bench").append(tuning);
    $("bench").style.minHeight = "";
    active = null;
    closing = false;
  }

  $("dismiss").addEventListener("click", e => close(e.detail > 0));
  $("previous").addEventListener("click", () => next(-1));
  $("next").addEventListener("click", () => next(1));
  $("theme").addEventListener("click", event => {
    const dark = document.body.dataset.theme !== "dark";
    document.body.dataset.theme = dark ? "dark" : "light";
    event.currentTarget.textContent = dark ? "浅色背景" : "深色背景";
  });
  viewer.addEventListener("cancel", event => {
    event.preventDefault();
    if (adjust.open) {
      adjust.open = false;
      sticker.focus({ preventScroll: true });
    } else close(false);
  });
  viewer.addEventListener("click", event => {
    if (event.target !== viewer) return;
    if (adjust.open) adjust.open = false;
    else close(true);
  });
  viewer.addEventListener("keydown", event => {
    viewer.classList.remove("from-pointer");
    if (adjust.contains(event.target) || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.shiftKey && event.key.startsWith("Arrow")) {
      if (!follow || event.target !== sticker) return;
      event.preventDefault();
      const dx = Number(event.key === "ArrowRight") - Number(event.key === "ArrowLeft");
      const dy = Number(event.key === "ArrowDown") - Number(event.key === "ArrowUp");
      target = { x: clamp(target.x + dx / 4), y: clamp(target.y + dy / 4) };
      schedule();
    } else if (event.key === "Home" && event.target === sticker) {
      event.preventDefault();
      center();
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      next(event.key === "ArrowLeft" ? -1 : 1);
    }
  });
  sticker.addEventListener("click", event => {
    if (!suppressClick || !event.detail) flip(!event.detail);
    suppressClick = false;
  });
  sticker.addEventListener("pointerdown", event => {
    if (closing || !event.isPrimary || event.button !== 0) return;
    viewer.classList.add("from-pointer");
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, origin: { ...position } };
    suppressClick = false;
    sticker.setPointerCapture(event.pointerId);
  });
  viewer.addEventListener("pointermove", event => {
    if (!active || closing || !event.isPrimary || adjust.contains(event.target)) return;
    const dx = event.clientX - (drag ? drag.x : bounds.x + bounds.width / 2);
    const dy = event.clientY - (drag ? drag.y : bounds.y + bounds.height / 2);
    if (drag) {
      if (event.pointerId !== drag.id) return;
      if (Math.hypot(dx, dy) > 6) suppressClick = true;
      if (!suppressClick) return;
    } else if (event.pointerType !== "mouse" || opening) return;
    if (!follow) return;
    const range = drag ? bounds.width * 0.4 : bounds.width * 0.85;
    target = { x: clamp((drag?.origin.x ?? 0) + dx / range), y: clamp((drag?.origin.y ?? 0) + dy / range) };
    schedule();
  });
  function center() {
    target = neutral();
    schedule();
  }
  const release = event => {
    if (drag?.id !== event.pointerId) return;
    drag = null;
    if (event.type === "pointercancel") suppressClick = true;
    if (event.pointerType !== "mouse" || suppressClick) center();
  };
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) sticker.addEventListener(event, release);
  viewer.addEventListener("pointerleave", () => { if (!drag) center(); });
  window.addEventListener("blur", center);
  new ResizeObserver(() => { if (active) measure(); }).observe(viewer.querySelector("figure"));
  window.addEventListener("resize", () => {
    if (!active) return;
    opening?.cancel();
    landing?.cancel();
    measure();
    center();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      // Stop the flight together with its frame-driven turn.
      landing?.cancel();
      cancelAnimationFrame(frame);
      frame = lastTime = 0;
    } else center();
  });

  for (const item of items) {
    const button = document.createElement("button");
    const label = document.createElement("span"), special = document.createElement("small");
    item.thumb = document.createElement("canvas");
    item.button = button;
    button.type = "button";
    button.disabled = true;
    button.dataset.id = item.id;
    button.setAttribute("aria-haspopup", "dialog");
    label.textContent = item.venue;
    special.textContent = `${item.name} · ${item.special}`;
    button.append(item.thumb, label, special);
    button.addEventListener("click", e => show(item, e.detail > 0));
    $("collection").append(button);
  }
  Sticker.loadSamples(items, materials, (item, sample) => {
    item.sample = sample;
    if (item.id === "vr") sample.backPrint = Sticker.vrBackPrint(sample);
    const { width, height, printed } = sample;
    // Measure the paper, excluding the transparent padding around each design.
    const opaque = (value, i) => i % 4 === 3 && value >= 128;
    const top = Math.floor(printed.findIndex(opaque) / (4 * width));
    const bottom = Math.floor(printed.findLastIndex(opaque) / (4 * width)) + 1;
    item.edgeInsets = `${100 * top / height}% ${100 * (height - bottom) / height}%`;
    item.thumb.width = width;
    item.thumb.height = height;
    item.thumb.getContext("2d").putImageData(new ImageData(materials.render(sample, "paper"), width, height), 0, 0);
    item.button.disabled = false;
    refreshNavigation();
  }, item => {
    item.button.textContent = `${item.name} · 无法生成`;
  }, false).then(() => {
    $("load-status").textContent = items.every(item => item.sample) ? "" : "部分素材无法加载，请检查本地文件。";
  });
})();
