// node --test    (only invented data)
const test = require('node:test');
const assert = require('node:assert').strict; // the loose deepEqual lets any value pass where a list expects null
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js');
for (const f of ['kit-text', 'kit', 'tiff', 'scn', 'ladders', 'calc', 'wells', 'order', 'trouble', 'figure', 'extras', 'example', 'learn', 'text', 'words', 'read', 'sources', 'bench', 'office', 'pack', 'terms']) require(`./${f}.js`);
const read = (f) => fs.readFileSync(`${__dirname}/${f}`, 'utf8');

const close = (a, b, d, m) => assert.ok(Math.abs(a - b) <= d, `${m ?? ''} ${a} instead of ${b}`);
const photo = (raw, tone = {}) => { // from file to found lanes, as the program does it
  const pic = Calc.picture(raw), flat = Calc.cut(pic, raw.quad ?? [[0, 0], [raw.w, 0], [raw.w, raw.h], [0, raw.h]]), dark = Calc.isDark(Calc.plane(flat, 'grey'), flat.w), base = Calc.base(flat, { channel: Calc.bestChannel(flat, dark), flat: true, dark, ...tone });
  return { pic, flat, dark, base, lanes: Calc.lanes(base, dark) };
};
const agarose = photo(Example.agarose()), protein = photo(Example.protein());

test('turning, mirroring and cutting keep every pixel in place', () => {
  const pic = { w: 3, h: 2, ch: 1, data: Float32Array.from([1, 2, 3, 4, 5, 6]) };
  assert.deepEqual([...Calc.turn(pic, 1, false).data], [4, 1, 5, 2, 6, 3]);
  assert.deepEqual([...Calc.turn(pic, 3, false).data], [3, 6, 2, 5, 1, 4]);
  assert.deepEqual([...Calc.turn(pic, 0, true).data], [3, 2, 1, 6, 5, 4]);
  assert.deepEqual([...Calc.cut(pic, [[1, 0], [3, 0], [3, 2], [1, 2]]).data], [2, 3, 5, 6]);
});
test('a frame on a slanted photo: there and back again', () => {
  const to = Calc.project([[10, 12], [90, 5], [99, 80], [3, 70]]);
  for (const [u, v] of [[0, 0], [1, 1], [0.3, 0.8]]) { const [a, b] = to.back(...to(u, v)); close(a, u, 1e-9); close(b, v, 1e-9); }
  close(to(1, 1)[0], 99, 1e-9); close(to(0, 1)[1], 70, 1e-9);
  assert.ok(!Calc.convex([[0, 0], [10, 10], [10, 0], [0, 10]]));
});
test('straightening follows the angle of the bands', () => {
  const { pic } = protein, W = pic.w, H = pic.h, q = [[W * 0.1, H * 0.1], [W * 0.9, H * 0.1], [W * 0.9, H * 0.9], [W * 0.1, H * 0.9]];
  for (const extra of [-4, 0, 4]) close(Calc.slant(Calc.cut(pic, Calc.turnPoints(q, extra, Calc.middle(q)), 900)), 2.58 - extra, 0.7);
  assert.equal(Calc.slant({ w: 200, h: 200, ch: 1, data: new Float32Array(40000).fill(0.5) }), null);
});
test('contrast is one straight line for the whole photo, and gamma is not', () => {
  const base = { w: 4, h: 1, planes: [Float32Array.from([0.1, 0.2, 0.4, 0.9])] }, tone = { black: 0.1, white: 0.6, gamma: 1, invert: false };
  assert.deepEqual([...Calc.paint(base, tone)].filter((v, i) => i % 4 === 0), [0, 51, 153, 255]);
  assert.deepEqual([...Calc.paint(base, { ...tone, invert: true })].filter((v, i) => i % 4 === 0), [255, 204, 102, 0]);
  assert.ok(Calc.paint(base, { ...tone, gamma: 2 })[4] > 51);
});
test('uneven light becomes even, and bands keep their proportions', () => {
  const w = 300, h = 200, data = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data[y * w + x] = 0.1 + 0.3 * x / w + (Math.abs(y - 100) < 4 ? (Math.abs(x - 50) < 15 ? 0.2 : Math.abs(x - 250) < 15 ? 0.4 : 0) : 0);
  const [p] = Calc.base({ w, h, ch: 1, data }, { channel: 'grey', flat: true, dark: false }).planes, at = (x, y) => p[y * w + x];
  close(at(20, 30), at(280, 30), 0.01, 'background');
  close((at(250, 100) - at(250, 60)) / (at(50, 100) - at(50, 60)), 2, 0.05, 'ratio');
});
test('the example gels: lanes, kind, ladder and sizes', () => {
  assert.equal(agarose.dark, false); assert.equal(protein.dark, true);
  assert.equal(agarose.lanes.length, 8); assert.equal(protein.lanes.length, 9);
  for (const [gel, i, key, want, place] of [[agarose, 1, 'gr1k', 1480, Example.dnaAt], [agarose, 3, 'gr1k', 620, Example.dnaAt], [protein, 6, 'prplus', 29, Example.proteinAt]]) {
    const profile = (k) => Calc.profile(gel.base, gel.dark, Calc.borders(gel.lanes, gel.lanes[k])), l = Ladders[key];
    const marks = Calc.ladder(Calc.peaks(profile(0), 0.02), l.sizes, l.bright, Calc.CURVE[l.kind]);
    assert.deepEqual(marks.map((m) => m.size), l.sizes);
    const s = Calc.sizeIn([{ x: gel.lanes[0], marks }], gel.lanes[i], Calc.snap(profile(i), place(want)));
    close(s.size, want, want * 0.04, key); assert.equal(s.limit, '');
  }
});
test('sizes: a straight line in the logarithm, and no number outside the ladder', () => {
  const marks = [{ y: 0.2, size: 1000 }, { y: 0.6, size: 100 }];
  close(Calc.sizeAt(marks, 0.4).size, 316.23, 0.01);
  assert.deepEqual([Calc.sizeAt(marks, 0.1).limit, Calc.sizeAt(marks, 0.9).limit], ['>', '<']);
  assert.equal(Calc.sizeAt([marks[0]], 0.4), null);
  assert.deepEqual([1480, 316.2, 28.6, 9.44].map(Calc.round), [1500, 320, 29, 9.4]);
});
test('a protein size follows the running curve between the two nearest bands; DNA and the chosen lines do not', () => {
  const [c, h] = Calc.CURVE.protein, at = (s) => 0.05 + 0.9 / (1 + (s / c) ** h), marks = Ladders.pp.sizes.map((size) => ({ size, y: at(size) })), size = (m, y, how = {}) => Read.size([{ x: 0, marks: m }], 0.5, y, { kind: 'protein', ...how });
  for (const s of [200, 120, 60, 30, 12]) close(size(marks, at(s)).size, s, 1e-6);
  assert.ok(Read.size([{ x: 0, marks }], 0.5, at(200)).size > 205, 'the logarithm is further off there');
  const shaken = marks.map((m, i) => ({ ...m, y: m.y + [0, 0.004, -0.003][i % 3] }));
  for (const m of [marks, shaken, marks.slice(2, 4), [marks[0], marks.at(-1)]]) {
    for (const k of m) close(size(m, k.y).size, k.size, 1e-9, 'at a mark');
    let last = Infinity; for (let i = 0; i <= 2000; i++) { const s = size(m, m[0].y + (m.at(-1).y - m[0].y) * i / 2000); assert.equal(s.limit, ''); assert.ok(s.size < last, `${s.size} under ${last}`); last = s.size; }
    for (const y of [-0.1, m[0].y - 0.003, m[0].y - 0.001, m.at(-1).y + 0.001, m.at(-1).y + 0.003, 1.1]) assert.deepEqual(size(m, y), Read.size([{ x: 0, marks: m }], 0.5, y), 'the ends stay as they were');
  }
  for (const gap of [0, 1e-15, 1e-9]) { const m = [{ y: 0.2, size: 100 }, { y: 0.5, size: 50 }, { y: 0.5 + gap, size: 37 }, { y: 0.8, size: 25 }]; for (let i = 0; i <= 600; i++) { const s = size(m, 0.2 + i / 1000).size; assert.ok(s >= 25 - 1e-9 && s <= 100 + 1e-9, `${gap} ${s}`); } }
  assert.equal(size([marks[0]], 0.4), null);
  const two = [{ x: 0, marks }, { x: 1, marks: marks.map((m) => ({ ...m, y: m.y + 0.02 })) }]; close(Read.size(two, 0.5, at(60) + 0.01, { kind: 'protein' }).size, 60, 0.5);
  for (let y = 0; y <= 1; y += 0.01) {
    for (const method of ['line', 'curve']) assert.deepEqual(size(marks, y, { method }), Read.size([{ x: 0, marks }], 0.5, y, { method }), method);
    assert.deepEqual(size(marks.slice(0, 2), y, { method: 'line' }), Calc.sizeAt(marks.slice(0, 2), y), 'also where the line falls back on two bands');
    assert.deepEqual(size(marks, y, { kind: 'dna' }), Calc.sizeAt(marks, y), 'DNA');
  }
});
test('lanes left out or moved always give separate pieces', () => {
  const lane = (x, show = true) => ({ x, show }), [a, b, c] = [lane(0.2), lane(0.5), lane(0.8)];
  assert.equal(Calc.pieces([a, b, c]).length, 1);
  assert.equal(Calc.pieces([a, lane(0.5, false), c]).length, 2);
  assert.equal(Calc.pieces([b, a, c]).length, 3);
  assert.deepEqual(Calc.pieces([]).map((p) => [p.a, p.b]), [[0, 1]]);
});
test('the figure draws a line at every cut and escapes text', () => {
  const lanes = (xs) => xs.map((x) => ({ x, text: '<b>', sizes: [] })), gel = { id: 'g', image: 'data:,', ratio: 0.7, pieces: [{ a: 0, b: 0.4, lanes: lanes([0.2]) }, { a: 0.6, b: 1, lanes: lanes([0.8]) }], notes: [{ kind: 'arrow', x: 0.5, y: 0.5, x2: 0.7, y2: 0.5 }, { kind: 'arrow', x: 0.7, y: 0.5, x2: 0.5, y2: 0.5 }], ladders: [{ side: 'left', name: 'Some 1 kb', marks: [{ y: 0.1, text: '10' }, { y: 0.11, text: '9' }] }, { side: 'right', name: 'Other', marks: [{ y: 0.2, text: '77' }] }, { side: 'right', name: 'Third', marks: [{ y: 0.2, text: '66' }] }], unit: 'kDa', title: 'A&B', colour: '#000', light: false };
  const { svg, w } = Figure.build([gel], { width: 85, cols: 1, font: 8, angle: 'auto', letters: false, frame: true, sizes: true }, (s, size) => s.length * size * 0.55);
  for (const x of ['Some', '1 kb', 'Other', 'Third', '77', '66']) assert.ok(svg.includes(`>${x}</text>`), x); const at = (x) => Number(svg.match(new RegExp(`x="([\\d.]+)"[^>]*>${x}</text>`))[1]); assert.ok(at('Third') > at('Other') && at('Other') > 60 && at('Third') < 85, 'the third stands outside the second');
  assert.equal(w, 85); assert.equal(svg.match(/class="cut"/g).length, 1); assert.ok(!svg.includes('<b>')); assert.ok(svg.includes('A&amp;B'));
  assert.equal(svg.match(/<polygon/g).length, 1, 'an arrow to a lane that is left out disappears');
});
test('the name of a ladder above the sizes: a number stays with its unit, and the unit of the sizes stands apart', () => {
  const marks = [{ y: 0.2, text: '900' }, { y: 0.6, text: '100' }], gel = { id: 'g', image: 'data:,', ratio: 0.7, pieces: [{ a: 0, b: 1, lanes: [{ x: 0.2, text: 'M1', sizes: [] }, { x: 0.8, text: 'M2', sizes: [] }] }], notes: [], unit: 'bp', title: '', colour: '#000', light: false, ladders: [{ side: 'left', name: 'M1 NEB 100 bp', marks }, { side: 'right', name: 'M2 GeneRuler 1 kb Plus', marks }] };
  const { svg } = Figure.build([gel], { width: 85, cols: 1, font: 8, angle: 'auto', letters: false, frame: true, sizes: true }, (s, size) => s.length * size * 0.55), lines = [...svg.matchAll(/>([^<>]+)<\/text>/g)].map((m) => m[1]);
  for (const [i, x] of ['100 bp', '1 kb', '(bp)'].entries()) assert.ok(lines.some((l) => (i < 2 ? l.includes(x) : l === x)), `${x} not in ${lines}`);
  for (const x of ['bp', 'kb', '1']) assert.ok(!lines.includes(x), `${x} stands alone in ${lines}`);
});
test('a bright photo does not move the sizes of a ladder that the user picked', () => { // 3000 is cut off at white, the largest bands have run together, and there is a speck between 1000 and 500
  const at = (s) => 0.1 + 0.7 / (1 + (s / 1100) ** 0.8), rise = { 10000: 0.08, 8000: 0.1, 6000: 0.1, 5000: 0.1, 4000: 0.1, 3000: 0.15, 2000: 0.5, 1500: 0.5, 1000: 0.5, 500: 0.4 };
  for (const gone of [[10000, 8000], [10000, 6000], [10000, 8000, 5000], [10000, 8000, 6000]]) {
    const seen = Object.keys(rise).map(Number).filter((s) => !gone.includes(s)).map((s) => ({ y: at(s), rise: rise[s] })), peaks = [...seen, { y: at(1000) + (at(500) - at(1000)) * 0.45, rise: 0.05 }].sort((a, b) => a.y - b.y);
    const marks = Calc.ladder(peaks, Ladders.neb1k.sizes, Ladders.neb1k.bright, Calc.CURVE.dna);
    for (const s of [3000, 2000, 1500, 1000, 500]) close(marks.find((m) => m.size === s)?.y ?? 9, at(s), 0.001, `${s} without ${gone}`);
  }
});
test('the strongest band above 500 of a 100 bp ladder is 1000', () => {
  const bright = Ladders.neb100.bright, band = (size, y, rise) => ({ size, y, rise }), name = (list) => Calc.thousand(list.map(({ size, y }) => ({ size, y })), list, bright).map((m) => m.size);
  const low = [band(500, 0.5, 0.3), band(400, 0.55, 0.1), band(100, 0.7, 0.2)];
  assert.deepEqual(name([band(1200, 0.35, 0.05), band(800, 0.4, 0.2), ...low]), [1000, 500, 400, 100]);
  for (const list of [[band(1000, 0.38, 0.1), band(800, 0.4, 0.2)], [band(900, 0.38, 0.05), band(700, 0.42, 0.2)], [band(1200, 0.35, 0.19), band(800, 0.4, 0.2)]]) assert.deepEqual(name([...list, ...low]), [...list, ...low].map((m) => m.size), 'not clear: nothing changes');
  const plain = [band(800, 0.4, 0.2), ...low]; assert.deepEqual(Calc.thousand(plain, plain, Ladders.gr100.bright), plain, 'here 1000 is not a strong band');
});
test('the distances between the largest bands show when they are one size off', () => {
  const { sizes, bright } = Ladders.neb1k, at = (s) => 0.1 + 20 * s ** -0.5, low = [[0.5, 3000], [0.6, 2000], [0.68, 1500], [0.8, 1000]].map(([y, size]) => ({ y, size }));
  const peaks = (up) => [...up.map(at), ...low.map((m) => m.y)].map((y) => ({ y, rise: y === 0.5 ? 3 : 1 })), marks = (up, named) => [...up.map((s, i) => ({ y: at(s), size: named[i] })).filter((m) => m.size), ...low], got = (up, named, more = []) => Calc.upper(marks(up, named), [...peaks(up), ...more], sizes, bright).map((m) => m.size).filter((s) => s > 3000).join();
  assert.equal(got([10000, 8000, 6000, 5000], [8000, 6000, 5000, 4000]), '10000,8000,6000,5000', 'all four go one size up');
  assert.equal(got([10000, 8000, 6000, 5000], [6000, 5000, 4000, 0]), '10000,8000,6000,5000', 'two sizes up, and the band without a size gets one');
  assert.equal(got([8000, 6000, 5000, 4000], [8000, 6000, 5000, 4000]), '8000,6000,5000,4000', 'what is right stays');
  assert.equal(got([8000, 6000, 5000, 4000], [10000, 8000, 6000, 5000]), '10000,8000,6000,5000', 'it never makes a size smaller');
  assert.equal(got([10000, 8000, 6000], [8000, 6000, 5000]), '8000,6000,5000', 'three bands say too little');
  assert.equal(got([10000, 8000, 6000, 5000], [8000, 6000, 5000, 4000], [{ y: 0.35, rise: 0.02 }]), '10000,8000,6000,5000', 'a speck does not count');
  const list = marks([500], [500]), same = Ladders.neb100; assert.equal(Calc.upper(list, peaks([500]), same.sizes, same.bright), list, 'only for a ladder with enough sizes above its brightest band');
});
test('an overexposed band has a flat top: the bright size goes in the middle of it', () => {
  const sizes = Ladders.neb100.sizes, bright = Ladders.neb100.bright, n = 1000, lane = (from, to) => Float32Array.from({ length: n }, (_, y) => (y >= from && y <= to ? 1 : 0.5));
  const marks = [[0.5, 1200], [0.56, 900], [0.6, 800]].map(([y, size]) => ({ y, size })), got = (P, list = marks) => Calc.flat(list, P, sizes, bright), find = (list) => list.find((m) => m.size === 1000)?.y;
  assert.ok(Math.abs(find(got(lane(525, 551))) - 0.5385) < 0.002, 'the middle of the flat stretch');
  assert.deepEqual(got(lane(525, 551)).filter((m) => m.size !== 1000), marks, 'the other sizes stay');
  assert.equal(find(got(lane(503, 515))), undefined, 'a stretch that lies elsewhere is not it');
  assert.equal(find(got(lane(535, 541))), undefined, 'a narrow one is not a thick band');
  assert.equal(find(got(lane(525, 551), marks.slice(1))), undefined, 'without the size above it the place is not known');
  const own = [...marks, { y: 0.53, size: 1000 }]; assert.equal(got(lane(525, 551), own), own, 'a size that is there stays where it is');
});
test('a known ladder tells where the bands of the other ladders lie', () => {
  const at = (size) => 0.02 + 0.8 / (1 + (size / 1100) ** 0.8), bands = (key, skip = []) => Ladders[key].sizes.filter((s) => !skip.includes(s)).map((s) => ({ y: at(s), rise: Ladders[key].bright.includes(s) ? 60 : 30 }));
  const dna = Object.fromEntries(Object.entries(Ladders).filter(([, l]) => l.kind === 'dna')), marks = Ladders.neb100.sizes.map((size) => ({ y: at(size), size }));
  const extra = [0.17, 0.62, 0.71].map((y) => ({ y, rise: 25 })), found = Calc.beside(marks, [...bands('neb1k', [10000, 500]), ...extra].sort((a, b) => a.y - b.y), dna, 'neb100');
  assert.equal(found?.key, 'neb1k', 'also with bands missing and others in between');
  for (const m of found.hits) close(m.y, at(m.size), 0.01);
  assert.equal(Calc.beside(marks, [0.2, 0.33, 0.41, 0.55, 0.6, 0.72].map((y) => ({ y, rise: 30 })), dna, 'neb100'), null, 'a sample');
  assert.equal(Calc.beside(marks.slice(0, 3), bands('neb1k'), dna, 'neb100'), null, 'too few known sizes');
  // The largest size alone, with two or more missing below it, is a guess: that band gets no size.
  const lone = (from) => { const P = [from, 3000, 2000, 1500, 1000, 500].map((s) => ({ y: at(s), rise: 40 })), hits = P.map((p, i) => ({ y: p.y, size: [from, 3000, 2000, 1500, 1000, 500][i] })); return Calc.finish({ top: 0.02, k: 0.8, c: 1100, slope: 0.8, far: 0.35, hits }, Ladders.neb1k.sizes, P, [3000], true).map((m) => m.size); };
  assert.deepEqual(lone(8000), [3000, 2000, 1500, 1000, 500]);
  assert.deepEqual(lone(5000), [5000, 3000, 2000, 1500, 1000, 500], 'one missing is not a problem');
  // In a lane with too much DNA the bands can lie one size off. Then the lowest size has only a faint band, and the real lowest band is just below it.
  const off = [10000, 8000, 6000, 5000, 4000, 3000, 2000, 1500].map((s) => ({ y: at(s), rise: 40 })), faint = { y: at(1000), rise: 8 }, below = { y: 2 * at(1000) - at(1500), rise: 40 }, two = { neb100: dna.neb100, neb1k: dna.neb1k };
  assert.equal(Calc.beside(marks, [...off, faint], two, 'neb100')?.key, 'neb1k');
  assert.equal(Calc.beside(marks, [...off, faint, below], two, 'neb100'), null, 'one band off');
});
test('no ladder fits well: the lane with several strong bands close together is still the ladder', () => {
  const lane = (bands) => { const v = new Float32Array(900); for (const [y, h] of bands) for (let k = -12; k <= 12; k++) v[Math.round(y * 900) + k] += h * Math.exp(-(k * k) / 18); return v; };
  const dna = Object.fromEntries(Object.entries(Ladders).filter(([, l]) => l.kind === 'dna')), at = (s) => 0.12 + 0.55 / (1 + (s / 900) ** 0.8);
  const ladder = lane(Ladders.neb100.sizes.map((s) => [at(s), Ladders.neb100.bright.includes(s) ? 80 : 45])), sample = lane([[0.4, 90]]), found = (...p) => Calc.strong(p, dna, Calc.CURVE.dna);
  assert.equal(found(sample, ladder, sample)?.i, 1); assert.ok(found(sample, ladder).key && found(sample, ladder).next, 'two names to choose from');
  assert.equal(found(sample, sample), null, 'one band is a sample');
  assert.equal(found(lane([[0.4, 900]]), ladder), null, 'far weaker than the strongest lane');
  assert.equal(found(lane(Array.from({ length: 9 }, (_, i) => [0.05 + 0.11 * i, 60]))), null, 'over the whole length: ripples');
  assert.equal(found(lane(Array.from({ length: 16 }, (_, i) => [0.1 + 0.04 * i, 60]))), null, 'too many');
});
test('two rows of lanes are alike if they have the same places, not if one has more or lies in between', () => {
  const row = [0.1, 0.2, 0.3, 0.4, 0.5];
  assert.equal(Calc.alike(row, row.map((x) => x + 0.01)), 1);
  assert.ok(Calc.alike(row, [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5]) < 0.6, 'twice as many');
  assert.ok(Calc.alike([0.1, 0.4], row) < 0.6, 'only two of the five');
  assert.equal(Calc.alike(row, row.map((x) => x + 0.05)), 0, 'in between');
  assert.equal(Calc.alike([], row), 0); assert.equal(Calc.alike(row, []), 0);
});
test('ladder labels keep their distance and stay as near as possible', () => {
  assert.deepEqual(Figure.spread([10, 20, 30], 3, 0, 40), [10, 20, 30]);
  assert.deepEqual(Figure.spread([10, 10, 10], 3, 0, 40), [7, 10, 13]);
  assert.deepEqual(Figure.spread([0, 0, 40], 3, 2, 39), [2, 5, 39]);
});
test('the sizes of every ladder are those of the maker', () => { // copied from the manuals and product pages in README.md, apart from ladders.js
  const maker = {
    gr1k: '10000 8000 6000 5000 4000 3500 3000 2500 2000 1500 1000 750 500 250', gr1kp: '20000 10000 7000 5000 4000 3000 2000 1500 1000 700 500 400 300 200 75', gr100: '1000 900 800 700 600 500 400 300 200 100', gr100p: '3000 2000 1500 1200 1000 900 800 700 600 500 400 300 200 100', gr50: '1000 900 800 700 600 500 400 300 250 200 150 100 50',
    neb1k: '10000 8000 6000 5000 4000 3000 2000 1500 1000 500', neb1kp: '10000 8000 6000 5000 4000 3000 2000 1500 1200 1000 900 800 700 600 500 400 300 200 100', neb100: '1517 1200 1000 900 800 700 600 500 400 300 200 100',
    prplus: '250 130 100 70 55 35 25 15 10', pr: '180 130 100 70 55 40 35 25 15 10', pp: '250 150 100 75 50 37 25 20 15 10', nebc: '250 180 130 95 72 55 43 34 26 17 10', nebu: '200 150 100 85 70 60 50 40 30 25 20 15 10',
  };
  for (const [k, sizes] of Object.entries(maker)) assert.equal(Ladders[k].sizes.join(' '), sizes, k);
  for (const [k, l] of Object.entries(Ladders)) assert.ok(maker[k] || l.kind === 'rna', `${k} has no checked sizes`);
});
test('every ladder runs from large to small and its bright bands exist', () => {
  for (const l of Object.values(Ladders)) { assert.deepEqual(l.sizes, [...new Set(l.sizes)].sort((a, b) => b - a), l.name); for (const b of l.bright) assert.ok(l.sizes.includes(b), l.name); }
});

// ---------- the same in every tool: keep these ----------

test('tables: separators, quotes and numbers', () => {
  assert.deepEqual(Kit.parseCsv('\uFEFFa;b\r\n"x;1";"say ""hi"""\r\n\r\n'), [['a', 'b'], ['x;1', 'say "hi"']]);
  assert.deepEqual(Kit.parseCsv('a,b\n1,\n'), [['a', 'b'], ['1', '']]);
  assert.deepEqual(['12,4', '1.234,5', '1,234.5', '1.234.567', '-0.5', '1e-3', 'A1', '', '1,2,3'].map(Kit.number), [12.4, 1234.5, 1234.5, 1234567, -0.5, 0.001, null, null, null]);
  assert.equal(Kit.toCsv([['a;b', 1.5, '=1+1', '-3', null]], 'nl'), `\uFEFF"a;b";1,5;'=1+1;-3;\r\n`);
  assert.ok(Kit.isNewer('1.10.0', '1.9.3') && !Kit.isNewer('1.0.0', '1.0.0') && !Kit.isNewer('0.9.9', '1.0.0'));
});

test('Dutch and English have the same texts, and every text that is used exists', () => {
  const gaps = (s) => [...JSON.stringify(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const T of [TEXT, KIT_TEXT]) {
    assert.deepEqual(Object.keys(T.nl).sort(), Object.keys(T.en).sort());
    for (const k of Object.keys(T.nl)) {
      assert.deepEqual(gaps(T.nl[k]), gaps(T.en[k]), k);
      assert.equal(Array.isArray(T.nl[k]) && T.nl[k].length, Array.isArray(T.en[k]) && T.en[k].length, k);
    }
  }
  const source = read('index.html') + read('app.js') + read('more.js') + read('handy.js') + read('finish.js') + read('study.js') + read('photos.js') + read('lessons.js') + read('assays.js') + read('guard.js') + read('shelf.js') + read('table.js') + read('kit.js');
  for (const [, k] of source.matchAll(/(?:data-t="|\bt\(')(\w+)["']/g)) if (!k.endsWith('_')) assert.ok(k in TEXT.nl || k in KIT_TEXT.nl, k);
});

test('every element that the code asks for is on the page', () => {
  const html = read('index.html');
  for (const [, id] of (read('app.js') + read('more.js') + read('handy.js') + read('finish.js') + read('study.js') + read('photos.js') + read('lessons.js') + read('assays.js') + read('guard.js') + read('shelf.js') + read('table.js') + read('kit.js')).matchAll(/\$\('([\w-]+)'\)/g)) assert.ok(html.includes(`id="${id}"`), id);
});

test('every field has a name for a screen reader', () => {
  const html = fs.readFileSync(`${__dirname}/index.html`, 'utf8');
  for (const [label] of html.matchAll(/<label.*?<\/label>/gs)) if (label.includes('<output')) assert.match(label, / for="/, label); // without it, the label names the output and not the slider
  for (const [area] of html.matchAll(/<textarea[^>]*>/g)) assert.match(area, /aria-label/, area);
});
test('the build is one file that loads nothing from elsewhere', () => {
  execFileSync(process.execPath, [`${__dirname}/build.js`]);
  const html = read(`dist/${TOOL.file}`);
  assert.match(html, /Content-Security-Policy" content="default-src 'none'/);
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+href="(?!data:)|@import/);
});
const lane = (bands, seed = 1) => Float32Array.from({ length: 1000 }, (_, i) => 0.1 + 0.002 * Math.sin(i * 12.9898 * seed) + bands.reduce((s, [y, a]) => s + a * Math.exp(-(((i / 1000 - y) / 0.004) ** 2)), 0));
test('ladder lanes: found by themselves, two kinds in one gel, and none among samples', () => {
  const run = (key, top, k, c) => { const { sizes, bright } = Ladders[key]; return sizes.map((s) => [top + k / (1 + (s / c) ** 0.8), bright.includes(s) ? 0.7 : 0.35]); };
  const dna = Object.fromEntries(Object.entries(Ladders).filter(([, l]) => l.kind === 'dna'));
  const samples = [lane([[0.52, 0.6]], 2), lane([[0.52, 0.6], [0.61, 0.3]], 3), lane([], 4)], long = lane(run('neb1k', 0.12, 0.72, 800)), short = lane(run('neb100', 0.12, 0.72, 800), 5);
  assert.equal(Calc.which(samples, dna, Calc.CURVE.dna).key, null);
  const one = Calc.which([long, ...samples], dna, Calc.CURVE.dna); assert.equal(one.key, 'neb1k'); assert.deepEqual(one.marks.map(Boolean), [true, false, false, false]);
  const two = Calc.which([long, ...samples, short], dna, Calc.CURVE.dna); assert.deepEqual([two.keys[0], two.keys[4]], ['neb1k', 'neb100']);
  assert.deepEqual(two.marks[4].map((m) => m.size), Ladders.neb100.sizes);
  // The lab has both: each lane keeps its own ladder, also with two bands too faint to see, and also if the other one was on the gel before.
  const has = (...own) => Object.fromEntries(Object.entries(dna).map(([k, l]) => [k, { ...l, own: own.includes(k) }])), gaps = lane(run('neb100', 0.12, 0.72, 800).filter((_, i) => i !== 0 && Ladders.neb100.sizes[i] !== 900), 2);
  const both = Calc.which([long, gaps, ...samples], has('neb100', 'neb1k'), Calc.CURVE.dna); assert.deepEqual([both.key, both.sure, both.keys[1]], ['neb1k', true, 'neb100']);
  for (const own of [['neb100', 'neb1k'], ['neb100'], ['neb1k']]) for (const [l, key] of [[long, 'neb1k'], [short, 'neb100']]) { const r = Calc.which([l, ...samples], has(...own), Calc.CURVE.dna); assert.deepEqual([r.key, r.sure], [key, true]); }
  assert.equal(Calc.which(samples, has('neb100', 'neb1k'), Calc.CURVE.dna).key, null); // a tick never makes a ladder of a sample
});
test('a second lane does not get the name of the clearest lane if another ladder fits it clearly better', () => {
  const dna = Object.fromEntries(['neb100', 'neb1k'].map((k) => [k, { ...Ladders[k], own: true, only: true }])), P = Array.from({ length: 9 }, (_, i) => [0.15 + i * 0.08, 0.4]), lanes = [lane(P), lane(P, 2)], fit = Calc.fit; let lead = 0;
  const name = (own, other) => { // how well the second lane fits as 100 bp and as 1 kb
    let n = 0;
    Calc.fit = (peaks, sizes) => { const first = n++ < 2, hundred = sizes === Ladders.neb100.sizes; return { score: first ? (hundred ? 5.5 : 1) : hundred ? own : other, hits: sizes.slice(-9).map((size, i) => ({ y: peaks[i].y, size })) }; };
    try { const r = Calc.which(lanes, dna, Calc.CURVE.dna); lead = r.ahead; return r.keys; } finally { Calc.fit = fit; }
  };
  assert.deepEqual(name(2.6, 3.8), ['neb100', null]); // left for beside(), which knows how far every size ran
  assert.deepEqual(name(3.2, 3.8), ['neb100', 'neb100']); // about as good: the clearest lane decides
  close(lead, (5.5 + 3.2 - 1 - 3.8) / 2, 1e-9); // how far the name leads the next one, over these lanes
});
test('NEB 100 bp: a reading that gives the strong 500 band the name 600 is refused', () => {
  const { sizes, bright } = Ladders.neb100, at = sizes.map((_, i) => 0.1 + 0.05 * i), bands = (strong) => at.map((y, i) => ({ y, rise: sizes[i] === 500 ? strong : 0.2 })), none = at.map(() => 1);
  const read = (P, place) => Calc.match(P, place, none, sizes, bright, Calc.K.low), off = [0.05, ...at.slice(0, -1)]; // off: every band has the name of the next larger one
  assert.equal(read(bands(0.6), at).hits.find((h) => h.size === 500).y, at[7]);
  assert.equal(read(bands(0.6), at.map((y) => y + 0.05)), null);
  assert.ok(read(bands(0.6), off)); // the strong band as 400: not what this rule is about
  assert.equal(read(bands(0.15), at), null); // 500 weaker than its neighbours: another ladder
  assert.ok(read(bands(0.18), at)); // nearly as strong as its neighbours, for the same reason
  assert.ok(read(bands(0.2), at)); // all equally strong, as in a photo that is too bright: says nothing
});
test('a 1 kb ladder is not read with the strong 3000 band as 4000 or 5000', () => {
  const { sizes, bright } = Ladders.neb1k, at = sizes.map((_, i) => 0.1 + i * 0.07), i3 = sizes.indexOf(3000);
  const read = (strong, extra = []) => { const P = [...at.map((y, i) => ({ y, rise: strong[i] ?? 0.2 })), ...extra].sort((a, b) => a.y - b.y); return Calc.match(P, at, P.map(() => 1), sizes, bright, Calc.K.low); };
  assert.ok(read({ [i3]: 0.6 }));
  assert.equal(read({ [i3 - 1]: 0.6 }), null); assert.equal(read({ [i3 - 2]: 0.6 }), null);
  assert.ok(read({})); // all equally strong: says nothing
  assert.ok(read({ [i3 - 1]: 0.4 }, [{ y: at[i3] - 0.02, rise: 0.6 }])); // the top of 3000 is split
});
test('a second ladder beside a known one is not made of faint stripes', () => {
  const dna = Object.fromEntries(Object.entries(Ladders).filter(([, l]) => l.kind === 'dna')), y = (s) => 0.1 + 0.7 / (1 + (s / 1000) ** Calc.K.h);
  const marks = Ladders.neb100.sizes.map((size) => ({ y: y(size), size })), faint = Ladders.neb1k.sizes.map((s) => ({ y: y(s), rise: Ladders.neb1k.bright.includes(s) ? 0.12 : 0.05 }));
  assert.equal(Calc.beside(marks, faint, dna, 'neb100', 0.4).key, 'neb1k');
  assert.equal(Calc.beside(marks, faint, dna, 'neb100', 0.6), null);
});
test('finishing a ladder never moves a size from a clear band to a speck', () => {
  const { sizes, bright } = Ladders.neb1k, best = { top: 0.1, k: 0.7, c: 1500, slope: 1, far: 1 }, model = sizes.map((v) => best.top + best.k / (1 + v / best.c));
  const at = model.map((y, i) => (sizes[i] > 1500 ? y : y - 0.55 * (y - model[sizes.indexOf(2000)]))); // the small bands stayed behind
  const clear = at.map((y) => ({ y, rise: 0.4 })), specks = model.filter((_, i) => sizes[i] < 1500).map((y) => ({ y, rise: 0.03 }));
  const hits = Calc.finish({ ...best, hits: clear.map((p, i) => ({ y: p.y, size: sizes[i] })) }, sizes, [...clear, ...specks].sort((p, q) => p.y - q.y), bright, true);
  for (const size of [1500, 1000, 500]) assert.equal(hits.find((h) => h.size === size)?.y, at[sizes.indexOf(size)]);
});
test('ticked DNA ladders: only those compete, unless another one fits clearly better', () => {
  const l = (only) => ({ only }), ask = (scores, own) => Calc.among(Object.fromEntries(Object.keys(scores).map((k) => [k, l(own.includes(k))])), (k) => scores[k]);
  assert.deepEqual(ask({ a: 5, b: 3, c: 6.4 }, ['a', 'b']), ['a', 'b']);
  assert.deepEqual(ask({ a: 5, b: 3, c: 6.6 }, ['a', 'b']), ['a', 'b', 'c']);
  assert.deepEqual(ask({ a: 5, b: 3, c: 6 }, []), ['a', 'b', 'c']);
  // A GeneRuler lane keeps its own name, or stays open, in a lab that ticked the two of NEB.
  const { sizes, bright } = Ladders.gr50, p = lane(sizes.map((s) => [0.12 + 0.72 / (1 + (s / 800) ** 0.8), bright.includes(s) ? 0.7 : 0.35])), own = ['neb100', 'neb1k'];
  const r = Calc.which([p, lane([], 4)], Object.fromEntries(Object.entries(Ladders).filter(([, q]) => q.kind === 'dna').map(([k, q]) => [k, { ...q, own: own.includes(k), only: own.includes(k) }])), Calc.CURVE.dna);
  assert.ok(r.key === 'gr50' || !r.sure);
});
test('the two edges of one overexposed band become one band, two bands with a dip stay two', () => {
  const lane = (dip) => Float64Array.from({ length: 1000 }, (_, i) => (i < 300 || i > 360 ? 0.1 : Math.abs(i - 330) < 8 ? 0.9 - dip : 0.9)), edges = [{ y: 0.3105, rise: 0.3, clear: 9 }, { y: 0.3505, rise: 0.4, clear: 12 }];
  const one = Calc.whole(lane(0), edges); assert.equal(one.length, 1); close(one[0].y, 0.3305, 0.0001); assert.equal(one[0].rise, 0.4);
  assert.deepEqual(Calc.whole(lane(0.05), edges).map((p) => p.y), [0.3105, 0.3505]);
});
test('the place of a band is its middle, and bands that touch stay', () => {
  const lane = (...bands) => Float64Array.from({ length: 1000 }, (_, i) => 0.1 + bands.reduce((t, [y, wide, high, tilt = 0]) => t + (Math.abs((i + 0.5) / 1000 - y) < wide / 2 ? high * (1 + tilt * ((i + 0.5) / 1000 - y) / wide) : 0), 0));
  const near = (a, b) => a.forEach((v, i) => close(v, b[i], 0.0011));
  near(Calc.amid(lane([0.3, 0.04, 0.5, 0.2], [0.6, 0.01, 0.4]), [0.317, 0.6]), [0.3, 0.6]);
  const touch = lane([0.3, 0.03, 0.5, 0.2], [0.33, 0.03, 0.45, 0.2]), at = [0.31, 0.34];
  assert.deepEqual([...Calc.amid(touch, at)], at, 'no dip in between: both stay');
  assert.deepEqual([...Calc.amid(lane([0.99, 0.04, 0.5]), [0.985])], [0.985], 'runs off the gel: it stays');
  near([Calc.snap(lane([0.3, 0.04, 0.5, 0.2], [0.6, 0.01, 0.4]), 0.31)], [0.3]); // a click gives the same place
  const once = Calc.amid(lane([0.3, 0.04, 0.5, 0.2]), [0.317]); near(Calc.amid(lane([0.3, 0.04, 0.5, 0.2]), once), once);
});
test('Precision Plus, the small end: no clear band is passed over, and the dye front gets no size', () => {
  const big = [[0.1, 250], [0.15, 150], [0.21, 100], [0.27, 75], [0.37, 50], [0.47, 37]], low = [[0.62, 25], [0.7, 20], [0.76, 15]], front = 0.82, as = (list) => list.map(([y, size]) => ({ y, size })), band = (y, rise = 0.4) => ({ y, rise });
  const peaks = [...big, ...low].map(([y]) => band(y)), sizes = (marks, more = [band(front, 0.6)], on = peaks) => Calc.lower(marks, [...on, ...more].sort((p, q) => p.y - q.y)).map((m) => [m.y, m.size]);
  assert.deepEqual(sizes(as([...big, ...low, [front, 10]])), [...big, ...low], 'the front was called 10');
  assert.deepEqual(sizes(as([...big, [0.7, 25], [front, 20]])), [...big, ...low], 'the band of 25 was passed over');
  assert.deepEqual(sizes(as([...big, ...low]), [band(front, 0.6), band(0.66, 0.1)]), [...big, ...low], 'a faint stripe is not a band');
  const off = [...big.slice(0, 5), [0.55, 37], [0.62, 25]];
  assert.deepEqual(sizes(as(off)), off, '37 itself is doubtful: nothing changes');
  assert.deepEqual(sizes(as(big.slice(0, 5))), big.slice(0, 5), 'no 37: nothing changes');
  const all = [...big, ...low, [front, 10]], faint = (...at) => peaks.map((p) => (at.includes(p.y) ? band(p.y, 0.1) : p));
  assert.deepEqual(sizes(as(all), [band(front), band(0.9)], faint(0.76)), all, '15 is faint: it does not take the band of 10');
  assert.deepEqual(sizes(as([...big, ...low]), [], faint(0.7, 0.76)), [...big, ...low], 'faint bands at the end: the lane stays as it was');
  assert.deepEqual(sizes(as(all), [band(front, 0.6)], faint(0.76)), [...big, ...low], 'and there only the front loses its size');
});
test('the example protein gel: the ladder lane is a ladder with all its bands, the extracts with many bands are not', () => {
  const { base, lanes: xs } = protein, profiles = xs.map((x) => Calc.profile(base, true, Calc.borders(xs, x)));
  const [r, dna] = ['protein', 'dna'].map((kind) => Calc.which(profiles, Object.fromEntries(Object.entries(Ladders).filter(([, l]) => l.kind === kind)), Calc.CURVE[kind]));
  assert.ok(r.score > dna.score, 'not taken for a DNA gel');
  assert.equal(r.key, 'prplus'); assert.deepEqual(r.marks.map(Boolean), xs.map((x, i) => i === 0)); assert.deepEqual(r.marks[0].map((m) => m.size), Ladders.prplus.sizes);
  const peaks = Calc.fine(profiles[0]); for (const m of r.marks[0]) assert.ok(peaks.some((p) => Math.abs(p.y - m.y) < 1e-6), `${m.size} kDa lies on a clear band, not on a speck`);
});
test('Image Lab files (.scn): the values are those of a TIFF from the same program, damaged files are reported', () => {
  const file = (w, h, values, { endian = 'little', zero = 'white', length = values.length * 2 } = {}) => {
    const pixels = Buffer.alloc(values.length * 2); values.forEach((v, i) => pixels[endian === 'big' ? 'writeUInt16BE' : 'writeUInt16LE'](v, i * 2));
    const part = (type, name, body, n = body.length) => [Buffer.from(`--b\r\nContent-Type: ${type}\r\nContent-Length: ${n}\r\nContent-Description: ${name}\r\n\r\n`), Buffer.from(body), Buffer.from('\r\n')];
    const all = Buffer.concat([Buffer.from('MIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary=b\r\nContent-Description: Image Lab Image File\r\n\r\n'), ...part('application/octet-stream', 'ImageData', pixels, length),
      ...part('text/xml', 'ImageHeader', `<scan_image><endian>${endian}</endian><size_pix height="${h}" width="${w}"/><image zero_is="${zero}"/></scan_image>`), Buffer.from('--b--\r\n')]);
    return new Uint8Array(all).buffer;
  };
  const values = [0, 1, 500, 40000, 65535, 13], back = values.map((v) => 65535 - v);
  for (const [opt, want] of [[{}, back], [{ endian: 'big' }, back], [{ zero: 'black' }, values]]) {
    const bytes = file(3, 2, values, opt); assert.ok(Scn.isScn(new Uint8Array(bytes)));
    const r = Scn.read(bytes); assert.deepEqual([r.w, r.h, r.channels, r.bits, r.float, [...r.data]], [3, 2, 1, 16, false, want]);
  }
  assert.equal(Scn.isScn(new Uint8Array([0x49, 0x49, 42, 0])), false);
  assert.throws(() => Scn.read(file(3, 2, values).slice(0, 260)), { code: 'broken' }); // cut off
  assert.throws(() => Scn.read(file(3, 3, values)), { code: 'kind' }); // not 16 bits per point
});
test('a ladder chosen before settles a close call, but never overrules a better fit without asking', () => {
  const kinds = (own) => Object.fromEntries(Object.entries(Ladders).filter(([, l]) => l.kind === 'protein').map(([k, l]) => [k, { ...l, own: k === own }])), [mid, slope] = Calc.CURVE.protein;
  const gel = (sizes) => [lane(sizes.map((s) => [0.08 + 0.85 / (1 + (s / mid) ** slope), 0.4])), lane([], 4)], ask = (sizes, own) => Calc.which(gel(sizes), kinds(own), Calc.CURVE.protein);
  const vague = [150, 100, 75, 50, 37, 25, 15]; // some bands too faint to see
  assert.equal(ask(vague).sure, false); assert.deepEqual([ask(vague, 'pp').key, ask(vague, 'pp').sure], ['pp', true]);
  const other = ask(vague, 'prplus'); assert.ok(other.key === 'pp' || !other.sure);
  assert.equal(ask(Ladders.pp.sizes, 'pr').key, 'pp');
});
test('lanes of a clean cut-out: bands in every second lane, two bands per lane, and a lane at the edge', () => {
  const ladder = [0.15, 0.22, 0.3, 0.38, 0.47, 0.56, 0.66, 0.77].map((y) => [y, 0]), W = 900, H = 600;
  let seed = 1, other;
  const found = (n, edge, bands) => { // bands: per lane [height, shift in lanes, width in lanes, strength]; edge: from the side to the middle of the first lane
    const p = W / (n - 1 + 2 * edge), data = new Float32Array(W * H).map(() => 0.12 + 0.01 * ((seed = seed * 48271 % 2147483647) / 2147483647 - 0.5));
    for (let i = 0; i < n; i++) for (const [y, dx, w = 0.7, a = 0.5] of bands(i)) for (let x = 0; x < W; x++) for (let j = -9; j <= 9; j++) data[(Math.round(y * H) + j) * W + x] += a * Math.exp(-(j * j) / 18) / (1 + Math.exp((Math.abs(x - (i + edge + dx) * p) - w * p / 2) / 1.2));
    const xs = Calc.lanes(Calc.base({ w: W, h: H, ch: 1, data }, { channel: 'grey', flat: false, dark: false }), false);
    other = xs.other;
    for (let i = 0; i < n; i++) assert.ok(xs.some((x) => Math.abs(x * W - (i + edge) * p) < p * 0.4), `lane ${i + 1} of ${n} not in ${xs}`);
    return xs.length;
  };
  assert.equal(found(12, 0.5, (i) => (i % 2 ? [[0.4, 0], [0.6, 0], [0.75, 0]] : [[0.5, 0]])), 12, 'every second lane has the same bands');
  assert.equal(found(8, 0.5, (i) => (i ? [[0.4, -0.16, 0.26], [0.4, 0.16, 0.26], [0.65, -0.16, 0.26], [0.65, 0.16, 0.26]] : ladder)), 8, 'two bands side by side in a lane');
  assert.equal(found(9, 0.45, (i) => (i ? [[0.35 + 0.05 * (i % 4), 0]] : ladder.map(([y]) => [y, -0.1, 1.1]))), 9, 'a wide ladder that touches the edge');
  assert.equal(found(11, 0.5, (i) => (i ? [[0.35 + 0.015 * i, 0, 0.94]] : ladder.map(([y]) => [y, 0, 0.94]))), 11, 'touching bands that go down in steps');
  assert.equal(found(10, 0.5, (i) => (i ? [[0.35 + 0.0125 * i, 0, 1]] : ladder.map(([y]) => [y, 0, 1]))), 10, 'the same without any space between the lanes');
  assert.ok(other.length && other.length !== 10, 'that was a close choice, so the other lanes are given too');
  assert.equal(found(9, 1.1, (i) => (i < 8 ? [[0.4, 0], [0.55 + 0.03 * (i % 3), 0]] : ladder.flatMap(([y]) => [[y, 0.2, 1.5], ...[-0.325, -0.325, 0.725, 0.725].map((dx) => [y, dx, 0.42])]))), 9, 'a wide ladder that is darkest at both sides');
  assert.equal(found(9, 1.4, (i) => (i < 8 ? [[0.4, 0], [0.55 + 0.03 * (i % 3), 0]] : ladder.flatMap(([y]) => [[y, 0.35, 1.2, 0.1], [y, -0.1, 0.3, 0.6], [y, 0.8, 0.3, 0.6]]))), 9, 'the same at the other side, with only little between the two halves');
  assert.equal(found(8, 0.8, (i) => (i < 7 ? [[0.4, 0], [0.6, 0]] : [[0.4, 0.22, 1.25], [0.6, 0.22, 1.25]])), 8, 'a wide last lane, a bit further off');
  for (const n of [8, 14]) assert.equal(found(n, 1.5, (i) => (i ? [[0.3 + 0.02 * i, 0, 0.75]] : ladder.map(([y]) => [y, -0.3, 1.2]))), n, 'a wide ladder, further off, beside bands that go down in steps');
  assert.equal(found(12, 1.1, (i) => (i ? [[0.12, 0, 0.72], [0.16, 0, 0.72], [0.4 + 0.035 * (i % 5), 0, 0.72]] : ladder.flatMap(([y]) => [[y, -0.4, 0.55], [y, 0.2, 0.55]]))), 12, 'a ladder in two halves, beside lanes with the same bands near the top, which look like wells');
  assert.equal(found(10, 0.5, (i) => ([0, 3, 5, 9].includes(i) ? [[0.3 + 0.03 * i, 0], [0.7, 0]] : [])), 10, 'few wells in use: the empty lanes lie at whole wells, not halfway');
  assert.equal(found(10, 0.6, () => ladder.map(([y]) => [y, 0, 0.94])), 10, 'the same bands in all lanes, nearly touching');
  assert.equal(other, undefined, 'here there was no doubt');
});
test('a protein gel that is upside down: the ladder fits much better from the other end', () => {
  const [mid, slope] = Calc.CURVE.protein, pp = { pp: Ladders.pp }, upright = lane(Ladders.pp.sizes.map((s) => [0.08 + 0.85 / (1 + (s / mid) ** slope), 0.4])), empty = lane([], 4);
  const score = (list) => Calc.which(list, pp, Calc.CURVE.protein).score, over = [upright, empty].map((p) => p.slice().reverse());
  assert.ok(score([upright, empty]) - score(over) >= Calc.K.upside);
});

test('lanes in three slightly different frames: the most common answer counts, in places of the whole frame', () => {
  const real = Calc.lanes, base = { w: 1000, h: 500, grey: new Float32Array(500000) };
  const answers = (...list) => { let n = 0; Calc.lanes = ({ w, h }) => { const right = h === 500 && w < 1000, cut = right ? 0 : (1000 - w) / 2, xs = (right ? list[3] : list[n++]) ?? list[0]; return xs.map((x) => (x * 1000 - cut) / w); }; return Calc.steady(base, false); };
  const near = (a, b) => { assert.equal(a.length, b.length); a.forEach((x, i) => assert.ok(Math.abs(x - b[i]) < 1e-9)); };
  try {
    near(answers([0.2, 0.8], [0.2, 0.5, 0.8], [0.2, 0.5, 0.8]), [0.2, 0.5, 0.8]);
    near(answers([0.2, 0.5, 0.8], [0.2, 0.8], [0.2, 0.5, 0.8]), [0.2, 0.5, 0.8]);
    assert.ok(!answers([0.2, 0.8], [0.2, 0.5, 0.8], [0.2, 0.5, 0.8]).unsure);
    near(answers([0.2, 0.8], [0.5], [0.2, 0.5, 0.8]), [0.2, 0.5, 0.8]); // no two alike: the one that has all the lanes
    near(answers([0.2, 0.8], [0.5], [0.2, 0.5, 0.9]), [0.2, 0.8]); // and else the whole frame
    const row = [0.1, 0.3, 0.5, 0.7, 0.9], sure = (xs, cut = xs) => !answers(xs, xs, xs, cut).unsure; // the fourth: with a piece cut off at the right
    assert.ok(sure(row)); assert.ok(sure([0.3, 0.7])); assert.ok(sure([0.1, 0.31, 0.5, 0.69, 0.9])); assert.ok(sure(row, row.slice(0, 4)));
    assert.ok(!sure([0.1, 0.3, 0.42, 0.7, 0.9])); assert.ok(!sure(row, [0.2, 0.5, 0.8]));
    near(answers([], [], [0.5]), []);
    near(answers([0.2, 0.5, 0.8, 0.97], [0.2, 0.5, 0.8], [0.2, 0.5, 0.8]), [0.2, 0.5, 0.8]); // too close to the last lane to be one
    near(answers([0.2, 0.45, 0.7, 0.95], [0.2, 0.45, 0.7], [0.2, 0.45, 0.7]), [0.2, 0.45, 0.7, 0.95]); // the smaller frames cut through the last lane
    near(answers([0.05, 0.3, 0.55, 0.8], [0.3, 0.55, 0.8], [0.3, 0.55, 0.8]), [0.05, 0.3, 0.55, 0.8]);
    near(answers([0.05, 0.3, 0.55, 0.8], [0.3, 0.55, 0.8], [0.3, 0.55, 0.8]).other, [0.3, 0.55, 0.8]); // the ladder is only certain if these lanes give the same one
    near(answers([0.2, 0.4, 0.6, 0.8], [0.2, 0.6, 0.8], [0.2, 0.6, 0.8]), [0.2, 0.6, 0.8]); // not at the side
  } finally { Calc.lanes = real; }
});

test('a lane against the edge of the frame needs a band; a lane further in does not', () => {
  const real = Calc.lanes, w = 1000, h = 500, found = (at, last) => { // bands in three lanes, and one with strength last
    const base = { w, h, grey: new Float32Array(w * h).fill(0.1) }; Calc.lanes = (b) => at.map((x) => (x * w - (w - b.w) / 2) / b.w);
    at.forEach((x, i) => { for (let y = 240; y < 252; y++) for (let k = -60; k < 60; k++) { const c = Math.round(x * w) + k; if (c >= 0 && c < w) base.grey[y * w + c] += i === at.length - 1 ? last : 0.5; } });
    return Calc.steady(base, false).length;
  };
  try {
    const edge = [0.32, 0.52, 0.72, 0.92], inside = [0.2, 0.4, 0.6, 0.8];
    assert.equal(found(edge, 0.03), 3); assert.equal(found(edge, 0.2), 4); assert.equal(found(inside, 0.03), 4);
  } finally { Calc.lanes = real; }
});

test('a gel full of long lanes on a light box: the frame is the gel, not the photo; a cut-out stays whole', () => {
  let seed = 1;
  const W = 600, H = 450, noise = () => (seed = seed * 16807 % 2147483647) / 2147483647 / 100;
  const photo = (value) => Calc.gel({ w: W, h: H, ch: 1, data: Float32Array.from({ length: W * H }, (_, i) => value(i % W, Math.floor(i / W)) + noise()) });
  const lane = (x) => (x > 0.2 && x < 0.8 ? 0.2 : 0);
  const q = photo((x, y) => (x >= 130 && x < 480 && y >= 90 && y < 340 ? 0.45 - lane((x - 130) / 350 * 6 % 1) : 0.95));
  [[130, 90], [480, 90], [480, 340], [130, 340]].forEach(([x, y], i) => assert.ok(Math.abs(q[i][0] - x) < 6 && Math.abs(q[i][1] - y) < 6, `corner ${q[i]}, not ${x},${y}`));
  const cut = photo((x, y) => 0.45 - (y > 200 && y < 215 ? lane(x / W * 6 % 1) : 0));
  assert.ok(!cut || (cut[0][0] < 6 && cut[0][1] < 6 && cut[2][0] > W - 6 && cut[2][1] > H - 6), `cut-out became ${cut}`);
});

test('a flat border around the photo does not change the frame of the gel', () => {
  const W = 600, H = 450, X = 90, Y = 68; let seed = 5; const noise = () => (seed = seed * 16807 % 2147483647) / 2147483647 / 50;
  const inner = Float32Array.from({ length: W * H }, (_, i) => { const x = i % W, y = Math.floor(i / W); return (x >= 180 && x < 400 && y >= 90 && y < 360 ? 0.3 : 0.06) + noise(); }), photo = { w: W, h: H, ch: 1, data: inner }, was = Calc.gel(photo);
  assert.equal(Calc.inner(photo), null, 'no border, nothing cut off');
  const turned = { w: 700, h: 560, ch: 1, data: Float32Array.from({ length: 700 * 560 }, (_, i) => { const x = i % 700 - 350, y = Math.floor(i / 700) - 280, c = Math.cos(0.035), z = Math.sin(0.035); return Math.abs(x * c + y * z) < 300 && Math.abs(y * c - x * z) < 225 ? 0.1 + noise() : 0; }) };
  assert.equal(Calc.inner(turned), null, 'the corners of a turned photo are no border');
  for (const shade of [0, 0.03, 1]) {
    const w = W + 2 * X, h = H + 2 * Y, data = new Float32Array(w * h).fill(shade); for (let y = 0; y < H; y++) data.set(inner.subarray(y * W, (y + 1) * W), (y + Y) * w + X);
    const q = Calc.gel({ w, h, ch: 1, data }); q.forEach((c, i) => assert.ok(Math.hypot(c[0] - X - was[i][0], c[1] - Y - was[i][1]) < 8, `${shade}: ${q.map((p) => p.map(Math.round))} instead of ${was.map((p) => p.map(Math.round))}`));
  }
});
test('even dark around a gel is no border: the frame stays on the gel', () => {
  const w = 760, h = 520, data = Float32Array.from({ length: w * h }, (_, i) => { const x = i % w, y = Math.floor(i / w), row = Math.floor((y - 112) / 38), at = (y - 112) % 38, lane = row >= 0 && row < 8 && at < 26; return (x > 60 && x < 700 && y > 90 && y < 430 ? (lane && x > 100 && x < 114 ? 60 : lane && row === 2 && x > 260 && x < 268 ? 220 : 90) : 10) / 255; });
  const q = Calc.gel({ w, h, ch: 1, data });
  [[60, 90], [700, 90], [700, 430], [60, 430]].forEach(([x, y], i) => assert.ok(Math.hypot(q[i][0] - x, q[i][1] - y) < 15, `${q.map((c) => c.map(Math.round))}`));
});
test('a gel that lies turned on a tray: the frame is the gel, not the tray', () => {
  let seed = 3; const W = 600, H = 450, noise = () => (seed = seed * 16807 % 2147483647) / 2147483647 / 60, c = Math.cos(7 * Math.PI / 180), s = Math.sin(7 * Math.PI / 180), a = 117, b = 74;
  const pic = { w: W, h: H, ch: 1, data: Float32Array.from({ length: W * H }, (_, i) => {
    const X = i % W - W / 2, Y = Math.floor(i / W) - H / 2, x = X * c + Y * s, y = Y * c - X * s, gel = Math.abs(x) < a && Math.abs(y) < b, lane = gel && (x + a) % 30 < 20;
    return (lane && [-22, 0, 22].some((q) => Math.abs(y - q) < 3) ? 0.8 : lane && Math.abs(y + b - 18) < 4 ? 0.04 : gel ? 0.05 + 0.23 * (1 - 0.77 * Math.max(0, y / b)) : Math.abs(x) < 250 && Math.abs(y) < 204 ? 0.058 : 0.04) + noise();
  }) }, q = Calc.gel(pic), part = (f) => Calc.frameSize(f).reduce((m, n) => m * n) / (4 * a * b);
  assert.ok(part(q) > 0.8 && part(q) < 1.2, `${q.map((p) => p.map(Math.round))}`); assert.equal(q.leans, true);
  assert.ok(part(Calc.gel(pic, 0, false, true)) > 2, 'with the usual weights it is the tray');
});
test('a light gel that fills the photo stays whole', () => {
  let seed = 7;
  const W = 500, H = 400, lanes = 10, p = W / (lanes + 1), next = () => (seed = seed * 16807 % 2147483647) / 2147483647, bands = Array.from({ length: lanes }, () => Array.from({ length: 7 }, () => [0.1 + 0.8 * next(), 0.3 * next()]));
  const q = Calc.gel({ w: W, h: H, ch: 1, data: Float32Array.from({ length: W * H }, (_, i) => {
    const x = i % W, y = Math.floor(i / W) / H, l = Math.min(lanes - 1, Math.max(0, Math.round(x / p) - 1)), light = 0.88 + 0.01 * next();
    return Math.abs(x - (l + 1) * p) / p < 0.38 ? bands[l].reduce((v, [at, deep]) => v - deep * Math.exp(-(((y - at) / 0.012) ** 2)), light) : light;
  }) }) ?? [[0, 0], [W, 0], [W, H], [0, H]];
  assert.ok(Calc.frameSize(q).reduce((a, b) => a * b) > 0.8 * W * H, `${q.map((c) => c.map(Math.round))}`);
});
test('a very narrow frame with dark bands going on beside it is no gel', () => {
  const W = 400, H = 300, photo = (lanes, dark) => ({ w: W, h: H, ch: 1, data: Float32Array.from({ length: W * H }, (_, i) => {
    const x = i % W, y = Math.floor(i / W), band = lanes.some((c) => Math.abs(x - c) < 12) && [90, 150, 210].some((c) => Math.abs(y - c) < 5);
    return dark ? (band ? 0.3 : 0.9) : band ? 0.7 : 0.1;
  }) }), all = [40, 80, 120, 160, 200, 240, 280, 320, 360], box = (x0, x1) => [[x0, 40], [x1, 40], [x1, 260], [x0, 260]];
  assert.equal(Calc.partly(photo(all, true), box(100, 180)), true);
  assert.equal(Calc.partly(photo([120, 160], true), box(100, 180)), false); // nothing beside it
  assert.equal(Calc.partly(photo(all, true), box(100, 300)), false); // wide enough to be a gel
  assert.equal(Calc.partly(photo(all, false), box(100, 180)), false); // light bands: could be a tray
});
test('a grey gel in a grainy white photo is still found', () => {
  let seed = 3;
  const W = 840, H = 640, grain = () => (seed = seed * 16807 % 2147483647) / 2147483647, box = [300, 130, 540, 500];
  const q = Calc.gel({ w: W, h: H, ch: 1, data: Float32Array.from({ length: W * H }, (_, i) => {
    const x = i % W, y = Math.floor(i / W), gel = x > box[0] && x < box[2] && y > box[1] && y < box[3];
    return Math.max(0, 0.98 - (gel ? 0.012 : 0) - 0.9 * Math.exp(-((x - 640) ** 2 + (y + 20) ** 2) / 90 ** 2) - 0.12 * grain() ** 4);
  }) });
  assert.ok(q);
  [[300, 130], [540, 130], [540, 500], [300, 500]].forEach(([x, y], k) => assert.ok(Math.hypot(q[k][0] - x, q[k][1] - y) < 20, `corner ${k}: ${q[k].map(Math.round)}`));
});
test('a faint gel in a grainy photo with a lamp in the corner is still found', () => {
  let seed = 3;
  const W = 840, H = 640, grain = () => (seed = seed * 16807 % 2147483647) / 2147483647, box = [300, 130, 540, 500];
  const q = Calc.gel({ w: W, h: H, ch: 1, data: Float32Array.from({ length: W * H }, (_, i) => {
    const x = i % W, y = Math.floor(i / W), gel = x > box[0] && x < box[2] && y > box[1] && y < box[3];
    return 0.02 + (gel ? 0.012 : 0) + 0.9 * Math.exp(-((x - 640) ** 2 + (y + 20) ** 2) / 90 ** 2) + 0.12 * grain() ** 4;
  }) });
  assert.ok(q);
  [[300, 130], [540, 130], [540, 500], [300, 500]].forEach(([x, y], k) => assert.ok(Math.hypot(q[k][0] - x, q[k][1] - y) < 20, `corner ${k}: ${q[k].map(Math.round)}`));
});

test('a small gel in a photo with a dark rim of its own and a lamp above it: the frame is the gel', () => {
  let seed = 1;
  const W = 600, H = 450, a = 4 * Math.PI / 180, c = Math.cos(a), z = Math.sin(a), noise = () => (seed = seed * 16807 % 2147483647) / 2147483647 / 50;
  const light = (x, y) => { const u = (x - 300) * c + (y - 250) * z, v = (y - 250) * c - (x - 300) * z; return x < 4 || y < 4 || x >= W - 4 || y >= H - 4 ? 0 : (Math.abs(u) < 90 && Math.abs(v) < 140 ? 0.18 : 0.03) + 0.8 * Math.exp(-((x - 470) ** 2 + y * y) / 8100); };
  const q = Calc.gel({ w: W, h: H, ch: 1, data: Float32Array.from({ length: W * H }, (_, i) => light(i % W, Math.floor(i / W)) + noise()) });
  [[-90, -140], [90, -140], [90, 140], [-90, 140]].forEach(([u, v], i) => assert.ok(Math.hypot(q[i][0] - 300 - u * c + v * z, q[i][1] - 250 - u * z - v * c) < 8, `corner ${i}: ${q[i]}`));
});

test('the clearest lane names the ladder; if all lanes together say another one, it is not certain', () => {
  const [mid, slope] = Calc.CURVE.protein, ladders = Object.fromEntries(Object.entries(Ladders).filter(([, l]) => l.kind === 'protein'));
  const clear = lane([250, 100, 50, 37, 25, 20, 10].map((s) => [0.08 + 0.85 / (1 + (s / mid) ** slope), 0.4])), messy = lane([0.13, 0.21, 0.29, 0.39, 0.42, 0.45, 0.6, 0.65].map((y) => [y, 0.2]));
  const r = Calc.which([clear, messy, lane([], 4)], ladders, Calc.CURVE.protein);
  assert.equal(r.key, 'pp'); assert.equal(r.sure, false); assert.deepEqual(r.others, ['pr']);
});

test('a printed ruler close to the last lane is not a lane, a full lane at the usual distance is', () => {
  const W = 600, H = 500, p = 60, lanes = (at, half) => {
    let seed = 9;
    const grey = new Float32Array(W * H).map(() => 0.12 + 0.01 * ((seed = seed * 48271 % 2147483647) / 2147483647 - 0.5));
    const band = (x0, y, r, a) => { for (let x = 0; x < W; x++) for (let j = -9; j <= 9; j++) if (y + j >= 0 && y + j < H) grey[(y + j) * W + x] += a * Math.exp(-(j * j) / 14) / (1 + Math.exp((Math.abs(x - x0) - r) / 1.2)); };
    for (let i = 0; i < 8; i++) for (const y of [150 + 15 * (i % 4), 320]) band((i + 0.7) * p, y, 0.35 * p, 0.4);
    for (let y = 15; y < H - 10; y += 25) band(at * p, y, half * p, 0.4);
    return Calc.lanes({ w: W, h: H, grey }, false).length;
  };
  assert.equal(lanes(8.5, 0.28), 8);
  assert.equal(lanes(8.7, 0.35), 9);
  for (const h of [123, 210, 487, 499]) { // a piece of band in the very first row that is looked at: that once stopped the program
    const grey = new Float32Array(W * h).map((_, i) => 0.12 + ((i % W) % p > 12 && (i % W) % p < 48 && (Math.floor(i / W) < 8 || Math.floor(i / W) % 40 < 8) ? 0.4 : 0));
    assert.ok(Calc.lanes({ w: W, h, grey }, false).length > 2);
  }
});

test('a protein gel with ten wells: double bands and specks do not give lanes closer together, and fifteen wells stay fifteen', () => {
  const W = 600, H = 500, lanes = (n, p, x0, double) => {
    let seed = 5;
    const chance = () => (seed = seed * 48271 % 2147483647) / 2147483647, light = new Float32Array(W * H).map(() => 0.12 + 0.01 * (chance() - 0.5));
    const band = (at, y, r, a) => { for (let x = 0; x < W; x++) for (let j = -9; j <= 9; j++) if (y + j >= 0 && y + j < H) light[(y + j) * W + x] += a * Math.exp(-(j * j) / 14) / (1 + Math.exp((Math.abs(x - at) - r) / 1.2)); };
    for (let i = 0; i < n; i++) for (let b = 0; b < 6; b++) {
      const y = Math.round(40 + 410 * chance()), x = x0 + i * p;
      if (double && i % 2) for (const s of [-0.2, 0.2]) band(x + s * p, y, 0.24 * p, 0.4); else band(x, y, 0.36 * p, 0.4);
    }
    if (double) for (let k = 0; k < 60; k++) band(20 + 560 * chance(), Math.round(30 + 440 * chance()), 5 + 6 * chance(), 0.25);
    return Calc.lanes({ w: W, h: H, grey: light.map((v) => 1 - v) }, true).map((x) => (x * W - x0) / p);
  };
  const ten = lanes(10, 57, 43, true);
  assert.equal(ten.length, 10); ten.forEach((x, i) => assert.ok(Math.abs(x - i) < 0.3, `lane ${i}: ${x}`));
  assert.equal(lanes(15, 39, 27, false).length, 15);
});

test('fifteen uneven lanes with double bands and specks do not become ten wells for a small lead', () => {
  const W = 600, H = 500, p = 39;
  let seed = 57121;
  const chance = () => (seed = seed * 48271 % 2147483647) / 2147483647, light = new Float32Array(W * H).map(() => 0.12 + 0.01 * (chance() - 0.5));
  const band = (at, y, r, a) => { for (let x = 0; x < W; x++) for (let j = -9; j <= 9; j++) if (y + j >= 0 && y + j < H) light[(y + j) * W + x] += a * Math.exp(-(j * j) / 14) / (1 + Math.exp((Math.abs(x - at) - r) / 1.2)); };
  for (let i = 0; i < 15; i++) for (let b = 0; b < 3; b++) {
    const y = Math.round(40 + 410 * chance()), x = 27 + i * p + (chance() - 0.5) * 0.4 * p, a = 0.05 + 0.2 * chance(), r = (0.2 + 0.25 * chance()) * p;
    if (chance() < 0.6) for (const s of [-0.24, 0.24]) band(x + s * p, y, 0.18 * p, a * (0.4 + 0.6 * chance())); else band(x, y, r, a);
  }
  for (let k = 0; k < 20; k++) band(20 + 560 * chance(), Math.round(30 + 440 * chance()), 3 + 9 * chance(), 0.2 * chance());
  assert.equal(Calc.lanes({ w: W, h: H, grey: light.map((v) => 1 - v) }, true).length, 15);
});

test('wells that are really seen give the spacing, also if narrow bands would fit half of it', () => {
  const W = 600, H = 500, n = 15, p = W / n;
  let seed = 5;
  const grey = new Float32Array(W * H).map(() => 0.3 + 0.01 * ((seed = seed * 48271 % 2147483647) / 2147483647 - 0.5));
  const box = (at, y, half, a) => { for (let x = 0; x < W; x++) for (let j = -9; j <= 9; j++) grey[(y + j) * W + x] += a * Math.exp(-(j * j) / 14) / (1 + Math.exp((Math.abs(x - at) - half) / 1.2)); };
  for (let i = 0; i < n; i++) box((i + 0.5) * p, 40, 0.36 * p, -0.12); // wells are darker than the gel
  for (const y of [150, 180, 215, 255, 300, 350]) for (const dx of [-0.23, 0.23]) box((2.5 + dx) * p, y, 0.16 * p, 0.4); // one lane, every band in two halves
  assert.equal(Calc.lanes({ w: W, h: H, grey }, false).length, n);
});

test('a protein gel with bands much narrower than an uncertain row: the row is wrong, and the lanes follow from the bands', () => {
  const W = 600, H = 500, p = 60, use = [3, 4, 6, 7, 8], wells = Calc.comb, data = new Float32Array(W * H).map((_, i) => 0.12 + 0.005 * Math.sin(i * 12.9898));
  let seed = 3;
  const chance = () => (seed = seed * 48271 % 2147483647) / 2147483647;
  const band = (at, y, half, a) => { for (let x = 0; x < W; x++) for (let j = -7; j <= 7; j++) data[(Math.round(y * H) + j) * W + x] += a * Math.exp(-(j * j) / 11) / (1 + Math.exp((Math.abs(x - at) - half) / 1.5)); };
  use.forEach((k, i) => { for (const y of i ? [0.2, 0.3 + 0.05 * (i % 5), 0.6] : [0.1, 0.17, 0.25, 0.34, 0.43, 0.53, 0.64, 0.76]) band((k + 0.5) * p, y, (i ? 0.35 : 0.52) * p, 0.4); });
  for (let i = 0; i < 30; i++) band(20 + 560 * chance(), 0.06 + 0.88 * chance(), 5 + 6 * chance(), 0.25); // specks
  try {
    Calc.comb = () => ({ pitch: p * 1.6, sure: 0.58, votes: 1, row: H * 0.1 });
    const xs = Calc.lanes({ w: W, h: H, grey: data.map((v) => 1 - v) }, true).map((x) => x * W / p - 0.5);
    for (const k of use) assert.ok(xs.some((x) => Math.abs(x - k) < 0.2), `lane ${k} not in ${xs}`);
    assert.ok(xs.every((x) => Math.abs(x - Math.round(x)) < 0.2), `every lane at a well: ${xs}`);
  } finally { Calc.comb = wells; }
});

test('the lowest four bands of a 1 kb ladder ask when they also fit 2000 to 500', () => {
  const { sizes } = Ladders.neb1k, at = (s, { top = 0.1, k = 0.9, c = 900 } = {}) => top + k / (1 + (s / c) ** 0.8), lane = (list, how) => list.map((s) => ({ y: at(s, how), rise: s === 3000 ? 1 : 0.5 })), off = (list, how) => list.map((s) => ({ y: at(s, how), size: sizes[sizes.indexOf(s) - 3] })), right = (list, how) => list.map((size) => ({ y: at(size, how), size })), low = [2000, 1500, 1000, 500], got = (...a) => Calc.four(...a)?.map((m) => m.size) ?? null;
  for (const how of [{}, { k: 0.6 }, { k: 1.2, top: 0.05, c: 600 }, { c: 2500 }]) {
    assert.deepEqual(got(lane(sizes, how), sizes, off(low, how)), low, 'three bands off: it asks'); assert.equal(got(lane(sizes, how), sizes, right(sizes, how)), null, 'the right sizes: no question'); assert.equal(got(lane(sizes, how), sizes, []), null, 'no sizes, no question');
    assert.deepEqual(got(lane(low, how), sizes, off(low, how)), low, 'the top is one smear'); assert.equal(got(lane(sizes.slice(0, -1), how), sizes, off([2000, 1500, 1000], how)), null, 'without the 500 the steps do not fit');
    assert.equal(got([...lane(sizes, how), { y: (at(1000, how) + at(500, how)) / 2, rise: 0.5 }], sizes, off(low, how)), null, 'a band too many'); assert.deepEqual(got([...lane(sizes, how), { y: at(500, how) + 0.05, rise: 0.1 }], sizes, off(low, how)), low, 'dust low in the gel');
  }
  const long = { k: 1.5, c: 300 }; assert.deepEqual(got(lane(sizes.slice(0, 7), long), sizes, right(sizes.slice(0, 7), long)), low, 'a gel that ran long looks the same: the reason why it only asks');
  const marks = off(low), was = JSON.stringify(marks); Calc.four(lane(sizes), sizes, marks); assert.equal(JSON.stringify(marks), was, 'the marks stay as they are');
});

test('the order of the question: an invented 100 bp lane and an invented 1 kb lane each get their own ladder first', () => {
  const lane = (key, { top = 0.15, k = 0.9, width = 0.004, cut = 1, n = 1300 } = {}) => { const { sizes, bright } = Ladders[key]; return Float64Array.from({ length: n }, (_, i) => Math.min(cut, sizes.reduce((t, s) => t + (bright.includes(s) ? 1 : 0.4) * Math.exp(-0.5 * (((i + 0.5) / n - top - k / (1 + (s / 850) ** 0.8)) / width) ** 2), 0))); };
  assert.equal(atob(Order.weights).length, 22635);
  for (const key of Order.keys) for (const how of [{}, { k: 0.6 }, { k: 1.2, top: 0.05 }, { width: 0.007 }, { cut: 0.5 }, { n: 700 }]) assert.equal(Order.first([lane(key, how)]), key, `${key} ${JSON.stringify(how)}`);
  const sum = Order.like(lane('neb100')).reduce((a, b) => a + b, 0); close(sum, 1, 1e-9);
  assert.equal(Order.first([new Float64Array(1300), lane('neb1k')]), 'neb1k', 'the clearest lane decides'); assert.ok(Order.like(new Float64Array(1300)).every(Number.isFinite), 'an empty lane gives no error');
});
test('no ladder found: only a lane that looks like 100 bp or 1 kb very much is offered, and never an empty one or a sample', () => {
  const n = 1300, draw = (list) => Float64Array.from({ length: n }, (_, i) => list.reduce((t, [y, h]) => t + h * Math.exp(-0.5 * (((i + 0.5) / n - y) / 0.004) ** 2), 0)), at = (s) => 0.15 + 0.9 / (1 + (s / 850) ** 0.8), { neb100 } = Ladders;
  const ladder = draw(neb100.sizes.map((s) => [at(s), neb100.bright.includes(s) ? 1 : 0.4])), sample = draw([[0.5, 1]]), empty = new Float64Array(n);
  assert.deepEqual(Order.lane([sample, empty, ladder, sample]), { i: 2, key: 'neb100', next: 'neb1k' });
  assert.equal(Order.lane([sample, empty]), null); assert.equal(Order.lane([]), null);
});
test('two rows of wells: found where the wells come back halfway, and not from bands in the same lanes', () => {
  const W = 700, H = 900;
  const draw = (rows, dark = false) => {
    let seed = 7;
    const grey = new Float32Array(W * H).map(() => 0.4 + 0.02 * ((seed = seed * 48271 % 2147483647) / 2147483647 - 0.5));
    const box = (x, y, high, a) => { for (let j = -20; j <= 20; j++) for (let i = -30; i <= 30; i++) grey[(y + j) * W + x + i] += a / (1 + Math.exp((Math.abs(j) - high) / 1.5)) / (1 + Math.exp((Math.abs(i) - 27) / 1.5)); };
    for (const at of rows) for (let k = 0; k < 8; k++) box(50 + 85 * k, at, 7, -0.2);
    for (const k of [0, 2, 3, 6]) for (const y of [160, 250, 470, 640, 760]) box(50 + 85 * k, y, 4, 0.3);
    return { w: W, h: H, grey: dark ? grey.map((v) => 1 - v) : grey };
  };
  for (const dark of [false, true]) {
    const at = Calc.wellRows(draw([80, 540], dark), dark) * H;
    assert.ok(at > 480 && at < 530, `just above the second row, not ${at}`);
    assert.equal(Calc.wellRows(draw([80], dark), dark), 0);
  }
  assert.equal(Calc.wellRows({ w: 40, h: 30, grey: new Float32Array(1200) }, false), 0);
});
test('two rows of wells: the ladder lanes of both rows', () => {
  const dna = Object.fromEntries(Object.entries(Ladders).filter(([, l]) => l.kind === 'dna')), [mid, slope] = Calc.CURVE.dna;
  const row = (from, high) => Ladders.neb100.sizes.map((s) => [from + high * (0.05 + 0.8 / (1 + (s / mid) ** slope)), Ladders.neb100.bright.includes(s) ? 0.5 : 0.3]);
  assert.deepEqual(Calc.twoRows([lane([...row(0.02, 0.5), ...row(0.54, 0.45)]), lane([[0.3, 0.4], [0.8, 0.4]], 4), lane(row(0.54, 0.45))], dna, Calc.CURVE.dna, 0.53), [true, false, true]);
});
test('a remembered ladder does not turn a sample into a ladder lane', () => {
  const [mid, slope] = Calc.CURVE.protein, protein = Object.fromEntries(Object.entries(Ladders).filter(([, l]) => l.kind === 'protein').map(([k, l]) => [k, { ...l, own: k === 'pp' }]));
  const weak = lane(Ladders.pp.sizes.filter((s) => s !== 250 && s !== 10).map((s) => [0.02 + 0.9 / (1 + (s / mid) ** slope), Ladders.pp.bright.includes(s) ? 0.5 : 0.3]));
  for (const bands of [[0.14, 0.19, 0.28, 0.4, 0.47, 0.7, 0.86], [0.09, 0.11, 0.13, 0.21, 0.28, 0.28, 0.34, 0.38]]) {
    const r = Calc.which([weak, lane(bands.map((y) => [y, 0.3]), 2)], protein, Calc.CURVE.protein);
    assert.equal(r.key, 'pp'); assert.deepEqual(r.keys, ['pp', null]);
  }
});
test('a gel on its side: a quarter turn only if that alone gives a row of wells at the top', () => {
  const top = { sure: true, top: 0.1 }, low = { sure: true, top: 0.86 }, none = { sure: false, top: 0.1 };
  assert.equal(Wells.aside(1.4, low, (n) => (n > 0 ? top : low)), 1, 'upright only the ruler along the bottom looks like a row');
  assert.equal(Wells.aside(1.4, none, (n) => (n > 0 ? low : top)), -1);
  assert.equal(Wells.aside(1.4, top, (n) => (n > 0 ? top : low)), 0, 'the wells already lie at the top');
  assert.equal(Wells.aside(1.4, low, (n) => (n > 0 ? top : top)), 0, 'both ways fit: the user decides');
  assert.equal(Wells.aside(1.4, low, (n) => (n > 0 ? none : low)), 0, 'no way fits');
  assert.equal(Wells.aside(0.7, low, (n) => (n > 0 ? top : low)), 0, 'a gel that is higher than wide lies right');
});
test('the row of wells: every well of an invented gel is found, also the empty ones, and noise is not a row', () => {
  const w = 900, h = 640, wells = Array.from({ length: 8 }, (_, i) => 180 + i * 70), draw = (row, again) => {
    let r = 7; const noise = () => (r = (r * 16807) % 2147483647) / 2147483647 - 0.5, data = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const gel = x > 120 && x < 730 && y > 60 && y < 600, well = row && (y > 118 && y < 132 || again && y > 358 && y < 372) && wells.slice(0, y > 300 ? again : 8).some((c) => Math.abs(x - c) < 24), band = row && x > 226 && x < 274 && y > 200 && y < 208;
      data[y * w + x] = (gel ? well ? 60 : band ? 220 : 90 : 10) + 4 * noise();
    }
    return { w, h, ch: 1, data };
  };
  const quad = [[120, 60], [730, 60], [730, 600], [120, 600]], found = Wells.find(draw(true), quad, false);
  assert.ok(found.sure); assert.equal(found.length, 8); assert.equal(found.two, 0);
  const { two } = Wells.find(draw(true, 8), quad, false); assert.ok(two > 0.45 && two < 0.555, `the second row starts just above its wells: ${two}`);
  const half = Wells.find(draw(true, 8), [[120, 60], [730, 60], [730, 355], [120, 355]], false); assert.ok(half.sure); assert.equal(half.two, 0, 'a row outside the frame does not count, so a half stays a half'); close(half.top, 65 / 295, 0.1);
  assert.ok(Wells.find(draw(true, 8), [[120, 160], [730, 160], [730, 600], [120, 600]], false).two > 0.35, 'a frame that cuts off the first row still shows two rows');
  const faint = Wells.find(draw(true, 4), quad, false); assert.ok(faint.sure); assert.equal(faint.two, 0); // only four wells to be seen: too weak on its own
  assert.equal(Wells.second(faint, () => 0.52), 0.52, 'a few wells count when the bands also start again there'); assert.equal(Wells.second(faint, () => 0.75), 0, 'but not when they start again elsewhere'); assert.equal(Wells.second(faint, () => 0), 0);
  found.forEach((x, i) => close(x, (wells[i] - 120) / 610, 0.02));
  assert.ok(!Wells.find(draw(false), quad, false).sure);
  const plain = Wells.find(draw(true), quad, false, Wells.plain); assert.ok(plain.sure, 'the second network sees the row too'); assert.equal(plain.length, 8); plain.forEach((x, i) => close(x, (wells[i] - 120) / 610, 0.02)); assert.ok(!Wells.find(draw(false), quad, false, Wells.plain).sure);
  const raw = Example.agarose(), pic = Calc.picture(raw), frame = Calc.gel(pic) ?? [[0, 0], [pic.w, 0], [pic.w, pic.h], [0, pic.h]];
  for (const size of [0.96, 0.98, 1, 1.02, 1.04]) { const g = Wells.find(pic, Calc.grow(frame, size), false); assert.ok(g.sure); assert.equal(g.two, 0, `bands at the same height in many lanes are not a second row (${size})`); }
});
test('the lanes from their bands: every lane of an invented gel is found, also without wells, and noise gives none', () => {
  const w = 900, h = 640, lanes = Array.from({ length: 9 }, (_, i) => 170 + i * 64), draw = (bands) => {
    let r = 11; const noise = () => (r = (r * 16807) % 2147483647) / 2147483647 - 0.5, data = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const gel = x > 120 && x < 730 && y > 60 && y < 600, i = lanes.findIndex((c) => Math.abs(x - c) < 22), band = bands && i >= 0 && [130, 170, 230, 300, 380, 470].some((at, k) => (i + k) % 3 && Math.abs(y - at - i * 3) < 5);
      data[y * w + x] = (gel ? band ? 90 : 190 : 240) + 6 * noise();
    }
    return { w, h, ch: 1, data };
  };
  const quad = [[120, 60], [730, 60], [730, 600], [120, 600]], found = Wells.tracks.find(draw(true), quad, true);
  assert.ok(found.sure); assert.equal(found.length, 9); close(found.pitch, 64 / 610, 0.005); found.forEach((x, i) => close(x, (lanes[i] - 120) / 610, 0.025));
  assert.ok(!Wells.tracks.find(draw(false), quad, true).sure);
});
test('the picture for the networks has only real numbers, also where a photo fades into an empty background', () => {
  const w = 600, h = 400; let r = 7;
  const light = Float32Array.from({ length: w * h }, (_, i) => ((r = (r * 16807) % 2147483647), (r % 251) * Math.exp(-Math.max(0, i % w - 150) / 8)));
  for (const dark of [true, false]) assert.ok(Wells.look({ w, h, ch: 1, data: dark ? light.map((x) => 255 - x) : light }, [[80, 60], [520, 60], [520, 340], [80, 340]], dark).every(Number.isFinite), dark ? 'dark' : 'light');
});
test('with a given number the row of wells has exactly that many, inside the frame', () => {
  const { W, H, M } = Wells, score = new Float32Array(W * H).fill(-4), at = (x) => (x + M) / (1 + 2 * M) * W, wells = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8];
  for (const x of wells) for (let y = 40; y < 44; y++) for (let i = Math.round(at(x) - 7); i < at(x) + 7; i++) score[y * W + i] = x === 0.4 ? -1 : 3; // one well can hardly be seen
  const row = Wells.comb(score, 8); assert.equal(row.length, 8); row.forEach((x, i) => close(x, wells[i], 0.015)); close(row.pitch, 0.1, 0.005);
  const six = Wells.comb(score, 6); assert.equal(six.length, 6); assert.ok(six.every((x) => x > 0 && x < 1)); assert.equal(Wells.comb(score, 60).length, 0, 'more than fit: no row');
});
test('a band stands out from its own lane: no specks, no bump between two strong bands', () => {
  const w = 300, h = 1000, grey = new Float32Array(w * h).fill(0.2), x = 0.5, gap = 0.2, put = (y, half, high, from = 120, to = 180) => { for (let j = y - half; j <= y + half; j++) for (let i = from; i < to; i++) grey[j * w + i] = Math.min(1, grey[j * w + i] + high); };
  put(300, 8, 0.6); put(420, 8, 0.6); put(700, 40, 0.8); put(850, 4, 0.03); put(550, 4, 0.6, 148, 154);
  const base = { w, h, grey }, on = (y, rise) => Calc.stands(base, false, x, gap, { y, rise });
  assert.ok(on(0.3, 0.5)); assert.ok(on(0.7, 0.5), 'an overloaded band with a flat top'); assert.ok(on(0.662, 0.3), 'and the edge of that top'); assert.ok(on(0.85, 0.03), 'a weak band');
  assert.ok(!on(0.85, 0.2), 'much lower than it looked');
  assert.ok(!on(0.36, 0.08), 'flat gel between two strong bands'); assert.ok(!on(0.55, 0.06), 'a speck of dust in one of the three strips');
  put(620, 4, 0.05, 142, 180); assert.ok(on(0.62, 0.05), 'most of the lane'); assert.ok(!Calc.stands(base, false, x, gap, { y: 0.62, rise: 0.05 }, true), 'a weak band has to run across the whole lane'); assert.ok(Calc.stands(base, false, x, gap, { y: 0.85, rise: 0.03 }, true));
  const dark = { w, h, grey: grey.map((v) => 1 - v) }; assert.ok(Calc.stands(dark, true, x, gap, { y: 0.3, rise: 0.5 }) && !Calc.stands(dark, true, x, gap, { y: 0.36, rise: 0.08 }), 'the same for dark bands');
});
test('lanes much further apart than the wells of a comb are reported, a usual comb is not', () => {
  const row = (n, from = 0.067, to = 0.933) => Array.from({ length: n }, (_, i) => from + i * (to - from) / (n - 1));
  assert.ok(Calc.sparse(row(5)) && Calc.sparse([0.9, 0.3, 0.6]), 'also if the lanes are not in order'); // too few lanes for a whole gel
  for (const n of [8, 10, 15]) assert.ok(!Calc.sparse(row(n)), `${n} wells`);
  assert.ok(!Calc.sparse([0.1, 0.2, 0.3, 0.9]), 'one gap in the row says nothing'); assert.ok(!Calc.sparse([0.5]) && !Calc.sparse([]));
});
test('how weak a band may be: in a protein gel weaker than in DNA when the lanes are full of strong bands', () => {
  close(Calc.weakest(1, 0.01, false), 0.04, 1e-9); close(Calc.weakest(1, 0.01, true), 0.04, 1e-9); // a quiet gel: 4% of the strongest band
  close(Calc.weakest(1, 0.05, false), 0.1, 1e-9); // DNA: clearly above the usual peak
  close(Calc.weakest(1, 0.05, true), 0.05, 1e-9); // protein: the usual peak is a band itself
});
test('a weak band in a gel with few bands counts if it stands by itself, a line over the gel and a ripple do not', () => {
  const w = 500, h = 1000, xs = [0.1, 0.3, 0.5, 0.7, 0.9], grey = Float32Array.from({ length: w * h }, (_, i) => 0.2 + (Math.floor(i / w) * 7919 % 13) * 0.00003), put = (y, x0, x1, high) => { for (let j = y - 25; j <= y + 25; j++) for (let i = Math.round(x0 * w); i < x1 * w; i++) grey[j * w + i] += high * Math.exp(-(((j - y) / 6) ** 2)); };
  for (const x of xs) put(300, x - 0.07, x + 0.07, 0.5); put(600, 0.43, 0.57, 0.035); put(800, 0, 1, 0.035); put(318, 0.43, 0.57, 0.035);
  const base = { w, h, grey }, list = Calc.fine(Calc.profile(base, false, [0.4, 0.6])), strong = Math.max(...list.map((p) => p.rise)), near = (l, y) => l.some((p) => Math.abs(p.y - y) < 0.006), have = list.filter((p) => p.rise > Math.min(strong * 0.12, Calc.weakest(strong, strong, false)));
  assert.ok(near(have, 0.3) && near(list, 0.6) && near(list, 0.8) && !near(have, 0.6) && !near(have, 0.8), 'the usual peak is a band here, and the weak ones fall under twice that');
  const more = Calc.lone(base, false, xs, 0.5, 0.2, strong, list, have); assert.ok(near(more, 0.6)); assert.ok(!near(more, 0.8), 'goes on between the lanes'); assert.ok(!near(more, 0.3) && !near(more, 0.318), 'not one it already had, and no shoulder of it');
  assert.equal(Calc.lone(base, false, xs, 0.5, 0.2, strong, list.map((p) => ({ ...p, clear: 5 })), have).length, 0, 'not far enough above the noise');
});
test('the scan lines of a noisy DNA photo are no bands', () => {
  const w = 300, h = 1000, lane = (band) => Float32Array.from({ length: w * h }, (_, i) => { const y = Math.floor(i / w); return 0.2 + 0.02 * Math.sin(y / 10 * 2 * Math.PI) + (band ? 0.2 * Math.exp(-(((y - 600) / 6) ** 2)) : 0); }), peaks = (band) => Calc.fine(Calc.profile({ w, h, grey: lane(band) }, false, [0.3, 0.7]), 0);
  assert.ok(peaks(false).length > 50); assert.ok(peaks(false).every((p) => Calc.grainy(p, false)), 'every line is as strong as the noise');
  const left = peaks(true).filter((p) => !Calc.grainy(p, false)); assert.equal(left.length, 1); close(left[0].y, 0.6, 0.005);
  assert.ok(peaks(false).every((p) => !Calc.grainy(p, true)), 'a protein lane can be full of bands');
});
test('a very thick band is seen as well, a smear and a broad front are not', () => {
  const w = 500, h = 1000, xs = [0.1, 0.3, 0.5, 0.7, 0.9], grey = new Float32Array(w * h).fill(0.2), put = (y, r, x0, x1, high) => { for (let j = 0; j < h; j++) for (let i = Math.round(x0 * w); i < x1 * w; i++) grey[j * w + i] += high * Math.exp(-(((j - y) / r) ** 2)); };
  for (const x of xs) put(250, 6, x - 0.07, x + 0.07, 0.4); put(450, 35, 0.43, 0.57, 0.2); put(880, 30, 0, 1, 0.2); put(620, 110, 0.63, 0.77, 0.2);
  const base = { w, h, grey }, look = (x) => { const p = Calc.profile(base, false, [x - 0.1, x + 0.1]); return Calc.broad(base, false, xs, x, 0.2, p, 0.3, [{ y: 0.25 }]); };
  assert.equal(look(0.5).length, 1); close(look(0.5)[0].y, 0.45, 0.01); assert.equal(look(0.1).length, 0, 'the front goes on between the lanes'); assert.equal(look(0.7).length, 0, 'a smear is longer');
  const p = Calc.profile(base, false, [0.4, 0.6]); assert.equal(Calc.broad(base, false, xs, 0.5, 0.2, p, 0.3, [{ y: 0.25 }, { y: 0.44 }]).length, 0, 'there is a mark on it already');
});
test('a line or frame over the photo is no band, bands of lanes that touch are', () => {
  const w = 600, h = 1000, xs = [0.1, 0.3, 0.5, 0.7, 0.9], grey = new Float32Array(w * h).fill(0.8);
  for (let i = 0; i < w; i++) { const off = Math.min(...xs.map((x) => Math.abs((i + 0.5) / w - x))); for (let y = 0; y < h; y++) grey[y * w + i] -= 0.4 * Math.exp(-(((y - 400) / 7) ** 2)) * (1 - 0.22 * (off / 0.1) ** 4) + 0.4 * Math.exp(-(((y - 600) / 7) ** 2)) * (off < 0.07 ? 1 : 0) + (Math.abs(y - 800) < 3 ? 0.5 : 0); }
  const base = { w, h, grey }, line = (y, x = 0.5) => Calc.drawn(base, true, xs, x, y);
  assert.ok(Calc.across(base, true, xs, 0.5, 0.4) > 0.7, 'the lanes touch'); assert.ok(!line(0.4)); assert.ok(!line(0.6)); for (const x of xs) assert.ok(line(0.8, x), `lane ${x}`);
  const virtual = Float32Array.from({ length: w * h }, (_, i) => { const lane = Math.min(4, Math.floor(i % w / w * 5)), y = Math.floor(i / w); return 0.9 - (Math.abs(y - 300) < 4 ? [0.5, 0.3, 0.1, 0.1, 0.1][lane] : 0) - (Math.abs(y - 500) < 4 ? 0.5 : 0); }), on = (y, x) => Calc.drawn({ w, h, grey: virtual }, true, xs, x, y);
  assert.ok(!on(0.3, 0.9) && !on(0.3, 0.7), 'lanes without a gap: the same band is stronger in other lanes'); assert.ok(on(0.5, 0.7), 'as strong in all lanes');
});
test('an overexposed band gets one mark, in a DNA gel as well', () => {
  const body = read('app.js').match(/^function bandsIn[\s\S]*?^}/m)[0], w = 500, h = 600, xs = [0.1, 0.3, 0.5, 0.7, 0.9];
  const grey = Float32Array.from({ length: w * h }, (_, i) => { const x = (i % w + 0.5) / w, y = Math.floor(i / w), off = Math.min(...xs.map((v) => Math.abs(x - v))); return 0.1 + (off < 0.07 ? 0.85 / (1 + Math.exp((Math.abs(y - 270) - 16) / 1.5)) + 0.3 * Math.exp(-(((y - 420) / 6) ** 2)) : 0); });
  const base = { w, h, grey }, g = { kind: 'dna', tone: { dark: false }, lanes: xs.map((x) => ({ x, ladder: false })) }, line = (_, l) => Calc.profile(base, false, Calc.borders(xs, l.x)), all = new Map(xs.map((x) => [x, Calc.fine(line(g, { x }), 0).filter((p) => p.y > 0.06 && p.y < 0.96)]));
  for (const list of all.values()) { const [a, b] = list; list.splice(0, 2, a, ...[1, 2, 3].map((k) => ({ ...a, y: a.y + (b.y - a.y) * k / 4, rise: 0.02, clear: 1 })), b); } // ripples between the two edges
  const bandsIn = new Function('peaksOf', 'natural', 'baseOf', 'lineOf', 'wellsOf', 'sizeAtOf', 'alongEdge', 'Calc', 'Wells', `${body}; return bandsIn`)(() => Object.assign(all, { low: 0 }), (k) => k.lanes, () => base, line, () => ({}), () => 0, () => false, Calc, Wells);
  for (const l of g.lanes) { const y = bandsIn(g, l, true).map((b) => b.y); assert.equal(y.length, 2, y.join()); close(y[0], 0.451, 0.003); close(y[1], 0.701, 0.003); }
});
test('two protein bands that touch: the weaker one is a shoulder of the stronger one', () => {
  const w = 300, h = 1000, grey = new Float32Array(w * h).fill(0.8), x = 0.5, gap = 0.2, put = (y, high, from = 120, to = 180) => { for (let j = y - 40; j <= y + 40; j++) for (let i = from; i < to; i++) grey[j * w + i] -= high * Math.exp(-(((j - y) / 7) ** 2)); };
  put(300, 0.4); put(314, 0.15); put(600, 0.4); put(614, 0.15, 120, 140); // the second one only at the left: a stain
  const base = { w, h, grey }, near = (list, y) => list.some((p) => Math.abs(p.y - y) < 0.006), found = Calc.twins(base, true, x, gap, [0.4, 0.6], [{ y: 0.3 }, { y: 0.6 }]);
  assert.ok(near(found, 0.314)); assert.ok(!near(found, 0.614), 'not in the whole lane'); assert.ok(!near(found, 0.3) && !near(found, 0.6), 'only the new ones');
});
test('a ladder whose lowest band is only a speck is reported, because then all sizes can be one band off', () => {
  const sizes = Ladders.neb100.sizes, h = 1000, lane = (last) => { const p = new Float64Array(h); sizes.forEach((s, i) => { const y = 1000 * (0.1 + 0.65 / (1 + (s / 850) ** 0.8)), r = i === sizes.length - 1 ? last : 1; for (let k = 0; k < h; k++) p[k] += r * Math.exp(-(((k - y) / 3) ** 2)); }); return p; }, seen = (last) => Calc.which([lane(last)], { neb100: Ladders.neb100 }, Calc.CURVE.dna);
  assert.equal(seen(1).key, 'neb100'); assert.equal(seen(1).speck, false); assert.equal(seen(0.1).speck, true);
});
test('the brightest band of a ladder gets its size, also when a weak band beside it cannot be seen', () => {
  const { sizes, bright } = Ladders.neb100, at = (v) => 0.1 + 0.8 / (1 + (v / 700) ** 0.9), peaks = sizes.filter((v) => v !== 900).map((v) => ({ y: at(v) + (v === 1000 ? 0.012 : 0), rise: v === 1000 || v === 500 ? 0.6 : 0.15 }));
  const best = { c: 700, k: 0.8, top: 0.1, slope: 0.9, far: 0.4, hits: sizes.filter((v) => v !== 900 && v !== 1000).map((v) => ({ y: at(v), size: v })) }, top = peaks.find((p) => p.rise === 0.6).y;
  assert.equal(Calc.finish(best, sizes, peaks, bright).find((m) => m.size === 1000)?.y, top, 'the strong band between 1200 and 800 is 1000');
  const wrong = { ...best, hits: [...best.hits.slice(0, 2), { y: top, size: 900 }, ...best.hits.slice(2)] }, sorted = Calc.finish(wrong, sizes, peaks, bright);
  assert.equal(sorted.find((m) => m.size === 1000)?.y, top, 'and not 900'); assert.ok(!sorted.some((m) => m.size === 900)); assert.ok(sorted.length > 9);
  const dull = peaks.map((p) => ({ ...p, rise: 0.15 })); assert.equal(Calc.finish(best, sizes, dull, bright).find((m) => m.size === 1000)?.y, Calc.finish(best, sizes, dull).find((m) => m.size === 1000)?.y, 'a band that is not bright is left alone');
});
test('the lanes in the whole photo: uneven distances and empty lanes in between, and what other lanes are worth beside them', () => {
  const at = [30, 51, 70, 92, 134, 155], W = 200, means = Array.from({ length: W }, (_, i) => (at.some((x) => Math.abs(x - i - 0.5) < 7) ? 2 : -2)), r = Wells.lanes(means); // one empty lane between 92 and 134
  assert.equal(r.xs.length, at.length); r.xs.forEach((x, i) => assert.ok(Math.abs(x - at[i]) <= 2, `${r.xs}`)); assert.ok(r.clear > 1);
  const worth = (xs) => Wells.worth(means, xs), full = worth(at);
  assert.ok(full > worth(at.slice(1)) && full > worth([...at, 176]) && full > worth(at.map((x) => x + 10)), 'a lane too few, one too many, all of them beside their place'); assert.equal(worth([30]), -Infinity);
  assert.equal(Wells.lanes(Array(W).fill(-1)).xs.length, 0, 'nothing that looks like a lane');
});
test('beyond the edge of the photo the picture goes on as it was at the edge', () => {
  const { W, H } = Wells, v = new Float32Array(W * H).fill(NaN); for (let y = 5; y < H - 5; y++) for (let x = 10; x < W - 10; x++) v[y * W + x] = x + y;
  Wells.extend(v); assert.equal(v[20 * W], 30); assert.equal(v[20 * W + W - 1], W - 11 + 20); assert.equal(v[W - 1], W - 11 + 5); assert.ok(!v.some(Number.isNaN));
});
test('which lanes look like a ladder: both ladder lanes of a protein gel, not the samples, and none if there are only samples', () => {
  const h = 800, bands = (list) => { const p = new Float64Array(h); let r = 7; for (let y = 0; y < h; y++) { r = (r * 16807) % 2147483647; p[y] = 0.004 * (r / 2147483647); for (const [at, v, wide = 4] of list) p[y] += v * Math.exp(-(((y - at * h) / wide) ** 2)); } return p; };
  const M = [250, 150, 100, 75, 50, 37, 25, 20, 15, 10].map((s) => [0.06 + 0.85 / (1 + (s / 45) ** 0.8), 0.35]), samples = [[0.3, 0.15], [0.44, 0.5], [0.47, 0.22], [0.62, 0.1]], of = Object.fromEntries(Object.entries(Ladders).filter(([, l]) => l.kind === 'protein'));
  const gel = [M, samples, samples, samples.slice(1), samples, samples, M].map(bands);
  assert.deepEqual(Calc.ladderLanes(gel, of, Calc.CURVE.protein), [true, false, false, false, false, false, true]);
  assert.equal(Calc.ladderLanes(gel.slice(1, 6), of, Calc.CURVE.protein), null); assert.equal(Calc.ladderLanes(gel.slice(0, 2), of, Calc.CURVE.protein), null, 'too few lanes to compare');
});
test('cropping to the lanes and bands: nothing with a band goes, empty gel does', () => {
  const w = 600, h = 800, xs = [0.3, 0.42, 0.54, 0.66], draw = (low, ...edges) => { const grey = new Float32Array(w * h).fill(0.2); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const lane = xs.findIndex((c) => Math.abs(x / w - c) < 0.045); if (lane >= 0 && Math.abs(y - 160 - lane * 40) < 3) grey[y * w + x] = 0.8; if (lane === 2 && Math.abs(y - low) < 3) grey[y * w + x] = 0.3; if (edges.some((e) => Math.abs(y - e) < 3)) grey[y * w + x] = Math.max(0.33, grey[y * w + x]); } return { w, h, grey }; };
  const [l, t, r, b] = Calc.tight(draw(440), false, xs, 0.12);
  assert.ok(l < 0.255 && l > 0.2 && r > 0.705 && r < 0.76, 'half a lane beside the outer lanes'); assert.ok(t < 0.1 && t >= 0, 'above the wells');
  assert.ok(b > 443 / h && b < 0.68, `below the faint band: ${b}`);
  assert.equal(Calc.tight({ w, h, grey: new Float32Array(w * h).fill(0.2) }, false, xs, 0.12)[3], 1, 'no band at all: the bottom stays');
  assert.ok(Calc.tight(draw(440), false, xs.slice(0, 3), 0.12)[2] > 0.705, 'a lane with a band that was not found stays in too');
  assert.ok(Calc.tight(draw(440), false, xs.slice(1), 0.12)[0] < 0.255, 'also on the left');
  assert.ok(Calc.tight(draw(440), false, xs, 0.9)[1] < 0.2, 'wells that were found too low cost no band');
  const cut = Calc.tight(draw(440, 40, 740), false, xs, 0.12); assert.ok(cut[1] > 0.045, 'the upper edge of the gel is not a band'); assert.ok(cut[3] < 0.68, 'nor is the lower edge: it goes on between the lanes');
  const ruled = draw(440); for (let y = 10; y < h; y++) for (let x = 153; x < 176; x++) if (y % 20 < 4) ruled.grey[y * w + x] = 0.95;
  assert.ok(Calc.tight(ruled, false, xs, 0.12)[3] < 0.68, 'a ruler in the outer lane is not a lane full of bands');
  const smudged = draw(440); for (let y = 0; y < h; y++) for (let x = 153; x < 207; x++) smudged.grey[y * w + x] += 0.08 * ((y * 37 % 101) / 101 - 0.5) + ([220, 280, 340, 400, 460].some((v) => Math.abs(y - v) < 4) ? 0.4 : 0) + 0.04 * Math.exp(-(((y - 700) / 6) ** 2));
  assert.ok(Calc.tight(smudged, false, xs, 0.12)[3] < 0.8, 'too faint to count in a sample'); assert.ok(Calc.tight(smudged, false, xs, 0.12, [xs[0]])[3] > 0.9, 'the lowest band of a ladder stays, also when it is faint and smudged');
  const touching = draw(440); for (let y = 650; y < 670; y++) for (let x = 100; x < 480; x++) touching.grey[y * w + x] = 0.9;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (y < 600) touching.grey[y * w + x] = 0.2 + (touching.grey[y * w + x] - 0.2) * 0.05;
  assert.ok(Calc.tight(touching, false, xs, 0.12)[3] > 670 / h, 'strong bands that touch each other are no edge of the gel');
  const long = draw(440); for (let y = 10; y < h; y++) for (let x = 153; x < (y % 80 < 40 ? 200 : 180); x++) if (y % 40 < 4) long.grey[y * w + x] = 0.95;
  assert.ok(Calc.tight(long, false, xs, 0.12)[3] < 0.68, 'nor is a ruler with marks across the lane');
  for (let y = 660; y < 668; y++) for (let x = 153; x < 207; x++) long.grey[y * w + x] = 0.95;
  assert.ok(Calc.tight(long, false, xs, 0.12)[3] > 0.83, 'but a band between the marks counts');
  const digit = draw(440); for (let y = 700; y < 708; y++) for (let x = 140; x < 184; x++) digit.grey[y * w + x] = 0.95;
  assert.ok(Calc.tight(digit, false, xs, 0.12)[3] < 0.68, 'nor is a digit of a ruler, at the outer side of an outer lane'); assert.ok(Calc.tight(digit, false, xs, 0.12, [], [704 / h])[3] > 0.88, 'but a band that the lane shows stays in');
  { const only = draw(440); only.grey.fill(0.1); for (let y = 700; y < 708; y++) for (let x = 140; x < 184; x++) only.grey[y * w + x] = 0.95; assert.ok(Calc.tight(only, false, xs, 0.12)[3] > 0.88, 'nothing else on the gel: then it counts after all'); }
  const dusty = draw(440); for (let y = 700; y < 708; y++) for (let x = 320; x < 330; x++) dusty.grey[y * w + x] = 1;
  assert.ok(Calc.tight(dusty, false, xs, 0.12)[3] < 0.68, 'nor is a speck of dust a band');
  const full = draw(440); for (let y = 200; y < h - 60; y++) for (let x = 153; x < 207; x++) if (y % 40 < 4) full.grey[y * w + x] = 0.6;
  assert.ok(Calc.tight(full, false, xs, 0.12)[3] > 0.9, 'but a lane with many bands stays whole');
  const pale = (lanes) => { const p = draw(440); for (const i of lanes) for (let y = 600; y < 720; y++) for (let x = Math.round((xs[i] - 0.045) * w); x < (xs[i] + 0.045) * w; x++) p.grey[y * w + x] += 0.027 * Math.exp(-(((y - 660) / 10) ** 2)); return p; };
  assert.ok(Calc.tight(pale([1, 2]), false, xs, 0.12)[3] > 0.83, 'a very faint band counts if another lane has one at the same height'); assert.ok(Calc.tight(pale([1]), false, xs, 0.12)[3] < 0.68, 'on its own it does not');
  const upper = draw(440); for (const y0 of [110, 60]) for (let y = y0 - 3; y < y0 + 4; y++) for (let x = 153; x < 207; x++) upper.grey[y * w + x] = 0.33;
  assert.ok(Calc.tight(upper, false, xs, 0.9)[1] < 0.01, 'weaker bands above the first strong one stay in if the wells are not above them');
});
test('blue bands on a light gel are Coomassie, grey bands and a tinted gel are not', () => {
  const gel = (back, band) => ({ w: 200, h: 200, ch: 3, data: Float32Array.from({ length: 120000 }, (_, i) => { const y = Math.floor(i / 600) % 40; return (y < 8 && Math.floor(i / 3) % 25 > 5 ? band : back)[i % 3]; }) });
  assert.equal(Calc.isBlue(gel([0.9, 0.92, 0.95], [0.15, 0.25, 0.7])), true);
  assert.equal(Calc.isBlue(gel([0.9, 0.9, 0.9], [0.2, 0.2, 0.2])), false);
  assert.equal(Calc.isBlue(gel([0.7, 0.75, 0.95], [0.1, 0.1, 0.15])), false);
  assert.equal(Calc.isBlue(gel([0.95, 0.9, 0.8], [0.1, 0.1, 0.1])), false);
  assert.equal(Calc.isBlue({ w: 2, h: 2, ch: 1, data: new Float32Array(4) }), false);
});
test('a faint DNA ladder next to a very strong sample is still a ladder, if that is asked for', () => {
  const sizes = Ladders.neb1k.sizes, h = 1000, lane = Float64Array.from({ length: h }, (_, k) => sizes.reduce((n, s) => n + 0.05 * Math.exp(-(((k - 1000 * (0.1 + 0.65 / (1 + (s / 850) ** 0.8))) / 3) ** 2)), 0)), sample = Float64Array.from({ length: h }, (_, k) => Math.exp(-(((k - 400) / 3) ** 2))), key = (faint) => Calc.which([lane, sample], { neb1k: Ladders.neb1k }, Calc.CURVE.dna, faint).key;
  assert.ok(!key(false)); assert.equal(key(true), 'neb1k');
});

const wrongGel = require('./wrong-gel.js');
test('an overloaded lane is also seen if the wells lie above the frame', () => {
  const w = 400, h = 400, xs = [0.1, 0.3, 0.5, 0.7, 0.9], grey = new Float32Array(w * h).fill(0.9);
  for (let y = 170; y < 230; y++) for (let x = 96; x < 144; x++) grey[y * w + x] = 0.4;
  for (const top of [0, -0.1]) assert.deepEqual(Trouble.measure({ w, h, grey }, true, xs, Calc.borders, top).map((m) => Trouble.name(m, false).join()), ['', 'overload', '', '', ''], `top ${top}`);
});
test('with DNA overload needs a quiet lane too; with protein it does not', () => {
  const m = { peak: 0.7, mass: 0.06, haze: 0.05, quiet: 0.02, scale: 0.7 };
  assert.deepEqual(Trouble.name(m, true), []); assert.deepEqual(Trouble.name({ ...m, quiet: 0.01 }, true), ['overload']); assert.deepEqual(Trouble.name(m, false), ['overload']);
});
test('smear needs a quiet lane with something in it', () => {
  const m = { peak: 0.4, mass: 0.04, haze: 0.13, quiet: 0.005, scale: 0.5 }, smear = (o) => Trouble.name({ ...m, ...o }).includes('smear');
  assert.ok(smear({})); assert.ok(!smear({ mass: 0.017 }), 'too little for a smear'); assert.ok(!smear({ quiet: 0.018 }), 'light everywhere: rather the edge of the gel');
});
test('what went wrong: overloaded and smear are told apart, and other lanes get no remark', () => {
  for (const dark of [false, true]) {
    const { base, xs, top } = wrongGel(dark), names = Trouble.measure(base, dark, xs, Calc.borders, top).map((m) => Trouble.name(m).join());
    assert.deepEqual(names, ['', '', 'overload', 'smear', '', '', '', ''], `dark ${dark}`);
  }
});
test('a ruler beside the gel and the dye front are not bands', () => {
  const at = (...ys) => ys.map((y) => ({ y, rise: 0.1 })), ruler = at(0.1, 0.2, 0.299, 0.4, 0.502, 0.6, 0.7), front = () => at(0.88);
  assert.deepEqual(Trouble.bands([ruler, at(0.3), at(0.3, 0.5)], false).map((l) => l.length), [0, 1, 2]);
  assert.deepEqual(Trouble.bands([ruler, at(0.3), ruler], false).map((l) => l.length), [0, 1, 0]);
  assert.equal(Trouble.bands([ruler, at(0.3)], false, [true])[0].length, 7); // a ladder keeps its bands
  const band = [...ruler.map((p) => ({ ...p, rise: 0.01 })), { y: 0.45, rise: 0.5 }];
  assert.equal(Trouble.bands([band, at(0.3)], false)[0].length, 8); // small ripples beside a real band are no ruler
  const gel = () => [front(), at(0.4, 0.87), front(), at(0.5), at(0.89)];
  assert.deepEqual(Trouble.bands(gel(), true).map((l) => l.length), [0, 1, 0, 1, 0]);
  assert.deepEqual(Trouble.bands(gel(), false).map((l) => l.length), [1, 2, 1, 1, 1]); // with DNA those are primers, worth a remark
});
test('every explanation of a problem has a cause, a remedy and a known source, in both languages', () => {
  assert.deepEqual(Object.keys(TEXT.nl.advice), Object.keys(TEXT.en.advice));
  for (const T of [TEXT.nl, TEXT.en]) for (const [k, [why, how, ...from]] of Object.entries(T.advice)) { assert.ok(why && how && from.length, k); for (const f of from) assert.ok(ADVICE_SOURCES[f], f); }
});
test('a lane name on the screen: one line, two lines, or not at all', () => {
  const m = (s) => s.length;
  assert.deepEqual(Figure.lines('K7', 8, m), ['K7']);
  assert.deepEqual(Figure.lines('Sample 10', 8, m), ['Sample', '10']);
  assert.deepEqual(Figure.lines('a bb ccc dd', 7, m), ['a bb', 'ccc dd']);
  assert.equal(Figure.lines('Overexpression', 8, m), null);
  assert.equal(Figure.lines('Sample number 10', 8, m), null);
});
test('near the end of a slanted gel, where only one of two ladders still reaches, the size takes the slant into account', () => {
  const sizes = Ladders.neb100.sizes, at = (size, x) => (0.1 + 0.8 / (1 + (size / 700) ** 0.9)) * (1 + 0.05 * (x - 0.5)), ladders = [0.05, 0.95].map((x) => ({ x, marks: sizes.map((size) => ({ size, y: at(size, x) })) }));
  let one = 0; for (const x of [0.2, 0.5, 0.8]) for (const size of [105, 110, 120, 1350, 1450, 1500]) {
    const y = at(size, x), s = Calc.sizeIn(ladders, x, y); one += !Calc.sizeAt(ladders[0].marks, y).limit !== !Calc.sizeAt(ladders[1].marks, y).limit;
    assert.equal(s.limit, ''); assert.ok(Math.abs(s.size / size - 1) < 0.03, `${size} at ${x}: ${s.size}`); assert.ok(Math.abs(Read.size(ladders, x, y).size - s.size) < 1e-6);
  }
  assert.ok(one > 4, 'some of these places lie beyond one of the ladders');
  // two different ladders: they share only 500, 1000 and a few more, and below 500 and above 1517 one of them counts
  const two = [['neb100', 0.05], ['neb1k', 0.95]].map(([key, x]) => ({ x, marks: Ladders[key].sizes.map((size) => ({ size, y: at(size, x) })) })), worst = (size) => Calc.sizeIn(two, 0.5, at(size, 0.5)).size / size - 1;
  for (const size of [150, 250, 420, 2500, 3500, 5500]) assert.ok(Math.abs(worst(size)) < 0.1, `${size}: ${worst(size)}`);
  assert.equal(Calc.sizeIn(ladders, 0.5, at(60, 0.5)).limit, '<'); assert.equal(Calc.sizeIn(ladders, 0.5, at(2500, 0.5)).limit, '>');
});
test('the calibration curve is a straight line through log10(size)', () => {
  const at = (size) => (4 - Math.log10(size)) / 2.5, points = [10000, 3000, 1000, 500].map((size) => ({ x: at(size), size })), l = Extras.line(points);
  assert.ok(Math.abs(l.slope + 2.5) < 1e-9 && Math.abs(l.start - 4) < 1e-9 && Math.abs(l.r2 - 1) < 1e-9 && Math.abs(l.size(at(1500)) - 1500) < 1e-6);
  assert.equal(Extras.line(points.slice(0, 2)), null, 'two points say nothing about a line');
  const bent = Extras.line([{ x: 0, size: 1000 }, { x: 1, size: 100 }, { x: 2, size: 90 }]); assert.ok(bent.r2 < 0.9); // by hand: log 3, 2, 1.9542; 1.0458² / (2 · 0.6983) = 0.7831
  assert.ok(Math.abs(bent.r2 - 0.7831) < 0.001);
  const { svg } = Extras.curve(points.map((p, i) => ({ ...p, used: i > 0 })), [{ x: at(800) }, { x: 3 }], l, { x: 'Rf', y: '<size>', equation: 'e', r2: 'r' }, String);
  assert.equal(svg.match(/<circle/g).length, 4); assert.equal(svg.match(/fill="#fff" stroke/g).length, 1, 'one point outside the line'); assert.equal(svg.match(/class="sample"/g).length, 1, 'no sample outside the ladder'); assert.ok(svg.includes('&lt;size&gt;'));
});
test('rows and groups stand above the lane names, and a group stops where a lane without it stands', () => {
  const lanes = [1, 2, 3, 4].map((n) => ({ x: n / 5, text: `L${n}`, sizes: [] })), gel = { id: 'g', image: '', ratio: 0.8, pieces: [{ a: 0, b: 1, lanes }], unit: 'bp', title: '', notes: [], ladders: [], colour: '#000', light: false, rows: [{ name: 'IPTG', values: ['+', '−', '+', ''] }], groups: ['wt', 'wt', '', 'wt'] };
  const opt = { font: 8, angle: 'auto', letters: false, frame: true, sizes: true }, m = (s, size) => s.length * size * 0.55, p = Figure.panel(gel, 85, '', opt, m), y = (s) => Number(p.svg.match(new RegExp(`y="([\\d.]+)"[^>]*>${s}</text>`))[1]);
  assert.ok(y('wt') < y('IPTG') && y('IPTG') < y('L1') && y('L1') < p.pic[1]); assert.equal(p.svg.match(/class="group"/g).length, 2); assert.equal(p.svg.match(/>\+<\/text>/g).length, 2);
  const long = Figure.panel({ ...gel, groups: ['a long name for one lane', '', '', ''] }, 85, '', opt, m).svg; for (const x of ['a long', 'name for', 'one lane']) assert.ok(long.includes(`>${x}</text>`), 'a long name is broken, not shrunk');
  const plain = Figure.panel({ ...gel, rows: [], groups: [] }, 85, '', opt, m); assert.ok(plain.pic[1] < p.pic[1] && plain.pic[0] === 0);
});
test('the appendix PDF points to every object, and lanes and bands get their place at the edge of the photo', () => {
  const z = (n) => require('node:zlib').deflateSync(Buffer.alloc(n)), pages = [1, 2].map(() => ({ back: { w: 4, h: 4, ch: 1, data: z(16) }, photo: { w: 2, h: 3, ch: 3, data: z(18) }, at: [15, 40, 100, 80], lines: [[1, 2, 3, 4]] })), pdf = Buffer.from(Extras.pdf(pages, 'Ünal')), text = pdf.toString('latin1');
  const start = Number(text.match(/startxref\n(\d+)/)[1]); assert.equal(text.slice(start, start + 4), 'xref');
  [...text.slice(start).matchAll(/^(\d{10}) 00000 n/gm)].forEach((r, i) => assert.ok(text.slice(Number(r[1])).startsWith(`${i + 1} 0 obj`), `object ${i + 1}`));
  assert.ok(text.includes('/Title <feff00dc006e0061006c>')); assert.ok(text.includes('/Count 2'));
  const to = Calc.project([[20, 10], [80, 10], [80, 90], [20, 90]]); assert.ok(Math.abs(Extras.laneTop(to, 0.5, 100) - 0.5) < 1e-9 && Math.abs(Extras.bandSide(to, 0.5, true, 100, 100) - 0.5) < 1e-9);
});

test('a ZIP file opens in another program, with accents and double names', () => {
  const dir = fs.mkdtempSync(`${require('node:os').tmpdir()}/gel-`), text = Buffer.from('één gel'), zip = Extras.zip([{ name: 'A gél.txt', data: text }, { name: 'A gél.txt', data: Buffer.alloc(3000, 7) }]);
  assert.equal(Extras.crc(Buffer.from('123456789')), 0xcbf43926);
  fs.writeFileSync(`${dir}/x.zip`, zip);
  const out = execFileSync('python3', ['-I', '-c', 'import sys, zipfile; sys.stdout.reconfigure(encoding="utf-8", newline="\\n"); z = zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; print("|".join(z.namelist())); print(z.read(z.namelist()[0]).decode())', `${dir}/x.zip`], { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
  fs.rmSync(dir, { recursive: true });
  assert.equal(out, 'A gél.txt|A gél 2.txt\néén gel\n');
});

test('signs in a text: italic, above and below the line, and nothing else', () => {
  assert.deepEqual(Figure.parts('*lacZ*^+^ H~2~O').map((p) => [p.text, p.kind]), [['lacZ', 'i'], ['+', 'up'], [' H', ''], ['2', 'down'], ['O', '']]);
  for (const s of ['5 * 3', 'a*b', '~', '* p < 0,05', '**']) assert.equal(Figure.plain(s), s);
  assert.equal(Figure.plain('*lacZ*^+^'), 'lacZ+');
});

const small = (more) => ({ id: 'g1', image: 'data:,', ratio: 1, pieces: [{ a: 0, b: 1, lanes: [{ i: 0, x: 0.5, text: 'A' }] }], lanes: [], notes: [], ladders: [{ marks: [{ y: 0.2, text: '100' }, { y: 0.8, text: '10' }], side: 'left', name: 'L' }], unit: 'kDa', title: '', colour: '#000', light: false, ...more });
const plainOpt = { width: 100, cols: 1, font: 8, angle: '0', letters: false, frame: true, sizes: true, face: 'arial' }, wide = (s, size) => s.length * size * 0.55;
test('strips: only those heights are drawn, at the scale of the whole gel, and sizes outside them are left out', () => {
  const all = Figure.build([small()], plainOpt, wide), some = Figure.build([small({ strips: [{ a: 0.7, b: 0.9, name: 'actine', i: 0 }] })], plainOpt, wide);
  assert.ok(some.h < all.h * 0.5); assert.match(some.svg, />actine</); assert.match(some.svg, />10</); assert.doesNotMatch(some.svg, />100</);
  const view = some.svg.match(/viewBox="0\.000 ([\d.]+) ([\d.]+) ([\d.]+)"/).slice(1).map(Number); assert.deepEqual(view, [700, 1000, 200]);
});
test('an enlarged area is as much larger in width as in height, and the factor stands in it', () => {
  const f = Figure.build([small({ notes: [{ kind: 'zoom', x: 0.4, y: 0.4, x2: 0.6, y2: 0.5, text: '' }] })], plainOpt, wide), z = f.svg.match(/class="zoom" x="[^"]+" y="[^"]+" width="([^"]+)" height="([^"]+)" viewBox="\S+ \S+ (\S+) (\S+)"/).slice(1).map(Number);
  assert.ok(Math.abs(z[0] / z[2] - z[1] / z[3]) < 1e-3 * z[0] / z[2] + 1e-3); assert.equal(f.info[0].big.length, 1); assert.match(f.svg, new RegExp(`>${f.info[0].big[0].toFixed(1).replace(/\.0$/, '')}×<`));
});
test('a sign that XML forbids is left out of the drawing, or no picture could be made of it', () => {
  const f = Figure.build([small({ title: 'a\u000bb\u0002 <c>\uffff' })], plainOpt, wide); assert.match(f.svg, />ab &lt;c&gt;</); assert.doesNotMatch(f.svg, /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/);
});
test('a file about one of the gels is named after that gel', () => {
  const S = { gels: [{ id: 1, name: 'x.tif', title: 'Eerste' }, { id: 2, name: 'blot.tif', title: '' }] }, source = read('app.js').match(/function fileName\([^]*?\n}/)[0];
  const fileName = new Function('S', 'photos', 'safeName', 'nameOf', `${source}; return fileName;`)(S, new Map(S.gels.map((g) => [g.id, {}])), (s) => s, (g) => 'AB'[g.id - 1]);
  assert.equal(fileName('figuur', 'png'), 'Eerste +1 figuur.png'); assert.equal(fileName('maten', 'csv', S.gels[1]), 'B blot maten.csv'); S.gels.pop(); assert.equal(fileName('maten', 'csv', S.gels[0]), 'Eerste maten.csv');
});
test('measurements that share a cell get the decimal sign of the language', () => {
  const meanRows = new Function('t', 'num', 'show', 'gel', `${read('study.js').match(/function meanRows\([^\n]*/)[0]}; return meanRows;`)((k) => k, (v) => String(v).replace('.', ','), String, () => null), [, row] = meanRows([{ name: 'WT', list: [{ n: 'A1' }, { n: 'A2' }], each: [618.9, null], mean: 618.9, sd: null, gels: 1 }], true);
  assert.equal(row[1], 'A1: 618,9; A2: –'); assert.equal(row[2], 618.9, 'a number of its own stays a number');
});
test('Word and PowerPoint files hold the texts, with special characters made safe', () => {
  const read = (b) => new TextDecoder().decode(b);
  const word = read(Office.docx([{ heading: 'A & B' }, { text: '*lacZ* <1>\nx' }, { rows: [['a', 'b'], ['1', '2']] }]));
  assert.match(word, /A &amp; B/); assert.match(word, /<w:i\/><\/w:rPr><w:t xml:space="preserve">lacZ/); assert.match(word, /&lt;1&gt;/); assert.equal(word.match(/<w:tr>/g).length, 2);
  const slide = read(Office.pptx({ w: 100, h: 50, images: {}, shapes: [{ kind: 'text', x: 10, y: 10, turn: -90, size: 3, anchor: 'middle', colour: '#000', runs: [{ text: 'P&Q' }] }] }, wide, {}));
  assert.match(slide, /<a:t>P&amp;Q<\/a:t>/); assert.match(slide, /rot="16200000"/);
});

// ---------- reading a gel ----------
const rungs = (sizes, a = 0.1, b = 0.9) => { const [hi, lo] = [Math.log(sizes[0]), Math.log(sizes.at(-1))]; return sizes.map((size) => ({ size, y: a + (hi - Math.log(size)) / (hi - lo) * (b - a) })); };
test('a curved run is taken out of the size, and only of the size', () => {
  const marks = rungs([10000, 5000, 2000, 1000, 500, 250]), smile = (x, y) => y - 0.2 * (x - 0.5) ** 2 * y / 0.8 * 1, at = marks[3].y; // the outer lanes run less far
  const ladder = { x: 0.05, marks: marks.map((m) => ({ ...m, y: smile(0.05, m.y) })) }, points = [0.05, 0.3, 0.5, 0.7, 0.95].map((x) => ({ x, y: smile(x, 0.8) }));
  const plain = Read.size([ladder], 0.5, at).size, better = Read.size([ladder], 0.5, at, { points }).size;
  assert.ok(Math.abs(plain / 1000 - 1) > 0.05, `without: ${plain}`); close(better, 1000, 12);
  assert.equal(Read.bend([{ x: 0.1, y: 0.5 }, { x: 0.1, y: 0.6 }, { x: 0.5, y: 0.5 }]), null, 'two places are no curve');
  assert.deepEqual(Read.size([ladder], 0.5, at), Calc.sizeIn([ladder], 0.5, at), 'without choices nothing changes');
});
test('the line through all ladder bands, the margin, and two ladders that disagree', () => {
  const marks = rungs([1000, 700, 500, 300, 100]); close(Read.size([{ x: 0, marks }], 0.5, 0.5, { method: 'line' }).size, Math.sqrt(1000 * 100), 1);
  assert.equal(Read.size([{ x: 0, marks }], 0.5, 0.95, { method: 'line' }).limit, '<');
  close(Read.spread(marks), 0, 1e-9); const bent = marks.map((m, i) => ({ ...m, y: m.y + (i === 2 ? 0.03 : 0) })); assert.ok(Read.spread(bent) > 0.03); assert.ok(Read.spread(bent, 'line') > 0.01); assert.equal(Read.spread(marks.slice(0, 3)), null, 'one band says nothing');
  const other = marks.map((m) => ({ ...m, y: m.y + 0.06 })), s = Read.size([{ x: 0, marks }, { x: 1, marks: other }], 0.5, 0.5); assert.ok(s.apart > 0.1); close(Read.size([{ x: 0, marks }, { x: 1, marks }], 0.5, 0.5).apart, 0, 1e-9);
  assert.deepEqual([57.3, 143, 0.62, 8.9, 17].map(Read.roughly), [60, 140, 0.6, 9, 17]);
});
test('digests: linear and circular, across the start, on both strands, and more enzymes', () => {
  const fill = (n) => 'ACCTG'.repeat(n / 5), seq = fill(100) + 'GAATTC' + fill(200) + 'GGATCC' + fill(50);
  assert.deepEqual(Read.digest(seq, ['EcoRI'], false).sizes, [261, 101]); assert.deepEqual(Read.digest(seq, ['EcoRI'], true).sizes, [362]);
  assert.deepEqual(Read.digest(seq, ['EcoRI', 'BamHI'], true).sizes, [206, 156]); assert.deepEqual(Read.digest(seq, ['NotI'], true), { cuts: [], sizes: [362] });
  assert.deepEqual(Read.cuts('TTC' + fill(20) + 'GAA', ['EcoRI'], true), [24], 'a site over the start'); assert.deepEqual(Read.cuts('TTC' + fill(20) + 'GAA', ['EcoRI'], false), []);
  assert.deepEqual(Read.cuts(fill(20) + 'GGTCTC' + fill(20), ['BsaI'], false), [27]); assert.deepEqual(Read.cuts(fill(20) + 'GAGACC' + fill(20), ['BsaI'], false), [15]);
  assert.equal(Read.enzyme('ecori-HF'), 'EcoRI'); assert.equal(Read.enzyme('EcoR1'), 'EcoRI'); assert.equal(Read.enzyme('nope'), undefined);
  assert.deepEqual(Read.letters('>plasmid 1\nacg t\n10 ttt\n>two\nGGG'), { seq: 'ACGTTTT', several: true });
});
test('PCR: the size counts a tail on the primer, and a circular template goes past the start', () => {
  let s = 7; const seq = Array.from({ length: 1000 }, () => 'ACGT'[(s = (s * 1103515245 + 12345) % 2147483648) >> 16 & 3]).join(''), one = seq.slice(100, 120), two = Read.reverse(seq.slice(480, 500));
  assert.deepEqual(Read.pcr(seq, one, two, false).products.map((p) => p.size), [400]); assert.deepEqual(Read.pcr(seq, 'GGGGAATTC' + one, two, false).products.map((p) => p.size), [409]);
  assert.deepEqual(Read.pcr(seq, two, one, false).products.map((p) => p.size), [400], 'the order does not matter');
  const back = [seq.slice(900, 920), Read.reverse(seq.slice(80, 100))]; assert.deepEqual(Read.pcr(seq, ...back, false).products, []); assert.deepEqual(Read.pcr(seq, ...back, true).products.map((p) => p.size), [200]);
  assert.deepEqual(Read.pcr(seq, one.slice(0, -1) + (one.at(-1) === 'A' ? 'C' : 'A'), two, false).products, [], 'the last letter must fit');
});
test('protein mass: ubiquitin, and letters that are no amino acid', () => { // UniProt P0CG48, residues 1 to 76: 8.565 kDa
  close(Read.mass('MQIFVKTLTGKTITLEVEPSDTIENVKAKIQDKEGIPPDQQRLIFAGKQLEDGRTLSDYNIQKESTLHLVLRLRGG').kda, 8.565, 0.002); assert.deepEqual(Read.mass('MABZ').odd, ['B', 'Z']);
});
test('comparing lanes: shared bands, the Dice formula and the tree', () => {
  const lanes = [[1000, 500, 300], [1010, 495], [2000, 150], [2030, 151, 990]], c = Read.classes(lanes, 0.05);
  assert.deepEqual(c.map((k) => k.has.map(Number)), [[0, 0, 1, 1], [1, 1, 0, 1], [1, 1, 0, 0], [1, 0, 0, 0], [0, 0, 1, 1]]); close(Read.dice(c, 0, 1), 0.8, 1e-9); close(Read.dice(c, 2, 3), 0.8, 1e-9); close(Read.dice(c, 0, 2), 0, 1e-9);
  const t = Read.tree(4, (i, j) => Read.dice(c, i, j)); assert.deepEqual([[...t.a.list].sort(), [...t.b.list].sort()], [[0, 1], [2, 3]]); close(t.at, (0 + 1 / 3 + 0 + 2 / 5) / 4, 1e-9);
  assert.deepEqual(Read.mean([1, 2, 3]), { n: 3, mean: 2, sd: 1 }); assert.equal(Read.mean([4]).sd, null); assert.equal(Read.dice(Read.classes([[], []], 0.05), 0, 1), null);
});
test('the shadow of a dye: darker than the gel between the lanes, in most lanes', () => {
  const h = 600, make = (f) => Float32Array.from({ length: h }, (_, y) => 0.2 + f(y / h)), hole = (y) => -0.08 * Math.exp(-(((y - 0.6) / 0.03) ** 2)), band = (at) => (y) => 0.6 * Math.exp(-(((y - at) / 0.006) ** 2)), gaps = [1, 2, 3, 4].map(() => make(() => 0));
  const found = Read.shadows([0.3, 0.4, 0.5, 0.35].map((at) => make((y) => band(at)(y) + hole(y))), gaps); assert.equal(found.length, 1); close(found[0], 0.6, 0.01);
  assert.deepEqual(Read.shadows([0.3, 0.4, 0.5, 0.35].map((at) => make(band(at))), gaps), [], 'the space between bands is no shadow');
  assert.deepEqual(Read.shadows([0.3, 0.4, 0.5, 0.35].map((at, i) => make((y) => band(at)(y) + (i ? 0 : hole(y)))), gaps), [], 'one lane is not enough');
});

// ---------- where a photo comes from ----------
const zlib = require('node:zlib'), cut = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
function png16(w, h, type, values, filter = 0, lace = 0) { // values: per row, per sample, 16 bits
  const spp = { 0: 1, 2: 3, 4: 2, 6: 4 }[type], row = w * spp * 2, raw = Buffer.alloc((row + 1) * h), flat = Buffer.alloc(row * h); values.forEach((v, i) => flat.writeUInt16BE(v, i * 2));
  for (let y = 0; y < h; y++) { raw[y * (row + 1)] = filter; for (let x = 0; x < row; x++) raw[y * (row + 1) + 1 + x] = flat[y * row + x] - (filter === 1 ? (x >= spp * 2 ? flat[y * row + x - spp * 2] : 0) : filter === 2 ? (y ? flat[(y - 1) * row + x] : 0) : 0); }
  const part = (name, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length); b.write(name, 4); data.copy(b, 8); return b; }, head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([16, type, 0, 0, lace], 8); const z = zlib.deflateSync(raw);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', z.subarray(0, 9)), part('IDAT', z.subarray(9)), part('IEND', Buffer.alloc(0))]);
}
test('16-bit PNG at full depth', async () => {
  const v = [0, 65535, 258, 40000, 1, 513];
  for (const f of [0, 1, 2]) { const r = await Sources.png16(cut(png16(3, 2, 0, v, f))); assert.deepEqual([r.w, r.h, r.channels, r.bits, [...r.data]], [3, 2, 1, 16, v]); }
  assert.deepEqual([...(await Sources.png16(cut(png16(2, 1, 2, v, 1)))).data], v); assert.deepEqual([...(await Sources.png16(cut(png16(2, 1, 4, [500, 65535, 500, 0])))).data], [500, 65535], 'transparent is white');
  assert.equal(await Sources.png16(cut(png16(3, 2, 0, v, 0, 1))), null); assert.deepEqual(Sources.hints('a.png', png16(3, 2, 0, v, 0, 1)), [['copyBits', {}]]); assert.equal(await Sources.png16(new ArrayBuffer(50)), null);
  await assert.rejects(Sources.png16(cut(png16(3, 2, 0, v)).slice(0, 60)), { code: 'broken' });
});
test('.1sc of Quantity One: the picture is upside down in the file', () => {
  const make = (size = '(2 x 3)', n = 12) => { const b = Buffer.alloc(400); b.writeUInt16LE(0xafaf); b.write('Intel Format', 32); b.write('Bio-Rad Scan File', 56); b.writeUInt32LE(220, 148); [[142, 1], [130, 1], [0, 0]].forEach(([type, long], i) => { b.writeUInt16LE(type, 160 + i * 20); b.writeUInt16LE(long, 162 + i * 20); }); b.writeUInt32LE(300, 188); b.writeUInt32LE(n, 192); b.write(`Number Of Pixels: ${size}`, 230); [1, 2, 3, 4, 5, 60000].forEach((v, i) => b.writeUInt16LE(v, 300 + i * 2)); return cut(b); };
  assert.ok(Sources.is1sc(new Uint8Array(make()))); const r = Sources.read1sc(make()); assert.deepEqual([r.w, r.h, [...r.data]], [2, 3, [5, 60000, 3, 4, 1, 2]]);
  assert.throws(() => Sources.read1sc(make('(2 x 4)')), { code: 'kind' }); assert.throws(() => Sources.read1sc(make().slice(0, 305)), { code: 'broken' }); assert.equal(Sources.is1sc(new Uint8Array(300)), false);
});
test('photos in Word and PowerPoint', async () => {
  const zip = Extras.zip([['word/document.xml', 'x'], ['word/media/image10.png', 'ten'], ['word/media/image2.jpeg', 'two'], ['word/media/image3.emf', 'no'], ['other/media/image1.png', 'no']].map(([name, s]) => ({ name, data: Buffer.from(s) }))), r = await Sources.office(cut(zip));
  assert.deepEqual(r.list.map((f) => [f.name, Buffer.from(f.bytes).toString()]), [['image2.jpeg', 'two'], ['image10.png', 'ten']]); assert.equal(r.other, 1); await assert.rejects(Sources.office(new ArrayBuffer(40)), { code: 'broken' });
});
test('photos in a PDF: JPEG as it is, pixels as TIFF with the same values', async () => {
  const px = Buffer.from(Array.from({ length: 70 * 60 }, (_, i) => i * 7 % 256)), obj = (n, head, data) => Buffer.concat([Buffer.from(`${n} 0 obj\n<<${head}>>\nstream\r\n`), data, Buffer.from('\nendstream\nendobj\n')]), z = zlib.deflateSync(px), base = '/Type/XObject/Subtype/Image/Width 70/Height 60/BitsPerComponent 8';
  const rows = Buffer.concat(Array.from({ length: 60 }, (_, y) => Buffer.concat([Buffer.from([0]), px.subarray(y * 70, y * 70 + 70)])));
  const file = (extra = '') => Buffer.concat([Buffer.from('%PDF-1.5\n1 0 obj\n<</Type/Catalog>>\nendobj\n'), obj(2, `${base}/ColorSpace/DeviceGray/Filter/FlateDecode/SMask 5 0 R/Length 9 0 R`, z), Buffer.from(`9 0 obj\n${z.length}\nendobj\n`), obj(3, `${base}/Filter/DCTDecode/Length 5`, Buffer.from([255, 216, 1, 2, 3])), obj(4, `${base}/ColorSpace/DeviceGray/Filter[/FlateDecode]/DecodeParms<</Predictor 15/Columns 70>>/Length 1`, zlib.deflateSync(rows)), obj(5, `${base}/ColorSpace/DeviceGray/Filter/FlateDecode/Length ${z.length}`, z), obj(6, `${base}/ColorSpace[/Indexed/DeviceRGB 255 7 0 R]/Filter/FlateDecode/Length ${z.length}`, z), Buffer.from(extra)]);
  const r = await Sources.pdf(cut(file())); assert.deepEqual(r.list.map((f) => f.name), ['1.tif', '2.jpg', '3.tif']); assert.equal(r.other, 1); assert.deepEqual([...r.list[1].bytes], [255, 216, 1, 2, 3]);
  for (const i of [0, 2]) { const t = await Tiff.read(Tiff.open(cut(r.list[i].bytes)), 0); assert.deepEqual([t.w, t.h, t.channels], [70, 60, 1]); assert.ok(px.equals(Buffer.from(t.data))); }
  await assert.rejects(Sources.pdf(cut(file('trailer <</Encrypt 8 0 R>>'))), { code: 'locked' });
  const colour = Buffer.from(Array.from({ length: 24 }, (_, i) => i)), t = await Tiff.read(Tiff.open(cut(Sources.tiff(colour, 2, 2, 3, 16))), 0); assert.deepEqual([t.channels, t.bits, t.data[1]], [3, 16, 2 * 256 + 3]);
});
test('warnings about the quality of a copy', () => {
  const jpeg = (step) => Uint8Array.from([255, 216, 255, 219, 0, 67, 0, ...Array(64).fill(step), 255, 218, 0, 2]); assert.equal(Sources.jpegQuality(jpeg(1)), 99); assert.ok(Sources.jpegQuality(jpeg(58)) === 50); assert.equal(Sources.jpegQuality(new Uint8Array(9)), null);
  const keys = (name, b) => Sources.hints(name, b).map(([k]) => k); assert.deepEqual(keys('gel.jpg', jpeg(58)), ['copyJpeg']); assert.deepEqual(keys('gel.jpg', jpeg(1)), []); assert.deepEqual(keys('verslag.docx · image1.png'), ['copyDoc']); assert.deepEqual(keys('Schermafbeelding 2026.png'), ['copyScreen']); assert.deepEqual(keys('IMG-20260102-WA0003.jpg'), ['copyChat']); assert.deepEqual(keys('gel.tif'), []);
});
test('exposures: the strongest one without overexposed bands; and a signal over another photo', () => {
  const plane = (k) => Float32Array.from({ length: 1000 }, (_, i) => Math.min(1, (i % 100 < 5 ? 0.6 : 0.05) * k)), list = [0.5, 1, 1.5, 3].map((k) => Sources.exposure(plane(k), false)); close(list[1].signal, 0.55, 1e-6); close(list[3].full, 0.05, 1e-9); assert.equal(Sources.bestExposure(list, 0.0005), 2); assert.equal(Sources.bestExposure([{ full: 0.3, signal: 1 }, { full: 0.1, signal: 1 }], 0.0005), 1);
  const signal = { w: 100, h: 10, ch: 1, data: plane(1) }, under = { w: 50, h: 5, ch: 3, data: new Float32Array(750).fill(0.8) }, m = Sources.merge(under, signal, false); assert.deepEqual([m.w, m.h, m.ch], [100, 10, 3]); close(m.data[0], 0, 1e-6); close(m.data[60 * 3], 0.8, 1e-6);
  const dark = Sources.merge({ ...under, data: under.data.map(() => 0.1) }, signal, false); close(dark.data[0], 1, 1e-6); close(dark.data[180], 0.1, 1e-6);
});
test('a lane layout made beforehand', () => {
  assert.deepEqual(Sources.layout('M\nWT; 1500\nKO\t620\nNTC\n-\npos. controle; 800\n\n'), [['M', '', 'ladder'], ['WT', '1500', ''], ['KO', '620', ''], ['NTC', '', 'neg'], ['', '', 'empty'], ['pos. controle', '800', 'pos']].map(([name, expect, role]) => ({ name, expect, role }))); assert.deepEqual(Sources.layout(''), []);
});

// ---------- learning ----------
test('drawn problem gels: every one has its text and advice, and shows what it says', () => {
  for (const T of [TEXT.nl, TEXT.en]) for (const p of Learn.PROBLEMS) { assert.ok(T['prob_' + p] && T['probSee_' + p], p); if (p !== 'good') assert.ok(T.advice[Learn.ADVICE[p]], p); }
  const seen = (name, lane) => { const { rgba, w, h } = Learn.draw(Learn.problem(name)), x = Math.round(Learn.laneX(lane, 6) * w); return Array.from({ length: h }, (_, y) => rgba[(y * w + x) * 4]); }, y = (bp) => Math.round(Example.dnaAt(bp) * 420), low = (a) => Math.max(...a.slice(60));
  assert.ok(low(seen('good', 4)) < 60 && low(seen('good', 1)) > 150); assert.ok(seen('contamination', 4)[y(1500)] > 80); assert.ok(seen('spill', 3)[y(1500)] > 60); assert.ok(low(seen('none', 2)) < 60); assert.ok(low(seen('faint', 1)) < 60);
  const wide = (a) => a.filter((v) => v > 100).length; assert.ok(wide(seen('overload', 1)) > 2 * wide(seen('good', 1))); assert.ok(seen('over', 1).filter((v) => v === 255).length > 5); assert.ok(seen('smear', 1)[y(3000)] > 90); const top = (a) => a.indexOf(Math.max(...a)); assert.ok(top(seen('smile', 2)) > top(seen('smile', 1)) + 5);
});
test('practice gels have answers that can be found, and the judging is right', () => {
  for (let s = 1; s < 300; s++) { const g = Learn.puzzle(s * 7919), n = g.lanes.length, { sizes } = Ladders[g.ladder]; assert.ok(n >= 6 && n <= 10 && g.lanes[g.ladderLane].bands.length === sizes.length); for (const l of g.lanes) for (const [y] of l.bands) assert.ok(y > 0.1 && y < 0.95, `${s} ${y}`); for (const b of g.asked) { assert.ok(b.lane !== g.ladderLane && b.size > sizes.at(-1) && b.size < sizes[0], `${s} ${b.size}`); const marks = sizes.map((size, i) => ({ size, y: g.lanes[g.ladderLane].bands[i][0] })); assert.ok(Learn.judgeSize(Read.size([{ x: 0, marks }], 0.5, b.y).size, b.size), `${s}: ${b.size} can be read from the ladder`); } }
  assert.deepEqual(Learn.puzzle(5), Learn.puzzle(5)); const at = [0, 1, 2, 3, 4, 5].map((i) => Learn.laneX(i, 6)); assert.deepEqual(Learn.judgeLanes(at, 6), { right: 6, wrong: 0, missed: 0 }); assert.deepEqual(Learn.judgeLanes([at[0], at[0] + 0.01, at[1] + 0.07], 6), { right: 1, wrong: 2, missed: 5 });
  assert.deepEqual([540, 551, 0, null].map((v) => Learn.judgeSize(v, 500)), [true, false, false, false]);
});
test('the explanation of a ladder says that larger pieces run less far', () => { assert.match(TEXT.nl.why.bands[0], /Hoe groter .* hoe minder ver/); assert.match(TEXT.en.why.bands[0], /larger .* less far/); assert.doesNotMatch(TEXT.nl.why.bands[0] + TEXT.en.why.bands[0], /evenredig|in proportion/); });
test('every step says why it is there', () => { for (const T of [TEXT.nl, TEXT.en]) assert.deepEqual(Object.keys(T.why).sort(), ['bands', 'compare', 'crop', 'figure', 'fill', 'gels', 'lanes', 'light', 'notes', 'remarks']); });

test('saved tests: names and sizes, which band is which, and a band just above', () => {
  assert.deepEqual(Bench.targets('stx1; 655\nstx2 477\n890').map((k) => k.size), [655, 477, 890]); assert.equal(Bench.targets('stx1; 655')[0].name, 'stx1');
  assert.deepEqual(Bench.match([650, 900], [655, 477, 890]), [0, -1, 1]); assert.ok(Bench.only([650], [655])); assert.ok(!Bench.only([650, 300], [655])); assert.deepEqual(Bench.above([655, 720], [655]), [720]); assert.deepEqual(Bench.above([655, 1500], [655]), []);
});
test('series: temperatures, steps, dilutions, and the last lane with a band', () => {
  assert.deepEqual(Bench.series('temp', 55, 65, 6), [55, 57, 59, 61, 63, 65]); assert.deepEqual(Bench.series('half', 100, 2, 4), [100, 50, 25, 12.5]); assert.deepEqual(Bench.series('factor', 1, 10, 3), [1, 10, 100]); assert.deepEqual(Bench.series('step', 0, 5, 3), [0, 5, 10]);
  assert.deepEqual(Bench.lastSeen([true, false, true, false]), { last: 2, gaps: [1] }); assert.deepEqual(Bench.lastSeen([false, false]), { last: -1, gaps: [] });
});
test('parentage: the bands that the mother does not have, and those that nobody has', () => {
  const ok = Bench.family([1000, 500], [1000, 700], [500, 300], 0.05); assert.deepEqual([ok.notMother, ok.man.length, ok.neither], [1, 1, []]);
  const no = Bench.family([1000, 500], [1000, 700], [800, 300], 0.05); assert.deepEqual([no.notMother, no.man.length, no.neither.length], [1, 0, 1]);
});
test('volumes: they add up, too much DNA is said, and nothing without a concentration', () => {
  const v = Bench.volumes({ ng: 100, total: 12, strength: 6, sample: 50 }); assert.ok(Math.abs(v.sample - 2.2) < 1e-9 && Math.abs(v.buffer - 2.2) < 1e-9 && Math.abs(v.sample + v.water + v.buffer - 13.2) < 1e-9);
  assert.equal(Bench.volumes({ ng: 100, total: 12, strength: 6, sample: 5 }).most, 50); assert.equal(Bench.volumes({ ng: 100, total: 12, strength: 6, sample: null }), null);
});
test('a gradient gel: the curve gives back a parabola that the line misses', () => {
  const marks = [0.1, 0.2, 0.35, 0.5, 0.7, 0.9].map((y) => ({ y, size: 10 ** (2.4 - 0.4 * y - 1.1 * y * y) })), at = 10 ** (2.4 - 0.4 * 0.6 - 1.1 * 0.36);
  assert.ok(Math.abs(Read.byCurve(marks, 0.6).size / at - 1) < 1e-6); assert.ok(Math.abs(Read.byLine(marks, 0.6).size / at - 1) > 0.02); assert.ok(Bench.ladderCheck(marks, 'curve').every((r) => Math.abs(r.off) < 1e-6));
});
test('Ferguson plot: the slope gives the size of an unknown protein', () => {
  const T = [6, 8, 10, 12], rf = (size) => T.map((x) => 10 ** (2.1 - 0.0005 * size * x) / 100), r = Bench.ferguson(T, [{ name: 'A', size: 20, rf: rf(20) }, { name: 'B', size: 66, rf: rf(66) }, { name: 'C', size: 150, rf: rf(150) }, { name: 'X', size: 0, rf: rf(100) }]); assert.ok(Math.abs(r.list[3].says.size - 100) < 1, JSON.stringify(r.list[3])); assert.ok(r.line.r2 > 0.999);
  assert.equal(Bench.fergusonText('BSA; 66; 0,62 0,48 - 0,29')[0].size, 66);
});
test('crop through a band: seen in one lane, and wells over the whole width are not', () => {
  const p = (at) => Float32Array.from({ length: 400 }, (_, i) => 0.1 + 0.5 * Math.exp(-(((i / 400 - at) / 0.01) ** 2))), none = p(5);
  assert.deepEqual(Bench.cutBands([none, p(0.1), none, p(0.4)], 0.1, 0.1, 0.7), [1]); assert.deepEqual(Bench.cutBands([p(0.1), p(0.1), p(0.1), none], 0.1, 0.1, 0.7), []); assert.deepEqual(Bench.cutBands([p(0.1), p(0.1), p(0.1), none], 0.1, 0.1), [0, 1, 2]);
});
test('copies: the same grain with another contrast is found, other noise is not', () => {
  const w = 120, h = 600, make = (seed) => { const r = Example.random(seed); return Float32Array.from({ length: w * h }, (_, i) => 0.3 + 0.1 * (i / w / h) + (r() - 0.5) * 0.05); }, a = make(5), b = make(99), g = (p) => Bench.grain(p, w, h);
  assert.ok(Bench.copied(g(a), g(a.map((v) => v * 0.8 + 0.1)))); assert.ok(!Bench.copied(g(a), g(b)));
});
test('Excel and lab notebook: real files with the right parts, and names from a sheet', async () => {
  const x = Pack.xlsx([{ name: 'A: gel/1', rows: [['Laan', 'bp'], [1, 1500.5], ['=1+1', 'a & <b>']] }, { name: 'A: gel/1', rows: [['x']] }]), rows = await Pack.sheet(x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength)); assert.deepEqual(rows[0], ['Laan', 'bp']); assert.equal(rows[2][1], 'a & <b>'); assert.equal(new Set(Pack.titles(['a', 'a', 'A'])).size, 3);
  assert.deepEqual(Pack.names([['Naam', 'Datum'], ['P1', '1-1'], ['P2', '2-1']]), ['P1', 'P2']);
  const sha = async (d) => require('node:crypto').createHash('sha256').update(d).digest('hex'), e = await Pack.eln({ name: 'test', title: 'T', text: 'x', keywords: '', version: '1', files: [{ name: 'a.txt', data: new Uint8Array([65]), about: 'x' }] }, sha), s = Buffer.from(e.bytes).toString('latin1'); assert.match(s, /ro-crate-metadata\.json/); assert.ok(s.includes(await sha(new Uint8Array([65]))));
});
test('a photo in fractions with pixels that have no value', () => {
  const p = Calc.picture({ w: 3, h: 2, channels: 1, data: Float32Array.from([NaN, 2, 4, Infinity, -Infinity, 3]), bits: 32, float: true });
  assert.deepEqual([...p.data], [0, 0, 1, 1, 0, 0.5]); assert.deepEqual([p.lo, p.hi], [2, 4]);
});
test('slide in steps: a gel in pieces that still make up the whole picture, one click per lane', () => {
  const scene = { w: 100, h: 60, images: {}, shapes: [{ kind: 'image', id: 'gel1', x: 10, y: 10, w: 60, h: 40, crop: [0, 0, 0, 0] }, { kind: 'text', key: 'gel1 lane 1', x: 40, y: 5, size: 3, runs: [] }] }, r = Pack.byLane(scene, [{ id: 'gel1', box: [10, 10, 60, 40], lanes: [{ i: 0, x: 20, stay: true }, { i: 1, x: 40 }, { i: 2, x: 60 }] }]), pics = r.shapes.filter((s) => s.kind === 'image');
  assert.equal(pics.length, 3); assert.equal(r.steps.length, 2); assert.equal(r.steps[0].length, 2); pics.slice(1).forEach((p, i) => assert.ok(pics[i].x + pics[i].w > p.x, 'no seam')); assert.equal(pics[0].x, 10); assert.ok(Math.abs(pics[2].x + pics[2].w - 70) < 1e-9); for (const p of pics) assert.ok(Math.abs((1 - p.crop[0] - p.crop[2]) * 60 - p.w) < 1e-6);
  assert.equal(Pack.timing([]), ''); assert.equal([...Pack.timing([[{ id: 2 }], [{ id: 3, text: true }]]).matchAll(/nodeType="clickEffect"/g)].length, 2);
});
test('practising: every problem comes up, and the simulated gel does what a gel does', () => {
  const seen = new Set(); let last = ''; for (let s = 1; s < 200; s++) { const r = Learn.riddle(s * 7919, last); assert.notEqual(r.name, last); seen.add(last = r.name); } assert.equal(seen.size, Learn.PROBLEMS.length);
  const at = (o) => Learn.simulate({ sizes: [[1000, 500], [1000]], percent: 1, field: 5, minutes: 60, ...o }).places[0].map((p) => p.y), [big, small] = at({}); assert.ok(small > big); assert.ok(at({ minutes: 90 })[0] > big); assert.ok(at({ percent: 2 })[0] < big); assert.ok(at({ field: 8 })[0] > big); assert.deepEqual(Learn.simulate({ sizes: [[100], [100]], percent: 1, field: 5, minutes: 240 }).lost, [100]); assert.deepEqual(Learn.range(1), [500, 10000]);
});
test('a TIFF in CMYK opens as RGB, as journals often ask for that kind', async () => {
  const inks = [[0, 0, 0, 0], [255, 0, 0, 0], [0, 0, 0, 255], [51, 0, 102, 51]], tags = [[256, 4, 1, 2], [257, 4, 1, 2], [258, 3, 4, 122], [259, 3, 1, 1], [262, 3, 1, 5], [273, 4, 1, 130], [277, 3, 1, 4], [278, 4, 1, 2], [279, 4, 1, 16]];
  const b = new ArrayBuffer(146), v = new DataView(b); v.setUint16(0, 0x4949); v.setUint16(2, 42, true); v.setUint32(4, 8, true); v.setUint16(8, tags.length, true);
  tags.forEach(([id, type, count, value], i) => { const p = 10 + i * 12; v.setUint16(p, id, true); v.setUint16(p + 2, type, true); v.setUint32(p + 4, count, true); v.setUint32(p + 8, value, true); });
  for (let i = 0; i < 4; i++) v.setUint16(122 + i * 2, 8, true);
  inks.flat().forEach((x, i) => v.setUint8(130 + i, x));
  const r = await Tiff.read(Tiff.open(b), 0);
  assert.equal(r.channels, 3); assert.deepEqual([...r.data], [255, 255, 255, 0, 255, 255, 0, 0, 0, 163, 204, 122]);
});

test('a filter over the whole picture gives what adding its points one by one gives', () => {
  const { W, H } = Wells, value = (i) => ((i * 7919) % 1009) / 500 - 1, from = Float32Array.from({ length: W * H }, (_, i) => value(i)), k = Array.from({ length: 15 }, (_, i) => value(i * 31 + 5));
  const rim = new Float32Array((W + 16) * (H + 8));
  for (let y = 0; y < H; y++) rim.set(from.subarray(y * W, (y + 1) * W), (y + 4) * (W + 16) + 8);
  for (const gap of [1, 2, 4]) {
    const out = new Float32Array(W * H); Wells.add(out, rim, k, gap);
    for (const [x, y] of [[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1], [3, 2], [150, 100]]) {
      let sum = 0;
      for (let j = -1; j <= 1; j++) for (let i = -2; i <= 2; i++) { const a = x + i * gap, b = y + j * gap; if (a >= 0 && a < W && b >= 0 && b < H) sum += k[(j + 1) * 5 + i + 2] * from[b * W + a]; }
      assert.ok(Math.abs(out[y * W + x] - sum) < 1e-5, `${gap} ${x} ${y}`);
    }
  }
});

test('two sizes that the user points out are enough for the others', () => {
  for (const [name, { kind, sizes }] of Object.entries(Ladders)) {
    const [mid, slope] = Calc.CURVE[kind === 'protein' ? 'protein' : 'dna'], at = (s, c, k, bend) => { const x = 0.06 + k / (1 + (s / c) ** slope); return x + bend * Math.sin(Math.PI * x); }; if (!['dna', 'protein'].includes(kind)) continue;
    let right = 0, wrong = 0, all = 0;
    for (const [c, k, bend] of [[mid, 0.9, 0], [mid * 1.7, 0.7, 0.01], [mid / 1.6, 1.1, -0.01]]) {
      const real = sizes.map((size) => ({ size, y: at(size, c, k, bend) })).filter((b, i, l) => b.y < 0.97 && (!i || b.y - l[i - 1].y > 0.006)), peaks = [...real.map((b) => ({ y: b.y, rise: 0.2 })), { y: 0.03, rise: 0.1 }, { y: 0.5123, rise: 0.02 }].sort((a, b) => a.y - b.y);
      for (let i = 0; i < real.length; i++) for (let j = i + 3; j < real.length; j++) { const hits = Calc.byTwo(peaks, sizes, [real[j], real[i]], Calc.CURVE[kind]); assert.ok([real[i], real[j]].every((b) => hits.some((h) => h.size === b.size && h.y === b.y)), 'what the user said stays'); for (const b of real) { const h = hits.find((v) => v.size === b.size); all++; if (h) { if (Math.abs(h.y - b.y) < 1e-9) right++; else wrong++; } } }
    }
    assert.ok(right > all * 0.99 && wrong < all * 0.002, `${name}: ${right} right and ${wrong} wrong of ${all}`);
  }
});
test('a band low in the gel that most lanes share stays, the dye front goes', () => {
  const w = 500, h = 600, xs = [0.1, 0.3, 0.5, 0.7, 0.9], px = new Float32Array(w * h).fill(0.1), line = (y, x0, x1, v) => { for (let j = y - 5; j <= y + 5; j++) for (let i = Math.round(x0 * w); i < x1 * w; i++) px[j * w + i] += v; };
  for (const x of xs) { line(180, x - 0.06, x + 0.06, 0.5); line(480, x - 0.06, x + 0.06, 0.4); } line(540, 0, 1, 0.3);
  const base = Calc.base({ w, h, ch: 1, data: px }, { channel: 'grey', dark: false, light: false }), lanes = xs.map((x) => Calc.fine(Calc.profile(base, false, [x - 0.06, x + 0.06]))), across = (i, p) => Calc.across(base, false, xs, xs[i], p.y), near = (l, y) => l.some((p) => Math.abs(p.y - y) < 0.01);
  assert.ok(across(2, { y: 0.801 }) < 0.1 && across(2, { y: 0.901 }) > 0.8, `${across(2, { y: 0.801 })} ${across(2, { y: 0.901 })}`);
  for (const l of Trouble.bands(lanes, true, [], across)) { assert.ok(near(l, 0.3) && near(l, 0.8), 'both bands'); assert.ok(!near(l, 0.9), 'not the dye front'); assert.deepEqual(l.map((p) => !!p.shared), l.map((p) => Math.abs(p.y - 0.8) < 0.01), 'the low band is no measure for the others'); }
  assert.ok(!near(Trouble.bands(lanes, true)[2], 0.8), 'without that look the band went too');
  const low = Trouble.bands(lanes, true, [], across).low, top = Math.max(...lanes[2].filter((p) => p.y > 0.7).map((p) => p.rise)); assert.ok(low > top * 0.8 && low <= top * 1.2, `${low} ${top}`); assert.equal(Trouble.bands(lanes, false).low, 0);
});
test('every source file can be read by the browser', () => { // app.js and the other files of the page are not loaded by this test, so a leftover of a merge would go unseen
  for (const f of require('node:fs').readdirSync(__dirname).filter((n) => n.endsWith('.js'))) assert.doesNotThrow(() => new (require('node:vm').Script)(`(function(){${require('node:fs').readFileSync(`${__dirname}/${f}`, 'utf8')}\n})`), f);
});
test('28S against 18S: a wide band counts as fully as a narrow one, and a band that is cut off says so', () => {
  const body = read('study.js').match(/^function rnaRatio[\s\S]*?^}/m)[0], w = 300, h = 1000, y = [0.4, 0.6], lane = { x: 0.5, marks: [{ y: y[0], form: '28S' }, { y: y[1], form: '18S' }] };
  const ratio = (wide, gain = 1) => { // 28S holds 1.5 times as much as 18S
    const data = Float32Array.from({ length: w * h }, (_, i) => { const v = (Math.floor(i / w) + 0.5) / h; return Math.min(1, gain * (0.05 + 0.3 * 1.5 * 0.007 / wide[0] * Math.exp(-(((v - y[0]) / wide[0]) ** 2) / 2) + 0.3 * 0.007 / wide[1] * Math.exp(-(((v - y[1]) / wide[1]) ** 2) / 2))); });
    const tone = { channel: 'grey', dark: false }, base = Calc.base({ w, h, ch: 1, data }, tone), over = Calc.overexposed({ w, h, ch: 1, data }, tone), make = new Function('profileOf', 'overOf', 'baseOf', `${body}; return rnaRatio`);
    return make((g, l) => Calc.profile(base, false, Calc.borders([0.5], l.x)), () => over, () => base)({ lanes: [lane] }, lane);
  };
  for (const wide of [[0.007, 0.007], [0.014, 0.007], [0.007, 0.014], [0.018, 0.018]]) { const v = ratio(wide); close(v.r, 1.5, 0.05, wide.join()); assert.equal(v.over, 0); }
  assert.ok(ratio([0.007, 0.007], 4).over > 0.05);
});
test('overexposed: in a 16-bit photo only if the light really was cut off', () => {
  const pic = (f) => Calc.picture({ w: 200, h: 200, channels: 1, bits: 16, float: false, data: Uint16Array.from({ length: 40000 }, (_, i) => f(i)) }), tone = { channel: 'grey', dark: false }, share = (p, dark = false) => Calc.overexposed(p, { ...tone, dark }, p.ends).share;
  const light = (top) => (i) => Math.min(top, 300 + (i % 200 < 40 ? 4700 + (i * 7919) % 97 / 8 : (i * 31) % 50)); // broad bands of about 5000
  assert.equal(share(pic(light(65535))), 0, 'bands far below the end'); assert.ok(share(pic(light(4095))) > 0.15, 'a camera with 12 bits'); assert.equal(share(pic((i) => 6000 - light(65535)(i)), true), 0, 'dark bands above 0');
  const shot = (top) => { const p = pic(light(top)); return Sources.exposure(p.data, false, p.ends, (p.hi - p.lo) / p.top); };
  assert.equal(shot(65535).full, 0); assert.ok(shot(4095).full > 0.15); assert.equal(Sources.bestExposure([shot(4095), shot(65535)], 0.0005), 1);
});
test('the same ladder twice in one lane: two rows, but not for evenly spaced bands', () => {
  const [n, part, , , wide, like] = Calc.K.twins, two = (list) => { const q = Calc.again(list.map(([y, rise]) => ({ y, rise }))); return q.n >= n && q.part >= part && q.wide >= wide && q.like <= like ? q.at : 0; };
  const ladder = [[0.1, 0.3], [0.12, 0.2], [0.145, 0.5], [0.18, 0.2], [0.23, 0.3], [0.3, 0.25]], low = ladder.map(([y, r]) => [y + 0.5, r * 0.8]);
  const at = two([...ladder, ...low]); assert.ok(at > 0.3 && at < 0.6, `${at}`);
  assert.ok(two([...ladder, ...low.slice(1)]) > 0, 'one band may be missing');
  assert.equal(two(ladder), 0); assert.equal(two(Array.from({ length: 14 }, (_, i) => [0.1 + i * 0.06, 0.3])), 0, 'a ruler or an even ladder');
  assert.equal(two([...ladder, ...low.map(([y, r], i) => [y, i % 2 ? r * 4 : r / 4])]), 0, 'other strengths');
});
test('two lanes with the same bands: also a little higher or lower, but not with other bands', () => {
  const [, part, n] = Calc.K.sameBands, lane = (ys) => ys.map((y) => ({ y, rise: 0.2 })), same = (a, b) => { const q = Calc.matched(lane(a), lane(b)); return q.n >= n && q.part >= part; }, ys = [0.1, 0.13, 0.17, 0.22, 0.28, 0.36, 0.46, 0.58, 0.73];
  assert.ok(same(ys, ys)); assert.ok(same(ys, ys.map((y) => y + 0.03)), 'a slanted gel'); assert.ok(same(ys, [...ys.slice(0, 4), ...ys.slice(5)]), 'one band missing');
  assert.ok(!same(ys, ys.map((y) => 0.8 * y + 0.1)), 'another ladder'); assert.ok(!same(ys.slice(0, 5), ys.slice(0, 5)), 'too few bands'); assert.ok(!same(ys, Array.from({ length: 40 }, (_, i) => i / 40)), 'noise');
});
test('two rows without asking: a strong second row halfway, seen in two ways', () => {
  const w = { two: 0.52, strong: 5, clear: false }, both = (more, y = 0.5, dark = false) => Wells.both({ ...w, ...more }, () => y, dark);
  assert.ok(both({})); assert.ok(!both({ strong: 4 })); assert.ok(!both({ two: 0.42 }, 0.42)); assert.ok(!both({}, 0), 'only one of the two sees it'); assert.ok(!both({}, 0.4)); assert.ok(!both({}, 0.5, true)); assert.ok(both({ clear: true }, 0.5, true));
});

test('a last well too many is no well', () => {
  const rises = Array(16).fill(10); rises[15] = 1;
  assert.equal(Wells.spare(rises, [0.9, 0.1]), 15); assert.equal(Wells.spare([...rises].reverse(), [0.1, 0.9]), 0);
  assert.equal(Wells.spare(rises, [0.1, 0.1]), 15, 'two faint ends: the one without a band');
  assert.equal(Wells.spare(rises, [0.9, 0.8]), -1, 'a clear well stays');
  assert.equal(Wells.spare(Array(16).fill(10), [0.9, 0.1]), -1, 'a loaded lane stays');
  assert.equal(Wells.spare(rises.slice(1), [0.9, 0.1]), -1, 'as many as a comb has'); assert.equal(Wells.spare(rises, undefined), -1);
});
test('the row of wells tells how clear its two ends are', () => {
  const { W, H } = Wells, score = new Float32Array(W * H).fill(-4); for (let k = 0; k < 6; k++) for (let y = 30; y < 34; y++) for (let x = 20 + k * 16; x < 28 + k * 16; x++) score[y * W + x] = k === 5 ? 0.5 : 4;
  const r = Wells.row(score); assert.equal(Math.round((r.to - r.from) / r.p) + 1, 6); assert.ok(r.ends[0] > 1); assert.ok(r.ends[1] < r.ends[0] / 2, r.ends.join());
});
test('a weak band that stands by itself in a DNA gel: only if it is very clear, and not just below the wells', () => {
  const body = read('app.js').match(/^function bandsIn[\s\S]*?^}/m)[0], w = 300, h = 600, xs = [0.2, 0.5, 0.8], base = { w, h, grey: new Float32Array(w * h).fill(0.1) };
  const spot = (y, clear) => ({ y, rise: 0.05, clear, from: y - 0.01, to: y + 0.01 }), weak = [spot(0.15, 40), spot(0.5, Calc.K.alone + 1), spot(0.7, Calc.K.alone - 1)], all = new Map(xs.map((x) => [x, []]));
  const kinder = Object.assign(Object.create(Calc), { lone: () => weak }), seen = (kind, wells) => { const g = { kind, tone: { dark: false }, lanes: xs.map((x) => ({ x, ladder: false })) }; return new Function('peaksOf', 'natural', 'baseOf', 'lineOf', 'wellsOf', 'sizeAtOf', 'alongEdge', 'Calc', 'Wells', `${body}; return bandsIn`)(() => Object.assign(all, { low: 0 }), (k) => k.lanes, () => base, () => new Float32Array(h), () => wells, () => 0, () => false, kinder, Wells)(g, g.lanes[1], true).map((b) => b.y); };
  assert.deepEqual(seen('dna', { sure: true, top: 0.1 }), [0.5]); assert.deepEqual(seen('dna', {}), [0.15, 0.5], 'without a sure row of wells the height says nothing'); assert.deepEqual(seen('protein', {}), [0.15, 0.5, 0.7]);
});
test('the crop shows a whole comb: the wells count, and a lane on a well stays as it is', () => {
  const body = read('app.js').match(/^function wholeComb[\s\S]*?^}/m)[0], row = Array.from({ length: 8 }, (_, i) => 0.06 + i * 0.125), lane = (x, more) => ({ x, name: '', show: true, ladder: false, marks: [], ...more });
  const run = (lanes, { wells = row, loaded = () => 1, ...more } = {}) => { const g = { kind: 'dna', tone: { dark: false }, lanes, ...more }; g.auto ??= JSON.stringify(g.lanes); new Function('wellsOf', 'lineOf', 'sameBands', 'moreLadders', 'toMiddle', 'Calc', 'Wells', `${body}; return wholeComb`)(() => Object.assign([...wells], { sure: true, pitch: 0.125 }), (_, l) => l, () => {}, () => [], () => {}, Object.assign(Object.create(Calc), { fine: (l) => [{ rise: loaded(l) }] }), Wells)(g); return g.lanes; };
  const some = row.slice(1).map((x, i) => lane(x + 0.01, i === 2 ? { ladder: true, name: 'M' } : {})), now = run(some);
  assert.equal(now.length, 8); assert.equal(now[0].x, row[0]); assert.equal(now[3], some[2], 'the ladder lane is the same one, now with the right number');
  assert.equal(run(some, { wells: row.slice(1) }), some, 'seven wells are no whole comb'); assert.equal(run(some, { auto: '' }), some, 'what the user changed stays'); assert.equal(run(some, { pair: 1 }), some);
  const off = [...some.slice(1), lane(0.99)]; assert.equal(run(off).length, 7, 'a loaded lane beside the wells: nothing changes'); assert.equal(run([...off, lane(0.5)], { loaded: (l) => (l.x > 0.95 || l.x === 0.5 ? 0.01 : 1) }).length, 8);
});
test('a ladder that lies higher or lower than the known one, as in a bent gel, must fit by itself', () => {
  const at = (s, by = 0, more = 0) => 0.1 + by + (0.75 + more) / (1 + (s / 1500) ** Calc.K.h), lane = (key, by, more, rise = 30) => Ladders[key].sizes.map((s) => ({ y: at(s, by, more), rise, clear: 50 })).filter((p) => p.y > 0.03 && p.y < 0.97).sort((a, b) => a.y - b.y);
  const marks = Ladders.neb1k.sizes.map((size) => ({ size, y: at(size) })), mine = { neb1k: Ladders.neb1k, neb100: Ladders.neb100 }, look = (p, list = mine, top = 30) => Calc.along(marks, p, list, top);
  assert.equal(look(lane('neb1k', 0.04))?.key, 'neb1k'); assert.equal(look(lane('neb1k', -0.04))?.key, 'neb1k');
  assert.equal(look(lane('neb1k', 0.08)), null, 'too far off'); assert.equal(look(lane('neb1k', 0, 0.2)), null, 'not the same distance for every band');
  assert.equal(look(lane('neb1k', 0.04), { neb100: Ladders.neb100 }), null, 'another ladder than the user has: no name'); assert.equal(look(lane('neb1k', 0.04), mine, 400), null, 'far too weak');
  assert.equal(look([0.2, 0.33, 0.41, 0.55, 0.6, 0.72].map((y) => ({ y, rise: 30 }))), null, 'a sample'); assert.equal(Calc.along(marks.slice(0, 4), lane('neb1k', 0.04), mine, 30), null, 'too few known sizes');
});
test('two rows agree on a ladder: a second kind of ladder in a row that was certain keeps its name', () => {
  const body = read('app.js').match(/^function bothRows[\s\S]*?^}/m)[0], lane = (fit, key = '') => ({ ladder: true, name: 'M', key, marks: [], fit });
  const run = (sure) => { const row = (lanes) => ({ kind: 'dna', ladder: 'neb100', others: ['neb1k'], lanes }), pair = [row([lane('neb100'), lane('neb1k', 'neb1k')]), row([lane('neb100')])];
    new Function('ownLadders', 'laddersFor', 'certain', 'laddersOf', 'profileOf', 'setKind', 'findLadder', 'Calc', `${body}; return bothRows`)(() => ['neb100', 'neb1k'], () => Ladders, (k) => !k.others.length, () => [], (_, l) => l, () => {}, () => {}, Object.assign(Object.create(Calc), { fine: (l) => Object.assign(Array(9).fill(0), { fit: l.fit }), fit: (P, sizes) => ({ score: Ladders[P.fit].sizes === sizes ? 9 : 1 }), among: () => ['neb100', 'neb1k'] }))(pair, sure);
    return pair; };
  const [a, b] = run(['neb100', '']); assert.deepEqual(a.lanes.map((l) => l.key), ['', 'neb1k']); assert.deepEqual([a.ladder, b.ladder, a.others, b.others], ['neb100', 'neb100', [], []]);
  const even = run(['', '']); assert.deepEqual(even[0].lanes.map((l) => l.key), ['', ''], 'a row that was not certain: as before');
});
test('a large size is missing: no sizes above the thickest band', () => {
  const all = Ladders.neb1k.sizes.map((size, i) => ({ size, y: 0.1 + i * 0.05 })), some = all.filter((m) => m.size !== 5000), named = (marks) => Calc.allLarge(marks, Ladders.neb1k).map((m) => m.size);
  assert.equal(Calc.allLarge(all, Ladders.neb1k), all); assert.deepEqual(named(some), [3000, 2000, 1500, 1000, 500]); assert.deepEqual(named(all.filter((m) => m.size !== 1000)).length, 9, 'a small one missing: the rest stays');
});
test('the largest size and one more are missing: no sizes above the foot of the large ones', () => {
  const marks = (key, ...gone) => Ladders[key].sizes.map((size, i) => ({ size, y: 0.1 + i * 0.05 })).filter((m) => !gone.includes(m.size)), named = (key, ...gone) => Calc.noCount(marks(key, ...gone), Ladders[key]).map((m) => m.size);
  assert.deepEqual(named('neb1k', 10000, 4000), [3000, 2000, 1500, 1000, 500]); assert.deepEqual(named('neb100', 1517, 900), [500, 400, 300, 200, 100]);
  assert.equal(named('neb1k', 10000).length, 9, 'only the largest is missing'); assert.equal(named('neb1k', 8000, 4000).length, 8, 'the largest is there'); assert.equal(named('neb1k', 10000, 500).length, 8, 'the other one is small');
  assert.equal(named('neb100', 1517, 1200, 900).length, 9, 'the largest one left is a thick band: that one is sure'); assert.equal(named('neb100', 1517, 1200, 1000).length, 5);
  assert.equal(named('gr1kp', 20000, 10000).length, 13, 'another ladder: as before');
});
test('a 1 kb ladder without its lowest size and without a thick 3000 band lies some bands off: no sizes', () => {
  const h = 1000, { sizes, bright } = Ladders.neb1k, at = (i) => 0.1 + i * 0.08, made = (thick) => { const v = new Float32Array(h); sizes.forEach((s, i) => { for (let y = 0; y < h; y++) v[y] += (s === thick ? 0.9 : 0.3) * Math.exp(-(((y / h - at(i)) / 0.008) ** 2)); }); return v; };
  const marks = sizes.map((size, i) => ({ size, y: at(i) })), short = marks.slice(0, -1);
  assert.deepEqual(Calc.slid(short, made(5000), sizes, bright), [], 'another band is the thick one');
  assert.equal(Calc.slid(short, made(3000), sizes, bright), short); assert.equal(Calc.slid(marks, made(5000), sizes, bright), marks, 'the lowest size is there'); assert.equal(Calc.slid(short, made(5000), sizes, Ladders.neb100.bright), short, 'only for the ladder with one thick band');
});
test('strong bands of a ladder lane that have no size are counted: another brand', () => {
  const { sizes } = Ladders.neb1k, marks = sizes.map((size, i) => ({ size, y: 0.3 + i * 0.05 })), at = (...extra) => [...marks.map((m) => ({ y: m.y, rise: 0.5 })), ...extra.map(([y, rise = 0.5]) => ({ y, rise }))], n = (...extra) => Calc.beyond(marks, at(...extra), sizes);
  assert.equal(n(), 0); assert.equal(n([0.325], [0.8]), 2, 'between the marks and below the smallest size'); assert.equal(n([0.325, 0.2], [0.308]), 0, 'a weak one, and the other edge of a band');
  assert.equal(n([0.2], [0.25]), 2, 'just above the largest size'); assert.equal(n([0.05]), 0, 'the wells'); assert.equal(Calc.beyond(marks.slice(1), at([0.2], [0.25]).slice(1), sizes), 0, 'the largest size is missing: those are large sizes');
  assert.equal(Calc.beyond(marks, at([0.8], [0.9]), [...sizes.slice(0, -1), 100].map((s, i) => (i === 9 ? 100 : s))), 0, 'below a small size primers can lie');
  assert.equal(Calc.beyond(marks.slice(0, 4), at([0.7], [0.8]), sizes), 0, 'four marks are too few');
});
test('a second ladder in the final frame: only one the lab has, and not with a strong band left without a size', () => {
  const src = read('app.js'), more = src.match(/^function moreLadders[\s\S]*?^}/m)[0], second = src.match(/^function secondLadder.*$/m)[0], dna = { a: { sizes: [9], bright: [] }, b: { sizes: [8], bright: [] } };
  const run = ({ own = ['a', 'b'], left = 0, changed = false } = {}) => {
    const lane = (x, ladder) => ({ x, name: '', show: true, ladder, key: '', marks: ladder ? [1, 2, 3, 4, 5] : [] }), g = { kind: 'dna', tone: { dark: false }, ladder: 'a', lanes: [lane(0.2, false), lane(0.5, true), lane(0.8, false)] }; g.auto = changed ? '' : JSON.stringify(g.lanes);
    const calc = { K: Calc.K, profile: () => [], fine: (p) => p, beside: (_, p) => (p.fits ? { key: 'b' } : null), along: () => null, finish: () => [{ size: 8, y: 0.4 }], allLarge: (m) => m, beyond: () => left };
    new Function('certain', 'profileOf', 'laddersFor', 'ownLadders', 'ladderOf', 'baseOf', 'clearHalf', 'toMiddle', 'Calc', `${more}\n${second}; return secondLadder`)(() => true, (_, l) => Object.assign([], { fits: l.x === 0.8 }), () => dna, () => own, () => 'a', () => ({}), () => [0, 1], () => {}, calc)(g);
    assert.equal(g.auto === JSON.stringify(g.lanes), !changed); return g.lanes.map((l) => (l.ladder ? l.key || 'a' : ''));
  };
  assert.deepEqual(run(), ['', 'a', 'b']); assert.deepEqual(run({ own: ['a'] }), ['', 'a', ''], 'not a ladder of the lab'); assert.deepEqual(run({ left: 1 }), ['', 'a', ''], 'a strong band without a size'); assert.deepEqual(run({ changed: true }), ['', 'a', ''], 'the user changed something');
});
test('a mark does not move to the dip between its band and the next one without a mark', () => {
  const lane = (low) => Float64Array.from({ length: 1000 }, (_, i) => { const y = (i + 0.5) / 1000, hill = (m, high) => high * Math.exp(-(((y - m) / 0.006) ** 2)); return 0.1 + Math.max(hill(0.5, 0.5), hill(0.515, 0.51), y > 0.5 && y < 0.515 ? low : 0) + hill(0.2, 0.8); });
  const two = lane(0.3), mid = (...a) => Calc.amid(...a)[0];
  assert.ok(mid(two, [0.5005]) > 0.504, 'not told of the other band');
  assert.equal(mid(two, [0.5005], [0.5005, 0.5155]), 0.5005); assert.equal(mid(two, [0.5155], [0.5005, 0.5155]), 0.5155);
  assert.ok(mid(lane(0.49), [0.5005], [0.5005, 0.5155]) > 0.504, 'hardly a dip: the two edges of one band');
});
test('a protein ladder that the user ticked is suggested before one that is not ticked', () => {
  const body = read('app.js').match(/^function likelyFirst[\s\S]*?^}/m)[0], run = (ladder, others, mine, more) => { const g = { kind: 'protein', tone: { dark: true }, lanes: [{ ladder: true, marks: [] }], ladder, others, ...more }; new Function('Ladders', 'Order', 'recall', 'ownLadders', 'profileOf', 'g', body + ' likelyFirst(g);')(Ladders, { keys: ['neb100', 'neb1k'] }, () => mine, () => mine, () => [], g); return [g.ladder, ...g.others]; };
  assert.deepEqual(run('prplus', ['pr', 'pp'], ['neb100', 'pp']), ['pp', 'prplus', 'pr'], 'still a question');
  assert.deepEqual(run('prplus', ['pp'], ['neb100']), ['prplus', 'pp'], 'no protein ladder ticked'); assert.deepEqual(run('prplus', ['pp'], ['pp', 'prplus']), ['prplus', 'pp'], 'both ticked: the fit decides');
  assert.deepEqual(run('prplus', [], ['pp']), ['prplus'], 'a certain name stays'); assert.deepEqual(run('prplus', ['pp'], ['pp'], { picked: true }), ['prplus', 'pp'], 'what the user chose stays');
});
