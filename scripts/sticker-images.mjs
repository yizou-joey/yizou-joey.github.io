import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import sharp from "sharp";
import { STICKER_PRINTS } from "../js/sticker-prints.js";
import { createCore } from "../tools/sticker/scripts/core-adapter.mjs";

// Run the standalone study's factories without installing Sticker on the Node global.
const context = vm.createContext({ Sticker: { examples: {} } });
for (const file of ["material-originals", "lighting", "materials"]) {
  const url = new URL(`../tools/sticker/js/${file}.js`, import.meta.url);
  vm.runInContext(await readFile(url, "utf8"), context, { filename: url.pathname });
}
const { examples, createMaterials } = context.Sticker;
const materials = createMaterials(createCore());

const originals = {
  koala: "assets/original-images/files/logos/ieee-vr-2027-koala.png",
  otter: "tools/sticker/examples/vr-otter.png",
  vr: "tools/sticker/examples/vr-logo-transparent.png",
  rooster: Buffer.from(examples.roosterPrint, "base64"),
  bridge: "public/files/logos/MMSys 26 Logo.png",
};

function packMaterial({ printed, surface }, mask) {
  const pixels = Buffer.alloc(printed.length * 2);
  pixels.set(printed);
  // Opaque lower half: 12-bit relief in big-endian RG, dedicated coating in B.
  for (let i = 0; i < surface.length; i++) {
    const p = printed.length + i * 4;
    pixels.writeUInt16BE(Math.round(surface[i] * 4095), p);
    pixels[p + 2] = Math.round(mask[i] * 255);
    pixels[p + 3] = 255;
  }
  return pixels;
}

async function decode(input) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

async function verifyPair({ id, width, height, printed, surface }, mask, paper, material) {
  const [front, atlas] = await Promise.all([decode(paper), decode(material)]);
  assert.equal(front.width, width, id);
  assert.equal(front.height, height, id);
  assert.equal(atlas.width, width, id);
  assert.equal(atlas.height, height * 2, id);
  const pixels = atlas.data;
  for (let i = 0; i < width * height; i++) {
    const p = 4 * i, q = printed.length + p;
    if (front.data[p + 3] !== printed[p + 3]) throw new Error(`${id}: paper alpha changed at ${i}`);
    // WebP may discard RGB under fully transparent paper. Restore it before checking the print.
    if (!pixels[p + 3]) pixels.fill(255, p, p + 3);
    const relief = (pixels[q] << 8) | pixels[q + 1];
    if (pixels[q + 3] !== 255 || relief !== Math.round(surface[i] * 4095) ||
        pixels[q + 2] !== Math.round(mask[i] * 255)) {
      throw new Error(`${id}: material data changed at ${i}`);
    }
  }
  assert.ok(pixels.subarray(0, printed.length).equals(Buffer.from(printed)), `${id}: print changed`);
}

export async function* stickerImages() {
  for (const { id, name, height } of STICKER_PRINTS) {
    const input = originals[id];
    const bytes = Buffer.isBuffer(input) ? input : await readFile(input);
    const sample = materials.prepare(id, await decode(bytes), undefined, false);
    assert.equal(sample.width, 400, id);
    assert.equal(sample.height, height, id);
    const raw = { width: sample.width, height, channels: 4 };
    const mask = id === "koala" || id === "otter" ? sample.spot : sample.ink;
    const [paper, material] = await Promise.all([
      sharp(Buffer.from(materials.render(sample, "paper")), { raw })
        .webp({ quality: 95, alphaQuality: 100, smartSubsample: true, effort: 6 }).toBuffer(),
      sharp(packMaterial(sample, mask), { raw: { ...raw, height: 2 * height } })
        .webp({ lossless: true, effort: 6 }).toBuffer(),
    ]);
    await verifyPair(sample, mask, paper, material);
    yield { name, inputBytes: bytes.length, paper, material };
  }
}
