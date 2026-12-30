'use strict';
// The screen of opening photos: photos in other files, several photos of one gel, the camera, a whole folder and lane layouts made beforehand.
// This file is loaded before app.js and uses its functions; nothing here runs before app.js is ready.

// ---------- which photo is used ----------
// A gel can have more photos: other pictures in the same TIFF, or other exposures. They are in photos.get(id).more; g.shot says which one is used (0 is the first) and g.under which one lies below it.
const shotAt = (g, i) => { const p = photos.get(g.id); return i > 0 ? p.more?.[i - 1] ?? p : p; };
const shotOf = (g) => shotAt(g, g.shot);
const underOf = (g) => (g.under >= 0 && g.under !== g.shot && shotAt(g, g.under) !== shotOf(g) ? shotAt(g, g.under) : null);
const srcKey = (g) => `${g.id}/${g.shot}/${g.under}`;
function picOf(g) {
  const under = underOf(g), { pic } = shotOf(g);
  return under ? kept(`merge ${srcKey(g)} ${g.tone.dark}`, () => Sources.merge(under.pic, pic, g.tone.dark)) : pic;
}
const srcOf = (g) => ({ ...shotOf(g), pic: picOf(g), example: photos.get(g.id).example });
const shaOf = async (bytes) => (crypto.subtle && bytes ? [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('') : '');
const pagesIn = (bytes) => { try { return bytes && Tiff.isTiff(new Uint8Array(bytes)) ? Tiff.open(bytes).layers.length : 1; } catch { return 1; } };
// page > 0: another picture in the file of the gel itself; then there are no bytes of its own.
async function addShot(p, { name, bytes, page = 0 }) {
  const raw = page ? await Tiff.read(Tiff.open(p.bytes), page) : await decode(name, bytes), shot = { name, bytes: page ? null : bytes, page, pic: Calc.picture(raw), sha: page ? p.sha : await shaOf(bytes) };
  (p.more ??= []).push(shot);
  return p.more.length;
}
const sameSize = (a, b) => a.w === b.w && a.h === b.h, sameShape = (a, b) => Math.abs(a.w / a.h / (b.w / b.h) - 1) < 0.01;
function setShot(g, i) { // the frame, the lanes and the sizes stay if the photo has the same size
  const was = shotOf(g).pic; g.shot = i; if (g.under === i) g.under = -1;
  if (!sameSize(was, shotOf(g).pic)) { g.quad = whole(g); g.lanes = []; g.notes = []; g.bend = []; g.top = g.front = null; findGel(g); } else setTone(g, true);
}
async function usePage(page) {
  const g = gel(), p = photos.get(g.id); say('busy');
  try {
    let i = page ? (p.more ?? []).findIndex((m) => m.page === page) + 1 : 0;
    if (page && !i) i = await addShot(p, { name: `${p.name} (${page + 1})`, page });
    change(() => setShot(g, i)); say('pageUsed', { n: page + 1 });
  } catch { render(); say('badKind', { name: `${p.name} (${page + 1})` }); }
}
function exposuresOf(g) { // the photos that can take each other's place, with how well exposed they are inside the frame
  const p = photos.get(g.id), all = [p, ...p.more ?? []].map((s, i) => ({ s, i })).filter(({ s }) => sameSize(s.pic, shotOf(g).pic));
  return all.map(({ s, i }) => ({ i, name: s.name, ...kept(`exposure ${g.id} ${i} ${g.turn} ${g.flip} ${g.quad.flat().map(Math.round)} ${g.tone.dark}`, () => {
    const cut = Calc.cut(Calc.turn(s.pic, g.turn, g.flip), g.quad, 700), plane = Calc.plane(cut, 'grey'), { lo, hi, top } = s.pic;
    return Sources.exposure(top ? plane.map((v) => (lo + v * (hi - lo)) / top) : plane, g.tone.dark);
  }) }));
}
function shotsPanel(g) {
  const p = photos.get(g.id), pages = p.pages ??= pagesIn(p.bytes), list = exposuresOf(g), best = list.length > 1 ? Sources.bestExposure(list, 0.0005) : -1;
  $('pageRow').hidden = pages < 2;
  if (pages > 1) options('page', Array.from({ length: Math.min(pages, 200) }, (_, i) => [i, t('pageOne', { n: i + 1 })]), shotOf(g).page ?? 0);
  $('exposures').hidden = list.length < 2;
  $('exposures').replaceChildren(el('tr', {}, ...['expPhoto', 'expFull', 'expSignal', ''].map((k) => el('th', {}, k && t(k)))), ...list.map((e, k) => {
    const b = button(t('expUse'), t('expUseName', { name: e.name }), () => { change(() => setShot(g, e.i)); }, ''); b.setAttribute('aria-pressed', e.i === g.shot);
    return el('tr', { className: k === best ? 'best' : '' }, el('td', {}, e.name + (k === best ? ` (${t('expBest')})` : '')), el('td', {}, percent(e.full) + '%'), el('td', {}, num(e.signal * 100, 0) + '%'), el('td', {}, b));
  }));
  const unders = [p, ...p.more ?? []].map((s, i) => [i, s]).filter(([i, s]) => i !== g.shot && sameShape(s.pic, shotOf(g).pic));
  $('underRow').hidden = !unders.length; options('under', [[-1, t('underNone')], ...unders.map(([i, s]) => [i, s.name])], underOf(g) ? g.under : -1);
}
$('page').onchange = () => usePage(Number($('page').value));
$('under').onchange = () => { const v = Number($('under').value); change(() => { gel().under = v; setTone(gel(), true); }); };
$('addShots').onchange = async (e) => {
  const files = [...e.target.files], g = gel(), p = photos.get(g.id), base = shotOf(g).pic, wrong = []; e.target.value = ''; if (!files.length) return; seal(); say('busy');
  let n = 0;
  for (const f of files) try { const i = await addShot(p, { name: f.name, bytes: await f.arrayBuffer() }); if (sameShape(p.more[i - 1].pic, base)) n++; else { p.more.pop(); wrong.push(f.name); } } catch { wrong.push(f.name); }
  render(); say(...(wrong.length ? ['shotSize', { name: wrong.join(', ') }] : ['shotsAdded', { n }]));
};

// ---------- photos inside Word, PowerPoint, Excel and PDF ----------
const holder = (bytes) => (Sources.isZip(bytes) ? 'office' : Sources.isPdf(bytes) ? 'pdf' : '');
let picked = null;
// Gives the photos of the file that the user chooses, as if they were files of their own. One photo needs no choice.
async function inside(name, bytes) {
  const { list, other } = await Sources[holder(new Uint8Array(bytes))](bytes);
  if (!list.length) throw new TiffError(other ? 'kind' : 'none');
  const files = list.map((f) => ({ name: `${name} · ${f.name}`, arrayBuffer: async () => f.bytes.buffer.slice(f.bytes.byteOffset, f.bytes.byteOffset + f.bytes.byteLength) }));
  if (files.length === 1) return files;
  say(null); $('pickTitle').textContent = t('pickTitle', { name }); $('pickOther').textContent = other ? t('pickOther', { n: other }) : '';
  const cards = await Promise.all(files.slice(0, 60).map(async (f, i) => {
    const c = el('canvas', { width: 1, height: 1 }), box = el('input', { type: 'checkbox', value: i }); let size = '';
    try { const pic = Calc.picture(await decode(f.name, await f.arrayBuffer())), k = Math.min(1, 220 / Math.max(pic.w, pic.h)), small = Calc.cut(pic, [[0, 0], [pic.w, 0], [pic.w, pic.h], [0, pic.h]], Math.max(8, Math.round(Math.max(pic.w, pic.h) * k))); toCanvas(c, Calc.paint(planesOf(small), PLAIN), small.w, small.h); size = `${pic.w} × ${pic.h}`; } catch { box.disabled = true; size = t('pickBad'); }
    return el('label', { className: 'card' }, c, el('span', {}, box, ` ${list[i].name}`), el('span', { className: 'dim' }, size));
  }));
  $('pickList').replaceChildren(...cards); $('pick').showModal();
  return new Promise((done) => { picked = (yes) => { picked = null; done(yes ? cards.flatMap((c, i) => (c.querySelector('input').checked ? [files[i]] : [])) : []); }; });
}
$('pick').addEventListener('close', () => picked?.($('pick').returnValue === 'ok'));

// ---------- the camera ----------
let stream = null, tilt = null, looking = 0;
const tilted = (e) => { tilt = e.beta === null ? null : Math.max(Math.abs(e.beta), Math.abs(e.gamma)); };
$('camera').onclick = async () => {
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 4096 }, height: { ideal: 2160 } } }); } catch { say('camNone'); return; }
  $('video').srcObject = stream; tilt = null; addEventListener('deviceorientation', tilted); $('cam').showModal(); $('camSay').textContent = t('camLooks'); $('video').play().catch(() => {});
  const c = el('canvas', { width: 160, height: 120 }), p = c.getContext('2d', { willReadFrequently: true });
  looking = setInterval(() => { if (!$('video').videoWidth) return; p.drawImage($('video'), 0, 0, 160, 120); $('camSay').textContent = [Sources.glare(p.getImageData(0, 0, 160, 120).data) ? t('camGlare') : '', tilt !== null && tilt > 4 ? t('camTilt', { deg: num(tilt, 0) }) : ''].filter(Boolean).join(' ') || t('camGood'); }, 400);
};
$('cam').addEventListener('close', () => { clearInterval(looking); removeEventListener('deviceorientation', tilted); for (const k of stream?.getTracks() ?? []) k.stop(); stream = null; $('video').srcObject = null; });
$('snap').onclick = async () => {
  const v = $('video'), when = new Date(), two = (x) => String(x).padStart(2, '0'), stamp = `${when.getFullYear()}-${two(when.getMonth() + 1)}-${two(when.getDate())} ${two(when.getHours())}${two(when.getMinutes())}${two(when.getSeconds())}`; let blob = null;
  try { blob = await new ImageCapture(stream.getVideoTracks()[0]).takePhoto(); } catch { /* not every browser can: then the picture on the screen counts */ }
  if (!blob?.size) { const c = el('canvas', { width: v.videoWidth, height: v.videoHeight }); c.getContext('2d').drawImage(v, 0, 0); blob = await new Promise((r) => { c.toBlob(r, 'image/png'); }); }
  $('cam').close(); seal(); await open([new File([blob], `${t('camFile')} ${stamp}.${blob.type === 'image/png' ? 'png' : 'jpg'}`, { type: blob.type })]);
};

// ---------- a whole folder ----------
const PHOTO = /\.(tiff?|scn|1sc|png|jpe?g|webp|bmp)$/i;
let round = 0, seenFiles = [];
async function examine(file) { // what the program thinks of one photo; nothing is kept of it
  const bytes = await file.arrayBuffer(), g = await addPhoto(file.name, await decode(file.name, bytes), bytes);
  try {
    findGel(g); prepare(g);
    const doubt = [...(g.two ? [t('rows')] : []), ...(g.unsure ? [t('folderLanes')] : []), ...(g.others.length || !laddersOf(g).length ? [t('folderLadder')] : [])], notes = remarks(g, false).filter((r) => !['noLadder', 'noSizes'].includes(r.key)).map((r) => t('see_' + r.key, r.v));
    return { lanes: g.lanes.length, ladder: laddersOf(g).length ? ladderSets(g).map((s) => s.name).join(', ') : '', why: [...new Set([...doubt, ...notes])] };
  } finally { photos.delete(g.id); }
}
function folderRow(e) {
  const b = button(t('folderOpen'), t('folderOpenName', { name: e.file.name }), async () => { $('folder').close(); await open([e.file]); }, '');
  return el('tr', { className: e.why.length ? 'look' : 'fine' }, el('td', {}, t(e.why.length ? 'folderLook' : 'folderFine')), el('td', {}, e.file.name), el('td', {}, e.lanes ?? ''), el('td', {}, e.ladder ?? ''), el('td', {}, e.why.join(' ')), el('td', {}, b));
}
const folderHead = () => ['folderState', 'folderFile', 'folderCount', 'ladder', 'folderWhy'].map((k) => t(k));
$('folderFiles').onchange = async (e) => {
  const files = [...e.target.files].filter((f) => PHOTO.test(f.name) && !f.name.startsWith('.')).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })), mine = ++round; e.target.value = ''; seenFiles = [];
  if (!files.length) return say('folderNone'); seal();
  $('folderList').replaceChildren(el('tr', {}, ...folderHead().map((s) => el('th', {}, s)), el('th', {}))); $('folderCsv').disabled = true; $('folder').showModal();
  for (const file of files) {
    $('folderSay').textContent = t('folderBusy', { n: seenFiles.length + 1, of: files.length }); await new Promise((r) => { setTimeout(r); });
    let row; try { row = { file, ...await examine(file) }; } catch { row = { file, why: [t('folderBad')] }; }
    if (mine !== round) return; // the list was closed
    seenFiles.push(row); $('folderList').append(folderRow(row));
  }
  $('folderSay').textContent = t('folderDone', { n: files.length, fine: seenFiles.filter((r) => !r.why.length).length }); $('folderCsv').disabled = false;
};
$('folder').addEventListener('close', () => { round++; });
$('folderCsv').onclick = () => { download(`${t('folderCsvName')}.csv`, Kit.toCsv([folderHead(), ...seenFiles.map((r) => [t(r.why.length ? 'folderLook' : 'folderFine'), r.file.name, r.lanes ?? '', r.ladder ?? '', r.why.join(' ')])], lang), 'text/csv'); };

// ---------- lane layouts made before the run ----------
const layouts = () => { const list = recall('layouts', []); return Array.isArray(list) ? list.filter((s) => typeof s?.name === 'string' && typeof s.text === 'string').slice(0, 50) : []; };
const layoutText = (g) => natural(g).map((l) => [l.ladder ? 'M' : l.role === 'empty' && !l.name ? '-' : l.name, l.expect].filter((v, i) => !i || v).join('; ')).join('\n');
function layoutPanel() { // the same list on the first screen and at the lanes
  const list = layouts(), names = list.map((s, i) => [i, s.name]);
  options('layoutEdit', [['', t('layoutNew')], ...names], $('layoutEdit').value); $('layoutForget').hidden = $('layoutEdit').value === '';
  $('layoutUseRow').hidden = !list.length; if (!gel()) pipetPanel(); if (list.length) options('layoutPick', names, names[$('layoutPick').value] ? $('layoutPick').value : 0);
}
$('layoutEdit').onchange = () => { const s = layouts()[$('layoutEdit').value]; $('layoutName').value = s?.name ?? ''; $('layoutText').value = s?.text ?? ''; layoutSays(); layoutPanel(); };
const layoutSays = () => { const lanes = Sources.layout($('layoutText').value); $('layoutSay').textContent = lanes.length ? t('layoutCount', { n: lanes.length, m: lanes.filter((l) => l.role === 'ladder').length }) : ''; pipetPanel(); };
$('layoutText').oninput = layoutSays;
function keepLayout(name, text) { const list = layouts(), at = list.findIndex((s) => s.name === name); if (at >= 0) list[at] = { name, text }; else list.unshift({ name, text }); remember('layouts', list); layoutPanel(); return at >= 0 ? at : 0; }
$('layoutKeep').onclick = () => { const name = $('layoutName').value.trim(), text = $('layoutText').value; if (!name || !Sources.layout(text).length) return say('layoutNeeds'); $('layoutEdit').value = keepLayout(name, text); layoutPanel(); say('layoutKept', { name }); };
$('layoutForget').onclick = () => { remember('layouts', layouts().filter((_, i) => String(i) !== $('layoutEdit').value)); $('layoutEdit').value = ''; $('layoutName').value = $('layoutText').value = ''; layoutSays(); layoutPanel(); };
$('layoutUse').onclick = () => {
  const s = layouts()[$('layoutPick').value], lanes = Sources.layout(s?.text); if (!lanes.length) return; const g = gel(), had = g.lanes.length;
  change(() => { if (had !== lanes.length) findLanes(g, lanes.length); natural(g).forEach((l, i) => { const k = lanes[i]; if (!k) return; setRole(g, l, k.role); l.name = k.role === 'ladder' ? 'M' : k.name; l.expect = k.expect; }); });
  say(...(g.lanes.length === lanes.length ? [had === lanes.length ? 'layoutUsed' : 'layoutSearched', { n: lanes.length, had }] : ['layoutOff', { n: lanes.length, has: g.lanes.length }]));
};
$('layoutFrom').onclick = () => { const g = gel(), name = Figure.plain(g.title || g.name.replace(/\.[a-z0-9]{2,5}$/i, '')); keepLayout(name, layoutText(g)); say('layoutKept', { name }); };
