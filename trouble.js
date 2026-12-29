'use strict';
// What may have gone wrong in a lane, seen from its light and dark alone. Pure calculations; the words are in text.js.
// Limits were chosen by eye on open gel photos. They point at a likely cause; a photo cannot prove one.
const Trouble = {
  // Lane by lane from top to bottom: how far it stands out from the empty gel beside it, as a part of the whole scale.
  signals(base, dark, xs, borders) {
    const { w, h, grey } = base, sign = dark ? -1 : 1, all = [...xs].sort((a, b) => a - b), mean = (y, a, b) => { let t = 0, n = 0; for (let x = Math.max(0, Math.round(a * w)); x < Math.min(w, Math.max(Math.round(a * w) + 1, Math.round(b * w))); x++) { t += grey[y * w + x]; n++; } return n ? sign * t / n : Infinity; };
    const gapAt = (e, r) => Float64Array.from({ length: h }, (_, y) => mean(y, e - r, e + r));
    return xs.map((x) => {
      const [a, b] = borders(all, x), r = (b - a) * 0.04, mid = Float64Array.from({ length: h }, (_, y) => mean(y, x - (b - a) * 0.22, x + (b - a) * 0.22)), left = gapAt(a, r), right = gapAt(b, r);
      return Calc.smooth(mid.map((v, y) => Math.max(0, v - Math.min(left[y], right[y]))), h / 400);
    });
  },
  // What is left when everything narrower than r is taken away: smear, without the bands.
  under(s, r) {
    const n = s.length, slide = (a, f) => Float64Array.from(a, (_, i) => { let m = a[i]; for (let k = Math.max(0, i - r); k <= Math.min(n - 1, i + r); k++) m = f(m, a[k]); return m; });
    return slide(slide(s, Math.min), Math.max);
  },
  measure(base, dark, xs, borders, top = 0) { // top: where the wells are, 0 if not seen
    const h = base.h, from = Math.round(h * (top ? top + 0.06 : 0.07)), to = Math.round(h * 0.95), raw = Trouble.signals(base, dark, xs, borders), lanes = raw.map((s) => s.subarray(from, to)), peak = lanes.map((s) => Math.max(...s)), scale = Math.max(0.05, Calc.at(Calc.sort(peak), 0.9));
    return lanes.map((s, i) => {
      const low = Trouble.under(s, Math.round(h * 0.03)), long = low.filter((v) => v > scale * 0.15).length / s.length, deep = Calc.at(Calc.sort(low), 0.9) / scale;
      // how thick the strongest band is, at half its height; in parts of the distance between lanes, so that it does not depend on the frame
      const y = s.indexOf(peak[i]), half = peak[i] / 2; let a = y, b = y; while (a > 0 && s[a - 1] > half) a--; while (b < s.length - 1 && s[b + 1] > half) b++;
      let sum = 0, rest = 0; s.forEach((v, k) => { sum += v; rest += low[k]; });
      const well = top ? Math.max(...raw[i].subarray(Math.max(0, Math.round((top - 0.03) * h)), Math.round((top + 0.055) * h))) / scale : 0;
      const [l, r] = borders([...xs].sort((p, q) => p - q), xs[i]);
      return { peak: peak[i] / scale, wide: (b - a + 1) / ((r - l) * base.w), long, deep, share: rest / (sum || 1), thick: (b - a + 1) / h, flat: s.filter((v) => v > peak[i] * 0.93).length / h, well, scale };
    });
  },
  // The names of what stands out, most telling first.
  name(m) {
    const out = [];
    if (m.peak >= Trouble.LIMIT.peak && m.wide >= Trouble.LIMIT.wide && m.wide <= Trouble.LIMIT.most) out.push('overload');
    if (m.long >= Trouble.LIMIT.long && m.share >= Trouble.LIMIT.share) out.push('smear');
    if (m.well >= Trouble.LIMIT.well) out.push('stuck');
    return out;
  },
  LIMIT: { peak: 0.6, wide: 0.4, most: 1.2, long: 0.25, share: 0.5, well: 0.6, faint: 0.06, over: 0.005 },
};
globalThis.Trouble = Trouble;
