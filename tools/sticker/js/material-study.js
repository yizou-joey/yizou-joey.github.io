(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const materials = Sticker.createMaterials(Sticker.core);
  const stickers = [
    ["koala", "考拉", "IEEE VR 2027", "变色镜片", "蓝色镜片", "镜片模拟多层镀膜，转动光源可见蓝紫色偏移。"],
    ["otter", "水獭", "IEEE VR 2026", "珠光浪花", "绿色浪花和镜片", "浪花和护目镜共用珠光油墨，绿色随光线泛出青蓝与珍珠白。"],
    ["vr", "会议字标", "IEEE VR 2026", "蓝色烫箔", "中间一行 IEEE VR 字样", "整组文字用深蓝烫箔，观察反光经过小字时的可读性。"],
    ["rooster", "公鸡", "ISMAR 2026", "陶瓷釉面", "红黄暖色块", "彩色笔画模拟圆润的上釉陶瓷，亮点随表面曲率移动。"],
    ["bridge", "香港天际线", "MMSys 2026", "拉丝银", "中间一组高楼", "灰色天际线换成银色横向拉丝，细桥索保留原有轮廓。"]
  ].map(([id, name, venue, special, region, note]) => ({
    id, name, venue, note, region,
    labels: { original: "原版浮雕", paper: "纸质压凸", gloss: "局部光油", special, web: "轻量静态版" },
    tiles: {}
  }));
  const panel = $("inspector"), pad = $("light-pad"), preview = $("preview");
  const ranges = Array.from($("controls").querySelectorAll("input"));
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const storageKey = "sticker-materials-v1";
  // Current lossless site assets, independent of the browser's encoder.
  const baseline = { koala: 28630, otter: 33592, vr: 16970, rooster: 43584, bridge: 15454 };
  const kib = bytes => `${(bytes / 1024).toFixed(1)} KiB`;
  const picks = {};
  let saved = true;
  try {
    const previous = JSON.parse(localStorage.getItem(storageKey) || "{}");
    for (const { id, labels } of stickers) {
      const entry = previous?.[id];
      if (entry && Object.hasOwn(labels, entry.effect) && ranges.every(input => {
        const v = entry.settings?.[input.id];
        return Number.isInteger(v) && v >= +input.min && v <= +input.max;
      })) picks[id] = entry;
    }
  } catch { saved = false; }

  function element(tag, text) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  }
  function put(canvas, image) {
    if (canvas.width !== image.width || canvas.height !== image.height) {
      canvas.width = image.width;
      canvas.height = image.height;
    }
    canvas.getContext("2d").putImageData(new ImageData(image.data, image.width, image.height), 0, 0);
  }
  function paint(canvas, sample, effect, settings, view) {
    const data = effect === "web" ? sample.web.pixels : materials.render(sample, effect, settings, view);
    const image = { data, width: sample.width, height: sample.height };
    put(canvas, image);
    return image;
  }
  // Decode the file we actually offer for download, including any WebP chroma edges.
  async function bake(sample) {
    const canvas = element("canvas");
    const { width, height, id } = sample;
    const settings = { ...materials.defaults, grain: 0, depth: 70, shine: id === "bridge" ? 48 : 75 };
    paint(canvas, sample, "special", settings);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", 0.98));
    if (!blob) throw new Error("无法编码静态试样");
    const url = URL.createObjectURL(blob);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const context = canvas.getContext("2d");
      context.clearRect(0, 0, width, height);
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, width, height).data;
      return { pixels, blob, format: blob.type === "image/webp" ? "WebP" : "PNG" };
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  function createRow(sticker, index) {
    const row = element("section"), title = element("h2");
    row.className = "sample-row";
    row.dataset.id = sticker.id;
    title.append(element("small", `0${index + 1}`), sticker.name, element("span", sticker.venue));
    row.append(title);
    for (const [effect, label] of Object.entries(sticker.labels)) {
      const button = element("button"), caption = element("span", label);
      button.type = "button";
      button.className = "tile";
      button.dataset.effect = effect;
      button.disabled = true;
      button.setAttribute("aria-haspopup", "dialog");
      caption.className = "caption";
      const canvas = element("canvas");
      button.append(canvas, caption);
      button.addEventListener("click", () => inspect(sticker, effect));
      row.append(button);
      sticker.tiles[effect] = { button, canvas, small: element("canvas") };
    }
    $("samples").append(row);
  }

  function updateSheet() {
    const layout = $("layout").value, lineup = layout === "picks";
    $("sheet").dataset.layout = layout;
    $("sheet").dataset.size = $("size").value;
    $("picks").setAttribute("aria-pressed", String(lineup));
    $("count").textContent = `${Object.keys(picks).length}/5`;
    $("guide").textContent = lineup
      ? "已选试样带 ✓，其余暂用原版。点击可更换材质或继续调光。"
      : "点击试样放大、调光。为每张贴纸选一款，在「我的搭配」里一起看。";
    for (const sticker of stickers) {
      const pick = picks[sticker.id];
      for (const [effect, tile] of Object.entries(sticker.tiles)) {
        const selected = pick?.effect === effect;
        tile.button.hidden = layout !== "all" && (lineup ? pick?.effect || "original" : layout) !== effect;
        tile.button.classList.toggle("is-picked", selected);
        tile.button.setAttribute("aria-label", `${sticker.venue} ${sticker.name} · ${sticker.labels[effect]}${selected ? "，已选" : ""}`);
        // Only the personal lineup uses custom settings; the comparison sheet is a fixed reference.
        const settings = lineup && selected ? pick.settings : materials.defaults;
        if (!sticker.sample || tile.button.hidden) continue;
        const size = sticker.id === "rooster" ? 48 : 68;
        const width = Math.min(400, Math.round(size * devicePixelRatio));
        // Cache both sizes while making each row. Switching views never relights the whole sheet.
        if (tile.settings !== settings || tile.small.width !== width) {
          const image = paint(tile.canvas, sticker.sample, effect, settings);
          put(tile.small, materials.reduce(image, width));
          tile.settings = settings;
          tile.button.disabled = false;
        }
        const visible = $("size").value === "actual" ? tile.small : tile.canvas;
        if (tile.button.firstChild !== visible) tile.button.firstChild.replaceWith(visible);
      }
    }
  }
  stickers.forEach(createRow);
  $("size").addEventListener("change", updateSheet);
  $("layout").addEventListener("change", updateSheet);
  $("picks").addEventListener("click", () => {
    $("layout").value = $("layout").value === "picks" ? "all" : "picks";
    updateSheet();
  });
  updateSheet();

  let active, effect, settings, frame;
  function draw() {
    frame = 0;
    const start = performance.now();
    paint(preview, active.sample, effect, settings, $("map").value);
    const time = performance.now() - start;
    $("timing").textContent = `${preview.width} × ${preview.height} · 单次绘制 ${time.toFixed(1)} ms`;
    preview.setAttribute("aria-label", `${active.name} · ${active.labels[effect]} · ${$("map").selectedOptions[0].textContent}`);
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function sync() {
    const fixed = effect === "original" || effect === "web", paper = effect === "paper";
    const interactive = !fixed && $("map").value === "print";
    pad.classList.toggle("is-interactive", interactive);
    pad.tabIndex = interactive ? 0 : -1;
    $("map").disabled = fixed;
    $("map").querySelector('[value="mask"]').disabled = paper;
    $("reset").disabled = fixed;
    $("save").textContent = `下载 ${effect === "web" ? active.sample.web.format : "PNG"}`;
    $("light-help").textContent = fixed ? (effect === "web" ? "静态成品 · 预览与下载使用同一文件" : "现有制作台配方 · 固定左上光源")
      : interactive ? "在图上拖动或用方向键移动光源" : "高度为压凸基底，法线含纸纹，亮区表示上光范围。";
    for (const input of ranges) {
      input.disabled = fixed || (paper && ["roughness", "shine"].includes(input.id));
      input.value = settings[input.id];
      input.nextElementSibling.value = input.disabled ? "—" : input.value;
    }
    for (const button of $("finishes").children) {
      button.setAttribute("aria-pressed", String(button.dataset.effect === effect));
    }
    $("description").textContent = {
      original: "当前网页使用的原色浮雕。图案按墨色压凸，保留白色模切边。",
      paper: "根据图案轮廓塑造圆润起伏，加入细微纸纹。纸面为哑光。",
      gloss: `仅在${active.region}上覆透明光油，其余区域保留哑光纸质。`,
      special: active.note,
      web: `${active.labels.special} · 降低起伏和高光，去掉随机纸纹。当前 ${kib(active.sample.web.blob.size)}，网页原版 ${kib(baseline[active.id])}。`
    }[effect];
    schedule();
  }
  function selectFinish(next) {
    effect = next;
    $("map").value = "print";
    sync();
  }
  function inspect(sticker, next) {
    active = sticker;
    const pick = picks[sticker.id];
    settings = { ...($("layout").value === "picks" && pick ? pick.settings : materials.defaults) };
    $("sticker-name").textContent = `${sticker.venue} · ${sticker.name}`;
    $("finishes").replaceChildren();
    for (const [key, label] of Object.entries(sticker.labels)) {
      const button = element("button", label);
      button.type = "button";
      button.dataset.effect = key;
      button.addEventListener("click", () => selectFinish(key));
      $("finishes").append(button);
    }
    selectFinish(next);
    panel.showModal();
    panel.scrollTop = 0;
  }
  panel.addEventListener("close", () => {
    cancelAnimationFrame(frame);
    frame = 0;
  });
  $("close").addEventListener("click", () => panel.close());
  if (!("closedBy" in panel)) {
    let pressedOutside = false;
    const outside = event => {
      const r = panel.getBoundingClientRect();
      return event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom;
    };
    panel.addEventListener("pointerdown", event => { pressedOutside = outside(event); });
    panel.addEventListener("click", event => {
      if (pressedOutside && event.target === panel && outside(event)) panel.close();
    });
  }
  $("backdrop").addEventListener("change", event => {
    pad.parentElement.classList.toggle("is-dark", event.target.value === "dark");
  });
  $("map").addEventListener("change", sync);
  $("reset").addEventListener("click", () => {
    settings = { ...materials.defaults };
    sync();
  });
  $("choose").addEventListener("click", () => {
    picks[active.id] = { effect, settings: { ...settings } };
    try {
      localStorage.setItem(storageKey, JSON.stringify(picks));
      saved = true;
    } catch { saved = false; }
    panel.close();
    updateSheet();
    // The old invoker disappears only when replacing an item in the personal lineup.
    if ($("layout").value === "picks") active.tiles[effect].button.focus({ preventScroll: true });
    $("progress").textContent = `已选用${active.name} · ${active.labels[effect]}。${saved ? "搭配保存在当前浏览器。" : "浏览器未允许保存，搭配仅在本页有效。"}`;
  });
  $("save").addEventListener("click", () => {
    if (frame) {
      cancelAnimationFrame(frame);
      draw();
    }
    const link = element("a");
    const web = effect === "web" && active.sample.web;
    link.download = `${active.id}-${effect}-${$("map").value}.${web ? web.format.toLowerCase() : "png"}`;
    link.href = web ? URL.createObjectURL(web.blob) : preview.toDataURL("image/png");
    link.click();
    if (web) setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
  for (const input of ranges) input.addEventListener("input", () => {
    settings[input.id] = +input.value;
    input.nextElementSibling.value = input.value;
    schedule();
  });
  function light(x, y) {
    for (const [key, value] of Object.entries({ x, y })) {
      settings[key] = Math.min(100, Math.max(-100, Math.round(value)));
      $(key).value = settings[key];
      $(key).nextElementSibling.value = settings[key];
    }
    schedule();
  }
  function placeLight(event) {
    const rect = pad.getBoundingClientRect();
    light(200 * (event.clientX - rect.left) / rect.width - 100, 200 * (event.clientY - rect.top) / rect.height - 100);
  }
  pad.addEventListener("pointerdown", event => {
    if (pad.tabIndex < 0 || !event.isPrimary || event.button !== 0) return;
    pad.setPointerCapture(event.pointerId);
    placeLight(event);
  });
  pad.addEventListener("pointermove", event => {
    if (pad.tabIndex < 0 || !event.isPrimary) return;
    if (pad.hasPointerCapture(event.pointerId) || (event.pointerType === "mouse" && !reducedMotion.matches)) placeLight(event);
  });
  pad.addEventListener("keydown", event => {
    const step = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[event.key];
    if (!step || pad.tabIndex < 0) return;
    event.preventDefault();
    light(settings.x + step[0], settings.y + step[1]);
  });

  // Generate one row at a time. Don't require a server, OffscreenCanvas or a GPU.
  function workerMain(createCore, createMaterials) {
    const engine = createMaterials(createCore());
    self.onmessage = ({ data }) => {
      const sample = engine.prepare(data.id, data.source, data.cleanSource);
      const buffers = Object.values(sample).filter(ArrayBuffer.isView).map(array => array.buffer);
      self.postMessage(sample, buffers);
    };
  }
  async function decode(id) {
    const image = new Image();
    image.src = `data:image/png;base64,${Sticker.examples[id]}`;
    await image.decode();
    const canvas = element("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
    return { data, width, height };
  }
  async function load() {
    let worker, url;
    try {
      const code = `(${workerMain})(${Sticker.createCore}, ${Sticker.createMaterials});`;
      url = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
      worker = new Worker(url);
    } catch { /* Restricted offline viewers can prepare locally. */ }
    let done = 0;
    for (const sticker of stickers) {
      try {
        const source = await decode(sticker.id);
        const cleanSource = sticker.id === "rooster" ? await decode("roosterPrint") : undefined;
        let sample;
        if (worker) {
          try {
            sample = await new Promise((resolve, reject) => {
              worker.onmessage = event => resolve(event.data);
              worker.onerror = worker.onmessageerror = reject;
              worker.postMessage({ id: sticker.id, source, cleanSource });
            });
          } catch {
            worker.terminate();
            worker = null;
          }
        }
        sample ??= materials.prepare(sticker.id, source, cleanSource);
        sample.web = await bake(sample);
        sticker.sample = sample;
        sticker.tiles.web.button.querySelector(".caption").textContent = `${sample.web.format} · ${kib(sample.web.blob.size)}`;
        updateSheet();
        done++;
      } catch (error) {
        console.error(sticker.id, error);
        for (const { button } of Object.values(sticker.tiles)) button.textContent = "试样生成失败";
      }
    }
    worker?.terminate();
    if (url) URL.revokeObjectURL(url);
    if (done < stickers.length) $("progress").textContent = "部分试样未能生成，请检查离线文件或刷新重试。";
    else {
      if (!$("progress").textContent.startsWith("已选用")) {
        $("progress").textContent = "网页尺寸：News 68 px，公鸡 48 px，MMSys 68 × 48 px。投影和背景仅用于检视。";
      }
      const total = stickers.reduce((sum, item) => sum + item.sample.web.blob.size, 0);
      const current = Object.values(baseline).reduce((a, b) => a + b);
      $("budget").textContent = `五张静态版合计 ${kib(total)}，网页原版 ${kib(current)}。静态版按当前浏览器编码，未支持 WebP 时使用 PNG。公鸡除原版外均采用官方高清插画，留白与旧图略有不同。`;
    }
  }
  load();
})();
