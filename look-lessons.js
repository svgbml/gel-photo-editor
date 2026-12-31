// node look-lessons.js    (needs Playwright, which is not part of the tool)
// The tour, the drawn problem gels, practising, "why this step" and the list for the next gel, in a real browser.
const { chromium } = require('playwright');
const assert = require('node:assert');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js'), help = require('./look-help.js');
execFileSync(process.execPath, [`${__dirname}/build.js`]);
(async () => {
  const browser = await chromium.launch(), context = await browser.newContext({ locale: 'nl-NL', viewport: { width: 1360, height: 900 }, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] }), problems = [], dir = `${__dirname}/shots/`; fs.mkdirSync(dir, { recursive: true });
  const page = await context.newPage(); page.setDefaultTimeout(20000); page.on('pageerror', (e) => { problems.push(e.message); console.error(e.message); }); page.on('dialog', (d) => d.accept());
  await page.goto(`file://${__dirname}/dist/${TOOL.file}`); const look = (f, a) => page.evaluate(f, a), text = (id) => page.innerText('#' + id), shot = (name) => page.screenshot({ path: dir + name });
  // practising, with every answer right and then with mistakes
  await page.click('#startQuiz'); await look(() => newQuiz([...Array(200).keys()].map((i) => i * 7919 + 11).find((s) => Learn.puzzle(s).asked.length === 3)));
  const place = async (x, y = 0.5) => { const b = await page.locator('#quizGel').boundingBox(); await page.mouse.click(b.x + x * b.width, b.y + y * b.height); }, answers = await look(() => ({ xs: quiz.gel.lanes.map((_, i) => Learn.laneX(i, quiz.gel.lanes.length)), lane: quiz.gel.ladderLane, key: quiz.gel.ladder, sizes: quiz.gel.asked.map((b) => b.size) }));
  for (const x of answers.xs) await place(x); await shot('lessons-quiz-0.png'); await page.click('#quizCheck'); await place(answers.xs[answers.lane]); await page.selectOption('#quizKey', answers.key); await page.click('#quizCheck'); await shot('lessons-quiz-2.png'); for (const [i, s] of answers.sizes.entries()) await page.fill('#quizSize' + i, String(Math.round(s * 1.05))); await page.click('#quizCheck'); assert.match(await text('quizAsk'), /6 van de 6 goed/); await shot('lessons-quiz-3.png');
  await page.click('#quizNew'); await place(0.01); await page.click('#quizCheck'); assert.match(await text('quizSaid'), /Niet goed/); await page.keyboard.press('Escape');
  // the pictures
  await page.click('#openGallery'); assert.equal(await page.locator('#galleryList canvas').count(), 10); await page.locator('#gallery').evaluate((e) => { e.style.maxHeight = 'none'; }); await page.locator('#galleryList').screenshot({ path: dir + 'lessons-gallery.png' }); await page.keyboard.press('Escape');
  // the tour
  await page.click('#startTour'); await page.waitForSelector('#tour:not([hidden])'); for (let i = 1; i <= 7; i++) { assert.match(await text('tourCount'), new RegExp(`${i} van 7`)); assert.equal(await page.locator('.lit').count(), 1, 'stop ' + i); assert.ok(await page.locator('.lit').isVisible(), 'stop ' + i); if ([1, 4, 5].includes(i)) await shot(`lessons-tour-${i}.png`); await page.click('#tourNext'); }
  assert.ok(await page.locator('#tour').isHidden()); assert.equal(await page.locator('.lit').count(), 0);
  // why, and the list for the next gel with a band in the negative control
  await look(() => { change(() => { gel().lanes[2].role = 'neg'; }); go('remarks'); }); await page.click('#whyBox summary'); assert.match(await text('whyText'), /Nature/); await page.click('#nextBox summary'); assert.match(await text('nextList'), /filtertips/); await shot('lessons-next.png'); await page.click('#nextCopy'); assert.match(await look(() => navigator.clipboard.readText()), /\[ \] Gebruik filtertips[^]*Bron/);
  await page.locator('#remarks summary', { hasText: 'controle' }).first().click(); await page.locator('#remarks button', { hasText: 'Hoe ziet' }).first().click(); assert.ok(await page.locator('#prob-contamination').isVisible()); await page.keyboard.press('Escape');
  const [d] = await Promise.all([page.waitForEvent('download'), page.click('#nextSave')]); await d.saveAs(dir + 'lessons-next.txt'); assert.match(fs.readFileSync(dir + 'lessons-next.txt', 'utf8'), /Voor de volgende gel/);
  for (const s of ['crop', 'light', 'lanes', 'bands', 'compare', 'notes', 'figure', 'remarks', 'fill']) { await look((k) => go(k), s); assert.ok((await text('whyText')).length > 40, s); }
  await page.setViewportSize({ width: 390, height: 800 }); await help.tool(page)('tool_clear'); await page.click('#startQuiz'); await shot('lessons-phone.png'); assert.ok(await look(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(problems, []); await browser.close(); console.log('Everything works');
})().catch((e) => { console.error(e); process.exit(1); });
