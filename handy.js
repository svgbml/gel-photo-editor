'use strict';
// Working faster: choosing, moving and removing things on the gel, zooming, the magnifier, shortcuts, and filling in many lanes at once.
// Loaded before app.js and uses its functions; nothing here runs before app.js is ready.

// ---------- what is chosen on the gel ----------
// chosen: the lane, band or mark itself, so that it stays the same thing when the numbers change. many: lanes that move together.
let chosen = null;
const many = new Set();
const isChosen = (x) => chosen === x || many.has(x);
function thingAt(g, id) { // id is what stands in data-h: l3, b2,1 or n0 (n0a and n0b are its ends)
  const i = parseInt(id.slice(1), 10);
  return id[0] === 'l' ? g.lanes[i] : id[0] === 'b' ? g.lanes[i]?.marks[Number(id.split(',')[1])] : id[0] === 'n' ? g.notes[i] : null;
}
function idOf(g, x) {
  let i = g.lanes.indexOf(x);
  if (i >= 0) return `l${i}`;
  i = g.notes.indexOf(x);
  if (i >= 0) return `n${i}`;
  i = g.lanes.findIndex((l) => l.marks.includes(x));
  return i >= 0 ? `b${i},${g.lanes[i].marks.indexOf(x)}` : null;
}
const chosenLanes = (g, l) => (many.has(l) ? g.lanes.filter((k) => many.has(k)) : [l]);
function refocus() { const id = chosen && gel() && idOf(gel(), chosen); if (id) $('overlay').querySelector(`[data-h="${id}"]`)?.focus({ preventScroll: true }); }
function removeChosen() {
  const g = gel(), lanes = g.lanes.filter((l) => many.has(l) || l === chosen), v = view();
  if (v === 'lanes' && lanes.length) change(() => { g.lanes = g.lanes.filter((l) => !lanes.includes(l)); });
  else if (v === 'notes' && g.notes.includes(chosen)) change(() => { g.notes.splice(g.notes.indexOf(chosen), 1); });
  else if (v === 'bands' && g.lanes.some((l) => l.marks.includes(chosen))) change(() => { for (const l of g.lanes) l.marks = l.marks.filter((m) => m !== chosen); });
  else return false;
  chosen = null; many.clear();
  return true;
}
function shiftLanes(lanes, by) { const least = Math.min(...lanes.map((l) => l.x)), most = Math.max(...lanes.map((l) => l.x)), d = Calc.clamp(by, 0.002 - least, 0.998 - most); for (const l of lanes) l.x += d; }
$('evenLanes').onclick = () => {
  const g = gel(), all = natural(g), [a, b] = [all[0].x, all.at(-1).x];
  change(() => all.forEach((l, i) => { l.x = a + (b - a) * i / (all.length - 1); }));
  say('evenDone');
};

// ---------- zooming and moving the view ----------
const canZoom = () => !!gel() && !home && !MAIN.includes(step) && view() !== 'figure'; // on the three screens the gel always fits
function zoomTo(z, x, y) { // the spot under x, y (on the screen) stays where it is
  const box = $('stage'), was = $('sheet').getBoundingClientRect(), u = (x - was.left) / was.width, v = (y - was.top) / was.height;
  zoom = Calc.clamp(z, 1, 8);
  drawStage();
  const is = $('sheet').getBoundingClientRect();
  box.scrollLeft += is.left + u * is.width - x; box.scrollTop += is.top + v * is.height - y;
}
const zoomMiddle = (z) => { const b = $('stage').getBoundingClientRect(); zoomTo(z, b.left + b.width / 2, b.top + b.height / 2); };
$('stage').addEventListener('wheel', (e) => {
  if (!canZoom() || e.shiftKey) return;
  e.preventDefault();
  zoomTo(zoom * Math.exp(-Calc.clamp(e.deltaY * (e.deltaMode ? 30 : 1), -200, 200) * 0.002), e.clientX, e.clientY);
}, { passive: false });
let pinch = null, pan = null, panned = false;
const twoFingers = ({ touches: [a, b] }) => ({ far: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 });
$('stage').addEventListener('touchstart', (e) => {
  if (e.touches.length !== 2 || !canZoom()) return;
  e.preventDefault();
  if (drag) { drag = null; if (held) { S = JSON.parse(held); held = null; render(); } } // the first finger had started to move something: that does not count
  hideLens(); pinch = { ...twoFingers(e), zoom }; panned = true;
}, { passive: false });
$('stage').addEventListener('touchmove', (e) => {
  if (!pinch || e.touches.length !== 2) return;
  e.preventDefault();
  const p = twoFingers(e), box = $('stage');
  box.scrollLeft -= p.x - pinch.x; box.scrollTop -= p.y - pinch.y; pinch.x = p.x; pinch.y = p.y;
  zoomTo(pinch.zoom * p.far / pinch.far, p.x, p.y);
}, { passive: false });
for (const k of ['touchend', 'touchcancel']) $('stage').addEventListener(k, () => { pinch = null; });
// Dragging an empty spot of an enlarged gel moves the view; with the middle button it always does. A finger already scrolls by itself.
$('stage').addEventListener('pointerdown', (e) => {
  panned = false;
  const empty = !e.button && zoom > 1 && !e.target.dataset?.h && ['lanes', 'bands', 'names'].includes(view());
  if (!gel() || e.pointerType === 'touch' || !(e.button === 1 || empty)) return;
  if (e.button === 1) e.preventDefault();
  const box = $('stage');
  pan = { x: e.clientX, y: e.clientY, left: box.scrollLeft, top: box.scrollTop };
});
addEventListener('pointermove', (e) => {
  if (!pan) return;
  const dx = e.clientX - pan.x, dy = e.clientY - pan.y;
  if (Math.hypot(dx, dy) > 4) panned = true;
  if (panned) { $('stage').scrollLeft = pan.left - dx; $('stage').scrollTop = pan.top - dy; }
});
addEventListener('pointerup', () => { pan = null; });
const canFull = !!document.documentElement.requestFullscreen;
function fullScreen() { if (document.fullscreenElement) document.exitFullscreen(); else $('table').requestFullscreen(); }
$('full').hidden = !canFull;
$('full').onclick = fullScreen;
addEventListener('fullscreenchange', () => { $('full').setAttribute('aria-pressed', !!document.fullscreenElement); if (gel()) drawStage(); });

// ---------- magnifier ----------
// The picture around the pointer, three times as large, with the line that is being placed.
function showLens(e, way) { // way: 'y' for a height, such as a band, or '' for a point
  const c = $('lens'), p = c.getContext('2d'), photo = $('photo'), N = c.width, part = N / 3 * scale(), [u, v] = place(e), x = u * photo.width, y = v * photo.height;
  p.fillStyle = '#000'; p.fillRect(0, 0, N, N);
  p.imageSmoothingEnabled = false;
  p.drawImage(photo, x - part / 2, y - part / 2, part, part, 0, 0, N, N);
  p.strokeStyle = getComputedStyle(document.body).getPropertyValue('--lamp'); p.lineWidth = 2;
  p.beginPath();
  if (way !== 'y') { p.moveTo(N / 2, 0); p.lineTo(N / 2, N); }
  p.moveTo(0, N / 2); p.lineTo(N, N / 2);
  p.stroke();
  c.hidden = false;
  const away = 26, left = e.clientX - N - away > 0 ? e.clientX - N - away : e.clientX + away;
  c.style.left = `${Math.min(left, innerWidth - N - 4)}px`; c.style.top = `${Math.max(4, e.clientY - N - away)}px`;
}
function hideLens() { $('lens').hidden = true; }
$('overlay').addEventListener('pointermove', (e) => { if (aim && !drag) showLens(e, 'y'); });
$('overlay').addEventListener('pointerleave', () => { if (!drag) hideLens(); });

// ---------- shortcuts ----------
addEventListener('keydown', (e) => {
  if (!gel() || document.querySelector('dialog[open]')) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); document.activeElement?.blur(); saveProject(); return; } // leaving the field first, so that it counts
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches('input, select, textarea')) return;
  if (e.key === 'Delete' || e.key === 'Backspace') { if (removeChosen()) e.preventDefault(); }
  else if (e.key === 'Escape') { if (aim) { aim = null; say(null); hideLens(); render(); } else if (chosen || many.size) { chosen = null; many.clear(); drawOverlay(); } }
  else if (!canZoom()) return;
  else if (e.key === '+' || e.key === '=') zoomMiddle(zoom * 1.4);
  else if (e.key === '-') zoomMiddle(zoom / 1.4);
  else if (e.key === '0') zoomMiddle(1);
  else if (e.key.toLowerCase() === 'f' && canFull) fullScreen();
});

// ---------- many lanes at once ----------
function bulkPanel(g) {
  options('bulkRole', [['', t('bulkKeep')], ...ROLES.map((r) => [r, t('role_' + r)])], $('bulkRole').value);
  [$('bulkFrom').min, $('bulkFrom').max] = [$('bulkTo').min, $('bulkTo').max] = numbersOf(g);
  const others = S.gels.filter((k) => k !== g);
  $('copyBox').hidden = !others.length;
  options('copyTo', others.map((k) => [k.id, `${nameOf(k)}  ${k.title || k.name}`]), others.some((k) => String(k.id) === $('copyTo').value) ? $('copyTo').value : others[0]?.id);
}
const letterOf = (g) => String.fromCharCode(65 + units().indexOf(rowsOfGel(g)[0]));
$('bulkApply').onclick = () => {
  const g = gel(), [low, high] = numbersOf(g), at = (id, none) => ($(id).value ? Calc.clamp(Math.round(Number($(id).value)), low, high) : none), lanes = between(g, at('bulkFrom', low), at('bulkTo', high)), role = $('bulkRole').value, name = $('bulkName').value.trim(), count = $('bulkCount').checked;
  change(() => {
    let n = 0;
    for (const l of lanes) { // the ladder stays the ladder
      if (l.ladder) continue;
      n++;
      if (role) setRole(g, l, role);
      if (name || count) l.name = [name, count ? n : ''].filter(Boolean).join(' ');
    }
  });
};
$('copyDo').onclick = () => {
  const g = gel(), other = S.gels.find((k) => String(k.id) === $('copyTo').value);
  let n = 0;
  change(() => {
    if (!other.lanes.length) findLanes(other, null);
    if (g.kind === 'dna' && other.kind === 'dna' && g.unit !== other.unit) setUnit(other, g.unit === 'kb' ? 'kb' : baseUnit(other)); // the expected sizes are copied as typed
    const from = natural(g), to = natural(other);
    other.rows = [...g.rows]; if (g.kind === other.kind) other.expect = g.expect;
    from.forEach((l, i) => {
      const k = to[i];
      if (!k) return;
      Object.assign(k, { group: l.group ?? '', vals: [...l.vals ?? []] });
      if (l.ladder || k.ladder) return;
      Object.assign(k, { name: l.name, role: l.role ?? '', expect: l.expect ?? '' }); n++;
    });
  });
  const a = g.lanes.length, b = other.lanes.length;
  say(a === b ? 'copyDone' : 'copyUneven', { n, a, b, name: nameOf(other) });
};

// ---------- as last time ----------
function lastPanel(g) {
  for (const id of ['detail', 'capture']) { const text = recall(`${id}-${g.kind}`, ''), b = $('last_' + id); b.hidden = !text || !!g[id]; b.textContent = t('lastTime', { text }); }
}
for (const id of ['detail', 'capture']) {
  $(id).addEventListener('change', () => { const text = $(id).value.trim(); if (text) remember(`${id}-${gel().kind}`, text); });
  $('last_' + id).onclick = () => change(() => { gel()[id] = recall(`${id}-${gel().kind}`, ''); });
}

// ---------- own ladders with a name ----------
const ownList = () => { const l = recall('own-ladders', []); return Array.isArray(l) ? l.filter((o) => o && typeof o.name === 'string' && typeof o.sizes === 'string') : []; };
const ownOf = (g) => ownList().find((o) => o.kind === g.kind && o.name === g.customName && o.sizes === g.custom);
const ladderValue = (g, key) => { const own = key === 'custom' && ownOf(g); return own ? `own:${own.name}` : key; };
function takeOwn(g, value) { // from the list to the gel; returns the key of the ladder
  if (!value.startsWith('own:')) return value;
  const own = ownList().find((o) => o.kind === g.kind && o.name === value.slice(4));
  if (own) { g.custom = own.sizes; g.customName = own.name; }
  return 'custom';
}
function keepOwn(g) {
  for (const k of ['custom', 'customName']) remember(`${k}-${g.kind}`, g[k]);
  if (g.customName && sizeList(g.custom, g.kind === 'dna').length > 1) remember('own-ladders', [...ownList().filter((o) => o.kind !== g.kind || o.name !== g.customName), { kind: g.kind, name: g.customName, sizes: g.custom }]);
}
$('customName').onchange = () => change(() => { const g = gel(); g.customName = $('customName').value.trim(); keepOwn(g); });
$('customForget').onclick = () => { const g = gel(); remember('own-ladders', ownList().filter((o) => o.kind !== g.kind || o.name !== g.customName)); render(); };

// ---------- each gel as its own figure ----------
$('saveEach').onclick = async () => {
  say('busy');
  await new Promise((r) => setTimeout(r, 20));
  const files = [], name = fileName(t('eachFile'), 'zip'), enc = new TextEncoder();
  for (const g of units()) { // both rows of one gel are one figure
    const own = `${letterOf(g)} ${safeName(g.title || g.name.replace(/\.[a-z]{2,5}$/i, ''))}`.trim();
    files.push({ name: `${own}.png`, data: await pngOf(await drawn(rowsOfGel(g))) }, { name: `${own} ${t('captionFile')}.txt`, data: enc.encode(captionText(rowsOfGel(g)) + '\n') });
  }
  download(name, Extras.zip(files), 'application/zip');
  say('saved', { name });
};
