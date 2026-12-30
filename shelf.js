'use strict';
// The screen for files and saved gels: Excel, electronic lab notebooks, a slide in steps, projects that were open before, searching a folder with projects, and names from a sample list.
// Loaded before app.js and uses its functions; nothing here runs before app.js is ready. How the files are made is in pack.js.

// ---------- saving ----------
const bareName = (g) => safeName(g.title || g.name.replace(/\.[a-z0-9]{2,5}$/i, ''));
const resultRows = (g) => [[t('colLane'), t('laneName', { n: '' }).trim(), `${t('colExpect')} (${g.unit})`, `${t('colFound')} (${g.unit})`, t('colResult')], ...resultLanes(g).map((l) => { const bands = foundIn(g, l), v = verdictOf(g, l, bands); return [numberOf(g, l), plainOf(g, l), wantText(g, l), bands.map((b) => namedBand(g, l, bands, b)).join(' / '), (v.key ? t(v.key, v) : '') + (missingNames(g, l, bands).length ? `; ${t('resMissing', { list: missingNames(g, l, bands).join(', ') })}` : '')]; })];
// A sheet for each gel: what was found on top, and below it every measured band.
const tableSheets = () => S.gels.map((g) => ({ name: `${S.gels.length > 1 ? letterOf(g) + ' ' : ''}${bareName(g)}`, rows: [...resultRows(g), ...(sizeRows(g).length > 1 ? [[], ...sizeRows(g)] : [])] }));
$('saveXlsx').onclick = () => { const name = fileName(t('tablesFile'), 'xlsx'); download(name, Pack.xlsx(tableSheets()), Pack.TYPES.xlsx); say('saved', { name }); };
$('saveEln').onclick = async () => {
  say('busy'); await later();
  const enc = new TextEncoder(), files = [], seen = new Set();
  for (const g of S.gels) { const p = photos.get(g.id); for (const q of [p, ...p.more ?? []]) if (q.bytes && !seen.has(q)) { seen.add(q); files.push({ name: q.name, data: q.bytes, about: t('elnPhoto') }); } }
  files.unshift({ name: `${t('figureFile')}.png`, data: await pngOf(await drawn(S.gels, false)), about: t('elnFigure') });
  files.push({ name: `${t('projectFile')}.gelproject`, data: enc.encode(projectText()), about: t('elnProject') }, { name: `${t('reportFile')}.txt`, data: enc.encode(notesFile()), about: t('elnReport') }, { name: `${t('tablesFile')}.xlsx`, data: Pack.xlsx(tableSheets()), about: t('elnTables') });
  const title = Figure.plain(S.gels.map((g) => g.title).filter(Boolean).join('; ')) || bareName(S.gels[0]) || 'Gel', out = await Pack.eln({ name: fileName(t('elnFile'), 'eln').replace(/\.eln$/, ''), title, text: notesFile(), keywords: [...new Set(S.gels.map((g) => t('type_' + typeOf(g))))].join(','), version: TOOL.version, files }, shaOf);
  download(out.name, out.bytes, 'application/zip'); safe = snapshot(); say('saved', { name: out.name });
};
$('savePptxSteps').onclick = async () => {
  say('busy'); await later();
  const f = figureOf(3000, S.gels, { edit: true }), scene = Office.parts(f.svg), name = fileName(t('stepsFile'), 'pptx');
  for (const k of Object.keys(scene.images)) scene.images[k] = new Uint8Array(fromBase64(scene.images[k].split(',')[1]));
  const cut = Pack.byLane(scene, S.gels.map((g, i) => { const box = f.info[i].pic, pieces = Calc.pieces(g.lanes), share = pieces.reduce((s, p) => s + p.b - p.a, 0), k = (box[2] - (pieces.length - 1) * Figure.GAP) / share; return { id: `gel${g.id}`, box, lanes: pieces.flatMap((p) => p.lanes).map((l) => ({ i: g.lanes.indexOf(l), x: box[0] + Figure.across(pieces, k, l.x), stay: l.ladder })) }; }));
  download(name, Office.pptx(cut, measure, { face: Figure.FACES[S.fig.face][1], dark: S.fig.glass, title: Figure.plain(S.gels[0].title), steps: cut.steps }), 'application/vnd.openxmlformats-officedocument.presentationml.presentation'); safe = snapshot(); say('stepsSaved', { name, n: cut.steps.length });
};

// ---------- projects that were open before ----------
// Copies of the last five projects, in the storage of this browser. Nothing is kept if the user turned it off.
const RECENT = 5;
const shelf = (how, fn) => new Promise((done) => { // null if the browser has no storage
  try { const ask = indexedDB.open(`${TOOL.id}-recent`, 1); ask.onupgradeneeded = () => ask.result.createObjectStore('projects', { keyPath: 'name' }); ask.onerror = () => done(null); ask.onsuccess = () => { const db = ask.result, work = db.transaction('projects', how), r = fn(work.objectStore('projects')); work.oncomplete = () => { db.close(); done(r?.result ?? null); }; work.onabort = work.onerror = () => { db.close(); done(null); }; }; } catch { done(null); }
});
const recentAll = async () => ((await shelf('readonly', (s) => s.getAll())) ?? []).sort((a, b) => b.when - a.when);
async function keepRecent(name, text) {
  if (!recall('recent', true) || !S.gels.length || S.gels.every((g) => photos.get(g.id)?.example) || text.length > 3e8) return;
  const g = S.gels[0]; await shelf('readwrite', (s) => s.put({ name, text, when: Date.now(), small: smallOf(g), about: S.gels.map((k) => bareName(k)).join(', ') }));
  for (const old of (await recentAll()).slice(RECENT)) await shelf('readwrite', (s) => s.delete(old.name));
}
const smallOf = (g) => { const b = baseOf(g, 260); return toCanvas(document.createElement('canvas'), Calc.paint(b, g.tone), b.w, b.h).toDataURL('image/jpeg', 0.8); };
const dateOf = (ms) => new Date(ms).toLocaleString(lang === 'nl' ? 'nl-NL' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });
async function recentPanel() {
  const list = await recentAll(); $('recentOn').checked = recall('recent', true); $('recent').hidden = !list.length; $('recentAll').hidden = !list.length;
  $('recentList').replaceChildren(...list.map((p) => el('div', { className: 'bookRow' }, el('button', { type: 'button', className: 'book', onclick: async () => { seal(); await openProject(p.text, p.name); } }, el('img', { src: p.small, alt: '' }), el('span', {}, p.about || p.name), el('span', { className: 'dim' }, dateOf(p.when))), el('div', { className: 'row' }, button('×', t('recentDrop', { name: p.name }), async () => { await shelf('readwrite', (s) => s.delete(p.name)); recentPanel(); })))));
}
$('recentAll').onclick = async () => { await shelf('readwrite', (s) => s.clear()); recentPanel(); };
$('recentOn').onchange = async () => { remember('recent', $('recentOn').checked); if (!$('recentOn').checked) await shelf('readwrite', (s) => s.clear()); recentPanel(); };

// ---------- searching saved gels ----------
let shelfRound = 0, found = []; // found: { file, when, gels: [{ small, title, words, ladders }] }
async function peek(file) { // one project, without opening it
  const p = JSON.parse(await file.text()), before = new Set(photos.keys()), was = S;
  try {
    const gels = await unpack(p);
    return { file, when: file.lastModified, gels: gels.map((g) => ({ small: smallOf(g), title: Figure.plain(g.title) || g.name, ladders: g.lanes.some((l) => l.ladder) ? ladderSets(g).map((s) => s.name) : [], words: [file.name, g.name, g.title, g.side, g.detail, g.capture, ...g.rows, ...g.lanes.flatMap((l) => [l.name, l.group]), t('type_' + typeOf(g))].map((s) => Figure.plain(s)).join(' ') })) };
  } finally { S = was; for (const k of photos.keys()) if (!before.has(k)) photos.delete(k); }
}
function shelfList() {
  const words = $('shelfText').value.toLowerCase().split(/\s+/).filter(Boolean), ladder = $('shelfLadder').value, all = [...new Set(found.flatMap((p) => p.gels.flatMap((g) => g.ladders)))].sort(); choice('shelfLadder', [['', t('shelfAny')], ...all.map((n) => [n, n])], ladder);
  const hits = found.flatMap((p) => p.gels.filter((g) => { const text = `${g.words} ${g.ladders.join(' ')} ${dateOf(p.when)}`.toLowerCase(); return words.every((w) => text.includes(w)) && (!ladder || g.ladders.includes(ladder)); }).map((g) => ({ p, g }))).sort((a, b) => b.p.when - a.p.when);
  $('shelfCount').textContent = found.length ? t('shelfCount', { n: hits.length, of: found.reduce((s, p) => s + p.gels.length, 0) }) : '';
  $('shelfHits').replaceChildren(...hits.slice(0, 300).map(({ p, g }) => el('button', { type: 'button', className: 'book', onclick: async () => { $('shelf').close(); seal(); await openProject(await p.file.text(), p.file.name); } }, el('img', { src: g.small, alt: '' }), el('span', {}, g.title), el('span', { className: 'dim' }, `${dateOf(p.when)} · ${g.ladders.join(', ') || t('shelfNoLadder')}`), el('span', { className: 'dim' }, p.file.name))));
}
$('openShelf').onclick = () => { $('shelf').showModal(); shelfList(); };
$('shelfFiles').onchange = async (e) => {
  const files = [...e.target.files].filter((f) => /\.gelproject$/i.test(f.name)), mine = ++shelfRound; let bad = 0; e.target.value = ''; found = []; shelfList(); if (!files.length) { $('shelfSay').textContent = t('shelfNone'); return; } seal();
  for (const [i, file] of files.entries()) { $('shelfSay').textContent = t('shelfBusy', { n: i + 1, of: files.length }); await later(); try { const p = await peek(file); if (mine !== shelfRound) return; found.push(p); } catch { bad++; } shelfList(); }
  $('shelfSay').textContent = bad ? t('shelfBad', { n: bad }) : '';
};
for (const id of ['shelfText', 'shelfLadder']) $(id).oninput = shelfList;
$('shelf').addEventListener('close', () => { shelfRound++; });

// ---------- names from a sample list ----------
const sampleNames = () => { const l = recall('samples', []); return Array.isArray(l) ? l.filter((s) => typeof s === 'string') : []; };
function namesPanel(g) {
  const all = sampleNames(), used = new Set(S.gels.flatMap((k) => k.lanes.map((l) => l.name))), free = all.filter((s) => !used.has(s)); if (document.activeElement !== $('namesText')) $('namesText').value = all.join('\n');
  $('nameList').replaceChildren(...[...free, ...all.filter((s) => used.has(s))].map((s) => el('option', { value: s }))); $('namesFill').disabled = !free.length || !emptyNames(g).length; $('namesDrop').disabled = !all.length; $('namesSay').textContent = all.length ? t('namesSay', { n: all.length, free: free.length }) : '';
  for (const e of document.querySelectorAll('#roles input, #laneList input[type=text]')) if (all.length) e.setAttribute('list', 'nameList'); else e.removeAttribute('list');
}
const emptyNames = (g) => natural(g).filter((l) => l.show && !l.name.trim() && ['sample', 'own'].includes(roleOf(l)));
const takeNames = (list) => { remember('samples', [...new Set(list.map((s) => s.trim()).filter(Boolean))].slice(0, 500)); namesPanel(gel()); };
$('namesText').onchange = () => takeNames($('namesText').value.split(/\r?\n/));
$('namesDrop').onclick = () => { $('namesText').value = ''; takeNames([]); };
$('namesFile').onchange = async (e) => {
  const [file] = e.target.files; e.target.value = ''; if (!file) return; seal();
  try { const bytes = await file.arrayBuffer(), rows = Sources.isZip(new Uint8Array(bytes)) ? await Pack.sheet(bytes) : Kit.parseCsv(await readText(file)), names = Pack.names(rows); if (!names.length) throw new Error('empty'); takeNames(names); $('namesText').value = names.join('\n'); say('namesTaken', { n: names.length }); } catch { say('namesBad', { name: file.name }); }
};
$('namesFill').onclick = () => { const g = gel(), used = new Set(S.gels.flatMap((k) => k.lanes.map((l) => l.name))), free = sampleNames().filter((s) => !used.has(s)); let n = 0; change(() => { for (const l of emptyNames(g)) if (free.length) { l.name = free.shift(); n++; } }); say('namesFilled', { n }); };
