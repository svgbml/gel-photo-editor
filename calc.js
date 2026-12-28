'use strict';
// All picture work, without anything from the screen, so that test.js can run it.
// A picture is { w, h, ch: 1 or 3, data: Float32Array with 0 (black) to 1 (white) }.
// Places on the gel are fractions of the cut-out picture (0 to 1), so they do not depend on the resolution.
const Calc = {
  sort: (a) => Float64Array.from(a).sort(),
  at: (sorted, p) => sorted[Math.max(0, Math.min(sorted.length - 1, Math.floor(p * sorted.length)))],
  clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
  smooth(a, r) {
    r = Math.round(r);
    if (r < 1) return Float64Array.from(a);
    const n = a.length, out = new Float64Array(n), sum = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + a[i];
    for (let i = 0; i < n; i++) { const p = Math.max(0, i - r), q = Math.min(n, i + r + 1); out[i] = (sum[q] - sum[p]) / (q - p); }
    return out;
  },

  // ---------- opening ----------
  // Raw numbers from a file to 0..1. Files with more than 8 bits rarely use the whole scale, so there the lowest and highest value count.
  picture({ w, h, channels, data, bits, float }) {
    let ch = channels, src = data;
    if (ch === 3) {
      let grey = true;
      for (let i = 0; grey && i < data.length; i += 3) grey = data[i] === data[i + 1] && data[i] === data[i + 2];
      if (grey) { ch = 1; src = new Float32Array(w * h); for (let i = 0; i < src.length; i++) src[i] = data[i * 3]; }
    }
    let lo = 0, hi = 255;
    if (bits !== 8 || float) { lo = Infinity; hi = -Infinity; for (const v of src) { if (v < lo) lo = v; if (v > hi) hi = v; } if (!(hi > lo)) hi = lo + 1; }
    const out = new Float32Array(src.length), k = 1 / (hi - lo);
    for (let i = 0; i < out.length; i++) out[i] = (src[i] - lo) * k;
    return { w, h, ch, data: out, lo, hi, bits, top: float ? null : 2 ** bits - 1 };
  },

  // ---------- turning, straightening and cutting ----------
  turn(pic, quarters, flip) {
    const { w, h, ch, data } = pic, q = ((quarters % 4) + 4) % 4;
    if (!q && !flip) return pic;
    const W = q % 2 ? h : w, H = q % 2 ? w : h, out = new Float32Array(data.length);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = flip ? W - 1 - x : x;
      const [sx, sy] = q === 0 ? [u, y] : q === 1 ? [y, h - 1 - u] : q === 2 ? [w - 1 - u, h - 1 - y] : [w - 1 - y, u];
      for (let c = 0; c < ch; c++) out[(y * W + x) * ch + c] = data[(sy * w + sx) * ch + c];
    }
    return { ...pic, w: W, h: H, data: out };
  },
  // Four corners (top left, top right, bottom right, bottom left) to a function from the unit square to the picture.
  // For a rectangle this is only moving, turning and scaling; for another shape it also corrects a slanted camera.
  project([[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
    const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3, dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, d = dx1 * dy2 - dx2 * dy1;
    const g = (sx * dy2 - dx2 * sy) / d, k = (dx1 * sy - sx * dy1) / d;
    const a = x1 - x0 + g * x1, b = x3 - x0 + k * x3, e = y1 - y0 + g * y1, f = y3 - y0 + k * y3;
    const to = (u, v) => { const z = g * u + k * v + 1; return [(a * u + b * v + x0) / z, (e * u + f * v + y0) / z]; };
    to.back = (x, y) => { // solves the same two equations for u and v
      const A = a - g * x, B = b - k * x, C = x - x0, D = e - g * y, E = f - k * y, F = y - y0, n = A * E - B * D;
      return [(C * E - B * F) / n, (A * F - C * D) / n];
    };
    return to;
  },
  // A frame is usable if its corners go round in the right order and it is not folded.
  convex(q) { return q.every((p, i) => { const a = q[(i + 1) % 4], b = q[(i + 2) % 4]; return (a[0] - p[0]) * (b[1] - a[1]) - (a[1] - p[1]) * (b[0] - a[0]) > 1; }); },
  frameSize(q) {
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    return [Math.max(1, Math.round((d(q[0], q[1]) + d(q[3], q[2])) / 2)), Math.max(1, Math.round((d(q[0], q[3]) + d(q[1], q[2])) / 2))];
  },
  // Cuts the frame out. most: the longest side of the result; pixels are averaged when it has to become smaller.
  cut(pic, quad, most = Infinity) {
    const [fw, fh] = Calc.frameSize(quad), k = Math.min(1, most / Math.max(fw, fh)), w = Math.max(1, Math.round(fw * k)), h = Math.max(1, Math.round(fh * k));
    const { ch, data } = pic, to = Calc.project(quad), out = new Float32Array(w * h * ch), n = Math.min(4, Math.ceil(1 / k - 0.01)), X = pic.w - 1, Y = pic.h - 1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let s = 0; s < n * n; s++) {
      const [px, py] = to((x + ((s % n) + 0.5) / n) / w, (y + (Math.floor(s / n) + 0.5) / n) / h);
      const cx = Calc.clamp(px - 0.5, 0, X), cy = Calc.clamp(py - 0.5, 0, Y), ix = Math.min(X, Math.floor(cx + 1e-6)), iy = Math.min(Y, Math.floor(cy + 1e-6));
      const u = Math.max(0, cx - ix), v = Math.max(0, cy - iy), a = (iy * pic.w + ix) * ch, right = ix < X ? ch : 0, down = iy < Y ? pic.w * ch : 0, o = (y * w + x) * ch;
      for (let c = 0; c < ch; c++) out[o + c] += ((data[a + c] * (1 - u) + data[a + right + c] * u) * (1 - v) + (data[a + down + c] * (1 - u) + data[a + down + right + c] * u) * v) / (n * n);
    }
    return { w, h, ch, data: out };
  },
  turnPoints(q, degrees, [cx, cy]) {
    const r = degrees * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
    return q.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
  },
  grow(q, k) { const m = Calc.middle(q); return q.map(([x, y]) => [m[0] + (x - m[0]) * k, m[1] + (y - m[1]) * k]); },
  middle: (q) => [q.reduce((t, p) => t + p[0], 0) / 4, q.reduce((t, p) => t + p[1], 0) / 4],
  // How far the bands are from horizontal, in degrees, from the direction of the edges of the bands. Null if there is no clear direction.
  slant(pic) {
    const g = Calc.plane(pic, 'grey'), { w, h } = pic, bins = new Float64Array(301), mx = Math.round(w * 0.04) + 2, my = Math.round(h * 0.04) + 2;
    const b = Calc.blur(g, w, h, Math.max(1, Math.round(w / 500)), Math.max(1, Math.round(w / 160))); // wider than high, so that specks and vertical edges fade
    for (let y = my; y < h - my; y++) for (let x = mx; x < w - mx; x++) {
      const i = y * w + x, gx = b[i + 1] - b[i - 1] + (b[i + w + 1] - b[i + w - 1] + b[i - w + 1] - b[i - w - 1]) / 2, gy = b[i + w] - b[i - w] + (b[i + w + 1] - b[i - w + 1] + b[i + w - 1] - b[i - w - 1]) / 2;
      const deg = Math.atan(-gx / gy) * 180 / Math.PI;
      if (Math.abs(deg) < 15) bins[Math.round(deg * 10) + 150] += Math.min(Math.hypot(gx, gy), 0.15) ** 2;
    }
    const floor = Calc.at(Calc.sort(bins), 0.25), s = bins.map((v) => Math.max(0, v - floor)), all = s.reduce((p, q) => p + q, 0);
    if (!(all > floor * 60)) return null;
    // Bands with round ends give as much to the left as to the right, so the middle of the whole pile counts and not its highest point.
    let c = 0;
    for (let t = 0; c < 300 && (t += s[c]) < all / 2;) c++;
    for (const reach of [60, 45, 45, 45, 45]) { let m = 0, t = 0; for (let i = Math.max(0, Math.round(c - reach)); i <= Math.min(300, c + reach); i++) { m += s[i]; t += s[i] * i; } c = t / m; }
    return (c - 150) / 10;
  },
  blur(p, w, h, r, across = r) {
    const out = new Float32Array(p.length);
    for (let y = 0; y < h; y++) out.set(Calc.smooth(p.subarray(y * w, (y + 1) * w), across), y * w);
    const col = new Float32Array(h);
    for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) col[y] = out[y * w + x]; const s = Calc.smooth(col, r); for (let y = 0; y < h; y++) out[y * w + x] = s[y]; }
    return out;
  },

  // ---------- light and contrast ----------
  plane(pic, which) { // one number per pixel. which: 'grey' (weights of Rec. 601) or 'r', 'g', 'b'
    if (pic.ch === 1) return pic.data;
    const out = new Float32Array(pic.w * pic.h), d = pic.data, c = { r: 0, g: 1, b: 2 }[which];
    if (c === undefined) for (let i = 0, p = 0; i < out.length; i++, p += 3) out[i] = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
    else for (let i = 0; i < out.length; i++) out[i] = d[i * 3 + c];
    return out;
  },
  sample(a, most = 40000) { const step = Math.max(1, Math.floor(a.length / most)), out = []; for (let i = 0; i < a.length; i += step) out.push(a[i]); return Calc.sort(out); },
  // Are the bands darker than the background? Looks at which side the picture strays furthest from its middle value.
  isDark(plane) { const s = Calc.sample(plane), m = Calc.at(s, 0.5); return m - Calc.at(s, 0.01) > Calc.at(s, 0.99) - m; },
  // The colour that shows the bands best: the largest difference between bands and background, compared with the background if the bands are dark.
  bestChannel(pic, dark) {
    if (pic.ch === 1) return 'grey';
    return ['r', 'g', 'b'].map((c) => { const s = Calc.sample(Calc.plane(pic, c)), m = Calc.at(s, 0.5); return [dark ? (m - Calc.at(s, 0.01)) / Math.max(m, 0.15) : Calc.at(s, 0.995) - m, c]; }).sort((a, b) => b[0] - a[0])[0][1];
  },
  // The uneven light as a smooth curved surface with six numbers: c0 + c1x + c2y + c3x² + c4xy + c5y².
  // So few numbers cannot follow a band or a smear. Blocks with bands are left out step by step.
  light(plane, w, h, dark) {
    const N = 48, pts = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const v = [], x0 = Math.floor(i * w / N), x1 = Math.max(x0 + 1, Math.floor((i + 1) * w / N)), y0 = Math.floor(j * h / N), y1 = Math.max(y0 + 1, Math.floor((j + 1) * h / N)), s = Math.max(1, Math.floor((x1 - x0) / 6));
      for (let y = y0; y < y1; y += s) for (let x = x0; x < x1; x += s) if (y < h && x < w) v.push(plane[y * w + x]);
      if (v.length) pts.push([(i + 0.5) / N * 2 - 1, (j + 0.5) / N * 2 - 1, Calc.at(Calc.sort(v), 0.5)]);
    }
    const terms = (x, y) => [1, x, y, x * x, x * y, y * y];
    let use = pts, c = null;
    for (let round = 0; round < 12; round++) {
      const M = Array.from({ length: 6 }, () => new Float64Array(7));
      for (const [x, y, v] of use) { const t = terms(x, y); for (let i = 0; i < 6; i++) { for (let j = 0; j < 6; j++) M[i][j] += t[i] * t[j]; M[i][6] += t[i] * v; } }
      c = Calc.solve(M);
      const off = pts.map(([x, y, v]) => { const t = terms(x, y); let z = 0; for (let i = 0; i < 6; i++) z += c[i] * t[i]; return dark ? z - v : v - z; }); // positive: towards a band
      const near = Calc.at(Calc.sort(use.map((p) => Math.abs(off[pts.indexOf(p)]))), 0.5) * 1.48 + 1e-4;
      const next = pts.filter((_, i) => off[i] < 1.5 * near && off[i] > -3 * near);
      if (next.length < pts.length * 0.15) break;
      use = next;
    }
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) { const v = (y + 0.5) / h * 2 - 1, a = c[0] + c[2] * v + c[5] * v * v, b = c[1] + c[4] * v; for (let x = 0; x < w; x++) { const u = (x + 0.5) / w * 2 - 1; out[y * w + x] = a + b * u + c[3] * u * u; } }
    return out;
  },
  solve(M) {
    const n = M.length;
    for (let i = 0; i < n; i++) {
      let p = i;
      for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
      [M[i], M[p]] = [M[p], M[i]];
      const d = M[i][i] || 1e-12;
      for (let r = 0; r < n; r++) if (r !== i) { const f = M[r][i] / d; for (let k = i; k <= n; k++) M[r][k] -= f * M[i][k]; }
    }
    return M.map((r, i) => r[n] / (r[i] || 1e-12));
  },
  PAPER: 0.92, // where the background of a dark-on-light gel ends up after correcting the light; below 1, so that it does not turn blank
  // The picture after choosing the colour and correcting the light, before the contrast.
  // tone: { channel: 'colour' | 'grey' | 'r' | 'g' | 'b', flat, dark }
  base(pic, tone) {
    const { w, h } = pic, colour = tone.channel === 'colour' && pic.ch === 3;
    const planes = (colour ? ['r', 'g', 'b'] : [tone.channel === 'colour' ? 'grey' : tone.channel]).map((c) => Calc.plane(pic, c)).map((p) => {
      if (!tone.flat) return p;
      const light = Calc.light(p, w, h, tone.dark), out = new Float32Array(p.length);
      if (tone.dark) for (let i = 0; i < p.length; i++) out[i] = p[i] / Math.max(light[i], 0.04) * Calc.PAPER; // less light passes: a factor
      else { let mean = 0; for (const v of light) mean += v; mean /= light.length; for (let i = 0; i < p.length; i++) out[i] = p[i] - light[i] + mean; } // glow comes on top: a difference
      return out;
    });
    const grey = colour ? Float32Array.from(planes[0], (r, i) => 0.299 * r + 0.587 * planes[1][i] + 0.114 * planes[2][i]) : planes[0];
    return { w, h, planes, grey };
  },
  autoLevels(base, dark) {
    const s = Calc.sort(base.planes.flatMap((p) => Array.from(Calc.sample(p, 30000)))), [a, b] = dark ? [0.002, 0.995] : [0.01, 0.999];
    const black = Calc.clamp(Calc.at(s, a), 0, 0.98), white = Calc.clamp(Calc.at(s, b), black + 0.02, 1);
    return { black: Math.round(black * 1000) / 1000, white: Math.round(white * 1000) / 1000 };
  },
  // Contrast: a straight line from black to white, then the gamma, then inverting. The same for every pixel.
  paint(base, { black, white, gamma, invert }) {
    const { w, h, planes } = base, out = new Uint8ClampedArray(w * h * 4), k = 1 / Math.max(1e-6, white - black), table = new Uint8Array(4097);
    for (let i = 0; i <= 4096; i++) { const v = (i / 4096) ** (1 / gamma); table[i] = Math.round((invert ? 1 - v : v) * 255); }
    const [r, g = r, b = r] = planes, f = (v) => { v = (v - black) * k; return table[v <= 0 ? 0 : v >= 1 ? 4096 : Math.round(v * 4096)]; };
    for (let i = 0, p = 0; i < w * h; i++, p += 4) { out[p] = f(r[i]); if (g === r) out[p + 1] = out[p + 2] = out[p]; else { out[p + 1] = f(g[i]); out[p + 2] = f(b[i]); } out[p + 3] = 255; }
    return out;
  },
  // Share of the pixels that the contrast setting makes fully black or white.
  lost(base, { black, white }) {
    let lo = 0, hi = 0, n = 0;
    for (const p of base.planes) for (let i = 0; i < p.length; i += 3) { n++; if (p[i] < black) lo++; else if (p[i] > white) hi++; }
    return { black: lo / n, white: hi / n };
  },
  // Pixels that were already at the end of the scale in the photo: there the difference between strong bands is gone.
  overexposed(pic, tone) {
    const p = Calc.plane(pic, tone.channel === 'colour' ? 'grey' : tone.channel), out = new Uint8Array(p.length);
    let n = 0;
    for (let i = 0; i < p.length; i++) if (tone.dark ? p[i] <= 0.004 : p[i] >= 0.996) { out[i] = 1; n++; }
    return { mask: out, share: n / p.length };
  },

  // ---------- lanes ----------
  // Returns the middle of every lane. count: the number of lanes, or null to estimate it.
  // Every row of the picture is cut into pieces of band. Most pieces are as wide as a lane, and their middles pile up on the lanes.
  lanes(base, dark, count = null) {
    const { w, h, grey } = base, W = Math.min(w, 600), H = Math.min(h, 500), small = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let t = 0, n = 0;
      for (let j = Math.floor(y * h / H); j < Math.max(Math.floor(y * h / H) + 1, Math.floor((y + 1) * h / H)); j++) for (let i = Math.floor(x * w / W); i < Math.max(Math.floor(x * w / W) + 1, Math.floor((x + 1) * w / W)); i++) { t += grey[j * w + i]; n++; }
      small[y * W + x] = (dark ? -t : t) / n;
    }
    const col = new Float64Array(H), sharp = new Float32Array(W * H), bow = Math.round(H / 170); // what stands out from the 1/7 of the lane around it
    for (let x = 0; x < W; x++) {
      for (let y = 0; y < H; y++) col[y] = small[y * W + x];
      const wide = Calc.smooth(col, H / 14), fine = Calc.smooth(col, H / 400);
      for (let y = 0; y < H; y++) { // the highest of a few rows, so that a curved band is not cut into a left and a right half
        let top = 0;
        for (let i = Math.max(0, y - bow); i <= Math.min(H - 1, y + bow); i++) top = Math.max(top, fine[i] - wide[i]);
        sharp[y * W + x] = top;
      }
    }
    const spread = Calc.sample(sharp, 60000), limit = Math.max(0.006, Calc.at(spread, 0.6) * 3, Calc.at(spread, 0.999) * 0.05), runs = [];
    for (let y = Math.floor(H * 0.03); y < H * 0.97; y++) {
      const row = Calc.smooth(sharp.subarray(y * W, (y + 1) * W), W / 400);
      for (let x = 0, a = -1; x <= W; x++) {
        if (x < W && row[x] > limit) { if (a < 0) a = x; continue; }
        if (a < 0) continue;
        const cuts = [a]; // bands that touch: cut at a clear dip between two tops
        for (let i = a + 1, top = row[a], dip = a; i < x; i++) {
          if (row[i] < row[dip]) dip = i;
          if (row[dip] < top * 0.7 && row[i] > row[dip] * 1.43) { cuts.push(dip); top = row[i]; dip = i; }
          if (row[i] > top) { top = row[i]; dip = i; }
        }
        cuts.forEach((from, k) => {
          let l = from, r = cuts[k + 1] ?? x, top = 0;
          for (let i = l; i < r; i++) top = Math.max(top, row[i]);
          while (row[l] < top * 0.4) l++;
          while (row[r - 1] < top * 0.4) r--;
          if (r - l >= W / 80 && r - l < W / 3) runs.push({ x: (l + r) / 2, w: r - l, m: Math.sqrt(top) });
        });
        a = -1;
      }
    }
    let list = [], pitch = 0;
    if (runs.length) {
      const byWidth = [...runs].sort((p, q) => p.w - q.w), all = byWidth.reduce((t, r) => t + r.m * r.w, 0);
      let t = 0;
      const usual = byWidth.find((r) => (t += r.m * r.w) >= all * 0.5).w, pile = new Float64Array(W);
      for (const r of runs) if (r.w > usual * 0.5 && r.w < usual * 1.45) pile[Math.min(W - 1, Math.floor(r.x))] += r.m;
      const s = Calc.smooth(Calc.smooth(pile, usual * 0.12), usual * 0.12), tops = [];
      for (let x = 0; x < W; x++) if (s[x] > 0 && s[x] >= (s[x - 1] ?? 0) && s[x] > (s[x + 1] ?? 0)) tops.push({ x: x + 0.5, m: s[x] });
      tops.sort((p, q) => q.m - p.m);
      const least = (Calc.at(Calc.sort(tops.slice(0, 40).map((p) => p.m)), 0.5) || 0) * 0.12;
      for (const p of tops) if (p.m > least && list.every((q) => Math.abs(q.x - p.x) > usual * 0.85)) list.push(p);
      list.sort((p, q) => p.x - q.x);
      const gaps = list.slice(1).map((p, i) => p.x - list[i].x), near = Calc.at(Calc.sort(gaps), 0.2);
      pitch = gaps.length ? Calc.at(Calc.sort(gaps.filter((g) => g < near * 1.4)), 0.5) : usual * 1.3;
      // Two tops closer together than the lanes are, belong to one wide lane, such as a ladder with more volume.
      list = list.reduce((out, p) => { const q = out.at(-1); if (q && p.x - q.x < pitch * 0.8) out[out.length - 1] = { x: (p.x + q.x) / 2, m: Math.max(p.m, q.m) }; else out.push(p); return out; }, []);
      const typical = Calc.at(Calc.sort(list.map((p) => p.m)), 0.5); // hardly anything at the sides: a stain or the edge of the gel
      while (list.length > 1 && list[0].m < typical * 0.25) list.shift();
      while (list.length > 1 && list.at(-1).m < typical * 0.25) list.pop();
      const filled = []; // an open place of a lane or more: lanes without bands
      list.forEach((p, i) => { if (i) { const n = Math.round((p.x - list[i - 1].x) / pitch); for (let k = 1; k < n; k++) filled.push(list[i - 1].x + (p.x - list[i - 1].x) * k / n); } filled.push(p.x); });
      list = filled;
    }
    if (!count || list.length === count) return list.map((x) => x / W);
    if (!list.length) return Array.from({ length: count }, (_, i) => (i + 0.5) / count);
    // Another number was asked for: the even row with that many lanes that lies best on the pieces of band.
    let best = null;
    for (let p = W / count * 0.45; p <= W / count * 1.1; p *= 1.008) for (let o = p * 0.4; o + (count - 1) * p <= W - p * 0.4; o += Math.max(1, p / 30)) {
      let score = 0;
      for (const r of runs) { const k = Calc.clamp(Math.round((r.x - o) / p), 0, count - 1), d = Math.abs(r.x - o - k * p) / p; score += r.m * Math.max(-0.5, 1 - 3.5 * d) * (r.w < p * 1.5 ? 1 : 0); }
      if (!best || score > best.score) best = { score, p, o };
    }
    if (!best) return Array.from({ length: count }, (_, i) => (i + 0.5) / count);
    return Array.from({ length: count }, (_, k) => { const c = best.o + k * best.p, near = list.find((x) => Math.abs(x - c) < best.p * 0.3); return (near ?? c) / W; });
  },
  // Borders of a lane: halfway to its neighbours. xs: all lane middles, in any order.
  borders(xs, x) {
    const s = [...xs].sort((a, b) => a - b), i = s.indexOf(x), usual = s.length > 1 ? (s.at(-1) - s[0]) / (s.length - 1) : 0.2;
    const left = i > 0 ? (s[i - 1] + x) / 2 : x - Math.min(usual, i < s.length - 1 ? s[i + 1] - x : usual) / 2;
    const right = i < s.length - 1 ? (s[i + 1] + x) / 2 : x + Math.min(usual, i > 0 ? x - s[i - 1] : usual) / 2;
    return [Math.max(0, left), Math.min(1, right)];
  },

  // ---------- bands ----------
  profile(base, dark, [a, b]) { // from top to bottom, the mean of the middle 60% of the lane
    const { w, h, grey } = base, m = (a + b) / 2, r = (b - a) * 0.3, x0 = Calc.clamp(Math.floor((m - r) * w), 0, w - 1), x1 = Calc.clamp(Math.ceil((m + r) * w), x0 + 1, w), out = new Float64Array(h);
    for (let y = 0; y < h; y++) { let t = 0; for (let x = x0; x < x1; x++) t += grey[y * w + x]; out[y] = (dark ? -t : t) / (x1 - x0); }
    return out;
  },
  peaks(profile, least = 0.05) {
    const h = profile.length, s = Calc.smooth(Calc.smooth(profile, h / 500), h / 500), wide = Calc.smooth(s, h / 10), d = s.map((v, i) => v - wide[i]), found = [];
    const range = Calc.at(Calc.sort(s), 0.995) - Calc.at(Calc.sort(s), 0.1), noise = Calc.at(Calc.sort(s.slice(1).map((v, i) => Math.abs(v - s[i]))), 0.5);
    const floor = Math.max(range * least, noise * 4, 0.004), edge = Math.max(2, Math.round(h * 0.008));
    for (let y = edge; y < h - edge; y++) {
      if (!(s[y] >= s[y - 1] && s[y] > s[y + 1])) continue;
      let l = s[y], r = s[y]; // prominence: how deep it goes down on both sides before something higher comes
      for (let i = y; i >= 0 && s[i] <= s[y]; i--) l = Math.min(l, s[i]);
      for (let i = y; i < h && s[i] <= s[y]; i++) r = Math.min(r, s[i]);
      const rise = s[y] - Math.max(l, r);
      if (rise > floor && d[y] > 0) found.push({ y: (y + 0.5) / h, rise });
    }
    return found;
  },
  snap(profile, y, reach = 0.02) { // the top of the band nearest to a click
    const h = profile.length, near = Calc.peaks(profile, 0.01).filter((p) => Math.abs(p.y - y) <= reach).sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0];
    return near ? near.y : Calc.clamp(y, 0.5 / h, 1 - 0.5 / h);
  },
  // Which peak is which ladder band? Tries every first and last band with a range of curvatures and keeps the best fit.
  // bright: sizes that the maker loads more of. Returns [{ y, size }].
  ladder(peaks, sizes, bright = []) {
    const strong = [...peaks].sort((a, b) => b.rise - a.rise).slice(0, sizes.length + 4).sort((a, b) => a.y - b.y), n = strong.length, m = sizes.length, L = sizes.map(Math.log);
    if (n < 2 || m < 2) return [];
    const heavy = Calc.sort(strong.map((p) => p.rise)), high = (r) => heavy.filter((x) => x <= r).length / n;
    const usual = Calc.at(heavy, 0.5), left = (hits) => strong.reduce((t, p) => t + (hits.some((k) => k.y === p.y) ? 0 : 0.45 * Math.min(1, p.rise / usual)), 0); // bands without a size; faint ones hardly count
    let best = null;
    for (let i = 0; i < n - 1; i++) for (let j = n - 1; j > i; j--) for (let a = 0; a < m - 1; a++) for (let b = m - 1; b > a; b--) {
      const count = Math.min(j - i, b - a) + 1;
      if (count < Math.min(n, m) * 0.5 || (n > 2 && m > 2 && count < 3)) continue;
      const Y = strong[j].y - strong[i].y, D = L[a] - L[b];
      if (Y < 0.12) continue;
      for (let bend = -0.5; bend <= 2.6; bend += 0.1) {
        // place of a size between the two ends: small pieces run apart faster in many gels
        const place = (l) => { const u = (L[a] - l) / D; return strong[i].y + Y * (bend ? (Math.exp(bend * u) - 1) / (Math.exp(bend) - 1) : u); };
        let score = 0, last = i - 1, hits = [];
        for (let q = a; q <= b; q++) {
          const y = place(L[q]), gap = Math.min(q > a ? y - place(L[q - 1]) : 1, q < b ? place(L[q + 1]) - y : 1), allow = Math.min(0.02, Math.max(0.006, gap * 0.4));
          let k = -1;
          for (let z = last + 1; z <= j; z++) if (Math.abs(strong[z].y - y) < allow && (k < 0 || Math.abs(strong[z].y - y) < Math.abs(strong[k].y - y))) k = z;
          if (k < 0) { score -= 0.6; continue; }
          score += 1 - 0.7 * Math.abs(strong[k].y - y) / allow + (bright.includes(sizes[q]) ? 0.8 * (high(strong[k].rise) - 0.5) : 0);
          hits.push({ y: strong[k].y, size: sizes[q] });
          last = k;
        }
        score -= left(hits) + 0.15 * (m - 1 - (b - a)) + 0.03 * Math.abs(bend - 0.6);
        if (!best || score > best.score) best = { score, hits };
      }
    }
    return best && best.hits.length >= 3 && best.score > 0 ? best.hits : [];
  },
  // Size at a height: a straight line between the logarithms of the two nearest ladder bands. Outside the ladder only a limit.
  sizeAt(marks, y) {
    const m = marks.filter((k) => k.size > 0).sort((a, b) => a.y - b.y);
    if (m.length < 2) return null;
    if (y < m[0].y - 0.002) return { limit: '>', size: m[0].size };
    if (y > m.at(-1).y + 0.002) return { limit: '<', size: m.at(-1).size };
    const i = Math.max(1, m.findIndex((k) => k.y >= y)), [p, q] = m.at(-1).y < y ? m.slice(-2) : [m[i - 1], m[i]], u = Calc.clamp((y - p.y) / (q.y - p.y || 1), 0, 1);
    return { limit: '', size: Math.exp(Math.log(p.size) * (1 - u) + Math.log(q.size) * u) };
  },
  // With a ladder on both sides of a lane, the result shifts gradually from one to the other; that takes a slanted front into account.
  sizeIn(ladders, x, y) { // ladders: [{ x, marks }]
    const use = ladders.filter((l) => l.marks.filter((k) => k.size > 0).length > 1).sort((a, b) => a.x - b.x), left = use.filter((l) => l.x <= x).at(-1), right = use.find((l) => l.x > x);
    const a = left && Calc.sizeAt(left.marks, y), b = right && Calc.sizeAt(right.marks, y);
    if (!a || !b) return a || b || null;
    if (a.limit || b.limit) return a.limit ? (b.limit ? a : b) : a;
    const u = (x - left.x) / (right.x - left.x);
    return { limit: '', size: Math.exp(Math.log(a.size) * (1 - u) + Math.log(b.size) * u) };
  },
  round: (size) => Number(size.toPrecision(2)), // a gel does not give more than two reliable digits

  // ---------- which parts of the gel are in the figure ----------
  // lanes: [{ x, show }] in the order of the figure. Returns the pieces from left to right: { a, b, lanes }.
  // Lanes that are next to each other on the gel stay one piece.
  pieces(lanes) {
    const shown = lanes.filter((l) => l.show), natural = [...lanes].sort((a, b) => a.x - b.x);
    if (!lanes.length || (shown.length === lanes.length && shown.every((l, i) => l === natural[i]))) return [{ a: 0, b: 1, lanes: shown }];
    const xs = lanes.map((l) => l.x), out = [];
    for (const l of shown) {
      const [a, b] = Calc.borders(xs, l.x), last = out.at(-1);
      if (last && natural.indexOf(l) === natural.indexOf(last.lanes.at(-1)) + 1) { last.b = b; last.lanes.push(l); } else out.push({ a, b, lanes: [l] });
    }
    return out;
  },

  // ---------- files ----------
  pngWithDpi(buffer, dpi) { // adds the resolution, right after the header
    const old = new Uint8Array(buffer), chunk = new Uint8Array(21), v = new DataView(chunk.buffer), ppm = Math.round(dpi / 0.0254);
    v.setUint32(0, 9); chunk.set([0x70, 0x48, 0x59, 0x73], 4); v.setUint32(8, ppm); v.setUint32(12, ppm); chunk[16] = 1;
    let c = 0xffffffff;
    for (const b of chunk.subarray(4, 17)) { c ^= b; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; }
    v.setUint32(17, (c ^ 0xffffffff) >>> 0);
    const out = new Uint8Array(old.length + 21);
    out.set(old.subarray(0, 33)); out.set(chunk, 33); out.set(old.subarray(33), 54);
    return out;
  },
};
globalThis.Calc = Calc;
