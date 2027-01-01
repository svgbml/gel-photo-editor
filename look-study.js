// node look-study.js    (needs Playwright, which is not part of the tool)
// Reading a gel: kinds of gel, how sizes are calculated, expected sizes from a sequence and comparing lanes, in a real browser. All pictures and sequences are invented.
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
  const go = help.go(page), seen = () => help.seen(page), look = (f, a) => page.evaluate(f, a), at = async (x, y) => { const b = await page.locator('#overlay').boundingBox(); return [b.x + x * b.width, b.y + y * b.height]; }, open = (key) => page.locator(`summary[data-t=${key}]`).click(), shot = (name) => page.screenshot({ path: dir + name });
  const save = async (id, name) => { const [d] = await Promise.all([page.waitForEvent('download'), page.click('#' + id)]); await d.saveAs(dir + name); return fs.readFileSync(dir + name); }, text = (id) => page.innerText('#' + id);
  // the way a size is calculated, and points along a curved band
  await go('bands'); await open('curveTitle'); assert.match(await text('marginNote'), /ongeveer \d+%/);
  const size = () => look(() => sizeAtOf(gel(), gel().lanes[1].x, gel().lanes[1].marks[0].y).size), near = await size(); await page.selectOption('#method', 'line'); assert.notEqual(await size(), near); await page.selectOption('#method', 'near'); assert.equal(await size(), near);
  const [dna, kda, back, native] = await look(() => { const g = gel(), y = g.lanes[1].marks[0].y, s = () => sizeAtOf(g, g.lanes[1].x, y).size, kind = g.kind, a = s(); g.kind = 'protein'; const b = s(), type = g.type; g.type = 'native'; const c = s(); g.type = type; g.kind = kind; return [a, b, s(), c]; }); assert.notEqual(kda, dna); assert.equal(back, dna); assert.equal(native, dna, 'in a native gel the curve of SDS-PAGE does not hold'); // the kind of gel reaches the calculation
  await page.locator('#aimBend').click(); for (const [x, y] of [[0.05, 0.7], [0.3, 0.72], [0.55, 0.73], [0.95, 0.7]]) await page.mouse.click(...await at(x, y)); await page.keyboard.press('Escape'); assert.equal(await look(() => gel().bend.length), 4); assert.equal(await look(() => gel().lanes[1].marks.length), 1, 'the clicks measured nothing'); assert.match(await text('bendNote'), /4 punten/); assert.notEqual(await size(), near); await shot('study-bend.png');
  await page.click('#bendClear'); assert.equal(await size(), near);
  // uncut plasmid
  await go('bands'); await look(() => change(() => { gel().lanes[2].role = 'uncut'; gel().lanes[2].marks = []; })); await page.click('#forms'); assert.ok(await look(() => gel().lanes[2].marks.some((m) => m.form === 'sc'))); assert.equal(await look(() => sizeText(gel(), gel().lanes[2], { y: 0.5 })), '');
  await go('figure'); assert.match(await page.inputValue('#caption'), /SC: supercoiled plasmide/); assert.match(await page.locator('#figure').textContent(), /SC/); await go('bands'); await page.click('#undo'); await page.click('#undo');
  // RNA
  await page.selectOption('#type', 'rna'); assert.deepEqual(await look(() => [gel().kind, gel().unit, gel().ladder]), ['dna', 'nt', 'ribohigh']); assert.match(await text('ladder'), /RiboRuler/); await page.click('#forms'); assert.ok(await look(() => gel().lanes.some((l) => l.marks.some((m) => m.form === '28S')))); await shot('study-rna.png');
  const saved = await look(() => projectText()); while (await look(() => gel().type)) await page.click('#undo'); assert.equal(await look(() => gel().ladder), 'gr1k'); assert.equal(await look(() => sizeText(gel(), gel().lanes[1], gel().lanes[1].marks[0], true)), '1.500 bp');
  // expected sizes from a sequence
  await go('lanes'); await open('calcTitle'); const fill = 'ACCTG'; await page.fill('#sequence', `>plasmide\n${fill.repeat(60)}GAATTC${fill.repeat(200)}GAATTC${fill.repeat(100)}`); await page.check('#circular'); await page.fill('#enzymes', 'EcoRI-HF'); await page.click('#digest'); assert.match(await text('calcOut'), /1\.006, 806 bp/);
  await page.selectOption('#calcLane', '3'); await page.click('#calcUse'); assert.equal(await look(() => gel().lanes[3].expect), '1006 / 806'); assert.match(await text('percentOut'), /1% \(500–10\.000 bp\)/); await shot('study-digest.png');
  await page.fill('#enzymes', 'Eco99'); await page.click('#digest'); assert.match(await text('calcOut'), /Onbekend enzym: Eco99/); assert.ok(await page.locator('#calcUse').isDisabled());
  // comparing
  await look(() => { change(() => { measureAll(S.gels[0]); measureAll(S.gels[1]); S.gels[0].lanes[1].name = 'WT'; S.gels[0].lanes[5].name = 'WT'; }); }); await go('compare');
  for (const k of ['profileTitle', 'virtualTitle', 'plasmidTitle', 'classTitle', 'treeTitle', 'besideTitle', 'meanTitle']) await open(k);
  await page.click('#profileLanes button:nth-child(4)'); await page.click('#virtual', { trial: true }).catch(() => {}); await page.fill('#virtualText', 'EcoRI: 1500 620\nPCR: 480\nte groot: 50000'); await page.keyboard.press('Tab'); assert.match(await text('virtualOut'), /50\.000/); assert.equal(await page.locator('#virtual svg rect[rx]').count(), 3);
  await page.fill('#plasmid', '2100'); await page.keyboard.press('Tab'); assert.match(await text('sums'), /klopt/); assert.ok(await page.locator('#classes tr').count() > 2); assert.match(await text('alike'), /100/);
  for (const i of [1, 3, 5, 7]) await page.click(`#besideLanes button:nth-child(${i})`); assert.equal(await page.locator('#beside canvas').count(), 1); assert.match(await text('averages'), /WT/);
  await page.locator('#profile').scrollIntoViewIfNeeded(); await shot('study-compare.png'); await page.locator('#panel').evaluate((e) => { e.style.height = 'auto'; e.style.overflow = 'visible'; }); await page.locator('#panel').screenshot({ path: dir + 'study-panel.png' });
  await save('profilePng', 'study-profile.png'); assert.match((await save('profileCsv', 'study-profile.csv')).toString(), /Hoogte|%/); await save('virtualPng', 'study-virtual.png'); await save('treePng', 'study-tree.png'); await save('treeCsv', 'study-tree.csv'); await save('classesCsv', 'study-classes.csv'); await save('averageCsv', 'study-mean.csv'); await save('besidePng', 'study-beside.png');
  // a protein gel: mass from a sequence
  await page.locator('#gelTabs button').nth(1).click(); await go('fill'); await page.fill('#protein', 'MQIFVKTLTGKTITLEVEPSDTIENVKAKIQDKEGIPPDQQRLIFAGKQLEDGRTLSDYNIQKESTLHLVLRLRGG'); await page.click('#mass'); assert.match(await text('calcOut'), /76 aminozuren, 8,6 kDa/);
  // the project keeps the type and the names of the bands; nonsense in it does no harm
  await page.setInputFiles('#files', { name: 'x.gelproject', mimeType: 'application/json', buffer: Buffer.from(saved) }); await page.waitForFunction(() => S.gels[0].type === 'rna'); assert.ok(await look(() => S.gels[0].lanes.some((l) => l.marks.some((m) => m.form === '18S'))));
  const odd = JSON.parse(saved); Object.assign(odd.state.gels[0], { type: 'sds', bend: [1, { x: 'a' }, { x: 0.2, y: 0.3 }], method: 'x', plasmid: -5 }); await page.setInputFiles('#files', { name: 'y.gelproject', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(odd)) }); await page.waitForFunction(() => S.gels[0].type === ''); assert.deepEqual(await look(() => [S.gels[0].bend, S.gels[0].method, S.gels[0].plasmid]), [[{ x: 0.2, y: 0.3 }], 'near', 0]);
  await page.setViewportSize({ width: 390, height: 800 }); await go('compare'); assert.ok(await look(() => document.documentElement.scrollWidth <= innerWidth), 'fits on a phone'); await page.screenshot({ path: dir + 'study-phone.png' });
  assert.deepEqual(problems, []); await browser.close(); console.log('Everything works');
})().catch((e) => { console.error(e); process.exit(1); });
