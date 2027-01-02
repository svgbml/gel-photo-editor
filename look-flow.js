// node look-flow.js [part]    (needs Playwright, which is not part of the tool)
// Faults found by using the program as a student would: each part shows one of them, in a real browser with invented gels of known sizes.
const { chromium } = require('playwright');
const assert = require('node:assert');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js'), url = `file://${__dirname}/dist/${TOOL.file}`;
execFileSync(process.execPath, [`${__dirname}/build.js`]);
// Runs in the page: opens an invented gel. rows: per row of wells a list of lanes, each the name of a ladder or a list of sizes.
const invent = async ({ rows, dark = false, kind = 'dna' }) => {
  const n = rows[0].length, high = rows.length > 1 ? 480 : 620, w = 130 + 113 * (n - 1), h = high * rows.length + 40, [mid, slope_] = Calc.CURVE[kind], data = new Uint8Array(w * h * 3); let seed = 3;
  const grey = new Float32Array(w * h).map(() => 40 + 6 * ((seed = seed * 48271 % 2147483647) / 2147483647)), X = (k) => 65 + 113 * k;
  const box = (x, y, thick, a) => { for (let j = -22; j <= 22; j++) for (let i = -45; i <= 45; i++) { const at = (Math.round(y) + j) * w + x + i; if (at >= 0 && at < grey.length) grey[at] += a / (1 + Math.exp((Math.abs(j) - thick) / 1.2)) / (1 + Math.exp((Math.abs(i) - 36) / 1.5)); } };
  rows.forEach((lanes, r) => { const top = 60 + high * r, Y = (s) => top + 40 + (high - 120) / (1 + (s / mid) ** slope_); lanes.forEach((l, k) => { box(X(k), top, 8, -30); const L = Ladders[l]; for (const s of L?.sizes ?? l) box(X(k), Y(s), L ? 1.5 : 2.5, L ? (L.bright.includes(s) ? 140 : 90) : 120); }); });
  grey.forEach((v, i) => data.fill(Calc.clamp(dark ? 255 - v : v, 0, 255), i * 3, i * 3 + 3));
  const c = document.createElement('canvas'), im = new ImageData(w, h); c.width = w; c.height = h; for (let i = 0; i < w * h; i++) im.data.set([data[3 * i], data[3 * i + 1], data[3 * i + 2], 255], 4 * i); c.getContext('2d').putImageData(im, 0, 0);
  const bytes = await (await new Promise((done) => c.toBlob(done))).arrayBuffer(), g = await addPhoto('proef.png', { w, h, channels: 3, data, bits: 8, float: false }, bytes); S.gels = [...S.gels, g]; now = g.id; home = false; findGel(g); ready(g); past = []; future = []; go('gel');
};
const DNA = [[1500], [620], [3400, 800], [5500, 1700], [], [2200, 700]];
(async () => {
  const browser = await chromium.launch(), problems = [];
  const open = async (mine = [], how = {}) => { const context = await browser.newContext({ locale: 'nl-NL', viewport: { width: 1360, height: 860 }, acceptDownloads: true, ...how }); await context.route(/^https?:/, (r) => r.abort()); const page = await context.newPage(); page.setDefaultTimeout(30000); page.on('pageerror', (e) => problems.push(e.message)); await page.goto(url); await page.evaluate((m) => remember('my-ladders', m), mine); return page; };
  const set = (page, id, v) => page.evaluate(([i, x]) => { const e = document.getElementById(i); if (e.type === 'checkbox') e.checked = x; else e.value = x; e.dispatchEvent(new Event('change')); }, [id, v]);
  const again = (page) => page.evaluate(async () => { const text = projectText(), was = S.gels[0].id; await openProject(text, 'weer.gelproject'); if (S.gels[0].id === was) throw new Error('the project does not open'); }); // the project, saved and opened
  const parts = {
    // Two rows with a different ladder each: adding up both rows may not decide against a row that was certain by itself.
    rows: async () => {
      const page = await open(['neb100', 'neb1k']); await page.evaluate(invent, { rows: [['neb100', ...DNA.map((l) => l.filter((s) => s < 1600)), [1100], [480], [350], [900], [750], [300]], ['neb1k', ...DNA, [1100], [4500], [1200], [900], [7000], [2600]]] });
      const got = await page.evaluate(() => S.gels.map((g) => [g.ladder, certain(g), laddersOf(g).length])); assert.equal(got.length, 2);
      got.forEach(([key, sure], i) => assert.ok(!sure || key === ['neb100', 'neb1k'][i], `row ${i + 1} is called ${key} without a question`));
      assert.equal(await page.evaluate(() => checks().some((c) => c.key === 'which')), got.some(([, sure]) => !sure), 'the program asks if a row is not certain, and only then'); await page.context().close();
    },
    // No lane at all in the figure: the whole gel without names, not an error on the screen for the figure.
    hidden: async () => {
      const page = await open(); await page.evaluate(invent, { rows: [['neb1k', ...DNA]] });
      await page.evaluate(() => change(() => { for (const l of gel().lanes) l.show = false; })); await page.evaluate(() => go('paper'));
      assert.equal(await page.locator('#paperFigure svg [data-e^="gel"]').count(), 0); assert.ok(await page.locator('#paperFigure svg use').count(), 'the gel is there');
      assert.doesNotMatch(await page.evaluate(() => captionNow() + reportText()), /Niet getoond|Weggelaten/, 'the picture shows all lanes, so the text may not say that they are left out'); await page.context().close();
    },
    // The lowest four bands of a 1 kb ladder also fit 2000 to 500: one question with two answers, and nothing changes before the click.
    foot: async () => {
      for (const [width, height, lang] of [[390, 844, 'nl'], [1360, 860, 'en']]) {
        const page = await open(['neb1k'], { locale: lang === 'nl' ? 'nl-NL' : 'en-GB', viewport: { width, height } }); await page.evaluate(invent, { rows: [['neb1k', ...DNA]] });
        const box = page.locator('#lanePanel .ask', { hasText: lang === 'nl' ? 'De onderste vier banden passen ook bij 2.000, 1.500, 1.000 en 500 bp' : 'The lowest four bands also fit 2,000, 1,500, 1,000 and 500 bp' }), sizes = () => page.evaluate(() => natural(gel())[0].marks.map((m) => m.size)), left = () => page.evaluate(() => leftChecks().filter((c) => c.key === 'foot').length), pick = () => page.evaluate(() => { const g = gel(); chooseLane(g, natural(g).findIndex((l) => l.ladder)); });
        await pick(); const right = await sizes(); assert.deepEqual(right.slice(-4), [2000, 1500, 1000, 500]); assert.equal(await box.count(), 0, 'the right sizes: no question');
        await page.evaluate(() => change(() => { const l = natural(gel())[0]; l.marks = l.marks.slice(-4).map((m, i) => ({ y: m.y, size: [5000, 4000, 3000, 2000][i] })); })); await pick(); const wrong = [5000, 4000, 3000, 2000];
        assert.equal(await box.count(), 1); assert.equal(await left(), 1, 'it stands with the checks before saving'); assert.deepEqual(await sizes(), wrong, 'nothing changes by itself'); assert.equal(await box.locator('button').count(), 2);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no scrolling sideways'); await box.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${__dirname}/shots/flow-foot-${width}.png` });
        await box.locator('button').nth(1).click(); assert.deepEqual(await sizes(), [2000, 1500, 1000, 500]); assert.equal(await box.count(), 0); assert.equal(await left(), 0);
        await page.click('#undo'); await pick(); assert.deepEqual(await sizes(), wrong, 'undo'); assert.equal(await box.count(), 1, 'and the question is back');
        await box.locator('button').nth(0).click(); assert.deepEqual(await sizes(), wrong, 'they ran off: the sizes stay'); assert.equal(await box.count(), 0); await again(page); await pick(); assert.deepEqual(await sizes(), wrong); assert.equal(await box.count(), 0, 'not asked again in the saved project'); assert.equal(await left(), 0); await page.context().close();
      }
    },
    // Another unit: the sizes the user typed mean the same as before.
    unit: async () => {
      const page = await open(); await page.evaluate(invent, { rows: [['neb1k', ...DNA]] }); await page.evaluate(() => change(() => { const g = gel(); g.lanes[2].expect = '620 / 1500'; g.expect = '1500, 800'; }));
      const wants = () => page.evaluate(() => S.gels.map((g) => natural(g).map((l) => wantsOf(g, l)))), was = await wants(), typed = () => page.evaluate(() => [gel().expect, gel().lanes[2].expect]);
      await page.evaluate(() => { go('bands'); $('unit').value = 'kb'; $('unit').onchange(); }); assert.deepEqual(await typed(), ['1,5, 0,8', '0,62 / 1,5']); assert.deepEqual(await wants(), was);
      await page.evaluate(() => { options('type', Object.keys(TYPES).map((k) => [k, k]), ''); $('type').value = 'rna'; $('type').onchange(); }); assert.deepEqual(await wants(), was, 'nt after kb'); await page.evaluate(() => { options('type', Object.keys(TYPES).map((k) => [k, k]), ''); $('type').value = 'agarose'; $('type').onchange(); });
      await page.evaluate(invent, { rows: [['neb1k', ...DNA]] }); await page.evaluate(() => { go('bands'); $('unit').value = 'kb'; $('unit').onchange(); now = S.gels[0].id; render(); options('copyTo', S.gels.map((g) => [String(g.id), '']), ''); $('copyTo').value = String(S.gels[1].id); $('copyDo').onclick(); });
      const [a, b] = await wants(); assert.deepEqual(b, a, 'what was copied to a gel in kb'); await page.context().close();
    },
    // Sizes typed as the program writes them, with a sign for thousands.
    thousands: async () => {
      const page = await open(); await page.evaluate(invent, { rows: [['neb1k', ...DNA]] });
      const own = await page.evaluate(() => { const g = gel(), natural_ = natural(g); change(() => { g.expect = '1.500 / 620'; natural_[3].expect = '3,400; 800'; g.targets = 'toxA; 1.500\nx 0,62 kb'; }); return [wantsOf(g, natural_[1]), wantsOf(g, natural_[3]), targetsOf(g).map((x) => x.size)]; });
      assert.deepEqual(own, [[1500, 620], [3400, 800], [1500, 620]]);
      await page.evaluate(() => go('bands')); await set(page, 'ladder', 'custom'); await set(page, 'custom', '10.000 8.000 6.000 5.000 4.000 3.000 2.000 1.500 1.000 500');
      assert.deepEqual(await page.evaluate(() => sizesOf(gel())), [10000, 8000, 6000, 5000, 4000, 3000, 2000, 1500, 1000, 500]); const size = await page.evaluate(() => foundIn(gel(), natural(gel())[1])[0].size?.size ?? 0); assert.ok(Math.abs(size / 1500 - 1) < 0.05, `1500 bp is read as ${size}`);
      assert.deepEqual(await page.evaluate(() => [expectedIn({ kind: 'protein', unit: 'kDa' }, '12,125 / 55'), expectedIn({ kind: 'dna', unit: 'kb' }, '1.500'), Bench.targets('a 12.125', false)[0].size]), [[12.125, 55], [1500], 12.125], 'in kDa and kb it is a decimal sign'); await page.context().close();
    },
    // A project that is saved and opened again knows all that it knew before.
    project: async () => {
      const page = await open(); await page.evaluate(invent, { rows: [['neb1k', ...DNA]] });
      await page.evaluate(() => { const g = gel(); g.leans = true; change(() => { g.upside = true; g.away = [{ ...g.lanes[1], x: 1.2, off: [{ y: 1.1, form: 'sc' }] }]; }); });
      const seen = () => page.evaluate(() => { const g = gel(); return { sure: certain(g), sizes: laddersOf(g).length, own: JSON.stringify(g.lanes) !== g.auto, off: g.away[0].off, framed: g.framed === String(g.quad), leans: g.leans, checks: checks().map((c) => c.key) }; }), was = await seen();
      assert.equal(was.sure, false); assert.equal(was.own, false); await again(page); assert.deepEqual(await seen(), was); await page.context().close();
    },
    // A band the user added by hand under Lanes stays when bands are measured.
    added: async () => {
      const page = await open(['neb1k']); await page.evaluate(invent, { rows: [['neb1k', ...DNA]] });
      const ys = () => page.evaluate(() => foundIn(gel(), natural(gel())[1]).map((b) => Math.round(b.y * 100) / 100)); await page.evaluate(() => { lanePick = 1; addSeen(gel(), natural(gel())[1], 0.9); }); const was = await ys(); assert.equal(was.length, 2);
      await page.evaluate(() => $('measureAll').onclick()); assert.deepEqual(await ys(), was, 'all bands measured'); await page.evaluate(() => { $('undo').onclick(); addBand(gel(), natural(gel())[1].x, 0.3); }); assert.ok((await ys()).includes(was[1]), 'one band measured'); await page.context().close();
    },
    // Opening a project over work that was not saved: the work is not lost. A photo that is opened together with a project is added to it.
    replace: async () => {
      const page = await open(); await page.evaluate(invent, { rows: [['neb1k', ...DNA]] }); const file = { name: 'eerder.gelproject', mimeType: 'application/json', buffer: Buffer.from(await page.evaluate(() => { gel().title = 'eerder'; const text = projectText(); gel().title = ''; return text; })) };
      const photo = { name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from(await page.evaluate(() => projectText()).then((s) => JSON.parse(s).photos[0].bytes), 'base64') }, ready = () => page.waitForFunction(() => !/Bezig/.test($('status').textContent)), titles = () => page.evaluate(() => S.gels.map((g) => g.title));
      await page.evaluate(() => change(() => { gel().title = 'nieuw'; })); await page.setInputFiles('#files', file); await page.waitForFunction(() => S.gels[0].title === 'eerder'); await ready(); assert.match(await page.innerText('#status'), /Ongedaan maken/);
      await page.evaluate(() => $('undo').onclick()); assert.deepEqual(await titles(), ['nieuw'], 'the work is back'); assert.ok(await page.evaluate(() => photos.has(gel().id) && natural(gel()).length > 3));
      await page.setInputFiles('#files', [photo, file]); await page.waitForFunction(() => S.gels.length === 2); await ready(); assert.deepEqual(await titles(), ['eerder', '']); await page.context().close();
    },
    // A strong band high in a grainy DNA gel: the ripples in the other lanes may not make it a row of wells.
    high: async () => {
      const page = await open(['neb1k']); const got = await page.evaluate(async () => {
        const w = 1100, h = 860, rnd = Example.random(7), lanes = [[], [5500, 1500], [5500, 620], [3400, 800], [5500], [2200], [1700], [5500, 900]], X = (k) => 110 + 126 * k, Y = (s) => h * (0.12 + 0.72 / (1 + (s / Calc.CURVE.dna[0]) ** Calc.CURVE.dna[1])), grey = new Float32Array(w * h);
        for (let i = 0; i < grey.length; i++) grey[i] = 0.13 + 0.05 * (i % w) / w + 0.03 * i / w / h + (rnd() + rnd() - 1) * 0.014;
        lanes.forEach((l, k) => { for (let y = 42; y < 62; y++) for (let x = X(k) - 45; x < X(k) + 45; x++) grey[y * w + x] -= 0.04; for (const s of k ? l : Ladders.neb1k.sizes) for (let y = Math.round(Y(s)) - 25; y < Y(s) + 25; y++) for (let x = X(k) - 60; x < X(k) + 60; x++) grey[y * w + x] += 0.8 * (k ? 0.5 : Ladders.neb1k.bright.includes(s) ? 0.62 : 0.3) * Math.exp(-(((y - Y(s)) / 6.5) ** 2)) / (1 + Math.exp((Math.abs(x - X(k)) - 45) / 1.6)); });
        const g = await addPhoto('hoog.tif', { w, h, channels: 1, data: Uint16Array.from(grey, (v) => Calc.clamp(v, 0, 1) * 49000), bits: 16, float: false }, null); S.gels = [g]; now = g.id; home = false; findGel(g); ready(g); go('gel');
        return natural(g).map((l) => (l.ladder ? 'M' : foundIn(g, l).length)).join();
      });
      assert.equal(got, 'M,2,2,2,1,1,1,2'); await page.context().close();
    },
    // Two different ladders and a question about one of them: after the answer both have their sizes.
    answer: async () => {
      const page = await open(); await page.evaluate(invent, { rows: [['neb1k', ...DNA, 'neb100']] });
      const got = await page.evaluate(() => { const two = () => natural(gel()).filter((l) => l.ladder); change(() => { const g = gel(), ends = [natural(g)[0], natural(g).at(-1)]; for (const l of g.lanes) Object.assign(l, { ladder: ends.includes(l), key: '', marks: [] }); g.ladder = 'neb1k'; ends[1].key = 'neb100'; g.others = ['gr1k']; }); pickLadder(gel(), 'neb1k', two()[0]); return two().map((l) => [ladderOf(gel(), l), l.marks.length > 8]); });
      assert.deepEqual(got, [['neb1k', true], ['neb100', true]]); await page.context().close();
    },
    // A list of sample names from a spreadsheet: with a ladder between the samples, no name moves to the next lane.
    paste: async () => {
      const page = await open(); await page.evaluate(invent, { rows: [['neb1k', ...DNA]] });
      const names = (list) => page.evaluate((text) => { change(() => { const g = gel(); natural(g).forEach((l, i) => { Object.assign(l, { ladder: i === 0 || i === 3, name: '', role: '' }); }); }); change(() => {}); pasteNames({ clipboardData: { getData: () => text }, preventDefault() {} }, gel(), natural(gel()), 0); return natural(gel()).map((l) => l.name); }, list.join('\n'));
      assert.deepEqual(await names(['a', 'b', 'c', 'd', 'e']), ['', 'a', 'b', '', 'c', 'd', 'e']); assert.deepEqual(await names(['M', 'a', 'b', 'M', 'c', 'd', 'e']), ['M', 'a', 'b', 'M', 'c', 'd', 'e']); await page.context().close();
    },
  };
  const only = process.argv.slice(2);
  for (const [name, part] of Object.entries(parts)) if (!only.length || only.includes(name)) { await part(); console.log('fine:', name); }
  await browser.close();
  assert.deepEqual(problems, []); console.log('No problems.');
})().catch((e) => { console.error(e); process.exit(1); });
