// Pure pixel operations shared by the offline worker and the interactive inspector.
Sticker.createMaterials = function createMaterials(core, lighting) {
  "use strict";
  const { Math } = globalThis;
  lighting ||= Sticker.createLighting();
  const clamp = (v) => Math.max(0, Math.min(1, v));

  // The masks use the unlit artwork, in the workshop's 400px padded coordinate system.
  // For example the white glints painted on both headsets stay visible through the varnish.
  function coating(id, x, y, r, g, b) {
    switch (id) {
      case "koala": return +(y > 122 && y < 184 && x > 103 && x < 295 && b > r + 36 && g > 65);
      case "otter": return +(g > r + 48 && g > b + 8);
      case "vr": return +(y > 70 && y < 130);
      case "rooster": return +(r > b + 60 && r > 150);
      case "bridge": return +(x > 175 && x < 285);
    }
  }

  // Integrate the complete source footprint. A bilinear sample can miss a thin
  // bridge cable entirely when reducing a 1024px illustration to 320px.
  function reduce(source, width = 320) {
    const height = Math.round(source.height * width / source.width);
    const sx = source.width / width, sy = source.height / height;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const left = x * sx, top = y * sy, right = Math.min((x + 1) * sx, source.width);
        const bottom = Math.min((y + 1) * sy, source.height);
        let r = 0, g = 0, b = 0, alpha = 0;
        for (let j = Math.floor(top); j < bottom; j++) {
          const dy = Math.min(bottom, j + 1) - Math.max(top, j);
          for (let k = Math.floor(left); k < right; k++) {
            const dx = Math.min(right, k + 1) - Math.max(left, k);
            const p = (j * source.width + k) * 4;
            const a = source.data[p + 3] * dx * dy;
            alpha += a;
            r += source.data[p] * a;
            g += source.data[p + 1] * a;
            b += source.data[p + 2] * a;
          }
        }
        if (!alpha) continue;
        const offset = (y * width + x) * 4;
        data[offset] = r / alpha;
        data[offset + 1] = g / alpha;
        data[offset + 2] = b / alpha;
        data[offset + 3] = alpha / (sx * sy);
      }
    }
    return { data, width, height };
  }

  function prepare(id, source, cleanSource, includeOriginal = true) {
    const options = core.recipe({ recolor: id === "bridge" ? 90 : null });
    const original = includeOriginal ? core.finish(core.prepare(source, options), options).data : null;
    const base = core.prepare(reduce(cleanSource || source), options);
    const { width, height, art, printed, heights } = base;
    const size = width * height;
    const ink = new Float32Array(size), spot = new Float32Array(size);
    for (let i = 0; i < size; i++) {
      const p = i * 4, r = art[p], g = art[p + 1], b = art[p + 2], a = art[p + 3] / 255;
      ink[i] = a * clamp((255 - Math.min(r, g, b)) / 80);
      spot[i] = ink[i] * coating(id, i % width, Math.floor(i / width), r, g, b);
    }
    // Distance to the nearest unprinted pixel rounds the shoulders of the raised ink.
    // The paper edge is independent of both height fields.
    const d = core.distance(Uint8Array.from(ink, v => +(v > 0.5)), width, height, false);
    const dome = core.blur(Float32Array.from(d, v => {
      const t = clamp(Math.sqrt(v) / 12);
      return Math.sqrt(t * (2 - t));
    }), width, height, 1.35);
    const noise = lighting.fibres(width, height);
    const surface = new Float32Array(size);
    for (let i = 0; i < size; i++) {
      surface[i] = 0.32 * heights[i] + 0.68 * dome[i];
    }
    return {
      id, width, height, printed, ink, spot, noise, surface, original
    };
  }

  return { prepare, reduce, ...lighting };
};
