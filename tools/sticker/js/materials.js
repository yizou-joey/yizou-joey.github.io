// Pure pixel operations shared by the offline worker and the interactive inspector.
Sticker.createMaterials = function createMaterials(core) {
  "use strict";
  const { Math } = globalThis;
  const defaults = { x: -45, y: -55, depth: 100, roughness: 35, shine: 100, grain: 32 };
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
    const noise = new Float32Array(size);
    // Seeded fibres keep comparisons stable as the light moves.
    let seed = 341;
    for (let i = 0; i < size; i++) {
      const p = i * 4, r = art[p], g = art[p + 1], b = art[p + 2], a = art[p + 3] / 255;
      ink[i] = a * clamp((255 - Math.min(r, g, b)) / 80);
      spot[i] = ink[i] * coating(id, i % width, Math.floor(i / width), r, g, b);
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      noise[i] = seed / 2147483648 - 1;
    }
    // Distance to the nearest unprinted pixel rounds the shoulders of the raised ink.
    // The paper edge is independent of both height fields.
    const d = core.distance(Uint8Array.from(ink, v => +(v > 0.5)), width, height, false);
    const dome = core.blur(Float32Array.from(d, v => {
      const t = clamp(Math.sqrt(v) / 12);
      return Math.sqrt(t * (2 - t));
    }), width, height, 1.35);
    const fibre = core.blur(noise, width, height, 1.1);
    const surface = new Float32Array(size);
    for (let i = 0; i < size; i++) {
      surface[i] = 0.32 * heights[i] + 0.68 * dome[i];
      noise[i] = noise[i] * 0.5 + fibre[i] + 0.35 * (fibre[i - 2] || 0);
    }
    return {
      id, width, height, printed, ink, spot, noise, surface, original
    };
  }

  // Approximate a studio softbox with a broad band and two narrower strips.
  function strip(position, spread) {
    const t = clamp(1 - Math.abs(position) / spread);
    return t * t * (3 - 2 * t);
  }

  function render(sample, finish, settings = defaults, view = "print") {
    const { width, height, printed, surface, noise, ink, spot, id } = sample;
    if (finish === "original") return sample.original;
    const result = new Uint8ClampedArray(printed.length);
    const special = finish === "special", metal = special && (id === "vr" || id === "bridge");
    const ceramic = special && id === "rooster", lens = special && id === "koala";
    const pearl = special && id === "otter";
    const paper = finish === "paper";
    const rough = settings.roughness / 100, strength = settings.shine / 100;
    const slope = settings.depth / 100 * (ceramic ? 6.5 : 3.8);
    const lx = settings.x / 100, ly = settings.y / 100;
    const grazing = settings.grazing || 0;
    const light = 1 / Math.sqrt(1 + lx * lx + ly * ly);
    const band = 0.67 + lx * 0.42 + ly * 0.12;
    for (let y = 0; y < height; y++) {
      const v = y / height;
      for (let x = 0; x < width; x++) {
        const i = y * width + x, p = i * 4;
        const alpha = printed[p + 3];
        if (!alpha) continue;
        result[p + 3] = alpha;
        const u = x / width;
        const mask = paper ? 0 : (metal || ceramic) ? ink[i] : spot[i];
        const grain = settings.grain / 100 * (1 - mask);
        // Alpha only covers the paper interior, well inside the transparent padding.
        const nx = (surface[i - 1] - surface[i + 1]) * slope + noise[i - 1] * grain * 0.16;
        const ny = (surface[i - width] - surface[i + width]) * slope + noise[i - width] * grain * 0.16;
        const nz = 1 / Math.sqrt(1 + nx * nx + ny * ny);
        if (view === "normal") {
          result[p] = 127.5 * (1 + nx * nz);
          result[p + 1] = 127.5 * (1 - ny * nz);
          result[p + 2] = 127.5 * (1 + nz);
          continue;
        }
        if (view === "height" || view === "mask") {
          result[p] = result[p + 1] = result[p + 2] = 255 * (view === "mask" ? mask : surface[i]);
          continue;
        }
        const diffuse = (1 + nx * lx + ny * ly) * nz * light - light;
        const shade = diffuse * (paper ? 95 : 78) + grain * (noise[i] * 27 - 11);
        let red = printed[p] + shade, green = printed[p + 1] + shade, blue = printed[p + 2] + shade;
        if (mask > 0) {
          const dx = nx * nz, dy = ny * nz;
          const t = u + (v - 0.5) * 0.47 + dx * 0.34 + dy * 0.19 - band;
          const spread = 0.055 + rough * 0.23;
          const reflection = strip(t, spread) + strip(t - 0.14, spread * 0.26) * 0.62
            + strip(t + 0.33, spread * 0.65) * 0.38;
          const shine = strength * (1 - rough * 0.6);
          if (metal) {
            const silver = id === "bridge";
            const brushed = silver ? noise[y * sample.width + 42] * 16 : 0;
            // Keep the thinnest cables legible even when the reflection crosses them.
            const value = Math.min(silver ? 0.5 + 0.42 * surface[i] : 0.95, 0.42 + diffuse * 0.43 + brushed / 255 + shine *
              (reflection * 0.65 + 0.12 * Math.sin(27 * t) - 0.19 * strip(t + 0.1, 0.07)));
            red += mask * ((silver ? value * 245 : 10 + value * value * 150) - red);
            green += mask * ((silver ? value * 252 : 8 + value * value * 175) - green);
            blue += mask * ((silver ? value * 263 : 56 + value * 206) - blue);
          } else {
            const specular = ceramic
              ? strip(Math.hypot(dx - lx * 0.5, dy - ly * 0.5), 0.16 + rough * 0.42) + reflection * 0.35
              : reflection;
            const shineMix = clamp(specular * shine * mask * (ceramic ? 1.2 : 0.85));
            if (lens || pearl) {
              const shift = mask * shine * (lens ? 1 : 1.25);
              const phase = 13 * t + 4 * v;
              red += shift * (76 + 78 * Math.cos(phase));
              green += shift * (54 * Math.cos(phase + 2.1) - 12);
              blue += shift * (64 + 64 * Math.cos(phase - 2.1));
            }
            red += (255 - red) * shineMix;
            green += (255 - green) * shineMix;
            blue += (255 - blue) * shineMix;
          }
        }
        if (grazing) {
          const sheen = grazing * (0.08 + 0.14 * mask + 0.2 * (1 - nz));
          red += (255 - red) * sheen;
          green += (255 - green) * sheen;
          blue += (255 - blue) * sheen;
        }
        result[p] = red;
        result[p + 1] = green;
        result[p + 2] = blue;
      }
    }
    return result;
  }
  return { prepare, render, reduce, defaults };
};
