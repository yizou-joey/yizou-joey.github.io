// Run against a separately served tools/sticker directory, as in the README.
import assert from "node:assert/strict";
import { chromium, firefox, webkit } from "playwright";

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
  const pixels = () => page.locator("#surface canvas").evaluate(el => el.toDataURL());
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
      for (const back of [false, true]) {
        renderer.draw(back, -0.29, -0.44);
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        const cpu = materials.render(sample, back ? "special" : "paper", { ...materials.defaults, x: -29, y: -44 });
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
  for (const id of ["koala", "otter", "vr", "rooster", "bridge"]) {
    assert.equal(await page.locator("#collection [aria-expanded=true]").getAttribute("data-id"), id);
    assert.equal(await side(), "paper");
    assert.equal(await page.locator("#surface canvas").count(), 1);
    await page.click("#sticker");
    await settle();
    assert.equal(await side(), "special");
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

  // Isolate geometry and pixel changes, with no interpolation obscuring the comparison.
  await page.selectOption("#engine", "cpu");
  await page.fill("#damping", "0");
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
  await page.selectOption("#engine", "static");
  await page.click("#tuning button[type=reset]");
  await page.waitForFunction(() => document.querySelector("output[for=damping]").value === "40%");
  assert.equal(await page.locator("#angle").isEnabled(), true);
  await page.click("#theme");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.tap("[data-id=rooster]");
  await settle();
  await page.tap("#sticker");
  await settle();
  assert.equal(await side(), "special");
  await page.tap("#adjust summary");
  for (const [width, height] of [[390, 844], [320, 568], [844, 390]]) {
    await page.setViewportSize({ width, height });
    const overlap = await page.evaluate(() => {
      const panel = document.getElementById("tuning").getBoundingClientRect();
      const image = document.getElementById("sticker").getBoundingClientRect();
      return panel.top < image.bottom && panel.left < image.right;
    });
    assert.equal(overlap, false, `tuning panel covers sticker at ${width}×${height}`);
  }
  await page.keyboard.press("Escape");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await settle();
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
  console.log(`${engine}: five pairs, isolated tilt/light, keyboard, settings, touch and reduced motion passed.`);
} finally {
  await browser.close();
}
