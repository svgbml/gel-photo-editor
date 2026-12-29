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
