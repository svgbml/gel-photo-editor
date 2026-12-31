// node look-photos.js    (needs Playwright, which is not part of the tool)
// Opening photos in a real browser: photos in documents, pictures in one TIFF, exposures, the camera, a folder and lane layouts. All pictures are invented.
const { chromium } = require('playwright');
const help = require('./look-help.js');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
for (const f of ['tool', 'kit', 'tiff', 'calc', 'extras']) require(`./${f}.js`);
execFileSync(process.execPath, [`${__dirname}/build.js`]);
(async () => {
  const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }), context = await browser.newContext({ locale: 'nl-NL', viewport: { width: 1360, height: 900 }, acceptDownloads: true }), problems = [], dir = `${__dirname}/shots/`, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gels-')); fs.mkdirSync(dir, { recursive: true });
  const page = await context.newPage(); page.setDefaultTimeout(20000); page.on('pageerror', (e) => problems.push(e.message)); page.on('dialog', (d) => d.accept());
  const address = `file://${__dirname}/dist/${require('./tool.js').file}`, look = (f, a) => page.evaluate(f, a), text = (id) => page.innerText('#' + id), shot = (name) => page.screenshot({ path: dir + name }), status = (re) => page.waitForFunction((s) => new RegExp(s).test($('status').textContent), re.source);
  await page.goto(address);
  // the drawn gels as files: PNG, JPEG, and 16-bit TIFF with a weaker and a stronger light
  const made = await look(async () => {
    const out = {}, b64 = (u) => { let s = ''; const b = new Uint8Array(u); for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
    for (const k of ['agarose', 'protein']) { const r = Example[k](), c = Object.assign(document.createElement('canvas'), { width: r.w, height: r.h }), rgba = new Uint8ClampedArray(r.w * r.h * 4).fill(255), top = r.bits > 8 ? 2 ** r.bits - 1 : 255; for (let i = 0; i < r.w * r.h; i++) for (let j = 0; j < 3; j++) rgba[i * 4 + j] = r.data[r.channels === 3 ? i * 3 + j : i] / top * 255; c.getContext('2d').putImageData(new ImageData(rgba, r.w, r.h), 0, 0); for (const [type, q] of [['png'], ['jpeg', 0.4]]) out[`${k}.${type}`] = c.toDataURL('image/' + type, q).split(',')[1]; if (k === 'agarose') { const grey = new Uint8Array(r.w * r.h); for (let i = 0; i < grey.length; i++) grey[i] = rgba[i * 4]; out.grey = b64(grey); out.size = [r.w, r.h]; } }
    return out;
  });
  const file = (name, k) => ({ name, mimeType: 'application/octet-stream', buffer: typeof k === 'string' ? Buffer.from(made[k], 'base64') : k }), [w, h] = made.size, grey = Buffer.from(made.grey, 'base64');
  const tiff = (...gains) => { // one 16-bit page per gain, little endian
    const one = w * h * 2, tags = 9, block = 2 + tags * 12 + 4, b = Buffer.alloc(8 + gains.length * (block + one)); b.write('II'); b.writeUInt16LE(42, 2); b.writeUInt32LE(8, 4);
    gains.forEach((gain, p) => { const at = 8 + p * (block + one), data = at + block; b.writeUInt16LE(tags, at); [[256, w], [257, h], [258, 16], [259, 1], [262, 1], [273, data], [277, 1], [278, h], [279, one]].forEach(([id, v], i) => { const q = at + 2 + i * 12; b.writeUInt16LE(id, q); b.writeUInt16LE(4, q + 2); b.writeUInt32LE(1, q + 4); b.writeUInt32LE(v, q + 8); }); b.writeUInt32LE(p + 1 < gains.length ? data + one : 0, at + block - 4); for (let i = 0; i < w * h; i++) b.writeUInt16LE(Math.min(65535, Math.round(grey[i] * 257 * gain)), data + i * 2); });
    return b;
  };
  await shot('photos-start.png');
  // a lane layout before there is a photo
  await page.click('#layoutBox summary'); await page.fill('#layoutName', 'Kolonies'); await page.fill('#layoutText', 'M\nWT; 1500\nK1; 1500\nK2; 620\nNTC\nK3\nK4\nM'); assert.match(await text('layoutSay'), /8 lanen, waarvan 2/); await shot('photos-layout.png'); await page.click('#layoutKeep'); await status(/Kolonies is bewaard/);
  // a Word file with two photos: choose one, and the warning
  const zip = Extras.zip([['word/media/image1.png', Buffer.from(made['agarose.png'], 'base64')], ['word/media/image2.jpeg', Buffer.from(made['protein.jpeg'], 'base64')]].map(([name, data]) => ({ name, data })));
  await page.setInputFiles('#files', file('verslag.docx', Buffer.from(zip))); await page.waitForSelector('#pick[open]'); assert.equal(await page.locator('#pickList canvas').count(), 2); await shot('photos-pick.png'); await page.locator('#pickList input').first().check(); await page.click('#pick .act');
  await page.waitForFunction(() => S.gels.length === 1); assert.equal(await look(() => step), 'photo'); await look(() => go('remarks')); assert.match(await text('remarks'), /uit een document/); assert.equal(await look(() => gel().name), 'verslag.docx · image1.png');
  await look(() => go('fill')); await page.click('#layoutUse'); await status(/schema met 8 lanen is ingevuld/); assert.deepEqual(await look(() => natural(gel()).map((l) => [l.name, l.expect, roleOf(l)])), [['M', '', 'ladder'], ['WT', '1500', 'sample'], ['K1', '1500', 'sample'], ['K2', '620', 'sample'], ['NTC', '', 'neg'], ['K3', '', 'sample'], ['K4', '', 'sample'], ['M', '', 'ladder']]); assert.ok(await look(() => laddersOf(gel()).length) > 0);
  await page.setInputFiles('#files', file('leeg.docx', Buffer.from(Extras.zip([{ name: 'word/document.xml', data: Buffer.from('x') }])))); await status(/geen foto/);
  await page.setInputFiles('#files', [file('a.docx', Buffer.from(zip))]); await page.waitForSelector('#pick[open]'); await page.click('#pick button[value=""]'); await page.waitForTimeout(100); assert.equal(await look(() => S.gels.length), 1, 'nothing chosen, nothing opened');
  // a TIFF with three pictures
  await page.setInputFiles('#files', file('reeks.tif', tiff(0.25, 1, 3))); await page.waitForFunction(() => S.gels.length === 2); await look(() => { go('crop'); });
  assert.equal(await page.locator('#page option').count(), 3); const quad = await look(() => JSON.stringify(gel().quad)); await page.selectOption('#page', '1'); await status(/Beeld 2/); assert.equal(await look(() => JSON.stringify(gel().quad)), quad); assert.ok(await look((v) => Math.abs(picOf(gel()).hi - v) < 2, 257 * grey.reduce((a, b) => Math.max(a, b), 0))); await page.selectOption('#page', '2'); await status(/Beeld 3/);
  await page.click('#shotsBox summary'); assert.equal(await page.locator('#exposures tr').count(), 4); assert.match(await page.locator('#exposures .best').innerText(), /reeks\.tif \(2\)|reeks\.tif \(voorstel\)/); assert.match(await page.locator('#exposures tr').last().innerText(), /[1-9]/); await shot('photos-exposures.png');
  await page.locator('#exposures .best button').click(); assert.equal(await look(() => gel().shot), await look(() => exposuresOf(gel()).at(Sources.bestExposure(exposuresOf(gel()), 0.0005)).i));
  // a colour photo below the signal
  await page.setInputFiles('#addShots', file('ladder.png', 'protein.png')); await page.waitForFunction(() => /oegevoegd|past niet/.test($('status').textContent)); if (/past niet/.test(await text('status'))) { await page.setInputFiles('#addShots', file('ladder.png', 'agarose.png')); await status(/oegevoegd/); }
  await page.selectOption('#under', { label: 'ladder.png' }); assert.ok(await look(() => !!underOf(gel()))); assert.match(await look(() => reportText()), /andere foto van dezelfde gel gelegd: ladder\.png/); assert.match(await look(() => captionText()), /over elkaar gelegd/); await shot('photos-under.png');
  const saved = await look(() => projectText()), state = await look(() => JSON.stringify([gel().shot, gel().under, [...picOf(gel()).data.slice(5000, 5050)]]));
  await page.click('#undo'); assert.equal(await look(() => gel().under), -1);
  await page.setInputFiles('#files', { name: 'x.gelproject', mimeType: 'application/json', buffer: Buffer.from(saved) }); await page.waitForFunction(() => S.gels.at(-1)?.under >= 0); assert.equal(await look(() => { now = S.gels.at(-1).id; return JSON.stringify([gel().shot, gel().under, [...picOf(gel()).data.slice(5000, 5050)]]); }), state, 'the project brings every photo back');
  const odd = JSON.parse(saved); odd.state.gels[1].shot = 99; odd.state.gels[1].under = -7; odd.photos[1].more[0].page = 'x'; delete odd.photos[1].more; await page.setInputFiles('#files', { name: 'y.gelproject', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(odd)) }); await page.waitForFunction(() => S.gels.at(-1)?.under === -1 && S.gels.at(-1).shot === 0);
  // a folder: one that is fine, one that is strongly compressed, one that is no picture
  const there = path.join(tmp, 'map'); fs.mkdirSync(there); fs.writeFileSync(path.join(there, 'gel 1.png'), Buffer.from(made['agarose.png'], 'base64')); fs.writeFileSync(path.join(there, 'gel 2.jpg'), Buffer.from(made['agarose.jpeg'], 'base64')); fs.writeFileSync(path.join(there, 'gel 10.tif'), 'no picture'); fs.writeFileSync(path.join(there, 'notes.txt'), 'x');
  await page.evaluate(() => { S = { gels: [], fig: S.fig }; past = []; now = null; safe = snapshot(); render(); }); const kept = await look(() => photos.size);
  await page.setInputFiles('#folderFiles', there); await page.waitForFunction(() => /van de 3/.test($('folderSay').textContent)); assert.deepEqual(await page.locator('#folderList tr td:nth-child(2)').allInnerTexts(), ['gel 1.png', 'gel 2.jpg', 'gel 10.tif']); assert.match(await page.locator('#folderList tr').nth(2).innerText(), /samengeperst/); assert.match(await page.locator('#folderList tr').nth(3).innerText(), /gaat niet open/); assert.equal(await look(() => photos.size), kept, 'nothing stays in memory'); await shot('photos-folder.png');
  const [csv] = await Promise.all([page.waitForEvent('download'), page.click('#folderCsv')]); await csv.saveAs(dir + 'photos-folder.csv'); assert.equal(fs.readFileSync(dir + 'photos-folder.csv', 'utf8').trim().split('\n').length, 4);
  await page.locator('#folderList button').first().click(); await page.waitForFunction(() => S.gels.length === 1); assert.equal(await page.locator('#folder[open]').count(), 0);
  // the camera (Chromium's own test picture)
  await page.evaluate(() => { S = { gels: [], fig: S.fig }; past = []; now = null; safe = snapshot(); render(); }); await page.click('#camera'); await page.waitForFunction(() => $('video').videoWidth > 0); await page.waitForTimeout(600); await shot('photos-camera.png'); await page.click('#snap'); await page.waitForFunction(() => S.gels.length === 1); assert.match(await look(() => gel().name), /^foto 20\d\d-\d\d-\d\d \d{6}\.(png|jpg)$/); assert.equal(await look(() => stream), null, 'the camera is off');
  await page.setViewportSize({ width: 390, height: 800 }); await page.evaluate(() => { S = { gels: [], fig: S.fig }; past = []; now = null; safe = snapshot(); render(); }); await shot('photos-phone.png'); assert.ok(await look(() => document.documentElement.scrollWidth <= innerWidth));
  fs.rmSync(tmp, { recursive: true }); assert.deepEqual(problems, []); await browser.close(); console.log('Everything works');
})().catch((e) => { console.error(e); process.exit(1); });
