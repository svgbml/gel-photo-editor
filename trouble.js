'use strict';
// What may have gone wrong in a lane, seen from its light and dark alone. Pure calculations; the words are in text.js.
// Limits were set on 204 real gels labelled by eye and checked on 42 others. They point at a likely cause; a photo cannot prove one.
// Material stuck in the well gets no remark: too few examples to tell it from wells that shine.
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
  measure(base, dark, xs, borders, top = 0) { // top: where the wells are, 0 if not seen, below 0 if they lie above the frame
    const h = base.h, from = Math.round(h * (top ? Math.max(0.02, top + 0.06) : 0.07)), to = Math.round(h * 0.95), raw = Trouble.signals(base, dark, xs, borders), lanes = raw.map((s) => s.subarray(from, to)), peak = lanes.map((s) => Math.max(...s)), scale = Math.max(0.05, Calc.at(Calc.sort(peak), 0.9));
    return lanes.map((s, i) => {
      const low = Trouble.under(s, Math.round(base.w * 0.02)), sum = s.reduce((t, v) => t + v, 0);
      // haze: the longest piece that stays light without being the band itself. In parts of the width of the gel, so that it does not depend on the height of the frame.
      let haze = 0, run = 0; low.forEach((v, y) => { run = v > 0.03 && s[y] < peak[i] * 0.5 ? run + 1 : 0; haze = Math.max(haze, run); });
      // quiet: how dark the emptiest third is. A ruler or the edge of the gel beside the lane keeps it light everywhere.
      return { peak: peak[i], mass: sum / base.w, haze: haze / base.w, quiet: Calc.at(Calc.sort(s), 0.3), scale };
    });
  },
  // Takes away what is no band in the peaks of each lane: a ruler beside the gel (marks at even distances, only with DNA: a protein lane full of bands looks the same, and only in an outer lane that is no ladder) and with protein the dye front (low in the gel, at the same height in most lanes). across(i, p): how much of the peak goes on beside lane i; many lanes can also share a real band low in the gel, and that one stops there. Such a band is marked as shared, so that it does not count for how strong a band must be.
  bands(all, protein, ladder = [], across = () => 1) {
    const clear = all.map((l) => l.filter((p) => p.rise > Math.max(...l.map((q) => q.rise)) / 3)); // ripples do not count
    const ruler = (l) => l.some((p) => l.some((q) => { const d = q.y - p.y; return d > 0.05 && l.filter((a) => l.some((b) => Math.abs(b.y - a.y - d) < d * 0.12)).length >= 5; }));
    const front = (y) => protein && y > 0.7 && clear.filter((l) => l.some((p) => Math.abs(p.y - y) < 0.02)).length >= all.length * 0.5;
    const out = all.map((l, i) => (!protein && (i === 0 || i === all.length - 1) && !ladder[i] && ruler(clear[i]) ? [] : l.flatMap((p) => (!front(p.y) ? [p] : !ladder[i] && across(i, p) < Calc.K.front ? [{ ...p, shared: true }] : []))));
    return Object.assign(out, { low: Calc.at(Calc.sort(all.flatMap((l) => Math.max(0, ...l.filter((p) => front(p.y)).map((p) => p.rise)) || [])), 0.5) || 0 }); // low: how strong that front or shared band is in the middle lane
  },
  // The names of what stands out, most telling first.
  name(m, dna = true) {
    const L = Trouble.LIMIT, out = [];
    if (m.quiet >= L.quiet) return out;
    if (m.mass >= L.mass && (!dna || m.quiet < L.still)) out.push('overload');
    if (dna && m.haze >= L.haze && m.quiet < L.still && m.mass >= L.trace) out.push('smear'); // with protein a lysate of many bands looks just the same
    return out;
  },
  LIMIT: { mass: 0.051, haze: 0.12, quiet: 0.03, still: 0.015, trace: 0.02, faint: 0.06, over: 0.005 },
};
globalThis.Trouble = Trouble;
