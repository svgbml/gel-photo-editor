'use strict';
// The three screens (Photo, Lanes and Figure), the checks before saving, gels with two rows of wells, and finding every other tool.
// Loaded before app.js and uses its functions; nothing here runs before app.js is ready.
const MAIN = ['photo', 'gel', 'paper'], MAIN_NAMES = { photo: 'photoStep', gel: 'lanes', paper: 'paperStep' };
let home = false, bare = false; // home: the first screen, while the gels stay open; bare: without the controls
let lanePick = null, bandPick = null, adding = false; // the chosen lane (from left to right), the height of the chosen band, and whether the next click measures a band
let cameFrom = 'gel', part = ''; // the screen a tool goes back to, and the one part of the tool that is shown
let paperPen = '', savedName = '';
const link = (text, onclick, className = 'link') => el('button', { type: 'button', className, onclick }, text);
const isPhone = () => innerWidth <= 700;

// ---------- two rows of wells on one photo ----------
// Each row is a gel of its own, so that it has its own lanes, ladder and sizes. pair says which two belong together. Their frames touch: the line between them is the line on the photo.
const rowsOfGel = (g) => { const list = g.pair ? S.gels.filter((k) => k.pair === g.pair) : []; return list.includes(g) ? list : [g]; };
const units = () => S.gels.filter((g) => rowsOfGel(g)[0] === g), several = () => units().length > 1;
const offsetOf = (g) => { const rows = rowsOfGel(g); return rows.slice(0, rows.indexOf(g)).reduce((n, k) => n + k.lanes.length, 0); }; // the lane numbers go on in the second row
const nameOf = (g) => { const rows = rowsOfGel(g); return letterOf(g) + (rows.length > 1 ? rows.indexOf(g) + 1 : ''); };
// What holds for the photo or the whole gel is the same in both rows.
const TIED = ['kind', 'chosen', 'unit', 'title', 'detail', 'capture', 'expect', 'tone', 'turn', 'flip', 'free', 'type', 'acryl', 'plasmid', 'targets', 'noteColour', 'shot', 'under'];
function tie() { const g = gel(); if (g?.pair) for (const k of rowsOfGel(g)) if (k !== g) for (const f of TIED) k[f] = structuredClone(g[f]); }
function unitOf(g) {
  const rows = rowsOfGel(g), [a, b] = rows;
  if (!b) return { rows, quad: a.quad, split: null };
  const quad = [a.quad[0], a.quad[1], b.quad[2], b.quad[3]], [p, q] = [a.quad[3], a.quad[2]];
  return { rows, quad, split: Calc.project(quad).back((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)[1] };
}
function rowQuad(quad, split, i) { if (split === null) return quad; const to = Calc.project(quad); return i ? [to(0, split), to(1, split), quad[2], quad[3]] : [quad[0], quad[1], to(1, split), to(0, split)]; }
const hasLoose = (g) => !!g.loose && String(g.tightened) === String(g.quad);
// The crop as the user wants it. The bands keep being judged in the frame from before the crop.
function splitIn(g, quad) { const a = rowsOfGel(g)[0]; if (a === rowsOfGel(g).at(-1)) return null; const [p, q] = [a.quad[3], a.quad[2]]; return Calc.clamp(Calc.project(quad).back((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)[1], 0.05, 0.95); } // the line stays where it is on the photo
function placeUnit(g, quad, split = splitIn(g, quad)) {
  const { rows } = unitOf(g);
  rows.forEach((k, i) => { const loose = hasLoose(k); moveFrame(k, rowQuad(quad, split, i)); if (loose) k.tightened = k.quad; });
  setTone(g); tie();
}
function joinRows(g) {
  const { rows: [a, b], quad } = unitOf(g); if (!b) return a;
  S.gels = S.gels.filter((k) => k !== b); a.pair = 0; a.single = true; a.two = 0; a.quad = quad; a.loose = null; a.lanes = []; a.away = []; a.notes = []; now = a.id;
  setTone(a); findLanes(a, null); settle(a);
  return a;
}

// ---------- a new gel, and finding the lanes again ----------
// The crop follows by itself once the lanes are certain enough.
function settle(g) {
  const { rows } = unitOf(g);
  if (rows.some((k) => !k.lanes.length || k.two || (k.unsure && !k.seen.includes(`lanes ${k.lanes.length}`)))) return;
  if (rows.some((k) => k.loose)) return;
  const loose = rows.map((k) => k.quad);
  if (tighten(g)) { rows.forEach((k, i) => { k.loose = loose[i]; k.tightened = k.quad; k.mine = false; }); if (rows.length < 2) { lookAgain(g); wholeComb(g); } }
  rows.forEach(amongMine);
}
function crops(g) { // the button for it, also when the user has changed the crop
  const { rows } = unitOf(g), had = rows.every(hasLoose), was = rows.map((k) => k.quad); if (!tighten(g)) return false;
  rows.forEach((k, i) => { if (!had) k.loose = was[i]; k.tightened = k.quad; k.mine = false; }); return true;
}
function loosen(g) { const { rows } = unitOf(g); if (rows.every(hasLoose)) { for (const k of rows) { moveFrame(k, k.loose); k.loose = null; } setTone(g); } else for (const k of rows) k.loose = null; }
// What is known about the lanes now. Calling it gives that back to the lanes that are still at the same place in the photo: names, own bands, and the ladder if one of its lanes is still there.
function laneMemory(g) {
  const place = (l) => Calc.project(g.quad)(l.x, 0.5)[0], old = g.lanes.map((l) => ({ l: structuredClone(l), at: place(l) })), { ladder, others, kind, unit, type, custom, customName, upside } = g;
  return () => {
    const at = g.lanes.map(place), gaps = Calc.sort(at.slice(1).map((x, i) => Math.abs(x - at[i]))), near = Calc.at(gaps, 0.5) * 0.3, same = (x) => old.find((o) => Math.abs(o.at - x) < near), marked = old.filter((o) => o.l.ladder);
    if (g.two || !gaps.length) return;
    const stays = marked.some((o) => at.some((x) => Math.abs(o.at - x) < near));
    if (stays) Object.assign(g, { ladder, others, kind, unit, type, custom, customName, upside });
    g.lanes = g.lanes.map((l, i) => {
      const o = same(at[i]); if (!o) return stays ? { ...l, ladder: false, key: '', marks: [], name: l.ladder ? '' : l.name } : l;
      return stays ? { ...o.l, x: l.x } : o.l.ladder || l.ladder ? l : { ...o.l, x: l.x };
    });
  };
}
function relane(g, count) { // in the frame from before the crop; a crop that the user made comes back afterwards
  const { rows, quad, split } = unitOf(g), mine = rows.every((k) => k.mine && hasLoose(k));
  loosen(g); const keep = laneMemory(g), n = findLanes(g, count), was = rows.map((k) => k.quad); lanePick = null; keep();
  if (mine) { rows.forEach((k, i) => { moveFrame(k, rowQuad(quad, split, i)); k.loose = was[i]; k.tightened = k.quad; }); setTone(g); } else settle(g);
  return n;
}
// The same ladder in the same lane of both halves, with a size on each of its bright bands: that only happens if there really are two rows.
const sameLadder = (a, b) => {
  const of = (g) => (certain(g) ? g.lanes.filter((l) => l.ladder && l.marks.length && ((bright) => bright.every((s) => l.marks.some((m) => m.size === s) || s > bright.foot && l.marks.every((m) => m.size <= bright.foot)))(Ladders[ladderOf(g, l)].bright)) : []);
  return of(a).some((l) => of(b).some((k) => ladderOf(a, l) === ladderOf(b, k) && Math.abs(l.x - k.x) < 0.03));
};
function ready(g) { // gives the message about it, or null if there was nothing to do
  if (!g || g.done || g.lanes.length) return null;
  const said = prepare(g); settle(g); g.done = true; if (said[1]?.n) said[1].n = g.lanes.length;
  const both = g.two && !g.picked && !g.chosen ? twoLadders(g) : 0;
  if (g.two && (!g.tone.dark || both || wellsOf(g).clear) && !g.picked) { // a clear second row; one click makes it one row again
    const was = now, old = structuredClone(g), gels = [...S.gels], id = nextId, { clear } = wellsOf(g), seen = Wells.both(wellsOf(g), () => Calc.wellRows(baseOf(g), g.tone.dark), g.tone.dark);
    splitRows(g); now = was;
    const pair = S.gels.filter((k) => k.pair === old.id);
    if (!g.tone.dark && clear || both || seen || sameLadder(...pair)) { settle(S.gels.find((k) => k.id === old.id)); rowsOfGel(gel()).forEach((k) => { maybeLadder(k); likelyFirst(k); inFrames(k); secondLadder(k); }); return ['rowsFound']; }
    S.gels = gels; Object.assign(g, old); photos.delete(id); nextId = id; // not certain: the user decides
  }
  maybeLadder(g); likelyFirst(g); inFrames(g); secondLadder(g);
  return said;
}

// ---------- what does not fit the expectation ----------
const bandSay = (g, list) => list.map((b) => (b.size ? `${sizeWords(g, b.size)} ${g.unit}` : t('sizeUnknown'))).join(', ');
function oddOf(g, l, bands = foundIn(g, l)) { // { text, word, bands } or null
  const role = roleOf(l); if (l.ladder || !l.show || role === 'uncut') return null;
  const want = wantsOf(g, l), one = (key, word, list, size) => ({ text: t('odd_' + key, { size }), word: t(word), bands: list });
  if (!want.length) return role === 'neg' && bands.length ? one('neg', 'extraBand', bands, bandSay(g, bands)) : role === 'empty' && bands.length ? one('spill', 'extraBand', bands, bandSay(g, bands)) : role === 'pos' && !bands.length ? one('empty', 'noBand', []) : null;
  if (!laddersOf(g).length) return null;
  const none = want.filter((x) => !bands.some((b) => nearTo(b.size, x))), extra = g.kind === 'dna' ? bands.filter((b) => !want.some((x) => nearTo(b.size, x))) : []; // a protein sample nearly always has more bands
  if (!none.length && !extra.length) return null;
  const texts = [...(none.length ? [t('odd_none', { size: none.map((x) => `${show(g, x)} ${g.unit}`).join(', ') })] : []), ...(extra.length ? [t('odd_extra', { size: bandSay(g, extra) })] : [])];
  return { text: texts.join(' '), word: t(none.length ? 'noBand' : 'extraBand'), bands: extra };
}
const awayText = (g) => { // the lanes and bands outside the crop
  const { rows } = unitOf(g), lanes = rows.flatMap((k) => k.away ?? []), bands = rows.reduce((n, k) => n + k.lanes.reduce((m, l) => m + (l.off?.length ?? 0), 0), 0), names = lanes.filter((l) => l.name).map((l) => Figure.plain(l.name));
  return [...(lanes.length ? [lanes.length === 1 && names.length ? t('awayLane', { name: names[0] }) : t('awayLanes', { n: lanes.length })] : []), ...(bands ? [t('awayBands', { n: bands })] : [])].join(', ');
};

// The lowest four bands also fit the smallest sizes of this ladder: then the user is asked, and nothing changes by itself.
const lowFour = (g, l) => (ladderOf(g, l) === 'neb1k' ? Calc.four(Calc.fine(lineOf(g, l), Calc.K.least), sizesOf(g, l), l.marks) : null);

// ---------- the checks before saving ----------
// A check is done once the user has confirmed exactly what stood there then: seen holds short descriptions of it. A change asks again.
function checksOf(first) {
  const { rows, quad, split } = unitOf(first), name = t('chk_gel', { letter: letterOf(first) }), out = [];
  const add = (g, key, sig, where, text, lane = null, never = false) => { const done = !never && g.seen.includes(sig), same = out.find((c) => c.text === text); if (same) { same.also.push({ g, sig }); same.done &&= done; } else out.push({ g, key, sig, where, text, lane, done, also: [{ g, sig }] }); };
  for (const g of rows) if (g.two) add(g, 'rows', '', 'photo', t('chk_rows', { gel: name }), null, true); else if (g.unsure || !g.lanes.length) add(g, 'lanes', `lanes ${g.lanes.length}`, 'gel', t('chk_lanes', { gel: name, n: g.lanes.length }));
  add(first, 'crop', `crop ${quad.flat().map((v) => Math.round(v))} ${split === null ? '' : split.toFixed(3)}`, 'photo', t('chk_crop', { gel: name }));
  for (const g of rows) {
    const lanes = natural(g).filter((l) => l.ladder), sized = laddersOf(g);
    if (!g.lanes.length || g.two) continue;
    if (!lanes.length) add(g, 'noLadder', 'noLadder', 'gel', t('chk_noLadder', { gel: name }));
    else if (g.others.length || !sized.length) add(g, 'which', `which ${ladderOf(g, lanes[0])}`, 'gel', t('chk_which', { gel: name }), lanes[0], g.others.length > 0);
    else add(g, 'ladder', `ladder ${lanes.map((l) => `${spotOf(g, l)} ${ladderName(g, l)} ${l.marks.map((m) => m.size ?? '?')}`).join('; ')}`, 'gel', t('chk_ladder', { gel: name, name: [...new Set(lanes.map((l) => ladderName(g, l)))].join(', ') }), lanes[0]);
    if (!g.others.length) for (const l of lanes) if (lowFour(g, l)) add(g, 'foot', `foot ${spotOf(g, l)}`, 'gel', t('chk_foot', { gel: name, n: labelOf(g, l) }), l);
    for (const l of natural(g)) { const odd = oddOf(g, l); if (odd) add(g, 'lane', `lane ${spotOf(g, l)} ${roleOf(l)} ${wantsOf(g, l)} ${odd.text}`, 'gel', t('chk_lane', { gel: name, n: numberOf(g, l), text: odd.text[0].toLowerCase() + odd.text.slice(1).replace(/\.$/, '') }), l); }
  }
  return out;
}
const checks = () => units().flatMap(checksOf), leftChecks = () => checks().filter((c) => !c.done);
const mark = (c) => { for (const { g, sig } of c.also) g.seen = [...g.seen.filter((s) => s !== sig), sig].slice(-100); };
const confirmed = (c) => change(() => mark(c));
const askAgain = (c) => change(() => { for (const { g, sig } of c.also) g.seen = g.seen.filter((s) => s !== sig); });
function goCheck(c) { now = c.g.id; lanePick = c.lane ? natural(c.g).indexOf(c.lane) : null; bandPick = null; go(c.where); const box = document.querySelector('#panel .ask'); box?.scrollIntoView({ block: 'nearest' }); box?.querySelector('button')?.focus({ preventScroll: true }); }
function leftPanel() {
  const list = leftChecks();
  $('left').replaceChildren(el('p', { className: 'dim', role: 'status' }, list.length > 1 ? t('left_n', { n: list.length }) : t(list.length ? 'left_1' : 'left_0')), list.length ? link(list[0].text, () => goCheck(list[0])) : link(t('toFigure'), () => go('paper')));
}
const askBox = (text, ...kids) => el('div', { className: 'ask' }, ...[text].flat().map((s) => el('p', {}, s)), ...kids);
const toldBox = (text, c) => el('div', { className: 'told' }, el('p', {}, text), link(t('checkAgain'), () => askAgain(c)));

// ---------- the bar at the top ----------
function barPanel() {
  const any = S.gels.length > 0, g = gel(), main = home ? '' : MAIN.includes(step) ? step : cameFrom, dark = matchMedia('(prefers-color-scheme: dark)').matches, black = $('theme').value === 'system' ? dark : $('theme').value === 'dark';
  $('tabs').hidden = !any; $('gelTabs').hidden = !any || home || view() === 'figure';
  $('tabs').replaceChildren(...MAIN.map((s) => { const b = el('button', { type: 'button', id: 'step-' + s, onclick: () => { home = false; go(s); } }, t(MAIN_NAMES[s])); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', s === main); return b; }));
  $('gelTabs').replaceChildren(...units().map((k) => { const name = Figure.plain(k.title) || k.name.replace(/\.[a-z0-9]{2,5}$/i, ''), b = el('button', { type: 'button', title: k.name, onclick: () => { now = k.id; lanePick = bandPick = null; go(step); } }, `${letterOf(k)} ${name.length > 24 ? name.slice(0, 23) + '…' : name}`); b.setAttribute('aria-current', rowsOfGel(k).includes(g)); return b; }), el('button', { type: 'button', id: 'addGel', onclick: () => $('files').click() }, t('addGel')));
  $('backdrop').textContent = t(black ? 'whiteSide' : 'blackSide'); $('backdrop').onclick = () => { $('theme').value = black ? 'light' : 'dark'; $('theme').onchange(); render(); };
  $('hidePanel').hidden = !any || home; $('hidePanel').textContent = t(bare ? 'showPanel' : 'hidePanel'); document.body.classList.toggle('bareView', bare && any && !home);
  for (const [id, key] of [['undo', 'undo'], ['redo', 'redo']]) { $(id).title = t(key); $(id).setAttribute('aria-label', t(key)); }
}
$('home').onclick = () => { home = !home && S.gels.length > 0; render(); };
$('hidePanel').onclick = () => { bare = !bare; render(); };

// ---------- Lanes: the gel with everything around it ----------
const wideText = (s, px, bold) => { probe.font = `${bold ? '700 ' : ''}${px}px B612, "Segoe UI", Arial, sans-serif`; return probe.measureText(s).width; };
const typedName = (l) => (l.ladder && l.name === 'M' ? '' : l.name); // M is given by the program; with two kinds of ladder it is M1 and M2
const SIDE = 64, MOST = 6; // room for the scale, and how many sizes stand under a lane at most
function footOf(g, l, sized) {
  if (l.ladder || !l.show) return { lines: [], odd: null };
  const bands = foundIn(g, l), odd = oddOf(g, l, bands), all = !bands.length ? [t('noneFound')] : sized ? bands.map((b) => (b.mark?.form ? formName(b.mark.form) : sizeWords(g, b.size))) : [];
  return { lines: all.length > MOST ? [...all.slice(0, MOST - 1), `+${all.length - MOST + 1}`] : all, odd, bands };
}
function gelPlan(rows) { // how large the gel can be with the names, the sizes and the panel beside it. The shape is always that of the crop.
  const phone = isPhone(), room = Math.max(200, $('work').clientWidth - (phone || bare ? 0 : 276) - SIDE), shapes = rows.map((g) => { const [w, h] = Calc.frameSize(g.quad); return h / w; }), slim = Math.min(1, ...rows.flatMap((g) => { const xs = g.lanes.map((l) => l.x); return xs.map((x) => { const [a, b] = Calc.borders(xs, x); return b - a; }); }));
  const least = Math.max(Math.min(340, room), Math.ceil(25 / slim)), info = rows.map((g) => { const sized = laddersOf(g).length > 0, lanes = natural(g); return { g, lanes, sized, labels: lanes.map((l) => Figure.plain(labelOf(g, l))), feet: lanes.map((l) => footOf(g, l, sized)) }; });
  const long = Math.max(0, ...info.flatMap((r) => r.labels.map((s) => wideText(s, 16, true)))), broad = Math.max(0, ...info.flatMap((r) => r.feet.flatMap((f) => f.lines.map((s) => wideText(s, 13))))), lines = Math.max(0, ...info.flatMap((r) => r.feet.map((f) => f.lines.length))), odd = info.some((r) => r.feet.some((f) => f.odd));
  let px = room, up = false, upFoot = false, nameH = 35, footH = 24;
  for (let i = 0; i < 3; i++) {
    up ||= long + 6 > slim * px; upFoot ||= broad + 4 > slim * px;
    nameH = up ? Math.min(190, Math.round(long) + 20) : 35; footH = 24 + (upFoot ? (lines ? lines * (broad + 6) : 0) : lines * 18) + (odd ? 18 : 0);
    px = phone ? Math.max(room, least) : Math.min(Math.max(room, least), Math.max(least, (innerHeight - $('bar').offsetHeight - 22 - 22 - rows.length * (nameH + footH + 26)) / shapes.reduce((a, b) => a + b, 0)));
  }
  return { room, px: Math.round(px), up, upFoot, nameH, footH, info, shapes, broad };
}
let strips = []; // what was drawn for each row: { g, lanes, feet, names, nums, svg, scale, bars, box, px, h, nameH }
function drawStrips() {
  const plan = gelPlan(rowsOfGel(gel())), { px, nameH, footH, up, upFoot } = plan, put = (e, left, top, width, height) => { Object.assign(e.style, { left: `${left}px`, top: `${top}px`, ...(width === undefined ? {} : { width: `${width}px` }), ...(height === undefined ? {} : { height: `${height}px` }) }); return e; };
  laneNow();
  $('work').style.setProperty('--wide', `${Math.min(plan.room, px) + SIDE}px`);
  const old = strips.map((s) => s.box.scrollLeft);
  strips = plan.info.map(({ g, lanes, labels, feet, sized }, r) => {
    const h = Math.round(px * plan.shapes[r]), b = baseOf(g), canvas = toCanvas(el('canvas'), Calc.paint(b, g.tone), b.w, b.h), xs = g.lanes.map((l) => l.x), at = lanes.map((l) => { const [a, z] = Calc.borders(xs, l.x); return { x: l.x * px, a: a * px, w: (z - a) * px }; });
    canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', `${t('chk_gel', { letter: letterOf(g) })} ${Figure.plain(g.title) || g.name}`);
    const on = put(svg('svg', { class: 'on', viewBox: `0 0 ${px} ${h}`, width: px, height: h }), SIDE, nameH), scale = el('div', {}), bars = el('div', {}), unit = el('span', { className: 'tag' });
    on.addEventListener('click', (e) => clickStrip(r, e));
    const names = lanes.map((l, i) => {
      const own = typedName(l), e = el('input', { type: 'text', value: own, placeholder: labels[i], className: `laneName${up ? ' up' : ''}${l.show ? '' : ' off'}` }), n = numberOf(g, l);
      e.setAttribute('aria-label', t('laneName', { n }));
      if (up) put(e, SIDE + at[i].x + 13, nameH - 8 - 26, nameH - 12); else put(e, SIDE + at[i].a + 1, 4, at[i].w - 2);
      e.onfocus = () => chooseLane(g, i);
      e.onchange = () => { now = g.id; change(() => { l.name = e.value.trim(); }); };
      e.onpaste = (p) => { now = g.id; pasteNames(p, g, lanes, i); };
      e.onkeydown = (k) => { if (k.key === 'Enter') { e.blur(); strips[r]?.names[i + 1]?.focus(); } else if (k.key === 'Escape') { e.value = own; e.blur(); } };
      return e;
    });
    const nums = lanes.map((l, i) => {
      const f = feet[i], e = el('button', { type: 'button', className: `laneFoot${upFoot ? ' up' : ''}`, onclick: () => { chooseLane(g, i); } }, el('b', {}, String(numberOf(g, l))), ...f.lines.map((s, k) => el('span', { className: f.bands?.[k] && f.odd?.bands.some((o) => o.y === f.bands[k].y) && k < f.lines.length ? 'odd' : '' }, s)), ...(f.odd ? [el('span', { className: 'odd', title: f.odd.text }, at[i].w > 82 && !upFoot ? f.odd.word : '!')] : []));
      e.setAttribute('aria-label', `${t('laneNr', { n: numberOf(g, l) })}, ${labels[i]}${f.lines.length ? `: ${f.lines.join(', ')}` : ''}${f.odd ? `. ${f.odd.text}` : ''}`);
      return put(e, SIDE + at[i].a, nameH + h + 5, at[i].w);
    });
    const box = el('div', { className: 'strip' }, put(el('div', { className: 'in' }, put(canvas, SIDE, nameH, px, h), on, bars, put(unit, 0, nameH - 22), scale, put(el('span', { className: 'tag' }, t('unitTag')), 0, nameH + h + 5), ...(feet.some((f) => f.lines.length) && !upFoot ? [put(el('span', { className: 'tag' }, t('foundTag')), 0, nameH + h + 23)] : []), ...names, ...nums), 0, 0, SIDE + px, nameH + h + footH));
    box.style.width = `${Math.min(plan.room, px) + SIDE}px`; box.onscroll = drawLeader;
    return { g, lanes, feet, names, nums, svg: on, scale, unit, bars, box, px, h, nameH, at };
  });
  $('strips').replaceChildren(...strips.map((s) => s.box)); strips.forEach((s, i) => { s.box.scrollLeft = old[i] ?? 0; });
  markLane();
}
function laneNow() { // the chosen lane; the first time the first one that needs attention
  const g = gel(), all = natural(g); if (!all.length) return null;
  if (lanePick === null || lanePick >= all.length) { const c = leftChecks().find((k) => k.g === g && k.lane); lanePick = c ? all.indexOf(c.lane) : Math.max(0, all.findIndex((l) => !l.ladder)); }
  return all[lanePick];
}
function chooseLane(g, i, band = null) {
  if (now === g.id && lanePick === i && bandPick === band) return;
  now = g.id; lanePick = i; bandPick = band; adding = false; lanePanel(g); markLane(); leftPanel();
}
// The chosen lane, the ticks beside the bands and the scale. The names are not drawn again, so that typing goes on.
function markLane() {
  for (const s of strips) {
    const mine = s.g.id === now, { px, h, nameH } = s, line = (x1, x2, y, c) => svg('line', { x1: x1.toFixed(1), x2: x2.toFixed(1), y1: y.toFixed(1), y2: y.toFixed(1), class: c }), kids = [], own = mine ? s.lanes[lanePick] : null, picked = mine && bandPick !== null ? s.feet[lanePick]?.bands?.find((b) => Math.abs(b.y - bandPick) < 0.002) : null;
    s.names.forEach((e, i) => e.classList.toggle('now', mine && i === lanePick)); s.nums.forEach((e, i) => { e.classList.toggle('now', mine && i === lanePick); e.setAttribute('aria-pressed', mine && i === lanePick); });
    s.feet.forEach((f, i) => { const { a, w } = s.at[i]; for (const b of f.bands ?? []) { const c = `tick${f.odd?.bands.some((o) => o.y === b.y) ? ' odd' : ''}`; kids.push(line(a + w * 0.01, a + w * 0.08, b.y * h, c), line(a + w * 0.92, a + w * 0.99, b.y * h, c)); } });
    if (own?.ladder && bandPick !== null) { const { a, w } = s.at[lanePick], y = bandPick * h; kids.push(line(a + w * 0.01, a + w * 0.12, y, 'tick'), line(a + w * 0.88, a + w * 0.99, y, 'tick')); } // the band of the ladder that was clicked
    if (picked) kids.push(line(0, s.at[lanePick].a, picked.y * h, 'reach'));
    kids.push(svg('rect', { x: 0, y: 0, width: px, height: h, class: 'hit' })); s.svg.replaceChildren(...kids);
    const sized = laddersOf(s.g), ladder = sized.includes(own) ? own : natural(s.g).find((l) => sized.includes(l)), labels = []; let last = -99;
    if (ladder) for (const m of [...ladder.marks].filter((k) => k.size).sort((a, b) => a.y - b.y)) { const y = m.y * h; if (y - last < 14 || picked && Math.abs(y - picked.y * h) < 16) continue; last = y; labels.push([y, show(s.g, m.size)]); }
    s.unit.textContent = ladder ? `${ladderSets(s.g).length > 1 ? `${numberOf(s.g, ladder)}, ` : ''}${s.g.unit}` : ''; // the scale of the chosen ladder, else of the first
    const text = ([y, words], bold) => { const e = el('span', { className: 'scale' }, words); e.style.top = `${nameH + y - 8}px`; if (bold) e.style.fontWeight = 700; return e; };
    s.scale.replaceChildren(...labels.map((k) => text(k)), ...(picked?.size ? [text([picked.y * h, sizeWords(s.g, picked.size)], true)] : []));
    const bar = (top) => { const e = el('i', { className: 'barAt' }), k = s.at[lanePick]; Object.assign(e.style, { left: `${SIDE + k.a}px`, width: `${k.w}px`, top: `${top}px` }); return e; };
    s.bars.replaceChildren(...(mine && s.at[lanePick] ? [bar(nameH - 3), bar(nameH + h)] : []));
    if (mine && s.at[lanePick]) { const k = s.at[lanePick], room = s.box.clientWidth; if (SIDE + k.a < s.box.scrollLeft + SIDE) s.box.scrollLeft = k.a - 10; else if (SIDE + k.a + k.w > s.box.scrollLeft + room) s.box.scrollLeft = SIDE + k.a + k.w - room + 10; }
  }
  drawLeader();
}
// A thin line from the chosen lane to its name in the panel.
function drawLeader() {
  const path = $('leader').firstElementChild, s = strips.find((k) => k.g.id === now), title = document.querySelector('#lanePanel .laneTitle'), at = s?.at[lanePick];
  if (!at || !title || bare || isPhone()) { path.setAttribute('d', ''); return; }
  const base = $('gelView').getBoundingClientRect(), box = s.box.getBoundingClientRect(), goal = title.getBoundingClientRect(), x = box.left - base.left + SIDE + at.x - s.box.scrollLeft, top = box.top - base.top, y = goal.top + goal.height / 2 - base.top, end = goal.left - base.left - 5, high = strips.indexOf(s) ? top - 6 : Math.min(y, top - 6);
  path.setAttribute('d', x < box.left - base.left + 20 || x > box.right - base.left ? '' : `M${x.toFixed(1)} ${(top + 3).toFixed(1)}V${high.toFixed(1)}H${(end - 8).toFixed(1)}V${y.toFixed(1)}H${end.toFixed(1)}`);
}
function clickStrip(r, e) {
  const s = strips[r], b = s.svg.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, i = s.at.findIndex((k) => x >= k.a && x < k.a + k.w);
  if (i < 0) return;
  if (adding && s.g.id === now && i === lanePick) { adding = false; addSeen(s.g, s.lanes[i], y / s.h); return; }
  const near = (s.feet[i].bands ?? []).filter((k) => Math.abs(k.y * s.h - y) < 9).sort((p, q) => Math.abs(p.y * s.h - y) - Math.abs(q.y * s.h - y))[0];
  const l = s.lanes[i], known = l.ladder ? [...l.marks, ...Calc.fine(lineOf(s.g, l))].filter((k) => Math.abs(k.y * s.h - y) < 9).sort((p, q) => Math.abs(p.y * s.h - y) - Math.abs(q.y * s.h - y))[0] : null;
  chooseLane(s.g, i, (near ?? known)?.y ?? null);
}

// ---------- the bands of a lane, corrected by hand ----------
const sameBand = (a, b) => Math.abs(a - b) < 0.012;
function setList(l, key, list) { if (list.length) l[key] = list; else delete l[key]; }
function addSeen(g, l, y) {
  const at = Calc.snap(lineOf(g, l), y);
  change(() => { if (foundIn(g, l).some((b) => sameBand(b.y, at))) return; setList(l, 'not', (l.not ?? []).filter((k) => !sameBand(k, at))); if (l.marks.length) l.marks.push({ y: at }); else if (!foundIn(g, l).some((b) => sameBand(b.y, at))) l.more = [...l.more ?? [], at]; bandPick = at; });
}
function dropSeen(g, l, b) {
  change(() => {
    if (b.mark) { l.marks.splice(l.marks.findIndex((m) => m.y === b.mark.y), 1); if (!l.marks.length) setList(l, 'not', foundIn(g, l).map((k) => k.y)); } // else the program would put its own bands in their place
    else if ((l.more ?? []).some((y) => sameBand(y, b.y))) setList(l, 'more', l.more.filter((y) => !sameBand(y, b.y)));
    else l.not = [...l.not ?? [], b.y];
    bandPick = null;
  });
}
function expectBand(g, l, b) { change(() => { const k = g.unit === 'kb' ? 1000 : 1, list = [...wantsOf(g, l), Calc.round(b.size.size)].sort((p, q) => q - p); l.expect = list.map((x) => num(x / k, 2).replace(/[.\s](?=\d{3}\b)/g, '')).join(' '); }); }

// ---------- the panel beside the lanes ----------
function countField(g) { const e = el('input', { type: 'number', min: 1, max: 60, value: g.lanes.length || '' }); e.setAttribute('aria-label', t('laneCount')); e.onchange = () => { const n = Math.round(Number(e.value)); if (n >= 1 && n <= 60) change(() => relane(g, n)); else render(); }; return e; }
function lanePanel(g) {
  const l = laneNow(), list = checksOf(rowsOfGel(g)[0]), kids = [], of = (key, lane) => list.find((c) => c.key === key && c.also.some((a) => a.g === g) && (!lane || c.lane === lane));
  const lanes = of('lanes');
  if (lanes && !lanes.done) kids.push(askBox(g.lanes.length ? t('lanesAsk', { n: g.lanes.length }) : t('lanesAskNone'), el('div', { className: 'row' }, countField(g), ...(g.lanes.length ? [link(t('lanesRight'), () => change(() => { mark(lanes); settle(g); }), 'act')] : [link(t('noLanesYes'), () => confirmed(lanes), '')]))));
  if (l) {
    const n = numberOf(g, l), role = roleOf(l), name = el('input', { type: 'text', value: typedName(l), placeholder: labelOf(g, l) }); name.setAttribute('aria-label', t('laneName', { n })); name.onchange = () => change(() => { l.name = name.value.trim(); });
    const group = el('div', {}, ...['ladder', 'sample', 'pos', 'neg', 'empty', ...(['own', 'uncut'].includes(role) ? [role] : [])].map((r) => { const e = el('input', { type: 'radio', name: 'contents', checked: r === role }); e.onchange = () => change(() => setRole(g, l, r)); return el('label', { className: 'check' }, e, el('span', {}, t('role_' + r))); })), head = el('h3', { id: 'contentsName' }, t('contents'));
    group.setAttribute('role', 'radiogroup'); group.setAttribute('aria-labelledby', 'contentsName');
    kids.push(el('div', { className: 'laneTitle' }, el('span', {}, t('laneNr', { n })), name), head, group, ...(l.ladder ? ladderPart(g, l, of) : bandPart(g, l)));
    if (!l.ladder) { const c = list.find((k) => k.key === 'lane' && k.lane === l), odd = oddOf(g, l); if (c) kids.push(c.done ? toldBox(odd.text + ' ' + t('laneTold'), c) : askBox(odd.text, link(t('keepResult'), () => confirmed(c), 'act'))); }
    const none = of('noLadder'); if (none && !l.ladder) kids.push(none.done ? toldBox(t('chk_noLadder', { gel: t('chk_gel', { letter: letterOf(g) }) }) + '.', none) : askBox(t('noLadderAsk'), link(t('noLadderYes'), () => confirmed(none), '')));
    const shown = el('input', { type: 'checkbox', checked: l.show }); shown.onchange = () => change(() => { l.show = shown.checked; });
    kids.push(el('label', { className: 'check' }, shown, el('span', {}, t('inFigure'))));
  }
  kids.push(el('div', { className: 'links' }, ...(l ? [link(t('fillAll'), () => openTool('fill'))] : []), link(t('lanesWrong'), () => openTool('lanes'))));
  $('lanePanel').replaceChildren(...kids);
}
function bandPart(g, l) {
  const out = [el('h3', {}, t('bandsHead'))], role = roleOf(l), bands = foundIn(g, l), want = wantsOf(g, l), sized = laddersOf(g).length > 0;
  if (!['empty', 'uncut'].includes(role)) {
    const e = el('input', { type: 'text', value: l.expect ?? '', placeholder: role === 'neg' ? '' : g.expect, inputMode: 'decimal' }); e.setAttribute('aria-label', t('expectedIn', { unit: g.unit })); e.onchange = () => change(() => { l.expect = e.value.trim(); });
    out.push(el('label', { className: 'sideField' }, el('span', {}, t('expectedIn', { unit: g.unit })), e));
    if (l.expect && l.expect !== g.expect && role === 'sample') out.push(link(t('expectAll'), () => change(() => { g.expect = l.expect; l.expect = ''; })));
  }
  if (bands.length) out.push(el('ul', { className: 'bandList' }, ...bands.map((b, i) => {
    const hit = want.some((x) => nearTo(b.size, x)), now_ = bandPick !== null && Math.abs(b.y - bandPick) < 0.002, words = b.size ? `${bandWords(g, l, b)}${b.mark?.form ? '' : ` ${g.unit}`}` : `${i + 1}`, status = want.length && sized && role !== 'uncut' ? (hit ? 'isExpected' : 'notExpected') : b.size || b.mark?.form ? '' : 'bandNoSize';
    const e = el('button', { type: 'button', onclick: () => { bandPick = now_ ? null : b.y; adding = false; lanePanel(g); markLane(); $('lanePanel').querySelectorAll('.bandList > li')[i]?.firstElementChild.focus(); } }, el('span', {}, words), el('span', { className: status === 'notExpected' && g.kind === 'dna' ? 'warn' : 'dim' }, status ? t(status) : '')); e.setAttribute('aria-expanded', now_);
    return el('li', {}, e, ...(now_ ? [el('div', { className: 'more' }, ...(!hit && b.size && !b.size.limit && !['neg', 'empty', 'uncut'].includes(role) ? [link(t('expectIt'), () => expectBand(g, l, b))] : []), link(t('notBand'), () => dropSeen(g, l, b)))] : []));
  }))); else out.push(el('p', { className: 'dim' }, t('nothingSeen')));
  out.push(adding ? el('p', { role: 'status' }, t('addBandNow')) : link(t('addBand'), () => { adding = true; lanePanel(g); }));
  return out;
}
// The user says which size a band of the ladder is. Once two bands have one, the program fills in the others; after that only this band changes.
// keyBands: the sizes that must be among the two before the program dares to fill in the rest. Measured on real gels: with other bands of a 100 bp or 1 kb ladder too many sizes end up one band off.
const brightOf = (g, l) => Ladders[ladderOf(g, l)]?.bright ?? [], keyBands = (bright) => (bright.over ? [bright.over, 1000] : bright.main ? [bright.main] : []);
const enough = (marks, bright) => marks.length > 1 && keyBands(bright).every((v) => marks.some((m) => m.size === v));
const outOfOrder = (l, y, size) => l.marks.some((m) => m.size && Math.abs(m.y - y) >= 0.004 && m.size !== size && (m.size > size) !== (m.y < y));
function sizeBand(g, l, y, size) {
  const same = (m) => Math.abs(m.y - y) < 0.004, had = l.marks.filter((m) => m.size), rest = had.filter((m) => !same(m) && m.size !== size), bright = brightOf(g, l), keys = keyBands(bright), before = (a, b) => a.y - b.y;
  if (size && outOfOrder(l, y, size)) { say('sizeOrder'); lanePanel(g); return; }
  const all = [...rest, ...(size ? [{ y, size }] : [])].sort(before); let more = [];
  if (size && had.length < 3 && !enough(had, bright) && enough(all, bright)) {
    const first = all.find((m) => m.size === keys[0]) ?? all[0], two = [first, all.find((m) => m.size === keys[1]) ?? all.findLast((m) => m !== first)];
    more = Calc.byTwo(Calc.fine(lineOf(g, l), Calc.K.faintest), sizesOf(g, l), two.map((m) => ({ y: m.y, size: m.size })), Calc.CURVE[g.kind]).filter((h) => !(bright.over && h.size > 1000) && all.every((m) => m.size !== h.size && Math.abs(m.y - h.y) > 0.002 && (m.size > h.size) === (m.y < h.y))); // above 1000 the bands of a 100 bp ladder are too often one off
  }
  if (message?.[0] === 'sizeOrder') say();
  change(() => { l.marks = [...all, ...more].sort(before); });
}
const LISTED = 16; // with more sizes than this the figures would make the panel longer than the gel: a list
function sizePart(g, l) {
  const sizes = sizesOf(g, l), known = l.marks.filter((m) => m.size); if (sizes.length < 2 || g.others.length) return [];
  const bright = brightOf(g, l), keys = keyBands(bright), unit = (v) => `${show(g, v)} ${g.unit}`, first = keys[0] ?? (g.kind === 'protein' ? sizes[0] : bright.length === 1 ? bright[0] : 0), next = keys.find((v) => !known.some((m) => m.size === v)), top = Math.max(...known.map((m) => m.size)), out = [];
  if (bandPick !== null) {
    const y = bandPick, has = known.find((m) => Math.abs(m.y - y) < 0.004)?.size ?? 0, asked = has ? 0 : !known.length ? first : known.length < 3 && !enough(known, bright) ? next : 0;
    if (sizes.length > LISTED) { const s = el('select', { id: 'bandIs' }, el('option', { value: '' }, t('noSize')), ...sizes.map((v) => el('option', { value: v }, unit(v)))); s.value = has || ''; s.onchange = () => sizeBand(g, l, y, Number(s.value)); out.push(el('label', { className: 'sideField' }, el('span', {}, t('bandIs')), s)); }
    else { // all sizes in sight, from large to small like the ladder itself: one click instead of opening a list
      const pick = (v, text) => { const e = el('button', { type: 'button', value: v, className: v && v === asked ? 'asked' : '', onclick: () => { sizeBand(g, l, y, v); document.querySelector(`#bandIs [value="${v}"]`)?.focus({ preventScroll: true }); } }, text); e.setAttribute('aria-pressed', v === has); if (v) e.setAttribute('aria-label', unit(v)); if (v && outOfOrder(l, y, v)) e.setAttribute('aria-disabled', 'true'); return e; }; // a size in the wrong order stays in its place, and a click on it says why
      const box = el('div', { id: 'bandIs' }, ...sizes.map((v) => pick(v, show(g, v))), pick(0, t('noSize'))); box.setAttribute('role', 'group'); box.setAttribute('aria-labelledby', 'bandIsName');
      out.push(el('p', { id: 'bandIsName' }, `${t('bandIs')} (${g.unit})`), box);
    }
  }
  if (!known.length) out.push(el('p', { role: 'status' }, `${t('sizeFirst')}${first ? ` ${t(g.kind === 'protein' ? 'sizeHigh' : 'sizeBright', { size: unit(first) })}` : ''}`));
  else if (known.length < 3 && !enough(known, bright)) out.push(el('p', { role: 'status' }, next ? t('sizeNext', { size: unit(next) }) : t(keys.length || g.kind === 'protein' ? 'sizeLast' : 'sizeSecond')));
  else if (bandPick === null) out.push(el('p', { className: 'dim' }, `${t('sizeClick')}${top < sizes[0] ? ` ${t('sizeTop', { size: unit(top) })}` : ''}`));
  return out;
}
// The program took the gel for protein, and the user says it is agarose: the same lanes stay the ladder, and the question now names DNA ladders, the ticked ones first.
function toAgarose(g) {
  for (const k of rowsOfGel(g)) { setKind(k, 'dna'); const own = ownLadders('dna'), list = [...new Set([...own, k.ladder, ...Object.keys(laddersFor('dna'))])].slice(0, Calc.clamp(own.length, 2, 4)); Object.assign(k, { chosen: true, picked: false, upside: false, ladder: list[0], others: list.slice(1) }); }
}
function ladderPart(g, l, of) {
  const out = [], ask = of('ladder'), which = of('which'), own = g.lanes.some((k) => k.ladder && k.key), pickIt = (value) => pickLadder(g, value, own ? l : null);
  const s = el('select', {}, ...ladderKinds(g).map(([v, text]) => el('option', { value: v }, text))); s.value = ladderValue(g, ladderOf(g, l)); s.setAttribute('aria-label', t('ladderPick')); s.onchange = () => pickIt(s.value);
  if (which?.done) out.push(toldBox(t('noSizes'), which), el('h3', {}, t('ladderPick')), s);
  else if (which) out.push(askBox(g.upside && !laddersOf(g).length ? t('upside') : t(g.others.length ? 'ladderWhich' : 'noSizes'), ...[...new Set([ladderOf(g, l), ...g.others])].filter((k) => g.others.length && Ladders[k]?.kind === ladderKind(g)).map((k) => link(Ladders[k].name, () => pickIt(k), '')), ...(g.upside ? [link(t('turnOver'), () => $('turnOver').onclick(), '')] : []), ...(g.kind === 'protein' && g.others.length && !g.chosen ? [link(t('isAgarose'), () => change(() => toAgarose(g)), '')] : []), ...(g.others.length ? [] : [link(t('noSizesYes'), () => confirmed(which), '')])), el('h3', {}, t('ladderPick')), s, ...(!['dna', 'protein'].includes(ladderKind(g)) || recall('my-ladders', []).some((k) => Ladders[k]?.kind === ladderKind(g)) ? [] : [link(t('labLadders'), () => openTool('bands', 'myLadders'))]));
  else out.push(s);
  out.push(...sizePart(g, l));
  const low = of('foot', l), four = low && !low.done && lowFour(g, l);
  if (four) { const [a, b, c, d] = four.map((m) => show(g, m.size)); out.push(askBox(t('footAsk', { a, b, c, d: `${d} ${g.unit}` }), link(t('footYes'), () => confirmed(low), ''), link(t('footNo', { a, d }), () => change(() => { l.marks = four; toMiddle(g, l); }), ''))); }
  const sets = ladderSets(g), names = sets.map((k) => (sets.length > 1 ? `${k.mark} ${k.name}` : k.name)).join(', '); // the answer holds for all ladders
  if (ask) out.push(ask.done ? toldBox(t('chk_ladder', { gel: t('chk_gel', { letter: letterOf(g) }), name: names }) + '.', ask) : askBox(t('ladderAsk', { name: names }), link(t('ladderRight'), () => confirmed(ask), 'act')));
  out.push(link(t('ladderMore'), () => openTool('bands')));
  return out;
}

// ---------- Photo: straightening, light and the crop ----------
let asTaken = false;
function photoPanel(g) {
  const deg = Math.round(-slope(g.quad) * 10) / 10 || 0, { tone } = g, pic = picOf(g), raw = (v) => num(pic.lo + v * (pic.hi - pic.lo), pic.hi > 10 ? 0 : 3), base = baseOf(g), lost = Calc.lost(base, tone);
  $('photoAngle').value = deg.toFixed(1); for (const id of ['photoAngle', 'turnUp', 'turnDown', 'photoStraight']) $(id).disabled = g.free;
  $('turnDown').setAttribute('aria-label', t('turnBit', { n: num(-0.1) })); $('turnUp').setAttribute('aria-label', t('turnBit', { n: num(0.1) }));
  $('photoBlack').value = tone.black * 1000; $('photoWhite').value = tone.white * 1000; $('photoBlackOut').textContent = raw(tone.black); $('photoWhiteOut').textContent = raw(tone.white);
  $('photoLost').textContent = t('clipped', { a: percent(lost.black), b: percent(lost.white) }); $('asTaken').checked = asTaken;
  drawHistogram(base, tone, $('photoHist'));
  const { rows } = unitOf(g), first = rows[0], list = checksOf(first), two = list.find((c) => c.key === 'rows'), crop = list.find((c) => c.key === 'crop'), out = [];
  if (two) out.push(askBox(t('rowsAsk'), el('div', { className: 'row' }, link(t('rowsYes'), makeRows, 'act'), link(t('rowsNo'), () => change(() => { g.two = 0; g.single = true; guessLadder(g); settle(g); }), ''))));
  else if (rows.length > 1) out.push(el('p', { className: 'dim' }, t('rowsDone')), link(t('rowsJoin'), () => change(() => joinRows(g))));
  if (!two) {
    const away = awayText(g), cut = rows.flatMap((k) => cutOff(k)).slice(0, 12), says = [...(cut.length ? [t('cropCut', { list: cut.map((c) => t('cropCutOne', { side: t('side_' + c.side), n: c.n })).join('; ') })] : []), ...(away ? [t('cropAway', { list: away })] : [])];
    out.push(crop.done ? toldBox([t('cropTold'), ...says].join(' '), crop) : askBox([...says, t('cropAsk')], link(t(away ? 'cropLeave' : 'cropYes'), () => confirmed(crop), two ? '' : 'act')));
  }
  $('photoAsk').replaceChildren(...out);
}
function makeRows() { const g = gel(); change(() => { splitRows(g); settle(gel()); }); lanePick = null; render(); }
const turnBy = (d) => { const g = gel(); hold(); turnTo(g, Math.round((-slope(unitOf(g).quad) + d) * 10) / 10); turned(g); };
$('turnDown').onclick = () => { turnBy(-0.1); $('turnDown').focus(); }; $('turnUp').onclick = () => { turnBy(0.1); $('turnUp').focus(); };
$('photoAngle').onchange = () => { const g = gel(); hold(); turnTo(g, Number($('photoAngle').value) || 0); turned(g); };
$('photoStraight').onclick = () => $('straighten').onclick();
$('photoAuto').onclick = () => $('auto').onclick();
$('asTaken').onchange = () => { asTaken = $('asTaken').checked; drawStage(); };
for (const [id, key] of [['photoBlack', 'black'], ['photoWhite', 'white']]) {
  $(id).oninput = () => { hold(); const { tone } = gel(), v = Number($(id).value) / 1000; tone.auto = false; if (key === 'black') tone.black = Math.min(v, tone.white - 0.01); else tone.white = Math.max(v, tone.black + 0.01); tie(); photoPanel(gel()); drawStage(); };
  $(id).onchange = () => letGo();
}
let sheetTurn = 0; // how far the photo is turned on the screen, in degrees
function drawPhoto() {
  const g = gel(), v = viewOf(g), small = kept(`whole ${srcKey(g)} ${g.tone.dark} ${g.turn} ${g.flip}`, () => Calc.cut(v, whole(g), PREVIEW)), c = $('photo'), sheet = $('sheet'), stage = $('stage');
  const deep = picOf(g).bits > 8, base = asTaken ? null : kept(`tone ${toneKey(g.tone)} ${srcKey(g)} ${g.turn} ${g.flip}`, () => Calc.base(small, g.tone));
  toCanvas(c, asTaken ? Calc.paint(planesOf(small), deep ? { ...PLAIN, ...Calc.autoLevels(planesOf(small), g.tone.dark) } : PLAIN) : Calc.paint(base, g.tone), small.w, small.h);
  sheetTurn = g.free ? 0 : -slope(unitOf(g).quad);
  const a = Math.abs(sheetTurn) * Math.PI / 180, wide = c.width * Math.cos(a) + c.height * Math.sin(a), tall = c.width * Math.sin(a) + c.height * Math.cos(a), phone = isPhone(), edge = 12, room = $('work').clientWidth - (phone || bare ? 0 : 300) - 2 * edge, k = Math.min(room / wide, phone ? 9 : Math.max(Math.min(620, room) / wide, (innerHeight - $('bar').offsetHeight - 42 - edge) / tall)), w = c.width * k, h = c.height * k;
  Object.assign(stage.style, { width: `${Math.round(wide * k) + 2 * edge}px`, height: `${Math.round(tall * k) + 2 * edge}px` }); $('work').style.setProperty('--wide', `${Math.round(wide * k) + 2 * edge}px`); // the edge is room for the brackets when the crop is the whole photo
  Object.assign(sheet.style, { width: `${w}px`, height: `${h}px`, left: `${(wide * k - w) / 2 + edge}px`, top: `${(tall * k - h) / 2 + edge}px`, transform: sheetTurn ? `rotate(${sheetTurn}deg)` : '' });
  drawOverlay();
}
// The crop on the photo: the line drawn twice so that it shows on light and dark, brackets at the corners and wide invisible places to hold.
function cropOverlay(W, H, s, g) {
  const kids = [], u = drag?.now ?? unitOf(g), k = W / viewOf(g).w, q = u.quad.map(([x, y]) => [x * k, y * k]), line = q.map((p) => p.join(',')).join(' '), toward = (a, b, far) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, r = Math.min(far, d / 3) / d; return [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r]; };
  const grab = (tag, id, label, props) => svg(tag, { ...props, class: 'hold', 'data-h': id, tabindex: 0, role: 'button', 'aria-label': label });
  kids.push(svg('path', { d: `M0 0H${W}V${H}H0Z M${q.map((p) => p.join(' ')).join('L')}Z`, class: 'shade', 'fill-rule': 'evenodd' }), svg('polygon', { points: line, class: 'frame back' }), svg('polygon', { points: line, class: 'frame', 'data-h': 'move' }));
  if (u.split !== null) { const to = Calc.project(q), [a, b] = [to(0, u.split), to(1, u.split)], at = { x1: a[0], y1: a[1], x2: b[0], y2: b[1] }; kids.push(svg('line', { ...at, class: 'fold back' }), svg('line', { ...at, class: 'fold' }), grab('line', 'split', t('splitLine'), at)); }
  if (drag?.id === 'turn') for (const r of [0.25, 0.5, 0.75]) { const to = Calc.project(q), [a, b] = [to(0, r), to(1, r)]; kids.push(svg('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'level' })); }
  if (!g.free) q.forEach((p, i) => { const b = q[(i + 1) % 4]; kids.push(grab('line', 'e' + i, t('edge', { n: i + 1 }), { x1: p[0], y1: p[1], x2: b[0], y2: b[1] })); });
  q.forEach((p, i) => { const a = toward(p, q[(i + 3) % 4], 19 * s), b = toward(p, q[(i + 1) % 4], 19 * s), d = `M${a.join(' ')}L${p.join(' ')}L${b.join(' ')}`; kids.push(svg('path', { d, class: 'corner back' }), svg('path', { d, class: 'corner' }), grab('circle', 'c' + i, t('corner', { n: i + 1 }), { cx: p[0], cy: p[1], r: 18 * s })); });
  return kids;
}

// ---------- Figure: the paper, saving and sketch on it ----------
const SAVE = ['report', 'journal', 'slide', 'paper'], saveKind = () => { const k = recall('save-for', 'report'); return SAVE.includes(k) ? k : 'report'; };
let paperInfo = null; // the last figure on the paper: { f, list }
// The user's own caption holds as long as nothing in the figure changes what it should say.
const captionNow = () => { const auto = captionText(); return S.caption?.auto === auto ? S.caption.text : auto; };
const ownCaption = (text) => change(() => { const auto = captionText(); S.caption = text.trim() && text !== auto ? { auto, text } : null; });
const fitCaption = () => { const e = $('paperCaption'); e.style.height = '0'; e.style.height = `${e.scrollHeight + 2}px`; };
function drawPaper() {
  const f = figureOf(PREVIEW, S.gels, { edit: true }), g = gel(), all = $('work').clientWidth, phone = isPhone(), room = all - (phone || bare ? 0 : 276) - (phone ? 22 : 58), one = units().length === 1, w = Math.max(Math.min(room, 560), Math.min(room, one ? Math.max(560, (innerHeight - 260) * f.w / f.h) : 1340));
  paperInfo = f; $('figure').replaceChildren(); $('paperFigure').innerHTML = f.svg; // made by figure.js, which escapes every text
  const e = $('paperFigure').firstElementChild; e.setAttribute('width', w); e.setAttribute('height', w * f.h / f.w); e.setAttribute('role', 'img'); e.setAttribute('aria-label', t('figure'));
  $('paper').style.width = `${w + (phone ? 22 : 58)}px`; $('work').style.setProperty('--wide', `${w + (phone ? 22 : 58)}px`);
  if (document.activeElement !== $('paperCaption')) $('paperCaption').value = captionNow(); fitCaption();
  $('paperFigure').classList.toggle('pen', !!paperPen);
  finishPanel(g, f.info); // the remarks about the finished figure
}
function paperPanel(g) {
  figurePanel(g);
  const kind = saveKind(), list = checks(), open_ = list.filter((c) => !c.done), v = { w: num(S.fig.width), dpi: S.fig.dpi };
  $('saveFor').replaceChildren(...SAVE.map((k) => { const e = el('input', { type: 'radio', name: 'saveFor', value: k, checked: k === kind }); e.onchange = () => { remember('save-for', k); render(); $('saveFor').querySelector(`[value=${k}]`).focus(); }; return el('label', {}, e, el('span', {}, t('for_' + k)), el('span', {}, t('as_' + k, v))); }));
  $('saveAbout').textContent = t('about_' + kind, v);
  $('paperPens').replaceChildren(...['arrow', 'mark', 'box'].map((k) => { const b = el('button', { type: 'button', onclick: () => { paperPen = paperPen === k ? '' : k; render(); } }, t(k === 'mark' ? 'pen_star' : 'pen_' + k)); b.setAttribute('aria-pressed', paperPen === k); return b; }));
  $('paperPenHint').textContent = paperPen ? t('paperPen_' + paperPen) : ''; $('paperPenHint').hidden = !paperPen;
  $('paperNotes').replaceChildren(...S.gels.flatMap((k) => k.notes.filter((n) => ['arrow', 'mark', 'box'].includes(n.kind)).map((n, i) => el('li', {}, el('span', {}, `${n.kind === 'mark' ? n.text : t('pen_' + n.kind)}${S.gels.length > 1 ? `, ${t('chk_gel', { letter: nameOf(k) })}` : ''}`), link(t('remove'), () => change(() => { k.notes.splice(k.notes.indexOf(n), 1); }))))));
  $('checkList').replaceChildren(...list.map((c) => { const b = el('button', { type: 'button', className: c.done ? 'done' : '', onclick: () => goCheck(c) }, c.text, el('span', { className: 'sr' }, c.done ? ` (${t('yes')})` : ` (${t('no')})`)); return el('li', {}, b); }));
  $('checksLeft').textContent = open_.length ? t(open_.length > 1 ? 'left_n' : 'left_1', { n: open_.length }).replace(/[.!] [^.]*:$/, '.').replace(/:$/, '.') : t('left_0');
  $('saveNow').textContent = open_.length ? t('goNext') : t('save_' + kind); $('saveNow').onclick = open_.length ? () => goCheck(open_[0]) : () => saveFor(kind);
  $('savedAs').textContent = savedName && safe === snapshot() ? t('savedAs', { name: savedName }) : '';
}
function paperSee() { // things to look at; they do not block saving
  const list = figureCheck().filter((r) => !['chkCut', 'chkCutSide', 'chkNoSizes'].includes(r.key)), stands = units().reduce((n, g) => n + rowsOfGel(g).reduce((m, k) => m + remarkGroups(k), 0), 0);
  $('paperSee').replaceChildren(...(stands ? [el('li', {}, link(t(stands > 1 ? 'standsOut' : 'standsOut_1', { n: stands }), () => openTool('remarks')))] : []), ...list.map((r) => el('li', {}, r.to ? link(r.text, () => { cameFrom = 'paper'; goTo(r); }) : el('span', {}, r.text)))); $('paperSeeBox').hidden = !stands && !list.length;
}
const remarkGroups = (g) => new Set(remarks(g, true).map((r) => (r.v.size ? JSON.stringify([r.key, r.v]) : r.key))).size;
async function saveFor(kind) {
  if (kind === 'journal') await saveSheet(); else await saveFigure({ report: 'docx', slide: 'pptx', paper: 'tiff' }[kind]);
  safe = snapshot(); savedName = message?.[1]?.name ?? ''; $('savedAs').textContent = savedName ? t('savedAs', { name: savedName }) : '';
}
$('paperCaption').oninput = fitCaption;
$('paperCaption').onchange = () => ownCaption($('paperCaption').value);
$('moreFormats').onclick = () => openTool('figure');
// From a place on the paper to a place on one of the gels.
function onPaper(e) {
  const box = $('paperFigure').firstElementChild.getBoundingClientRect(), k = paperInfo.w / box.width, X = (e.clientX - box.left) * k, Y = (e.clientY - box.top) * k, i = paperInfo.info.findIndex(({ pic: [x, y, w, h] }) => X >= x - 1 && X <= x + w + 1 && Y >= y - 1 && Y <= y + h + 1); if (i < 0) return null;
  const g = S.gels[i], [x0, y0, w, h] = paperInfo.info[i].pic, pieces = Calc.pieces(g.lanes), share = pieces.reduce((s, p) => s + p.b - p.a, 0), scale = (w - (pieces.length - 1) * Figure.GAP) / share, strips_ = stripsOf(g), high = strips_.length ? strips_ : [{ a: 0, b: 1 }], tall = (h - (high.length - 1) * Figure.GAPY) / high.reduce((s, p) => s + p.b - p.a, 0);
  const find = (list, v, one, gap) => { let at = 0; for (const p of list) { const r = (p.b - p.a) * one; if (v <= at + r + gap / 2 || p === list.at(-1)) return Calc.clamp(p.a + (v - at) / one, p.a, p.b); at += r + gap; } };
  return { g, x: find(pieces, X - x0, scale, Figure.GAP), y: find(high, Y - y0, tall, Figure.GAPY) };
}
let sketch = null;
$('paperFigure').addEventListener('pointerdown', (e) => { if (!paperPen || e.button) return; const p = onPaper(e); if (!p) return; e.preventDefault(); sketch = p; $('paperFigure').setPointerCapture(e.pointerId); });
$('paperFigure').addEventListener('pointerup', (e) => {
  if (!sketch) return; const a = sketch, b = onPaper(e), kind = paperPen, to = b?.g === a.g ? b : a, far = Math.hypot(to.x - a.x, to.y - a.y) > 0.015; sketch = null; if (kind === 'box' && !far) return;
  paperPen = ''; now = a.g.id;
  change(() => { a.g.notes.push(kind === 'mark' ? { kind, x: a.x, y: a.y, x2: a.x, y2: a.y, text: '*' } : kind === 'arrow' && !far ? { kind, x: Math.max(0, a.x - 0.05), y: Math.max(0, a.y - 0.06), x2: a.x, y2: a.y, text: '' } : { kind, x: a.x, y: a.y, x2: to.x, y2: to.y, text: '' }); });
});

// ---------- finding a tool ----------
const act = (id) => () => $(id).click();
const TOOLS = [
  ['toolsPhoto', [['tool_crop', 'crop'], ['tool_kind', 'crop', 'kindDna'], ['tool_free', 'crop', 'free'], ['tool_light', 'light'], ['tool_flat', 'light', 'flat'], ['tool_over', 'light', 'showOver'], ['shotsTitle', 'crop', 'shotsBox']]],
  ['toolsLanes', [['tool_lanes', 'lanes'], ['tool_rows', () => { if (rowsOfGel(gel()).length < 2) makeRows(); go('photo'); }], ['tool_fill', 'fill'], ['perLaneTitle', 'fill', 'perLane'], ['groupsTitle', 'fill', 'groupName'], ['bulkTitle', 'fill', 'bulkFrom'], ['namesTitle', 'fill', 'namesText'], ['assayTitle', 'fill', 'assayText'], ['seriesTitle', 'fill', 'seriesKind'], ['tool_layout', 'fill', 'layoutPick'], ['copyTitle', 'fill', 'copyTo'], ['calcTitle', 'fill', 'calcOut']]],
  ['toolsBands', [['tool_bands', 'bands'], ['myLadders', 'bands', 'myLadders'], ['tool_forms', 'bands', 'type'], ['curveTitle', 'bands', 'curve']]],
  ['toolsCompare', [['remarksTitle', 'remarks'], ['resultTitle', 'remarks', 'results'], ['nextTitle', 'remarks', 'nextList'], ['closeTitle', 'remarks', 'closeUp'], ['faultTitle', 'remarks', 'faultKind'], ['seriesReadTitle', 'remarks', 'seriesRow'], ['profileTitle', 'compare', 'profile'], ['virtualTitle', 'compare', 'virtual'], ['plasmidTitle', 'compare', 'plasmid'], ['classTitle', 'compare', 'classes'], ['treeTitle', 'compare', 'tree'], ['famTitle', 'compare', 'famChild'], ['fergTitle', 'compare', 'fergHere'], ['besideTitle', 'compare', 'beside'], ['meanTitle', 'compare', 'averages']]],
  ['toolsFigure', [['tool_figure', 'figure'], ['tool_marks', 'notes'], ['tool_strip', () => { pen = 'strip'; openTool('notes'); }], ['tool_zoom', () => { pen = 'zoom'; openTool('notes'); }], ['hideTitle', 'figure', 'hideSizes'], ['stylesTitle', 'figure', 'styleList'], ['signsTitle', 'figure', 'signs'], ['tool_save', 'figure', 'savePng'], ['tool_caption', 'figure', 'caption'], ['sheetHead', 'figure', 'sheetPdf'], ['gelsTitle', 'gels']]],
  ['toolsOther', [['tool_open', act('files')], ['folderPick', act('folderFiles')], ['openShelf', act('openShelf')], ['saveProject', () => saveProject(), 'gel'], ['tool_plan', () => { home = true; render(); $('layoutBox').open = true; $('layoutBox').scrollIntoView(); }], ['openGallery', act('openGallery')], ['startTour', act('startTour')], ['startQuiz', act('startQuiz')], ['startRiddle', act('startRiddle')], ['startSim', act('startSim')], ['other', act('lang')], ['tool_system', () => { $('theme').value = 'system'; $('theme').onchange(); render(); }], ['tool_help', act('help')], ['tool_clear', act('clear'), 'gel']]],
];
function toolPanel() {
  const find = $('toolSearch').value.trim().toLowerCase().split(/\s+/).filter(Boolean), any = S.gels.length > 0, groups = [];
  for (const [group, list] of TOOLS) {
    if (!any && group !== 'toolsOther') continue;
    const hits = list.filter(([key, , id]) => (any || id !== 'gel') && (id !== 'layoutPick' || !$('layoutUseRow').hidden) && find.every((w) => `${t(group)} ${t(key)}`.toLowerCase().includes(w)));
    if (hits.length) groups.push(el('h3', {}, t(group)), ...hits.map(([key, to, id]) => el('button', { type: 'button', onclick: () => { closeTools(); if (typeof to === 'function') to(); else openTool(to, id); } }, t(key))));
  }
  $('toolList').replaceChildren(...(groups.length ? groups : [el('p', { className: 'dim' }, t('toolNone'))]));
}
function openTools() { $('tools').hidden = false; $('toolSearch').value = ''; $('toolSearch').placeholder = t('toolSearch'); $('toolSearch').setAttribute('aria-label', t('toolSearch')); toolPanel(); $('toolSearch').focus(); }
function closeTools() { if ($('tools').hidden) return; $('tools').hidden = true; $('findTool').focus(); }
$('findTool').onclick = openTools; $('toolsClose').onclick = closeTools; $('toolSearch').oninput = toolPanel;
$('toolSearch').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('toolList').querySelector('button')?.click(); } };
// Opens a tool, and shows only one part of it if that is what was asked for.
function openTool(to, id = '') { home = false; if (MAIN.includes(step)) cameFrom = step; go(to, id); }
function showPart() {
  document.querySelectorAll('#panel .away').forEach((e) => e.classList.remove('away'));
  $('toolBack').textContent = t('toolBack', { step: t(MAIN_NAMES[cameFrom]).toLowerCase() }); $('toolWhole').hidden = true;
  if (!part) return;
  const e = $(part), box = e.closest('details'); if (!box || box.hidden) return;
  let at = box; while (at.id !== 'panel') { for (const k of at.parentElement.children) if (k !== at && !k.contains($('toolBack'))) k.classList.add('away'); at = at.parentElement; }
  $('toolWhole').hidden = false; $('toolWhole').textContent = t('toolWhole', { step: t(step === 'figure' ? 'figureTool' : step === 'remarks' ? 'remarksTitle' : step).toLowerCase() }); $('toolWhole').classList.remove('away'); $('toolWhole').onclick = () => { part = ''; showPart(); };
}
function toPart() { // once, when the tool opens
  if (!part) return; const e = $(part), box = e.closest('details'); if (box) { box.open = true; render(); } else part = '';
  e.scrollIntoView({ block: 'nearest' }); (e.matches('input, select, button, textarea') ? e : e.querySelector('input, select, button') ?? box?.querySelector('summary'))?.focus({ preventScroll: true });
}
$('toolBack').onclick = () => go(cameFrom);

// ---------- keys ----------
addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if ($('tools').hidden) openTools(); else closeTools(); return; }
  if (e.key === 'Escape') { if (!$('tools').hidden) closeTools(); else if (adding) { adding = false; lanePanel(gel()); } else if (paperPen) { paperPen = ''; render(); } else if (bare) { bare = false; render(); } return; }
  const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!way || step !== 'gel' || home || !gel() || e.altKey || e.ctrlKey || e.metaKey || e.target.matches('input, select, textarea') || !$('tools').hidden) return;
  const r = strips.findIndex((s) => s.g.id === now), to = strips[r + way[1]]; if (!to || lanePick === null) return;
  const i = Calc.clamp(lanePick + way[0], 0, to.lanes.length - 1), foot = document.activeElement.classList?.contains('laneFoot'); e.preventDefault(); chooseLane(to.g, i); if (foot) to.nums[i].focus({ preventScroll: true });
});
addEventListener('focusin', (e) => document.body.classList.toggle('typing', !!e.target.matches?.('input[type=text], input[type=number], textarea'))); addEventListener('focusout', () => document.body.classList.remove('typing'));
addEventListener('load', () => document.fonts?.ready.then(() => { if (step === 'gel' && !home && gel()) drawStrips(); })); // the names were measured with another typeface until then
