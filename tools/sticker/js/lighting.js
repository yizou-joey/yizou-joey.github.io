// Runtime shading has no dependency on the workshop's image processing or sources.
globalThis.Sticker = globalThis.Sticker || {};
Sticker.createLighting = function createLighting() {
  "use strict";
  const { Math } = globalThis;
  const defaults = { x: -45, y: -55, depth: 100, roughness: 35, shine: 100, grain: 32 };
  const clamp = (v) => Math.max(0, Math.min(1, v));

  // Recreate the same paper locally instead of transmitting random grain.
  // This fixed 1.1px Gaussian has nine taps. Pad each line once to keep
  // bounds checks out of the inner loop; match core.blur's rounding order.
  const kernel = Array.from({ length: 9 }, (_, i) => Math.exp(-((i - 4) ** 2) / (2 * 1.1 * 1.1)));
  const sum = kernel.reduce((a, b) => a + b);
  const [a, b, c, d, e] = kernel.map(weight => weight / sum);
  function fibres(width, height) {
    const noise = new Float32Array(width * height);
    let seed = 341;
    for (let i = 0; i < noise.length; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      noise[i] = seed / 2147483648 - 1;
    }
    const fibre = new Float32Array(noise.length);
    const row = new Float32Array(Math.max(width, height) + 8);
    function smooth(data, start, size, stride) {
      row.fill(data[start], 0, 4);
      for (let i = 0; i < size; i++) row[i + 4] = data[start + i * stride];
      row.fill(row[size + 3], size + 4, size + 8);
      for (let i = 0; i < size; i++) {
        fibre[start + i * stride] = row[i] * a + row[i + 1] * b + row[i + 2] * c + row[i + 3] * d
          + row[i + 4] * e + row[i + 5] * d + row[i + 6] * c + row[i + 7] * b + row[i + 8] * a;
      }
    }
    for (let y = 0; y < height; y++) smooth(noise, y * width, width, 1);
    for (let x = 0; x < width; x++) smooth(fibre, x, height, width);
    for (let i = 0; i < noise.length; i++) {
      noise[i] = noise[i] * 0.5 + fibre[i] + 0.35 * (fibre[i - 2] || 0);
    }
    return noise;
  }

  // Approximate a studio softbox with a broad band and two narrower strips.
  function strip(position, spread) {
    const t = clamp(1 - Math.abs(position) / spread);
    return t * t * (3 - 2 * t);
  }

  function render(sample, finish, settings = defaults, view = "print", result) {
    const { width, height, printed, surface, noise, ink, spot, id } = sample;
    if (finish === "original") return sample.original;
    result ??= new Uint8ClampedArray(printed.length);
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
        result[p + 3] = alpha;
        if (!alpha) continue;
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
  return { render, fibres, defaults };
};
