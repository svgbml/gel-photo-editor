// node look-guide.js    (needs Playwright, which is not part of the tool)
// The guided route in a real browser: open a photo, check the lanes, say what is in each lane, verify, save. All pictures are invented.
const { chromium } = require('playwright');
const assert = require('node:assert');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js');
for (const f of ['tiff', 'ladders', 'calc', 'example']) require(`./${f}.js`);
execFileSync(process.execPath, [`${__dirname}/build.js`]);
(async () => {
  const browser = await chromium.launch(), context = await browser.newContext({ locale: 'nl-NL', viewport: { width: 1360, height: 860 }, acceptDownloads: true }), problems = [];
  await context.route(/^https?:/, (r) => r.abort());
  const page = await context.newPage(), dir = `${__dirname}/shots/`;
  page.on('pageerror', (e) => problems.push(e.message));
  await page.goto(`file://${__dirname}/dist/${TOOL.file}`);
  // Two photos at once, made from the examples
  const png = async (make) => ({ name: make + '.png', mimeType: 'image/png', buffer: Buffer.from((await page.evaluate((m) => { const e = Example[m](), pic = Calc.picture(e), c = document.createElement('canvas'); toCanvas(c, Calc.paint(planesOf(pic), PLAIN), pic.w, pic.h); return c.toDataURL(); }, make)).split(',')[1], 'base64') });
  const dna = await png('agarose'), protein = await png('protein'), role = (n) => page.locator(`#roles li:nth-child(${n}) select`), name = (n) => page.locator(`#roles li:nth-child(${n}) input`);
  await page.setInputFiles('#files', [dna, protein]);
  await page.waitForSelector('#ladderLanes button');
  // 1. lanes and ladder
  assert.equal(await page.locator('#steps button').count(), 3);
  assert.equal(await page.inputValue('#laneCount'), '8');
  const pressed = () => page.locator('#ladderLanes button[aria-pressed=true]').allInnerTexts();
  assert.deepEqual(await pressed(), ['1', '8'], 'both ladder lanes');
  await page.click('#ladderLanes button:nth-child(3)'); assert.deepEqual(await pressed(), ['1', '3', '8']); await page.click('#ladderLanes button:nth-child(3)');
  await page.screenshot({ path: dir + 'guide-1.png' });
  const loose = await page.evaluate(() => Calc.frameSize(gel().quad));
  await page.click('#next');
  // 2. what is where
  assert.deepEqual(await Promise.all([1, 2, 8].map((n) => role(n).inputValue())), ['ladder', 'sample', 'ladder']);
  await role(5).selectOption('neg'); await role(2).selectOption('pos'); await name(3).fill('K7'); await name(3).press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.closest('li') === $('roles').children[3]), true, 'Enter goes to the next lane');
  await role(4).selectOption('own'); await page.click('#next');
  assert.match(await page.innerText('#status'), /laan 4/, 'a custom lane needs a text'); await name(4).fill('Wild type'); await name(4).press('Tab');
  await page.fill('#expect', '1480'); await page.press('#expect', 'Tab');
  await page.screenshot({ path: dir + 'guide-2.png' });
  await page.click('#next');
  // the second gel comes first, then the figure of both
  assert.equal(await page.evaluate(() => [step, now === S.gels[1].id].join()), 'check,true');
  assert.equal(await page.inputValue('#laneCount'), '9'); await page.click('#next'); await page.click('#next');
  // 3. verify
  const size = await page.evaluate(() => Calc.frameSize(S.gels[0].quad)); assert.ok(size[1] <= loose[1] && size[0] <= loose[0], 'cropped');
  const figure = await page.locator('#figure').innerText(); for (const x of ['PC', 'K7', 'Wild type', 'NC']) assert.ok(figure.includes(x), x);
  assert.match(await page.inputValue('#caption'), /NC: negatieve controle; PC: positieve controle/);
  assert.match(await page.inputValue('#report'), /5 \(negatieve controle\)/);
  console.log(await page.locator('#remarks').innerText());
  assert.ok(await page.isDisabled('#savePng')); await page.screenshot({ path: dir + 'guide-3.png' });
  await page.check('#verified'); assert.ok(await page.isEnabled('#savePng'));
  const files = []; page.on('download', (d) => files.push(d.suggestedFilename())); await page.click('#savePng'); await page.waitForTimeout(3000);
  assert.deepEqual(files.sort(), ['agarose +1 bewerkingen.txt', 'agarose +1 gelfiguur.png'], 'the figure and the list');
  assert.equal(await page.evaluate(() => unsaved()), false, 'saved is safe');
  // Anything that changes asks for a new look; going back gives the whole gel back, and names stay
  await page.click('#step-fill'); await page.locator('.thumb').first().click(); await name(3).fill('K8'); await name(3).press('Tab'); await page.click('#next');
  assert.ok(await page.isDisabled('#savePng')); assert.ok((await page.locator('#figure').innerText()).includes('K8'));
  await page.click('#step-check'); const back = await page.evaluate(() => Calc.frameSize(gel().quad)); assert.ok(Math.abs(back[1] - loose[1]) < 1 && Math.abs(back[0] - loose[0]) < 1);
  assert.equal(await page.evaluate(() => gel().lanes[2].name), 'K8'); await page.click('#next'); await page.click('#next');
  { // the browser warns before unsaved work is lost; saying no keeps it
    assert.equal(await page.evaluate(() => unsaved()), true); let asked = ''; page.once('dialog', async (d) => { asked = d.type(); await d.dismiss(); }); await page.click('#clear'); await page.waitForTimeout(500);
    assert.equal(asked, 'beforeunload'); assert.equal(await page.evaluate(() => S.gels.length), 2);
  }
  { // names in step 2: on one line, over two lines, or all upright; never through each other
    await page.click('#step-fill'); await page.locator('.thumb').first().click(); await page.click('#step-fill'); const put = (list) => page.evaluate((n) => { gel().lanes.forEach((l, i) => { l.name = n[i] ?? ''; }); render(); }, list);
    const crossing = () => page.evaluate(() => { const b = [...document.querySelectorAll('#overlay .size')].map((e) => e.getBoundingClientRect()); return b.some((p, i) => b.some((q, k) => k > i && p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 4 && q.top < p.bottom - 4)); }), turned = () => page.locator('#overlay .size[transform]').count(), was = await page.evaluate(() => gel().lanes.map((l) => l.name));
    await put(was.map((_, i) => `Monster met nummer ${i}`)); assert.equal(await crossing(), false); assert.equal(await turned(), 0); await page.screenshot({ path: dir + 'guide-names-two.png' });
    await put(was.map((_, i) => `Overexpressieconstruct-${i}`)); assert.equal(await crossing(), false); assert.equal(await turned(), was.length); await page.screenshot({ path: dir + 'guide-names-upright.png' });
    await put(was); await page.click('#next');
    if (await page.evaluate(() => step) !== 'verify') { await page.click('#next'); await page.click('#next'); }
  }
  // A band in the negative control and an empty positive control are reported
  const see = await page.evaluate(() => { const g = S.gels[0], [, a, b, c, n] = g.lanes, keep = [a.role, n.role]; const out = [remarks(g).map((r) => r.key)]; a.role = 'neg'; n.role = 'pos'; out.push(remarks(g).map((r) => r.key)); [a.role, n.role] = keep; return out; });
  assert.deepEqual(see, [[], ['negSame', 'posNone']]);
  // Two and three kinds of ladder in one gel: each gets its own column with its name, M1 and M2 above the lanes
  await page.evaluate(() => { S.gels = [S.gels[0]]; now = S.gels[0].id; go('check'); }); await page.locator('#laneLadders select').nth(1).selectOption('gr1kp'); await page.evaluate(() => go('verify'));
  const two = await page.locator('#figure').innerText(); for (const x of ['M1', 'M2', 'GeneRuler', 'Plus']) assert.ok(two.includes(x), x); assert.match(await page.inputValue('#caption'), /M1: GeneRuler 1 kb \(bp\); M2: GeneRuler 1 kb Plus \(bp\)/); await page.screenshot({ path: dir + 'guide-ladders.png' });
  await page.evaluate(() => { const g = gel(), l = g.lanes[5]; setRole(g, l, 'ladder'); l.key = 'neb1k'; l.marks = [{ y: 0.3, size: 3000 }, { y: 0.5, size: 1000 }]; render(); }); assert.ok((await page.locator('#figure').innerText()).includes('M3')); await page.screenshot({ path: dir + 'guide-ladders3.png' });
  // Keeps the choice between route and tabs, and the project file keeps what is in the lanes
  await page.click('#mode'); assert.equal(await page.locator('#steps button').count(), 6); await page.click('#mode'); assert.equal(await page.evaluate(() => step), 'verify');
  const [d] = await Promise.all([page.waitForEvent('download'), page.click('#saveProject')]); await d.saveAs(dir + 'guide.gelproject');
  const report = await page.inputValue('#report'); await page.reload(); await page.setInputFiles('#files', dir + 'guide.gelproject'); await page.waitForSelector('#work:not([hidden])');
  assert.equal(await page.inputValue('#report'), report); fs.unlinkSync(dir + 'guide.gelproject');
  { // a gel on which things went wrong: each lane gets its cause, with an explanation, a remedy and a source
    const { base: { w, h, grey } } = require('./wrong-gel.js')(false), b64 = Buffer.from(Uint8Array.from(grey, (v) => v * 255)).toString('base64');
    await page.evaluate(async ([W, H, s]) => { const d = atob(s), g = await addPhoto('wrong', { w: W, h: H, channels: 1, data: Uint8Array.from(d, (c) => c.charCodeAt(0)), bits: 8, float: false }, null); S.gels = [g]; now = g.id; past = []; go('check'); }, [w, h, b64]);
    assert.equal(await page.inputValue('#laneCount'), '8'); const seen = await page.locator('#troubles').innerText(); for (const [n, x] of [[3, 'te veel geladen'], [4, 'smeer']]) assert.match(seen, new RegExp(`Laan ${n}: .*${x}`)); assert.doesNotMatch(seen, /slotje/); // lane 5 has some, but on real gels that remark was never right
    await page.locator('#troubles summary').filter({ hasText: 'smeer' }).click(); assert.match(await page.locator('#troubles details[open]').innerText(), /Voorkomen: .*Bron: Thermo Fisher/s); await page.locator('#troubles').scrollIntoViewIfNeeded(); await page.screenshot({ path: dir + 'guide-wrong.png' });
    await page.click('#next'); await role(6).selectOption('pos'); await role(8).selectOption('neg'); await page.click('#next'); const end = await page.locator('#remarks').innerText(); assert.match(end, /Laan 6, positieve controle: geen/); assert.match(end, /Laan 8, negatieve controle: .*besmetting/); await page.screenshot({ path: dir + 'guide-wrong-end.png' });
  }
  { // a photo from the clipboard opens like a file; text in a name field stays text
    const n = await page.evaluate(() => S.gels.length); await page.evaluate((b64) => { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], 'image.png', { type: 'image/png' })); dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }, dna.buffer.toString('base64'));
    await page.waitForFunction((k) => S.gels.length === k, n + 1, { timeout: 20000 });
  }
  // English on a phone
  const phone = await browser.newContext({ locale: 'en-GB', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }), p = await phone.newPage(); p.on('pageerror', (e) => problems.push(e.message));
  await p.goto(`file://${__dirname}/dist/${TOOL.file}`); await p.setInputFiles('#files', dna); await p.waitForSelector('#ladderLanes button');
  for (const s of ['1', '2', '3']) { assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'too wide'); await p.screenshot({ path: `${dir}guide-phone-${s}.png`, fullPage: true }); if (s !== '3') await p.click('#next'); }
  await browser.close();
  assert.deepEqual(problems, []);
  console.log('Everything works. Now look at the pictures in shots/.');
})().catch((e) => { console.error(e); process.exit(1); });
