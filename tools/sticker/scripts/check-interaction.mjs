// Run against a separately served tools/sticker directory, as in the README.
import assert from "node:assert/strict";
import { chromium, firefox, webkit } from "playwright";
import { checkCaptionScroll } from "./check-caption.mjs";

const engine = process.env.BROWSER || "chromium";
const url = new URL("interaction.html", process.env.BASE_URL || "http://127.0.0.1:5197/");
const browser = await { chromium, firefox, webkit }[engine].launch();
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 900 }, hasTouch: true });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("response", response => { if (response.status() >= 400) errors.push(response.url()); });
  await page.goto(url.href);
  await page.waitForFunction(() => document.querySelectorAll("#collection button:enabled").length === 5);
  const side = () => page.locator("#sticker").getAttribute("data-side");
  const tilt = () => page.locator("#surface").evaluate(el => el.style.transform);
  const facing = () => page.locator("#surface").evaluate(el => {
    const transform = getComputedStyle(el).transform;
    return transform === "none" ? 1 : new DOMMatrixReadOnly(transform).m11;
  });
  const pixels = () => page.locator("#surface canvas").evaluate(el => el.toDataURL());
  const defaults = async () => {
    assert.equal(await page.locator("#engine").inputValue(), "auto");
    assert.equal(await page.locator("input[name=mode]:checked").inputValue(), "both");
    assert.deepEqual(await page.locator("#tuning output").allTextContents(), ["12°", "50%", "100%", "260 ms"]);
  };
  await defaults();
  const settle = async () => {
    await page.evaluate(async () => {
      await Promise.all(document.getAnimations().map(animation => animation.finished.catch(() => {})));
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    await page.waitForFunction(() => document.getElementById("metrics").textContent.endsWith("已停帧"));
  };
  // Check the actual shader output against the independent CPU reference, including
  // Y inversion and premultiplication. Read back only inside this test.
  const parity = await page.evaluate(() => {
    const materials = Sticker.createMaterials(Sticker.core);
    const host = document.createElement("span");
    const renderer = Sticker.createRenderer(host, materials, () => {});
    let worstMean = 0;
    for (const { sample } of Sticker.samples) {
      const { width, height } = sample;
      if (renderer.bind(sample, "auto") !== "WebGL 2") return null;
      const gl = host.firstChild.getContext("webgl2");
      const pixels = new Uint8Array(width * height * 4);
      for (const [back, grazing] of [[false, 0], [false, 0.95], [true, 0.95], [true, 0]]) {
        renderer.draw(back, -0.29, -0.44, grazing);
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        const print = back && sample.backPrint ? sample.backPrint : sample;
        const cpu = materials.render(print, back ? "special" : "paper", { ...materials.defaults, x: -29, y: -44, grazing });
        let total = 0, channels = 0;
        for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4, j = ((height - y - 1) * width + x) * 4;
          const alpha = cpu[i + 3];
          if (pixels[j + 3] !== alpha) throw new Error(`${sample.id}: alpha differs`);
          if (!alpha) continue;
          for (let c = 0; c < 3; c++) {
            total += Math.abs(pixels[j + c] - Math.round(cpu[i + c] * alpha / 255));
            channels++;
          }
        }
        worstMean = Math.max(worstMean, total / channels);
      }
    }
    renderer.clear();
    return worstMean;
  });
  if (parity !== null) assert.ok(parity < 0.5, `Shader color drift: ${parity}`);
  console.log(`${engine}:`, parity === null ? "WebGL unavailable" : `worst mean RGB error ${parity.toFixed(3)}/255`);

  await page.click("[data-id=koala]");
  await settle();
  const credit = page.locator("#viewer > .entry-sticker-credit");
  const caption = async () => (await page.locator("#caption").innerText()).replace(/\s+/g, " ");
  const finishes = { koala: "Iridescent Lenses", otter: "Pearlescent Ink", vr: "Blue Foil",
    rooster: "Ceramic Glaze", bridge: "Brushed Silver" };
  for (const [id, finish] of Object.entries(finishes)) {
    assert.equal(await page.locator("#collection [aria-expanded=true]").getAttribute("data-id"), id);
    assert.equal(await side(), "paper");
    assert.equal(await facing(), 1);
    assert.equal(await page.locator("#surface canvas").count(), 1);
    const artwork = await page.locator("#viewer").getAttribute("aria-label");
    assert.equal(await caption(), `${artwork} · Paper Relief`);
    assert.equal(await credit.innerText(), "Sticker adaptation by Yi Zou");
    const before = await credit.boundingBox();
    const label = await page.locator("#caption").boundingBox();
    await page.click("#sticker");
    await settle();
    assert.equal(await side(), "special");
    assert.equal(await caption(), `${artwork} · ${finish}`);
    assert.deepEqual(await credit.boundingBox(), before);
    assert.deepEqual(await page.locator("#caption").boundingBox(), label);
    assert.ok(await facing() < -0.95, `${id}: back lost its mirror orientation`);
    if (id === "otter") {
      for (const x of [400, 960, 680]) {
        await page.mouse.move(x, 400);
        await settle();
        assert.ok(await facing() < -0.95, "moving across the centre flipped the drawing back");
        assert.equal(await side(), "special");
      }
      await page.keyboard.press("Home");
      await settle();
      assert.equal(await facing(), -1);
      await checkCaptionScroll(page);
      const text = await page.locator("#viewer figcaption").boundingBox();
      for (const control of ["#previous", "#next"]) {
        assert((await page.locator(control).boundingBox()).y > text.y + text.height,
          "Navigation leaves enlarged captions clear in landscape");
      }
      const scroll = () => page.locator("#viewer figcaption").evaluate(el => el.scrollTop);
      await page.locator("#viewer figcaption").evaluate(el => { el.scrollTop = el.scrollHeight; });
      assert(await scroll() > 0);
      await page.keyboard.press("Escape");
      await page.locator("[data-id=otter]").press("Enter");
      assert.equal(await scroll(), 0, "Reopening the study starts at the top of the caption");
      await page.locator("#viewer figcaption").evaluate(el => { el.scrollTop = el.scrollHeight; });
      await page.keyboard.press("ArrowLeft");
      assert.equal(await scroll(), 0, "Changing prints resets the caption");
      await page.keyboard.press("ArrowRight");
      await settle();
      await page.evaluate(() => document.documentElement.style.removeProperty("font-size"));
      await page.setViewportSize({ width: 1360, height: 900 });
    }
    await page.keyboard.press("ArrowRight");
    await settle();
  }
  await page.evaluate(async () => {
    const button = document.getElementById("sticker");
    const tap = () => button.dispatchEvent(new MouseEvent("click", { detail: 1 }));
    tap();
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    tap();
  });
  await settle();
  assert.equal(await side(), "paper", "interrupting a flip should return to the starting side");
  const box = await page.locator("#sticker").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width + 40, box.y + 20, { steps: 4 });
  await settle();
  assert.ok(await tilt());
  await page.mouse.up();
  await settle();
  assert.equal(await side(), "paper", "drag ending outside must not activate the sticker");
  assert.equal(await tilt(), "");
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#surface canvas").count(), 0);

  // A second platform close can be non-cancelable, even during a flight.
  for (const panel of [true, false]) {
    await page.locator("[data-id=koala]").press("Enter");
    await settle();
    const state = await page.evaluate(async panel => {
      const viewer = document.getElementById("viewer");
      if (panel) document.getElementById("adjust").open = true;
      else document.getElementById("dismiss").dispatchEvent(new MouseEvent("click", { detail: 1 }));
      const flights = document.getElementById("flight").getAnimations().map(a => a.finished);
      viewer.dispatchEvent(new Event("cancel"));
      if (viewer.open) viewer.close();
      const released = !document.querySelector("#collection [aria-expanded], #surface canvas, #adjust[open]") &&
        !!document.querySelector("#bench > #tuning") && document.activeElement.dataset.id === "koala";
      document.querySelector("[data-id=otter]").click();
      await Promise.allSettled(flights);
      await new Promise(requestAnimationFrame);
      return { released, reopened: viewer.open && !!viewer.querySelector("#surface canvas") &&
        !!document.querySelector("[data-id=otter][aria-expanded=true]") };
    }, panel);
    assert.deepEqual(state, { released: true, reopened: true }, "A forced close cannot leak into a new selection");
    await page.keyboard.press("Escape");
  }

  // Isolate geometry and pixel changes, with no interpolation obscuring the comparison.
  await page.selectOption("#engine", "cpu");
  await page.fill("#damping", "0");
  await page.fill("#angle", "18");
  await page.fill("#intensity", "150");
  await page.fill("#duration", "600");
  for (const mode of ["tilt", "light", "both"]) {
    await page.check(`input[value=${mode}]`);
    await page.locator("[data-id=vr]").press("Enter");
    await settle();
    assert.equal(await side(), "paper");
    const before = await pixels();
    await page.mouse.move(920, 540);
    await page.mouse.move(950, 550);
    await settle();
    assert.equal(Boolean(await tilt()), mode !== "light");
    assert.equal(before !== await pixels(), mode !== "tilt");
    await page.keyboard.press("Escape");
    assert.equal(await page.evaluate(() => document.activeElement.dataset.id), "vr");
  }
  // Inspect the actual slow turn, including the edge and the settling frames.
  await page.locator("[data-id=otter]").press("Enter");
  await settle();
  const frames = await page.evaluate(async () => {
    const sticker = document.getElementById("sticker"), surface = document.getElementById("surface");
    const frames = [];
    sticker.dispatchEvent(new MouseEvent("click", { detail: 1 }));
    do {
      await new Promise(requestAnimationFrame);
      const angle = Number(surface.style.transform.match(/rotateY\(([^d]+)deg\)/)?.[1] || 0);
      const finish = document.getElementById("caption").innerText.split("·").at(-1).trim().replace(/\s+/g, " ");
      frames.push({ angle, side: sticker.dataset.side, finish });
    } while (frames.length < 300 && !document.getElementById("metrics").textContent.endsWith("已停帧"));
    return frames;
  });
  let lastAngle = 0;
  for (const { angle, side, finish } of frames) {
    assert.ok(Math.abs(angle - lastAngle) < 24, `unexpected angle jump: ${lastAngle}° to ${angle}°`);
    if (Math.abs(angle - 90) > 0.01) assert.equal(side, angle > 90 ? "special" : "paper");
    assert.equal(finish, side === "paper" ? "Paper Relief" : "Pearlescent Ink", "Caption changes with the visible face");
    lastAngle = angle;
  }
  assert.equal(lastAngle, 180);
  assert.ok(frames.some(frame => frame.angle > 180.5), "missing damped overshoot");
  const landing = await page.evaluate(async () => {
    document.getElementById("dismiss").dispatchEvent(new MouseEvent("click", { detail: 1 }));
    const flight = document.getElementById("flight");
    const [animation] = flight.getAnimations();
    animation.pause();
    const samples = [];
    for (const time of [60, 160, 280]) {
      animation.currentTime = time;
      await new Promise(requestAnimationFrame);
      samples.push([flight.querySelectorAll("canvas").length, document.getElementById("sticker").dataset.side]);
    }
    animation.finish();
    return samples;
  });
  assert.deepEqual(landing, [[1, "special"], [1, "special"], [1, "paper"]], "closing must use the same sheet");
  await page.locator("#viewer").waitFor({ state: "hidden" });
  assert.equal(await page.locator("#flight canvas").count(), 0);
  await page.check("input[value=tilt]");
  await page.selectOption("#engine", "static");
  await page.click("#tuning button[type=reset]");
  await page.waitForFunction(() => document.querySelector("output[for=damping]").value === "50%");
  await defaults();
  assert.equal(await page.locator("#angle").isEnabled(), true);
  await page.click("#theme");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.tap("[data-id=rooster]");
  await settle();
  await page.tap("#sticker");
  await settle();
  assert.equal(await side(), "special");
  assert.ok(await facing() < -0.95);
  for (const [width, height] of [[390, 844], [320, 568], [568, 320], [844, 390]]) {
    await page.setViewportSize({ width, height });
    const clear = await credit.evaluate(el => {
      const rect = el.getBoundingClientRect();
      return rect.top >= 0 && rect.right <= innerWidth && ["#adjust", "#sticker", "#next", "#dismiss"].every(selector => {
        const other = document.querySelector(selector).getBoundingClientRect();
        return rect.bottom < other.top || other.bottom < rect.top || rect.right < other.left || other.right < rect.left;
      });
    });
    assert(clear, `The credit leaves the drawing and controls clear at ${width}×${height}`);
  }
  await page.tap("#adjust summary");
  assert(!await credit.isVisible(), "Tuning uses the space normally occupied by the credit");
  for (const [width, height] of [[390, 844], [320, 568], [320, 200], [844, 390]]) {
    await page.setViewportSize({ width, height });
    const overlap = await page.evaluate(() => {
      const panel = document.getElementById("tuning").getBoundingClientRect();
      const image = document.getElementById("sticker").getBoundingClientRect();
      return image.width < 44 || image.height < 44 || (panel.top < image.bottom && panel.left < image.right);
    });
    assert.equal(overlap, false, `tuning panel leaves a usable sticker at ${width}×${height}`);
  }
  await page.keyboard.press("Escape");
  assert(await credit.isVisible(), "Closing the tuning panel restores the credit");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await settle();
  assert.equal(await facing(), -1);
  assert.equal(await page.locator("#duration").isDisabled(), true);
  await page.tap("#sticker");
  await settle();
  assert.equal(await side(), "paper");
  await page.mouse.move(525, 75);
  await settle();
  assert.equal(await tilt(), "");
  await page.tap("#dismiss");
  await page.locator("#viewer").waitFor({ state: "hidden" });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.tap("[data-id=bridge]");
  await settle();
  await page.tap("#sticker");
  await page.tap("#dismiss");
  await page.locator("#viewer").waitFor({ state: "hidden" });
  assert.match(await page.locator("#metrics").textContent(), /已停帧/);
  assert.deepEqual(errors, []);
  console.log(`${engine}: five mirrored pairs, spring, retargeting, tilt/light, keyboard, settings, touch and reduced motion passed.`);
} finally {
  await browser.close();
}
