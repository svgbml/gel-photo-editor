'use strict';
// All picture work, without anything from the screen, so that test.js can run it.
// A picture is { w, h, ch: 1 or 3, data: Float32Array with 0 (black) to 1 (white) }.
// Places on the gel are fractions of the cut-out picture (0 to 1), so they do not depend on the resolution.
// Settings of the recognition, chosen with real gel photos. Heights and lengths are parts of the gel.
// Pieces of about this size run half as far as the smallest (bp in agarose, kDa in SDS-PAGE), how steep the curve is there, the usual length of the run, what a missing small band counts for (in SDS-PAGE those often end up in the dye front), what lying off the curve counts for, and what surplus bands count for (a protein extract has many, and some fit any ladder by chance) from which number, and how far a band that is filled in may lie from its place (a part of the distance to the next one).
const CURVE = { dna: [850, 0.8], protein: [30, 1.4, 0.9, 0.2, 2, 0.03, 10, 0.5] };
const K = {
  max: 24, step: 1.5, eps: 0.015, rim: 0.25, p: 4, in: 0.5, area: 2, beside: 1, gap: 0.5, around: 2, small: 0.1, brink: 0.02, flat: 1.01 / 255, turned: [2, 1, 1], evident: 0.5, apart: 0.012, whole: 0.8, soft: 4, narrow: 0.23, narrowish: 0.5, sameShade: 0.08, clearRow: 1.2, bothRows: 7.5, bothOwn: 4, tall: 1.3, over: 1.25, worthMore: 2, goesOn: 0.1, blue: [0.1, 0.3], // the gel in the photo: largest tilt, step, faintest edge, what an edge of the photo, a line inside and the area count for, how different it is around a gel, how small a gel can be, how close to the side of the photo a line is only the photo's own dark rim, from which part of the photo a frame is looked at again and how far that picture is softened, under which part of the width a frame is very narrow, or narrow, up to which step the shade beside it is the same, from which mean score the lanes in the whole photo are clear and how much more than the lanes in the frame they must be worth, over which part of the width bands may go on beside it, and from which difference between the red and the blue that bands take away they are Coomassie
  inner: 0.25, slid: 0.9, notch: 0.065, sure: 0.5, seen: 0.4, doubt: 0.68, few: 0.5, from: 1.35, to: 1.85, side: 0.2, cut: 0.45, rungs: 4, bulk: 0.7, split: 0.3, snug: 0.2, share: 0.04, part2: 0.02, none: 0.2, clear: 0.75, any: 0.06, top: 0.16, lead: 0.05, idle: 0.35, through: 0.12, twin: 0.4, thin: 0.5, touch: 2, ruler: 0.15, tight: 0.93, cutoff: 0.25, near: 0.6, hush: 0.18, speck: 0.35, ten: [0.084, 0.112], uneven: [0.75, 1.35], ahead: 0.05, ragged: 0.13, aside: 0.04, edge: 1, fill: 0.05, fund: 1.4, min: 0.1, part: 0.03, // the wells: how regular they must be (seen: when they are in view), and from which strength a lane is loaded
  h: 0.8, k: 0.65, kmin: 0.25, kmax: 1.6, tol: 0.01, close2: 0.01, miss: 0.8, end: 0.8, low: 0.8, bright: 0.8, plain: 0.25, faint: 0.3, off: 0.6, odd: 1.25, out: 0.35, pk: 2.2, pc: 1.9, // the ladder: length, largest distance, and what missing, extra and bright bands and an unusual curve count for
  four: [0.3, 0.01], // the lowest four bands of a 1 kb ladder: how strong next to the strongest, and how far from one curve
  along: [3, 7, 0.05, 0.03], // a ladder higher or lower than the known one: how well it must fit by itself, with how many bands, how far it may lie off, and how much that may differ per band
  again: 0.2, nextTo: 0.2, across: 0.2, loud: 0.3, // two rows of wells: how clearly the wells must come back, overall and in each quarter of the width, and from which part of the strongest lane a lane beside the wells counts against them
  clean: 6, alone: 15, within: 0.5, lone: 0.03, // a weak band that stands by itself: how many times the noise of its lane (alone: in a DNA gel), up to which part it may go on between the lanes, and how far from a stronger one
  grain: 4, // from how many times the noise of its lane a peak in a DNA gel is more than grain
  broad: [0.2, 0.95, 0.1, 0.12, 0.2], // a thick band: where it may lie, from which part of the strongest band, how thick at most, and up to which part it may go on between the lanes
  drawn: [0.7, 0.85, 0.7], // a line over the photo: from which part it goes on between the lanes, how even it is around the lane, and how much alike in all lanes
  sameBands: [0.08, 0.87, 8], // a lane is a ladder like another: from which part of the strongest band a band counts, which part of the bands lies at the same height, and how many at least
  twins: [5, 0.75, 0.06, 0.06, 1.5, 0.45], // the same ladder twice in a lane: how many bands come back, which part of all, the empty space between the two, how weak a band may be against the strongest, and the limits for wide and like: bands at even distances come back by chance
  onward: 0.5, calm: [1.5, 0.02], noise: 16, // a lane beside the frame: the part of the usual strongest band it needs; how much more than between two lanes the empty part may change up to there; more bands than this is noise
  front: 0.35, // up to which part a peak low in a protein gel may go on between the lanes and still be a band
  upside: 1.5, firm: { dna: 4.5, protein: 3 }, mine: 4, agree: 2, frames: [[0, 0.92], [0, 0.96], [0, 1.04], [0, 1.08], [-0.03, 1], [0.03, 1]], dust: 0.25, extra: 2, foot: 0.96, spare: 0.05, tightly: [0.05, 0.15, 0.3, 0.3], pale: [10, 0.015, 0.06, 0.03], climb: 0.1, crowd: 0.015, plenty: 12, cap: 0.08, least: 5, faintest: 2.5, stands: 0.5, dim: 0.04, dimmed: 0.05, above: 2, far: 0.2, weak: 0.1, hollow: 0.33, ends: 0.9, lane: 2.5, half: 0.65, close: 0.5, second: 5, dnaToo: 1.5, differ: 2, own: 1.5, sparse: 0.185, // from which score a lane is a ladder, how strong its bands must be, and when two ladders are too close to choose
};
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
    if (bits !== 8 || float) { lo = Infinity; hi = -Infinity; for (const v of src) if (Number.isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v; } if (lo === Infinity) lo = 0; if (!(hi > lo)) hi = lo + 1; }
    const out = new Float32Array(src.length), k = 1 / (hi - lo);
    for (let i = 0; i < out.length; i++) out[i] = (src[i] - lo) * k;
    if (float) for (let i = 0; i < out.length; i++) if (!Number.isFinite(src[i])) out[i] = src[i] === Infinity ? 1 : 0; // a TIFF with fractions can have pixels without a value
    const top = float ? null : 2 ** bits - 1;
    return { w, h, ch, data: out, lo, hi, bits, top, ends: bits === 8 && !float ? [true, true] : [lo === 0 || Calc.cutOff(src, lo, 1), hi >= top * 0.996 && top !== null || Calc.cutOff(src, hi, -1)] };
  },
  // Is the last value of a photo a limit that light was cut off at? Then far more pixels have it than the value next to it. A camera with 12 bits stops at 4095, also in a file with room for 65535.
  cutOff(src, end, way) {
    let next = way * Infinity, n = 0, m = 0;
    for (const v of src) if (v === end) n++; else if (way * v < way * next) { next = v; m = 1; } else if (v === next) m++;
    return n >= 20 && n > 3 * m;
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
    to.of = { a, b, c: x0, d: e, e: f, f: y0, g, k }; // for cut(), which does this for every pixel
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
    const { ch, data } = pic, { a: A, b: B, c: C, d: D, e: E, f: F, g: G, k: K0 } = Calc.project(quad).of, out = new Float32Array(w * h * ch), n = Math.min(4, Math.ceil(1 / k - 0.01)), nn = n * n, X = pic.w - 1, Y = pic.h - 1, off = Array.from({ length: n }, (_, i) => (i + 0.5) / n), wide = pic.w * ch;
    for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += ch) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { // written out, because this runs millions of times
      const U = (x + off[i]) / w, V = (y + off[j]) / h, z = G * U + K0 * V + 1, px = (A * U + B * V + C) / z - 0.5, py = (D * U + E * V + F) / z - 0.5;
      const cx = px < 0 ? 0 : px > X ? X : px, cy = py < 0 ? 0 : py > Y ? Y : py, ix = Math.min(X, Math.floor(cx + 1e-6)), iy = Math.min(Y, Math.floor(cy + 1e-6));
      const u = Math.max(0, cx - ix), v = Math.max(0, cy - iy), a = iy * wide + ix * ch, right = ix < X ? ch : 0, down = iy < Y ? wide : 0;
      for (let c = 0; c < ch; c++) out[o + c] += ((data[a + c] * (1 - u) + data[a + right + c] * u) * (1 - v) + (data[a + down + c] * (1 - u) + data[a + down + right + c] * u) * v) / nn;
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

  // ---------- where the gel is ----------
  // A border of one flat colour around the photo, as from a screenshot or another program: where the photo itself lies, [left, top, right, bottom], or null if there is no border.
  inner(pic) {
    const { w, h } = pic, g = Calc.plane(pic, 'grey');
    const flat = (from, step, n, first) => { const v = g[first]; for (let j = 0, k = from; j < n; j++, k += step) if (Math.abs(g[k] - v) > K.flat) return false; return true; };
    const side = (n, m, at, step) => {
      let k = 0; while (k < n / 2 && flat(at(k), step, m, at(0))) k++; if (k < n * 0.01 || k >= n / 2) return 0;
      let a = m, b = 0; for (let j = 0, i = at(k + 2); j < m; j++, i += step) if (Math.abs(g[i] - g[at(0)]) > K.flat) { a = Math.min(a, j); b = j; }
      return b - a > m / 2 ? k + Math.min(8, Math.round(n * 0.01)) : 0; // the corners of a turned photo end at a slant; a little more, because a JPEG leaves traces next to the edge
    };
    const l = side(w, h, (k) => k, w), r = side(w, h, (k) => w - 1 - k, w), t = side(h, w, (k) => k * w, 1), b = side(h, w, (k) => (h - 1 - k) * w, 1);
    const X = l && r, Y = t && b; // on one side only it can be a light box or a dark room
    return X || Y ? [X && l, Y && t, X ? w - r : w, Y ? h - b : h] : null;
  },
  // Proposes a frame: the four corners of the gel, or null if there is no clear edge. A tray, its rulers and a lamp above it stay outside.
  // The sides of a gel are long straight edges. Of all boxes of such edges, the gel is the one with whole sides and no long upright edge inside.
  gel(pic, soft = 0, bare = false, usual = false) { // bare: without looking for a border; usual: a turned gel as any other
    const own = soft || bare ? null : Calc.inner(pic);
    if (own) { // the edge of the photo itself is no edge of a gel
      const [l, t, r, b] = own, w = r - l, h = b - t, data = new Float32Array(w * h), g = Calc.plane(pic, 'grey');
      for (let y = 0; y < h; y++) data.set(g.subarray((y + t) * pic.w + l, (y + t) * pic.w + r), y * w);
      const found = Calc.gel({ w, h, ch: 1, data }, 0, true, usual), q = found ?? [[0, 0], [w, 0], [w, h], [0, h]], part = [[], []], step = Math.max(1, Math.round(w / 300));
      // Even dark around a gel looks like a border too, and then the gel's own edge is gone. So what lies beside the frame must look different from what is in it.
      for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) part[+q.every(([a, c], k) => { const [d, e] = q[(k + 1) % 4]; return (d - a) * (y - c) >= (e - c) * (x - a); })].push(data[y * w + x]);
      const [out, inside] = part.map(Calc.sort), all = Calc.sort(data), differ = out.length && inside.length && Math.abs(Calc.at(inside, 0.5) - Calc.at(out, 0.5)) > 0.1 * (Calc.at(all, 0.98) - Calc.at(all, 0.02));
      if (differ || Calc.frameSize(q).reduce((a, c) => a * c) > K.whole * w * h) {
        // Dark bands: the cut-out around the gel is often the gel itself, and a second look cuts the outer lane off. A frame that lies in the cut-out and follows two of its sides stays.
        const dark = Calc.isDark(data, w), was = dark ? Calc.gel(pic, 0, true, usual) : null;
        if (dark && !was && !found) return null;
        if (was) {
          const xs = was.map((c) => c[0]), ys = was.map((c) => c[1]), by = [(Math.min(...xs) - l) / w, (Math.min(...ys) - t) / h, (r - Math.max(...xs)) / w, (b - Math.max(...ys)) / h];
          if (Math.min(...by) > -0.03 && by.filter((d) => d < 0.03).length > 1) return was;
        }
        return Object.assign(q.map(([x, y]) => [x + l, y + t]), { leans: !!q.leans });
      }
    }
    const all = [[0, 0], [pic.w, 0], [pic.w, pic.h], [0, pic.h]], N = 420, small = Calc.cut(pic, all, N), { w, h } = small, k = pic.w / w, g = Float32Array.from(Calc.plane(small, 'grey')), rim = [];
    const soften = (r) => { // the grain away: the mean of a small square around every point
      for (let y = 0; y < h; y++) g.set(Calc.smooth(g.subarray(y * w, (y + 1) * w), r), y * w);
      for (let x = 0; x < w; x++) Calc.smooth(Float64Array.from({ length: h }, (_, y) => g[y * w + x]), r).forEach((v, y) => { g[y * w + x] = v; });
    };
    if (soft) soften(soft);
    for (let x = 0; x < w; x++) rim.push(g[x], g[(h - 1) * w + x]);
    for (let y = 0; y < h; y++) rim.push(g[y * w], g[y * w + w - 1]);
    // Around the gel it is dark, or white on a light box. In the logarithm a faint gel has as clear an edge as a bright one.
    const s = Calc.sample(g), light = Calc.at(Calc.sort(rim), 0.5) > 0.6, low = light ? 1 - Calc.at(s, 0.99) : Calc.at(s, 0.02), L = g.map((v) => Math.log(Math.max(0, (light ? 1 - v : v) - low) + K.eps)), mid = [w / 2, h / 2];
    const at = (deg) => { // the picture turned, and in it the edges: across and down, from -1 to 1
      const r = deg * Math.PI / 180, c = Math.cos(r), z = Math.sin(r), T = new Float32Array(w * h), gx = new Float32Array(w * h), gy = new Float32Array(w * h), cx = new Float32Array(w * h), cy = new Float32Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = Math.round(mid[0] + (x - mid[0]) * c - (y - mid[1]) * z), Y = Math.round(mid[1] + (x - mid[0]) * z + (y - mid[1]) * c); T[y * w + x] = X >= 0 && X < w && Y >= 0 && Y < h ? L[Y * w + X] : NaN; }
      for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const i = y * w + x; gx[i] = (T[i + 1] + T[i + 2] - T[i - 1] - T[i - 2]) / 0.3 || 0; gy[i] = (T[i + w] + T[i + 2 * w] - T[i - w] - T[i - 2 * w]) / 0.3 || 0; cx[i] = Calc.clamp(gx[i], -1, 1); cy[i] = Calc.clamp(gy[i], -1, 1); }
      return { T, gx, gy, cx, cy };
    };
    // The longest stretch of an edge in one row or column. sign: 1 if it gets lighter to the right or downwards.
    const lines = (e, n, m, step, jump) => {
      const out = [], rim = Math.max(2, Math.round(n * K.brink));
      for (let i = rim; i < n - rim; i++) for (const sign of [1, -1]) {
        let t = 0, from = 0, v = 0, a = 0, b = 0;
        for (let j = 0, k = i * step; j < m; j++, k += jump) { t += sign * e[k] - 0.35; if (t < 0) { t = 0; from = j + 1; } else if (t > v) { v = t; a = from; b = j; } }
        if (v > m * 0.1) out.push({ at: i, sign, v, a, b });
      }
      return out.sort((p, q) => q.v - p.v).reduce((list, p) => { if (list.length < 16 && list.every((q) => q.sign !== p.sign || Math.abs(q.at - p.at) > 3)) list.push(p); return list; }, []);
    };
    const find = (deg) => { const { T, gx, gy, cx, cy } = at(deg); return { deg, T, gx, gy, up: lines(cx, w, h, 1, w), flat: lines(cy, h, w, w, 1) }; };
    const sum = (f) => [...f.up.slice(0, 6), ...f.flat.slice(0, 4)].reduce((t, l) => t + l.v, 0);
    let best = null;
    for (let d = -K.max; d <= K.max; d += K.step) { const f = find(d), v = sum(f); if (!best || v > best.v) best = { ...f, v }; }
    for (const step of [0.8, 0.4, 0.2]) for (const d of [best.deg - step, best.deg + step]) { const f = find(d), v = sum(f); if (v > best.v) best = { ...f, v }; }
    const over = (l, a, b) => Math.max(0, Math.min(l.b, b) - Math.max(l.a, a)) / (b - a), rimLine = (at, sign, m) => ({ at, sign, v: 0, a: 0, b: m, rim: true });
    const leans = (deg) => !usual && !light && Math.abs(deg) >= K.turned[0];
    const boxOf = ({ deg, up, flat, T }, real) => { // real: only edges in the picture, not the sides of the photo
      const [within, area] = leans(deg) ? K.turned.slice(1) : [K.in, K.area]; // in a turned picture the sides of the photo are no sides of a gel, so a box that fills the photo counts for less
      // How full it is: running totals over the picture, and just outside every edge.
      const V = T.map((v) => (Number.isNaN(v) ? 0 : Math.exp(v) - K.eps)), total = new Float64Array((w + 1) * (h + 1)), W = w + 1;
      for (let y = 0; y < h; y++) for (let x = 0, t = 0; x < w; x++) { t += V[y * w + x]; total[(y + 1) * W + x + 1] = total[y * W + x + 1] + t; }
      const mean = (x0, y0, x1, y1) => (x0 = Math.max(0, x0), y0 = Math.max(0, y0), x1 = Math.min(w, x1), y1 = Math.min(h, y1), x1 > x0 && y1 > y0 ? (total[y1 * W + x1] - total[y0 * W + x1] - total[y1 * W + x0] + total[y0 * W + x0]) / ((x1 - x0) * (y1 - y0)) : 0);
      // Next to a lane or a band there is as much as inside the box: then that is not the edge of the gel.
      const full = (x0, y0, x1, y1, level) => Calc.clamp((mean(x0, y0, x1, y1) / level - K.gap) / (1 - K.gap), 0, 1);
      let box = null;
      const and = (list, side) => (real ? list : [...list, side]);
      for (const l of and(up, rimLine(0, 1, h))) for (const r of and(up, rimLine(w - 1, -1, h))) if (r.at - l.at > w * 0.15) for (const t of and(flat.filter((q) => q.sign > 0), rimLine(0, 1, w))) for (const b of and(flat.filter((q) => q.sign < 0), rimLine(h - 1, -1, w))) if (b.at - t.at > h * 0.25) {
        // A row of bands or a full lane also gives an edge, but never as long as the whole side: hence the squares.
        const side = (q, a, z) => (q.rim ? K.rim : over(q, a, z) ** 2), inside = up.reduce((n, q) => n + (q.at > l.at + 4 && q.at < r.at - 4 ? over(q, t.at, b.at) ** K.p : 0), 0);
        const v = side(l, t.at, b.at) + side(r, t.at, b.at) + side(t, l.at, r.at) + side(b, l.at, r.at) - (real ? 0 : within) * inside + area * (r.at - l.at) * (b.at - t.at) / (w * h);
        if (box && v <= box.v) continue;
        const X = l.at, Y = t.at, Z = r.at, B = b.at, level = mean(X, Y, Z, B) || 1, most = v - K.beside * ((l.rim ? 0 : full(X - 6, Y, X - 3, B, level)) + (r.rim ? 0 : full(Z + 3, Y, Z + 6, B, level)) + (t.rim ? 0 : full(X, Y - 6, Z, Y - 3, level)) + (b.rim ? 0 : full(X, B + 3, Z, B + 6, level)));
        if (!box || most > box.v) box = { v: most, l, r, t, b };
      }
      return box;
    };
    // Nearly the whole photo: that is right for a cut-out gel. But if there is a box with a very different level around it, then that is the gel.
    const choose = (f) => {
      const box = boxOf(f), c = box && [box.l, box.r, box.t, box.b].filter((q) => q.rim).length > 2 && boxOf(f, true);
      if (!c) return box;
      const inside = [], around = [], middle = (list) => Calc.at(Calc.sort(list), 0.5);
      f.T.forEach((v, i) => { const x = i % w, y = (i - x) / w; if (!Number.isNaN(v)) (x > c.l.at && x < c.r.at && y > c.t.at && y < c.b.at ? inside : around).push(v); });
      return inside.length > f.T.length * K.small && middle(inside) - middle(around) > K.around ? c : box; // very small: a few dark bands, not a gel
    };
    // The exact tilt of one side: a straight line through the steepest place in every row or column, without the places that lie off it.
    const tilt = (e, q, step, jump, n) => {
      let pts = [], slope = 0, base = q.at;
      for (let j = q.a; j <= q.b; j++) { let top = 0.35, i0 = -1; for (let i = Math.max(2, q.at - 6); i <= Math.min(n - 3, q.at + 6); i++) { const v = q.sign * e[i * step + j * jump]; if (v > top) { top = v; i0 = i; } } if (i0 >= 0) pts.push([j, i0]); }
      for (const far of [6, 3, 1.5, 1.5]) {
        pts = pts.filter(([j, i]) => Math.abs(i - base - slope * j) <= far + (far === 6 ? 1 : 0));
        if (pts.length < 20) return null;
        const mj = pts.reduce((t, p) => t + p[0], 0) / pts.length, mi = pts.reduce((t, p) => t + p[1], 0) / pts.length;
        slope = pts.reduce((t, p) => t + (p[0] - mj) * (p[1] - mi), 0) / pts.reduce((t, p) => t + (p[0] - mj) ** 2, 0); base = mi - slope * mj;
      }
      return { deg: Math.atan(slope) * 180 / Math.PI, n: pts.length };
    };
    for (let round = 0; round < 2; round++) {
      const box = choose(best), sides = box ? [[box.l, -1], [box.r, -1], [box.t, 1], [box.b, 1]].flatMap(([q, turn]) => { const f = !q.rim && (turn < 0 ? tilt(best.gx, q, 1, w, w) : tilt(best.gy, q, w, 1, h)); return f ? [{ deg: f.deg * turn, n: f.n, up: turn < 0 }] : []; }).sort((p, q) => p.deg - q.deg) : [];
      if (!sides.length) break;
      // the middle of upright and level sides, without a side that lies off the rest
      const middle = sides[(sides.length - 1) >> 1].deg, use = sides.filter((q) => Math.abs(q.deg - middle) < 1.5), ways = [use.filter((q) => q.up), use.filter((q) => !q.up)].filter((g) => g.length);
      const more = ways.reduce((t, g) => t + g.reduce((m, q) => m + q.deg * q.n, 0) / g.reduce((m, q) => m + q.n, 0), 0) / ways.length;
      best = find(best.deg + more);
    }
    const box = choose(best), { deg } = best, whole = !box || (box.r.at - box.l.at) * (box.b.at - box.t.at) > K.whole * w * h;
    // Nearly the whole photo: the grain can hide a faint gel. Only a clearly smaller frame in the softened picture counts.
    // In a light photo softened bands look like edges too. There the gel must be darker than the strip right around it; further away the light can differ.
    const dim = () => { const v = Calc.sort(g); return Calc.at(v, 0.5) < (Calc.at(v, 0.01) + Calc.at(v, 0.99)) / 2; };
    const apart = (q) => {
      soften(K.soft);
      const part = [[], []], [mx, my] = [0, 1].map((i) => q.reduce((t, c) => t + c[i] / 4, 0)), inside = (x, y) => q.every(([a, b], j) => { const [c, d] = q[(j + 1) % 4]; return (c - a) * (y - b) >= (d - b) * (x - a); });
      g.forEach((v, i) => { const x = i % w * k, y = Math.floor(i / w) * k; if (inside(x, y)) part[1].push(v); else if (inside(mx + (x - mx) / 1.3, my + (y - my) / 1.3)) part[0].push(v); });
      return Calc.at(Calc.sort(part[1]), 0.9) < Calc.at(Calc.sort(part[0]), 0.25);
    };
    const again = whole && !soft ? Calc.gel(pic, K.soft, false, usual) : null;
    if (again && Calc.frameSize(again).reduce((a, b) => a * b) < K.whole * pic.w * pic.h && (dim() || apart(again))) return again;
    if (!box) return null;
    const { l, r, t, b } = box, e = (q) => (q.rim ? 0 : K.edge), q = [[l.at + 1 + e(l), t.at + 1 + e(t)], [r.at - e(r), t.at + 1 + e(t)], [r.at - e(r), b.at - e(b)], [l.at + 1 + e(l), b.at - e(b)]];
    const found = Calc.turnPoints(q, deg, mid).map(([x, y]) => [Calc.clamp(x * k, 0, pic.w), Calc.clamp(y * k, 0, pic.h)]);
    return Calc.partly(pic, found) ? null : Object.assign(found, { leans: leans(deg) });
  },
  // A narrow frame with dark bands going on beside it at the same heights holds a few lanes and not the gel. Unless it is very narrow, the shade must go on as well: a gel on a tray has another shade than what lies beside it.
  partly(pic, q) {
    const small = Calc.cut(pic, [[0, 0], [pic.w, 0], [pic.w, pic.h], [0, pic.h]], 420), { w, h } = small, g = Calc.plane(small, 'grey'), col = new Float64Array(h), much = [], shade = [];
    const [l, r, t, b] = [[0, 3, 0], [1, 2, 0], [0, 1, 1], [2, 3, 1]].map(([i, j, k]) => (q[i][k] + q[j][k]) / 2 / (k ? pic.h : pic.w));
    if (r - l >= K.narrowish || !Calc.isDark(g, w)) return false; // light bands: the rails and the ruler of a tray look like bands too
    const from = Math.round(Math.max(t, 0.03) * h), to = Math.min(b, 0.97) * h;
    for (let x = 0; x < w; x++) { // how much the bands stand out in every column
      for (let y = 0; y < h; y++) col[y] = -g[y * w + x];
      const wide = Calc.smooth(col, h / 14), fine = Calc.smooth(col, h / 300);
      let n = 0;
      for (let y = from; y < to; y++) n += Math.max(0, fine[y] - wide[y]);
      much.push(n);
      shade.push(Calc.at(Calc.sort(col.slice(from, Math.ceil(to))), 0.5));
    }
    if (r - l >= K.narrow) {
      const own = Calc.sort(shade.slice(Math.round(l * w) + 4, Math.round(r * w) - 4)), all = Calc.sample(g), far = Math.round(w * 0.12);
      const step = (x0, x1) => Math.max(0, ...shade.slice(Math.max(Math.round(w * 0.03), x0), Math.min(Math.round(w * 0.97), x1)).map((v) => Math.max(Calc.at(own, 0.05) - v, v - Calc.at(own, 0.95)))) / (Calc.at(all, 0.98) - Calc.at(all, 0.02));
      const L = Math.round(l * w), R = Math.round(r * w), steps = [...(L > w * 0.05 ? [step(L - far, L - 3)] : []), ...(R < w * 0.95 ? [step(R + 3, R + far)] : [])];
      if (!(Math.min(...steps) < K.sameShade)) return false;
    }
    const usual = Calc.at(Calc.sort(much.slice(Math.round(l * w) + 3, Math.round(r * w) - 3)), 0.5);
    const least = Math.max(usual / 2, 2 * Calc.at(Calc.sort(much), 0.1)); // the grain of the photo alone is no band
    return much.filter((n, x) => (x < l * w - 4 || x > r * w + 4) && x > w * 0.03 && x < w * 0.97 && n > least).length > w * K.goesOn;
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
  // Are the bands darker than the gel? What differs from the stretch of lane around it counts, and to the third power: so clear bands decide, and not a white dish or a stain.
  isDark(plane, w) {
    const h = plane.length / w, col = new Float64Array(h), step = Math.max(1, Math.round(w / 230)), out = [];
    for (let x = Math.ceil(w * 0.04); x < w * 0.96; x += step) {
      for (let y = 0; y < h; y++) col[y] = plane[y * w + x];
      const wide = Calc.smooth(col, h / 14), fine = Calc.smooth(col, h / 300);
      for (let y = Math.ceil(h * 0.05); y < h * 0.95; y++) out.push(fine[y] - wide[y]);
    }
    const mid = Calc.at(Calc.sort(out), 0.5);
    return out.reduce((t, v) => t + (v - mid) ** 3, 0) < 0;
  },
  // The colour that shows the bands best: the largest difference between bands and background, compared with the background if the bands are dark.
  bestChannel(pic, dark) {
    if (pic.ch === 1) return 'grey';
    return ['r', 'g', 'b'].map((c) => { const s = Calc.sample(Calc.plane(pic, c)), m = Calc.at(s, 0.5); return [dark ? (m - Calc.at(s, 0.01)) / Math.max(m, 0.15) : Calc.at(s, 0.995) - m, c]; }).sort((a, b) => b[0] - a[0])[0][1];
  },
  // Blue bands on a light gel: Coomassie, so protein. The darkest points lose much more red than blue compared with the background.
  isBlue(pic) {
    if (pic.ch === 1) return false;
    const step = Math.max(1, Math.floor(pic.w * pic.h / 20000)), [r, g, b] = [0, 1, 2].map((c) => { const out = []; for (let i = c; i < pic.data.length; i += 3 * step) out.push(pic.data[i]); return out; }), low = r.map((v, i) => Math.min(v, g[i], b[i])), most = Calc.at(Calc.sort(low), 0.03), loss = (p) => Calc.at(Calc.sort(p), 0.8) - Calc.at(Calc.sort(p.filter((_, i) => low[i] <= most)), 0.5), [R, G, B] = [r, g, b].map(loss);
    return R - B > K.blue[0] && R - B > K.blue[1] * Math.max(R, G);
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
  // ends: whether the lowest and the highest value of the photo are the end of the scale; in a 16-bit photo they often are not.
  overexposed(pic, tone, ends = [true, true]) {
    const p = Calc.plane(pic, tone.channel === 'colour' ? 'grey' : tone.channel), out = new Uint8Array(p.length);
    let n = 0;
    if (!ends[tone.dark ? 0 : 1]) return { mask: out, share: 0 };
    for (let i = 0; i < p.length; i++) if (tone.dark ? p[i] <= 0.004 : p[i] >= 0.996) { out[i] = 1; n++; }
    return { mask: out, share: n / p.length };
  },

  // ---------- lanes ----------
  // The distance between the wells, from the row that repeats itself best: a row of wells, or a row of bands.
  // small: W by H numbers, bands high. Returns { pitch, sure, row } in pixels, or null.
  comb(small, W, H) {
    const lags = Math.floor(W / 3.5), least = Math.max(4, Math.floor(W / 32)), found = [], half = Math.max(1, Math.round(H / 250));
    for (let y = half + Math.floor(H * 0.02); y < H * 0.97 - half; y += half) {
      const row = new Float64Array(W);
      for (let j = y - half; j <= y + half; j++) for (let x = 0; x < W; x++) row[x] += small[j * W + x];
      const wide = Calc.smooth(Calc.smooth(row, W / 14), W / 14), fine = Calc.smooth(row, W / 300), d = fine.map((v, i) => v - wide[i]), m = Math.floor(W * 0.03);
      const size = Calc.at(Calc.sort(d.slice(m, W - m).map(Math.abs)), 0.6) * 1.5 + 1e-6;
      for (let x = 0; x < W; x++) d[x] = x < m || x >= W - m ? 0 : Calc.clamp(d[x] / size, -1, 1); // one very strong band may not decide
      const ac = new Float64Array(lags + 2), sq = new Float64Array(W + 1), end = W - m; // sq: the squares added up from the left
      for (let x = 0; x < W; x++) sq[x + 1] = sq[x] + d[x] * d[x];
      for (let p = 2; p < lags + 2; p++) { let t = 0; for (let x = m, z = m + p; z < end; x++, z++) t += d[x] * d[z]; ac[p] = t / Math.sqrt((sq[end - p] - sq[m]) * (sq[end] - sq[m + p]) + 1e-9); }
      let low = 1, best = null;
      for (let p = 3; p <= lags; p++) { low = Math.min(low, ac[p]); if (p >= least && ac[p] >= ac[p - 1] && ac[p] > ac[p + 1] && low < 0.1) { const v = ac[p] + (2 * p <= lags ? ac[2 * p] : ac[p]); if (!best || v > best.v * K.fund) best = { p: p + (ac[p + 1] - ac[p - 1]) / (2 * (2 * ac[p] - ac[p - 1] - ac[p + 1]) || 1), v, row: y }; } }
      if (best) found.push(best);
    }
    if (!found.length) return null;
    // The spacing that most rows agree on, the clearest rows first.
    const vote = (q) => found.reduce((t, r) => t + (Math.abs(r.p / q.p - 1) < 0.05 ? Math.max(0, r.v - 0.5) ** 2 : 0), 0), first = found.map((q) => [vote(q), q]).sort((a, b) => b[0] - a[0])[0];
    // Bands in every second or third lane repeat as well: a shorter spacing that fits into it and that rows show too, is the real one.
    const part = [6, 5, 4, 3, 2].map((k) => found.filter((r) => Math.abs(r.p * k / first[1].p - 1) < 0.07).map((q) => [vote(q), q]).sort((a, b) => b[0] - a[0])[0]).find((x) => x && x[0] > Math.max(K.min, first[0] * K.part));
    const win = part ?? first, near = found.filter((r) => Math.abs(r.p / win[1].p - 1) < 0.05).sort((a, b) => b.v - a.v);
    return { pitch: Calc.at(Calc.sort(near.slice(0, 5).map((r) => r.p)), 0.5), sure: near[0].v / 2, votes: win[0], row: near[0].row };
  },
  // How alike the bands of two lanes lie, with one lane a little higher or lower: how many bands lie at the same height, and which part of all bands that is.
  matched(a, b) {
    let best = { n: 0, part: 0 };
    if (Math.min(a.length, b.length) < 5 || Math.max(a.length, b.length) > 25) return best; // so many bands is noise
    for (let t = -0.04; t < 0.041; t += 0.002) {
      let n = 0, j = 0; for (const p of a) { while (j < b.length && b[j].y < p.y + t - 0.006) j++; if (j < b.length && b[j].y <= p.y + t + 0.006) { n++; j++; } }
      const part = 2 * n / (a.length + b.length); if (part * n > best.part * best.n) best = { n, part };
    }
    return best;
  },
  // The same ladder twice in one lane, the second time lower: then the gel has two rows, also where no wells are visible. peaks: the bands of a lane from top to bottom, { y, rise }. Returns { n, part, at, wide, like }: how many bands come back at the same distance, which part of all bands that is, a height between the two rows, how wide the space there is against the widest in a row, and how much the strength of the same band differs.
  again(peaks) {
    let best = { n: 0, part: 0, at: 0 };
    for (let c = 4; c <= peaks.length - 4; c++) {
      const up = peaks.slice(0, c), low = peaks.slice(c), space = low[0].y - up.at(-1).y;
      if (space < Calc.K.twins[2]) continue;
      for (const u of up) for (const l of low) {
        const d = l.y - u.y; if (d < 0.25 || d > 0.7) continue;
        const pairs = []; let j = 0;
        for (const p of up) { while (j < low.length && low[j].y < p.y + d - 0.006) j++; if (j < low.length && low[j].y <= p.y + d + 0.006) pairs.push([p, low[j++]]); }
        const part = 2 * pairs.length / peaks.length; if (pairs.length + part > best.n + best.part) best = { n: pairs.length, part, at: up.at(-1).y + space * 0.6, wide: space / Math.max(...[up, low].flatMap((q) => q.slice(1).map((p, i) => p.y - q[i].y))), like: pairs.reduce((t, [p, q]) => t + Math.abs(Math.log(p.rise / q.rise)), 0) / pairs.length };
      }
    }
    return best;
  },
  // Is there a second row of wells halfway? Then the picture of the upper wells comes back there. Returns the height just above that row (0 to 1), or 0.
  // Wells are dark between what lies above and below them, so bands and smears drop out. Both a fine and a coarse look must point at the same place, clearly better than any other, and over the whole width.
  wellRows(base, dark) {
    const W = 260, H = 300, m = 13, side = 20, half = 2, small = new Float32Array(W * H);
    if (base.w < W || base.h < H) return 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const l = Math.floor(x * base.w / W), r = Math.floor((x + 1) * base.w / W), t = Math.floor(y * base.h / H), b = Math.floor((y + 1) * base.h / H);
      let sum = 0;
      for (let j = t; j < b; j++) for (let i = l; i < r; i++) sum += base.grey[j * base.w + i];
      small[y * W + x] = (dark ? -sum : sum) / ((r - l) * (b - t));
    }
    const look = [5, 8].map((far) => {
      const P = new Float32Array(W * H);
      for (let y = far; y < H - far; y++) {
        const v = (j, x) => small[(y + j) * W + x], row = P.subarray(y * W, y * W + W);
        for (let x = m; x < W - m; x++) row[x] = Math.max(0, Math.min(v(-far, x) + v(1 - far, x), v(far, x) + v(far - 1, x)) / 2 - v(0, x));
        const size = Calc.at(Calc.sort(Array.from(row.subarray(m, W - m))), 0.7) * 1.5 + 1e-4;
        for (let x = 0; x < W; x++) row[x] = Math.min(1, row[x] / size); // one very dark well may not decide
        const wide = Calc.smooth(Calc.smooth(Float32Array.from(row), W / 10), W / 10);
        for (let x = m; x < W - m; x++) row[x] -= wide[x];
      }
      const like = (a, c, s, from = side, to = W - side) => {
        let xy = 0, xx = 0, yy = 0;
        for (let j = -half; j <= half; j++) for (let x = from, p = (a + j) * W, q = (c + j) * W + s; x < to; x++) { const u = P[p + x], v = P[q + x]; xy += u * v; xx += u * u; yy += v * v; }
        return xy / Math.sqrt(xx * yy + 1e-9);
      };
      const tops = new Float32Array(H).fill(-1);
      let best = { v: -1 };
      for (let a = 10; a < H * 0.27; a++) for (let c = a + Math.floor(H * 0.33); c < Math.min(H * 0.7, a + H * 0.58); c++) {
        let v = like(a, c, 0);
        if (v > best.v - 0.15) for (const s of [-3, -2, -1, 1, 2, 3]) v = Math.max(v, like(a, c, s)); // the frame can be a little askew
        tops[c] = Math.max(tops[c], v);
        if (v > best.v) best = { v, a, c };
      }
      const wide = (W - 2 * side) / 4;
      return { c: best.c, lead: best.v - Math.max(...tops.filter((_, c) => Math.abs(c - best.c) > H * 0.06)), parts: [0, 1, 2, 3].map((k) => Math.max(...[-3, -2, -1, 0, 1, 2, 3].map((s) => like(best.a, best.c, s, side + Math.floor(k * wide), side + Math.floor((k + 1) * wide))))) };
    });
    const [p, q] = look;
    return Math.abs(p.c - q.c) < H * 0.05 && p.lead + q.lead >= K.again && Math.min(...p.parts.map((v, i) => v + q.parts[i])) >= K.across ? q.c / H - 0.035 : 0;
  },
  // The part of the frame with the lanes and all bands: left, top, right, bottom, 0 to 1. Without bands the bottom stays. wells: where the wells lie, if known. ladders: which lanes hold a ladder; its lowest bands are often faint and smudged, so there weaker bands count too. shown: the bands that are on the screen; no rule about the ruler takes one of those out of the frame.
  tight(base, dark, xs, wells = null, ladders = [], shown = []) {
    const all = [...xs].sort((a, b) => a - b), gap = all.length > 1 ? Calc.at(Calc.sort(all.slice(1).map((x, i) => x - all[i])), 0.5) : 0.2, [weak, beside, strong, on] = K.tightly;
    const beams = new Map(), beam = (x) => { if (!beams.has(x)) beams.set(x, x < 0.01 || x > 0.99 ? null : Calc.fine(Calc.profile(base, dark, [Math.max(0, x - gap * 0.08), Math.min(1, x + gap * 0.08)]), 0)); return beams.get(x); };
    // A line that goes on at both sides of the lane is the edge of the gel or a stripe, not a band.
    // If that would leave next to nothing, the bands of the lanes touch each other and it says nothing.
    const peaks = (list, x) => Calc.fine(Calc.profile(base, dark, Calc.borders(list, x)), K.least).filter((p) => p.y < K.foot), high = (of) => Math.max(0, ...all.flatMap((x) => of(all, x).map((p) => p.rise)));
    const apart = (list, x) => { const next = [x - gap / 2, x + gap / 2].map(beam).filter(Boolean); return peaks(list, x).filter((p) => !(next.length && next.every((n) => n.some((q) => Math.abs(q.y - p.y) < 0.008 && q.rise > on * p.rise)))); };
    const lines = high(apart) < 0.1 * high(peaks) ? peaks : apart, most = high(lines), bands = (list, x, part) => lines(list, x).filter((p) => p.rise > part * most).map((p) => p.y);
    for (const d of [-1, 1]) for (let x; (x = (d < 0 ? all[0] : all.at(-1)) + d * gap) > 0 && x < 1 && bands([...all, x].sort((a, b) => a - b), x, beside).length;) d < 0 ? all.unshift(x) : all.push(x); // bands beside the outer lane: a lane that was not found
    // A band is seen in at least two of three narrow strips of its lane, a speck of dust in one. An outer lane with marks from top to bottom, also above the wells, has a ruler in it: there all three.
    const ruler = (x) => { const at = new Set(lines(all, x).map((p) => Math.floor(p.y * 10))); return at.size > 9 || at.size === 9 && at.has(0) && at.has(9); }, need = all.map((x, i) => (i && i < all.length - 1 || !ruler(x) ? 2 : 3));
    // Marks at even distances over the whole height are the ruler itself, also where they run across the lane. Half the distance fits as well, so the largest one that fits counts.
    const even = (ys, p) => { let c = 0, s = 0; for (const y of ys) { c += Math.cos(2 * Math.PI * y / p); s += Math.sin(2 * Math.PI * y / p); } return { p, fit: Math.hypot(c, s) / ys.length, at: Math.atan2(s, c) / 2 / Math.PI }; };
    const ticks = all.map((x, i) => {
      if (need[i] < 3) return () => false;
      const ys = lines(all, x).map((p) => p.y), tries = Array.from({ length: 188 }, (_, k) => even(ys, 0.13 * 0.99 ** k)), top = Math.max(...tries.map((q) => q.fit)), first = tries.find((q) => q.fit > top - 0.1).p, best = tries.filter((q) => q.p <= first && q.p > first * 0.9).reduce((a, b) => (b.fit > a.fit ? b : a));
      return (y) => top > 0.6 && Math.abs(y / best.p - best.at - Math.round(y / best.p - best.at)) < 0.2;
    });
    const wide = (x, y) => [-0.2, 0, 0.2].filter((d) => beam(x + d * gap)?.some((q) => Math.abs(q.y - y) < 0.012 && q.rise > weak * most * 0.5)).length;
    // A digit of a ruler lies at the outer side of an outer lane and hardly reaches the inner side. A band is as strong there.
    const lift = (x, y) => Math.max(0, ...(beam(x) ?? []).filter((q) => Math.abs(q.y - y) < 0.012).map((q) => q.rise));
    const inner = (i) => (y) => all.length < 2 || i && i < all.length - 1 || lift(all[i] + (i ? -0.2 : 0.2) * gap, y) >= K.inner * Math.max(...[0.4, 0.2, 0].map((d) => lift(all[i] + (i ? d : -d) * gap, y)));
    const faint = (x) => Calc.fine(Calc.profile(base, dark, Calc.borders(all, x)), K.faintest).filter((p) => p.y < K.foot && p.rise > weak * most && wide(x, p.y) > 1).map((p) => p.y);
    const kept = all.map((x, i) => bands(all, x, weak).filter((y) => wide(x, y) >= need[i] && !ticks[i](y)));
    // Beside a very bright ladder the bands of the samples are faint. A peak far above the noise of its own lane, as thick as a band, counts if another lane has one at nearly the same height.
    const [clear, thin, thick, level] = K.pale, pale = all.map((x, i) => Calc.fine(Calc.profile(base, dark, Calc.borders(all, x)), 0).filter((p) => p.y < K.foot && p.clear > clear && p.thick > thin && p.thick < thick && wide(x, p.y) >= need[i] && !ticks[i](p.y)).map((p) => p.y));
    const ys = (ok) => [...kept.flatMap((own, i) => own.filter(ok(i))), ...ladders.flatMap(faint), ...pale.flatMap((own, i) => own.filter((y) => ok(i)(y) && pale.some((other, j) => j !== i && other.some((z) => Math.abs(z - y) < level))))];
    const last = Math.max(-1, ...ys(() => () => true)), low = [...ys(inner), ...shown.filter((y) => y <= last)]; // nothing left: then the rule about the ruler does not count
    // The top: the first strong band. If the known wells do not lie above it, also the weaker bands that go on above it in the same lane.
    const first = Math.min(1, ...all.map((x, i) => { let y = Math.min(1, ...bands(all, x, strong)); if (wells === null || wells > y) for (let up; (up = kept[i].filter((z) => z < y && y - z < K.climb)).length;) y = Math.min(...up); return y; }));
    return [Math.max(0, all[0] - gap * 0.6), wells === null ? 0 : Calc.clamp(Math.min(wells, first) - 1.4 * K.spare, 0, 1), Math.min(1, all.at(-1) + gap * 0.6), low.length ? Math.min(1, Math.max(...low) + K.spare) : last < 0 ? 1 : Math.min(1, last + K.spare)];
  },
  // Which part of two rows of lanes has the same places, from 0 to 1: the lower of the two ways round.
  alike(a, b) {
    const on = (p, q) => { if (!p.length || q.length < 2) return 0; const s = [...q].sort((x, y) => x - y), pitch = Calc.at(Calc.sort(s.slice(1).map((x, i) => x - s[i])), 0.5); return p.filter((x) => s.some((y) => Math.abs(x - y) < 0.3 * pitch)).length / p.length; };
    return Math.min(on(a, b), on(b, a));
  },
  // The lanes, found three times: in the whole frame and with a little cut off at all sides. If the frame lies slightly differently the answer may change; the most common one counts. The result has .unsure if the lanes are uneven, or if a cut at the right gives another answer for two lanes or more.
  steady(base, dark) {
    const xs = Calc.vote(base, dark), usual = Calc.at(Calc.sort(xs.slice(1).map((x, i) => x - xs[i])), 0.5), high = xs.map((x) => Math.max(0, ...Calc.fine(Calc.profile(base, dark, Calc.borders(xs, x))).map((p) => p.rise))), top = Math.max(...high);
    // Against the edge of the frame and hardly a band: that is the edge or a ruler, not a lane.
    const edge = (x, i) => xs.length > 3 && (!i || i === xs.length - 1) && Math.min(x, 1 - x) < K.near * usual && high[i] < K.hush * top;
    const list = xs.filter((x, i) => !edge(x, i)), gaps = list.slice(1).map((x, i) => x - list[i]), mean = gaps.reduce((t, v) => t + v, 0) / gaps.length;
    const uneven = gaps.length > 1 && Math.sqrt(gaps.reduce((t, v) => t + (v / mean - 1) ** 2, 0) / gaps.length) > K.ragged; // a comb is even
    const w = Math.round(base.w * (1 - K.aside)), grey = new Float32Array(w * base.h), p = usual || 0.12, far = (a) => (x) => !a.some((q) => Math.abs(q - x) < p * 0.35);
    for (let y = 0; y < base.h; y++) grey.set(base.grey.subarray(y * base.w, y * base.w + w), y * w);
    const again = Calc.lanes({ w, h: base.h, grey }, dark).map((x) => x * w / base.w), moved = list.filter((x) => x < 1 - K.aside - p * 0.2).filter(far(again)).length + again.filter(far(list)).length;
    return Object.assign(list, { other: xs.other, unsure: uneven || moved > 1 });
  },
  vote(base, dark) {
    const find = (cut) => {
      const l = Math.round(base.w * cut), t = Math.round(base.h * cut), w = base.w - 2 * l, h = base.h - 2 * t, grey = new Float32Array(w * h), whole = (x) => (x * w + l) / base.w;
      for (let y = 0; y < h; y++) grey.set(base.grey.subarray((y + t) * base.w + l, (y + t) * base.w + l + w), y * w);
      const xs = Calc.lanes({ w, h, grey }, dark);
      return Object.assign(xs.map(whole), xs.other && { other: xs.other.map(whole) });
    };
    const same = (a, b) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 0.4 * Math.min(0.2, ...a.slice(1).map((v, j) => v - a[j])));
    const holds = (a, b) => b.every((x) => a.some((q) => Math.abs(x - q) < 0.4 * Math.min(0.2, ...a.slice(1).map((v, j) => v - a[j]))));
    const [first, second] = [0, 0.012].map(find);
    if (same(first, second)) return first; // two alike: the third cannot change that
    const third = find(0.024);
    if (same(first, third)) return first;
    if (same(second, third)) {
      // One lane more in the whole frame, at the side and at the usual distance: the smaller frames cut through that lane.
      const gaps = first.slice(1).map((x, i) => x - first[i]), usual = Calc.at(Calc.sort(gaps), 0.5), at = [0, first.length - 1].find((i) => holds(first.filter((_, j) => j !== i), second));
      return second.length && first.length === second.length + 1 && at !== undefined && Math.abs(gaps.at(at && -1) / usual - 1) < K.cutoff ? Object.assign(first, { other: second }) : second;
    }
    // Three different answers: the one that has all lanes of the others, because lanes with weak bands at the sides are easily missed.
    const all = [first, second, third];
    return all.find((a) => all.every((b) => holds(a, b))) ?? first;
  },
  // Returns the middle of every lane. count: the number of lanes, or null to estimate it. If that was a close choice, the result has the other possibility as .other.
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
    const spread = Calc.sample(sharp, 60000), limit = Math.max(0.006, Calc.at(spread, 0.6) * 3, Calc.at(spread, 0.999) * 0.05), runs = [], rim = []; // rim: with the pieces that touch the side of the picture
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
          if (r - l < W / 80 || r - l >= W / 3) return;
          rim.push({ x: (l + r) / 2, w: r - l, m: Math.sqrt(top), y });
          if (l >= K.touch && r <= W - K.touch) runs.push(rim.at(-1));
        });
        a = -1;
      }
    }
    // A lane at the side can touch the edge of the picture, and a wide ladder can lie off the row. It is a lane if there are bands straight below each other: two at the distance of a lane, or more if it lies further off.
    const sides = (list, p) => {
      const beside = (near, way) => {
        const own = rim.filter((r) => (r.x - near) * way > p * 0.5 && r.w > p * 0.45 && r.w < p * 1.7), x = own.reduce((t, r) => t + r.m * r.x, 0) / own.reduce((t, r) => t + r.m, 0), far = (x - near) * way / p;
        const row = own.filter((r) => Math.abs(r.x - x) < p * 0.15), bands = row.filter((r, i) => !i || r.y - row[i - 1].y > 2).length;
        return bands >= (far < 1.25 ? 2 : K.rungs) && row.length > own.length * 0.8 && far > 0.8 && far < 1.6 ? [x] : [];
      };
      return [...beside(list[0], -1), ...list, ...beside(list.at(-1), 1)];
    };
    // The usual width of the pieces, where every place along the gel counts once: a wide ladder with many bands does not outvote the lanes.
    const byPlace = (runs) => {
      const mass = new Float64Array(W), wide = new Float64Array(W);
      for (const r of runs) for (let x = Math.max(0, Math.floor(r.x - r.w / 2)); x < Math.min(W, r.x + r.w / 2); x++) { mass[x] += r.m; wide[x] += r.m * r.w; }
      return Calc.at(Calc.sort([...wide].map((v, x) => v / mass[x]).filter((v) => v > 0)), 0.5);
    };
    // With a clear row of wells the spacing is known. Then the lanes are the even row with that spacing that lies best on the pieces of band.
    const comb = runs.length ? Calc.comb(small, W, H) : null;
    // The clearest row at an end of the gel: those are the wells. Beside light bands they are really seen, and then their spacing is right, also if a few narrow bands would fit a shorter one. A row in a protein gel is made of bands.
    const wells = comb && Math.min(comb.row, H - comb.row) < H * K.top, seen = wells && !dark;
    let even = null;
    if (comb && comb.sure > (seen ? K.seen : K.sure) && !count) {
      // With few wells in use the bands repeat every second or third well. Then even the wide bands are narrow for that spacing, and their width tells the real one.
      const byWidth = [...runs].sort((p, q) => p.w - q.w), all = runs.reduce((t, r) => t + r.m * r.w, 0);
      const width = (part) => { let t = 0; return byWidth.find((r) => (t += r.m * r.w) >= all * part).w; }, few = !seen && comb.sure < 0.85 && Math.min(width(0.8), comb.sure < K.doubt ? byPlace(runs) : W) < comb.pitch * K.few;
      // Bands in every second or third lane, or two bands per lane, give a multiple of the real spacing. The pieces of band tell which one it is.
      if (!few && !seen) {
        const all = runs.reduce((t, r) => t + r.m, 0), fit = (n) => { // n: the number of lanes in the spacing that was found
          let best = { v: -1 };
          for (let p = comb.pitch / n * 0.96; p <= comb.pitch / n * 1.04; p *= 1.005) for (let o = 0; o < p; o += p / 24) {
            const v = runs.reduce((t, r) => { const d = (r.x - o) / p; return t + r.m * (r.w > p * 1.25 ? -0.5 : Math.max(-0.5, 1 - 3.5 * Math.abs(d - Math.round(d)))); }, 0) / all;
            if (v > best.v) best = { v, p, o };
          }
          const part = new Float64Array(Math.max(1, n)); // a place that is empty all over the gel lies between two lanes
          for (const r of runs) part[Math.round((r.x - best.o) / best.p + n) % part.length] += r.m / all;
          return Math.min(...part) > K.share ? best.v : -1;
        };
        const one = fit(1), [more, n] = [2, 3, 4].map((n) => [fit(n), n]).sort((p, q) => q[0] - p[0])[0];
        if (more > one + K.part2) comb.pitch /= n; else if (one < K.none && fit(0.5) > one + K.none) comb.pitch *= 2;
      }
      const from = few ? width(0.5) * K.from : comb.pitch * 0.96, to = few ? Math.min(width(0.5) * K.to, comb.pitch * 1.04) : comb.pitch * 1.04;
      let best = null;
      for (let p = from; p <= to; p *= 1.005) {
        const usable = runs.filter((r) => r.w > p * 0.2 && r.w < p * 1.25);
        for (let o = 0; o < p; o += p / 24) {
          let v = 0;
          for (const r of usable) v += r.m * Math.max(-0.5, 1 - 3.5 * Math.abs((r.x - o) / p - Math.round((r.x - o) / p)));
          if (!best || v > best.v) best = { v, p, o, usable };
        }
      }
      const n = best ? Math.floor((W - 1 - best.o) / best.p) + 1 : 0, mass = new Float64Array(n), at = new Float64Array(n), rest = new Float64Array(n);
      for (const r of best ? best.usable : []) { const k = Math.round((r.x - best.o) / best.p), d = Math.abs((r.x - best.o) / best.p - k); if (k < 0 || k >= n) continue; if (d < 0.3) { mass[k] += r.m; at[k] += r.m * r.x; } else rest[k] += r.m; }
      const usual = Calc.at(Calc.sort(mass), 0.75), full = [...mass.keys()].filter((k) => mass[k] - rest[k] > usual * K.fill && best.o + (k - K.side) * best.p > 0 && best.o + (k + K.side) * best.p < W);
      // Half a well past the edge of the gel, with an empty well next to it and little in it: that is the edge itself, not a lane.
      if (full.length > 1 && full[1] > full[0] + 1 && mass[full[0]] < usual * K.thin && best.o + (full[0] - K.cut) * best.p < 0) full.shift();
      if (full.length > 1 && full.at(-2) < full.at(-1) - 1 && mass[full.at(-1)] < usual * K.thin && best.o + (full.at(-1) + K.cut) * best.p > W) full.pop();
      if (full.length) {
        const list = Array.from({ length: full.at(-1) - full[0] + 1 }, (_, i) => { const k = full[0] + i; return mass[k] > usual * K.fill ? at[k] / mass[k] : best.o + k * best.p; });
        even = sides(list, best.p);
      }
    }
    const pile = (runs) => { // the places where the middles of the pieces pile up
      if (!runs.length) return [];
      let list = [], pitch = 0;
      const byWidth = [...runs].sort((p, q) => p.w - q.w), all = byWidth.reduce((t, r) => t + r.m * r.w, 0);
      let t = 0;
      const pile = new Float64Array(W), heavy = byWidth.find((r) => (t += r.m * r.w) >= all * 0.5).w;
      const place = byPlace(runs), usual = place < heavy * K.bulk ? place : heavy;
      for (const r of runs) if (r.w > usual * 0.5 && r.w < usual * 1.45) pile[Math.min(W - 1, Math.floor(r.x))] += r.m;
      const s = Calc.smooth(Calc.smooth(pile, usual * 0.12), usual * 0.12), tops = [];
      for (let x = 0; x < W; x++) if (s[x] > 0 && s[x] >= (s[x - 1] ?? 0) && s[x] > (s[x + 1] ?? 0)) tops.push({ x: x + 0.5, m: s[x] });
      tops.sort((p, q) => q.m - p.m);
      const least = (Calc.at(Calc.sort(tops.slice(0, 40).map((p) => p.m)), 0.5) || 0) * 0.12;
      for (const p of tops) if (p.m > least && list.every((q) => Math.abs(q.x - p.x) > usual * 0.85)) list.push(p);
      list.sort((p, q) => p.x - q.x);
      const gaps = list.slice(1).map((p, i) => p.x - list[i].x), near = Calc.at(Calc.sort(gaps), 0.2);
      pitch = gaps.length ? Calc.at(Calc.sort(gaps.filter((g) => g < near * 1.4)), 0.5) : usual * 1.3;
      // With only wells 2, 4 and 7 in use, the smallest distance is two wells. Then a half or a third of it fits all distances, and a band still fits in it.
      const off = (p) => Math.max(...gaps.map((g) => Math.abs(g / p - Math.round(g / p)))), part = gaps.length > 1 && off(pitch) > K.split && [2, 3].find((k) => off(pitch / k) < K.snug && usual < pitch / k);
      if (part) pitch /= part;
      // Two tops closer together than the lanes are, belong to one wide lane, such as a ladder with more volume.
      list = list.reduce((out, p) => { const q = out.at(-1); if (q && p.x - q.x < pitch * 0.8) out[out.length - 1] = { x: (p.x + q.x) / 2, m: Math.max(p.m, q.m) }; else out.push(p); return out; }, []);
      const typical = Calc.at(Calc.sort(list.map((p) => p.m)), 0.5); // hardly anything at the sides: a stain or the edge of the gel
      while (list.length > 1 && list[0].m < typical * 0.25) list.shift();
      while (list.length > 1 && list.at(-1).m < typical * 0.25) list.pop();
      const filled = []; // an open place of a lane or more: lanes without bands
      list.forEach((p, i) => { if (i) { const n = Math.round((p.x - list[i - 1].x) / pitch); for (let k = 1; k < n; k++) filled.push(list[i - 1].x + (p.x - list[i - 1].x) * k / n); } filled.push(p.x); });
      list = filled;
      return !count && list.length > 1 ? sides(list, pitch) : list;
    };
    let list = pile(runs), other = null;
    if (!count && rim.length) { // Lying on an even row is not needed: if separate lanes explain nearly all pieces of band and the even row does not, or is mostly empty, then those are the lanes.
      const fit = (xs) => {
        const gaps = Calc.sort(xs.slice(1).map((x, i) => x - xs[i])), p = Calc.at(gaps, 0.5) || W / 4, mass = xs.map(() => 0);
        let v = 0, all = 0;
        for (const r of rim) {
          const k = xs.reduce((b, x, i) => (Math.abs(x - r.x) < Math.abs(xs[b] - r.x) ? i : b), 0), d = Math.abs(xs[k] - r.x) / p;
          all += r.m; v += r.m * (r.w > p * 1.25 ? -0.5 : Math.max(-0.5, 1 - 3.5 * d));
          if (d < 0.3) mass[k] += r.m;
        }
        return { xs, v: v / all, empty: mass.filter((m) => m < Calc.at(Calc.sort(mass), 0.75) * K.fill).length / xs.length };
      };
      // Most combs for protein gels have ten wells. If the lanes are uneven or closer together, and an even row of ten explains the pieces of band clearly better, then that is the row: wider lanes fit a little better on any gel. It gives no lanes past the outermost ones.
      const now = even ?? list, gaps = now.slice(1).map((x, i) => x - now[i]), usual = Calc.at(Calc.sort(gaps), 0.5), [from, to] = K.ten.map((v) => v * W);
      if (dark && now.length > 3 && (Math.min(...gaps) < usual * K.uneven[0] || Math.max(...gaps) > usual * K.uneven[1] || usual < from)) {
        let best = null;
        for (let p = from; p <= to; p *= 1.01) for (let o = p * 0.2; o + 9 * p <= W - p * 0.2; o += p / 20) {
          const v = rim.reduce((t, r) => { const k = Math.round((r.x - o) / p); return t + r.m * (k < 0 || k > 9 || r.w > p * 1.25 ? -0.5 : Math.max(-0.5, 1 - 3.5 * Math.abs((r.x - o) / p - k))); }, 0);
          if (!best || v > best.v) best = { v, p, o };
        }
        const ten = Array.from({ length: 10 }, (_, k) => { const c = best.o + k * best.p, own = rim.filter((r) => Math.abs(r.x - c) < best.p * 0.3), m = own.reduce((t, r) => t + r.m, 0); return m ? own.reduce((t, r) => t + r.m * r.x, 0) / m : c; });
        const inside = ten.filter((x) => x > now[0] - best.p / 2 && x < now.at(-1) + best.p / 2);
        if (inside.length > 2 && fit(ten).v > fit(now).v + K.ahead) even = list = inside;
      }
      const sets = [even ?? list, list, pile(rim)].filter((xs) => xs.length).map(fit), clear = (a, b) => b.v > K.clear && (b.v > a.v + K.lead || (a.empty > K.idle && b.v > a.v - 0.02));
      const more = (a, b) => b.length === a.length + 1 && a.every((x) => b.some((q) => Math.abs(q - x) < W / a.length * 0.2)); // the same lanes and one at the side
      other = sets.reduce((a, b) => (clear(a, b) ? b : a), sets[0])?.xs; // a picture of a few pixels can have no set at all
      list = sets.reduce((a, b) => (clear(a, b) || ((!wells || more(a.xs, b.xs)) && b.v > a.v + K.any) ? b : a), sets[0])?.xs ?? [];
    }
    // Light marks over the whole height at one side, and closer to the next lane than the lanes are to each other: a printed ruler.
    if (!count && !dark) for (const end of [0, -1]) {
      if (list.length < 3) break;
      const x = list.at(end), gaps = list.slice(1).map((v, i) => v - list[i]), p = Calc.at(Calc.sort(gaps), 0.5), marks = Array.from({ length: 10 }, () => new Set());
      for (const r of rim) if (Math.abs(r.x - x) < p * 0.4) marks[Calc.clamp(Math.floor((r.y / H - 0.03) / 0.094), 0, 9)].add(r.y);
      if (gaps.at(end) < p * K.tight && marks.filter((s) => s.size > H * 0.094 * K.ruler).length > 8) list.splice(end, 1);
    }
    // A wide ladder that is darkest at both sides gives two lanes: they have the same bands, and those go on in between, but not towards the next lane.
    if (!count) for (const end of [0, 1]) {
      if (list.length < 3) break;
      const i = end ? list.length - 2 : 0, near = list[end ? i : 1], next = list[end ? i - 1 : 2], [l, m, r, gap] = [list[i], (list[i] + list[i + 1]) / 2, list[i + 1], (near + next) / 2].map((x) => Array.from({ length: H }, (_, y) => sharp[y * W + Math.min(W - 1, Math.floor(x))]));
      let bands = 0, both = 0, mid = 0, off = 0, open = 0;
      for (let y = 0; y < H; y++) {
        const a = Math.min(l[y], r[y]);
        if (a > limit && !(Math.min(l[y - 1], r[y - 1]) > limit)) bands++;
        both += a; off += Math.abs(l[y] - r[y]); mid += Math.min(a, m[y]); open += Math.min(a, gap[y]);
      }
      if (bands > K.least && mid > both * K.through && mid > open * 2 && off < both * K.twin) list.splice(i, 2, (list[i] + list[i + 1]) / 2);
    }
    if (!count || list.length === count) return Object.assign(list.map((x) => x / W), other && other.join() !== list.join() && { other: other.map((x) => x / W) });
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
      const rise = Calc.rise(s, y);
      if (rise > floor && d[y] > 0) found.push({ y: (y + 0.5) / h, rise });
    }
    return found;
  },
  // For a ladder: also bands that nearly touch. Looks at what stands out from the 1/30 of the lane around it.
  fine(profile, least = 5) {
    const h = profile.length, s = Calc.smooth(Calc.smooth(profile, h / 1000), h / 1000), wide = Calc.smooth(Calc.smooth(s, h / 60), h / 60), d = s.map((v, i) => v - wide[i]);
    const edge = Math.max(2, Math.round(h * 0.01)), found = [];
    for (let y = edge; y < h - edge; y++) if (d[y] >= d[y - 1] && d[y] > d[y + 1]) found.push({ y: (y + 0.5) / h, rise: Calc.rise(d, y) });
    // Above the noise. In a lane full of clear bands the bands count as noise too, so there a part of the strongest bands is enough.
    const strong = found.map((p) => p.rise).sort((p, q) => q - p)[4] || 0, floor = Math.max(0.001, Math.min(Calc.at(Calc.sort(d.map(Math.abs)), 0.5) * least, strong * K.cap * least));
    const noise = Calc.at(Calc.sort(d.map(Math.abs)), 0.5) || 1e-9, half = (p, way) => { const y = Math.floor(p.y * h); let i = y; while (i > 0 && i < h - 1 && d[i] > d[y] - p.rise / 2) i += way; return Math.abs(i - y); };
    return found.filter((p) => p.rise > floor).map((p) => ({ ...p, clear: p.rise / noise, get thick() { return (half(p, -1) + half(p, 1)) / h; } })); // clear: times the noise of this lane, thick: height of the band at half its rise
  },
  // The area of the band at y above a straight line between its two feet. The feet lie at 2.6 times the half width, so a wide band counts as fully as a narrow one; never past the lowest point towards another band.
  area(profile, y, others = []) {
    const h = profile.length, s = Calc.smooth(Calc.smooth(profile, h / 500), h / 500), near = Math.max(1, Math.round(h * 0.01)); let c = Calc.clamp(Math.floor(y * h), 0, h - 1);
    for (let n = 0; n < near; n++) { const up = [c - 1, c + 1].filter((i) => s[i] > s[c]).sort((i, k) => s[k] - s[i])[0]; if (up === undefined) break; c = up; } // to the top of this band, not onto a stronger one beside it
    const deep = (way) => { let m = s[c]; for (let i = c; i >= 0 && i < h && s[i] <= s[c] + 1e-6; i += way) m = Math.min(m, s[i]); return m; }; // the top of an overexposed band is flat
    const half = (s[c] + Math.max(deep(-1), deep(1))) / 2, foot = (way) => {
      const other = others.map((v) => Math.floor(v * h)).filter((v) => (v - c) * way > near).sort((a, b) => (a - b) * way)[0], stop = other ?? (way < 0 ? 0 : h - 1); let low = c, i = c;
      for (let k = c; k !== stop + way; k += way) if (s[k] < s[low]) low = k;
      while (i !== stop && s[i] > half) i += way;
      const to = c + way * Math.max(3, Math.ceil(Math.abs(i - c) * 2.6));
      return other !== undefined && (to - low) * way > 0 ? low : Calc.clamp(to, 0, h - 1);
    }, a = foot(-1), b = foot(1);
    let sum = 0; for (let i = a; i <= b; i++) sum += profile[i] - (s[a] + (s[b] - s[a]) * (i - a) / (b - a || 1));
    return { sum: Math.max(0, sum), a, b };
  },
  // Share of the pixels of a band, from row a to b in the middle of the lane, that are at the end of the scale.
  atEnd(mask, w, [l, r], a, b) {
    const m = (l + r) / 2, k = (r - l) * 0.3, x0 = Calc.clamp(Math.floor((m - k) * w), 0, w - 1), x1 = Calc.clamp(Math.ceil((m + k) * w), x0 + 1, w); let n = 0;
    for (let y = a; y <= b; y++) for (let x = x0; x < x1; x++) n += mask[y * w + x];
    return n / ((b - a + 1) * (x1 - x0));
  },
  rise(s, y) { // how deep it goes down on both sides before something higher comes
    let l = s[y], r = s[y];
    for (let i = y; i >= 0 && s[i] <= s[y]; i--) l = Math.min(l, s[i]);
    for (let i = y; i < s.length && s[i] <= s[y]; i++) r = Math.min(r, s[i]);
    return s[y] - Math.max(l, r);
  },
  // Is this a band? fine() can see one in flat gel between two strong bands, and a speck of dust is one too. A band rises above the gel over and under it in at least two of three narrow strips of the lane (all: in every strip, for a weak band).
  // Looks 8% of the height far, past the flat top of an overloaded band; the edge of the gel goes on for longer.
  stands(base, dark, x, gap, { y, rise }, all = false) {
    const lift = (m) => {
      const p = Calc.profile(base, dark, [Math.max(0, m - gap * 0.1), Math.min(1, m + gap * 0.1)]), h = p.length, s = Calc.smooth(Calc.smooth(p, h / 1000), h / 1000), at = Math.round(y * h - 0.5), near = Math.max(1, Math.round(h * 0.004)), far = Math.round(h * 0.08);
      let top = at;
      for (let i = Math.max(0, at - near); i <= Math.min(h - 1, at + near); i++) if (s[i] > s[top]) top = i;
      return s[top] - Math.max(Math.min(...s.subarray(Math.max(0, top - far), top + 1)), Math.min(...s.subarray(top, top + far + 1)));
    };
    const strips = [-0.2, 0, 0.2].map((d) => x + d * gap).filter((m) => m > 0.005 && m < 0.995);
    return strips.filter((m) => lift(m) > rise * K.stands).length >= Math.min(all ? 3 : 2, strips.length);
  },
  // Lanes further apart than the wells of any usual comb: probably some were missed, or they lie between the real ones.
  sparse(xs) { const all = [...xs].sort((a, b) => a - b); return all.length > 1 && Calc.at(Calc.sort(all.slice(1).map((x, i) => x - all[i])), 0.5) > K.sparse; },
  // In a noisy photo every scan line is a small peak, and in a lane without bands nothing else shows that. Only for DNA: in a protein lane full of bands the bands themselves are the noise.
  grainy: (p, protein) => !protein && p.clear < K.grain,
  // From which height a band is still measured. DNA: clearly above the usual peak of the gel. A protein gel has lanes full of bands, so there the usual peak is a band itself and says less.
  weakest(strong, usual, protein) { return Math.max(strong * K.dim, Math.min(usual * K.above, protein ? strong * K.dimmed : Infinity)); },
  // With few bands in a gel the usual peak is a band itself, and then weakest() asks too much. These weak peaks are bands all the same: alone, far above the noise of their lane, over the whole lane, and they stop beside it. list: all peaks of the lane, have: those already taken.
  lone(base, dark, xs, x, gap, strong, list, have) {
    return list.filter((p) => !have.includes(p) && p.rise > strong * K.dim && p.clear > K.clean && !list.some((q) => q.rise > p.rise && Math.abs(q.y - p.y) < K.lone) && Calc.stands(base, dark, x, gap, p, true) && Calc.across(base, dark, xs, x, p.y) < K.within);
  },
  // Two bands of protein that touch: the weaker one is only a shoulder of the stronger one. It shows when little of the lane around it counts, at the same height in all three strips. have: the bands already seen.
  twins(base, dark, x, gap, [from, to], have) {
    const crisp = (a, b) => {
      const p = Calc.profile(base, dark, [Math.max(0, a), Math.min(1, b)]), h = p.length, s = Calc.smooth(Calc.smooth(p, h / 1000), h / 1000), wide = Calc.smooth(Calc.smooth(s, h / 130), h / 130), d = s.map((v, i) => v - wide[i]), found = [];
      for (let y = 3; y < h - 3; y++) if (d[y] >= d[y - 1] && d[y] > d[y + 1] && d[y] > 0) found.push({ y: (y + 0.5) / h, rise: Calc.rise(d, y) });
      return found;
    };
    const strips = [-0.2, 0, 0.2].map((d) => x + d * gap).filter((m) => m > 0.005 && m < 0.995).map((m) => crisp(m - gap * 0.1, m + gap * 0.1)), far = (p) => Math.min(...have.map((q) => Math.abs(q.y - p.y)));
    return crisp(from, to).filter((p) => far(p) > 0.009 && far(p) < 0.05 && strips.every((list) => list.some((q) => Math.abs(q.y - p.y) < 0.006 && q.rise > p.rise * 0.7)));
  },
  // A band thicker than the piece of lane that fine() looks at can have no top there. These are tops in a wider look, without a band on them yet. Not high in the gel, where the wells are.
  broad(base, dark, xs, x, gap, profile, strong, have) {
    const h = profile.length, s = Calc.smooth(Calc.smooth(profile, h / 200), h / 200), [from, to, least, most, within] = K.broad, near = h * 0.008;
    return Calc.peaks(profile, 0.05).filter((p) => {
      if (!(p.y > from && p.y < to && p.rise > strong * least)) return false;
      const i = Math.round(p.y * h - 0.5), half = s[i] - p.rise / 2; let a = i, b = i; while (a > 0 && s[a] > half) a--; while (b < h - 1 && s[b] > half) b++;
      return b - a < h * most && !have.some((q) => q.y * h >= a - near && q.y * h <= b + near) && Calc.stands(base, dark, x, gap, p) && Calc.across(base, dark, xs, x, p.y) < within;
    });
  },
  // A strong band is thicker than the piece of lane that fine() looks at, so there it sees the edge. This puts every place in the middle of its band, at half its height. Bands that touch stay where they are. others: the bands of this lane, also those without a mark. Returns the new places, in the same order.
  amid(profile, places, others = []) {
    const h = profile.length, far = Math.round(h * 0.06), up = (y) => { let i = Calc.clamp(Math.round(y * h - 0.5), 0, h - 1); for (let k = h * 0.01; k > 0; k--) i = profile[i - 1] > profile[i] ? i - 1 : profile[i + 1] > profile[i] ? i + 1 : i; return i; };
    const band = (y) => {
      const i = up(y), top = profile[i], foot = (way) => { let low = top; for (let j = i; j >= 0 && j < h && Math.abs(j - i) < far && profile[j] <= top + 0.02; j += way) low = Math.min(low, profile[j]); return low; }, half = (top + Math.max(foot(-1), foot(1))) / 2;
      let a = i, b = i; while (a > 0 && profile[a - 1] > half) a--; while (b < h - 1 && profile[b + 1] > half) b++;
      return a > 0 && b < h - 1 ? [a / h, (b + 1) / h] : [y, y];
    };
    const all = places.map(band), free = places.map((y, i) => y > all[i][0] && y < all[i][1] && all.every(([a, b], k) => k === i || (places[k] <= all[i][0] || places[k] >= all[i][1]) && (b <= all[i][0] || a >= all[i][1]))); // no other band in it
    const range = others.length ? Calc.at(Calc.sort([...profile]), 1) - Calc.at(Calc.sort([...profile]), 0) : 0, dip = (y, o) => { const i = up(y), j = up(o); return Math.min(profile[i], profile[j]) - Math.min(...profile.slice(Math.min(i, j), Math.max(i, j) + 1)) >= range * K.notch; };
    places.forEach((y, i) => { if (free[i] && others.some((o) => o > all[i][0] && o < all[i][1] && Math.abs(o - y) > 0.01 && dip(y, o))) free[i] = false; });
    return places.map((y, i) => (free[i] ? (all[i][0] + all[i][1]) / 2 : y));
  },
  // How much of a peak at height y goes on between the lanes, on the side where it is least: about 0 for a band, about 1 for the dye front or a line over the gel.
  across(base, dark, xs, x, y) {
    const order = [...xs].sort((p, q) => p - q), gap = order.length > 1 ? Calc.at(Calc.sort(order.slice(1).map((v, i) => v - order[i])), 0.5) : 0.2, [a, b] = Calc.borders(xs, x);
    const strip = (m, r) => { const s = Calc.profile(base, dark, [Math.max(0, m - r / 0.6), Math.min(1, m + r / 0.6)]); return Calc.smooth(Calc.smooth(s, s.length / 1000), s.length / 1000); };
    const lift = (s, near) => { const h = s.length, at = Math.round(y * h - 0.5), n = Math.max(1, Math.round(h * near)), far = Math.round(h * 0.08); let t = Calc.clamp(at - n, 0, h - 1); for (let i = t; i <= Math.min(h - 1, at + n); i++) if (s[i] > s[t]) t = i; return s[t] - Math.max(Math.min(...s.subarray(Math.max(0, t - far), t + 1)), Math.min(...s.subarray(t, t + far + 1))); };
    return Math.min(...[a, b].map((m) => lift(strip(m, gap * 0.04), 0.01))) / Math.max(lift(strip((a + b) / 2, gap * 0.1), 0.004), 1e-6);
  },
  // A line, a frame or the edge of the gel: it runs on past both sides of the lane, and is as strong everywhere. Bands of two lanes that touch are weaker where they meet.
  // And it is about as strong in every lane of the gel: bands of lanes without any gap between them, as in a virtual gel, differ.
  drawn(base, dark, xs, x, y) {
    if (Calc.across(base, dark, xs, x, y) < K.drawn[0]) return false;
    const { h } = base, [a, b] = Calc.borders(xs, x), w = b - a, at = Math.round(y * h - 0.5), near = Math.round(h * 0.008), far = Math.round(h * 0.03);
    const lift = (m) => {
      const s = Calc.smooth(Calc.smooth(Calc.profile(base, dark, [Math.max(0, m - w * 0.07), Math.min(1, m + w * 0.07)]), h / 1000), h / 1000); let t = Calc.clamp(at, 0, h - 1);
      for (let i = Math.max(0, at - near); i <= Math.min(h - 1, at + near); i++) if (s[i] > s[t]) t = i;
      return s[t] - Math.max(Math.min(...s.subarray(Math.max(0, t - far), t + 1)), Math.min(...s.subarray(t, t + far + 1)));
    };
    const lifts = Array.from({ length: 13 }, (_, i) => x + (i - 6) / 8 * w).filter((m) => m > 0.01 && m < 0.99).map(lift), own = lift(x);
    return Math.min(...lifts) > K.drawn[1] * Calc.at(Calc.sort(lifts), 0.5) && xs.every((m) => { const r = lift(m) / own; return r > K.drawn[2] && r < 1 / K.drawn[2]; });
  },
  // A very strong band has a flat top, and then fine() sees its two edges. Edges without a dip between them become one band again. bands: from top to bottom.
  whole(profile, bands) {
    const h = profile.length, at = (y) => Calc.clamp(Math.round(y * h - 0.5), 0, h - 1), low = (a, b) => Math.min(...profile.subarray(Math.max(0, a), Math.min(h, b + 1))), far = Math.round(h * 0.06), out = [];
    for (const p of bands) {
      const q = out.at(-1), a = q && at(q.end), b = at(p.y), top = q && Math.min(profile[a], profile[b]);
      if (q && top - low(a, b) < 0.01 * (top - Math.max(low(a - far, a), low(b, b + far)))) Object.assign(q, p.rise > q.rise ? { rise: p.rise, clear: p.clear } : {}, { y: (q.start + p.y) / 2, end: p.y });
      else out.push({ ...p, start: p.y, end: p.y });
    }
    return out;
  },
  snap(profile, y, reach = 0.02) { // the middle of the band nearest to a click; of bands that touch, the top of the nearest one
    const h = profile.length, all = Calc.peaks(profile, 0.01), near = all.filter((p) => Math.abs(p.y - y) <= reach).sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0];
    return near ? Calc.amid(profile, all.map((p) => p.y))[all.indexOf(near)] : Calc.clamp(y, 0.5 / h, 1 - 0.5 / h);
  },
  // Which peak is which ladder band? In a gel the largest pieces stay close together and so do the smallest ones: place = top + length / (1 + (size / middle) ^ 0.8).
  // Tries every pair of bands as anchors with a range of middles and keeps the best fit.
  // bright: sizes that the maker loads more of. Returns { score, hits: [{ y, size }] }; the score is about the number of bands that fit.
  fit(peaks, sizes, bright = [], [middle, slope, usualRun = K.k, low = K.low, exact = 0, crowd = K.crowd, plenty = K.plenty, far = K.far] = [0, K.h]) {
    const none = { score: 0, hits: [] }, P = [...peaks].sort((a, b) => b.rise - a.rise).slice(0, 24).sort((a, b) => a.y - b.y), n = P.length, m = sizes.length;
    if (n < 3 || m < 3) return none;
    const order = Calc.sort(P.map((p) => p.rise)), usual = Calc.at(order, 0.6), weight = P.map((p) => Math.min(1, p.rise / usual)), left = [0]; // left: what the bands from here on can still add
    for (let i = n - 1; i >= 0; i--) left.unshift(left[0] + K.faint + (1 - K.faint) * weight[i]);
    const most = Math.min(m, left[0]) + bright.length * 1.5 * K.bright - crowd * m * Math.max(0, n - plenty);
    const strong = Calc.at(order, 1 - 10 / n), anchor = [...P.keys()].filter((i) => P[i].rise >= strong); // the ten strongest
    let best = { score: Calc.floor ?? 0, hits: [] }; // floor: a fit below this is not worth looking for
    const mid = middle || Math.sqrt(sizes[0] * sizes[m - 1]), place = new Float64Array(m), { kmin, kmax } = K;
    for (let c = mid / 3; c < mid * 3.1; c *= 1.25) {
      const u = sizes.map((s) => 1 / (1 + (s / c) ** slope)), curve = middle ? K.pc * Math.log(c / middle) ** 2 : 0;
      for (const i of anchor) for (const j of anchor) if (j > i + 1) for (let a = 0, y = P[i].y, d = P[j].y - y; a < m - 2; a++) for (let b = a + 2, ua = u[a]; b < m; b++) {
        const k = d / (u[b] - ua), top = y - k * ua;
        if (k < kmin || k > kmax || top < -0.1) continue;
        const cost = curve + K.pk * Math.log(k / usualRun) ** 2;
        if (most - cost <= best.score) continue;
        for (let q = 0; q < m; q++) place[q] = top + k * u[q];
        const r = Calc.match(P, place, weight, sizes, bright, low, crowd, plenty, K.tol, best.score + cost, left);
        if (r && r.score - cost > best.score) best = { ...r, score: r.score - cost, c, top, k, slope };
      }
    }
    // The search takes large steps. If the curve is known to be exact, it is laid through all the bands that were found, and what lies off it counts against the ladder.
    for (let round = 0; exact && best?.hits?.length >= 3 && round < 3; round++) {
      let near = null;
      for (let c = best.c / 1.25; c < best.c * 1.26; c *= 1.03) {
        const X = best.hits.map((q) => 1 / (1 + (q.size / c) ** slope)), Y = best.hits.map((q) => q.y), t = X.length, mx = X.reduce((p, v) => p + v, 0) / t, my = Y.reduce((p, v) => p + v, 0) / t;
        const k = X.reduce((p, v, i) => p + (v - mx) * (Y[i] - my), 0) / X.reduce((p, v) => p + (v - mx) ** 2, 0), top = my - k * mx, off = X.reduce((p, v, i) => p + (Y[i] - top - k * v) ** 2, 0) / t;
        if (!near || off < near.off) near = { c, k, top, off };
      }
      const { c, k, top } = near, r = k > K.kmin && Calc.match(P, sizes.map((v) => top + k / (1 + (v / c) ** slope)), weight, sizes, bright, low, crowd, plenty, K.close2);
      if (!r) break;
      const score = r.score - (middle ? K.pc * Math.log(c / middle) ** 2 : 0) - K.pk * Math.log(k / usualRun) ** 2 - exact * Math.min(1, Math.sqrt(near.off) / K.close2);
      best = { ...r, score, c, top, k, slope };
    }
    return { ...(best.hits.length ? best : none), P, weight, far };
  },
  // No gel follows the curve exactly. Once the ladder is chosen, walk from the middle bands to both ends: the shift against the curve tells where the next band must be.
  // Weaker peaks count here too. None of this counts for the choice, because with it a wrong ladder fits better too.
  finish(best, sizes, peaks, bright = [], dna = false) {
    if (best.hits.length < 5) return best.hits;
    const model = sizes.map((v) => best.top + best.k / (1 + (v / best.c) ** best.slope)), shift = new Map(), from = (best.hits.length >> 1) - 1;
    for (const h of best.hits.slice(from, from + 3)) { const i = sizes.indexOf(h.size); shift.set(i, h.y - model[i]); }
    const line = (p, q, i) => shift.get(p) + (shift.get(q) - shift.get(p)) * (model[i] - model[p]) / (model[q] - model[p]);
    const usual = Calc.at(Calc.sort(best.hits.map((h) => peaks.find((p) => p.y === h.y)?.rise ?? 0)), 0.5);
    const look = (i, near, gap) => { // near: the bands already known, nearest first. The largest band may lie further off if all others are there.
      const y = model[i] + (near.length < 3 ? line(near[1], near[0], i) : 2 * line(near[1], near[0], i) - line(near[2], near[0], i)), taken = [...shift].map(([k, v]) => model[k] + v);
      const away = (p) => Math.abs(p.y - y) / gap + K.speck * Math.max(0, 1 - p.rise / usual / 0.5); // a clear band a little further off goes before a speck
      const p = peaks.filter((q) => Math.abs(q.y - y) < gap * (shift.size === sizes.length - 1 && !i ? 1 : i && i < sizes.length - 1 ? best.far : 0.5) && !taken.some((v) => Math.abs(v - q.y) < 1e-6)).sort((p, q) => away(p) - away(q))[0];
      if (p) shift.set(i, p.y - model[i]);
    };
    const known = () => [...shift.keys()].sort((p, q) => p - q), first = known();
    for (let i = first[0]; i < first[2]; i++) if (!shift.has(i)) look(i, known().sort((p, q) => Math.abs(p - i) - Math.abs(q - i)).slice(0, 2), model[i + 1] - model[i]);
    for (let i = first[2] + 1; i < sizes.length; i++) look(i, known().slice(-3).reverse(), model[i] - model[i - 1]);
    for (let i = first[0] - 1; i >= 0; i--) look(i, known().slice(0, 3), model[i + 1] - model[i]);
    const hits = known().map((i) => ({ y: model[i] + shift.get(i), size: sizes[i] }));
    const [plain, full] = [best.hits, hits].map((list) => Calc.lit(list, sizes, peaks, bright, usual));
    const lost = dna && plain.some((h) => peaks.some((p) => Math.abs(p.y - h.y) < 1e-6 && p.rise > usual / 2) && !full.some((q) => Math.abs(q.y - h.y) < 1e-6)); // a clear band would lose its size, to a speck
    const list = hits.length >= best.hits.length - 1 && !lost ? full : plain;
    return dna && list.length > 5 && sizes.indexOf(list[1].size) - sizes.indexOf(list[0].size) > 2 ? list.slice(1) : list; // the top size alone, with two or more missing below it, can be any of them
  },
  // The small end of Precision Plus, from 37 kDa down: every clear band gets the next size, so none is passed over, and the last clear band gets none, because that is nearly always the dye front.
  // 25 lies further from 37 than 37 from 50. If it seems otherwise, 37 itself is doubtful and nothing changes.
  lower(marks, peaks) {
    const at = (size) => marks.find((m) => m.size === size)?.y, from = at(37), rest = marks.filter((m) => m.size >= 37);
    if (from === undefined || at(50) === undefined) return marks;
    const near = (y) => peaks.reduce((p, q) => (Math.abs(q.y - y) < Math.abs(p.y - y) ? q : p)).rise, usual = Calc.at(Calc.sort(rest.map((m) => near(m.y))), 0.5), bands = peaks.filter((p) => p.y > from + K.apart && p.rise >= usual * K.evident);
    if (!bands.length || bands[0].y - from < from - at(50)) return marks;
    const list = [...rest, ...bands.slice(0, -1).slice(0, 4).map((p, i) => ({ y: p.y, size: [25, 20, 15, 10][i] }))], on = (m, y) => Math.abs(m.y - y) < K.apart, last = marks.reduce((p, q) => (q.y > p.y ? q : p));
    if (list.some((m) => at(m.size) !== undefined && marks.some((q) => q.size < m.size && on(q, m.y)))) return marks; // it would take the place of a smaller size: there is a faint band in between
    return list.length > marks.length - 2 ? list : marks.filter((m) => m !== last || !on(m, bands.at(-1).y)); // too many would go: bands are there that are not clear, so only the front goes
  },
  // A size that the maker loads more of has no band yet: then it is the strong band between its neighbours, or a neighbour that is much too strong for its own size.
  lit(hits, sizes, peaks, bright, usual) {
    const list = [...hits].sort((a, b) => a.y - b.y), rise = (h) => peaks.find((p) => Math.abs(p.y - h?.y) < 1e-6)?.rise ?? 0;
    for (const s of bright) {
      const j = list.findIndex((h) => h.size < s), a = list[j - 1], b = list[j];
      if (j < 1 || a.size === s) continue;
      const free = peaks.filter((p) => p.y > a.y + 1e-6 && p.y < b.y - 1e-6).sort((p, q) => q.rise - p.rise)[0];
      if (free && free.rise > usual && free.rise > 1.5 * rise(b)) list.splice(j, 0, { y: free.y, size: s });
      else if (sizes.indexOf(b.size) === sizes.indexOf(s) + 1 && !bright.includes(b.size) && rise(b) > usual && rise(b) > 2 * rise(list[j + 1])) list[j] = { ...b, size: s };
    }
    return list;
  },
  match(P, place, weight, sizes, bright, low, crowd = K.crowd, plenty = K.plenty, far = K.tol, least = -Infinity, left = null) { // null if it cannot get above least
    const m = place.length, n = P.length, at = [], idx = [], ys = P.ys ??= Float64Array.from(P, (p) => p.y), { miss, end, out, faint, off } = K; // this runs up to a million times per photo
    const lost = crowd * m * Math.max(0, n - plenty), spare = bright.length * 1.5 * K.bright - lost, cheap = Math.min(miss, end, low); // with many bands in a lane, some fit by chance
    let score = 0, z = 0, owed = 0, passed = 0;
    for (let q = 0; q < m; q++) {
      if (left && score - owed * cheap - passed + Math.min(m - q, left[z]) + spare <= least) return null; // even if all the others fit perfectly
      const y = place[q], gap = Math.min(q ? y - place[q - 1] : 1, q < m - 1 ? place[q + 1] - y : 1), allow = Math.max(0.003, Math.min(far, gap * 0.35));
      let k = -1;
      while (z < n && ys[z] < y - allow) passed += weight[z++] * out;
      for (let e = z; e < n && ys[e] <= y + allow; e++) if (k < 0 || Math.abs(ys[e] - y) < Math.abs(ys[k] - y)) k = e;
      if (k < 0) { if (y < 1) owed += gap < 0.007 ? 0.3 : 1; continue; }
      score -= owed * (idx.length ? miss : end); owed = 0; // a band missing in the middle counts more than at an end
      score += (faint + (1 - faint) * weight[k]) * (1 - off * (Math.abs(ys[k] - y) / allow) ** 2);
      at.push(q); idx.push(k); z = k + 1;
    }
    score -= owed * low; // below the last band found: ran off the gel or into the front
    score -= lost;
    if (idx.length < 3 || score + bright.length * 1.5 * K.bright <= least) return null;
    const over = bright.over ? sizes.indexOf(bright.over) : -1, rise = (q) => (at.includes(q) ? P[idx[at.indexOf(q)]].rise : 0);
    if (over > 1 && rise(over - 1) > K.over * rise(over - 2) && rise(over) < K.over * rise(over - 1)) return null; // the strong band has the name of its neighbour: one band off
    if (over > 1 && K.over * rise(over) < Math.max(rise(over - 1), rise(over - 2))) return null; // the strong band is weaker than the ones above it: another ladder
    const main = bright.main ? sizes.indexOf(bright.main) : -1;
    if (main > 1) { // by far the strongest band; in a bright photo its top can be split, so everything between its neighbours counts
      const next = at.findIndex((q) => q > main), prev = at.findLastIndex((q) => q < main), mid = Math.max(0, ...P.slice(prev < 0 ? 0 : idx[prev] + 1, next < 0 ? n : idx[next]).map((p) => p.rise));
      if (Math.max(rise(main - 1), rise(main - 2)) > K.over * mid) return null; // a neighbour is stronger: one band off
    }
    if (bright.known && over > 1 && K.over * rise(over) < Math.max(...at.filter((q) => q < over && sizes[q] < 1000).map(rise))) return null;
    if (bright.known && main > 1) { // in a bright photo the strongest band is cut off, and then a ladder two or three bands off fits best
      const up = (i) => P[idx[i]].rise, n = at.length - 1, last = P[idx[n]];
      if (at.some((q, i) => i && q > main && (at[i - 1] >= main && q - at[i - 1] > 1 || i < n && up(i) < K.hollow * Math.min(up(i - 1), up(i + 1))))) return null; // the bands below it lie well apart: none can be missing, or be a speck
      if (at[n] < m - 1 && (place[at[n] + 1] < K.ends && last.rise > Calc.at(Calc.sort(idx.map((k) => P[k].rise)), 0.5) / 2 || P.some((p) => p.y > last.y && p.y - last.y < 1.5 * (last.y - P[idx[n - 1]].y) && p.rise > 3 * last.rise))) return null; // it does not stop halfway either
    }
    const hits = at.map((q, i) => ({ y: P[idx[i]].y, size: sizes[q] }));
    // Bright bands stand out from the bands next to them, and the others do not.
    for (let i = 0; i < idx.length; i++) {
      const near = [idx[i - 2], idx[i - 1], idx[i + 1], idx[i + 2]].filter((v) => v !== undefined).map((v) => P[v].rise).sort((a, b) => a - b), e = Calc.clamp(Math.log2(P[idx[i]].rise / near[near.length >> 1]), -1.5, 1.5);
      score += bright.includes(hits[i].size) ? K.bright * e : -K.plain * Math.max(0, e);
    }
    for (let e = 0, h = 0; e < n; e++) { if (idx[h] === e) { h++; continue; } score -= weight[e] * (h && h < idx.length ? K.odd : K.out); }
    return { score, hits };
  },
  // What tells a ladder lane from a sample, per lane: at the side or not, how strong its strongest band is, how even the distances between its clear bands are and how large, where they start and end, how much there is in the lane, how much it looks like a lane beside it and like the lanes in general, and how much worse than the best lane it fits a ladder. After that the same numbers against the usual lane of this gel.
  signs(profiles, ladders, curve) {
    const mid = (a) => Calc.at(Calc.sort(a), 0.5) || 0, least = (p) => Calc.at(Calc.sort(p), 0.05), avg = (a) => a.reduce((t, v) => t + v, 0) / (a.length || 1), P = profiles.map((p) => Calc.fine(p));
    const lines = profiles.map((p) => { const h = p.length, s = Calc.smooth(p, h / 400), w = Calc.smooth(Calc.smooth(s, h / 40), h / 40), d = Float64Array.from(s, (v, i) => v - w[i]); return { d, size: Math.hypot(...d.subarray(20, h - 20)) }; });
    const like = (a, b) => { let best = -1; for (let by = -6; by <= 6; by += 2) { let t = 0; for (let y = 20; y < a.d.length - 20; y++) t += a.d[y] * b.d[y + by]; best = Math.max(best, t / (a.size * b.size + 1e-12)); } return best; };
    const alike = lines.map((a) => lines.map((b) => (a === b ? 1 : like(a, b)))), high = P.map((list) => Math.max(1e-6, ...list.map((p) => p.rise))), full = profiles.map((p) => { const l = least(p); return avg(Array.from(p, (v) => v - l)); });
    const fits = P.map((list) => (list.length < 5 ? 0 : Math.max(...Object.values(ladders).map((l) => Calc.fit(list, l.sizes, l.bright, curve).score)))), top = Math.max(...high), most = Math.max(1e-6, ...full), best = Math.max(...fits), n = P.length;
    const rows = P.map((list, i) => {
      const ys = list.filter((p) => p.rise > 0.2 * high[i]).map((p) => p.y), gaps = ys.slice(1).map((y, k) => y - ys[k]), gap = avg(gaps), next = [alike[i][i - 1], alike[i][i + 1]].filter((v) => v !== undefined);
      return [+(!i || i === n - 1), high[i] / top, gap ? Math.sqrt(avg(gaps.map((v) => (v - gap) ** 2))) / gap : 0, gap, ys[0] ?? 1, ys.at(-1) ?? 0, full[i] / most, next.length ? Math.max(...next) : 0, mid(alike[i].filter((_, j) => j !== i)), fits[i] - best];
    });
    const usual = rows[0].map((_, k) => mid(rows.map((r) => r[k]))); return rows.map((r, i) => Object.assign([...r, ...r.map((v, k) => v - usual[k])], { alike: alike[i] }));
  },
  // Which lanes of a gel with dark bands look like a ladder: the likeliest one, if it is likely enough, and every other lane that clearly does, or that could be one and has the same bands as the likeliest. Learned (logistic regression) from the lanes of 274 public protein gels.
  LADDERISH: { start: -4.084, mean: [0.1783, 0.6776, 0.5088, 0.1677, 0.2262, 0.8053, 0.5906, 0.6925, 0.4476, -2, 0.1669, -0.02538, -0.001499, 0.01301, 0.004055, -0.0189, 0.01426, -0.07516, -0.05549, 0.1654], size: [0.3828, 0.2743, 0.3705, 0.1602, 0.2199, 0.2133, 0.2728, 0.3089, 0.2911, 1.326, 0.3875, 0.2464, 0.3079, 0.1379, 0.1617, 0.1539, 0.2258, 0.2662, 0.1927, 1.024], weight: [0.312, 0.6214, -0.2193, -0.6525, -0.7209, 0.5929, 0.5728, -0.5524, -0.5223, 0.7704, 0.1898, 0.1714, -0.2096, -0.1548, -0.4071, 0.2426, -0.06966, -0.5452, -0.1394, 0.2913], one: 0.35, more: 0.8, second: 0.1, same: 0.7 },
  ladderLanes(profiles, ladders, curve) { // one true or false per lane, or null if there is none
    if (profiles.length < 3) return null;
    const { start, mean, size, weight, one, more, second, same } = Calc.LADDERISH, signs = Calc.signs(profiles, ladders, curve), p = signs.map((r) => 1 / (1 + Math.exp(-r.reduce((t, v, k) => t + weight[k] * Calc.clamp((v - mean[k]) / size[k], -3, 3), start)))), best = Math.max(...p);
    return best < one ? null : p.map((v, i) => v === best || v >= more || v >= second && signs[p.indexOf(best)].alike[i] >= same);
  },
  // Which lanes hold a ladder, and which one of the ladders is it? profiles: one per lane, ladders: { key: { sizes, bright } }.
  // Returns { key, sure, others, marks: per lane the bands or null }, or key null if no lane looks like a ladder. All ladder lanes of a gel are taken to be the same.
  // sure is false if another ladder fits nearly as well; others are those ladders, the likeliest first.
  // own: a ladder the lab has, or that the user chose before, gets a lead. That can settle a close call, but if it changes the outcome it stays unsure. It says which ladder it is, not that a lane is one.
  // The ladders that compete: only those the user has, unless another one fits clearly better.
  among(ladders, score) {
    const keys = Object.keys(ladders), only = keys.filter((k) => ladders[k].only), best = (list) => Math.max(...list.map(score));
    return only.length && best(keys.filter((k) => !only.includes(k))) - best(only) <= K.own ? only : keys;
  },
  which(profiles, ladders, curve, faint = false) { // faint: a clear DNA ladder may be weak next to the samples
    const found = profiles.map((p) => Calc.fine(p, K.least)), strongest = Math.max(0, ...found.flat().map((p) => p.rise));
    const all = found.map((P) => (P.length < 5 ? {} : Object.fromEntries(Object.entries(ladders).map(([k, l]) => [k, Calc.fit(P, l.sizes, l.bright, curve)])))), most = (f) => Math.max(0, ...Object.values(f).map((s) => s.score));
    const first = all.reduce((p, q) => (most(q) > most(p) ? q : p), {}), keys = Calc.among(ladders, (k) => first[k]?.score ?? 0);
    const lanes = found.map((P, i) => {
      const fits = all[i], best = keys.map((k) => fits[k]).filter(Boolean).sort((p, q) => q.score - p.score)[0];
      // The bands of a ladder are not much weaker than the strongest band of the gel. Without this, stripes in the background can pass for a ladder.
      const usual = best ? Calc.at(Calc.sort(best.hits.map((h) => P.find((p) => p.y === h.y).rise)), 0.5) || 0 : 0;
      return { fits, top: usual > strongest * K.weak || faint && best?.score >= K.second ? best.score : 0, usual, P };
    });
    const best = Math.max(0, ...lanes.map((l) => l.top)), use = lanes.filter((l) => l.top >= K.lane && l.top >= best * K.half);
    if (!use.length) return { key: null, score: 0, sure: false, others: [], marks: profiles.map(() => null), keys: profiles.map(() => null) };
    const value = (l, k) => Math.max(0, l.fits[k].score + (ladders[k].own ? K.own : 0)), rank = (own) => keys.map((k) => ({ k, v: own.reduce((t, l) => t + value(l, k), 0) / own.length })).sort((p, q) => q.v - p.v), lead = [...use].sort((p, q) => q.top - p.top)[0];
    // Some gels have two kinds of ladder. A lane that clearly fits another one better than the ladder of the best lane gets its own.
    const main = rank([lead])[0].k, apart = (l) => l.top >= K.second && Math.max(l.top, value(l, rank([l])[0].k)) - value(l, main) >= K.differ, own = use.filter((l) => !apart(l)), list = rank(own), key = main; // the clearest lane names the ladder; if all lanes together say another one, it is not certain
    const plain = keys.reduce((p, k) => (own.reduce((t, l) => t + l.fits[k].score - l.fits[p].score, 0) > 0 ? k : p)), others = list.filter((q) => q.k !== key && (q.v > list.find((p) => p.k === key).v - K.close || q.k === plain)).map((q) => q.k);
    const chosen = lanes.map((l) => { if (!use.includes(l)) return null; const k = apart(l) ? rank([l])[0].k : key; if (l !== lead && k === key && keys.some((q) => value(l, q) - value(l, key) >= 1)) return null; /* another ladder fits this lane clearly better: beside() looks at it */ return (l === lead ? value(l, k) : l.fits[k].score) >= l.top - 1.5 && l.fits[k].hits.length >= 5 ? k : null; });
    // Without a clear lowest band all sizes can be one band off.
    const last = lead.fits[key].hits.at(-1), speck = !!last && lead.P.find((p) => p.y === last.y).rise < K.dust * lead.usual;
    return { key, score: best, speck, sure: !others.length, others, next: list.find((q) => q.k !== key)?.k, ahead: list.find((q) => q.k === key).v - (list.find((q) => q.k !== key)?.v ?? 0), keys: chosen, own: lanes.map((l, i) => (chosen[i] ? l.fits[chosen[i]].score : 0)), marks: lanes.map((l, i) => chosen[i] && Calc.finish(l.fits[chosen[i]], ladders[chosen[i]].sizes, Calc.fine(profiles[i], K.faintest), ladders[chosen[i]].bright, curve === Calc.CURVE.dna)) };
  },
  // No ladder fits: a lane with several strong bands close together is still most likely the ladder. Ripples run over the whole length, and a sample has few strong bands.
  // Returns { i, key, next }: the lane and the two ladders that fit it best, or null.
  strong(profiles, ladders, curve) {
    const all = profiles.map((p) => Calc.fine(p, K.least)), top = Math.max(0, ...all.flat().map((p) => p.rise));
    const found = all.map((P, i) => {
      const most = Math.max(0, ...P.map((p) => p.rise)), big = P.filter((p) => p.rise > most / 3), long = big.length ? big.at(-1).y - big[0].y : 0;
      if (big.length < 5 || big.length > 12 || most < 0.45 * top || long < 0.1 || long > 0.75) return null;
      const [a, b] = Object.keys(ladders).map((key) => ({ key, score: Calc.fit(P, ladders[key].sizes, ladders[key].bright, curve).score })).sort((p, q) => q.score - p.score);
      return a.score >= 0.5 ? { i, key: a.key, next: b?.key ?? a.key, score: a.score } : null;
    }).filter(Boolean);
    return found.sort((a, b) => b.score - a.score)[0] ?? null;
  },
  // The curves through the sizes of a known ladder, each with how far the bands lie off it.
  ways(known) {
    const all = [];
    const mean = (a) => a.reduce((t, v) => t + v, 0) / a.length, Y = known.map((m) => m.y), my = mean(Y);
    for (let c = 150; c < 8000; c *= 1.06) {
      const X = known.map((m) => 1 / (1 + (m.size / c) ** K.h)), mx = mean(X), k = X.reduce((t, x, i) => t + (x - mx) * (Y[i] - my), 0) / X.reduce((t, x) => t + (x - mx) ** 2, 0), top = my - k * mx;
      all.push({ c, k, top, slope: K.h, far: K.far, off: Math.sqrt(mean(X.map((x, i) => (Y[i] - top - k * x) ** 2))) });
    }
    return all;
  },
  // Could the lowest four clear bands of a NEB 1 kb ladder be 2000, 1500, 1000 and 500, while marks says something else? On a gel that ran long 5000 to 2000 lie just like them, so this can only ask. Returns the four marks, or null.
  four(peaks, sizes, marks) {
    const [clear, far] = K.four, most = Math.max(0, ...peaks.map((p) => p.rise)), last = sizes.slice(-4), four = peaks.filter((p) => p.rise >= clear * most).sort((a, b) => a.y - b.y).slice(-4).map((p, i) => ({ y: p.y, size: last[i] })), known = marks.filter((m) => m.size);
    if (four.length < 4 || !known.length) return null;
    const step = (i) => four[i + 1].y - four[i].y, allow = far * (four[3].y - four[0].y); if (step(0) >= step(1) || step(1) >= step(2)) return null;
    if (!Calc.ways(four).some((w) => four.every((m) => Math.abs(w.top + w.k / (1 + (m.size / w.c) ** w.slope) - m.y) <= allow))) return null;
    return four.some((m, i) => { const near = known.reduce((p, q) => (Math.abs(q.y - m.y) < Math.abs(p.y - m.y) ? q : p)); return near.size !== m.size && Math.abs(near.y - m.y) < 0.35 * step(Math.max(0, i - 1)); }) ? four : null;
  },
  // In a bent or crooked gel all bands of another lane lie higher or lower by about the same distance, more than beside() allows. Then a ladder must fit by itself as well. ladders: only those the user has. Returns { key, hits }, or null.
  along(marks, peaks, ladders, strongest = 0) {
    const [least, n, far, apart] = K.along, known = marks.filter((m) => m.size); if (known.length < 5 || peaks.length < n) return null;
    const q = Calc.ways(known).reduce((p, r) => (r.off < p.off ? r : p)), all = Object.entries(ladders).map(([key, l]) => ({ key, ...Calc.fit(peaks, l.sizes, l.bright, Calc.CURVE.dna) })).filter(({ score, hits }) => {
      if (score < least || hits.length < n) return false;
      const d = hits.map((h) => h.y - q.top - q.k / (1 + (h.size / q.c) ** q.slope)), by = Calc.at(Calc.sort(d), 0.5);
      return Math.abs(by) <= far && d.every((v) => Math.abs(v - by) <= apart) && Calc.at(Calc.sort(hits.map((h) => peaks.find((p) => p.y === h.y).rise)), 0.5) > strongest * K.weak;
    });
    return all.length === 1 ? all[0] : null;
  },
  // The large sizes lie close together, so with one missing the others are easily one band off. Then there are no sizes above the thickest band.
  allLarge(marks, { sizes, bright }) { const top = Math.max(...bright); return sizes.every((s) => s <= top || marks.some((m) => m.size === s)) ? marks : marks.filter((m) => m.size <= top); },
  // One band of this ladder is by far the thickest. If it is not, and the lowest size has no band, all names lie some bands off. Then there are no sizes.
  slid(marks, profile, sizes, bright) {
    if (!bright.main || marks.some((m) => m.size === sizes.at(-1))) return marks;
    const M = [...marks].sort((a, b) => a.y - b.y), at = M.findIndex((m) => m.size === bright.main), h = profile.length, y = (i) => M[i].y; if (at < 0 || M.length < 3) return marks;
    const light = (i) => { const up = i ? (y(i - 1) + y(i)) / 2 : y(0) - (y(1) - y(0)) / 2, down = i < M.length - 1 ? (y(i) + y(i + 1)) / 2 : y(i) + (y(i) - y(i - 1)) / 2, part = profile.slice(Math.max(0, Math.round(up * h)), Math.round(down * h) + 1), low = Math.min(...part); return part.reduce((s, v) => s + v - low, 0); };
    return Math.max(...[at - 2, at - 1, at + 1, at + 2].filter((i) => M[i]).map(light)) >= K.slid * light(at) ? [] : marks;
  },
  // With the largest size and one more missing, the large sizes cannot be counted from either end. Then there are none above the foot: the smallest thick band. Unless the largest one left is a thick band itself.
  noCount(marks, { sizes, bright }) { const gone = sizes.filter((s) => s > bright.foot && marks.every((m) => m.size !== s)); return gone.length > 1 && gone.includes(sizes[0]) && !bright.includes(Math.max(...marks.map((m) => m.size ?? 0))) ? marks.filter((m) => !(m.size > bright.foot)) : marks; },
  // How many strong bands of a ladder lane have no size: between its marks, just above its largest size, and below its smallest one (not with a small one, where primers can lie).
  beyond(marks, peaks, sizes) {
    if (marks.length < 5) return 0; // too few to say what a strong band is here
    const ys = marks.map((m) => m.y).sort((a, b) => a - b), has = (s) => marks.some((m) => m.size === s), mid = Calc.at(Calc.sort(peaks.filter((p) => ys.some((y) => Math.abs(y - p.y) < 0.012)).map((p) => p.rise)), 0.5), top = has(sizes[0]) ? ys[0] - 3 * (ys[1] - ys[0]) : ys[0], low = has(sizes.at(-1)) && sizes.at(-1) >= 250 ? 1 : ys.at(-1);
    return peaks.filter((p) => p.y > top && p.y < low && p.rise >= mid / 2 && ys.every((y) => Math.abs(y - p.y) >= 0.012)).length;
  },
  // A known ladder tells how far every size ran in this gel, and so where the bands of any other ladder lie. Samples hardly ever fit that.
  // marks: the known ladder, main: its key. Returns { key, hits }, or null if no ladder fits or two fit about as well.
  beside(marks, peaks, ladders, main, strongest = 0) { // strongest: the strongest band of the gel; the bands of a ladder are not much weaker
    const known = marks.filter((m) => m.size), n = known.length, P = [...peaks].sort((a, b) => a.y - b.y);
    if (n < 5 || P.length < 5) return null;
    const all = Calc.ways(known);
    const near = Math.max(0.004, 1.5 * Math.min(...all.map((q) => q.off))), curves = all.filter((q) => q.off <= near && q.k > K.kmin && q.k < K.kmax); // a short ladder leaves room for more than one curve
    // The lowest size on a faint band, with a much stronger band without a size just below it: one band off.
    const short = (hits) => { const [a, b] = hits.slice(-2).map((h) => P.find((p) => p.y === h.y)); return P.some((p) => p.y > b.y && p.y - b.y < 1.5 * (b.y - a.y) && p.rise > 3 * b.rise); };
    const usual = Calc.at(Calc.sort(P.map((p) => p.rise)), 0.6), weight = P.map((p) => Math.min(1, p.rise / usual)), list = Object.entries(ladders).map(([key, l]) => {
      let best = { key, score: -Infinity, hits: [] };
      for (const q of curves) for (let d = -3; d <= 3; d++) {
        const top = q.top + d * 0.004, r = Calc.match(P, l.sizes.map((s) => top + q.k / (1 + (s / q.c) ** q.slope)), weight, l.sizes, l.bright, K.low);
        if (r && r.score > best.score) best = { ...q, ...r, top, key };
      }
      return best.hits.length > 1 && short(best.hits) ? { key, score: -Infinity, hits: [] } : best;
    }), some = Calc.among(ladders, (k) => list.find((q) => q.key === k).score), [a, b] = list.filter((q) => some.includes(q.key)).sort((p, q) => q.score - p.score);
    if (a.hits.length && Calc.at(Calc.sort(a.hits.map((h) => P.find((p) => p.y === h.y).rise)), 0.5) <= strongest * K.weak) return null;
    return a.score >= 1 && a.hits.length >= 5 && (a.key === main || !b || a.score - b.score >= 1) ? a : null;
  },
  // Which lanes hold a ladder in the row of wells above or below the height cut?
  twoRows(profiles, ladders, curve, cut) {
    const parts = [[0, cut], [cut, 1]].map(([a, b]) => Calc.which(profiles.map((p) => p.slice(Math.floor(a * p.length), Math.floor(b * p.length))), ladders, curve));
    return profiles.map((_, i) => parts.some((r) => !!r.marks[i]));
  },
  ladder: (peaks, sizes, bright = [], curve = undefined) => { const r = Calc.fit(peaks, sizes, Object.assign([...bright], bright, { known: true }), curve); return r.hits.length >= 3 && r.score > 0 ? Calc.thousand(Calc.finish(r, sizes, peaks, bright, curve === Calc.CURVE.dna), peaks, bright) : []; },
  // The largest DNA sizes lie close together, and the thick band below them can hide one. Then all of them are easily one size off. The distances between them show it: 10000 and 8000 lie close, then a gap, then 6000 and 5000. Only makes sizes larger.
  upper(marks, peaks, sizes, bright) {
    const anchor = Math.max(...bright), above = sizes.filter((s) => s > anchor), base = marks.find((m) => m.size === anchor), named = marks.filter((m) => m.size > anchor); if (anchor < 3000 || above.length < 5 || !base || !named.length) return marks;
    const usual = Calc.sort(peaks.map((p) => p.rise)).at(-6) ?? 0, first = Math.min(...named.map((m) => m.y)), Y = peaks.filter((p) => p.y > first - 0.006 && p.y < base.y - 0.004 && p.rise > 0.08 * usual).map((p) => p.y).sort((a, b) => a - b), n = Y.length;
    if (n < 4 || n > above.length) return marks;
    const off = (list) => { const X = list.map((s) => s ** -0.5), x = X.reduce((a, b) => a + b) / n, y = Y.reduce((a, b) => a + b) / n, k = X.reduce((s, v, i) => s + (v - x) * (Y[i] - y), 0) / X.reduce((s, v) => s + (v - x) ** 2, 0); return Math.sqrt(X.reduce((s, v, i) => s + (Y[i] - y - k * (v - x)) ** 2, 0) / n) / (Y[n - 1] - Y[0]); };
    const pick = (m, from) => (m ? above.slice(from).flatMap((s, i) => pick(m - 1, from + i + 1).map((rest) => [s, ...rest])) : [[]]), best = pick(n, 0).map((list) => ({ list, off: off(list) })).sort((a, b) => a.off - b.off)[0];
    const now = Y.map((y) => named.find((m) => Math.abs(m.y - y) < 0.005)?.size);
    if (best.off >= 0.03 || (now.every(Boolean) && best.off >= off(now) / 2) || now.some((s, i) => s && best.list[i] < s)) return marks;
    return [...Y.map((y, i) => ({ y, size: best.list[i] })), ...marks.filter((m) => m.size <= anchor)];
  },
  // An overexposed band has a flat top, and so no peak. If a size that the maker loads more of has no band, and its neighbours do, it is the flat stretch at its place between them. Only adds a size.
  flat(marks, profile, sizes, bright) {
    const n = profile.length, at = (i) => marks.find((m) => m.size === sizes[i]), add = [];
    for (const size of bright) {
      const i = sizes.indexOf(size), a = at(i - 1), b = at(i + 1) ?? at(i + 2); if (i < 1 || at(i) || !a || !b || b.y <= a.y) continue;
      const wide = b.y - a.y, y = a.y + wide * Math.log(a.size / size) / Math.log(a.size / b.size), from = Math.ceil(a.y * n), to = Math.floor(b.y * n); let top = 0, up = Math.round(y * n), down = up;
      for (let k = from; k <= to; k++) top = Math.max(top, profile[k]);
      if (!(profile[up] >= 0.95 * top)) continue;
      while (up > from && profile[up - 1] >= 0.95 * top) up--;
      while (down < to && profile[down + 1] >= 0.95 * top) down++;
      const mid = (up + down + 1) / 2 / n; if ((down - up) / n >= wide / 4 && Math.abs(mid - y) <= 0.15 * wide) add.push({ y: mid, size });
    }
    return add.length ? [...marks, ...add].sort((p, q) => p.y - q.y) : marks;
  },
  // In some 100 bp ladders the strongest band above 500 is 1000. If no band has that size, and the highest of the smaller ones is by far the strongest, that is the one. What lies above it is then a guess.
  thousand(marks, peaks, bright) {
    if (bright.over !== 500 || !bright.includes(1000) || marks.some((m) => m.size === 1000)) return marks;
    const rise = (m) => peaks.find((p) => Math.abs(p.y - m.y) < 1e-6)?.rise ?? 0, up = marks.filter((m) => m.size > 500), top = up.filter((m) => m.size < 1000).sort((a, b) => a.y - b.y)[0];
    return top && up.every((m) => m === top || rise(top) > K.over * rise(m)) ? marks.filter((m) => m.y >= top.y).map((m) => (m === top ? { ...m, size: 1000 } : m)) : marks;
  },
  // The user said which size two bands are: the curve goes exactly through those, and only its bend is looked for. Every other size gets the peak that lies close to its place, or nothing.
  byTwo(peaks, sizes, two, [middle, slope, usualRun = K.k] = [0, K.h]) {
    const [p, q] = [...two].sort((a, b) => a.y - b.y), mid = middle || Math.sqrt(sizes[0] * sizes.at(-1)), strong = Calc.at(Calc.sort(peaks.map((k) => k.rise)), 0.6) || 1; let best = { score: -Infinity, hits: [p, q] };
    if (!(p.size > q.size) || q.y - p.y < 0.004) return [];
    for (let c = mid / 3; c < mid * 3; c *= 1.04) {
      const u = (s) => 1 / (1 + (s / c) ** slope), k = (q.y - p.y) / (u(q.size) - u(p.size)), top = p.y - k * u(p.size); if (k < K.kmin / 2 || k > K.kmax * 1.5) continue;
      const place = sizes.map((s) => top + k * u(s)), hits = []; let score = -K.pc / 2 * Math.log(c / mid) ** 2 - K.pk / 2 * Math.log(k / usualRun) ** 2, from = -1;
      sizes.forEach((size, i) => {
        const own = [p, q].find((a) => a.size === size); if (own) { hits.push(own); from = own.y; return; }
        const gap = Math.min(i ? place[i] - place[i - 1] : 1, i < sizes.length - 1 ? place[i + 1] - place[i] : 1), allow = Calc.clamp(gap * 0.35, 0.003, 0.02), next = [p, q].find((a) => a.size < size)?.y ?? 1;
        const near = peaks.filter((k) => Math.abs(k.y - place[i]) <= allow && k.y > from + 0.002 && k.y < next - 0.002).sort((a, b) => Math.abs(a.y - place[i]) - Math.abs(b.y - place[i]))[0];
        if (!near) { if (place[i] > 0 && place[i] < 1) score -= K.faint; return; }
        score += (K.faint + (1 - K.faint) * Math.min(1, near.rise / strong)) * (1 - K.off * (Math.abs(near.y - place[i]) / allow) ** 2); hits.push({ y: near.y, size }); from = near.y;
      });
      if (score > best.score) best = { score, hits };
    }
    return best.hits;
  },
  // Size at a height: a straight line between the logarithms of the two nearest ladder bands. Outside the ladder only a limit.
  // curve: one of CURVE. Then the line between those two bands is straight on that running curve instead of on the logarithm.
  sizeAt(marks, y, curve = null) {
    const m = marks.filter((k) => k.size > 0).sort((a, b) => a.y - b.y);
    if (m.length < 2) return null;
    if (y < m[0].y - 0.002) return { limit: '>', size: m[0].size };
    if (y > m.at(-1).y + 0.002) return { limit: '<', size: m.at(-1).size };
    const i = Math.max(1, m.findIndex((k) => k.y >= y)), [p, q] = m.at(-1).y < y ? m.slice(-2) : [m[i - 1], m[i]], u = Calc.clamp((y - p.y) / (q.y - p.y || 1), 0, 1);
    if (curve && u > 0 && u < 1) { const [c, h] = curve, way = (s) => 1 / (1 + (s / c) ** h), v = way(p.size) * (1 - u) + way(q.size) * u; return { limit: '', size: c * (1 / v - 1) ** (1 / h) }; }
    return { limit: '', size: Math.exp(Math.log(p.size) * (1 - u) + Math.log(q.size) * u) };
  },
  // With a ladder on both sides of a lane, the result shifts gradually from one to the other; that takes a slanted front into account.
  sizeIn(ladders, x, y) { // ladders: [{ x, marks }]
    const use = ladders.filter((l) => l.marks.filter((k) => k.size > 0).length > 1).sort((a, b) => a.x - b.x), left = use.filter((l) => l.x <= x).at(-1), right = use.find((l) => l.x > x);
    const a = left && Calc.sizeAt(left.marks, y), b = right && Calc.sizeAt(right.marks, y);
    if (!a || !b) return a || b || null;
    if (a.limit || b.limit) return a.limit && b.limit ? a : Calc.sizeAt(a.limit ? Calc.between(right, left, x) : Calc.between(left, right, x), y);
    const u = (x - left.x) / (right.x - left.x);
    return { limit: '', size: Math.exp(Math.log(a.size) * (1 - u) + Math.log(b.size) * u) };
  },
  // Two ladders in a slanted gel do not end at the same height. Near the ends only one of them covers a place, and that one alone would give a size as if the gel were straight. So: its bands as they would lie at x, by what the bands that both have are apart. Two different ladders share only a few bands; further on the last shared one counts.
  between(own, other, x) {
    const both = own.marks.filter((m) => m.size > 0).flatMap((m) => { const k = other.marks.find((r) => r.size === m.size); return k ? [[m.y, k.y - m.y]] : []; }).sort((a, b) => a[0] - b[0]), part = (x - own.x) / (other.x - own.x);
    if (both.length < 2) return own.marks;
    const off = (y) => { const i = both.findIndex((p) => p[0] >= y); if (i < 1) return both.at(i)[1]; const [p, q] = [both[i - 1], both[i]]; return p[1] + (q[1] - p[1]) * (y - p[0]) / (q[0] - p[0]); };
    return own.marks.map((m) => ({ ...m, y: m.y + off(m.y) * part }));
  },
  round: (size) => Number(size.toPrecision(2)), // a gel does not give more than two reliable digits

  // ---------- which parts of the gel are in the figure ----------
  // lanes: [{ x, show }] in the order of the figure. Returns the pieces from left to right: { a, b, lanes }.
  // Lanes that are next to each other on the gel stay one piece. If no lane is shown, the whole gel is there without names.
  pieces(lanes) {
    const shown = lanes.filter((l) => l.show), natural = [...lanes].sort((a, b) => a.x - b.x);
    if (!shown.length || (shown.length === lanes.length && shown.every((l, i) => l === natural[i]))) return [{ a: 0, b: 1, lanes: shown }];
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
globalThis.Calc = Calc; Calc.K = K; Calc.CURVE = CURVE;
