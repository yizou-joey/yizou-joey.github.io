import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import sharp from "sharp";
import publications from "../../contents/publications.js";

const directory = new URL("../../assets/original-images/files/publication-pencil/", import.meta.url);
const source = (key) => fileURLToPath(new URL(`${key}.png`, directory));
const resolution = 12; // samples per CSS pixel at the 50 × 10 reference size

// Each knot is [distance, value, slope]. Keep approved paths independent of list order.
const originals = {
  dodgeui: {
    seed: 233, tips: [1.85, 3.05],
    path: [[0, -.31, .148], [10.1, .81, 0], [31.6, -.79, 0], [44.5, .16, .14]],
    pressure: [[0, .89, .015], [9.1, 1.018, 0], [22, .994, 0], [29.9, 1.028, 0], [38, .903, -.014], [44.5, .813, -.019]],
  },
  "contextual-recovery": {
    seed: 72, tips: [1.5, 2.45],
    path: [[0, -.13, .133], [13.35, .85, 0], [34.2, -.84, 0], [44.5, .19, .138]],
    pressure: [[0, .95, .012], [6.7, 1.035, 0], [16, 1.005, 0], [24.4, 1.04, 0], [34, .916, -.016], [44.5, .787, -.016]],
  },
};

function recipe(key) {
  if (Object.hasOwn(originals, key)) return originals[key];
  const bytes = createHash("sha256").update(key).digest();
  const mix = (i, a, b) => a + (b - a) * bytes[i] / 255;
  return {
    seed: bytes.readUInt32BE(), tips: [mix(4, 1.5, 1.85), mix(5, 2.45, 3.05)],
    path: originals.dodgeui.path.map((knot, i) => knot.map((v, j) =>
      mix(6 + i * 3 + j, v, originals["contextual-recovery"].path[i][j]))),
    pressure: originals.dodgeui.pressure,
  };
}

function hermite(knots, x) {
  const i = knots.findIndex(([end], i) => i > 0 && end >= x);
  const [a, u, p] = knots[i - 1], [b, v, q] = knots[i];
  const span = b - a, t = (x - a) / span;
  return u + (v - u) * t * t * (3 - 2 * t) + span * t * (1 - t) * ((1 - t) * p - t * q);
}

const clamp = (t) => Math.max(0, Math.min(1, t));
const smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
const contact = (x, [left, right]) => 1 - (1 - clamp(Math.min(x / left, (44.5 - x) / right))) ** 1.55;

function noise(x, seed) {
  const value = (i) => {
    let v = Math.imul(i + seed, 0x45d9f3b);
    v = Math.imul(v ^ (v >>> 16), 0x45d9f3b);
    return ((v ^ (v >>> 16)) >>> 0) / 2147483648 - 1;
  };
  const i = Math.floor(x);
  return value(i) + (value(i + 1) - value(i)) * smooth(x - i);
}

function points({ path, pressure, seed, tips }) {
  return Array.from({ length: 179 }, (_, i) => {
    const x = i / 4;
    const drift = .027 * noise(x / 3.7, seed + 93) + .012 * noise(x / 1.1, seed + 314);
    const relief = x < 22 ? .10 : .064;
    const weight = 1 + (hermite(pressure, x) - 1) * .565;
    return [(x - 22.5) * resolution, hermite(path, x) * resolution,
      weight * ((1 + drift) * (1 - relief * (1 - contact(x, tips))))];
  });
}

// Remove the pigment shader's white matte and taper the edges without moving grains.
async function saveStroke(png, { path, seed, tips }, file) {
  const { data, info: { width, height } } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const depth = (255 - data[i] * .213 - data[i + 1] * .715 - data[i + 2] * .072) / 218;
    const x = (i / 4 % width + .5) / resolution - 2.5;
    const y = (Math.floor(i / 4 / width) + .5) / resolution - 5;
    const dy = y - hermite(path, Math.max(0, Math.min(x, 44.5)));
    const edge = seed + (dy < 0 ? 141 : 703);
    const tooth = noise(x / 2.35, edge) * .62 + noise(x / .68, edge + 70) * .38;
    const tip = contact(x, tips);
    const radius = .15 + (.622 + tooth * .13) * tip;
    const rim = smooth((Math.abs(dy) - .24) / .48);
    const tilt = (x < 22 ? -.13 : .13) * (1 - tip);
    const coverage = Math.min(1, 1 - rim * (.14 - .34 * tooth)) * smooth((radius + .14 - Math.abs(dy - tilt)) / .27);
    data[i + 3] = Math.min(255, Math.round(data[i + 3] * Math.max(0, depth) ** .78 * coverage));
    data.fill(0, i, i + 3);
  }
  await sharp(data, { raw: { width, height, channels: 4 } }).toColourspace("b-w")
    .png({ compressionLevel: 9 }).toFile(file);
}

async function syncStyles(keys) {
  const file = new URL("../../css/styles.css", import.meta.url);
  const css = await readFile(file, "utf8");
  const block = /(\/\* Begin publication pencils: npm run generate:pencils \*\/)[\s\S]*?(\/\* End publication pencils \*\/)/;
  if (!block.test(css)) throw new Error("Missing publication pencil markers in css/styles.css");
  const rules = [...keys].map((key) => `.publication-authors-serif[data-pencil="${key}"] {
  --pencil-light: url("/files/generated/publication-pencil/${key}-light.png");
  --pencil-dark: url("/files/generated/publication-pencil/${key}-dark.png");
}`).join("\n\n");
  const updated = css.replace(block, `$1\n${rules}\n$2`);
  if (updated !== css) await writeFile(file, updated);
}

async function drawPencils(pending) {
  await mkdir(directory, { recursive: true });
  const bundle = await readFile(new URL(import.meta.resolve("p5.brush/standalone")), "base64");
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  try {
    const page = await browser.newPage();
    const draw = await page.evaluateHandle(async ({ bundle, resolution }) => {
      const brush = await import(`data:text/javascript;base64,${bundle}`);
      const canvas = brush.createCanvas(50 * resolution, 10 * resolution, { pixelDensity: 1 });
      const gl = canvas.getContext("webgl2");
      brush.add("taper", {
        type: "default", weight: .245, scatter: .756, sharpness: .884, grain: .9,
        opacity: 34, spacing: .00515, noise: .12, pressure: { curve: [.15, .2], min_max: [1.061, .984] },
      });
      brush.scaleBrushes(6.1);
      return ({ seed, points }) => {
        brush.clear();
        brush.seed(seed);
        brush.noiseSeed(seed);
        brush.noField();
        brush.noFill();
        brush.noHatch();
        brush.set("taper", "#29251F", 1.86);
        brush.spline(points, 0);
        brush.render();
        gl.finish();
        if (gl.getError() !== gl.NO_ERROR) throw new Error("WebGL failed to render the pencil.");
        return canvas.toDataURL().split(",")[1];
      };
    }, { bundle, resolution });
    for (const key of pending) {
      const stroke = recipe(key);
      const image = await draw.evaluate((render, input) => render(input), { seed: stroke.seed, points: points(stroke) });
      await saveStroke(Buffer.from(image, "base64"), stroke, source(key));
      console.log(`Wrote ${key}.png (seed ${stroke.seed})`);
    }
  } finally {
    await browser.close();
  }
}

const keys = new Set(publications.map((entry) => entry.authorPencil).filter(Boolean));
const requested = process.argv.slice(2);
for (const key of [...keys, ...requested]) {
  if (!keys.has(key) || !/^[a-z0-9-]+$/.test(key)) throw new Error(`Unknown publication pencil: ${key}`);
}
const pending = requested.length ? [...new Set(requested)] : [...keys].filter((key) => !existsSync(source(key)));
if (pending.length) await drawPencils(pending);
await syncStyles(keys);
