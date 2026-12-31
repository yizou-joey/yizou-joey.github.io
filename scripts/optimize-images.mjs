import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { stickerImages } from "./sticker-images.mjs";

const root = process.cwd();
const sourceRoot = path.join(root, "assets/original-images/files");
const outputRoot = path.join(root, "public/files/generated");

const source = (...parts) => path.join(sourceRoot, ...parts);
const output = (...parts) => path.join(outputRoot, ...parts);

const ensureParentDir = async (filePath) => {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
};

const getSize = async (filePath) => {
  const stat = await fs.stat(filePath);
  return stat.size;
};

const imagePipeline = (input, { width, format, options = {} }) => {
  let image = sharp(input, { animated: false, limitInputPixels: false }).rotate();
  if (width) {
    image = image.resize({ width, withoutEnlargement: true });
  }

  if (format === "avif") {
    image = image.avif({ quality: 58, effort: 7, ...options });
  } else if (format === "webp") {
    image = image.webp({ quality: 78, effort: 5, ...options });
  } else if (format === "jpeg") {
    image = image.flatten({ background: "#fdfdfc" }).jpeg({
      quality: 82,
      mozjpeg: true,
      ...options,
    });
  } else if (format === "png") {
    image = image.png({ compressionLevel: 9, effort: 8, ...options });
  } else {
    throw new Error(`Unsupported format: ${format}`);
  }
  return image;
};

const rows = [];
const writeImage = async (outputPath, write, inputBytes) => {
  await ensureParentDir(outputPath);
  // Keep live preview URLs readable while a production check regenerates them.
  const temporaryPath = `${outputPath}.${randomUUID()}.tmp`;
  try {
    await write(temporaryPath);
    await fs.rename(temporaryPath, outputPath);
  } finally {
    await fs.rm(temporaryPath, { force: true });
  }
  rows.push({ output: path.relative(root, outputPath), outputBytes: await getSize(outputPath), inputBytes });
};

const tasks = [
  ...["dodgeui", "contextual-recovery"].map((name) => ({
    name: `${name} project preview`,
    input: source("projects", `${name}.png`),
    outputs: [
      { path: output("projects", `${name}.webp`), width: 960, format: "webp" },
    ],
  })),
  {
    name: "publications visual",
    input: source("visual.svg"),
    outputs: [
      { path: output("visual-960.avif"), width: 960, format: "avif" },
      { path: output("visual-960.webp"), width: 960, format: "webp" },
      { path: output("visual-960.jpg"), width: 960, format: "jpeg" },
      { path: output("visual-1672.avif"), width: 1672, format: "avif" },
      { path: output("visual-1672.webp"), width: 1672, format: "webp" },
      { path: output("visual-1672.jpg"), width: 1672, format: "jpeg" },
    ],
  },
  {
    name: "profile portrait",
    input: source("about-profile.jpg"),
    outputs: [
      { path: output("about-profile-400.avif"), width: 400, format: "avif" },
      { path: output("about-profile-512.avif"), width: 512, format: "avif" },
      { path: output("about-profile-400.jpg"), width: 400, format: "jpeg" },
    ],
  },
  {
    name: "halftone colophon",
    input: source("halftone_transparent.png"),
    outputs: [
      { path: output("halftone-colophon.webp"), width: 160, format: "webp" },
      { path: output("halftone-colophon.png"), width: 400, format: "png" },
    ],
  },
  {
    name: "SCUT logo",
    input: source("logos", "SCUT Logo Only.png"),
    outputs: [
      { path: output("logos/scut-logo-only.webp"), width: 160, format: "webp" },
    ],
  },
];

if (!process.argv.includes("--stickers")) {
  for (const task of tasks) {
    const inputBytes = await getSize(task.input);
    for (const target of task.outputs) {
      const image = imagePipeline(task.input, target);
      await writeImage(target.path, (file) => image.toFile(file), inputBytes);
    }
  }
}

for await (const { src, materialSrc, inputBytes, paper, material } of stickerImages()) {
  await writeImage(path.join(root, "public", src), (file) => fs.writeFile(file, paper), inputBytes);
  await writeImage(path.join(root, "public", materialSrc), (file) => fs.writeFile(file, material));
}

const formatKb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

console.log("Optimized images:");
for (const { output, outputBytes, inputBytes } of rows) {
  const comparison = inputBytes
    ? ` (${Math.round((1 - outputBytes / inputBytes) * 100)}% smaller vs ${formatKb(inputBytes)})`
    : "";
  console.log(`- ${output}: ${formatKb(outputBytes)}${comparison}`);
}
