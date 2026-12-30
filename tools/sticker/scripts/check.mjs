import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import sharp from "sharp";
import { inspectInput } from "./core-adapter.mjs";
import { prepare, finish, recipe } from "./core-adapter.mjs";
const sources = "tools/sticker/examples";
for (const [id, file, recolor] of [
  ["otter", `${sources}/vr-otter.png`, null],
  ["vr", `${sources}/vr-logo-transparent.png`, null],
  ["bridge", "public/files/logos/MMSys 26 Logo.png", 90],
]) {
  const decoded = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const input = { data: decoded.data, ...decoded.info }, options = recipe({ recolor });
  const prepared = prepare(input, options), flat = finish(prepared, { ...options, finish: "flat" });
  let partial = 0;
  for (let i = 0; i < flat.data.length; i += 4) {
    assert.ok(flat.data[i + 3] >= prepared.art[i + 3], `${id}: source alpha clipped`);
    if (flat.data[i + 3] > 0 && flat.data[i + 3] < 255) partial++;
    if (prepared.art[i + 3] === 255) assert.deepEqual(flat.data.slice(i, i + 3), prepared.art.slice(i, i + 3), `${id}: opaque original RGB changed`);
  }
  assert.ok(partial > 50, `${id}: missing antialiasing`);
  for (const effect of ["ink", "blind", "pastel"]) {
    const result = finish(prepared, { ...options, finish: effect });
    for (let i = 3; i < result.data.length; i += 4) assert.equal(result.data[i], flat.data[i]);
  }
  assert.deepEqual(finish(prepare(input, JSON.parse(JSON.stringify(options))), options), finish(prepared, options), "recipe replay differs");
  console.log(`${id}: alpha preserved, effects consistent, recipe replay verified`);
}
// Same dimensions, different content must not share results; solid RGB must not gain a paper tint.
const solid = new Uint8ClampedArray(40 * 40 * 4);
for (let i = 0; i < solid.length; i += 4) solid.set([80, 30, 150, 255], i);
const options = recipe(), a = prepare({ data: solid, width: 40, height: 40 }, options);
const center = (Math.floor(a.height / 2) * a.width + Math.floor(a.width / 2)) * 4;
assert.deepEqual(Array.from(finish(a, options).data.slice(center, center + 3)), [80, 30, 150]);
const other = Uint8ClampedArray.from(solid, (v, i) => i % 4 === 0 ? 170 : v);
assert.notDeepEqual(finish(a, options).data, finish(prepare({ data: other, width: 40, height: 40 }, options), options).data);
for (const scale of [1, 2, 4]) {
  const result = finish(a, { ...options, scale });
  assert.equal(result.width, 100 * scale);
  assert.equal(result.data.length, result.width * result.height * 4);
}
assert.throws(() => recipe({ displayWidth: 0 }));
assert.throws(() => recipe({ version: "unknown" }));
assert.throws(() => prepare({ data: new Uint8ClampedArray(4), width: 1, height: 9000 }, options));
const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "sticker-check-"));
try {
  const input = path.join(tmp, "source.png"), config = path.join(tmp, "recipe.json");
  await sharp(solid, { raw: { width: 40, height: 40, channels: 4 } }).png().toFile(input);
  await fs.writeFile(config, JSON.stringify(options));
  for (const extension of ["png", "webp"]) {
    const output = path.join(tmp, `output.${extension}`);
    execFileSync(process.execPath, ["tools/sticker/scripts/export.mjs", input, config, output]);
    const image = sharp(output), metadata = await image.metadata();
    assert.equal(metadata.format, extension); assert.equal(metadata.width, 400); assert.ok(metadata.hasAlpha);
    const decoded = await image.ensureAlpha().raw().toBuffer(), expected = finish(a, options).data;
    let mismatches = 0;
    for (let i = 0; i < decoded.length; i++) if ((i % 4 === 3 || expected[i - i % 4 + 3] > 0) && decoded[i] !== expected[i]) mismatches++;
    assert.equal(mismatches, 0, `${extension}: visible pixels differ`);
  }
} finally { await fs.rm(tmp, { recursive: true, force: true }); }
console.log("Sticker checks passed: pixel invariants, recipe replay and encoders.");

assert.throws(() => inspectInput(new TextEncoder().encode("<svg/>")));
assert.throws(() => inspectInput(new Uint8Array(20 * 1024 * 1024 + 1)));
const animatedPng = new Uint8Array(28);
animatedPng.set([137, 80, 78, 71, 13, 10, 26, 10]);
animatedPng.set(new TextEncoder().encode("acTL"), 12);
assert.throws(() => inspectInput(animatedPng), /动画/);
const animatedWebp = new Uint8Array(24);
animatedWebp.set(new TextEncoder().encode("RIFF"));
animatedWebp.set(new TextEncoder().encode("WEBPANIM"), 8);
assert.throws(() => inspectInput(animatedWebp), /动画/);
assert.equal(inspectInput(new Uint8Array(await fs.readFile(`${sources}/vr-otter.png`))), "image/png");
console.log("Input validation passed: static files, invalid types, size limits, animation rejection and subsequent valid input.");

// The serialized worker factory and the direct compatibility processor share exact pixels.
const { createCore, createProcessor } = await import("./core-adapter.mjs");
const { Worker } = await import("node:worker_threads");
const job = { id: 1, sourceId: 1, source: { data: solid, width: 40, height: 40 }, options };
const direct = createProcessor(createCore())(job);
const thread = new Worker(`const {parentPort}=require('node:worker_threads'); const process=(${createProcessor.toString()})((${createCore.toString()})()); parentPort.on('message',job=>parentPort.postMessage(process(job)));`, { eval: true });
try {
  const result = await new Promise((resolve, reject) => { thread.once("message", resolve); thread.once("error", reject); thread.postMessage(job); });
  for (const name of Object.keys(direct.variants)) assert.equal(Buffer.compare(Buffer.from(result.variants[name].data), Buffer.from(direct.variants[name].data)), 0);
} finally { await thread.terminate(); }
// Every HTML resource resolves inside the standalone directory, without imports or URLs to the main site.
for (const page of ["index.html", "notes.html", "materials.html", "interaction.html"]) {
  const html = await fs.readFile(new URL(`../${page}`, import.meta.url), "utf8");
  assert.ok(!html.includes('type="module"'));
  for (const [, url] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    assert.ok(url.startsWith("./") || url.startsWith("#"), `nonlocal reference ${url}`);
    if (url.startsWith("./")) await fs.access(new URL(`../${url.split("#")[0]}`, import.meta.url));
  }
}
assert.deepEqual(await fs.readFile(new URL("../shantell-sans.woff2", import.meta.url)), await fs.readFile("public/files/fonts/site/shantell-sans.woff2"));
const licenseText = async path => (await fs.readFile(path, "utf8")).replace(/[ \t]+$/gm, "");
assert.equal(await licenseText(new URL("../shantell-sans-OFL.txt", import.meta.url)), await licenseText("public/files/fonts/site/shantell-sans-OFL.txt"));
console.log("Serialized worker / compatibility parity and standalone resource checks passed.");

// Embedded originals must remain byte-identical to the source PNGs.
const vm = await import("node:vm");
const examplesContext = vm.createContext({ Sticker: {}, Math, Uint8ClampedArray, Uint8Array, Float32Array });
vm.runInContext(await fs.readFile(new URL("../js/examples.js", import.meta.url), "utf8"), examplesContext);
for (const [id, filename] of [["otter", "vr-otter.png"], ["vr", "vr-logo-transparent.png"]]) {
  const embedded = Buffer.from(examplesContext.Sticker.examples[id], "base64");
  assert.deepEqual(embedded, await fs.readFile(new URL(`../examples/${filename}`, import.meta.url)));
  assert.equal(inspectInput(new Uint8Array(embedded)), "image/png");
}
console.log("Embedded examples match original PNGs exactly.");

for (const file of ["material-originals", "lighting", "materials", "samples", "flip"]) {
  vm.runInContext(await fs.readFile(new URL(`../js/${file}.js`, import.meta.url), "utf8"), examplesContext);
}
const { examples, createMaterials, samples, createTurn, sheetLight, vrBackPrint } = examplesContext.Sticker;
assert.deepEqual(Array.from(samples, item => item.id), ["koala", "otter", "vr", "rooster", "bridge"]);
for (const [id, filename] of Object.entries({
  koala: "assets/original-images/files/logos/ieee-vr-2027-koala.png",
  rooster: "assets/original-images/files/logos/ismar-2026-rooster.png",
  bridge: "public/files/logos/MMSys 26 Logo.png",
})) assert.deepEqual(Buffer.from(examples[id], "base64"), await fs.readFile(filename));

const materials = createMaterials(createCore());
// The browser's fixed nine-tap filter must reproduce the original seeded paper.
const grain = new Float32Array(400 * 304);
let seed = 341;
for (let i = 0; i < grain.length; i++) {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  grain[i] = seed / 2147483648 - 1;
}
const smoothed = createCore().blur(grain, 400, 304, 1.1);
const expectedGrain = grain.map((v, i) => v * 0.5 + smoothed[i] + 0.35 * (smoothed[i - 2] || 0));
assert.deepEqual(materials.fibres(400, 304), expectedGrain);
const { createHash } = await import("node:crypto");
const cleanBytes = Buffer.from(examples.roosterPrint, "base64");
assert.equal(createHash("sha256").update(cleanBytes).digest("hex"), "623cfb64b525ec9a74f2fd42faab862521fcae3b2fe21f2321926593ee90582e");
const clean = await sharp(cleanBytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
// A window in the ink should show paper; a notch open to the outside stays transparent.
const ring = new Uint8ClampedArray(80 * 80 * 4);
for (let y = 8; y < 72; y++) for (let x = 8; x < 72; x++) {
  if (x < 20 || x >= 60 || y < 20 || y >= 60) ring[(y * 80 + x) * 4 + 3] = 255;
}
const windowPixel = 200 * 400 + 200;
const closed = prepare({ data: ring, width: 80, height: 80 });
assert.equal(closed.alpha[windowPixel], 255);
assert.equal(closed.art[windowPixel * 4 + 3], 0);
assert.equal(closed.heights[windowPixel], 0);
for (let y = 8; y < 20; y++) ring.fill(0, (y * 80 + 26) * 4, (y * 80 + 54) * 4);
assert.equal(prepare({ data: ring, width: 80, height: 80 }).alpha[windowPixel], 0);
for (const { id } of samples) {
  const bytes = examples[id];
  const { data, info } = await sharp(Buffer.from(bytes, "base64")).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const sample = materials.prepare(id, { data, ...info }, id === "rooster" ? { data: clean.data, ...clean.info } : undefined);
  const interactive = materials.prepare(id, id === "rooster" ? { data: clean.data, ...clean.info } : { data, ...info }, undefined, false);
  assert.equal(interactive.original, null);
  for (const field of ["printed", "surface", "noise", "ink", "spot"]) {
    assert.deepEqual(interactive[field], sample[field], `${id}: ${field} differs between the studies`);
  }
  if (id === "vr") {
    const back = vrBackPrint(interactive);
    const { width, printed, ink } = sample;
    assert.notDeepEqual(back.ink, ink);
    for (let i = 0; i < ink.length; i++) {
      const x = i % width, y = Math.floor(i / width);
      assert.equal(back.printed[4 * i + 3], printed[4 * i + 3], "VR backing changed");
      if (back.ink[i]) assert.equal(printed[4 * i + 3], 255, "back lettering crossed the paper edge");
      if (!ink[i]) continue;
      // On screen, the year moves from the left tab to the right. Both
      // full-width lines keep their original reading order and position.
      const screenX = y < 68 ? x + 221 : x;
      assert.equal(back.ink[y * width + width - 1 - screenX], ink[i]);
    }
  }
  if (id === "rooster") {
    for (let y = 131; y <= 153; y++) for (let x = 163; x <= 185; x++) {
      assert.equal(sample.printed[(y * sample.width + x) * 4 + 3], 255, "transparent hole in the rooster backing");
    }
    assert.equal(sample.printed[3], 0);
  }
  const sum = (array) => array.reduce((s, n) => s + n, 0);
  assert.ok(sum(sample.spot) > 500 && sum(sample.spot) < sum(sample.ink), `${id}: varnish coverage`);
  let previous = sample.original;
  for (const effect of ["paper", "gloss", "special"]) {
    const output = materials.render(sample, effect);
    assert.ok(output.some((v, i) => v !== previous[i]), `${id}: ${effect} matches previous finish`);
    const relit = materials.render(sample, effect, { ...materials.defaults, x: 70 });
    assert.ok(output.some((v, i) => v !== relit[i]), `${id}: ${effect} did not react to light`);
    for (const pixels of [output, ...["mask", "height", "normal"].map(view => materials.render(sample, effect, materials.defaults, view))]) {
      for (let i = 3; i < pixels.length; i += 4) assert.equal(pixels[i], sample.printed[i]);
    }
    previous = output;
  }
}
console.log("All material finishes respond to light and preserve sticker alpha.");

// Track the same turn at high refresh rates and in coarse frames. Changing
// duration stretches the motion without altering its overshoot.
for (const duration of [160, 260, 600]) {
  for (const frame of [1000 / 120, 1000 / 60, 50]) {
    const turn = createTurn();
    turn.reverse();
    let elapsed = 0;
    for (const [time, low, high] of [[100, 85, 87], [108, 93, 95], [220, 180.8, 181.2], [262, 180, 180]]) {
      const end = time * duration / 260;
      while (elapsed < end) {
        const next = Math.min(end, elapsed + frame);
        turn.advance(next - elapsed, duration);
        elapsed = next;
      }
      assert.ok(turn.angle >= low && turn.angle <= high, `${duration}ms turn, ${frame}ms frame at ${end}ms: ${turn.angle}°`);
    }
    assert.equal(turn.moving, false);
    turn.reverse();
    turn.advance(80, duration);
    const angle = turn.angle;
    turn.reverse();
    assert.equal(turn.angle, angle);
    turn.advance(4, duration);
    assert.ok(turn.angle < angle, "reversing lost incoming velocity");
    turn.advance(duration * 0.3, duration);
    assert.ok(turn.angle > angle, "reversal did not brake and turn back");
    turn.settle();
    assert.equal(turn.angle, 180);
    turn.reverse(true);
    assert.equal(turn.angle, 0);
    assert.equal(turn.moving, false);
  }
}
for (const yaw of [-12, 0, 12]) {
  const light = spin => sheetLight(spin, yaw, 6, 1, -0.45, -0.55);
  const before = light(90 - yaw - 0.01), after = light(90 - yaw + 0.01);
  for (const key of ["x", "y", "shadowX", "shadowY", "grazing"]) {
    assert.ok(Math.abs(after[key] - before[key]) < 0.001, `${key} jumped at the edge`);
  }
  assert.ok(before.grazing > 0.99);
  assert.ok(Math.abs(light(0).shadowX - light(180).shadowX) < 1e-6);
}
console.log("Damped turn, retargeting, two-sided lettering and continuous lighting passed.");
