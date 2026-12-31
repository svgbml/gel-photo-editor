// node look-extras.js    (needs Playwright, which is not part of the tool)
// Rows and groups, expected sizes, measuring all bands, the calibration curve and the appendix sheet in a real browser. All pictures are invented.
const { chromium } = require('playwright');
const assert = require('node:assert');
const fs = require('node:fs');
const zlib = require('node:zlib');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js'), help = require('./look-help.js');
execFileSync(process.execPath, [`${__dirname}/build.js`]);
(async () => {
  const browser = await chromium.launch(), context = await browser.newContext({ locale: 'nl-NL', viewport: { width: 1360, height: 900 }, acceptDownloads: true }), problems = [], dir = `${__dirname}/shots/`;
  await context.route(/^https?:/, (r) => r.abort());
  const page = await context.newPage(); page.on('pageerror', (e) => problems.push(e.message));
  await page.goto(`file://${__dirname}/dist/${TOOL.file}`);
  const photo = Buffer.from((await page.evaluate(() => { const pic = Calc.picture(Example.agarose()), c = document.createElement('canvas'); toCanvas(c, Calc.paint(planesOf(pic), PLAIN), pic.w, pic.h); return c.toDataURL(); })).split(',')[1], 'base64');
  await page.setInputFiles('#files', { name: 'agarose.png', mimeType: 'image/png', buffer: photo }); await page.waitForSelector('#work:not([hidden])'); const go = help.go(page), seen = () => help.seen(page); await go('bands');
  const save = async (id) => { const [d] = await Promise.all([page.waitForEvent('download'), page.click(id)]), path = dir + 'x-' + d.suggestedFilename(); await d.saveAs(path); const b = fs.readFileSync(path); fs.unlinkSync(path); return [d.suggestedFilename(), b]; };
  // the curve: first without, then with the wells and the dye front
  await page.click('#curveBox summary'); assert.match(await page.innerText('#curve'), /R² = 0,9/); assert.match(await page.innerText('#curveNote'), /Rf/);
  const click = async (y) => { const b = await page.locator('#overlay').boundingBox(); await page.mouse.click(b.x + b.width * 0.45, b.y + b.height * y); };
  const lanes = await page.evaluate(() => gel().lanes.length);
  await page.click('#aimTop'); assert.equal(await page.getAttribute('#aimTop', 'aria-pressed'), 'true'); await click(0.08); await page.click('#aimFront'); await click(0.95);
  assert.equal(await page.evaluate(() => gel().lanes.length), lanes, 'pointing out the wells adds no lane'); const [top, front] = await page.evaluate(() => [gel().top, gel().front]); assert.ok(Math.abs(top - 0.08) < 0.01 && Math.abs(front - 0.95) < 0.01);
  assert.match(await page.innerText('#curve'), /Rf/); const all = await page.evaluate(() => curveOf(gel()).points.length);
  await page.selectOption('#fitFrom', '4000'); assert.ok(await page.evaluate(() => curveOf(gel()).points.filter((p) => p.used).length) < all); await page.locator('#curveBox').scrollIntoViewIfNeeded(); await page.screenshot({ path: dir + 'extras-curve.png' });
  const line = await page.evaluate(() => { const c = curveOf(gel()); return [c.line.slope, c.line.r2]; });
  await go('fill');
  // per lane: sizes and rows, with Tab and Enter, and a table from Excel
  await page.fill('#expect', '1480'); await page.press('#expect', 'Tab'); await page.waitForTimeout(50);
  const at = (c, r) => page.locator(`#perLane [data-at="${c},${r}"]`), focus = () => page.evaluate(() => document.activeElement.dataset?.at ?? document.activeElement.id);
  const name = (n) => page.locator(`#roles li:nth-child(${n}) input`);
  await name(2).fill('K1'); await name(2).press('Tab'); await page.waitForTimeout(50); assert.equal(await page.evaluate(() => document.activeElement === $('roles').children[2].querySelector('select')), true, 'Tab goes on after a change');
  await page.locator('summary', { hasText: 'Verwachte grootte en rijen' }).click(); await page.click('#addRow'); await page.keyboard.type('IPTG'); await page.keyboard.press('Tab'); await page.waitForTimeout(50); await page.click('#addRow'); await page.keyboard.type('Lactose'); await page.keyboard.press('Tab'); await page.waitForTimeout(50);
  await at(1, 1).click(); await page.keyboard.type('-'); await page.keyboard.press('Enter'); assert.equal(await focus(), '1,2'); await page.keyboard.type('+'); await page.keyboard.press('Tab'); await page.waitForTimeout(50); assert.equal(await focus(), '2,2');
  assert.deepEqual(await page.evaluate(() => gel().lanes.slice(1, 3).map((l) => l.vals)), [['−', ''], ['+', '']]);
  await at(0, 3).evaluate((e) => { const d = new DataTransfer(); d.setData('text', '620\t+\t+\r\n9000\t-\t+\r\n'); e.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); });
  assert.deepEqual(await page.evaluate(() => gel().lanes.slice(3, 5).map((l) => [l.expect, ...l.vals])), [['620', '+', '+'], ['9000', '−', '+']]);
  await page.locator('summary', { hasText: 'Groepsnamen' }).click(); await page.click('#addGroup'); assert.match(await page.innerText('#status'), /1 tot en met 6/);
  for (const [n, a, b] of [['Stam A', 1, 3], ['Stam B', 4, 6]]) { await page.fill('#groupName', n); await page.fill('#groupFrom', String(a)); await page.fill('#groupTo', String(b)); await page.click('#addGroup'); }
  assert.match(await page.innerText('#groupList'), /Stam A: laan 1 tot en met 3/); await page.screenshot({ path: dir + 'extras-lanes.png' });
  await page.locator('#roles li:nth-child(5) select').selectOption('sample'); await go('figure'); await seen();
  // verify: the figure, the table, measuring
  const figure = await page.locator('#figure').innerText(); for (const x of ['IPTG', 'Lactose', 'Stam A', 'Stam B', '−', '+']) assert.ok(figure.includes(x), x);
  const moved = await page.evaluate(() => { const c = curveOf(gel()); return [c.line.slope, c.line.r2]; }); line.forEach((v, i) => assert.ok(Math.abs(v - moved[i]) < 1e-6, 'cropping changes nothing about Rf'));
  await go('remarks'); await page.click('#resultBox summary'); console.log(await page.innerText('#results'));
  await page.click('#measureAll2'); const n = await page.evaluate(() => gel().lanes.map((l) => (l.ladder ? 0 : l.marks.length))); assert.ok(n.reduce((a, b) => a + b) >= 5, n.join()); assert.match(await page.innerText('#status'), /banden gemeten/);
  const sizes = await page.evaluate(() => gel().lanes[1].marks.map((m) => Calc.sizeIn(laddersOf(gel()), gel().lanes[1].x, m.y).size)); assert.ok(sizes.some((s) => Math.abs(s / 1480 - 1) < 0.05), sizes.join());
  assert.deepEqual(n, [0, 1, 1, 2, 0, 2, 1, 0], 'exactly the bands that were drawn');
  await page.click('#measureAll2'); assert.deepEqual(await page.evaluate(() => gel().lanes.map((l) => (l.ladder ? 0 : l.marks.length))), n, 'a second time adds nothing');
  await page.screenshot({ path: dir + 'extras-verify.png' }); const rows = await page.locator('#results tr').allInnerTexts(); assert.match(rows[1], /1\.480.*gevonden/s); assert.match(rows[4], /andere grootte|geen band/);
  await page.locator('#results .chip').first().click(); assert.equal(await page.evaluate(() => gel().lanes[1].marks.length), n[1] - 1); await page.click('#undo');
  assert.ok(await page.locator('#curve .sample').count() > 0, 'samples in the curve');
  await page.click('#curveBox summary').catch(() => {}); if (!await page.isVisible('#curvePng')) await page.click('#curveBox summary');
  for (const [id, like] of [['#saveResults', /uitslag\.csv/], ['#curveCsv', /ijklijn\.csv/], ['#curveSvg', /ijklijn\.svg/], ['#curvePng', /ijklijn\.png/]]) { const [file, bytes] = await save(id); assert.match(file, like); assert.ok(bytes.length > 100); if (id === '#curveCsv') console.log(bytes.toString().slice(0, 500)); }
  // the appendix: the photo in it is the photo in the file, pixel for pixel
  await go('figure'); await page.fill('#capture', 'Gel Doc, uv, 0,5 s'); await page.press('#capture', 'Tab'); await page.evaluate(() => change(() => { gel().lanes[2].show = false; }));
  const [file, pdf] = await save('#sheetPdf'); assert.equal(file, 'agarose bijlage.pdf'); fs.writeFileSync(dir + 'extras-appendix.pdf', pdf);
  const text = pdf.toString('latin1'), images = [...text.matchAll(/\/Width (\d+) \/Height (\d+) \/ColorSpace \/(\w+) .*?\/Length (\d+) >>\nstream\n/g)].map((m) => ({ w: +m[1], h: +m[2], ch: m[3] === 'DeviceRGB' ? 3 : 1, data: zlib.inflateSync(pdf.subarray(m.index + m[0].length, m.index + m[0].length + +m[4])) }));
  assert.equal(images.length, 2); const same = await page.evaluate(({ w, h, ch, b64 }) => { const p = photos.get(now).pic, d = atob(b64); if (p.w !== w || p.h !== h || p.ch !== ch) return 'size'; let far = 0; for (let i = 0; i < d.length; i++) far = Math.max(far, Math.abs(d.charCodeAt(i) - p.data[i] * 255)); return far; }, { ...images[1], b64: images[1].data.toString('base64'), data: undefined });
  assert.ok(same < 0.01, `pixels differ: ${same}`);
  // the project keeps everything
  const before = await page.evaluate(() => JSON.stringify([gel().rows, gel().top, gel().front, gel().fitFrom, gel().capture, gel().lanes.map((l) => [l.expect ?? '', l.group ?? '', l.vals ?? ['', '']])])), [, project] = (await go('paper'), await save('#saveProject'));
  await page.reload(); await page.setInputFiles('#files', { name: 'x.gelproject', mimeType: 'application/json', buffer: project }); await page.waitForSelector('#work:not([hidden])');
  assert.equal(await page.evaluate(() => JSON.stringify([gel().rows, gel().top, gel().front, gel().fitFrom, gel().capture, gel().lanes.map((l) => [l.expect ?? '', l.group ?? '', l.vals ?? ['', '']])])), before);
  // English on a phone: nothing sticks out
  const phone = await browser.newContext({ locale: 'en-GB', viewport: { width: 390, height: 844 } }), p = await phone.newPage(); p.on('pageerror', (e) => problems.push(e.message));
  await p.goto(`file://${__dirname}/dist/${TOOL.file}`); await p.setInputFiles('#files', { name: 'x.gelproject', mimeType: 'application/json', buffer: project }); await p.waitForSelector('#work:not([hidden])');
  for (const s of ['photo', 'gel', 'paper', 'bands', 'fill', 'remarks', 'figure']) { await p.evaluate((k) => { go(k); document.querySelectorAll('#panel details').forEach((d) => { d.open = true; }); }, s); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'too wide: ' + s); await p.screenshot({ path: `${dir}extras-phone-${s}.png`, fullPage: true }); }
  await browser.close(); assert.deepEqual(problems, []); console.log('Everything works. Now look at the pictures in shots/.');
})().catch((e) => { console.error(e); process.exit(1); });
