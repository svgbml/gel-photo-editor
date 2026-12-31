// node look-finish.js    (needs Playwright, which is not part of the tool)
// The finished figure: journal settings, styles, signs, strips, changing texts in the figure, and saving as Word, PowerPoint, PDF and ZIP. All pictures are invented.
const { chromium } = require('playwright');
const assert = require('node:assert');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js'), help = require('./look-help.js');
execFileSync(process.execPath, [`${__dirname}/build.js`]);
(async () => {
  const browser = await chromium.launch(), context = await browser.newContext({ locale: 'nl-NL', viewport: { width: 1360, height: 900 }, acceptDownloads: true }), problems = [], dir = `${__dirname}/shots/`; fs.mkdirSync(dir, { recursive: true });
  const page = await context.newPage(); page.setDefaultTimeout(20000); page.on('pageerror', (e) => problems.push(e.message)); page.on('dialog', (d) => d.accept());
  await page.goto(`file://${__dirname}/dist/${TOOL.file}`); await page.click('#example'); await page.waitForSelector('#work:not([hidden])');
  const go = help.go(page), seen = () => help.seen(page), look = (f, a) => page.evaluate(f, a), at = async (x, y) => { const b = await page.locator('#overlay').boundingBox(); return [b.x + x * b.width, b.y + y * b.height]; };
  const pull = async (a, b) => { await page.mouse.move(...await at(...a)); await page.mouse.down(); await page.mouse.move(...await at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)); await page.mouse.move(...await at(...b)); await page.mouse.up(); };
  const save = async (id, name) => { const [d] = await Promise.all([page.waitForEvent('download'), page.click('#' + id)]); await d.saveAs(dir + name); return d.suggestedFilename(); };
  const pen = (n) => page.click(`#pens button:nth-child(${n})`), words = () => page.locator('#figure').textContent(), open = (name) => page.locator('summary', { hasText: name }).click(), shot = (name) => page.screenshot({ path: dir + name });
  // a sign with its meaning, a bracket, an enlargement
  await go('notes'); await pen(4); await page.mouse.click(...await at(0.3, 0.4)); await page.fill('#noteList li:last-child input', 'aspecifieke band'); await page.keyboard.press('Tab'); await page.mouse.click(...await at(0.5, 0.4));
  assert.deepEqual(await look(() => gel().notes.filter((n) => n.kind === 'mark').map((n) => n.about)), ['aspecifieke band', 'aspecifieke band'], 'the same sign means the same');
  await pen(5); await page.fill('#noteText', 'doel'); await pull([0.5, 0.45], [0.5, 0.6]); await pen(7); await pull([0.25, 0.3], [0.5, 0.55]); await shot('finish-notes.png');
  await go('figure'); assert.match(await page.locator('#caption').inputValue(), /\*: aspecifieke band/); assert.match(await page.locator('#caption').inputValue(), /gestippelde kader/); assert.match(await page.locator('#report').inputValue(), /Vergroot weergegeven: 25% van de breedte/); assert.match(await words(), /doel/);
  // journal settings, more settings, text beside the gel
  await page.selectOption('#preset', 'nature1'); assert.deepEqual(await look(() => [S.fig.width, S.fig.cols, S.fig.font, S.fig.dpi]), [89, 1, 7, 300]); await page.fill('#side', 'Kleuring: *GelRed*'); await page.keyboard.press('Tab');
  await open('Meer instellingen'); await page.check('#poles'); await page.selectOption('#face', 'times'); assert.equal(await page.locator('#preset').inputValue(), '', 'another font is no longer the setting of the journal'); await shot('finish-figure.png');
  // a text is changed in the figure, and a sign goes into the field that is in use
  const title = page.locator('#figure [data-e$=" title"]').first(); await title.click(); await page.fill('#figure input', 'PCR van '); await open('Griekse letters'); await page.click('#signs button:has-text("β")'); await page.locator('#figure input').press('Enter');
  assert.equal(await look(() => S.gels[0].title), 'PCR van β'); await page.click('#undo'); assert.notEqual(await look(() => S.gels[0].title), 'PCR van β'); await page.click('#redo');
  const lane = page.locator('#figure [data-e*=" lane "]').nth(1); const before = await look(() => JSON.stringify(S.gels[0].lanes.map((l) => l.name))); await lane.click(); await page.locator('#figure input').press('Escape'); assert.equal(await look(() => JSON.stringify(S.gels[0].lanes.map((l) => l.name))), before);
  // ladder sizes can be left out of the figure and stay on the gel
  const all = await look(() => S.gels[0].lanes[0].marks.length); await open('Laddermaten in het figuur'); await page.locator('#hideSizes input').nth(1).uncheck(); assert.equal(await look(() => S.gels[0].hide.length), 1); assert.equal(await look(() => S.gels[0].lanes[0].marks.length), all);
  await look(() => change(() => { gel().hide = gel().lanes[0].marks.map((m) => m.size); })); assert.ok(await page.locator('#bare').isVisible(), 'a warning without ladder sizes'); await page.click('#undo'); assert.ok(await page.locator('#bare').isHidden());
  // own style: keep, save, remove, open again
  await open('Eigen stijlen'); await page.fill('#styleName', 'Verslag'); await page.click('#styleSave'); await page.selectOption('#styleList', 'Verslag'); await save('styleFile', 'verslag.gelstyle'); await page.click('#styleForget'); assert.equal(await look(() => styles().length), 0);
  await page.selectOption('#preset', 'jcb'); await page.setInputFiles('#files', dir + 'verslag.gelstyle'); await page.waitForFunction(() => S.fig.width === 89 && S.fig.face === 'times'); assert.equal(await look(() => styles()[0].name), 'Verslag');
  await page.setInputFiles('#files', { name: 'fout.gelstyle', mimeType: 'application/json', buffer: Buffer.from('{"kind":"x"}') }); await page.waitForFunction(() => /geen stijl/.test($('status').textContent)); assert.equal(await look(() => styles().length), 1);
  // report in two languages
  await page.selectOption('#reportLang', 'both'); assert.match(await page.locator('#methods').inputValue(), /bewerkt met Geldoka[^]*processed with Gel Darkroom/); await shot('finish-report.png');
  // every kind of file
  assert.ok(await page.isDisabled('#savePdf'), 'first the checks'); await seen();
  await save('savePdf', 'finish.pdf'); await save('saveDocx', 'finish.docx'); await save('savePptx', 'finish.pptx');
  await page.check('#glass'); await save('savePng', 'finish-glass.png'); await save('savePptx', 'finish-dark.pptx'); await save('saveDocx', 'finish-dark.docx');
  assert.deepEqual(await look(async () => { const c = await drawn(); return [...c.getContext('2d').getImageData(1, 1, 1, 1).data]; }), [0, 0, 0, 0], 'no background'); assert.equal(await look(async () => { const c = await drawn(S.gels, false); return c.getContext('2d').getImageData(1, 1, 1, 1).data[3]; }), 255); await shot('finish-glass-page.png'); await page.uncheck('#glass');
  await save('saveAll', 'finish.zip');
  // strips
  await go('notes'); await pen(6); await page.fill('#noteText', '*lacZ*'); await pull([0.8, 0.33], [0.8, 0.52]); await page.fill('#noteText', 'β-actine'); await pull([0.8, 0.6], [0.8, 0.7]); await shot('finish-strips-notes.png');
  await go('figure'); assert.match(await page.locator('#caption').inputValue(), /stroken uit dezelfde gel/); assert.match(await page.locator('#report').inputValue(), /Alleen deze stroken/); assert.equal(await page.locator('#figure tspan[font-style=italic], #figure [font-style=italic]').count() > 0, true); await shot('finish-strips.png'); await seen(); await save('savePptx', 'finish-strips.pptx'); await save('savePng', 'finish-strips-figure.png');
  // the project keeps it all
  const kept = await look(() => JSON.stringify([S.fig, S.gels.map((g) => [g.side, g.hide, g.notes.map((n) => Object.entries(n).sort())])])), text = await look(() => projectText()); await page.setInputFiles('#files', { name: 'x.gelproject', mimeType: 'application/json', buffer: Buffer.from(text) }); await page.waitForTimeout(800); assert.equal(await look(() => JSON.stringify([S.fig, S.gels.map((g) => [g.side, g.hide, g.notes.map((n) => Object.entries(n).sort())])])), kept);
  await page.setViewportSize({ width: 390, height: 800 }); await go('figure'); await page.screenshot({ path: dir + 'finish-phone.png', fullPage: true }); assert.ok(await look(() => document.documentElement.scrollWidth <= innerWidth), 'fits on a phone');
  assert.deepEqual(problems, []); await browser.close(); console.log('Everything works');
})().catch((e) => { console.error(e); process.exit(1); });
