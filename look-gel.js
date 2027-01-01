// node look-gel.js    (needs Playwright, which is not part of the tool)
// Works through the program in a real browser as a person would: opens a 16-bit TIFF, frames it, names lanes, leaves one out, measures a band, draws an arrow, saves and opens again.
// All pictures are invented. Pictures of the screen and the saved figures go to shots/.
const { chromium } = require('playwright');
const assert = require('node:assert');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js'), help = require('./look-help.js');
for (const f of ['tiff', 'ladders', 'calc', 'example']) require(`./${f}.js`);
execFileSync(process.execPath, [`${__dirname}/build.js`]);
function tiff({ w, h, data }) { // 16 bits, one strip
  const head = 8 + 2 + 9 * 12 + 4, b = Buffer.alloc(head + w * h * 2);
  b.write('II'); b.writeUInt16LE(42, 2); b.writeUInt32LE(8, 4); b.writeUInt16LE(9, 8);
  [[256, w], [257, h], [258, 16], [259, 1], [262, 1], [273, head], [277, 1], [278, h], [279, w * h * 2]].forEach(([id, v], i) => { const p = 10 + i * 12; b.writeUInt16LE(id, p); b.writeUInt16LE(4, p + 2); b.writeUInt32LE(1, p + 4); b.writeUInt32LE(v, p + 8); });
  Buffer.from(Uint16Array.from(data).buffer).copy(b, head);
  return b;
}
(async () => {
  const browser = await chromium.launch(), context = await browser.newContext({ locale: 'nl-NL', viewport: { width: 1360, height: 860 }, acceptDownloads: true }), problems = [];
  await context.route(/^https?:/, (r) => r.abort());
  const page = await context.newPage(), dir = `${__dirname}/shots/`;
  page.setDefaultTimeout(30000); page.on('pageerror', (e) => problems.push(e.message));
  await page.goto(`file://${__dirname}/dist/${TOOL.file}`);
  const go = help.go(page), seen = () => help.seen(page), status = () => page.innerText('#status'), at = async (x, y) => { const b = await page.locator('#overlay').boundingBox(); return [b.x + x * b.width, b.y + y * b.height]; };
  const draw = async (x, y, x2, y2) => { await page.mouse.move(...await at(x, y)); await page.mouse.down(); await page.mouse.move(...await at((x + x2) / 2, (y + y2) / 2)); await page.mouse.move(...await at(x2, y2)); await page.mouse.up(); };
  const save = async (button, name) => { const [d] = await Promise.all([page.waitForEvent('download'), page.click(button)]); await d.saveAs(dir + name); return fs.readFileSync(dir + name); };

  await page.setInputFiles('#files', { name: 'gel.tif', mimeType: 'image/tiff', buffer: tiff(Example.agarose()) });
  await page.waitForSelector('#work:not([hidden])');
  await go('crop'); // this walk goes through the tools; look-guide.js does the three screens
  assert.ok(await page.isChecked('#kindDna'), 'light bands on dark are taken for agarose');
  // Frame: draw outside is a new one, a corner pulls, the arrow keys move, and undo brings it back.
  await page.click('#whole'); await page.mouse.move(0, 0);
  const points = () => page.locator('#overlay polygon.frame[data-h=move]').getAttribute('points'), first = await points();
  await page.locator('[data-h=c2]').focus(); await page.keyboard.press('Shift+ArrowLeft'); await page.keyboard.press('Shift+ArrowUp');
  assert.notEqual(await points(), first);
  assert.equal(await page.evaluate(() => document.activeElement.dataset.h), 'c2', 'the corner keeps the focus');
  await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z');
  assert.equal(await points(), first);
  const loose = await page.evaluate(() => JSON.stringify(gel().quad));
  await page.click('#tight'); // crops to the lanes and bands, and one undo gives the old frame back
  assert.ok(await page.evaluate((old) => { const area = (q) => Calc.frameSize(q).reduce((a, b) => a * b); return area(gel().quad) < area(old) && gel().lanes.length === 8; }, JSON.parse(loose)), 'a smaller frame with all lanes');
  await page.keyboard.press('Control+z');
  assert.equal(await page.evaluate(() => JSON.stringify(gel().quad)), loose);
  // Lanes and ladder
  await go('lanes');
  assert.equal(await page.inputValue('#laneCount'), '8');
  { const [own, typed] = await page.evaluate(() => { const k = JSON.parse(JSON.stringify(gel())), at = () => k.lanes.map((l) => l.x), own = at(); findLanes(k, 8); return [own, at()]; }); assert.ok(typed.length === own.length && typed.every((x, i) => Math.abs(x - own[i]) < 0.003), 'typing the number that was found moves nothing (the lanes were found in the frame from before, so less than a pixel or two): ' + typed); }
  assert.equal(await page.locator('#laneList input[type=checkbox] >> nth=1').isChecked(), true, 'the ladder lane is recognised');
  await page.evaluate(() => { const i = document.querySelectorAll('#laneList input[type=text]')[1], d = new DataTransfer(); d.setData('text', 'WT\nK1\nK2\nNTC\nK3\nK4\n'); i.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); });
  assert.equal(await page.inputValue('#laneList li:nth-child(7) input[type=text]'), 'K4');
  await go('bands');
  assert.equal(await page.locator('#marks select').count(), 28);
  { const [usual, weak] = await page.evaluate(() => [false, true].map((w) => gel().lanes.map((l) => bandsIn(gel(), l, w).map((b) => b.y)))); assert.ok(usual.flat().length > 20 && usual.every((ys, i) => ys.every((y) => weak[i].includes(y))), 'measuring weak bands too loses none of the others'); }
  const lane = async (n) => page.evaluate((k) => gel().lanes[k].x, n - 1);
  await page.mouse.click(...await at(await lane(2), Example.dnaAt(1480) + 0.012)); // a little beside the band
  assert.match(await page.innerText('#marks tr:nth-child(16)'), /1 · WT\s+1\.500 ± 50 bp/);
  await page.click('#shiftUp'); assert.equal(await page.inputValue('#marks tr:nth-child(2) select'), '8000'); await page.click('#undo');
  const csv = String(await save('#saveSizes', 'maten.csv')); assert.match(csv, /1;WT;1500/);
  await page.screenshot({ path: dir + 'walk-bands.png' });
  // A lane left out gives a cut line, also in the caption; a lane that moves gives two.
  await go('lanes'); await page.locator('#laneList li:nth-child(5) input[type=checkbox]').first().click();
  await go('notes'); await draw(0.5, 0.75, 0.455, 0.655);
  assert.equal(await page.locator('#noteList li').count(), 1);
  await page.click('#pens button:nth-child(2)'); await page.mouse.click(...await at(0.3, 0.8)); assert.match(await status(), /tekst/i);
  await page.fill('#noteText', 'a<b & "c"'); await page.mouse.click(...await at(0.3, 0.8));
  assert.equal(await page.locator('#noteList li').count(), 2);
  await go('figure');
  assert.equal(await page.locator('#figure .cut').count(), 1);
  assert.equal(await page.locator('#figure polygon').count(), 1, 'the arrow that starts in the lane that was left out is still there');
  assert.match(await page.inputValue('#report'), /4 \(NTC\)/);
  assert.match(await page.inputValue('#caption'), /lijn/i);
  await page.screenshot({ path: dir + 'walk-figure.png' });
  // The saved files
  await seen();
  const png = await save('#savePng', 'figuur.png'), w = Math.round(120 / 25.4 * 300);
  assert.equal(png.readUInt32BE(16), w); assert.ok(png.includes('pHYs')); assert.equal(png.readUInt32BE(png.indexOf('pHYs') + 4), 11811);
  const tif = await save('#saveTiff', 'figuur.tif'), t = await Tiff.read(Tiff.open(tif.buffer.slice(tif.byteOffset, tif.byteOffset + tif.length)), 0); assert.equal(t.w, w);
  const svg = String(await save('#saveSvg', 'figuur.svg')); assert.match(svg, /a&lt;b &amp; &quot;c&quot;/); assert.match(svg, /width="120mm"/);
  assert.match(String(await save('#saveReport', 'verslag.txt')), /gel\.tif/);
  // Save the project, start again, open it: the same figure.
  const before = await page.locator('#figure').innerHTML(), old = await page.inputValue('#report');
  await go('paper'); await save('#saveProject', 'test.gelproject');
  await page.reload();
  await page.setInputFiles('#files', dir + 'test.gelproject');
  await page.waitForSelector('#work:not([hidden])'); await go('figure');
  assert.equal(await page.inputValue('#report'), old);
  assert.equal((await page.locator('#figure').innerHTML()).replace(/gel\d+/g, ''), before.replace(/gel\d+/g, ''));
  await page.setInputFiles('#files', { name: 'stuk.gelproject', mimeType: 'text/plain', buffer: Buffer.from('{"kind":"x"}') }); await page.waitForTimeout(200);
  assert.match(await status(), /stuk\.gelproject/);
  await page.setInputFiles('#files', { name: 'geen foto.png', mimeType: 'image/png', buffer: Buffer.from('hallo') }); await page.waitForTimeout(200);
  assert.match(await status(), /geen foto\.png/); assert.equal(await page.evaluate(() => S.gels.length), 1);

  // A tilted colour photo of a protein gel: draw a frame, set it straight.
  const p = Example.protein(), url = await page.evaluate(({ w: W, h: H, d }) => { const c = document.createElement('canvas'), s = atob(d); c.width = W; c.height = H; const i = new ImageData(W, H); for (let k = 0, o = 0; k < s.length; k += 3) { i.data[o++] = s.charCodeAt(k); i.data[o++] = s.charCodeAt(k + 1); i.data[o++] = s.charCodeAt(k + 2); i.data[o++] = 255; } c.getContext('2d').putImageData(i, 0, 0); return c.toDataURL(); }, { w: p.w, h: p.h, d: Buffer.from(p.data).toString('base64') });
  await page.setInputFiles('#files', { name: 'eiwit.png', mimeType: 'image/png', buffer: Buffer.from(url.split(',')[1], 'base64') });
  await page.waitForFunction(() => S.gels.length === 2 && step === 'photo'); await go('crop');
  assert.ok(await page.isChecked('#kindProtein'), 'dark bands on light are taken for SDS-PAGE');
  await draw(0.02, 0.02, 0.1, 0.1); // cannot start a new frame inside a frame, so this moves it
  await page.click('#whole');
  for (const [id, x, y] of [['c0', 0.13, 0.13], ['c2', 0.87, 0.88]]) { const b = await page.locator(`[data-h=${id}]`).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(...await at(x / 2 + 0.3, y / 2 + 0.3)); await page.mouse.move(...await at(x, y)); await page.mouse.up(); }
  await page.screenshot({ path: dir + 'walk-crop0.png' });
  await page.click('#straighten'); await page.screenshot({ path: dir + 'walk-crop.png' });
  const angle = Number(await page.inputValue('#angleOut'));
  assert.ok(Math.abs(angle + 2.58) < 0.5, `straightened by ${angle}`);
  // Turning by hand: number, keys and handle. Untouched lanes are found again, own lanes turn along, and every movement is one step back.
  const turned = async () => Number(await page.inputValue('#angleOut')), lanesNow = () => page.evaluate(() => gel().lanes.map((l) => [l.name, Math.round(l.x * 200)]));
  await go('lanes'); const own = await lanesNow(); await go('crop');
  await page.fill('#angleOut', '30'); await page.locator('#angleOut').press('Tab'); assert.equal(await turned(), 30);
  await page.screenshot({ path: dir + 'walk-turn.png' });
  await page.fill('#angleOut', '80'); await page.locator('#angleOut').press('Tab'); assert.equal(await turned(), 45, 'not past 45');
  await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z'); assert.ok(Math.abs(await turned() - angle) < 0.01);
  assert.deepEqual(await lanesNow(), own);
  await page.locator('[data-h=turn]').focus(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); assert.ok(Math.abs(await turned() - angle + 0.2) < 0.051);
  assert.equal(await page.evaluate(() => document.activeElement.dataset.h), 'turn', 'the handle keeps the focus');
  const knob = await page.locator('[data-h=turn]').boundingBox(), frame = await page.locator('polygon.frame[data-h=move]').boundingBox(), mid = [frame.x + frame.width / 2, frame.y + frame.height / 2], at0 = [knob.x + knob.width / 2, knob.y + knob.height / 2];
  await page.mouse.move(...at0); await page.mouse.down(); // a quarter of the way to 40 degrees and then back to where it was
  for (const d of [10, 40, 0]) { const a = d * Math.PI / 180, [x, y] = [at0[0] - mid[0], at0[1] - mid[1]]; await page.mouse.move(mid[0] + x * Math.cos(a) - y * Math.sin(a), mid[1] + x * Math.sin(a) + y * Math.cos(a)); if (d === 40) assert.ok(Math.abs(await turned() - angle + 40.2) < 0.5, `the handle gives ${await turned()}`); }
  await page.mouse.up(); assert.equal((await lanesNow()).length, own.length, 'turning there and back loses no lane');
  await page.evaluate(() => { gel().lanes[2].name = 'eigen'; }); await page.fill('#angleOut', '-6'); await page.locator('#angleOut').press('Tab');
  assert.equal(await page.evaluate(() => gel().lanes.filter((l) => l.name === 'eigen').length), 1, 'own names stay'); assert.match(await status(), /meegedraaid/);
  await page.fill('#angleOut', String(angle)); await page.locator('#angleOut').press('Tab'); await page.evaluate(() => { gel().lanes = []; });
  await go('light'); assert.equal(await page.inputValue('#channel'), 'r'); await page.check('#flat');
  await page.locator('#gamma').focus(); for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowRight');
  assert.match(await page.innerText('#warnings'), /gamma/i);
  await page.click('#auto');
  await go('lanes'); assert.equal(await page.inputValue('#laneCount'), '9'); await page.screenshot({ path: dir + 'walk-protein.png' });
  assert.ok(await page.locator('#upside').isHidden(), 'upright, so no suggestion');
  { // a photo of a gel on its side is turned when it is opened, both ways; an upright one stays. An invented gel with eight wells
    const turns = await page.evaluate(async () => {
      const keep = [S.gels, now, past, future, step], w = 760, h = 520, grey = new Float32Array(w * h), out = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const gel = x > 60 && x < 700 && y > 90 && y < 430, row = Math.floor((y - 112) / 38), at = (y - 112) % 38, well = x > 100 && x < 114 && row >= 0 && row < 8 && at < 26, band = x > 260 && x < 268 && row === 2 && at < 26; grey[y * w + x] = gel ? (well ? 60 : band ? 220 : 90) : 10; }
      const lying = { w, h, ch: 1, data: grey };
      for (const n of [0, 2, 1]) { // wells on the left, on the right, at the top
        const p = Calc.turn(lying, n, false), g = await addPhoto('side', { w: p.w, h: p.h, channels: 1, bits: 8, data: Uint8Array.from(p.data) }, null); S.gels = [g]; now = g.id; findGel(g); out.push([g.turn, wellsOf(g).sure, wellsOf(g).length]);
      }
      [S.gels, now, past, future] = keep; go(keep[4]); return out;
    });
    assert.deepEqual(turns, [[1, true, 8], [3, true, 8], [0, true, 8]]);
  }
  { // too much light: the light bands end at white and hardly rise above the gel, while the gaps between them are deep. An invented gel in the dark
    const light = await page.evaluate(async () => {
      const keep = [S.gels, now, past, future, step], w = 760, h = 520, data = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const gel = x > 60 && x < 700 && y > 90 && y < 430, lane = (x - 80) % 76 < 50 && x > 80 && x < 690, well = lane && y > 110 && y < 118, band = lane && [180, 230, 300].some((c) => Math.abs(y - c) < 4); data[y * w + x] = gel ? (well ? 120 : band ? 255 : 215) + (band ? 0 : (x * 7 + y * 13) % 5) : 12 + (x * 5 + y * 3) % 4; }
      const g = await addPhoto('bright', { w, h, channels: 1, bits: 8, data }, null), before = Calc.isDark(Calc.plane(flatOf(g), 'grey'), flatOf(g).w); S.gels = [g]; now = g.id; findGel(g);
      const flat = flatOf(g), out = [before, Calc.isDark(Calc.plane(flat, 'grey'), flat.w), g.tone.dark];
      [S.gels, now, past, future] = keep; go(keep[4]); return out;
    });
    assert.deepEqual(light, [false, true, false], 'whole photo light bands, framed gel looks dark, light bands it is');
  }
  await page.evaluate(() => remember('ladder-protein', 'prplus')); // the ladder of the example, which a lab without a choice of its own would not get for certain
  { // a gel that lies upside down is turned over, once: undo and the user's own turning stay. The kind is chosen here: without that this example, upside down, looks more like a DNA ladder
    const has = await page.evaluate(async () => {
      const keep = [S.gels, now, past, future, step], raw = Example.protein(), n = raw.data.length / raw.channels, data = raw.data.slice(), out = [];
      for (let i = 0; i < n; i++) for (let c = 0; c < raw.channels; c++) data[i * raw.channels + c] = raw.data[(n - 1 - i) * raw.channels + c];
      const g = await addPhoto('over', { ...raw, data }, null, [2, 3, 0, 1].map((k) => [raw.w - raw.quad[k][0], raw.h - raw.quad[k][1]])); setKind(g, 'protein'); g.chosen = true; S.gels = [g]; now = g.id; past = []; future = [];
      const say = () => out.push([message[0], gel().turn, gel().lanes.length, gel().ladder, gel().lanes.filter((l) => l.marks.length).length]);
      go('lanes'); say(); $('undo').click(); out.push([gel().turn, gel().lanes.length]); go('lanes'); say(); out.push(gel().upside);
      $('turnOver').click(); out.push([gel().turn, gel().upside]);
      [S.gels, now, past, future] = keep; go(keep[4]); return out;
    });
    assert.equal(has[0][0], 'lanesTurned'); assert.equal(has[0][1], 2); assert.equal(has[0][3], 'prplus'); assert.ok(has[0][4] > 0, 'with sizes');
    assert.deepEqual(has[1], [0, 0], 'undo turns it back'); assert.equal(has[2][0], 'lanesFound'); assert.equal(has[2][1], 0, 'and then it stays'); assert.equal(has[2][4], 0, 'without sizes'); assert.equal(has[3], true, 'but it says so'); assert.deepEqual(has[4], [2, false]);
  }
  { // a protein ladder rules out two rows of wells; and on a gel with two rows the ladder that the user picks keeps its sizes when the lanes change
    const has = await page.evaluate(async () => {
      const keep = [S.gels, now, past, future, step], real = Calc.wellRows, second = Wells.second, raw = Example.protein(), sized = (g) => g.lanes.filter((l) => l.marks.some((m) => m.size)).length; Calc.wellRows = Wells.second = () => 0.5;
      const g = await addPhoto('protein', raw, null, raw.quad); S.gels = [g]; now = g.id; past = []; future = []; findLanes(g, 0);
      const out = [g.kind, g.two, sized(g) > 0], which = Calc.which;
      Calc.which = (...a) => ({ ...which(...a), key: null, score: 0, others: [], marks: a[0].map(() => null) }); g.lanes = []; findLanes(g, 0); Calc.which = which; out.push(g.tone.dark, g.two); // dark bands and no ladder at all
      const d = await addPhoto('dna', Example.agarose(), null); d.kind = 'dna'; d.chosen = true; S.gels = [d]; now = d.id; findLanes(d, 0); out.push(d.two, sized(d)); d.picked = true; d.ladder = 'gr1k'; findLanes(d, d.lanes.length - 1); out.push(sized(d) > 0);
      Calc.wellRows = real; Wells.second = second; [S.gels, now, past, future] = keep; await go(keep[4]); return out;
    });
    assert.deepEqual(has, ['protein', 0, true, true, 0, 0.5, 0, true]);
  }
  { // a number of lanes that the user types: the gel's own lanes stay, new ones come in a gap, and too many go away one by one
    const has = await page.evaluate(async () => {
      const keep = [S.gels, now, past, future, step], raw = Example.protein(), g = await addPhoto('count', raw, null, raw.quad); S.gels = [g]; now = g.id; past = []; future = []; findLanes(g, null);
      const xs = g.lanes.map((l) => l.x), step1 = xs[1] - xs[0], near = (a, b) => a.every((x) => b.some((y) => Math.abs(x - y) < step1 * 0.1)), gap = xs.filter((_, i) => i !== 3);
      const out = [xs.length, near(xs, fittedLanes(g, 9, gap) ?? []), near(fittedLanes(g, 7, xs) ?? [0.5], xs), fittedLanes(g, 7, xs).length, fittedLanes(g, 40, xs)];
      [S.gels, now, past, future] = keep; await go(keep[4]); return out;
    });
    assert.deepEqual(has, [9, true, true, 7, null]);
    const kept = await page.evaluate(async () => { // the ladder, its name and the user's lane names stay when the number changes
      const keep = [S.gels, now, past, future, step], raw = Example.protein(), g = await addPhoto('names', raw, null, raw.quad); S.gels = [g]; now = g.id; past = []; future = []; prepare(g);
      const at = g.lanes.findIndex((l) => l.ladder); g.ladder = 'prplus'; g.others = []; findLadder(g); g.lanes[at === 4 ? 5 : 4].name = 'Mine'; g.auto = '';
      const sizes = g.lanes[at].marks.filter((m) => m.size).length; g.lanes = g.lanes.filter((l, i) => i === at || l.name === 'Mine' || i % 2); relane(g, 9);
      const out = [g.lanes.length, g.ladder, g.lanes.filter((l) => l.ladder).length, g.lanes.find((l) => l.ladder).marks.filter((m) => m.size).length === sizes, g.lanes.some((l) => l.name === 'Mine')];
      [S.gels, now, past, future] = keep; await go(keep[4]); return out;
    });
    assert.deepEqual(kept, [9, 'prplus', 1, true, true]);
  }
  { // a ladder chosen on a second photo gets its tick, not on the first, and not again once the tick was taken away
    const has = await page.evaluate(async () => {
      const keep = [S.gels, now, past, future, step], old = [recall('my-ladders', []), recall('ladders-chosen', {}), recall('ladder-dna', 'gr1k')], out = [], mine = () => recall('my-ladders', []).join(); remember('my-ladders', []); remember('ladders-chosen', {});
      for (const [i, key] of [[1, 'neb1k'], [1, 'neb1k'], [2, 'neb1k'], [3, 'neb100']]) { const g = await addPhoto('t' + i, Example.agarose(), new Uint8Array([i, 7]).buffer, null); S.gels = [g]; now = g.id; setKind(g, 'dna'); findLanes(g, null); pickLadder(g, key); out.push(mine()); }
      remember('my-ladders', []); remember('ladders-chosen', { neb1k: false }); pickLadder(gel(), 'neb1k'); out.push(mine());
      remember('my-ladders', old[0]); remember('ladders-chosen', old[1]); remember('ladder-dna', old[2]); [S.gels, now, past, future] = keep; await go(keep[4]); return out;
    });
    assert.deepEqual(has, ['', '', 'neb1k', 'neb1k', '']);
  }
  await page.evaluate(() => remember('ladder-protein', null));
  { // the frame that was found ends just inside a lane at the side: it gets wider, but not if the user has moved it
    const has = await page.evaluate(async () => {
      const keep = [S.gels, now, past, future, step], raw = Example.protein(), out = [], find = Wells.find;
      for (const [found, sure] of [[true, false], [false, false], [true, true]]) {
        Wells.find = (...a) => Object.assign(find(...a), { sure });
        const g = await addPhoto('narrow', raw, null, raw.quad); S.gels = [g]; now = g.id; past = []; future = []; findLanes(g, null);
        const xs = g.lanes.map((l) => l.x), to = Calc.project(g.quad), l = (xs[0] + xs[1]) / 2; out.push(xs.length);
        g.quad = [to(l, 0), to(1, 0), to(1, 1), to(l, 1)]; g.lanes = []; setTone(g); if (found) g.framed = String(g.quad);
        prepare(g); out.push(g.lanes.length);
      }
      Wells.find = find; [S.gels, now, past, future] = keep; await go(keep[4]); return out;
    });
    assert.deepEqual(has, [9, 9, 9, 8, 9, 9]); // with certain wells it is the clear row of the whole photo that brings the lane back
  }
  { // two rows of wells: one button makes two gels, each with its own lanes and ladder, and undo makes it one again. An invented gel
    const has = await page.evaluate(async () => {
      const keep = [S.gels, now, past, future, step], w = 900, h = 1000, data = new Uint8Array(w * h * 3), [mid, slope] = Calc.CURVE.dna, out = [];
      let seed = 3;
      const grey = new Float32Array(w * h).map(() => 90 + 6 * ((seed = seed * 48271 % 2147483647) / 2147483647));
      const box = (x, y, high, a) => { for (let j = -22; j <= 22; j++) for (let i = -45; i <= 45; i++) grey[(Math.round(y) + j) * w + x + i] += a / (1 + Math.exp((Math.abs(j) - high) / 1.2)) / (1 + Math.exp((Math.abs(i) - 36) / 1.5)); };
      [60, 540].forEach((top, r) => {
        for (let k = 0; k < 8; k++) box(65 + 110 * k, top, 8, -50);
        for (const s of Ladders.neb100.sizes) box(65 + 110 * (r ? 5 : 2), top + 40 + 360 / (1 + (s / mid) ** slope), 1.5, Ladders.neb100.bright.includes(s) ? 140 : 90);
        for (const k of [0, 1, 3, 6]) box(65 + 110 * k, top + 180 + 20 * k, 2, 100);
      });
      grey.forEach((v, i) => data.fill(Calc.clamp(v, 0, 255), i * 3, i * 3 + 3));
      const g = await addPhoto('two', { w, h, channels: 3, data, bits: 8, float: false }, null); S.gels = [g]; now = g.id; past = []; future = [];
      const say = () => out.push(S.gels.map((k) => [k.lanes.filter((l) => l.ladder).length, k.ladder, k.lanes.filter((l) => l.marks.filter((m) => m.size).length > 5).length, !!k.two]));
      go('lanes'); say(); out.push([message[0], $('rows').hidden]);
      $('splitRows').click(); say(); out.push([message[0], $('rows').hidden, S.gels.map((k) => Math.round(Calc.frameSize(k.loose ?? k.quad)[1]))]);
      $('undo').click(); say();
      // two rows that hesitate but point at the same ladder make it certain together; if they contradict each other, neither gets sizes
      const real = Calc.which, tell = (...answers) => { const k = gel(), was = JSON.stringify(k); k.chosen = true; Calc.which = (...a) => ({ ...real(...a), ...answers.shift() }); splitRows(k); Calc.which = real; out.push(S.gels.map((q) => [q.others.length > 0, q.lanes.some((l) => l.marks.some((m) => m.size))])); S.gels = [JSON.parse(was)]; now = S.gels[0].id; };
      tell({ others: ['gr100'] }, { others: ['gr100'] }, {}); tell({ others: ['gr100'] }, { others: ['gr100'] }, { others: ['gr100'], sure: false }); tell({}, { key: 'gr1k', others: ['neb100'] });
      [S.gels, now, past, future] = keep; go(keep[4]); return out;
    });
    assert.equal(has[0].length, 1); assert.ok(has[0][0][3], 'two rows seen'); assert.equal(has[0][0][2], 0, 'no sizes over both rows'); assert.deepEqual(has[1], ['twoRows', false]);
    assert.deepEqual(has[2], [[1, 'neb100', 1, false], [1, 'neb100', 1, false]], 'a ladder with sizes in both'); assert.deepEqual(has[3].slice(0, 2), ['rowsSplit', true]); assert.equal(has[3][2][0] + has[3][2][1], 1000);
    assert.deepEqual(has[4], has[0], 'undo gives the one gel back');
    assert.deepEqual(has.slice(5), [[[false, true], [false, true]], [[true, false], [true, false]], [[true, false], [true, false]]]);
  }
  { // a DNA ladder that fits poorly: the user chooses first; one that fits well is certain
    const marked = await page.evaluate(() => { const real = Calc.which, blue = Calc.isBlue, rows = Calc.wellRows, second = Wells.second, keep = JSON.stringify(gel()), out = []; Calc.isBlue = () => false; Calc.wellRows = Wells.second = () => 0; // the example on screen is a blue protein gel
      for (const [score, dark] of [[4, false], [5, false], [5, true]]) { gel().tone.dark = dark; Calc.which = (list, ladders) => ({ key: ladders.neb100 ? 'neb100' : null, score: ladders.neb100 ? score : 0, sure: true, others: [], next: 'neb1k', keys: list.map(() => 'neb100'), marks: list.map(() => [{ y: 0.3, size: 1000 }, { y: 0.5, size: 500 }]) }); const g = gel(); g.chosen = g.picked = false; guessLadder(g); out.push([g.others.length, g.lanes[0].marks.length]); }
      Calc.which = real; Calc.isBlue = blue; Calc.wellRows = rows; Wells.second = second; Object.assign(gel(), JSON.parse(keep)); return out; });
    assert.deepEqual(marked, [[1, 0], [0, 2], [1, 0]]); // dark bands are mostly protein: there even a good fit has to be confirmed
  }
  { // a question stays open: among the ladders that were ticked a fair fit with a clear lead is enough
    const marked = await page.evaluate(() => { const real = Calc.which, keep = JSON.stringify(gel()), had = recall('my-ladders', []), out = [];
      for (const [mine, score, ahead, more, rest = [score, 0]] of [[['neb100', 'neb1k'], 4.2, 2.1], [['neb100', 'neb1k'], 3.9, 2.1], [['neb100', 'neb1k'], 4.2, 1.9], [['neb100'], 4.2, 9], [['neb100', 'neb1k'], 4.2, 2.1, { picked: true }], [['neb100', 'neb1k'], 4.2, 2.1, { auto: 'changed' }], [['neb100', 'neb1k'], 4.2, 2.1, { two: 1 }], [['neb100', 'neb1k'], 4.2, 2.1, {}, [6, 0]], [['neb100', 'neb1k'], 4.2, 2.1, {}, [5, 4.5]]]) { const scores = [score, ...rest]; // rest: the best of all ladders, and the best of them upside down
        remember('my-ladders', mine); const g = gel(); Object.assign(g, { kind: 'dna', chosen: false, picked: false, two: 0, upside: false, others: ['gr100'], ladder: 'neb1k' }, more); g.tone.dark = false; g.lanes.forEach((l) => Object.assign(l, { ladder: false, marks: [] })); g.lanes[0].ladder = true; if (more?.two) { g.two = 0; g.lanes[1].ladder = true; } g.auto = more?.auto ?? JSON.stringify(g.lanes);
        Calc.which = (list) => ({ key: 'neb100', score: scores.shift(), ahead, speck: false, others: [], keys: list.map((_, i) => (i ? null : 'neb100')), marks: list.map((_, i) => (i ? null : [{ y: 0.3, size: 1000 }, { y: 0.5, size: 500 }])) }); amongMine(g); out.push([g.ladder, g.others.length, g.lanes[0].marks.length]); }
      Calc.which = real; remember('my-ladders', had); Object.assign(gel(), JSON.parse(keep)); return out; });
    assert.deepEqual(marked, [['neb100', 0, 2], ...Array(8).fill(['neb1k', 1, 0])]);
  }
  { // My ladders: nothing ticked at first, ticks are kept and used, and what the user changed stays
    const was = await page.evaluate(() => [step, recall('ladder-dna'), recall('ladder-protein')]);
    await go('bands'); await page.click('summary[data-t=myLadders]');
    const ticked = () => page.locator('#myLadders input:checked').count(), box = (k) => page.locator(`#myLadders input[value=${k}]`);
    assert.equal(await ticked(), 0); assert.equal(await page.locator('#myLadders input').count(), await page.evaluate(() => Object.values(Ladders).filter((l) => l.kind !== 'rna').length));
    const own = () => page.evaluate(() => { const real = Calc.which, blue = Calc.isBlue, seen = {}; Calc.isBlue = () => false; /* a blue gel only asks for protein ladders */ Calc.which = (list, ladders, c) => { for (const k in ladders) if (ladders[k].own) seen[k] = 1; return real(list, ladders, c); }; const keep = JSON.stringify(gel()), g = gel(); g.chosen = g.picked = false; guessLadder(g); Calc.which = real; Calc.isBlue = blue; Object.assign(g, JSON.parse(keep)); return Object.keys(seen).sort(); });
    await page.evaluate(() => { remember('ladder-dna', 'neb100'); remember('ladder-protein', 'pp'); }); assert.deepEqual(await own(), ['pp'], 'one DNA ladder chosen before gives no lead');
    const lanes = () => page.evaluate(() => { const g = gel(); return JSON.stringify([g.ladder, g.lanes]); });
    await page.evaluate(() => { gel().picked = true; }); const before = await lanes();
    await box('neb100').check(); await box('neb1k').check(); assert.equal(await lanes(), before, 'the own choice stays');
    assert.equal(await page.evaluate(() => document.activeElement.value), 'neb1k', 'the tick box keeps the focus');
    assert.deepEqual(await own(), ['neb100', 'neb1k', 'pp']); await box('pr').check(); assert.deepEqual(await own(), ['neb100', 'neb1k', 'pr'], 'ticks go before the last choice');
    await page.locator('#myLadders').scrollIntoViewIfNeeded(); await page.screenshot({ path: dir + 'walk-my-ladders.png' });
    for (const k of ['neb100', 'neb1k', 'pr']) await box(k).uncheck(); assert.equal(await ticked(), 0);
    { // a ladder the user picked can be kept with one click; without that click nothing is remembered
      const keep = await page.evaluate(() => { gel().picked = false; render(); return JSON.stringify([gel(), lang]); }), mine = () => page.evaluate(() => recall('my-ladders', [])); assert.ok(await page.isHidden('#keepLadder'), 'nothing picked yet');
      const key = await page.evaluate(() => [...$('ladder').options].map((o) => o.value).find((v) => Ladders[v] && v !== gel().ladder)); await page.selectOption('#ladder', key);
      assert.ok(await page.isVisible('#keepLadder')); assert.deepEqual(await mine(), []); await page.click('#keepLadder'); assert.deepEqual(await mine(), [key]); assert.equal(await ticked(), 1);
      assert.ok(await page.isHidden('#keepLadder')); assert.equal(await page.evaluate(() => document.activeElement.id), 'ladder'); await box(key).uncheck(); assert.ok(await page.isVisible('#keepLadder'), 'it can be undone');
      await page.evaluate((old) => { Object.assign(gel(), JSON.parse(old)[0]); render(); }, keep);
    } await page.evaluate(([, dna, protein]) => { gel().picked = false; remember('ladder-dna', dna); remember('ladder-protein', protein); }, was); await go(was[0]);
  }
  await page.evaluate(() => { const g = gel(); quarter(g, 1); quarter(g, 1); findLanes(g, null); g.upside = true; render(); }); assert.ok(await page.locator('#upside').isVisible()); await page.screenshot({ path: dir + 'walk-upside.png' });
  await page.evaluate(() => { const g = gel(); g.upside = false; if (!g.lanes.some((l) => l.ladder)) g.lanes[6].ladder = true; g.others = ['pp']; for (const l of g.lanes) l.marks = []; render(); }); await go('bands'); assert.match(await page.innerText('#ladderNote'), /niet.*zeker|zeker is het niet/); assert.equal(await page.locator('#marks select').count(), 0, 'no sizes while it is not certain');
  await go('lanes'); await page.click('#findLanes'); assert.ok(await page.evaluate(() => gel().others.length === 1 && gel().lanes.every((l) => !l.marks.length)), 'finding the lanes again does not make it certain'); await go('bands');
  await page.click('#findLadder'); assert.ok(await page.evaluate(() => gel().lanes.some((l) => l.marks.length) && !gel().others.length), 'one click accepts the ladder'); await page.evaluate(() => { gel().upside = true; }); await go('lanes');
  await page.click('#turnOver'); assert.ok(await page.locator('#upside').isHidden()); assert.equal(await page.inputValue('#laneCount'), '9');
  await go('bands'); assert.equal(await page.locator('#marks select').count(), 7); // the example is another ladder, read as Precision Plus here, and its last band counts as the dye front
  await help.tool(page)('other'); await page.screenshot({ path: dir + 'walk-en.png' });
  await browser.close();
  assert.deepEqual(problems, []);
  console.log('Everything works. Now look at the pictures in shots/.');
})().catch((e) => { console.error(e); process.exit(1); });
