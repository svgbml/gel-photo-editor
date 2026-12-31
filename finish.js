'use strict';
// The finished figure: what stands beside the gel, styles, clicking a text to change it, and the files that are saved.
// Loaded before app.js and uses its functions; nothing here runs before app.js is ready.

// ---------- settings of the figure ----------
const FIG = { width: 120, cols: 1, font: 8, labelAngle: 'auto', letters: true, frame: true, sizes: true, dpi: 300, face: 'arial', glass: false, poles: false, lines: false, target: false, margin: false };
// Settings can come from an older version, a project or a style file of someone else.
function cleanFig(from, like = FIG) {
  const f = { ...like };
  for (const k of Object.keys(FIG)) if (typeof from?.[k] === typeof FIG[k] && (typeof FIG[k] !== 'number' || Number.isFinite(from[k]))) f[k] = from[k];
  for (const [k, a, b] of [['width', 40, 400], ['cols', 1, 3], ['font', 4, 24], ['dpi', 72, 1200]]) f[k] = Math.min(b, Math.max(a, f[k]));
  f.cols = Math.round(f.cols);
  if (!Object.hasOwn(Figure.FACES, f.face)) f.face = 'arial';
  if (!['auto', '0', '45', '90'].includes(f.labelAngle)) f.labelAngle = 'auto';
  return f;
}
// Widths, letters and resolution that journals ask for. Read on 2026-12-29; the pages are in README.md.
const PRESETS = { nature1: { width: 89, cols: 1, font: 7, dpi: 300, face: 'arial' }, nature2: { width: 183, font: 7, dpi: 300, face: 'arial' }, jcb: { width: 175, font: 8, dpi: 600, face: 'arial' }, plos1: { width: 132, font: 8, dpi: 300, face: 'arial' }, plos2: { width: 190, font: 8, dpi: 300, face: 'arial' } };
const styles = () => { const l = recall('styles', []); return Array.isArray(l) ? l.filter((s) => s && typeof s.name === 'string' && s.fig) : []; };
function keepFig() { remember('fig', S.fig); for (const k of new Set(S.gels.map((g) => g.kind))) remember('fig-' + k, S.fig); }
function stylePanel() {
  const same = (p) => Object.entries(p).every(([k, v]) => S.fig[k] === v);
  options('preset', [['', t('presetNone')], ...Object.keys(PRESETS).map((k) => [k, t('preset_' + k)])], Object.keys(PRESETS).find((k) => same(PRESETS[k])) ?? '');
  options('face', Object.entries(Figure.FACES).map(([k, [, name]]) => [k, name]), S.fig.face);
  const own = styles(), at = own.find((s) => same(cleanFig(s.fig)));
  options('styleList', [['', t('styleChoose')], ...own.map((s) => [s.name, s.name])], at?.name ?? '');
  $('styleForget').disabled = $('styleFile').disabled = !at;
  for (const k of ['glass', 'poles', 'lines', 'target', 'margin']) $(k).checked = S.fig[k];
}
$('preset').onchange = () => { const p = PRESETS[$('preset').value]; if (p) { change(() => Object.assign(S.fig, p)); keepFig(); } };
$('styleList').onchange = () => { const s = styles().find((k) => k.name === $('styleList').value); if (s) { change(() => { S.fig = cleanFig(s.fig); }); keepFig(); } };
$('styleSave').onclick = () => { const name = $('styleName').value.trim(); if (!name) { say('styleNeeds'); $('styleName').focus(); return; } remember('styles', [...styles().filter((s) => s.name !== name), { name, fig: S.fig }]); $('styleName').value = ''; render(); say('styleSaved', { name }); };
$('styleForget').onclick = () => { remember('styles', styles().filter((s) => s.name !== $('styleList').value)); render(); };
$('styleFile').onclick = () => { const s = styles().find((k) => k.name === $('styleList').value), name = `${safeName(s.name) || 'geldoka'}.gelstyle`; download(name, JSON.stringify({ kind: 'gel-photo-editor-style', ...s }), 'application/json'); say('saved', { name }); };
function takeStyle(text, name) {
  try {
    const s = JSON.parse(text);
    if (s.kind !== 'gel-photo-editor-style' || typeof s.name !== 'string') throw new Error('kind');
    const fig = cleanFig(s.fig);
    remember('styles', [...styles().filter((k) => k.name !== s.name), { name: s.name, fig }]);
    if (gel()) change(() => { S.fig = fig; }); else S.fig = fig;
    keepFig(); say('styleSaved', { name: s.name });
  } catch { say('badStyle', { name }); }
}

// ---------- beside the gel ----------
// The height where a size would be, in the middle of the gel. Null outside the ladder.
function placeOf(g, size) {
  const ladders = laddersOf(g);
  if (!ladders.length) return null;
  const at = (y) => sizeAtOf(g, 0.5, y), edge = (s) => (s.limit === '>' ? Infinity : s.limit === '<' ? 0 : s.size);
  let a = 0, b = 1;
  if (edge(at(a)) < size || edge(at(b)) > size) return null;
  for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (edge(at(m)) > size) a = m; else b = m; }
  return at((a + b) / 2).limit ? (Math.abs(Math.log(at((a + b) / 2).size / size)) < 0.01 ? (a + b) / 2 : null) : (a + b) / 2;
}
const wantedIn = (g) => [...new Set(g.lanes.filter((l) => l.show).flatMap((l) => wantsOf(g, l)))].sort((a, b) => b - a);
function asideOf(g) {
  const f = S.fig, out = [];
  if (f.poles) out.push({ y: 0, text: '−', kind: 'tick' }, { y: 1, text: '+', kind: 'tick' });
  if (f.lines) for (const k of ['top', 'front']) if (g[k] !== null && g[k] >= 0 && g[k] <= 1) out.push({ y: g[k], text: t('line_' + k), kind: 'tick' });
  if (f.target) for (const s of wantedIn(g)) { const y = placeOf(g, s); if (y !== null) out.push({ y, text: `${show(g, s)} ${g.unit}`, kind: 'arrow' }); }
  g.notes.forEach((n, i) => { if (n.kind === 'bracket') out.push({ y: Math.min(n.y, n.y2), y2: Math.max(n.y, n.y2), text: n.text, kind: 'bracket', key: `note ${i}` }); });
  return out;
}
const stripsOf = (g) => g.notes.flatMap((n, i) => (n.kind === 'strip' ? [{ a: Calc.clamp(Math.min(n.y, n.y2), 0, 1), b: Calc.clamp(Math.max(n.y, n.y2), 0, 1), name: n.text, i }] : [])).sort((p, q) => p.a - q.a).reduce((list, s) => { const last = list.at(-1); if (last && s.a < last.b) s.a = last.b; if (s.b - s.a > 0.004) list.push(s); return list; }, []);
// Lanes at the sides without a band, a name or a control in them.
function emptySides(g) {
  const w = wideOf(g), all = natural(g), idle = (l) => l.show && !l.ladder && !l.name && ['sample', 'empty'].includes(roleOf(l)) && !l.marks.length && !bandsIn(w, w.lanes[g.lanes.indexOf(l)], true).length, out = [];
  for (const list of [all, [...all].reverse()]) for (const l of list) { if (!l.show) continue; if (!idle(l)) break; if (!out.includes(l)) out.push(l); }
  return out.length < all.filter((l) => l.show).length ? out : [];
}
$('dropSides').onclick = () => change(() => { for (const l of emptySides(gel())) l.show = false; });
function finishPanel(g, info) {
  stylePanel(); checkPanel_();
  $('side').value = g.side;
  const idle = emptySides(g); $('sides').hidden = !idle.length; $('sidesText').textContent = t('sidesEmpty', { list: [...idle].sort((a, b) => a.x - b.x).map((l) => numberOf(g, l)).join(', ') });
  const tight = info.some((k) => k.wide < 20); $('gelSmall').hidden = !tight; $('gelSmall').textContent = t('gelSmall', { mm: num(Math.min(...info.map((k) => k.wide)), 0) });
  const bare = S.gels.filter((k, i) => laddersOf(k).length && !info[i].sized); $('bare').hidden = !bare.length; $('bare').textContent = t('sizesMissing');
  const sizes = [...new Set(natural(g).filter((l) => l.ladder).flatMap((l) => l.marks.map((m) => m.size).filter(Boolean)))].sort((a, b) => b - a);
  $('hideBox').hidden = !sizes.length;
  $('hideSizes').replaceChildren(...sizes.map((s) => { const c = el('input', { type: 'checkbox', checked: !g.hide.includes(s) }); c.onchange = () => change(() => { g.hide = c.checked ? g.hide.filter((x) => x !== s) : [...g.hide, s]; }); return el('label', { className: 'check' }, c, el('span', {}, show(g, s))); }));
}
$('side').onchange = () => change(() => { gel().side = $('side').value.trim(); });

// ---------- Greek letters, italic, above and below the line ----------
const SIGNS = [...'αβγδΔεκλµπσΩ±×°′→'];
let writing = null; // the text field that was used last
addEventListener('focusin', (e) => { if (e.target.matches?.('#panel input[type=text], #figure input')) writing = e.target; });
function insert(open, close = '') {
  const e = writing;
  if (!e?.isConnected) return say('signNeeds');
  const [a, b] = [e.selectionStart, e.selectionEnd], text = e.value.slice(a, b);
  e.setRangeText(open + text + close, a, b, 'end');
  if (close && !text) e.setSelectionRange(a + 1, a + 1);
  if (document.activeElement === e) { if (!e.dataset.wait) { e.dataset.wait = '1'; e.addEventListener('blur', () => { delete e.dataset.wait; if (e.isConnected) e.dispatchEvent(new Event('change')); }, { once: true }); } } else e.dispatchEvent(new Event('change'));
}
$('signs').closest('details').querySelector('summary').onmousedown = (e) => e.preventDefault();
function signPanel() {
  const make = (text, label, ...with_) => { const b = button(text, label, () => insert(...with_)); b.onmousedown = (e) => e.preventDefault(); return b; }; // the field keeps the focus
  const [i, up, down] = [make('I', t('signItalic'), '*', '*'), make('x²', t('signUp'), '^', '^'), make('x₂', t('signDown'), '~', '~')]; i.style.fontStyle = 'italic';
  $('signs').replaceChildren(i, up, down, ...SIGNS.map((s) => make(s, s, s)));
}

// ---------- clicking a text in the figure ----------
function editText(target) {
  const [id, what, ...rest] = target.dataset.e.split(' '), g = S.gels.find((k) => `gel${k.id}` === id), i = Number(rest[0]);
  const [value, save] = {
    title: () => [g.title, (v) => { g.title = v; }], side: () => [g.side, (v) => { g.side = v; }], lane: () => [labelOf(g, g.lanes[i]), (v) => { g.lanes[i].name = v; }], row: () => [g.rows[i], (v) => { g.rows[i] = v; }], note: () => [g.notes[i].text, (v) => { if (v) g.notes[i].text = v; else g.notes.splice(i, 1); }],
    cell: () => { const l = g.lanes[Number(rest[1])]; return [l.vals?.[i] ?? '', (v) => { l.vals = g.rows.map((_, k) => (k === i ? MINUS(v) : l.vals?.[k] ?? '')); }]; },
    group: () => { const list = rest[0].split('-').map((k) => g.lanes[Number(k)]); return [list[0].group, (v) => { for (const l of list) l.group = v; }]; },
  }[what]();
  const box = target.getBoundingClientRect(), paper = target.closest('#figure, #paperFigure'), home = paper.getBoundingClientRect(), e = el('input', { type: 'text', value }), wide = Math.min(home.width, Math.max(90, box.width + 30)); let done = false;
  e.setAttribute('aria-label', t('textChange')); e.style.width = `${wide}px`; e.style.left = `${Calc.clamp(box.left + box.width / 2 - home.left - wide / 2, 0, home.width - wide)}px`; e.style.top = `${box.top + box.height / 2 - home.top - 17}px`;
  const stop = (keep) => { if (done) return; done = true; const v = e.value.trim(); e.remove(); now = g.id; if (keep && v !== value) change(() => save(v)); };
  e.onkeydown = (k) => { if (k.key === 'Enter') stop(true); else if (k.key === 'Escape') stop(false); };
  e.addEventListener('blur', () => setTimeout(() => stop(true)));
  paper.append(e); e.focus(); e.select();
}
for (const id of ['figure', 'paperFigure']) $(id).addEventListener('click', (e) => { const target = e.target.closest?.('[data-e]'); if (target && !paperPen) editText(target); });

// ---------- the list of edits in one or both languages, and one sentence for the methods ----------
const textIn = (l, key, vars = {}) => TEXT[l][key].replace(/\{(\w+)\}/g, (_, k) => vars[k]);
const numIn = (l, n, digits = 2) => n.toLocaleString(l === 'nl' ? 'nl-NL' : 'en-GB', { maximumFractionDigits: digits });
const reportLangs = () => ({ nl: ['nl'], en: ['en'], both: [lang, lang === 'nl' ? 'en' : 'nl'] })[$('reportLang').value] ?? [lang];
function methodsText(l) {
  const say = (k, v) => textIn(l, k, v), has = (f) => S.gels.some(f), tone = (f) => has((g) => f(g.tone)), list = [];
  if (has((g) => JSON.stringify(g.quad) !== JSON.stringify(whole(g)))) list.push(say('met_crop'));
  if (has((g) => g.turn || Math.abs(slope(g.quad)) > 0.04)) list.push(say('met_turn'));
  if (has((g) => g.flip)) list.push(say('met_flip'));
  if (has((g) => g.free)) list.push(say('met_free'));
  if (has((g) => picOf(g).ch === 3 && g.tone.channel !== 'colour')) list.push(say('met_grey'));
  if (tone((k) => k.flat)) list.push(say('met_flat'));
  if (tone((k) => k.gamma === 1 && (k.black > 0 || k.white < 1))) list.push(say('met_linear'));
  if (tone((k) => k.gamma !== 1)) list.push(say('met_gamma', { v: [...new Set(S.gels.filter((g) => g.tone.gamma !== 1).map((g) => numIn(l, g.tone.gamma)))].join(', ') }));
  if (tone((k) => k.invert)) list.push(say('met_invert'));
  const pieces = has((g) => { const p = Calc.pieces(g.lanes); return p.length > 1 || p[0].b - p[0].a < 1; }), sizes = has((g) => laddersOf(g).length && g.lanes.some((k) => !k.ladder && k.marks.length));
  return [say(list.length ? 'met_main' : 'met_same', { v: TOOL.version, list: list.join(', ') }), pieces ? say('met_lanes') : '', sizes ? say(has((g) => g.method === 'curve') ? 'met_curve' : has((g) => g.method === 'line') ? 'met_line' : 'met_sizes') : '', sizes && has((g) => Read.bend(g.bend)) ? say('met_bend') : '', say('met_none')].filter(Boolean).join(' ');
}
$('reportLang').onchange = () => { remember('report-lang', $('reportLang').value); render(); };

// ---------- saving ----------
const later = () => new Promise((r) => setTimeout(r, 20)); // so that the message is on the screen before the work starts
const sizeRows = (g) => [[t('colLane'), t('laneName', { n: '' }).trim(), `${t('colSize')} (${baseUnit(g)})`, '', `${t('colMargin')} (${baseUnit(g)})`, t('heightPercent')], ...natural(g).filter((l) => !l.ladder).flatMap((l) => [...l.marks].sort((a, b) => a.y - b.y).map((m) => {
  const s = l.role === 'uncut' ? null : sizeAtOf(g, l.x, m.y), note = [m.form ? formName(m.form) : '', s?.limit ? t(s.limit === '>' ? 'larger' : 'smaller') : s && doubtful(g, s) ? '≈' : ''].filter(Boolean).join(' ');
  return [numberOf(g, l), Figure.plain(l.name), s ? (s.limit ? s.size : Calc.round(s.size)) : '', note, marginOf(g, s) ?? '', Math.round(m.y * 1000) / 10];
}))];
async function figurePdf() {
  const f = figureOf(6000, S.gels, { clear: false }), c = await drawn(S.gels, false), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, rgb = new Uint8Array(c.width * c.height * 3);
  for (let i = 0, p = 0; i < d.length; i += 4) { rgb[p++] = d[i]; rgb[p++] = d[i + 1]; rgb[p++] = d[i + 2]; }
  return Extras.pdf([{ size: [f.w, f.h], back: { w: c.width, h: c.height, ch: 3, data: await packed(rgb) } }], fileName(t('figureFile'), 'pdf'));
}
async function figureDocx() {
  const f = figureOf(PREVIEW, S.gels, { clear: false }), blocks = [{ image: new Uint8Array(await pngOf(await drawn(S.gels, false))), w: f.w, h: f.h, alt: $('caption').value }, { text: $('caption').value }];
  S.gels.forEach((g) => { const rows = sizeRows(g); if (rows.length > 1) blocks.push({ heading: `${t('sizeTable')}${S.gels.length > 1 ? ` ${nameOf(g)}` : ''}` }, { rows: rows.map((r) => [r[0], r[1], `${r[3] ? r[3] + ' ' : ''}${typeof r[2] === 'number' ? num(r[2], 1) : r[2]}${r[4] ? ` ± ${num(r[4], 1)}` : ''}`]) }); });
  blocks.push({ heading: t('report') }, { text: `${$('methods').value}\n${$('report').value}` });
  return Office.docx(blocks, { face: Figure.FACES[S.fig.face][1] });
}
function figurePptx() {
  const scene = Office.parts(figureOf(3000).svg);
  for (const k of Object.keys(scene.images)) scene.images[k] = new Uint8Array(fromBase64(scene.images[k].split(',')[1]));
  return Office.pptx(scene, measure, { face: Figure.FACES[S.fig.face][1], dark: S.fig.glass, title: Figure.plain(S.gels[0].title) });
}
const notesFile = () => `${$('caption').value}\n\n${$('methods').value}\n\n${$('report').value}\n`;
$('saveAll').onclick = async () => {
  say('busy'); await later();
  const enc = new TextEncoder(), files = [], name = fileName(t('allFile'), 'zip'), seen = new Set();
  for (const g of S.gels) { const p = photos.get(g.id); for (const q of [p, ...p.more ?? []]) if (q.bytes && !seen.has(q)) { seen.add(q); files.push({ name: `${t('folderOriginal')}/${q.name.replace(/[\\/:*?"<>|]+/g, '_')}`, data: q.bytes }); } }
  files.push({ name: fileName(t('figureFile'), 'png'), data: await pngOf(await drawn()) }, { name: fileName(t('projectFile'), 'gelproject'), data: enc.encode(projectText()) }, { name: fileName(t('reportFile'), 'txt'), data: enc.encode(notesFile()) });
  for (const g of S.gels) { const rows = sizeRows(g); if (rows.length > 1) files.push({ name: `${t('sizesFile')}${S.gels.length > 1 ? ` ${nameOf(g)}` : ''}.csv`, data: enc.encode(Kit.toCsv(rows, lang)) }); }
  download(name, Extras.zip(files), 'application/zip');
  safe = snapshot(); say('saved', { name });
};
