'use strict';
// Drawn gels to learn from: pictures of what can go wrong, and gels to practise on. Everything in them is invented. Only drawing and judging; the screen is in lessons.js.
const Learn = {
  // lanes: [{ bands: [[y, strength, thickness]], haze: [from, to, strength], over }]; smile: how far the middle runs ahead; noise and glow: 0 to 1. Gives light bands on a dark gel.
  draw({ lanes, smile = 0, light = 1, w = 640, h = 420, seed = 5 }) {
    const rnd = Example.random(seed), out = new Uint8ClampedArray(w * h * 4), first = Learn.first(lanes.length), pitch = Learn.pitch(lanes.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x / w, v = y / h, k = Math.round((u - first) / pitch), lane = lanes[k], off = Math.abs(u - first - k * pitch) / (pitch * 0.36), side = lane && off < 1.25 ? 1 / (1 + Math.exp((off - 1) * 24)) : 0, bow = v - smile * (0.25 - (u - 0.5) ** 2) * 4 * v;
      let s = 0;
      if (side) {
        for (const [at, strong, fat = 1] of lane.bands ?? []) { const d = (bow - at - 0.006 * off * off) / (0.0095 * fat); s += strong * Math.exp(-d * d); if (fat > 2 && d > 0) s += strong * 0.4 * Math.exp(-d / 3) * (1 - off * 0.4); }
        if (lane.haze) { const [a, b, strong] = lane.haze; if (bow > a && bow < b) s += strong * Math.sin((bow - a) / (b - a) * Math.PI) ** 0.6; }
      }
      const well = lane && Math.abs(v - 0.06) < 0.014 && off < 1 ? -0.05 : 0, g = 255 * (0.1 + 0.04 * u + well + light * s * side * 0.85 + (rnd() + rnd() - 1) * 0.02), i = (y * w + x) * 4;
      out[i] = out[i + 1] = out[i + 2] = g; out[i + 3] = 255;
    }
    return { rgba: out, w, h };
  },
  pitch: (n) => 0.94 / n, first: (n) => 0.03 + 0.47 / n, laneX: (i, n) => Learn.first(n) + i * Learn.pitch(n),

  // ---------- what can go wrong ----------
  PROBLEMS: ['good', 'overload', 'smear', 'smile', 'over', 'faint', 'contamination', 'spill', 'dimer', 'none'],
  ADVICE: { overload: 'overload_dna', smear: 'smear_dna', smile: 'smile', over: 'over', faint: 'faint', contamination: 'contamination', spill: 'spill', dimer: 'dimer', none: 'none_dna' },
  // Six lanes: ladder, two samples, an empty lane, a negative control and the ladder.
  problem(name) {
    const at = Example.dnaAt, L = Ladders.gr1k, ladder = () => ({ bands: L.sizes.map((s) => [at(s), L.bright.includes(s) ? 0.6 : 0.3]) }), band = (bp, strong = 0.7, fat = 1.2) => [at(bp), strong, fat], lanes = [ladder(), { bands: [band(1500)] }, { bands: [band(1500, 0.6)] }, { bands: [] }, { bands: [] }, ladder()], more = {};
    if (name === 'overload') lanes[1].bands = [band(1500, 1.5, 4.5)];
    if (name === 'smear') lanes[1] = { bands: [band(1500, 0.25)], haze: [at(9000), at(300), 0.5] };
    if (name === 'smile') more.smile = 0.16;
    if (name === 'over') { more.light = 3.2; for (const l of lanes) l.bands = l.bands.map(([y, s]) => [y, s, 1.9]); }
    if (name === 'faint') more.light = 0.07;
    if (name === 'contamination') lanes[4].bands = [band(1500, 0.35)];
    if (name === 'spill') lanes[3].bands = [band(1500, 0.2)];
    if (name === 'dimer') for (const i of [1, 2, 4]) lanes[i].bands.push([0.93, 0.4, 2]);
    if (name === 'none') lanes[2].bands = [];
    return { lanes, ...more };
  },

  // One of the problems again, with another product, sample lane and seed, so that it does not look like the picture in the list. swap: lanes 2 and 3 changed places. not: the problem that was asked last.
  riddle(seed, not = '') {
    const rnd = Example.random(seed), any = (n) => Math.floor(rnd() * n); for (let i = 0; i < 5; i++) rnd();
    const list = Learn.PROBLEMS.filter((k) => k !== not), name = list[any(list.length)], gel = Learn.problem(name), swap = any(2), move = (rnd() - 0.4) * 0.3; // the product a little higher or lower
    for (const l of gel.lanes.slice(1, 5)) l.bands = l.bands.map(([y, ...rest]) => [y > 0.9 ? y : y + move, ...rest]);
    if (swap) [gel.lanes[1], gel.lanes[2]] = [gel.lanes[2], gel.lanes[1]];
    return { name, seed, swap: !!swap, gel: { ...gel, seed: seed % 97 + 1 } };
  },

  // ---------- simulator ----------
  // Between which sizes an agarose gel separates best. Source: Qiagen, see README.md; between its percentages the program fills in.
  RANGE: [[0.3, 5000, 60000], [0.5, 1000, 30000], [0.7, 800, 12000], [1, 500, 10000], [1.2, 400, 7000], [1.5, 200, 3000], [2, 100, 2000]],
  STANDARD: { field: 5, minutes: 90, length: 0.72 }, // with these settings that range fills the gel; chosen by Claude, not measured
  range(percent) { const r = Learn.RANGE, i = Math.max(0, Math.min(r.length - 2, r.findIndex((k) => k[0] >= percent) - 1)), [a, b] = [r[i], r[i + 1]], u = Math.min(1, Math.max(0, (percent - a[0]) / (b[0] - a[0]))), mix = (k) => Math.exp(Math.log(a[k]) * (1 - u) + Math.log(b[k]) * u); return [mix(1), mix(2)].map((v) => Number(v.toPrecision(2))); },
  // A simplified gel: the distance goes with voltage × time and with the logarithm of the size. sizes: a list per lane. Heights from 0 (top) to 1 (end of the gel).
  simulate({ sizes, bright = [], percent, field, minutes }) {
    const { STANDARD: S } = Learn, [small, big] = Learn.range(percent), run = field * minutes / (S.field * S.minutes), way = (s) => { const u = Math.log(big / s) / Math.log(big / small); return u > 0 ? 0.13 + S.length * u : 0.13 * Math.exp(u * 3); }, at = (s) => 0.06 + way(s) * run; // above the range everything stays close together
    const fat = Math.min(3, 0.8 + 0.4 * Math.sqrt(minutes / S.minutes) + Math.max(0, field - 8) * 0.12), places = sizes.map((l) => l.map((size) => ({ size, y: at(size) }))), haze = field > 10 ? Math.min(0.5, (field - 10) * 0.06) : 0;
    const lanes = places.map((l, i) => ({ bands: l.filter((b) => b.y < 1.02).map((b) => [b.y, i ? 0.55 : bright.includes(b.size) ? 0.6 : 0.32, fat]), ...(haze && l.some((b) => b.y < 1) ? { haze: [Math.min(...l.map((b) => b.y)), Math.min(1, Math.max(...l.map((b) => b.y)) + 0.1), haze] } : {}) }));
    const mine = [...places[1] ?? []].sort((a, b) => a.y - b.y); return { lanes: [...lanes, { bands: [] }], places, range: [small, big], smile: Math.min(0.12, Math.max(0, field - 8) * 0.015), lost: places.flat().filter((b) => b.y > 1).map((b) => b.size).filter((s, i, all) => all.indexOf(s) === i), close: mine.slice(1).flatMap((b, i) => (b.y - mine[i].y < 0.02 * fat && mine[i].y < 1 ? [[mine[i].size, b.size]] : [])) };
  },

  // ---------- practising ----------
  KEYS: ['gr1k', 'gr100', 'neb1k', 'neb100'],
  // A gel nobody knows the answers of but the program: { lanes, ladder (key), ladderLane, asked: [{ lane, y, size }] }
  puzzle(seed) {
    const rnd = Example.random(seed), any = (n) => Math.floor(rnd() * n); for (let i = 0; i < 5; i++) rnd();
    const keys = Learn.KEYS.filter((k) => Ladders[k]), key = keys[any(keys.length)], { sizes, bright = [] } = Ladders[key], n = 6 + any(5), ladderLane = [0, 0, n - 1, any(n)][any(4)], hi = Math.log(sizes[0]), lo = Math.log(sizes.at(-1)), at = (bp) => 0.14 + 0.76 * ((hi - Math.log(bp)) / (hi - lo)) ** 1.12, asked = [];
    const lanes = Array.from({ length: n }, (_, i) => {
      if (i === ladderLane) return { bands: sizes.map((s) => [at(s), bright.includes(s) ? 0.65 : 0.32]) };
      const bands = Array.from({ length: any(6) ? 1 + any(2) : 0 }, () => { const size = Calc.round(Math.exp(lo + 0.2 + rnd() * (hi - lo - 0.6))); return { lane: i, size, y: at(size) }; }).filter((b, k, all) => !k || Math.abs(b.y - all[0].y) > 0.05);
      asked.push(...bands); return { bands: bands.map((b) => [b.y, 0.35 + rnd() * 0.5, 1.1]) };
    });
    for (let i = asked.length - 1; i > 0; i--) { const j = any(i + 1); [asked[i], asked[j]] = [asked[j], asked[i]]; }
    return { lanes, ladder: key, ladderLane, asked: asked.slice(0, 3), seed };
  },
  // Which of the pointed out lanes are right. xs: places between 0 and 1.
  judgeLanes(xs, n) {
    const free = new Set(Array.from({ length: n }, (_, i) => i)), right = xs.map((x) => { const i = Math.round((x - Learn.first(n)) / Learn.pitch(n)); return free.has(i) && Math.abs(x - Learn.laneX(i, n)) < Learn.pitch(n) * 0.3 ? (free.delete(i), i) : -1; });
    return { right: right.filter((i) => i >= 0).length, wrong: right.filter((i) => i < 0).length, missed: free.size };
  },
  LIMIT: 0.1, // a size within 10% counts as right; chosen by Claude
  judgeSize: (said, size) => said > 0 && Math.abs(said / size - 1) <= Learn.LIMIT,
};
globalThis.Learn = Learn;
