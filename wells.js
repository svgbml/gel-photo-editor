// Finds the row of wells: a small trained network marks what looks like a well, then the evenly spaced row that fits best is taken.
// The network was trained on 186 gels from a teaching lab (119 agarose, 67 SDS-PAGE). It holds only these weights, no pictures.
const Wells = {
  W: 300, H: 200, M: 0.12, // the frame with this much around it, in this many points
  C: 8, dilate: [1, 1, 2, 2, 4, 1], // filters per layer, and how far apart the 3 by 5 points of a filter lie
  weights: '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', scale: [[0.003562, 0.002299], [0.004983, 0.001459], [0.0076, 0.003778], [0.006502, 0.003744], [0.005932, 0.001773], [0.004829, 0.0004588]],
  // A second opinion, for when the first network and the bands are both unsure. Trained on the same gels, but with dark bands left dark: protein gels often keep the remains of the comb, not wells.
  plain: { weights: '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', scale: [[0.00316, 0.0009874], [0.004013, 0.00123], [0.004254, 0.001513], [0.005295, 0.00264], [0.008674, 0.003305], [0.005268, 0.0002246]], sure: 2.25 },
  sure: 3, again: 0.7, // from which mean score per point of a well a row counts, and which part of the score of the first row makes a second one certain
  mean(a, w, h, r, across) { // running mean along one direction
    const out = new Float32Array(a.length), n = across ? w : h, step = across ? 1 : w, lines = across ? h : w, jump = across ? w : 1;
    for (let l = 0; l < lines; l++) {
      let t = 0, c = 0;
      for (let i = 0; i < Math.min(r, n); i++) { t += a[l * jump + i * step]; c++; }
      for (let i = 0; i < n; i++) { if (i + r < n) { t += a[l * jump + (i + r) * step]; c++; } if (i > r) { t -= a[l * jump + (i - r - 1) * step]; c--; } out[l * jump + i * step] = t / c; }
    }
    return out;
  },
  // The picture as the network wants it: what differs from its surroundings, measured by the usual difference there.
  look(pic, quad, dark) {
    const { W, H, M } = Wells, f = Calc.project(quad), to = Calc.project([[-M, -M], [1 + M, -M], [1 + M, 1 + M], [-M, 1 + M]].map(([u, v]) => f(u, v))), v = new Float32Array(W * H), { ch, data } = pic, c0 = ch > 1 ? 1 : 0;
    let least = Infinity;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let t = 0, n = 0;
      for (let k = 0; k < 16; k++) { const [a, b] = to((x + (k % 4 + 0.5) / 4) / W, (y + ((k >> 2) + 0.5) / 4) / H), A = Math.floor(a), B = Math.floor(b); if (A >= 0 && B >= 0 && A < pic.w && B < pic.h) { t += data[(B * pic.w + A) * ch + c0]; n++; } }
      v[y * W + x] = n ? t / n : NaN; if (n) least = Math.min(least, t / n);
    }
    for (let i = 0; i < v.length; i++) { if (Number.isNaN(v[i])) v[i] = least; if (dark) v[i] = -v[i]; }
    const s = Calc.sort(Array.from(v)), low = Calc.at(s, 0.02), high = Calc.at(s, 0.99);
    for (let i = 0; i < v.length; i++) v[i] = (v[i] - low) / (high - low + 1e-6);
    const wide = Wells.mean(Wells.mean(v, W, H, 9, false), W, H, 14, true), d = v.map((a, i) => a - wide[i]), size = Wells.mean(Wells.mean(d.map((a) => a * a), W, H, 9, false), W, H, 40, true);
    return d.map((a, i) => Calc.clamp(a / (Math.sqrt(size[i]) + 1e-3), -3, 3));
  },
  net(image, { weights, scale } = Wells) {
    const { W, H, C, dilate } = Wells, raw = atob(weights);
    let at = 0, input = [image];
    const next = (k) => ((raw.charCodeAt(at++) << 24 >> 24) * k);
    dilate.forEach((gap, layer) => {
      const last = layer === dilate.length - 1, outs = Array.from({ length: last ? 1 : C }, () => new Float32Array(W * H));
      for (const out of outs) for (const from of input) for (let j = -1; j <= 1; j++) for (let i = -2; i <= 2; i++) {
        const k = next(scale[layer][0]), dy = j * gap, dx = i * gap, a = Math.max(0, -dx), b = Math.min(W, W - dx);
        for (let y = Math.max(0, -dy); y < Math.min(H, H - dy); y++) for (let x = a, p = y * W, q = (y + dy) * W + dx; x < b; x++) out[p + x] += k * from[q + x];
      }
      for (const out of outs) { const k = next(scale[layer][1]); for (let i = 0; i < out.length; i++) { out[i] += k; if (!last && out[i] < 0) out[i] = 0; } }
      input = outs;
    });
    return input[0];
  },
  // The ten lines at this slope with the most that looks like a well: use(running sum along the line, height).
  lines(s, slope, use) {
    const { W, H } = Wells, line = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) line[y * W + x] = s[Calc.clamp(y + Math.round(slope * (x - W / 2)), 0, H - 1) * W + x];
    const l = Wells.mean(line, W, H, 1, false), rows = Array.from({ length: H }, (_, y) => { let t = 0; for (let x = 0; x < W; x++) t += Math.max(0, l[y * W + x]); return [t, y]; }).sort((a, b) => b[0] - a[0]).slice(0, 10);
    for (const [, y] of rows) { const c = new Float64Array(W + 1); for (let x = 0; x < W; x++) c[x + 1] = c[x] + l[y * W + x]; use(c, y); }
  },
  // The row, spacing, place and number of wells that explain the scores best; between the wells it may not look like a well.
  row(score) {
    const { W, H } = Wells, s = score.map((v) => Calc.clamp(v, -5, 5));
    let best = { gain: 0 };
    for (const slope of [-0.02, -0.01, 0, 0.01, 0.02]) Wells.lines(s, slope, (c, y) => {
      const sum = (a, b) => c[Calc.clamp(Math.round(b), 0, W)] - c[Calc.clamp(Math.round(a), 0, W)];
      for (let p = 8.5; p < 46; p += 0.5) for (let x0 = 0; x0 < p; x0++) for (let x = x0, run = 0, from = x0; x < W; x += p) {
        const well = sum(x - 0.3 * p, x + 0.3 * p);
        if (run <= 0) { run = well; from = x; } else run += well - sum(x - 0.6 * p, x - 0.4 * p);
        if (run > best.gain) best = { gain: run, p, from, to: x, y, slope };
      }
    });
    return best;
  },
  // The row with exactly this many wells, all in the frame: the user has counted them.
  comb(score, count) {
    const { W, H, M } = Wells, own = (v) => v / W * (1 + 2 * M) - M, s = score.map((v) => Calc.clamp(v, -5, 5)), low = M / (1 + 2 * M) * W, high = W - low;
    let best = { gain: -Infinity };
    for (const slope of [-0.02, -0.01, 0, 0.01, 0.02]) Wells.lines(s, slope, (c, y) => {
      const sum = (a, b) => c[Calc.clamp(Math.round(b), 0, W)] - c[Calc.clamp(Math.round(a), 0, W)];
      for (let p = 6; p < 46; p += 0.25) for (let x0 = Math.ceil(low - 0.3 * p); x0 + (count - 1) * p <= high + 0.3 * p; x0++) {
        let gain = 0;
        for (let i = 0, x = x0; i < count; i++, x += p) gain += sum(x - 0.3 * p, x + 0.3 * p) - (i ? sum(x - 0.6 * p, x - 0.4 * p) : 0);
        if (gain > best.gain) best = { gain, p, from: x0 };
      }
    });
    return Object.assign(best.p ? Array.from({ length: count }, (_, i) => Calc.clamp(own(best.from + i * best.p), 0.005, 0.995)) : [], { pitch: best.p / W * (1 + 2 * M) || 0 });
  },
  // Where the second row starts, or 0. Faint wells need the bands (from: where those start again) to agree on the place.
  second(w, from) { if (w.two || !w.maybe) return w.two; const y = from(); return y && Math.abs(y - w.maybe) < 0.06 ? y : 0; },
  // Is the usual step between these lanes clearly another one than that of a row of wells?
  apart(lanes, pitch) { const gaps = lanes.slice(1).map((x, i) => x - lanes[i]).sort((p, q) => p - q), step = gaps[gaps.length >> 1] / pitch; return step < 0.8 || step > 1.25; },
  HIGH: 0.3, // wells above this height of the frame lie at the top of the gel
  // Does the gel lie on its side? up: the row that find() gives upright; row(n): the same after a quarter turn to the right (1) or left (-1), only asked if it can matter; wide: width by height. 1: turn right, -1: turn left, 0: leave it.
  aside(wide, up, row) {
    const top = (w) => w.sure && w.top >= 0 && w.top <= Wells.HIGH;
    if (wide <= 1 || top(up)) return 0;
    const right = top(row(1)), left = top(row(-1));
    return right === left ? 0 : right ? 1 : -1;
  },
  // The middles of the wells, 0 to 1 across the frame (they can lie outside it), and their distance. .sure: the row is clear enough. .two: where the second row of a gel with two rows starts, or 0.
  find(pic, quad, dark, by = Wells) {
    const { W, H, M } = Wells, own = (v, size) => v / size * (1 + 2 * M) - M, score = Wells.net(Wells.look(pic, quad, dark && by === Wells), by);
    const search = () => { const r = Wells.row(score), n = r.p ? Math.round((r.to - r.from) / r.p) + 1 : 0; return { ...r, n, score: n ? r.gain / (n * 0.6 * r.p) : 0 }; };
    const r = search(), sure = r.n > 3 && r.score >= by.sure;
    let two = 0, maybe = 0, top = r.y;
    if (sure) { // the same comb again, well below or above the first row
      score.fill(-5, Math.max(0, r.y - 14) * W, (r.y + 15) * W);
      const q = search();
      if (q.n && Math.abs(q.y - r.y) / H * (1 + 2 * M) > 0.3) {
        const low = own(Math.max(q.y, r.y), H);
        if (low < 1) maybe = low - 0.035; // below the frame lies the other half of a split gel
        if (q.score >= by.sure && q.n >= 0.7 * r.n && Math.abs(q.p / r.p - 1) < 0.05) {
          top = Math.min(q.y, r.y);
          if (q.score >= Wells.again * r.score) two = maybe;
        }
      }
    }
    return Object.assign(Array.from({ length: r.n }, (_, i) => own(r.from + i * r.p, W)), { pitch: r.p / W * (1 + 2 * M) || 0, score: r.score, sure, two, maybe, top: own(top, H) });
  },
};
globalThis.Wells = Wells;
