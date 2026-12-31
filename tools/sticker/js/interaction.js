(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const viewer = $("viewer"), sticker = $("sticker"), surface = $("surface"), flight = $("flight");
  const tuning = $("tuning"), adjust = $("adjust");
  const materials = Sticker.createMaterials(Sticker.core);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const items = Sticker.samples;
  const renderer = Sticker.createRenderer(surface, materials, () => {
    if (!active) return;
    bind();
    if (landing) sheet.redraw();
  });
  const flightOptions = { duration: 340, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };
  let active, opening, landing, sheet, settings, backend, stopCaption;
  let drawMs = 0, drawCount = 0;

  function readSettings() {
    const mode = tuning.elements.mode.value, follow = $("engine").value !== "static" && !reduce.matches;
    settings = {
      mode, follow, angle: +$("angle").value, gain: +$("intensity").value / 100,
      smoothing: +$("damping").value, duration: +$("duration").value
    };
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
  function draw(...args) {
    const cost = renderer.draw(...args);
    if (cost !== undefined) {
      drawMs += cost;
      drawCount++;
    }
  }
  function stopped() {
    const avg = drawMs / drawCount;
    const cost = avg < 0.1 ? "<0.1" : avg.toFixed(2);
    $("metrics").textContent = drawCount
      ? `${backend} · 平均${backend === "WebGL 2" ? "提交" : "绘制"} ${cost} ms · 已停帧`
      : "打开大图后测量";
  }
  function bind() {
    drawMs = drawCount = 0;
    backend = renderer.bind(active.sample, settings.follow ? $("engine").value : "static");
    sheet.refresh(settings);
  }
  function changeSettings(rebind) {
    readSettings();
    if (!active || landing) {
      if (rebind) $("metrics").textContent = "打开大图后测量";
      return;
    }
    if (rebind) bind();
    else sheet.refresh(settings);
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

  function originPose() {
    const rect = active.thumb.getBoundingClientRect(), bounds = sticker.getBoundingClientRect();
    const x = rect.x + rect.width / 2 - bounds.x - bounds.width / 2;
    const y = rect.y + rect.height / 2 - bounds.y - bounds.height / 2;
    return `translate(${x}px, ${y}px) rotate(${getComputedStyle(active.thumb).rotate}) scale(${active.thumb.offsetWidth / bounds.width})`;
  }
  function refreshNavigation() {
    const single = items.filter(item => item.sample).length < 2;
    $("previous").disabled = $("next").disabled = single;
  }
  function show(item, fromPointer) {
    // The native close event can arrive after a new activation.
    if (!viewer.open && active) resetViewer();
    opening?.cancel();
    opening = null;
    stopCaption?.();
    sheet?.destroy();
    if (active) active.button.removeAttribute("aria-expanded");
    active = item;
    item.button.setAttribute("aria-expanded", "true");
    const caption = finish => `${item.caption} ·\u00a0${finish.replaceAll(" ", "\u00a0")}`;
    $("paper-caption").textContent = caption("Paper Relief");
    $("special-caption").textContent = caption(item.finish);
    viewer.setAttribute("aria-label", item.caption);
    $("note").textContent = item.message || "";
    sticker.setAttribute("aria-label", `${item.name} · 翻面，正面纸质压凸，背面${item.special}`);
    sticker.style.aspectRatio = `${item.sample.width} / ${item.sample.height}`;
    const entering = !viewer.open;
    if (entering) {
      viewer.classList.toggle("from-pointer", fromPointer);
      viewer.classList.toggle("preserve-gutter", document.documentElement.clientWidth < innerWidth);
      $("bench").style.minHeight = `${$("bench").offsetHeight}px`;
      adjust.append(tuning);
      viewer.showModal();
    }
    refreshNavigation();
    stopCaption = Sticker.observeCaption(sticker.closest("figure"));
    if (entering && fromPointer && !reduce.matches) {
      opening = flight.animate([{ transform: originPose() }, { transform: "none" }], flightOptions);
    }
    sheet = Sticker.mountSheet({
      button: sticker, flight, surface, edge: $("paper-edge"), viewer, sample: item.sample, draw,
      defaults: materials.defaults, reduced: reduce, opening,
      ignorePointer: event => adjust.contains(event.target),
      onFace: back => { $("announcement").textContent = `${item.name} · ${back ? item.special : "纸质压凸"}`; },
      onStart: () => { $("metrics").textContent = `${backend} · 更新中`; },
      onStop: stopped
    });
    bind();
  }
  function next(step) {
    if (!active || landing) return;
    const available = items.filter(item => item.sample);
    if (available.length < 2) return;
    const index = (available.indexOf(active) + step + available.length) % available.length;
    show(available[index], false);
  }
  function resetViewer() {
    if (!active) return;
    opening?.cancel();
    landing?.cancel();
    opening = landing = null;
    stopCaption();
    stopCaption = null;
    sheet.destroy();
    sheet = null;
    stopped();
    active.button.removeAttribute("aria-expanded");
    active = null;
    if (viewer.open) viewer.close();
    adjust.open = false;
    viewer.classList.remove("is-closing");
    renderer.clear();
    $("bench").append(tuning);
    $("bench").style.minHeight = "";
  }
  async function close(animate) {
    if (!active || landing) return;
    if (!animate || reduce.matches) return resetViewer();
    const startPose = getComputedStyle(flight).transform;
    opening?.cancel();
    viewer.classList.add("is-closing");
    const destination = active.thumb.getBoundingClientRect();
    const visible = destination.bottom > 0 && destination.top < innerHeight;
    const exit = flight.animate([{ transform: startPose }, visible ? { transform: originPose() } : { opacity: 0 }], flightOptions);
    landing = exit;
    sheet.leave(visible ? exit : null);
    await exit.finished.catch(() => {});
    if (landing === exit) resetViewer();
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
    if (!event.cancelable) return resetViewer();
    event.preventDefault();
    if (adjust.open) {
      adjust.open = false;
      sticker.focus({ preventScroll: true });
    } else close(false);
  });
  viewer.addEventListener("close", () => {
    if (!viewer.open) resetViewer();
  });
  viewer.addEventListener("click", event => {
    if (event.target !== viewer) return;
    if (adjust.open) adjust.open = false;
    else close(true);
  });
  viewer.addEventListener("keydown", event => {
    viewer.classList.remove("from-pointer");
    if (adjust.contains(event.target) || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      next(event.key === "ArrowLeft" ? -1 : 1);
    }
  });
  sticker.addEventListener("pointerdown", () => viewer.classList.add("from-pointer"));
  window.addEventListener("resize", () => {
    opening?.cancel();
    landing?.cancel();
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
    const { width, height } = sample;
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
