'use strict';
// Two invented gel photos, drawn by the program: PCR products on agarose, and a Coomassie gel photographed with a phone.
globalThis.Example = {
  random(seed) { return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; },
  // bands: per lane a list of [height 0-1, strength]; put(x, y, amount) receives the amount of stain per place, both 0-1.
  stain(lanes, first, pitch, wide, thick, x, y) {
    const k = Math.round((x - first) / pitch);
    if (k < 0 || k >= lanes.length) return 0;
    const u = Math.abs(x - first - k * pitch) / (wide / 2);
    if (u > 1.25) return 0;
    const side = 1 / (1 + Math.exp((u - 1) * 28));
    let t = 0;
    for (const [at, strong, fat = 1] of lanes[k]) { const d = (y - at - 0.006 * u * u) / (thick * fat); t += strong * Math.exp(-d * d); }
    return t * side;
  },
  dnaAt: (bp) => 0.93 - 0.78 * (Math.log(bp / 180) / Math.log(12000 / 180)) ** 0.8,
  proteinAt: (kda) => 0.95 - 0.84 * (Math.log(kda / 8.5) / Math.log(300 / 8.5)) ** 0.9,
  agarose() {
    const w = 1200, h = 860, data = new Uint16Array(w * h), rnd = Example.random(7), at = Example.dnaAt, L = Ladders.gr1k;
    const lanes = [L.sizes.map((s) => [at(s), L.bright.includes(s) ? 0.62 : 0.3]), [[at(1480), 0.85, 1.3]], [[at(1480), 0.6, 1.2]], [[at(1480), 0.22], [at(620), 0.5]], [], [[at(1480), 0.7, 1.2], [at(620), 0.4]], [[at(1480), 0.75, 1.3]], L.sizes.map((s) => [at(s), L.bright.includes(s) ? 0.62 : 0.3])];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x / w, v = y / h, glow = 0.13 + 0.09 * u - 0.05 * (v - 0.4) ** 2 + 0.04 * v, inWell = Math.abs(v - 0.06) < 0.012 && Math.abs(((u - 0.1) / 0.114 + 0.5) % 1 - 0.5) < 0.36 ? -0.05 : 0;
      data[y * w + x] = Math.min(4095, 4095 * Math.max(0, glow + inWell + 0.8 * Example.stain(lanes, 0.1, 0.114, 0.082, 0.0085, u, v) + (rnd() + rnd() - 1) * 0.014)) * 12;
    }
    return { w, h, channels: 1, data, bits: 16, float: false };
  },
  protein() {
    const w = 1300, h = 1000, data = new Uint8Array(w * h * 3), rnd = Example.random(21), at = Example.proteinAt, L = Ladders.prplus, c = Math.cos(0.045), s = Math.sin(0.045), dirt = Array.from({ length: 34 }, () => [0.06 + rnd() * 0.88, 0.08 + rnd() * 0.84, 0.03 + rnd() * 0.12]);
    const extract = (k) => dirt.map(([y, a, b]) => [y, b * k * (0.5 + a)]), lanes = [L.sizes.map((z) => [at(z), L.bright.includes(z) ? 0.75 : 0.5, 1.2]), extract(1), [...extract(1.05), [at(29), 1.5, 1.7]], [...extract(0.4), [at(29), 0.35]], [...extract(0.15), [at(29), 0.1]], [...extract(0.05), [at(29), 1.1, 1.4]], [[at(29), 1.35, 1.6]], [[at(29), 0.6, 1.1]], [[at(29), 0.2]]];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const X = x - w / 2, Y = y - h / 2, u = (X * c + Y * s) / 1040 + 0.5, v = (-X * s + Y * c) / 780 + 0.5, lamp = 1 - 0.32 * ((x / w - 0.35) ** 2 + (y / h - 0.4) ** 2) * 2, noise = (rnd() + rnd() - 1) * 0.02, i = (y * w + x) * 3;
      const inside = u > 0 && u < 1 && v > 0 && v < 1, amount = inside ? 0.1 + 0.9 * Example.stain(lanes, 0.09, 0.103, 0.082, 0.0075, u, v) : 0;
      data[i] = 255 * Math.min(1, Math.max(0, 0.9 * lamp * 10 ** (-0.95 * amount) + noise)); data[i + 1] = 255 * Math.min(1, Math.max(0, 0.88 * lamp * 10 ** (-0.62 * amount) + noise)); data[i + 2] = 255 * Math.min(1, Math.max(0, 0.76 * lamp * 10 ** (-0.13 * amount) + noise));
    }
    // the frame around this gel, turned as the gel is in the photo
    const corner = (a, b) => [w / 2 + a * 1040 * c - b * 780 * s, h / 2 + a * 1040 * s + b * 780 * c];
    return { w, h, channels: 3, data, bits: 8, float: false, quad: [corner(-0.49, -0.485), corner(0.49, -0.485), corner(0.49, 0.485), corner(-0.49, 0.485)] };
  },
};
