'use strict';
// Calculations around a gel: saved tests, parentage, series over the lanes, the check of a ladder, Ferguson plots, pipetting, and what can be wrong with a figure. No screen in here.
const Bench = {
  // A size in bp: 1.500 and 1,500 are both 1500, because that is how a size is written here and a part of a base pair does not exist.
  whole(s) { return Kit.number(/^\d{1,2}[.,]\d{3}$/.test(String(s).trim()) ? String(s).replace(/[.,]/, '') : s); },
  // ---------- saved tests ----------
  // One line per band: "name; size", "name 655 bp" or only a size. A size in kb becomes bp.
  targets(text, bp = true) {
    return String(text ?? '').split(/\r?\n/).map((line) => line.trim().match(/^(?:(.*?)[;\t\s]+)?(\d[\d.,]*)\s*(bp|kb|kda|nt)?$/i)).filter(Boolean).map(([, name = '', size, unit = '']) => ({ name: name.replace(/[;,:\s]+$/, '').trim(), size: /^k/i.test(unit) || (!unit && !bp) ? Kit.number(size) * (/kb/i.test(unit) ? 1000 : 1) : Bench.whole(size) })).filter((k) => k.size > 0).slice(0, 60);
  },
  // Which band belongs to which expected size: every band counts once, the nearest pair first. Returns for each expected size the place in sizes, or -1.
  // Two expected sizes that lie within 3% of each other may share a band, because a gel hardly separates those.
  match(sizes, wants, room = 0.15) {
    const off = (i, j) => Math.abs(Math.log(sizes[i] / wants[j])), out = wants.map(() => -1), used = new Set(), pairs = sizes.flatMap((_, i) => wants.map((__, j) => [i, j])).filter(([i, j]) => off(i, j) < room).sort((a, b) => off(...a) - off(...b));
    for (const [i, j] of pairs) if (out[j] < 0 && !used.has(i)) { out[j] = i; used.add(i); }
    wants.forEach((w, j) => { if (out[j] < 0) { const k = wants.findIndex((v, m) => m !== j && out[m] >= 0 && Math.abs(Math.log(v / w)) < 0.03); if (k >= 0) out[j] = out[k]; } });
    return out;
  },
  // All expected bands and nothing else.
  only(sizes, wants, room = 0.15) { const m = Bench.match(sizes, wants, room); return wants.length > 0 && m.every((i) => i >= 0) && new Set(m).size === sizes.length; },
  // Bands just above an expected band: 3 to 25% larger, and not expected themselves. That can be a heteroduplex.
  above(sizes, wants) { const m = Bench.match(sizes, wants), own = new Set(m); return sizes.filter((s, i) => !own.has(i) && m.some((k) => k >= 0 && s / sizes[k] > 1.03 && s / sizes[k] < 1.25)); },

  // ---------- parentage ----------
  // The three lanes as lists of sizes. Every band of the child gets: from the mother, from the man, both or neither.
  family(child, mother, man, room) {
    const rows = Read.classes([child, mother, man], room).map((c) => ({ size: c.size, child: c.has[0], mother: c.has[1], man: c.has[2] })), of = rows.filter((r) => r.child);
    return { rows, neither: of.filter((r) => !r.mother && !r.man).map((r) => r.size), notMother: of.filter((r) => !r.mother).length, man: of.filter((r) => !r.mother && r.man).map((r) => r.size) };
  },

  // ---------- a series over the lanes ----------
  // kind: 'temp' and 'even' (from a to b), 'step' (a, a + b, ...), 'factor' (a, a × b, ...), 'half' (a, a / b, ...)
  series(kind, a, b, n) {
    const tidy = (v) => Number(v.toPrecision(4));
    return Array.from({ length: n }, (_, i) => (kind === 'temp' ? Math.round((n > 1 ? a + (b - a) * i / (n - 1) : a) * 10) / 10 : tidy(kind === 'even' ? (n > 1 ? a + (b - a) * i / (n - 1) : a) : kind === 'step' ? a + b * i : kind === 'factor' ? a * b ** i : a / b ** i)));
  },
  // The last lane of a series in which something is seen, and lanes before it in which nothing is. seen: true or false per lane.
  lastSeen(seen) { const last = seen.lastIndexOf(true); return { last, gaps: seen.flatMap((v, i) => (!v && i < last ? [i] : [])) }; },

  // ---------- sizes ----------
  // How far each ladder band lies from the line or curve: { size, says, off } with off as a part of the size.
  ladderCheck(marks, method = 'line', from = 0, to = 0) {
    return marks.filter((m) => m.size > 0).sort((a, b) => a.y - b.y).map((m) => { const s = method === 'curve' ? Read.byCurve(marks, m.y) : Read.byLine(marks, m.y, from, to); return s && !s.limit ? { size: m.size, says: s.size, off: s.size / m.size - 1 } : { size: m.size, says: null, off: null }; });
  },
  // A straight line through points [x, y] by least squares.
  fit(points) {
    const n = points.length, mx = points.reduce((s, p) => s + p[0], 0) / n, my = points.reduce((s, p) => s + p[1], 0) / n; let xx = 0, xy = 0, yy = 0;
    for (const [x, y] of points) { xx += (x - mx) ** 2; xy += (x - mx) * (y - my); yy += (y - my) ** 2; }
    return n < 2 || !xx ? null : { slope: xy / xx, start: my - xy / xx * mx, r2: yy ? xy * xy / (xx * yy) : 1 };
  },
  // "name; size or nothing; Rf Rf Rf", with a dash for a gel in which the protein was not seen.
  fergusonText(text) { return String(text ?? '').split(/\r?\n/).map((l) => l.split(/[;\t]/).map((s) => s.trim())).filter((p) => p.length > 2 && p[0]).map(([name, size, ...rest]) => ({ name, size: Kit.number(size) > 0 ? Kit.number(size) : 0, rf: rest.join(' ').split(/\s+/).filter(Boolean).map((s) => { const v = Kit.number(s); return v > 0 && v <= 1 ? v : null; }) })); },
  // log10(100 × Rf) against the percentage of the gel. The slope goes with the size; the start is the mobility without a gel.
  ferguson(percents, proteins) {
    const list = proteins.map((p) => { const points = p.rf.slice(0, percents.length).flatMap((v, i) => (v ? [[percents[i], Math.log10(v * 100)]] : [])), f = points.length > 2 ? Bench.fit(points) : null; return { ...p, points, k: f ? -f.slope : null, start: f?.start ?? null, r2: f?.r2 ?? null }; });
    const known = list.filter((p) => p.k !== null && p.size), line = known.length > 2 ? Bench.fit(known.map((p) => [p.size, p.k])) : null, good = line && line.slope > 0, ks = known.map((p) => p.k);
    return { line: good ? line : null, list: list.map((p) => ({ ...p, says: good && p.k !== null && !p.size ? { size: (p.k - line.start) / line.slope, outside: p.k < Math.min(...ks) || p.k > Math.max(...ks) } : null })) };
  },

  // ---------- pipetting ----------
  // Microlitres per tube, with some extra so that a lane is never short. ng: what goes into a lane; total: what goes into a well; strength: 6 for a 6x loading buffer; sample: ng per µl.
  volumes({ ng, total, strength, sample, extra = 0.1 }) {
    if (!(ng > 0 && total > 0 && strength > 1 && sample > 0)) return null;
    const buffer = total / strength, dna = ng / sample, water = total - buffer - dna, most = Math.floor((total - buffer) * sample), k = 1 + extra;
    return water < -1e-9 ? { most } : { sample: dna * k, water: Math.max(0, water) * k, buffer: buffer * k, all: total * k, small: dna * k < 0.5 };
  },

  // ---------- what can be wrong with a figure ----------
  // Do two turned boxes, each four corners, lie over each other?
  over(p, q) {
    const axes = [p, q].flatMap((b) => [[b[1][0] - b[0][0], b[1][1] - b[0][1]], [b[3][0] - b[0][0], b[3][1] - b[0][1]]]);
    return axes.every(([x, y]) => { const on = (b) => b.map((c) => c[0] * x + c[1] * y), [a, b] = [on(p), on(q)], room = Math.hypot(x, y) * Math.hypot(x, y) * 0.02; return Math.min(...a) < Math.max(...b) - room && Math.min(...b) < Math.max(...a) - room; });
  },
  same(names) { const seen = new Map(); names.forEach((n, i) => { const k = n.trim().toLowerCase(); if (k) seen.set(k, [...seen.get(k) ?? [], i]); }); return [...seen.values()].filter((l) => l.length > 1); },
  // Lanes whose band lies on the edge of the crop. profiles run from outside the edge to inside it; at: where the edge is, from 0 to 1. gaps: per lane the profiles right beside it; what goes on there just as strongly is the edge of the gel or a line under a heading. If at least this share of the lanes has it, it is not a band but the wells or the edge of the gel.
  cutBands(profiles, at, loud, share = 1, gaps = []) {
    const own = profiles.map(() => false), hit = profiles.map((p, i) => Calc.fine(p).some((k) => {
      if (k.rise < loud) return false;
      const h = p.length, c = Math.min(h - 1, Math.round(k.y * h)), e = Math.round(at * h), floor = p[c] - k.rise * 0.5; let a = c, b = c;
      while (a > 0 && p[a - 1] > floor) a--; while (b < h - 1 && p[b + 1] > floor) b++;
      if (!(b - a < h * 0.3 && e > a && e <= b)) return false;
      own[i] ||= !gaps[i]?.length || p[c] - Math.min(...gaps[i].map((g) => Math.max(...g.slice(a, b + 1)))) > k.rise * 0.5; return true;
    }));
    return hit.filter(Boolean).length >= Math.max(3, hit.length * share) ? [] : own.flatMap((v, i) => (v ? [i] : []));
  },
  // A lane without its slow changes: what is left is grain, and every photo has its own. plane: w × h values, taken together per bin × bin pixels.
  grain(plane, w, h, bin = 1) {
    const W = Math.floor(w / bin), H = Math.floor(h / bin), a = new Float32Array(W * H), out = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let j = 0; j < bin; j++) for (let i = 0; i < bin; i++) s += plane[(y * bin + j) * w + x * bin + i]; a[y * W + x] = s / bin / bin; }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let j = Math.max(0, y - 1); j <= Math.min(H - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(W - 1, x + 1); i++) { s += a[j * W + i]; n++; } out[y * W + x] = a[y * W + x] - s / n; }
    return { w: W, h: H, data: out };
  },
  // Is one lane a copy of the other? Five blocks of grain of p are looked for in q; at least four must be found, all moved by the same distance.
  copied(p, q, reach = Infinity) {
    const bw = Math.min(14, p.w - 2, q.w - 2), bh = 16; if (bw < 6 || p.h < bh * 6 || q.h < bh * 6) return false;
    const x0 = (p.w - bw) >> 1, blocks = Array.from({ length: 7 }, (_, i) => Math.round((p.h - bh) * (0.06 + i * 0.147))).map((y0) => { let s = 0, ss = 0; for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const v = p.data[(y0 + y) * p.w + x0 + x]; s += v; ss += v * v; } const n = bw * bh; return { y0, mean: s / n, sd: Math.sqrt(Math.max(0, ss / n - (s / n) ** 2)) }; }).filter((b) => b.sd > 1e-4);
    if (blocks.length < 5) return false;
    const like = (b, x1, y1) => { if (x1 < 0 || y1 < 0 || x1 + bw > q.w || y1 + bh > q.h) return 0; let s = 0, ss = 0, st = 0; const n = bw * bh; for (let y = 0; y < bh; y++) { let i = (b.y0 + y) * p.w + x0, j = (y1 + y) * q.w + x1; for (let x = 0; x < bw; x++, i++, j++) { const v = q.data[j]; s += v; ss += v * v; st += v * p.data[i]; } } const sd = Math.sqrt(Math.max(0, ss / n - (s / n) ** 2)); return sd < 1e-4 ? 0 : (st / n - b.mean * s / n) / (b.sd * sd); };
    const mid = (q.w - bw) >> 1, side = Math.max(4, Math.round(q.w * 0.06)); // the middle of a lane is found again within a few pixels
    for (const seed of [blocks[1], blocks[3]]) {
      let best = 0, at = null;
      for (let x = Math.max(0, mid - side); x <= Math.min(q.w - bw, mid + side); x++) for (let y = Math.max(0, seed.y0 - reach); y <= Math.min(q.h - bh, seed.y0 + reach); y++) { const v = like(seed, x, y); if (v > best) { best = v; at = [x, y - seed.y0]; } }
      if (best > 0.6 && blocks.filter((b) => like(b, at[0], b.y0 + at[1]) > 0.6).length >= Math.min(blocks.length, 4)) return true;
    }
    return false;
  },
};
globalThis.Bench = Bench;
