// node look-handy.js    (needs Playwright, which is not part of the tool)
// Choosing, moving and removing things on the gel, zooming, shortcuts and filling in many lanes, in a real browser. All pictures are invented.
const { chromium } = require('playwright');
const assert = require('node:assert');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js'), help = require('./look-help.js');
execFileSync(process.execPath, [`${__dirname}/build.js`]);
(async () => {
  const browser = await chromium.launch(), context = await browser.newContext({ locale: 'nl-NL', viewport: { width: 1360, height: 900 }, acceptDownloads: true }), problems = [], dir = `${__dirname}/shots/`;
  const page = await context.newPage(); page.on('pageerror', (e) => problems.push(e.message));
  await page.goto(`file://${__dirname}/dist/${TOOL.file}`); await page.click('#example'); await page.waitForSelector('#work:not([hidden])');
  const go = help.go(page), seen = () => help.seen(page), at = async (x, y) => { const b = await page.locator('#overlay').boundingBox(); return [b.x + x * b.width, b.y + y * b.height]; }, look = (f, a) => page.evaluate(f, a);
  const pull = async (from, to, shot) => { await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2); await page.mouse.move(...to); if (shot) await page.screenshot({ path: dir + shot }); await page.mouse.up(); }, near = (a, b, d = 0.01) => assert.ok(Math.abs(a - b) < d, `${a} is not ${b}`);
  const middle = async (h) => { const b = await page.locator(`[data-h="${h}"]`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  // bands: drag, arrow keys, Delete
  await go('bands'); const y = await look(() => gel().lanes[1].marks[0].y), b = await middle('b1,0');
  await pull(b, [b[0], b[1] + 60], 'handy-lens.png'); const y2 = await look(() => gel().lanes[1].marks[0].y); assert.ok(y2 > y + 0.03); assert.ok(await page.locator('#lens').isHidden());
  await page.keyboard.press('ArrowUp'); near(await look(() => gel().lanes[1].marks[0].y), y2 - 0.001, 1e-4); await page.keyboard.press('Shift+ArrowUp'); near(await look(() => gel().lanes[1].marks[0].y), y2 - 0.011, 1e-4);
  await page.keyboard.press('Delete'); assert.equal(await look(() => gel().lanes[1].marks.length), 0); await page.click('#undo'); assert.equal(await look(() => gel().lanes[1].marks.length), 1);
  // zoom with the wheel keeps the spot, and dragging an empty spot moves the view without measuring a band
  const spot = await at(0.3, 0.3); await page.mouse.move(...spot); await page.mouse.wheel(0, -200); await page.mouse.wheel(0, -200); await page.waitForFunction(() => zoom > 1.5); const now2 = await at(0.3, 0.3); near(now2[0], spot[0], 3); near(now2[1], spot[1], 3);
  const marks = await look(() => JSON.stringify(gel().lanes)), was = await at(0.3, 0.3); await pull(spot, [spot[0] + 50, spot[1] + 40]); const moved = await at(0.3, 0.3); near(moved[0] - was[0], 50, 3); near(moved[1] - was[1], 40, 3); assert.equal(await look(() => JSON.stringify(gel().lanes)), marks, 'moving the view changes nothing');
  await page.keyboard.press('0'); assert.equal(await look(() => zoom), 1);
  // lanes: several move together, spacing, Delete
  await go('lanes'); const xs = () => look(() => gel().lanes.map((l) => l.x)), x0 = await xs();
  await page.keyboard.down('Shift'); for (const i of [2, 3]) await page.mouse.click(...await middle('l' + i)); await page.keyboard.up('Shift'); assert.equal(await page.locator('.lane.picked').count(), 2); assert.deepEqual(await xs(), x0);
  const l2 = await middle('l2'); await pull(l2, [l2[0] + 15, l2[1]], 'handy-lanes.png'); const x1 = await xs(); near(x1[2] - x0[2], x1[3] - x0[3], 1e-6); assert.ok(x1[2] > x0[2] + 0.01); assert.equal(x1[4], x0[4]);
  await page.click('#evenLanes'); const x2 = await xs(); near(x2[3] - x2[2], x2[1] - x2[0], 1e-9); assert.equal(x2[7], x0[7]);
  await page.locator('[data-h=l4]').focus(); await page.mouse.click(...await middle('l4')); await page.keyboard.press('Delete'); assert.equal((await xs()).length, 5, 'the two that were chosen and the last one'); for (let i = 0; i < 3; i++) await page.click('#undo'); assert.deepEqual(await xs(), x0);
  // notes: move the whole and one end, change the text
  await go('notes'); await pull(await at(0.5, 0.8), await at(0.4, 0.6)); let n = await look(() => ({ ...gel().notes[0] })); near(n.x2, 0.4);
  await pull(await at(0.45, 0.7), await at(0.55, 0.75)); n = await look(() => ({ ...gel().notes[0] })); near(n.x, 0.6); near(n.y2, 0.65);
  await pull(await middle('n0b'), await at(0.3, 0.3)); n = await look(() => ({ ...gel().notes[0] })); near(n.x2, 0.3); near(n.x, 0.6); assert.equal(await look(() => gel().notes.length), 1);
  await page.click('#pens button:nth-child(2)'); await page.fill('#noteText', 'Doel'); await page.mouse.click(...await at(0.7, 0.3)); await page.fill('#noteList input', 'Eiwit'); await page.keyboard.press('Tab'); assert.equal(await look(() => gel().notes[1].text), 'Eiwit'); await page.screenshot({ path: dir + 'handy-notes.png' });
  await page.locator('[data-h=n1]').focus(); await page.mouse.click(...await middle('n1')); await page.keyboard.press('Delete'); assert.equal(await look(() => gel().notes.length), 1);
  // the line between without and with edits
  await go('light'); await page.click('#before'); await page.locator('#split').fill('40'); await page.screenshot({ path: dir + 'handy-split.png' }); await page.click('#before');
  // many lanes at once, and to the other gel
  await go('lanes'); await page.locator('summary', { hasText: 'Meer lanen tegelijk' }).click(); await page.fill('#bulkFrom', '2'); await page.fill('#bulkTo', '7'); await page.fill('#bulkName', 'P'); await page.check('#bulkCount'); await page.click('#bulkApply');
  assert.deepEqual(await look(() => gel().lanes.map((l) => l.name)), ['M', 'P 1', 'P 2', 'P 3', 'P 4', 'P 5', 'P 6', 'M']);
  await page.locator('#copyBox summary').click(); await page.click('#copyDo'); assert.deepEqual(await look(() => S.gels[1].lanes.map((l) => l.name).slice(0, 8)), ['M', 'P 1', 'P 2', 'P 3', 'P 4', 'P 5', 'P 6', 'Elutie 2']); assert.match(await page.innerText('#status'), /9 lanen en deze 8/);
  const height = await look(() => $('bar').offsetHeight); await look(() => say('ladderUnsure', { name: 'x'.repeat(60), others: 'y'.repeat(90) })); assert.equal(await look(() => $('bar').offsetHeight), height, 'the bar stays as high'); await page.screenshot({ path: dir + 'handy-bar.png' });
  // a ladder of the user with a name stays in the list
  await go('bands'); await page.selectOption('#ladder', 'custom'); await page.fill('#custom', '900 600 300'); await page.keyboard.press('Tab'); await page.fill('#customName', 'Labladder'); await page.keyboard.press('Tab'); assert.equal(await page.inputValue('#ladder'), 'own:Labladder');
  await page.selectOption('#ladder', 'gr1k'); await page.selectOption('#ladder', 'own:Labladder'); assert.deepEqual(await look(() => sizesOf(gel())), [900, 600, 300]); await page.screenshot({ path: dir + 'handy-own.png' });
  // order by dragging, each gel separately, Ctrl+S
  const ids = await look(() => S.gels.map((g) => g.id)); await go('gels'); await page.locator('.thumbRow').nth(1).dragTo(page.locator('.thumbRow').nth(0)); assert.deepEqual(await look(() => S.gels.map((g) => g.id)), ids.reverse());
  await go('figure'); await page.fill('#detail', '2% agarose'); await page.keyboard.press('Tab'); await page.fill('#detail', ''); await page.keyboard.press('Tab'); await page.click('#last_detail'); assert.equal(await page.inputValue('#detail'), '2% agarose');
  let [d] = await Promise.all([page.waitForEvent('download'), seen().then(() => page.click('#saveEach'))]); await d.saveAs(dir + 'each.zip'); console.log(execFileSync('python3', ['-I', '-m', 'zipfile', '-l', dir + 'each.zip'], { encoding: 'utf8' })); assert.ok(fs.statSync(dir + 'each.zip').size > 50000);
  [d] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Control+s')]); assert.match(d.suggestedFilename(), /gelproject$/);
  await help.tool(page)('tool_help'); await page.screenshot({ path: dir + 'handy-help.png' }); await page.keyboard.press('Escape');
  // two fingers on a phone
  const phone = await browser.newContext({ locale: 'nl-NL', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), p = await phone.newPage(); p.on('pageerror', (e) => problems.push(e.message));
  await p.goto(`file://${__dirname}/dist/${TOOL.file}`); await p.tap('#example'); await p.waitForSelector('#work:not([hidden])'); await p.evaluate(() => go('bands')); await p.locator('#stage').scrollIntoViewIfNeeded();
  const s = await p.locator('#stage').boundingBox(), cdp = await phone.newCDPSession(p), [cx, cy] = [s.x + s.width / 2, s.y + s.height / 2], touch = (type, d2) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: d2 ? [{ x: cx - d2, y: cy, id: 0 }, { x: cx + d2, y: cy, id: 1 }] : [] });
  const count = await p.evaluate(() => JSON.stringify(S)); await touch('touchStart', 40); for (const k of [50, 65, 80, 100]) await touch('touchMove', k); await touch('touchEnd'); assert.ok(await p.evaluate(() => zoom) > 2, String(await p.evaluate(() => zoom))); assert.equal(await p.evaluate(() => JSON.stringify(S)), count, 'zooming measures nothing');
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await p.screenshot({ path: dir + 'handy-phone.png' });
  await browser.close(); assert.deepEqual(problems, []); console.log('Everything works. Now look at the pictures in shots/.');
})().catch((e) => { console.error(e); process.exit(1); });
