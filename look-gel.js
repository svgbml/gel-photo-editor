// node look-gel.js    (needs Playwright, which is not part of the tool)
// Works through the program in a real browser as a person would: opens a 16-bit TIFF, frames it, names lanes, leaves one out, measures a band, draws an arrow, saves and opens again.
// All pictures are invented. Pictures of the screen and the saved figures go to shots/.
const { chromium } = require('playwright');
const assert = require('node:assert');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js');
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
  page.on('pageerror', (e) => problems.push(e.message));
  await page.goto(`file://${__dirname}/dist/${TOOL.file}`);
  const go = (s) => page.click('#step-' + s), status = () => page.innerText('#status'), at = async (x, y) => { const b = await page.locator('#overlay').boundingBox(); return [b.x + x * b.width, b.y + y * b.height]; };
  const draw = async (x, y, x2, y2) => { await page.mouse.move(...await at(x, y)); await page.mouse.down(); await page.mouse.move(...await at((x + x2) / 2, (y + y2) / 2)); await page.mouse.move(...await at(x2, y2)); await page.mouse.up(); };
  const save = async (button, name) => { const [d] = await Promise.all([page.waitForEvent('download'), page.click(button)]); await d.saveAs(dir + name); return fs.readFileSync(dir + name); };

  await page.setInputFiles('#files', { name: 'gel.tif', mimeType: 'image/tiff', buffer: tiff(Example.agarose()) });
  await page.waitForSelector('#work:not([hidden])');
  assert.ok(await page.isChecked('#kindDna'), 'light bands on dark are taken for agarose');
  // Frame: draw outside is a new one, a corner pulls, the arrow keys move, and undo brings it back.
  await page.click('#whole'); await page.mouse.move(0, 0);
  const points = () => page.locator('#overlay polygon.frame').getAttribute('points'), first = await points();
  await page.locator('[data-h=c2]').focus(); await page.keyboard.press('Shift+ArrowLeft'); await page.keyboard.press('Shift+ArrowUp');
  assert.notEqual(await points(), first);
  assert.equal(await page.evaluate(() => document.activeElement.dataset.h), 'c2', 'the corner keeps the focus');
  await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z');
  assert.equal(await points(), first);
  // Lanes and ladder
  await go('lanes');
  assert.equal(await page.inputValue('#laneCount'), '8');
  assert.equal(await page.locator('#laneList input[type=checkbox] >> nth=1').isChecked(), true, 'the ladder lane is recognised');
  await page.evaluate(() => { const i = document.querySelectorAll('#laneList input[type=text]')[1], d = new DataTransfer(); d.setData('text', 'WT\nK1\nK2\nNTC\nK3\nK4\n'); i.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); });
  assert.equal(await page.inputValue('#laneList li:nth-child(7) input[type=text]'), 'K4');
  await go('bands');
  assert.equal(await page.locator('#marks select').count(), 28);
  const lane = async (n) => page.evaluate((k) => gel().lanes[k].x, n - 1);
  await page.mouse.click(...await at(await lane(2), Example.dnaAt(1480) + 0.012)); // a little beside the band
  assert.match(await page.innerText('#marks tr:nth-child(16)'), /2 · WT\s+1\.500 bp/);
  await page.click('#shiftUp'); assert.equal(await page.inputValue('#marks tr:nth-child(2) select'), '8000'); await page.click('#undo');
  const csv = String(await save('#saveSizes', 'maten.csv')); assert.match(csv, /2;WT;1500/);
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
  assert.match(await page.inputValue('#report'), /5 \(NTC\)/);
  assert.match(await page.inputValue('#caption'), /lijn/i);
  await page.screenshot({ path: dir + 'walk-figure.png' });
  // The saved files
  const png = await save('#savePng', 'figuur.png'), w = Math.round(120 / 25.4 * 300);
  assert.equal(png.readUInt32BE(16), w); assert.ok(png.includes('pHYs')); assert.equal(png.readUInt32BE(png.indexOf('pHYs') + 4), 11811);
  const tif = await save('#saveTiff', 'figuur.tif'), t = await Tiff.read(Tiff.open(tif.buffer.slice(tif.byteOffset, tif.byteOffset + tif.length)), 0); assert.equal(t.w, w);
  const svg = String(await save('#saveSvg', 'figuur.svg')); assert.match(svg, /a&lt;b &amp; &quot;c&quot;/); assert.match(svg, /width="120mm"/);
  assert.match(String(await save('#saveReport', 'verslag.txt')), /gel\.tif/);
  // Save the project, start again, open it: the same figure.
  const before = await page.locator('#figure').innerHTML(), old = await page.inputValue('#report');
  await save('#saveProject', 'test.gelproject');
  await page.reload();
  await page.setInputFiles('#files', dir + 'test.gelproject');
  await page.waitForSelector('#work:not([hidden])');
  assert.equal(await page.inputValue('#report'), old);
  assert.equal((await page.locator('#figure').innerHTML()).replace(/gel\d+/g, ''), before.replace(/gel\d+/g, ''));
  await page.setInputFiles('#files', { name: 'stuk.gelproject', mimeType: 'text/plain', buffer: Buffer.from('{"kind":"x"}') }); await page.waitForTimeout(200);
  assert.match(await status(), /stuk\.gelproject/);
  await page.setInputFiles('#files', { name: 'geen foto.png', mimeType: 'image/png', buffer: Buffer.from('hallo') }); await page.waitForTimeout(200);
  assert.match(await status(), /geen foto\.png/); assert.equal(await page.locator('.thumb').count(), 1);

  // A tilted colour photo of a protein gel: draw a frame, set it straight.
  const p = Example.protein(), url = await page.evaluate(({ w: W, h: H, d }) => { const c = document.createElement('canvas'), s = atob(d); c.width = W; c.height = H; const i = new ImageData(W, H); for (let k = 0, o = 0; k < s.length; k += 3) { i.data[o++] = s.charCodeAt(k); i.data[o++] = s.charCodeAt(k + 1); i.data[o++] = s.charCodeAt(k + 2); i.data[o++] = 255; } c.getContext('2d').putImageData(i, 0, 0); return c.toDataURL(); }, { w: p.w, h: p.h, d: Buffer.from(p.data).toString('base64') });
  await page.setInputFiles('#files', { name: 'eiwit.png', mimeType: 'image/png', buffer: Buffer.from(url.split(',')[1], 'base64') });
  await page.waitForFunction(() => document.querySelectorAll('.thumb').length === 2);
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
  const knob = await page.locator('[data-h=turn]').boundingBox(), frame = await page.locator('polygon.frame').boundingBox(), mid = [frame.x + frame.width / 2, frame.y + frame.height / 2], at0 = [knob.x + knob.width / 2, knob.y + knob.height / 2];
  await page.mouse.move(...at0); await page.mouse.down(); // a quarter of the way to 40 degrees and then back to where it was
  for (const d of [10, 40, 0]) { const a = d * Math.PI / 180, [x, y] = [at0[0] - mid[0], at0[1] - mid[1]]; await page.mouse.move(mid[0] + x * Math.cos(a) - y * Math.sin(a), mid[1] + x * Math.sin(a) + y * Math.cos(a)); if (d === 40) assert.ok(Math.abs(await turned() - angle + 40.2) < 0.5, `the handle gives ${await turned()}`); }
  await page.mouse.up(); assert.equal((await lanesNow()).length, own.length, 'turning there and back loses no lane');
  await page.evaluate(() => { gel().lanes[2].name = 'eigen'; }); await page.fill('#angleOut', '-2'); await page.locator('#angleOut').press('Tab');
  assert.equal(await page.evaluate(() => gel().lanes.filter((l) => l.name === 'eigen').length), 1, 'own names stay'); assert.match(await status(), /meegedraaid/);
  await page.fill('#angleOut', String(angle)); await page.locator('#angleOut').press('Tab'); await page.evaluate(() => { gel().lanes = []; });
  await go('light'); assert.equal(await page.inputValue('#channel'), 'r'); await page.check('#flat');
  await page.locator('#gamma').focus(); for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowRight');
  assert.match(await page.innerText('#warnings'), /gamma/i);
  await page.click('#auto');
  await go('lanes'); assert.equal(await page.inputValue('#laneCount'), '9'); await page.screenshot({ path: dir + 'walk-protein.png' });
  assert.ok(await page.locator('#upside').isHidden(), 'upright, so no suggestion');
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
  { // a DNA ladder that fits poorly: the user chooses first; one that fits well is certain
    const marked = await page.evaluate(() => { const real = Calc.which, keep = JSON.stringify(gel()), out = [];
      for (const score of [4, 5]) { Calc.which = (list, ladders) => ({ key: ladders.neb100 ? 'neb100' : null, score: ladders.neb100 ? score : 0, sure: true, others: [], next: 'neb1k', keys: list.map(() => 'neb100'), marks: list.map(() => [{ y: 0.3, size: 1000 }, { y: 0.5, size: 500 }]) }); const g = gel(); g.chosen = g.picked = false; guessLadder(g); out.push([g.others.length, g.lanes[0].marks.length]); }
      Calc.which = real; Object.assign(gel(), JSON.parse(keep)); return out; });
    assert.deepEqual(marked, [[1, 0], [0, 2]]);
  }
  { // My ladders: nothing ticked at first, ticks are kept and used, and what the user changed stays
    const was = await page.evaluate(() => [step, recall('ladder-dna'), recall('ladder-protein')]);
    await go('bands'); await page.click('summary[data-t=myLadders]');
    const ticked = () => page.locator('#myLadders input:checked').count(), box = (k) => page.locator(`#myLadders input[value=${k}]`);
    assert.equal(await ticked(), 0); assert.equal(await page.locator('#myLadders input').count(), await page.evaluate(() => Object.keys(Ladders).length));
    const own = () => page.evaluate(() => { const real = Calc.which, seen = {}; Calc.which = (list, ladders, c) => { for (const k in ladders) if (ladders[k].own) seen[k] = 1; return real(list, ladders, c); }; const keep = JSON.stringify(gel()), g = gel(); g.chosen = g.picked = false; guessLadder(g); Calc.which = real; Object.assign(g, JSON.parse(keep)); return Object.keys(seen).sort(); });
    await page.evaluate(() => { remember('ladder-dna', 'neb100'); remember('ladder-protein', 'pp'); }); assert.deepEqual(await own(), ['pp'], 'one DNA ladder chosen before gives no lead');
    const lanes = () => page.evaluate(() => { const g = gel(); return JSON.stringify([g.ladder, g.lanes]); });
    await page.evaluate(() => { gel().picked = true; }); const before = await lanes();
    await box('neb100').check(); await box('neb1k').check(); assert.equal(await lanes(), before, 'the own choice stays');
    assert.equal(await page.evaluate(() => document.activeElement.value), 'neb1k', 'the tick box keeps the focus');
    assert.deepEqual(await own(), ['neb100', 'neb1k', 'pp']); await box('pr').check(); assert.deepEqual(await own(), ['neb100', 'neb1k', 'pr'], 'ticks go before the last choice');
    await page.locator('#myLadders').scrollIntoViewIfNeeded(); await page.screenshot({ path: dir + 'walk-my-ladders.png' });
    for (const k of ['neb100', 'neb1k', 'pr']) await box(k).uncheck(); assert.equal(await ticked(), 0); await page.evaluate(([, dna, protein]) => { gel().picked = false; remember('ladder-dna', dna); remember('ladder-protein', protein); }, was); await go(was[0]);
  }
  await page.evaluate(() => { const g = gel(); quarter(g, 1); quarter(g, 1); findLanes(g, null); g.upside = true; render(); }); assert.ok(await page.locator('#upside').isVisible()); await page.screenshot({ path: dir + 'walk-upside.png' });
  await page.evaluate(() => { const g = gel(); g.upside = false; g.others = ['pp']; for (const l of g.lanes) l.marks = []; render(); }); await go('bands'); assert.match(await page.innerText('#ladderNote'), /niet.*zeker|zeker is het niet/); assert.equal(await page.locator('#marks select').count(), 0, 'no sizes while it is not certain');
  await go('lanes'); await page.click('#findLanes'); assert.ok(await page.evaluate(() => gel().others.length === 1 && gel().lanes.every((l) => !l.marks.length)), 'finding the lanes again does not make it certain'); await go('bands');
  await page.click('#findLadder'); assert.ok(await page.evaluate(() => gel().lanes.some((l) => l.marks.length) && !gel().others.length), 'one click accepts the ladder'); await page.evaluate(() => { gel().upside = true; }); await go('lanes');
  await page.click('#turnOver'); assert.ok(await page.locator('#upside').isHidden()); assert.equal(await page.inputValue('#laneCount'), '9');
  await go('bands'); assert.equal(await page.locator('#marks select').count(), 9);
  await page.click('#lang'); await page.screenshot({ path: dir + 'walk-en.png' });
  await browser.close();
  assert.deepEqual(problems, []);
  console.log('Everything works. Now look at the pictures in shots/.');
})().catch((e) => { console.error(e); process.exit(1); });
