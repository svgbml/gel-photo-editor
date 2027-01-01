'use strict';
// Calculations for reading a gel: other ways to get a size, margins, restriction digests, PCR products, protein mass, and comparing lanes. No screen in here.
const Read = {
  // ---------- sizes ----------
  // A band that should be straight but curves: a parabola through the points the user clicked. Null with fewer than three.
  bend(points) {
    if (points.length < 3 || new Set(points.map((p) => p.x)).size < 3) return null;
    const s = [0, 0, 0, 0, 0], r = [0, 0, 0];
    for (const { x, y } of points) for (let i = 0; i < 5; i++) { s[i] += x ** i; if (i < 3) r[i] += y * x ** i; }
    const m = [[s[0], s[1], s[2], r[0]], [s[1], s[2], s[3], r[1]], [s[2], s[3], s[4], r[2]]];
    for (let i = 0; i < 3; i++) { // elimination
      const p = [i, i + 1, i + 2].filter((k) => k < 3).sort((a, b) => Math.abs(m[b][i]) - Math.abs(m[a][i]))[0]; [m[i], m[p]] = [m[p], m[i]];
      if (Math.abs(m[i][i]) < 1e-12) return null;
      for (let k = 0; k < 3; k++) if (k !== i) { const f = m[k][i] / m[i][i]; for (let j = i; j < 4; j++) m[k][j] -= f * m[i][j]; }
    }
    const [a, b, c] = m.map((row, i) => row[3] / row[i]);
    return (x) => a + b * x + c * x * x;
  },
  // How far a place lies below or above where it would be on a straight gel. Bands that ran further are bent more; at the wells (top) nothing is.
  shift(points, top = 0) {
    const f = Read.bend(points);
    if (!f) return () => 0;
    const mid = f(0.5), run = Math.max(0.05, mid - top);
    return (x, y) => (f(x) - mid) * Math.max(0, y - top) / run;
  },
  // One straight line through log10(size) of a ladder, between the sizes from and to.
  byLine(marks, y, from = 0, to = 0) {
    const m = marks.filter((k) => k.size > 0 && (!from || k.size <= from) && (!to || k.size >= to)).sort((a, b) => a.y - b.y);
    const line = globalThis.Extras.line(m.map((k) => ({ x: k.y, size: k.size })));
    if (!line) return Calc.sizeAt(marks, y);
    if (y < m[0].y - 0.002) return { limit: '>', size: m[0].size };
    if (y > m.at(-1).y + 0.002) return { limit: '<', size: m.at(-1).size };
    return { limit: '', size: line.size(y) };
  },
  // A parabola through log10(size), for a gel whose percentage changes from top to bottom. Needs four bands; where it would turn back, the two nearest bands count.
  byCurve(marks, y) {
    const m = marks.filter((k) => k.size > 0).sort((a, b) => a.y - b.y), f = m.length > 3 ? Read.bend(m.map((k) => ({ x: k.y, y: Math.log10(k.size) }))) : null;
    if (!f || Array.from({ length: 20 }, (_, i) => m[0].y + (m.at(-1).y - m[0].y) * i / 20).some((a) => f(a + (m.at(-1).y - m[0].y) / 20) >= f(a))) return Calc.sizeAt(marks, y);
    if (y < m[0].y - 0.002) return { limit: '>', size: m[0].size };
    if (y > m.at(-1).y + 0.002) return { limit: '<', size: m.at(-1).size };
    return { limit: '', size: 10 ** f(y) };
  },
  // The same parabola for the drawing, against x: { size(x), from, to, r2, curved }. Null where byCurve would not use it either.
  curveOf(points) {
    const m = [...points].sort((a, b) => a.x - b.x), marks = m.map((p) => ({ y: p.x, size: p.size })); if (m.length < 4) return null;
    const mean = m.reduce((s, p) => s + Math.log10(p.size), 0) / m.length, f = Read.bend(m.map((p) => ({ x: p.x, y: Math.log10(p.size) }))); if (!f || Math.abs((Read.byCurve(marks, m[1].x).size ?? 0) - 10 ** f(m[1].x)) > 1e-6 * m[1].size) return null;
    return { size: (x) => 10 ** f(x), from: m[0].x, to: m.at(-1).x, curved: true, r2: 1 - m.reduce((s, p) => s + (Math.log10(p.size) - f(p.x)) ** 2, 0) / m.reduce((s, p) => s + (Math.log10(p.size) - mean) ** 2, 0) };
  },
  // The size at a place, with everything the user chose. ladders: [{ x, marks }]; how: { points, top, method: 'near' | 'line' | 'curve', from, to, kind }
  // kind 'protein': between the two nearest bands the running curve of SDS-PAGE counts. On real gels a ladder band left out came back with 4% instead of 11% error (9 in 10 bands).
  // apart: how much a ladder on the left and one on the right disagree there (0.1 is 10%).
  size(ladders, x, y, how = {}) {
    const d = Read.shift(how.points ?? [], how.top ?? 0), at = y - d(x, y), flat = ladders.map((l) => ({ x: l.x, marks: l.marks.map((m) => ({ ...m, y: m.y - d(l.x, m.y) })) }));
    const one = (l) => (how.method === 'line' ? Read.byLine(l.marks, at, how.from, how.to) : how.method === 'curve' ? Read.byCurve(l.marks, at) : Calc.sizeAt(l.marks, at, how.kind === 'protein' ? Calc.CURVE.protein : null));
    const use = flat.filter((l) => l.marks.filter((k) => k.size > 0).length > 1).sort((a, b) => a.x - b.x), left = use.filter((l) => l.x <= x).at(-1), right = use.find((l) => l.x > x), a = left && one(left), b = right && one(right);
    if (!a || !b) return a || b || null;
    if (a.limit || b.limit) return a.limit && b.limit ? a : one({ marks: a.limit ? Calc.between(right, left, x) : Calc.between(left, right, x) });
    const u = (x - left.x) / (right.x - left.x);
    return { limit: '', size: Math.exp(Math.log(a.size) * (1 - u) + Math.log(b.size) * u), apart: Math.abs(Math.log(a.size / b.size)) };
  },
  // How well a ladder predicts its own bands, as a part of the size. Between two bands: every band is calculated from its neighbours. Line: the distance to the line.
  spread(marks, method = 'near', from = 0, to = 0) {
    const m = marks.filter((k) => k.size > 0).sort((a, b) => a.y - b.y), off = [];
    if (method !== 'near') for (const k of m) { const s = method === 'curve' ? Read.byCurve(m, k.y) : Read.byLine(m, k.y, from, to); if (s && !s.limit) off.push(Math.log(s.size / k.size)); }
    if (method === 'near') for (let i = 1; i < m.length - 1; i++) off.push(Math.log(Calc.sizeAt([m[i - 1], m[i + 1]], m[i].y).size / m[i].size));
    return off.length < 2 ? null : Math.sqrt(off.reduce((s, v) => s + v * v, 0) / off.length);
  },
  roughly: (v) => Number(v.toPrecision(/^1/.test(String(Number(v.toPrecision(2))).replace(/[0.]/g, '')) ? 2 : 1)), // a margin in one digit, or two if it starts with 1

  // ---------- sequences ----------
  letters: (text) => { const parts = String(text).split(/^>.*$/m), body = parts.find((p) => /[A-Za-z]/.test(p)) ?? ''; return { seq: body.replace(/^ORIGIN/m, '').replace(/[^A-Za-z*]/g, '').toUpperCase(), several: parts.filter((p) => /[A-Za-z]/.test(p)).length > 1 }; },
  IUPAC: { A: 'A', C: 'C', G: 'G', T: 'T', R: 'AG', Y: 'CT', S: 'CG', W: 'AT', K: 'GT', M: 'AC', B: 'CGT', D: 'AGT', H: 'ACT', V: 'ACG', N: 'ACGT' },
  reverse: (s) => [...s].reverse().map((c) => ({ A: 'T', T: 'A', C: 'G', G: 'C', R: 'Y', Y: 'R', K: 'M', M: 'K', B: 'V', V: 'B', D: 'H', H: 'D' })[c] ?? c).join(''),
  // The place where the top strand is cut: ^ in the site, or (a/b): a letters after the site on this strand and b on the other.
  ENZYMES: Object.fromEntries('AflII C^TTAAG,AgeI A^CCGGT,AluI AG^CT,ApaI GGGCC^C,ApaLI G^TGCAC,AscI GG^CGCGCC,AvaI C^YCGRG,AvrII C^CTAGG,BamHI G^GATCC,BbsI GAAGAC(2/6),BglI GCCNNNN^NGGC,BglII A^GATCT,BsaI GGTCTC(1/5),BsmBI CGTCTC(1/5),BspEI T^CCGGA,BsrGI T^GTACA,BstBI TT^CGAA,BstEII G^GTNACC,ClaI AT^CGAT,DdeI C^TNAG,DpnI GA^TC,DraI TTT^AAA,DraIII CACNNN^GTG,EagI C^GGCCG,EcoRI G^AATTC,EcoRV GAT^ATC,FseI GGCCGG^CC,HaeIII GG^CC,HhaI GCG^C,HincII GTY^RAC,HindIII A^AGCTT,HinfI G^ANTC,HpaI GTT^AAC,HpaII C^CGG,KpnI GGTAC^C,MboI ^GATC,MfeI C^AATTG,MluI A^CGCGT,MseI T^TAA,MspI C^CGG,NcoI C^CATGG,NdeI CA^TATG,NheI G^CTAGC,NotI GC^GGCCGC,NruI TCG^CGA,NsiI ATGCA^T,PacI TTAAT^TAA,PmeI GTTT^AAAC,PstI CTGCA^G,PvuI CGAT^CG,PvuII CAG^CTG,RsaI GT^AC,SacI GAGCT^C,SacII CCGC^GG,SalI G^TCGAC,SapI GCTCTTC(1/4),SbfI CCTGCA^GG,ScaI AGT^ACT,SfiI GGCCNNNN^NGGCC,SmaI CCC^GGG,SnaBI TAC^GTA,SpeI A^CTAGT,SphI GCATG^C,SspI AAT^ATT,StuI AGG^CCT,StyI C^CWWGG,SwaI ATTT^AAAT,TaqI T^CGA,XbaI T^CTAGA,XhoI C^TCGAG,XmaI C^CCGGG,XmnI GAANN^NNTTC'.split(',').map((s) => s.split(' '))),
  enzyme: (name) => { const n = name.trim().toLowerCase().replace(/[-‑\s]?hf(®|v2)?$/, '').replace(/\s/g, '').replace(/1$/, 'i'); return Object.keys(Read.ENZYMES).find((k) => k.toLowerCase() === n); },
  // Places where the top strand is cut (0 is before the first letter).
  cuts(seq, names, circular) {
    const n = seq.length, out = new Set();
    for (const name of names) {
      const rule = Read.ENZYMES[name], site = rule.replace(/\^|\(.*/g, ''), away = rule.match(/\((\d+)\/(\d+)\)/), look = circular ? seq + seq.slice(0, site.length - 1) : seq;
      const find = (s, at) => { const re = new RegExp(`(?=${[...s].map((c) => `[${Read.IUPAC[c]}]`).join('')})`, 'g'); for (const m of look.matchAll(re)) { let p = m.index + at; if (circular) p = ((p % n) + n) % n; if (circular || (p > 0 && p < n)) out.add(p); } };
      if (!n || n < site.length) continue;
      if (away) { find(site, site.length + Number(away[1])); find(Read.reverse(site), -Number(away[2])); } else find(site, rule.indexOf('^'));
    }
    return [...out].sort((a, b) => a - b);
  },
  digest(seq, names, circular) {
    const cuts = Read.cuts(seq, names, circular), n = seq.length;
    if (!cuts.length) return { cuts, sizes: [n] };
    const sizes = cuts.map((c, i) => (i ? c - cuts[i - 1] : circular ? n - cuts.at(-1) + c : c));
    if (!circular) sizes.push(n - cuts.at(-1));
    return { cuts, sizes: sizes.filter(Boolean).sort((a, b) => b - a) };
  },
  // PCR products. The last 15 letters of a primer must fit exactly; what stands before them may be a tail.
  pcr(seq, one, two, circular, most = 20000) {
    const n = seq.length, look = circular ? seq + seq : seq, places = (s) => { const at = []; for (let i = look.indexOf(s); i >= 0; i = look.indexOf(s, i + 1)) at.push(i); return at; }, primers = [one, two], out = [];
    const end = primers.map((p) => Math.min(15, p.length)), ahead = primers.map((p, i) => places(p.slice(-end[i])).filter((a) => a < n)), back = primers.map((p, i) => places(Read.reverse(p.slice(-end[i]))));
    primers.forEach((p, i) => primers.forEach((q, j) => { for (const a of ahead[i]) for (const b of back[j]) { if (b < a || (circular && b + end[j] - a > n)) continue; const size = b + q.length - a + p.length - end[i]; if (size <= most) out.push({ size, from: a % n, same: i === j }); } }));
    return { products: out.filter((p, i) => out.findIndex((q) => q.size === p.size && q.from === p.from) === i).sort((a, b) => a.size - b.size), fits: primers.map((_, i) => ahead[i].length + back[i].filter((b) => b < n).length) };
  },
  // Average mass of the letters in a protein, in Da, without the water that is lost when they join. Source: ExPASy, see README.md.
  RESIDUE: { A: 71.0788, R: 156.1875, N: 114.1038, D: 115.0886, C: 103.1388, E: 129.1155, Q: 128.1307, G: 57.0519, H: 137.1411, I: 113.1594, L: 113.1594, K: 128.1741, M: 131.1926, F: 147.1766, P: 97.1167, S: 87.0782, T: 101.1051, W: 186.2132, Y: 163.176, V: 99.1326, U: 150.0388, O: 237.3018 },
  mass(seq) { const s = seq.replace(/\*+$/, ''), odd = [...new Set([...s].filter((c) => !Read.RESIDUE[c]))]; return { kda: s ? ([...s].reduce((t, c) => t + (Read.RESIDUE[c] ?? 0), 0) + 18.0153) / 1000 : 0, n: s.length, odd }; },

  // ---------- comparing lanes ----------
  // lanes: a list of sizes per lane. Bands that differ less than `room` (0.05 is 5%) count as the same. Returns [{ size, has: [true, false, ...] }] from large to small.
  classes(lanes, room) {
    const all = lanes.flatMap((list, i) => list.map((size) => ({ size, i }))).sort((a, b) => b.size - a.size), out = [];
    for (const b of all) { const last = out.at(-1); if (last && Math.log(last.top / b.size) <= room) last.list.push(b); else out.push({ top: b.size, list: [b] }); }
    return out.map((c) => ({ size: Math.exp(c.list.reduce((s, b) => s + Math.log(b.size), 0) / c.list.length), has: lanes.map((_, i) => c.list.some((b) => b.i === i)) }));
  },
  dice(classes, i, j) { const a = classes.filter((c) => c.has[i]).length, b = classes.filter((c) => c.has[j]).length; return a + b ? 2 * classes.filter((c) => c.has[i] && c.has[j]).length / (a + b) : null; },
  // UPGMA: the two groups that look most alike are joined, again and again. Returns { list (order of the lanes), at (similarity), a, b }.
  tree(n, like) {
    let nodes = Array.from({ length: n }, (_, i) => ({ list: [i], at: 1 }));
    const mean = (p, q) => p.list.reduce((s, i) => s + q.list.reduce((r, j) => r + (like(i, j) ?? 0), 0), 0) / p.list.length / q.list.length;
    while (nodes.length > 1) {
      let best = [-1, 0, 1];
      for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) { const v = mean(nodes[i], nodes[j]); if (v > best[0] + 1e-12) best = [v, i, j]; }
      const [at, i, j] = best, a = nodes[i], b = nodes[j];
      nodes = nodes.filter((_, k) => k !== i && k !== j); nodes.splice(i, 0, { list: [...a.list, ...b.list], at, a, b });
    }
    return nodes[0];
  },
  // Mean and spread (n − 1) of a row of numbers.
  mean(list) { const m = list.reduce((s, v) => s + v, 0) / list.length; return { n: list.length, mean: m, sd: list.length > 1 ? Math.sqrt(list.reduce((s, v) => s + (v - m) ** 2, 0) / (list.length - 1)) : null }; },
  // A dark patch in most lanes that is darker than the gel between the lanes: the dye took the light away there. lanes, gaps: profiles of equal length, high is a band.
  shadows(lanes, gaps) {
    if (lanes.length < 3 || gaps.length < 2) return [];
    const h = lanes[0].length, middle = (list) => { const s = [...list].sort((a, b) => a - b); return s[s.length >> 1]; }, soft = (p) => Calc.smooth(Calc.smooth(p, Math.max(1, Math.round(h * 0.012))), Math.max(1, Math.round(h * 0.012)));
    const L = lanes.map(soft), G = gaps.map(soft), gap = Float32Array.from({ length: h }, (_, y) => middle(G.map((p) => p[y]))), top = Math.max(...L.flatMap((p) => [...p])) - Math.min(...gap), out = [];
    let run = null;
    for (let y = Math.round(h * 0.1); y < h * 0.95; y++) {
      const dark = L.filter((p) => gap[y] - p[y] > top * 0.03).length >= L.length * 0.6;
      if (dark) { run ??= { a: y, b: y }; run.b = y; } if ((!dark || y + 1 >= h * 0.95) && run) { if (run.b - run.a > h * 0.02) out.push((run.a + run.b) / 2 / h); run = null; }
    }
    return out;
  },
};
globalThis.Read = Read;
