import { crc32, deflateSync } from "node:zlib";
import sharp from "sharp";

function uint32(value) {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32BE(value);
  return bytes;
}

function chunk(type, bytes = Buffer.alloc(0)) {
  const data = Buffer.concat([Buffer.from(type), bytes]);
  return Buffer.concat([uint32(bytes.length), data, uint32(crc32(data))]);
}

// Palette index = original alpha. Avoid quantization and compress the grain once;
// the two PNGs differ only in their 256-entry RGB palette.
export async function pencilImages(input) {
  const { data, info: { width, height } } = await sharp(input).extractChannel("alpha")
    .raw().toBuffer({ resolveWithObject: true });
  const rows = Buffer.alloc((width + 1) * height); // PNG filter 0 before each row
  for (let y = 0; y < height; y++) {
    data.copy(rows, y * (width + 1) + 1, y * width, (y + 1) * width);
  }
  const header = chunk("IHDR", Buffer.concat([uint32(width), uint32(height), Buffer.from([8, 3, 0, 0, 0])]));
  const alpha = chunk("tRNS", Buffer.from(Array.from({ length: 256 }, (_, i) => i)));
  const pixels = chunk("IDAT", deflateSync(rows, { level: 9 }));
  const tint = (rgb) => Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"), header,
    chunk("PLTE", Buffer.alloc(256 * 3).fill(Buffer.from(rgb, "hex"), 3)),
    alpha, pixels, chunk("IEND"),
  ]);
  return { light: tint("867f77"), dark: tint("766f67") };
}
