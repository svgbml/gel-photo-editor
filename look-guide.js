// node look-guide.js    (needs Playwright, which is not part of the tool)
// The guided route in a real browser: open a photo, check the lanes, say what is in each lane, verify, save. All pictures are invented.
const { chromium } = require('playwright');
const assert = require('node:assert');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js'), help = require('./look-help.js');
for (const f of ['tiff', 'ladders', 'calc', 'example']) require(`./${f}.js`);
execFileSync(process.execPath, [`${__dirname}/build.js`]);
(async () => {
  const browser = await chromium.launch(), context = await browser.newContext({ locale: 'nl-NL', viewport: { width: 1360, height: 860 }, acceptDownloads: true }), problems = [];
  await context.route(/^https?:/, (r) => r.abort());
  const page = await context.newPage(), dir = `${__dirname}/shots/`;
  page.setDefaultTimeout(30000); page.on('pageerror', (e) => problems.push(e.message));
  await page.goto(`file://${__dirname}/dist/${TOOL.file}`);
  // Two photos at once, made from the examples
  const png = async (make) => ({ name: make + '.png', mimeType: 'image/png', buffer: Buffer.from((await page.evaluate((m) => { const e = Example[m](), pic = Calc.picture(e), c = document.createElement('canvas'); toCanvas(c, Calc.paint(planesOf(pic), PLAIN), pic.w, pic.h); return c.toDataURL(); }, make)).split(',')[1], 'base64') });
  const dna = await png('agarose'), protein = await png('protein'), role = (n) => page.locator(`#roles li:nth-child(${n}) select`), name = (n) => page.locator(`#roles li:nth-child(${n}) input`);
  await page.setInputFiles('#files', [dna, protein]);
  await page.waitForSelector('#work:not([hidden])'); const go = help.go(page), text = (id) => page.innerText('#' + id), panel = page.locator('#lanePanel'), foot = (n) => page.locator('#strips .laneFoot').nth(n - 1);
  // 1. Photo: three screens, both gels at the top, and the crop from the start
  assert.deepEqual(await page.locator('#tabs button').allInnerTexts(), ['Foto', 'Lanen', 'Figuur']); assert.equal(await page.evaluate(() => step), 'photo'); assert.equal(await page.locator('#gelTabs button').count(), 3);
  const loose = await page.evaluate(() => Calc.frameSize(S.gels[0].loose)), size = await page.evaluate(() => Calc.frameSize(S.gels[0].quad)); assert.ok(size[1] < loose[1] && size[0] < loose[0], 'cropped');
  await page.screenshot({ path: dir + 'guide-1.png' });
  // the ladder lanes, in the tool for it
  await go('lanes'); assert.equal(await page.inputValue('#laneCount'), '8'); await go('bands');
  const pressed = () => page.locator('#ladderLanes button[aria-pressed=true]').allInnerTexts();
  assert.deepEqual(await pressed(), ['M', 'M'], 'both ladder lanes');
  await page.click('#ladderLanes button:nth-child(3)'); assert.deepEqual(await pressed(), ['M', 'M', 'M']); await page.click('#ladderLanes button:nth-child(3)');
  // 2. Lanes: what is where, by clicking on the gel; the shape is that of the crop
  await page.click('#step-gel'); const shape = await page.evaluate(() => { const b = document.querySelector('#strips svg').getBoundingClientRect(); return b.height / b.width; }); assert.ok(Math.abs(shape / (size[1] / size[0]) - 1) < 0.01, `the shape of the crop: ${shape}`);
  const pick = async (n, r) => { await foot(n).click(); await panel.locator('input[type=radio]').nth(['ladder', 'sample', 'pos', 'neg', 'empty'].indexOf(r)).check(); };
  assert.deepEqual(await page.evaluate(() => [0, 1, 7].map((i) => roleOf(gel().lanes[i]))), ['ladder', 'sample', 'ladder']);
  await pick(5, 'neg'); await pick(2, 'pos'); await foot(3).click(); await panel.locator('.laneTitle input').fill('K7'); await panel.locator('.laneTitle input').press('Tab'); assert.equal(await page.evaluate(() => gel().lanes[2].name), 'K7');
  await foot(3).press('ArrowRight'); assert.equal(await panel.locator('.laneTitle span').innerText(), 'Laan 3', 'the arrow keys go along the lanes');
  await page.screenshot({ path: dir + 'guide-2.png' });
  // the same in one list
  await go('fill'); assert.deepEqual(await Promise.all([1, 2, 5, 8].map((n) => role(n).inputValue())), ['ladder', 'pos', 'neg', 'ladder']); assert.equal(await name(3).inputValue(), 'K7'); await name(3).focus(); await name(3).press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.closest('li') === $('roles').children[3]), true, 'Enter goes to the next lane');
  await role(4).selectOption('own'); await go('paper'); assert.match(await text('paperSee'), /zonder naam: .*3/, 'a custom lane needs a text'); await go('fill'); await name(4).fill('Wild type'); await name(4).press('Tab');
  await page.fill('#expect', '1480'); await page.press('#expect', 'Tab');
  // 3. Figure: both gels, saving only after every check
  await page.click('#step-paper'); const figure = await text('paperFigure'); for (const x of ['PC', 'K7', 'Wild type', 'NC']) assert.ok(figure.includes(x), x);
  assert.match(await page.inputValue('#paperCaption'), /NC: negatieve controle; PC: positieve controle/); assert.match(await page.evaluate(() => reportText()), /4 \(negatieve controle\)/);
  const inFigure = await page.evaluate(() => { const [, , w, h] = paperInfo.info[0].pic; return h / w; }); assert.ok(Math.abs(inFigure / (size[1] / size[0]) - 1) < 0.01, `the figure has the crop: ${inFigure}`);
  await go('figure'); assert.ok(await page.isDisabled('#savePng')); await page.click('#step-paper'); await page.screenshot({ path: dir + 'guide-3.png' });
  const files = []; page.on('download', (d) => files.push(d.suggestedFilename())); let asked = 0;
  // choosing between two ladders is followed by the question whether the sizes are right
  const confirmAll = async () => { for (;;) { if (!await page.evaluate(() => leftChecks().length)) return; assert.ok(asked++ < 30, 'every check can be confirmed'); await page.evaluate(() => go('paper')); await page.click('#saveNow'); assert.notEqual(await page.evaluate(() => step), 'paper', 'the button goes to the next check'); const n = await page.evaluate(() => leftChecks().length); const ask = await page.locator('#panel .ask:visible').first().innerText(); await page.locator('#panel .ask:visible button').first().click(); assert.ok(await page.evaluate(() => leftChecks().length) < n || /Welke ladder/.test(ask), 'one check less: ' + ask + JSON.stringify(await page.evaluate(() => leftChecks().map((c) => c.text)))); } };
  await confirmAll(); console.log(asked, 'checks'); assert.ok(asked >= 6); await page.click('#step-paper'); assert.deepEqual(files, []); await page.locator('#saveFor input[value=paper]').check(); await page.click('#saveNow'); await page.waitForFunction(() => /gelfiguur\.tif/.test($('savedAs').innerText)); await page.waitForTimeout(500);
  assert.deepEqual(files.sort(), ['agarose +1 bewerkingen.txt', 'agarose +1 gelfiguur.tif'], 'the figure and the list');
  assert.equal(await page.evaluate(() => unsaved()), false, 'saved is safe');
  for (const [k, like] of [['report', /\.docx$/], ['journal', /bijlage\.pdf$/], ['slide', /\.pptx$/]]) { await page.locator(`#saveFor input[value=${k}]`).check(); const [d] = await Promise.all([page.waitForEvent('download', { predicate: (d) => like.test(d.suggestedFilename()) }), page.click('#saveNow')]); assert.match(d.suggestedFilename(), like); }
  // A change that matters asks for a new look; a name does not. Making the crop wider gives the whole gel back, and names stay
  await go('fill'); await page.locator('#gelTabs button').first().click(); await name(3).fill('K8'); await name(3).press('Tab'); assert.equal(await page.evaluate(() => leftChecks().length), 0); await page.click('#step-paper'); assert.ok((await text('paperFigure')).includes('K8'));
  await go('crop'); await page.click('#whole'); assert.ok(await page.evaluate(() => leftChecks().length) >= 1); const back = await page.evaluate(() => Calc.frameSize(gel().quad)); assert.ok(back[1] >= loose[1] - 1 && back[0] >= loose[0] - 1);
  assert.equal(await page.evaluate(() => gel().lanes[2].name), 'K8'); await go('figure'); assert.ok(await page.isDisabled('#savePng'));
  { // the browser warns before unsaved work is lost; saying no keeps it
    assert.equal(await page.evaluate(() => unsaved()), true); let kind = ''; page.once('dialog', async (d) => { kind = d.type(); await d.dismiss(); }); await help.tool(page)('tool_clear'); await page.waitForTimeout(500);
    assert.equal(kind, 'beforeunload'); assert.equal(await page.evaluate(() => S.gels.length), 2);
  }
  { // names in the list of lanes: on one line, over two lines, or all upright; never through each other. The same on the screen Lanes
    await go('fill'); await page.locator('#gelTabs button').first().click(); const put = (list) => page.evaluate((n) => { gel().lanes.forEach((l, i) => { l.name = n[i] ?? ''; }); render(); }, list);
    const crossing = (where = '#overlay .size') => page.evaluate((w) => { const b = [...document.querySelectorAll(w)].map((e) => e.getBoundingClientRect()); return b.some((p, i) => b.some((q, k) => k > i && p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 4 && q.top < p.bottom - 4)); }, where), turned = () => page.locator('#overlay .size[transform]').count(), was = await page.evaluate(() => gel().lanes.map((l) => l.name));
    await put(was.map((_, i) => `Monster met nummer ${i}`)); assert.equal(await crossing(), false); assert.equal(await turned(), 0); await page.screenshot({ path: dir + 'guide-names-two.png' });
    await put(was.map((_, i) => `Overexpressieconstruct-${i}`)); assert.equal(await crossing(), false); assert.equal(await turned(), was.length); await page.screenshot({ path: dir + 'guide-names-upright.png' });
    await go('gel'); assert.equal(await crossing('#strips .laneName'), false); await page.screenshot({ path: dir + 'guide-names-lanes.png' }); await put(was);
  }
  // A band in the negative control and an empty positive control are reported
  const see = await page.evaluate(() => { const g = S.gels[0], [, a, b, c, n] = g.lanes, keep = [a.role, n.role]; const out = [remarks(g).map((r) => r.key)]; a.role = 'neg'; n.role = 'pos'; out.push(remarks(g).map((r) => r.key)); [a.role, n.role] = keep; return out; });
  assert.deepEqual(see, [[], ['negSame', 'posNone']]);
  // Two and three kinds of ladder in one gel: each gets its own column with its name, M1 and M2 above the lanes
  await page.evaluate(() => { S.gels = [S.gels[0]]; now = S.gels[0].id; go('bands'); }); await page.locator('#laneLadders select').nth(1).selectOption('gr1kp'); await go('figure');
  const two = await page.locator('#figure').innerText(); for (const x of ['M1', 'M2', 'GeneRuler', 'Plus']) assert.ok(two.includes(x), x); assert.match(await page.inputValue('#caption'), /M1: GeneRuler 1 kb \(bp\); M2: GeneRuler 1 kb Plus \(bp\)/); await page.screenshot({ path: dir + 'guide-ladders.png' });
  await page.evaluate(() => { const g = gel(), l = g.lanes[5]; setRole(g, l, 'ladder'); l.key = 'neb1k'; l.marks = [{ y: 0.3, size: 3000 }, { y: 0.5, size: 1000 }]; render(); }); assert.ok((await page.locator('#figure').innerText()).includes('M3')); await page.screenshot({ path: dir + 'guide-ladders3.png' });
  // The project file keeps what is in the lanes, and which checks were done
  await page.evaluate(() => change(() => checks().forEach(mark))); const done = await page.evaluate(() => leftChecks().length);
  const report = await page.inputValue('#report'); await go('paper'); const [d] = await Promise.all([page.waitForEvent('download', { predicate: (k) => /gelproject$/.test(k.suggestedFilename()) }), page.click('#saveProject')]); await d.saveAs(dir + 'guide.gelproject');
  await page.reload(); await page.setInputFiles('#files', dir + 'guide.gelproject'); await page.waitForSelector('#work:not([hidden])'); await go('figure'); assert.equal(await page.evaluate(() => leftChecks().length), done);
  assert.equal(await page.inputValue('#report'), report); fs.unlinkSync(dir + 'guide.gelproject');
  { // a gel on which things went wrong: each lane gets its cause, with an explanation, a remedy and a source
    const { base: { w, h, grey } } = require('./wrong-gel.js')(false), b64 = Buffer.from(Uint8Array.from(grey, (v) => v * 255)).toString('base64');
    await page.evaluate(async ([W, H, s]) => { const d = atob(s), g = await addPhoto('wrong', { w: W, h: H, channels: 1, data: Uint8Array.from(d, (c) => c.charCodeAt(0)), bits: 8, float: false }, null); S.gels = [g]; now = g.id; past = []; ready(g); go('remarks'); }, [w, h, b64]);
    assert.equal(await page.evaluate(() => gel().lanes.length), 8); const seen = await page.locator('#remarks').innerText(); for (const [n, x] of [[2, 'te veel geladen'], [3, 'smeer']]) assert.match(seen, new RegExp(`Laan ${n}: .*${x}`)); assert.doesNotMatch(seen, /slotje/); // lane 5 has some, but on real gels that remark was never right
    await page.locator('#remarks summary').filter({ hasText: 'smeer' }).click(); assert.match(await page.locator('#remarks details[open]').innerText(), /Voorkomen: .*Bron: Thermo Fisher/s); await page.locator('#remarks').scrollIntoViewIfNeeded(); await page.screenshot({ path: dir + 'guide-wrong.png' });
    await go('fill'); await role(6).selectOption('pos'); await role(8).selectOption('neg'); await go('remarks'); const end = await page.locator('#remarks').innerText(); assert.match(end, /Laan 5, positieve controle: geen/); assert.match(end, /Laan 7, negatieve controle: .*besmetting/); await page.screenshot({ path: dir + 'guide-wrong-end.png' });
  }
  { // a photo from the clipboard opens like a file; text in a name field stays text
    const n = await page.evaluate(() => S.gels.length); await page.evaluate((b64) => { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], 'image.png', { type: 'image/png' })); dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }, dna.buffer.toString('base64'));
    await page.waitForFunction((k) => S.gels.length === k, n + 1, { timeout: 20000 });
  }
  // English on a phone
  const phone = await browser.newContext({ locale: 'en-GB', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }), p = await phone.newPage(); p.on('pageerror', (e) => problems.push(e.message));
  await p.goto(`file://${__dirname}/dist/${TOOL.file}`); await p.setInputFiles('#files', dna); await p.waitForSelector('#work:not([hidden])');
  for (const s of ['photo', 'gel', 'paper', 'crop', 'light', 'lanes', 'fill', 'bands', 'compare', 'notes', 'remarks', 'figure', 'gels']) { await help.go(p)(s); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'too wide'); await p.screenshot({ path: `${dir}guide-phone-${s}.png`, fullPage: true }); }
  await browser.close();
  assert.deepEqual(problems, []);
  console.log('Everything works. Now look at the pictures in shots/.');
})().catch((e) => { console.error(e); process.exit(1); });
