// node look-table.js    (needs Playwright, which is not part of the tool)
// The three screens in a real browser: the crop, two rows of wells, many lanes, the caption, sketching, the finder, and every window size. All pictures are invented.
const { chromium } = require('playwright');
const assert = require('node:assert');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js'), help = require('./look-help.js'), dir = `${__dirname}/shots/`, url = `file://${__dirname}/dist/${TOOL.file}`;
execFileSync(process.execPath, [`${__dirname}/build.js`]);
fs.mkdirSync(dir, { recursive: true });
const ALL = ['photo', 'gel', 'paper', 'crop', 'light', 'lanes', 'fill', 'bands', 'compare', 'notes', 'remarks', 'figure', 'gels'];
// Runs in the page (the tick boxes in the list of lanes are 16 px, but far enough apart: WCAG 2.5.8): what does not fit, is too small to hit, or is hard to read.
const faults = () => {
  const out = [], seen = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.getBoundingClientRect().width > 0;
  if (document.documentElement.scrollWidth > innerWidth) out.push('wider than the window');
  for (const e of document.querySelectorAll('button, select, summary, input:not([type=file])')) if (seen(e) && !e.closest('label.check, #saveFor label') && !(e.type === 'checkbox' && e.closest('#laneList'))) { const b = e.getBoundingClientRect(); if (b.height < 23.5 && !e.matches('input[type=range]')) out.push(`low: ${e.id || e.className || e.textContent.slice(0, 20)} ${b.height.toFixed(0)}`); }
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), rgb = (s) => { c.clearRect(0, 0, 1, 1); c.fillStyle = s; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data]; }, light = ([r, g, b]) => [r, g, b].map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  for (const e of document.querySelectorAll('header *, #work *')) {
    if (e.closest('svg, #overlay, #paper, #figure') || e.matches(':disabled, option') || !seen(e) || ![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) continue;
    let at = e, back = [0, 0, 0, 0]; while (at && back[3] < 250) { back = rgb(getComputedStyle(at).backgroundColor); at = at.parentElement; } if (back[3] < 250) back = [255, 255, 255];
    const [a, b] = [light(rgb(getComputedStyle(e).color)), light(back)].sort((p, q) => q - p), ratio = (a + 0.05) / (b + 0.05); if (ratio < 4.5) out.push(`pale: ${e.textContent.trim().slice(0, 30)} ${ratio.toFixed(1)}`);
  }
  return [...new Set(out)];
};
const near = (a, b, far, say) => assert.ok(Math.abs(a - b) <= far, `${say}: ${a} and ${b}`);
(async () => {
  const browser = await chromium.launch(), problems = [];
  const open = async (options = {}) => { const context = await browser.newContext({ locale: 'nl-NL', viewport: { width: 1366, height: 768 }, acceptDownloads: true, ...options }); await context.route(/^https?:/, (r) => r.abort()); const page = await context.newPage(); page.setDefaultTimeout(120000); page.on('pageerror', (e) => problems.push(e.message)); await page.goto(url); return page; };
  // every screen and tool in every window size, in both languages and colours
  const sizes = async () => {
    const page = await open(); await page.click('#example'); await page.waitForSelector('#work:not([hidden])'); const file = await page.evaluate(() => projectText()), bad = [];
    await page.context().close();
    await Promise.all([[1280, 720, 'nl-NL', 'light'], [1366, 768, 'en-GB', 'dark'], [1920, 1080, 'nl-NL', 'dark'], [390, 844, 'nl-NL', 'light'], [800, 1000, 'en-GB', 'light']].map(async ([width, height, locale, colorScheme]) => {
      const p = await open({ viewport: { width, height }, locale, colorScheme }); await p.setInputFiles('#files', { name: 'x.gelproject', mimeType: 'application/json', buffer: Buffer.from(file) }); await p.waitForSelector('#work:not([hidden])');
      for (const s of ALL) { await help.go(p)(s); await p.waitForTimeout(60); for (const f of await p.evaluate(faults)) bad.push(`${width} ${locale} ${colorScheme} ${s}: ${f}`); if (['photo', 'gel', 'paper'].includes(s)) await p.screenshot({ path: `${dir}table-${width}-${s}.png` }); }
      const ratio = await p.evaluate(() => { go('gel'); const b = document.querySelector('#strips svg').getBoundingClientRect(), [w, h] = Calc.frameSize(gel().quad); return b.height / b.width / (h / w); }); near(ratio, 1, 0.01, `the shape at ${width}`);
      await p.context().close();
    }));
    assert.deepEqual(bad, []);
  };
  // the finder: every line opens its own part, without an error
  const finder = async () => {
    const page = await open(); await page.click('#example'); await page.waitForSelector('#work:not([hidden])');
    const wrong = await page.evaluate(async () => {
      const bad = [];
      for (const [, list] of TOOLS) for (const [key, to, id] of list) {
        if (typeof to === 'function' || id === 'layoutPick') continue; openTool(to, id ?? ''); await new Promise((r) => setTimeout(r, 0));
        if (id) { const e = $(id), box = e.closest('details'); if (!e.closest('[data-step]:not([hidden])') || box && !box.open || !(e.checkVisibility() || box?.checkVisibility())) bad.push(key); } if (step !== to) bad.push(key + ' ' + step);
      }
      return bad;
    });
    assert.deepEqual(wrong, []);
    await help.go(page)('gel'); await page.keyboard.press('Control+k'); await page.keyboard.type('ladder'); assert.ok(await page.locator('#toolList button').count() >= 2); await page.keyboard.press('Escape'); assert.ok(await page.isHidden('#tools')); await page.keyboard.press('Control+k'); await page.keyboard.type('qqqq'); assert.equal(await page.locator('#toolList button').count(), 0); await page.keyboard.press('Escape');
    await help.tool(page)('other'); assert.equal(await page.locator('#tabs button').first().innerText(), 'Photo'); assert.ok(await page.isHidden('#tools')); await page.context().close();
  };
  // the crop, by hand, and what follows from it on the other two screens
  const crop = async () => {
    const page = await open(), look = (f, a) => page.evaluate(f, a), go = help.go(page); await page.click('#example'); await page.waitForSelector('#work:not([hidden])'); await go('photo');
    const pull = async (id, dx, dy) => { const b = await page.locator(`#overlay [data-h=${id}]`).last().boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx / 2, y + dy / 2); await page.mouse.move(x + dx, y + dy); await page.mouse.up(); };
    const area = () => look(() => { const [w, h] = Calc.frameSize(gel().quad); return { w, h, lanes: gel().lanes.length, seen: gel().away?.length ?? 0 }; }), a = await area();
    await pull('e1', -150, 0); const b = await area(); assert.ok(b.w < a.w * 0.9 && b.lanes < a.lanes && b.lanes + b.seen === a.lanes, JSON.stringify([a, b])); near(b.h, a.h, 1, 'the height stays'); assert.match(await page.innerText('#photoAsk'), /Buiten de lijn/); await page.screenshot({ path: dir + 'table-crop.png' });
    await go('gel'); assert.equal(await page.locator('#strips .laneFoot').count(), b.lanes); near(await look(() => { const k = document.querySelector('#strips svg').getBoundingClientRect(); return k.height / k.width; }), b.h / b.w, 0.01, 'Lanes has the crop');
    await go('paper'); near(await look(() => { const [, , w, h] = paperInfo.info[0].pic; return h / w; }), b.h / b.w, 0.01, 'the figure has the crop');
    await page.click('#undo'); assert.equal((await area()).lanes, a.lanes, 'undo brings the lanes back'); await go('photo'); await pull('c0', 60, 60); await pull('c0', -60, -60); const c = await area(); near(c.w, a.w, 3, 'there and back'); assert.equal(c.lanes, a.lanes);
    // turning keeps the user's own crop
    await pull('e2', 0, -40); const d = await area(); await page.click('#turnUp'); await page.fill('#photoAngle', '4'); await page.press('#photoAngle', 'Tab'); const e = await area(); near(e.w, d.w, 1, 'the width after turning'); near(e.h, d.h, 1, 'the height after turning'); await page.context().close();
  };
  // two rows of wells under each other, and 26 lanes. An invented gel
  const rows = async () => {
    const page = await open(), look = (f, a) => page.evaluate(f, a), go = help.go(page);
    await look(async () => {
      const w = 1500, h = 1000, n = 13, data = new Uint8Array(w * h * 3), [mid, slope_] = Calc.CURVE.dna; let seed = 3; const grey = new Float32Array(w * h).map(() => 40 + 6 * ((seed = seed * 48271 % 2147483647) / 2147483647)), X = (k) => 70 + 113 * k;
      const box = (x, y, high, a) => { for (let j = -22; j <= 22; j++) for (let i = -45; i <= 45; i++) grey[(Math.round(y) + j) * w + x + i] += a / (1 + Math.exp((Math.abs(j) - high) / 1.2)) / (1 + Math.exp((Math.abs(i) - 36) / 1.5)); };
      [60, 540].forEach((top) => { for (let k = 0; k < n; k++) box(X(k), top, 8, -30); for (const s of Ladders.neb100.sizes) box(X(0), top + 40 + 360 / (1 + (s / mid) ** slope_), 1.5, Ladders.neb100.bright.includes(s) ? 140 : 90); for (let k = 1; k < n; k++) box(X(k), top + 180 + 10 * (k % 5), 5, 140); });
      grey.forEach((v, i) => data.fill(Calc.clamp(v, 0, 255), i * 3, i * 3 + 3)); const g = await addPhoto('twee rijen.tif', { w, h, channels: 3, data, bits: 8, float: false }, null); S.gels = [g]; now = g.id; past = []; future = []; ready(g); go('photo');
    });
    assert.equal(await look(() => S.gels.length), 2, 'a clear second row is split by itself');
    // a second row that is less clear: split if both halves have the same ladder, otherwise the program asks and nothing has changed
    assert.deepEqual(await look(() => {
      const own = [S.gels, now, past, future], [darker, both, which] = [Wells.darker, Wells.both, Calc.which], raw = photos.get(S.gels[0].id), out = [];
      for (const same of [true, false]) {
        const id = nextId++, g = { ...structuredClone(S.gels[0]), id, quad: null, lanes: [], pair: 0, single: false, done: false, loose: null, others: [], two: 0, auto: '', away: [], seen: [] }; photos.set(id, raw); g.quad = whole(g); g.shot = id; S.gels = [g]; now = id;
        cache.clear(); Wells.darker = Wells.both = () => false; if (!same) Calc.which = (...a) => ({ ...which(...a), others: ['gr1k'] }); const next = nextId, said = ready(g); Wells.darker = darker; Wells.both = both; Calc.which = which;
        out.push([S.gels.length, said[0], !!S.gels[0].two, S.gels[0] === g, nextId - next, photos.has(next), now === id]); for (const k of S.gels) photos.delete(k.id); S.gels = own[0]; now = own[1];
      }
      cache.clear(); [S.gels, now, past, future] = own; return out;
    }), [[2, 'rowsFound', false, false, 1, true, true], [1, 'twoRows', true, true, 0, false, true]]);
    const state = () => look(() => S.gels.map((g) => [g.lanes.length, Math.round(Calc.frameSize(g.quad)[1]), !!g.pair])), two = await state(); assert.equal(two.length, 2); assert.deepEqual(two.map((r) => r[0]), [13, 13]); assert.ok(two.every((r) => r[2]));
    await page.screenshot({ path: dir + 'table-rows-photo.png' }); const line = await page.locator('#overlay [data-h=split]').boundingBox(); await page.mouse.move(line.x + 300, line.y + line.height / 2); await page.mouse.down(); await page.mouse.move(line.x + 300, line.y + 8); await page.mouse.move(line.x + 300, line.y + 15); await page.mouse.up(); const moved = await state(); assert.ok(moved[0][1] > two[0][1] && moved[1][1] < two[1][1], 'the line between the rows moves'); near(moved[0][1] + moved[1][1], two[0][1] + two[1][1], 2, 'together as high'); await page.click('#undo'); assert.deepEqual(await state(), two);
    await go('gel'); assert.equal(await page.locator('#strips .laneFoot').count(), 26); assert.deepEqual([(await page.locator('#strips .laneFoot b').allInnerTexts()).at(0), (await page.locator('#strips .laneFoot b').allInnerTexts()).at(-1)], ['M', '24']); await page.screenshot({ path: dir + 'table-rows-lanes.png' });
    assert.equal(await look(() => S.gels.flatMap((g) => g.lanes.filter((l) => !l.ladder && foundIn(g, l).length === 1)).length), 24, 'one band in every sample lane');
    const wide = await look(() => [...document.querySelectorAll('#strips .laneFoot')].map((e) => e.getBoundingClientRect().width)); assert.ok(Math.min(...wide) >= 24, 'every lane can be hit');
    await go('paper'); const pics = await look(() => paperInfo.info.map((k) => k.pic)); near(pics[0][0], pics[1][0], 0.1, 'under each other'); assert.ok(pics[1][1] > pics[0][1] + pics[0][3]); near(pics[0][2] / pics[1][2], 1, 0.01, 'as wide'); assert.match(await page.inputValue('#paperCaption'), /[Bb]eide rijen/); await page.screenshot({ path: dir + 'table-rows-figure.png' });
    const text = await look(() => projectText()), was = await state(); await page.setInputFiles('#files', { name: 'x.gelproject', mimeType: 'application/json', buffer: Buffer.from(text) }); await page.waitForTimeout(800); assert.deepEqual(await state(), was, 'the project keeps the rows'); assert.equal(await look(() => units().length), 1);
    await go('photo'); await page.locator('#photoAsk button', { hasText: 'één' }).click(); assert.equal((await state()).length, 1, 'and one gel again'); await go('gel'); await go('photo'); assert.equal((await state()).length, 1, 'and it stays so'); await page.click('#undo'); assert.equal((await state()).length, 2); await page.context().close();
  };
  // a ruler over the outer half of the last lane: its marks are no bands, a band in the other half still is
  const ruled = async () => {
    const page = await open({ viewport: { width: 1360, height: 860 } }), make = (band, line = 0, n = 7) => page.evaluate(async ([band, line, n]) => {
      const w = 900, h = 1000, data = new Uint8Array(w * h * 3), grey = new Float32Array(w * h).fill(40), box = (x, y, high, a, half) => { for (let j = -18; j <= 18; j++) for (let i = -half - 8; i <= half + 8; i++) if (x + i >= 0 && x + i < w) grey[(y + j) * w + x + i] += a / (1 + Math.exp((Math.abs(j) - high) / 1.2)) / (1 + Math.exp((Math.abs(i) - half) / 1.5)); };
      for (let k = 0; k < 7; k++) box(90 + 110 * k, 400 + 30 * (k % 4), 5, 120, 36); if (band) box(860, 620, 5, 40, 48); for (let y = 95; y < 960; y += 53) box(892, y, 2, 180, 20); if (line) { box(420, 900, 5, 60, 36); box(line > 400 ? 450 : 420, 940, 3, 40, line); }
      grey.forEach((v, i) => data.fill(Calc.clamp(v, 0, 255), i * 3, i * 3 + 3)); const g = await addPhoto('liniaal.tif', { w, h, channels: 3, data, bits: 8, float: false }, null); S.gels = [g]; now = g.id; past = []; future = [];
      g.quad = [[0, 0], [w, 0], [w, h], [0, h]]; g.lanes = Array.from({ length: 8 }, (_, k) => ({ x: (90 + 110 * k) / w, name: '', show: true, ladder: false, marks: [] }));
      return [peaksOf(g).get(g.lanes[n].x).length, ...bandsIn(g, g.lanes[n], true).map((b) => Math.round(b.y * 100))];
    }, [band, line, n]);
    assert.deepEqual(await make(true), [0, 62], 'the band beside the ruler'); assert.deepEqual(await make(false), [0], 'only the ruler');
    assert.deepEqual((await make(false, 440, 3)).slice(1), [49, 90], 'the edge of the gel is no band, a band just above it is'); assert.deepEqual((await make(false, 150, 3)).slice(1), [49, 90, 94], 'bands that touch those of the neighbours are bands');
    // The same low band in every lane. Protein with noise and nothing else: that band is then the measure. DNA with the first lane further off: between the lanes it is dark, so it is no edge.
    const same = (kind, xs, y, noise) => page.evaluate(async ([kind, xs, y, noise]) => {
      const w = 900, h = 1000, data = new Uint8Array(w * h * 3); let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const near = xs.some((x) => Math.abs(x * w - i) < 24), v = 50 + (near && Math.abs(j - y * h) < 6 ? 110 : 0) + (near && kind === 'dna' && Math.abs(j - 400) < 6 ? 110 : 0) + noise * (rnd() + rnd() - 1); data.fill(Calc.clamp(kind === 'dna' ? v : 255 - v, 0, 255), (j * w + i) * 3, (j * w + i) * 3 + 3); }
      const g = await addPhoto('zelfde.tif', { w, h, channels: 3, data, bits: 8, float: false }, null); S.gels = [g]; now = g.id; past = []; future = []; g.kind = kind; g.tone.dark = kind !== 'dna'; g.quad = [[0, 0], [w, 0], [w, h], [0, h]]; g.lanes = xs.map((x) => ({ x, name: '', show: true, ladder: false, marks: [] }));
      return g.lanes.map((l) => bandsIn(g, l, true).map((b) => Math.round(b.y * 100)).join());
    }, [kind, xs, y, noise]);
    assert.deepEqual(await same('protein', Array.from({ length: 8 }, (_, k) => 0.1 + 0.11 * k), 0.8, 12), Array(8).fill('80'), 'noise is no band'); assert.deepEqual(await same('dna', [0.05, ...Array.from({ length: 9 }, (_, k) => 0.05 + 0.09 * (k + 1.5))], 0.88, 0), Array(10).fill('40,88'), 'primers in every lane are no edge');
    // the same for a ladder: its marks lie on its own bands, not on those of the ruler
    const off = await page.evaluate(async () => {
      localStorage.setItem(`${TOOL.id}:my-ladders`, JSON.stringify(['neb100', 'neb1k'])); const w = 900, h = 1000, data = new Uint8Array(w * h * 3), [mid, slope] = Calc.CURVE.dna, at = (s) => 180 + 720 / (1 + (s / mid) ** slope), grey = new Float32Array(w * h).fill(40), box = (x, y, high, a, half) => { for (let j = -12; j <= 12; j++) for (let i = -half - 8; i <= half + 8; i++) if (x + i >= 0 && x + i < w) grey[(Math.round(y) + j) * w + x + i] += a / (1 + Math.exp((Math.abs(j) - high) / 1.2)) / (1 + Math.exp((Math.abs(i) - half) / 1.5)); };
      for (let k = 0; k < 7; k++) box(90 + 110 * k, 400 + 30 * (k % 4), 5, 90, 36); for (const s of Ladders.neb100.sizes) box(860, at(s), 2, [500, 1000].includes(s) ? 110 : 60, 46); for (let y = 95; y < 960; y += 31) box(892, y, 3, 215, 24);
      grey.forEach((v, i) => data.fill(Calc.clamp(v, 0, 255), i * 3, i * 3 + 3)); const g = await addPhoto('liniaal.tif', { w, h, channels: 3, data, bits: 8, float: false }, null); S.gels = [g]; now = g.id; past = []; future = [];
      g.quad = [[0, 0], [w, 0], [w, h], [0, h]]; g.lanes = Array.from({ length: 8 }, (_, k) => ({ x: (90 + 110 * k) / w, name: '', show: true, ladder: false, marks: [] })); guessLadder(g); const l = g.lanes[7];
      return [g.lanes.map((k) => +k.ladder).join(''), l.ladder && ladderOf(g, l), certain(g), l.marks.length, Math.max(0, ...l.marks.map((m) => Math.abs(m.y * h - at(m.size)))), tightBox(g)[3] - at(100) / h, await (async () => {
        const far = () => Math.max(0, ...l.marks.map((m) => Math.abs(m.y * h - at(m.size)))), out = {}, high = Math.max(...peaksOf(g).get(l.x).map((p) => p.rise)), row = g.lanes;
        out.noise = peaksOf(g).get(l.x).filter((p) => p.rise > high / 5 && !Ladders.neb100.sizes.some((s) => Math.abs(p.y * h - at(s)) < 8)).length; // lines of the ruler that count as bands
        findLadder(g); out.again = l.marks.length >= 9 && far(); // the user picks the same ladder once more
        g.lanes = [row[7], ...row.slice(0, 7)]; findLadder(g); out.moved = l.marks.length >= 9 && far(); g.lanes = row; // another order of the lanes
        out.saved = tidy(JSON.parse(JSON.stringify(g)), g).lanes[7].ruled === true;
        return out;
      })()];
    });
    assert.deepEqual(off.slice(0, 3), ['00000001', 'neb100', true]); assert.ok(off[3] >= 9 && off[4] < 4, `${off}`); assert.ok(off[5] < 0.1, `the crop ends below the ladder, not below the ruler: ${off}`);
    assert.equal(off[6].noise, 0, 'the ruler is no band'); assert.ok(off[6].saved, "kept in a project"); assert.ok(off[6].again && off[6].again < 4 && off[6].moved && off[6].moved < 4, `picked again: ${JSON.stringify(off[6])}`); await page.context().close();
  };
  // a tall gel with two kinds of ladder: it fits in the window, the numbers are those of the figure, and a ruler beside the last lane is not a band
  const tall = async () => {
    const page = await open({ viewport: { width: 1360, height: 860 } }), look = (f, a) => page.evaluate(f, a), go = help.go(page);
    const make = (cut) => look(async (cut) => {
      const w = 1000, h = 1500, n = 10, data = new Uint8Array(w * h * 3), [mid, slope] = Calc.CURVE.dna, grey = new Float32Array(w * h).fill(40), X = (k) => 95 + 90 * k, at = (s) => 200 + 1200 / (1 + (s / mid) ** slope), own = { 0: 'neb100', 9: 'neb1k' };
      const box = (x, y, high, a, half = 28) => { for (let j = -18; j <= 18; j++) for (let i = -half - 8; i <= half + 8; i++) if (x + i >= 0 && x + i < w) grey[(Math.round(y) + j) * w + x + i] += a / (1 + Math.exp((Math.abs(j) - high) / 1.2)) / (1 + Math.exp((Math.abs(i) - half) / 1.5)); };
      for (let k = 0; k < n; k++) if (own[k]) for (const s of Ladders[own[k]].sizes) box(X(k), at(s), 2, 110); else box(X(k), 700 + 30 * (k % 4), 6, 150);
      if (!cut) for (let y = 215; y < 1400; y += 61) box(960, y, 2, 150, 25); // a ruler that lies on the crop line
      grey.forEach((v, i) => data.fill(Calc.clamp(v, 0, 255), i * 3, i * 3 + 3)); const g = await addPhoto('hoog.tif', { w, h, channels: 3, data, bits: 8, float: false }, null); S.gels = [g]; now = g.id; past = []; future = [];
      const right = cut ? X(8) + 5 : 960; g.quad = [[50, 90], [right, 90], [right, 1450], [50, 1450]]; g.lanes = Array.from({ length: cut ? 9 : 10 }, (_, k) => ({ x: Math.min(0.995, (X(k) - 50) / (right - 50)), name: '', show: true, ladder: false, marks: [] }));
      if (!cut) for (const [k, key] of Object.entries(own)) Object.assign(g.lanes[k], { ladder: true, key, name: 'M', marks: Ladders[key].sizes.map((size) => ({ y: (at(size) - 90) / 1360, size })) });
      g.done = true; go('gel'); return cutOff(g).filter((c) => c.side === 'right');
    }, cut);
    assert.deepEqual((await make(true)).map((c) => c.n), [9], 'a lane that is cut through'); await go('gel'); await page.locator('#strips .laneFoot').nth(1).click(); assert.match(await page.locator('.bandList li').first().innerText(), /geen grootte/);
    assert.deepEqual(await make(false), [], 'a ruler is not a band'); await go('gel'); const under = await look(() => Math.max(...[...document.querySelectorAll('#strips .laneFoot')].map((e) => e.getBoundingClientRect().bottom))); assert.ok(under <= 860, `everything is in the window: ${under}`);
    assert.deepEqual(await page.locator('#strips .laneFoot b').allInnerTexts(), ['M1', '1', '2', '3', '4', '5', '6', '7', '8', 'M2']); assert.deepEqual(await look(() => [...document.querySelectorAll('.laneName')].map((e) => e.value || e.placeholder)), ['M1', '1', '2', '3', '4', '5', '6', '7', '8', 'M2']);
    const scale = () => page.locator('#strips .scale').allInnerTexts(); await page.locator('#strips .laneFoot').first().click(); const first = await scale(); await page.locator('#strips .laneFoot').last().click(); const last = await scale(); assert.notDeepEqual(first, last, 'the scale of the chosen ladder'); await page.screenshot({ path: dir + 'table-tall.png' });
    // the sizes of a ladder are gone: click two bands, and the others follow
    const strip = page.locator('#strips svg').first(), marks = (k) => look((i) => gel().lanes[i].marks.map((m) => [m.size, m.y]).sort((a, b) => b[0] - a[0]), k), says = async (x) => assert.match(await page.innerText('#lanePanel'), x);
    const press = async (k, was, size) => { const b = await strip.boundingBox(); await page.mouse.click(b.x + b.width * await look((i) => gel().lanes[i].x, k), b.y + b.height * was.find((m) => m[0] === size)[1]); };
    for (const [k, first, steps] of [[0, /sterkste band is meestal 500/, [[500, /band van 1\.000 bp/], [1000, /Boven 1\.000 bp staan geen groottes/]]], [9, /sterkste band is meestal 3\.000/, [[3000, /onderste duidelijke band/], [500, /Klopt een grootte niet/]]]]) {
      const was = await marks(k); await look((i) => change(() => { gel().lanes[i].marks = []; }), k); await page.locator('#strips .laneFoot').nth(k).click(); await says(first);
      for (const [size, then] of steps) {
        await press(k, was, size); if (size === 3000) await page.screenshot({ path: dir + 'table-click.png' });
        if (size === 500 && k === 9) { assert.equal(await page.getAttribute('#bandIs [value="5000"]', 'aria-disabled'), 'true'); assert.equal(await page.getAttribute('#bandIs [value="500"]', 'aria-disabled'), null); await page.locator('#bandIs [value="5000"]').dispatchEvent('click'); assert.match(await page.innerText('#status'), /hoger op de gel/); }
        await page.click(`#bandIs [value="${size}"]`); assert.equal(await page.innerText('#status'), ''); if (size === 1000 || k === 9 && size === 500) await page.locator('#strips .laneFoot').nth(k ? 3 : 4).click().then(() => page.locator('#strips .laneFoot').nth(k).click()); await says(then);
      }
      const now_ = await marks(k), want = was.filter((m) => k || m[0] <= 1000); assert.deepEqual(now_.map((m) => m[0]), want.map((m) => m[0]), 'the sizes'); now_.forEach(([size, y], i) => near(y, want[i][1], 0.003, `${size}`));
      if (!k) { for (const size of [1200, 1517]) { await press(k, was, size); await page.click(`#bandIs [value="${size}"]`); } assert.deepEqual((await marks(k)).map((m) => m[0]), was.map((m) => m[0]), 'the largest by hand'); }
    }
    const all_ = await marks(0); await look((m) => change(() => { gel().lanes[0].marks = m.filter(([size]) => size <= 500).map(([size, y]) => ({ size, y })); }), all_); await page.locator('#strips .laneFoot').nth(3).click(); await page.locator('#strips .laneFoot').nth(0).click(); await says(/Boven 500 bp staan geen groottes/); // the large sizes were left out on purpose: clicking 1000 only adds 1000
    await press(0, all_, 1000); await page.click('#bandIs [value="1000"]'); assert.deepEqual((await marks(0)).map((m) => m[0]), [1000, 500, 400, 300, 200, 100]); await look((m) => change(() => { gel().lanes[0].marks = m.map(([size, y]) => ({ size, y })); }), all_); await page.locator('#strips .laneFoot').nth(9).click();
    await press(9, await marks(9), 2000); assert.deepEqual(await page.locator('#bandIs [aria-pressed=true]').allInnerTexts(), ['2.000']); await page.screenshot({ path: dir + 'table-clicked.png' });
    await look(() => change(() => { gel().lanes[4].show = false; })); assert.match(await look(() => captionNow()), /laan 4/); await go('paper'); assert.deepEqual(await look(() => gel().lanes.filter((l) => l.show).map((l) => labelOf(gel(), l))), ['M1', '1', '2', '3', '5', '6', '7', '8', 'M2'], 'a lane that is left out keeps its number'); await page.screenshot({ path: dir + 'table-tall-figure.png' }); await page.context().close();
  };
  // the caption, sketching on the figure, and a check that comes back
  const paper = async () => {
    const page = await open(), look = (f, a) => page.evaluate(f, a), go = help.go(page); await page.click('#example'); await page.waitForSelector('#work:not([hidden])'); await go('paper');
    const auto = await page.inputValue('#paperCaption'); await page.fill('#paperCaption', 'Eigen bijschrift'); await page.press('#paperCaption', 'Tab'); assert.equal(await look(() => captionNow()), 'Eigen bijschrift'); await go('gel'); await go('paper'); assert.equal(await page.inputValue('#paperCaption'), 'Eigen bijschrift'); await page.click('#undo'); assert.equal(await page.inputValue('#paperCaption'), auto);
    await page.locator('#paperPens button').nth(1).click(); const f = await page.locator('#paperFigure').boundingBox(), [x, y, w, h, k] = await look(() => { const { pic: [x, y, w, h] } = paperInfo.info[0], b = $('paperFigure').firstElementChild.getBoundingClientRect(); return [b.x, b.y, 0, 0, b.width / paperInfo.w].concat([x, y, w, h]); }).then((v) => [v[0] + (v[5] + v[7] * 0.4) * v[4], v[1] + (v[6] + v[8] * 0.5) * v[4], v[7], v[8], v[4]]); assert.ok(f && w && h && k);
    const notes = await look(() => S.gels[0].notes.length); await page.mouse.click(x, y); assert.equal(await look(() => S.gels[0].notes.length), notes + 1); const n = await look(() => S.gels[0].notes.at(-1)); assert.equal(n.kind, 'mark'); near(n.x, 0.4, 0.03, 'where it was clicked'); near(n.y, 0.5, 0.03, 'where it was clicked'); await page.screenshot({ path: dir + 'table-pen.png' }); await page.click('#undo'); assert.equal(await look(() => S.gels[0].notes.length), notes);
    await help.seen(page); assert.equal(await look(() => leftChecks().length), 0); await look(() => { change(() => { gel().lanes[1].expect = '99999'; }); }); assert.ok(await look(() => leftChecks().length) > 0, 'a new result asks again'); await page.context().close();
  };
  // a ladder that stays open points to the list of the lab's ladders, until one is ticked
  const lab = async () => {
    for (const [width, height, locale] of [[390, 844, 'nl-NL'], [1366, 768, 'en-GB']]) {
      const page = await open({ viewport: { width, height }, locale }), go = help.go(page), line = page.locator('#lanePanel button', { hasText: locale === 'nl-NL' ? 'Aanvinken welke ladders' : 'Tick the ladders' }); await page.click('#example'); await page.waitForSelector('#work:not([hidden])'); await go('gel');
      const unsure = () => page.evaluate(() => { const g = gel(), i = g.lanes.findIndex((l) => l.ladder); g.others = ['neb1k']; g.lanes[i].marks = []; render(); document.querySelectorAll('#strips .laneFoot')[i].click(); });
      assert.equal(await line.count(), 0, 'not beside a ladder with sizes'); await unsure(); assert.equal(await line.count(), 1, `the link at ${width}`); assert.deepEqual(await page.evaluate(faults), []); await page.screenshot({ path: `${dir}table-lab-${width}.png` });
      await line.click(); assert.ok(await page.isVisible('#myLadders')); assert.equal(await page.evaluate(() => step), 'bands'); await page.locator('#myLadders input[value=neb1k]').check(); await go('gel'); await unsure(); assert.equal(await line.count(), 0, 'gone once a ladder is ticked'); await page.context().close();
    }
  };
  // the size of a clicked band: every size in sight, in the order of the ladder, for one click or the keyboard
  const pick = async () => {
    for (const [width, height, locale, colorScheme] of [[390, 844, 'nl-NL', 'light'], [1366, 768, 'en-GB', 'dark']]) {
      const page = await open({ viewport: { width, height }, locale, colorScheme }), look = (f, a) => page.evaluate(f, a), go = help.go(page), phone = width < 700; await page.click('#example'); await page.waitForSelector('#work:not([hidden])'); await go('gel');
      const ladder = (key, custom = '') => look(([key, custom]) => { change(() => { const g = gel(), i = natural(g).findIndex((l) => l.ladder); Object.assign(g, { ladder: key, custom, others: [], picked: true }); lanePick = i; natural(g)[i].marks = []; bandPick = null; }); const g = gel(), l = natural(g)[lanePick], P = Calc.fine(lineOf(g, l)); chooseLane(g, lanePick, P[Math.floor(P.length / 2)].y); return sizesOf(g, l); }, [key, custom]);
      for (const key of ['neb100', 'gr1kp', 'pp']) {
        const sizes = await ladder(key), at = page.locator('#bandIs button'), box = await page.locator('#bandIs').boundingBox(), boxes = await at.evaluateAll((all) => all.map((e) => { const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height, e.scrollWidth > e.clientWidth]; }));
        assert.deepEqual(await at.evaluateAll((all) => all.map((e) => Number(e.value))), [...sizes, 0], 'from large to small, then none'); assert.ok(boxes.every(([x, , w, h, cut]) => x >= 0 && x + w <= width && h >= (phone ? 44 : 32) && !cut), `${key} at ${width}: ${JSON.stringify(boxes)}`); assert.ok(boxes.every(([x, y], i) => !i || y > boxes[i - 1][1] || x > boxes[i - 1][0]), 'in reading order');
        assert.equal(await look(() => document.documentElement.scrollWidth <= innerWidth), true, 'no scrolling sideways'); assert.deepEqual(await page.evaluate(faults), []); await page.screenshot({ path: `${dir}table-sizes-${key}-${width}.png`, fullPage: phone }); assert.ok(box.height <= (phone ? 6 * 44 : 5 * 32) + 1, `${key} stays small: ${box.height}`);
      }
      await ladder('neb100'); assert.deepEqual(await page.locator('#bandIs .asked').evaluateAll((all) => all.map((e) => e.value)), ['500'], 'the asked size, in its own place'); assert.match(await page.getAttribute('#bandIs [value="500"]', 'aria-label'), /500 bp/); assert.ok(await page.getByRole('group', { name: locale === 'nl-NL' ? 'Deze band is' : 'This band is' }).isVisible());
      const mix = await look(() => { const rgb = (c) => c.match(/[\d.]+/g).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }), lum = (c) => { const [r, g, b] = rgb(c); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, e = document.querySelector('#bandIs button:not(.asked):not([aria-pressed=true])'), a = lum(getComputedStyle(e).color), b = lum(getComputedStyle(document.body).backgroundColor); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }); assert.ok(mix >= 4.5, `contrast ${mix}`);
      const marks = () => look(() => natural(gel())[lanePick].marks.map((m) => m.size)); await page.locator('#bandIs [value="500"]').focus(); await page.keyboard.press('Enter'); assert.deepEqual(await marks(), [500]); assert.equal(await look(() => document.activeElement.value), '500', 'the focus stays'); assert.equal(await page.getAttribute('#bandIs [value="500"]', 'aria-pressed'), 'true');
      await page.click('#undo'); assert.deepEqual(await marks(), [], 'undo'); await ladder('neb100'); await page.click('#bandIs [value="500"]'); await page.click('#bandIs [value="0"]'); assert.deepEqual(await marks(), [], 'none');
      await ladder('neb1kp'); assert.equal(await look(() => $('bandIs').tagName), 'SELECT', '19 sizes: a list'); await page.selectOption('#bandIs', '700'); assert.deepEqual(await marks(), [700]); await page.context().close();
    }
  };
  // a gel that the program took for protein: one button in the question makes it agarose, and the next one names the ladder
  const agarose = async () => {
    for (const [width, height, locale] of [[390, 844, 'nl-NL'], [1366, 768, 'en-GB']]) {
      const page = await open({ viewport: { width, height }, locale }), go = help.go(page), nl = locale === 'nl-NL', button = page.locator('#lanePanel .ask button', { hasText: nl ? 'Dit is een agarosegel' : 'This is an agarose gel' }); await page.click('#example'); await page.waitForSelector('#work:not([hidden])'); await go('gel');
      const ask = (kind, chosen, mine) => page.evaluate(([kind, chosen, mine]) => { remember('my-ladders', mine); const g = gel(); setKind(g, kind); Object.assign(g, { chosen, picked: false, upside: false, ladder: kind === 'dna' ? 'gr1k' : 'pp', others: [kind === 'dna' ? 'neb1k' : 'pr'] }); const i = g.lanes.findIndex((l) => l.ladder); g.lanes[i].marks = []; render(); if (!document.querySelector('#lanePanel .ask')) document.querySelectorAll('#strips .laneFoot')[i].click(); }, [kind, chosen, mine]);
      const now = () => page.evaluate(() => { const g = gel(); return [g.kind, g.unit, [g.ladder, ...g.others].join(), g.lanes.filter((l) => l.ladder).length, g.lanes.filter((l) => l.ladder && l.marks.length).length]; });
      await ask('dna', false, []); assert.equal(await button.count(), 0, 'not for a DNA gel'); await ask('protein', true, []); assert.equal(await button.count(), 0, 'not after the own choice');
      await ask('protein', false, ['neb1k', 'neb100', 'pp']); const was = await now(); assert.equal(await button.count(), 1); assert.deepEqual(await page.evaluate(faults), []); await page.screenshot({ path: `${dir}table-agarose-${width}.png` });
      await button.click(); assert.deepEqual(await now(), ['dna', 'bp', 'neb1k,neb100', was[3], 0], 'the same lanes, no sizes, the ticked ladders'); assert.equal(await button.count(), 0);
      await page.evaluate(() => $('undo').click()); assert.deepEqual(await now(), was, 'undo'); await button.click();
      await page.locator('#lanePanel .ask button', { hasText: await page.evaluate(() => Ladders.neb100.name) }).click(); assert.deepEqual((await now()).slice(0, 3), ['dna', 'bp', 'neb100'], 'the second click names the ladder');
      await ask('protein', false, []); await button.click(); assert.equal((await now())[2].split(',').length, 2, 'nothing ticked: still a question'); await page.context().close();
    }
  };
  // the ladder is looked at once more in the cropped frame, and only a sure answer that is the same as the suggestion counts
  const again = async () => {
    const page = await open(); await page.click('#example'); await page.waitForSelector('#work:not([hidden])');
    const got = await page.evaluate(() => {
      const g = gel(), real = guessLadder, was = JSON.stringify(g), out = [], back = () => { Object.assign(g, JSON.parse(was)); g.picked = false; g.others = ['neb100']; for (const l of g.lanes) l.marks = []; g.auto = JSON.stringify(g.lanes); };
      const tell = (f) => { back(); window.guessLadder = (k) => { real(k); f(k); }; lookAgain(g); out.push([g.others.length, g.lanes.filter((l) => l.ladder).length, g.lanes.some((l) => l.marks.length > 5)]); };
      tell(() => {}); tell((k) => { k.ladder = 'neb1k'; }); tell((k) => { for (const l of k.lanes) l.ladder = false; }); tell((k) => { k.others = ['neb1k']; });
      window.guessLadder = real; back(); g.lanes[1].name = 'x'; lookAgain(g); out.push([g.others.length, g.lanes[1].name]); return out;
    });
    const n = got[0][1]; assert.ok(n > 0); assert.deepEqual(got, [[0, n, true], [1, n, false], [1, n, false], [1, n, false], [1, 'x']]); await page.context().close();
  };
  // still open which ladder it is: read in six frames, and only names and sizes that agree count
  const frames = async () => {
    const page = await open(); await page.evaluate(() => localStorage.setItem(`${TOOL.id}:my-ladders`, JSON.stringify(['gr1k', 'neb1k']))); await page.click('#example'); await page.waitForSelector('#work:not([hidden])');
    const got = await page.evaluate(() => {
      const g = gel(), real = guessLadder, was = JSON.stringify(g), out = [], back = () => { Object.assign(g, JSON.parse(was)); delete g.strange; g.picked = false; g.others = ['neb1k']; for (const l of g.lanes) l.marks = []; g.auto = JSON.stringify(g.lanes); };
      const tell = (f, before = () => {}) => { back(); before(); let n = 0; window.guessLadder = (k) => { real(k); f(k, n++); }; inFrames(g); const m = g.lanes.find((l) => l.ladder).marks; out.push([g.others.length, m.length > 5, m.some((p) => p.size === 500)]); };
      const open = (k) => { k.others = ['neb1k']; }, marks = (k) => k.lanes.find((l) => l.ladder).marks;
      tell(() => {}); tell((k, n) => { if (n > 1) open(k); }); tell((k, n) => { if (n) open(k); }); tell((k, n) => { if (n === 4) k.ladder = 'neb1k'; }); tell((k, n) => { if (n === 5) { open(k); k.strange = true; } });
      tell((k, n) => { if (n === 3) marks(k).find((p) => p.size === 500).y += 0.05; }); tell((k, n) => { if (n === 3) { const l = k.lanes.find((q) => q.ladder), o = k.lanes.find((q) => !q.ladder); Object.assign(o, { ladder: true, marks: l.marks }); Object.assign(l, { ladder: false, marks: [] }); } }); tell((k, n) => { if (n === 3) for (const p of marks(k).slice(-3)) p.y += 0.02; }); tell((k, n) => { if (n < 3) open(k); }); tell(() => {}, () => { g.lanes[1].name = 'x'; }); tell(() => {}, () => { g.strange = true; });
      localStorage.setItem(`${TOOL.id}:my-ladders`, JSON.stringify(['neb1k'])); tell(() => {}); window.guessLadder = real; return out;
    });
    const named = [0, true, true], asks = [1, false, false]; assert.deepEqual(got, [named, named, asks, asks, asks, [0, true, false], asks, asks, asks, asks, asks, asks]); await page.context().close();
  };
  const parts = { sizes, finder, lab, agarose, pick, again, frames, crop, rows, tall, ruled, paper }, only = process.argv.slice(2);
  await Promise.all(Object.entries(parts).filter(([k]) => !only.length || only.includes(k)).map(([k, f]) => f().catch((e) => { problems.push(`${k}: ${e.message.slice(0, 3000)} ${e.stack.match(/look-table\.js:\d+/g)?.at(-1)}`); })));
  await browser.close(); if (problems.length) { console.log(problems.join('\n\n')); process.exit(1); } console.log('Everything works. Now look at the pictures in shots/.');
})().catch((e) => { console.error(e); process.exit(1); });
