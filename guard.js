'use strict';
// The screen of the checks before saving: the finished figure, bands that the crop cuts off, the negative control up close, and photos or lanes that are used twice.
// Loaded before app.js and uses its functions; nothing here runs before app.js is ready. The calculations are in bench.js. All of it only warns: nothing is changed or blocked.

// ---------- bands that lie on the edge of the crop ----------
// The gel a little beyond one side of the frame, as far as the photo goes. Null if there is hardly anything beyond it.
function beyond(g, side) {
  const v = viewOf(g), to = Calc.project(g.quad), corners = (m) => ({ top: [[0, -m], [1, -m], [1, 1], [0, 1]], bottom: [[0, 0], [1, 0], [1, 1 + m], [0, 1 + m]], left: [[-m, 0], [1, 0], [1, 1], [-m, 1]], right: [[0, 0], [1 + m, 0], [1 + m, 1], [0, 1]] })[side].map(([x, y]) => to(x, y)), inside = (q) => q.every(([x, y]) => x >= -0.5 && y >= -0.5 && x <= v.w + 0.5 && y <= v.h + 0.5);
  const m = [0.08, 0.06, 0.04, 0.025, 0.015].find((k) => inside(corners(k))); if (!m) return null;
  return { m, base: Calc.base(Calc.cut(v, corners(m), PREVIEW), g.tone) };
}
const cutOff = (g) => kept(`cut ${toneKey(g.tone)} ${flatKey(g, PREVIEW)} ${g.lanes.map((l) => [l.x, l.show])}`, () => {
  const lanes = natural(g).filter((l) => l.show), xs = g.lanes.map((l) => l.x), out = []; if (!lanes.length) return out;
  const loud = 0.25 * Math.max(...lanes.map((l) => Math.max(0, ...Calc.fine(profileOf(g, l)).map((p) => p.rise)))); if (!(loud > 0)) return out;
  const wide = Calc.at(Calc.sort(xs.map((x) => { const [a, z] = Calc.borders(xs, x); return z - a; })), 0.5), beside = (l) => { const [a, z] = Calc.borders(xs, l.x); return [a, z].filter((x) => x > 0.01 && x < 0.99).map((x) => [x - wide * 0.06, x + wide * 0.06]); };
  for (const side of ['top', 'bottom']) { const b = beyond(g, side); if (b) for (const i of Bench.cutBands(lanes.map((l) => Calc.profile(b.base, g.tone.dark, Calc.borders(xs, l.x))), side === 'top' ? b.m / (1 + b.m) : 1 / (1 + b.m), loud, side === 'top' ? 0.7 : 1, lanes.map((l) => beside(l).map((r) => Calc.profile(b.base, g.tone.dark, r))))) out.push({ side, n: numberOf(g, lanes[i]) }); }
  // The dye front runs on beside the gel too, but it also lies between the lanes, over most of the width. A band does not, unless the lanes touch each other, and then there are more than two. On a protein gel a single line that runs on is nearly always the front or the edge of the gel.
  const order = [...xs].sort((a, b) => a - b), between = order.slice(1).map((x, i) => { const m = (x + order[i]) / 2; return Calc.fine(Calc.profile(baseOf(g), g.tone.dark, [m - wide * 0.06, m + wide * 0.06])); }), across = (y) => between.length > 1 && between.filter((ps) => ps.some((p) => p.rise > loud / 2 && Math.abs(p.y - y) < 0.015)).length > between.length / 2;
  for (const side of ['left', 'right']) { // a band that runs on beyond the side: a lane is cut through
    const b = beyond(g, side); if (!b) continue; const w = Math.min(0.02, b.m) / (1 + b.m), e = side === 'left' ? b.m / (1 + b.m) : 1 / (1 + b.m), peaks = (range) => Calc.fine(Calc.profile(b.base, g.tone.dark, range)).filter((p) => p.rise > loud && p.y > 0.04 && p.y < 0.96), last = side === 'left' ? natural(g)[0] : natural(g).at(-1), own = Calc.fine(profileOf(g, last)).filter((p) => p.rise > loud), [out_, in_] = [peaks(side === 'left' ? [e - w, e] : [e, e + w]), peaks(side === 'left' ? [e, e + w] : [e - w, e])];
    // A ruler or the edge of a tray also runs on, but at other heights than the bands of the lane.
    const on = out_.filter((p) => in_.some((q) => Math.abs(p.y - q.y) < 0.01)), fit = on.filter((p) => own.some((q) => Math.abs(p.y - q.y) < 0.01)), real = fit.length > 2 ? fit : fit.filter((p) => !across(p.y));
    if (real.length > +(g.kind === 'protein') && real.length * 2 > out_.length) out.push({ side, n: numberOf(g, last) });
  }
  return out;
});

// ---------- the same photo or the same lane twice ----------
const frameOn = (g) => { const v = viewOf(g), to = Calc.project(g.quad); return (x, y) => { const [a, b] = to(x, y); return [a / v.w, b / v.h]; }; };
// Lanes of two gels that are the same spot of the same photo: [number in a, number in b].
function samePlaces(a, b) {
  const p = srcOf(a), q = srcOf(b); if (!(p.sha ? p.sha === q.sha && (p.page ?? 0) === (q.page ?? 0) : photos.get(a.id) === photos.get(b.id)) || a.turn !== b.turn || a.flip !== b.flip) return null;
  const to = frameOn(a), v = viewOf(b), back = Calc.project(b.quad).back, xs = natural(b).map((l) => l.x), pitch = xs.length > 1 ? Calc.at(Calc.sort(xs.slice(1).map((x, i) => x - xs[i])), 0.5) : 0.2, out = [];
  for (const l of natural(a).filter((k) => k.show)) { const [x, y] = to(l.x, 0.5), [u, w] = back(x * v.w, y * v.h), k = w > 0 && w < 1 && natural(b).find((m) => m.show && Math.abs(m.x - u) < pitch * 0.3); if (k) out.push([numberOf(a, l), numberOf(b, k)]); }
  return out;
}
// The grain of every lane, for finding copies in other photos. Measured once for each lane and kept.
const grains = new Map(), pairs = new Map(), laneKey = (g, l) => `${flatKey(g, 0)} ${Calc.borders(g.lanes.map((k) => k.x), l.x).map((v) => v.toFixed(3))}`;
function grainOf(g, l) {
  const key = laneKey(g, l); if (grains.has(key)) return grains.get(key);
  const [w, h] = Calc.frameSize(g.quad), flat = flatOf(g, Math.min(6000, Math.round(Math.max(w, h)))), grey = kept(`grey ${flatKey(g, 0)}`, () => Calc.plane(flat, 'grey')), [a, b] = Calc.borders(g.lanes.map((k) => k.x), l.x), x0 = Math.max(0, Math.round(a * flat.w)), x1 = Math.min(flat.w, Math.round(b * flat.w)); if (x1 - x0 < 8) { grains.set(key, null); return null; } const part = new Float32Array((x1 - x0) * flat.h);
  for (let y = 0; y < flat.h; y++) part.set(grey.subarray(y * flat.w + x0, y * flat.w + x1), y * (x1 - x0));
  const v = Bench.grain(part, x1 - x0, flat.h, Math.max(1, Math.round(flat.h / 1100))); grains.set(key, v); return v;
}
let looksFor = '', searched = '';
const otherPhotos = (a, b) => { const p = srcOf(a), q = srcOf(b); return p.sha ? p.sha !== q.sha : photos.get(a.id) !== photos.get(b.id); };
const copyList = () => S.gels.flatMap((a, i) => S.gels.slice(i + 1).filter((b) => otherPhotos(a, b)).flatMap((b) => a.lanes.filter((l) => l.show).flatMap((l) => b.lanes.filter((k) => k.show).map((k) => ({ a, l, b, k, key: `${laneKey(a, l)}|${laneKey(b, k)}` }))))).slice(0, 3000);
// Goes on in the background, a few lanes at a time, and shows the result when it is done.
async function searchCopies() {
  const list = copyList(), want = list.map((p) => p.key).join(); if (want === searched || want === looksFor) return; looksFor = want;
  for (const p of list) { if (pairs.has(p.key)) continue; await new Promise((r) => { setTimeout(r); }); if (looksFor !== want || !S.gels.includes(p.a) || !S.gels.includes(p.b) || !p.a.lanes.includes(p.l) || !p.b.lanes.includes(p.k)) { if (looksFor === want) looksFor = ''; return; } const [u, v] = [grainOf(p.a, p.l), grainOf(p.b, p.k)]; pairs.set(p.key, !!u && !!v && Bench.copied(u, v)); }
  looksFor = ''; searched = want; if (gel() && view() === 'figure') checkPanel_();
}

// ---------- the check of the figure ----------
const SMALLEST = 5; // points; Nature asks for letters of 5 to 7
const names_ = (g) => (S.gels.length > 1 ? `${nameOf(g)}: ` : '');
// Every remark: { text, to: [step, field] }.
function figureCheck() {
  const out = [], add = (g, key, v, to) => out.push({ key, text: (g ? names_(g) : '') + t(key, v), g, to }), f = figureOf(PREVIEW, S.gels, { edit: true }), scene = Office.parts(f.svg.replace(/href="data:[^"]*"/g, 'href=""')), texts = scene.shapes.filter((s) => s.kind === 'text' && s.runs.some((r) => r.text.trim())), small = Math.min(...texts.map((s) => s.size)) / 0.3528;
  if (small < SMALLEST - 0.05) add(null, 'chkSmall', { pt: num(small, 1), least: SMALLEST }, 'font');
  const boxes = texts.map((s) => { const say = s.runs.map((r) => r.text).join(''), w = measure(say, s.size, s.bold), x = s.anchor === 'middle' ? -w / 2 : s.anchor === 'end' ? -w : 0, a = s.turn * Math.PI / 180, at = (u, v) => [s.x + u * Math.cos(a) - v * Math.sin(a), s.y + u * Math.sin(a) + v * Math.cos(a)]; return { say, box: [at(x, -s.size * 0.72), at(x + w, -s.size * 0.72), at(x + w, 0), at(x, 0)] }; }), hit = new Set();
  boxes.forEach((p, i) => boxes.slice(i + 1).forEach((q) => { if (Bench.over(p.box, q.box)) hit.add(`“${p.say}” / “${q.say}”`); }));
  if (hit.size) add(null, 'chkOver', { n: hit.size, list: [...hit].slice(0, 3).join(', ') + (hit.size > 3 ? ' …' : '') }, 'font');
  const out_ = boxes.filter((b) => b.box.some(([x, y]) => x < -0.3 || x > f.w + 0.3 || y < -0.3 || y > f.h + 0.3)); if (out_.length) add(null, 'chkOutside', { list: out_.slice(0, 3).map((b) => `“${b.say}”`).join(', ') }, 'width');
  S.gels.forEach((g, i) => {
    const shown = natural(g).filter((l) => l.show), list = (lanes) => lanes.map((l) => numberOf(g, l)).join(', ');
    if (!laddersOf(g).length) add(g, 'chkNoSizes', {}, 'ladder'); else if (!f.info[i].sized) add(g, 'chkHidden', {}, 'hideSizes');
    const nameless = shown.filter((l) => !l.name.trim() && ['sample', 'own'].includes(roleOf(l))); if (nameless.length) add(g, 'chkNameless', { list: list(nameless) }, 'roles');
    const free = shown.filter((l) => !l.ladder && roleOf(l) !== 'empty'), twice = Bench.same(free.map((l) => (l.name.trim() ? [Figure.plain(l.name), l.group ?? '', ...(l.vals ?? [])].join(' ¦ ') : ''))); for (const k of twice) add(g, 'chkTwice', { name: Figure.plain(free[k[0]].name), list: list(k.map((j) => free[j])) }, 'roles');
    const cut = cutOff(g); for (const side of ['top', 'bottom', 'left', 'right']) { const c = cut.filter((k) => k.side === side); if (c.length) add(g, ['left', 'right'].includes(side) ? 'chkCutSide' : 'chkCut', { side: t('side_' + side), n: c.map((k) => k.n).join(', ') }, 'crop'); }
    const xs = natural(g).filter((l) => l.show).map((l) => l.x), pitch = xs.length > 2 ? Calc.at(Calc.sort(xs.slice(1).map((x, k) => x - xs[k])), 0.5) : 0, close = shown.filter((l, k) => k && l.x - shown[k - 1].x < pitch * 0.35); if (close.length) add(g, 'chkClose', { list: close.map((l) => `${numberOf(g, l) - 1} / ${numberOf(g, l)}`).join(', ') }, 'lanes');
  });
  S.gels.forEach((a, i) => S.gels.slice(i + 1).forEach((b) => { const same = samePlaces(a, b); if (same?.length) add(null, 'chkSame', { a: nameOf(a), b: nameOf(b), list: same.map(([p, q]) => `${letterOf(a)}${p} = ${letterOf(b)}${q}`).join(', ') }, ''); }));
  const copies = copyList().filter((p) => pairs.get(p.key)); if (copies.length) add(null, 'chkCopy', { list: copies.map((p) => `${letterOf(p.a)}${numberOf(p.a, p.l)} / ${letterOf(p.b)}${numberOf(p.b, p.k)}`).join(', ') }, '');
  return out;
}
// Goes to the place where it can be changed.
function goTo(r) {
  if (r.g) now = r.g.id; const where = { crop: 'photo', lanes: 'lanes', ladder: 'bands', roles: 'fill' }[r.to] ?? 'figure'; if (step === where) render(); else go(where);
  const e = r.to === 'roles' ? $('roles').querySelector('input[type=text]') : where !== 'figure' && r.to !== 'ladder' ? null : $(r.to); if (!e) return;
  const box = e.closest('details'); if (box) box.open = true; e.scrollIntoView({ block: 'center' }); (e.matches('select, input') ? e : e.querySelector('input'))?.focus();
}
function checkPanel_() {
  const list = figureCheck();
  $('figureCheck').replaceChildren(...(list.length ? list.map((r) => el('li', {}, el('span', { className: 'warn' }, r.text), ' ', ...(r.to ? [button(t('chkGo'), `${t('chkGo')}: ${r.text}`, () => goTo(r), 'chip')] : []))) : [el('li', { className: 'dim' }, t('chkFine'))]));
  $('figureCheckNote').textContent = t(S.gels.length > 1 ? 'chkNoteMore' : 'chkNote'); if (S.gels.length > 1) setTimeout(searchCopies, 300);
}

// ---------- the negative control up close ----------
// The lane as it is in the figure and once more with its own light: from its darkest to its lightest place. Only on the screen.
function closeUpPanel(g) {
  const lanes = natural(g).filter((l) => l.show && !l.ladder), neg = lanes.filter((l) => l.role === 'neg'), of = neg.length ? neg : lanes; $('closeNone').hidden = !!neg.length; $('closeRow').hidden = of.length < 2; $('closeUp').hidden = !of.length; if (!of.length) return $('closeSay').textContent = '';
  choice('closeLane', laneChoice(g, of), $('closeLane').value); const l = g.lanes[$('closeLane').value], b = baseOf(g), [a, z] = Calc.borders(g.lanes.map((k) => k.x), l.x), x0 = Math.round(a * b.w), w = Math.max(2, Math.round(z * b.w) - x0), cut = { ...b, w, planes: b.planes.map((p) => { const q = new Float32Array(w * b.h); for (let y = 0; y < b.h; y++) q.set(p.subarray(y * b.w + x0, y * b.w + x0 + w), y * w); return q; }) };
  const s = Calc.sample(cut.planes.length > 1 ? cut.planes[1] : cut.planes[0]), lo = Calc.at(s, 0.002), hi = Calc.at(s, 0.998), own = { ...g.tone, black: lo, white: Math.max(hi, lo + 1e-3), gamma: 1 }, H = 340, W = Math.round(Calc.clamp(w / b.h * H, 40, 130)), c = $('closeUp'), p = c.getContext('2d'); c.width = W * 2 + 14; c.height = H;
  [g.tone, own].forEach((tone, i) => p.drawImage(toCanvas(document.createElement('canvas'), Calc.paint(cut, tone), w, b.h), i * (W + 14), 0, W, H)); c.setAttribute('aria-label', t('closeTitle'));
  const wide = wideOf(g), bands = bandsIn(wide, wide.lanes[g.lanes.indexOf(l)], true), clear = bandsIn(wide, wide.lanes[g.lanes.indexOf(l)]), times = (g.tone.white - g.tone.black) / (own.white - own.black);
  $('closeSay').textContent = [t(!bands.length ? 'closeEmpty' : clear.length ? 'closeClear' : 'closeWeak', { list: bands.map((k) => (k.size ? `${sizeWords(g, k.size)} ${g.unit}` : t('sizeUnknown'))).join(', ') }), times > 1.2 ? t('closeTimes', { n: num(times, times < 10 ? 1 : 0) }) : ''].filter(Boolean).join(' ');
}
$('closeLane').onchange = () => closeUpPanel(gel());
