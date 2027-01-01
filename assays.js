'use strict';
// The screen for tests that come back and for reading a gel further: saved tests, series over the lanes, parentage, what can be wrong, the check of the ladder, Ferguson plots and pipetting.
// Loaded before app.js and uses its functions; nothing here runs before app.js is ready. The calculations are in bench.js.
const choice = (id, list, value = '') => options(id, list, list.some(([v]) => String(v) === String(value)) ? value : list[0]?.[0] ?? '');
const laneChoice = (g, lanes = natural(g)) => lanes.map((l) => [g.lanes.indexOf(l), plainOf(g, l) === String(numberOf(g, l)) ? String(numberOf(g, l)) : `${numberOf(g, l)} · ${plainOf(g, l)}`]);

// ---------- saved tests ----------
const assays = () => { const list = recall('assays', []); return Array.isArray(list) ? list.filter((a) => typeof a?.name === 'string' && typeof a.text === 'string' && ['dna', 'protein'].includes(a.kind)).slice(0, 100) : []; };
const targetsOf = (g) => Bench.targets(g.targets, g.kind === 'dna');
// The name of the expected band that this size belongs to.
function targetName(g, bands, b) { const list = targetsOf(g).filter((k) => k.name); if (!list.length || !b.size || b.size.limit) return ''; const inside = bands.filter((k) => k.size && !k.size.limit), hit = Bench.match(inside.map((k) => k.size.size), list.map((k) => k.size)).findIndex((i) => inside[i] === b); return hit < 0 ? '' : list[hit].name; }
function missingNames(g, l, bands) { const list = targetsOf(g).filter((k) => k.name && wantsOf(g, l).some((w) => Math.abs(w - k.size) < 1e-6)); if (!list.length) return []; const m = Bench.match(bands.filter((k) => k.size && !k.size.limit).map((k) => k.size.size), list.map((k) => k.size)); return list.filter((_, i) => m[i] < 0).map((k) => k.name); }
let assayAt = '';
function assayPanel(g) {
  const list = assays().filter((a) => a.kind === g.kind); if (assayAt && !list.some((a) => a.name === assayAt)) assayAt = '';
  options('assayPick', [['', t('assayNew')], ...list.map((a) => [a.name, `${a.name} (${Bench.targets(a.text).length})`])], assayAt);
  $('assayForget').disabled = !assayAt; assaySays();
}
const assaySays = () => { const list = Bench.targets($('assayText').value, gel().kind === 'dna'); $('assaySay').textContent = list.length ? list.map((k) => (k.name ? k.name + ' ' : '') + `${num(k.size, 1)} ${baseUnit(gel())}`).join(', ') : ''; $('assayUse').disabled = !list.length; };
$('assayPick').onchange = () => { assayAt = $('assayPick').value; const a = assays().find((k) => k.kind === gel().kind && k.name === assayAt); $('assayName').value = a?.name ?? ''; $('assayText').value = a?.text ?? ''; assayPanel(gel()); };
$('assayText').oninput = assaySays;
$('assayKeep').onclick = () => { const name = $('assayName').value.trim(), text = $('assayText').value.trim(), { kind } = gel(); if (!name || !Bench.targets(text).length) return say('assayNeeds'); remember('assays', [{ name, text, kind }, ...assays().filter((a) => a.kind !== kind || a.name !== name)]); assayAt = name; assayPanel(gel()); say('assayKept', { name }); };
$('assayForget').onclick = () => { remember('assays', assays().filter((a) => a.kind !== gel().kind || a.name !== assayAt)); assayAt = ''; $('assayName').value = $('assayText').value = ''; assayPanel(gel()); };
$('assayUse').onclick = () => { const g = gel(), text = $('assayText').value.trim(), list = Bench.targets(text, g.kind === 'dna'); if (!list.length) return; change(() => { g.targets = text; g.expect = [...new Set(list.map((k) => k.size))].map((s) => typedSize(g, s)).join(' / '); }); say('assayUsed', { n: list.length }); };
const typedSize = (g, s) => (g.kind === 'protein' ? num(s, 1) : num(g.unit === 'kb' ? s / 1000 : s, 3)).replace(lang === 'nl' ? /\./g : /,/g, '');

// ---------- a series over the lanes ----------
const inSeries = (l) => !l.ladder && !['neg', 'pos', 'empty'].includes(l.role); // controls are not a step of the series
const SERIES = { temp: '°C', even: '', step: '', factor: '', half: '' };
function seriesPanel(g) {
  options('seriesKind', Object.keys(SERIES).map((k) => [k, t('series_' + k)]), $('seriesKind').value || 'temp'); const kind = $('seriesKind').value;
  $('seriesFirst').textContent = t('seriesA_' + kind); $('seriesSecond').textContent = t('seriesB_' + kind); $('seriesNote').hidden = kind !== 'temp';
  $('seriesName').placeholder = t('seriesName_' + kind); [$('seriesFrom').min, $('seriesFrom').max] = [$('seriesTo').min, $('seriesTo').max] = numbersOf(g);
}
$('seriesKind').onchange = () => seriesPanel(gel());
$('seriesDo').onclick = () => {
  const g = gel(), kind = $('seriesKind').value, a = Kit.number($('seriesA').value), b = Kit.number($('seriesB').value), from = Math.round(Number($('seriesFrom').value)), to = Math.round(Number($('seriesTo').value)), name = $('seriesName').value.trim() || t('seriesName_' + kind);
  if (a === null || b === null || !(to > from && between(g, from, to).length) || (kind === 'half' && !(b > 0))) return say('seriesNeeds', { from: numbersOf(g)[0], n: numbersOf(g)[1] });
  const run = between(g, from, to).filter(inSeries), list = Bench.series(kind, a, b, run.length);
  if (!g.rows.includes(name) && g.rows.length >= 8) return say('seriesFull');
  change(() => { let at = g.rows.indexOf(name); if (at < 0) at = g.rows.push(name) - 1; run.forEach((l, i) => { l.vals = Array.from({ length: g.rows.length }, (_, k) => (k === at ? num(list[i], 3) : l.vals?.[k] ?? '')); }); });
  say('seriesDone', { name, n: run.length });
};
// What a row of values says: the last lane in which something is seen, and the lanes with only the expected band.
function seriesRead(g, at) {
  const lanes = resultLanes(g).filter((l) => inSeries(l) && (l.vals?.[at] ?? '') !== '' && Kit.number(l.vals[at]) !== null), sized = laddersOf(g).length > 0, seen = lanes.map((l) => { const bands = foundIn(g, l), want = wantsOf(g, l), sizes = bands.filter((b) => b.size && !b.size.limit).map((b) => b.size.size); return { l, value: l.vals[at], any: want.length && sized ? Bench.match(sizes, want).some((i) => i >= 0) : bands.length > 0, only: want.length > 0 && sized && sizes.length === bands.length && Bench.only(sizes, want), bands }; });
  return { seen, want: seen.some((k) => wantsOf(g, k.l).length) && sized, ...Bench.lastSeen(seen.map((k) => k.any)) };
}
function seriesOut(g) {
  const rows = g.rows.map((name, i) => [i, name || t('rowName', { n: i + 1 })]).filter(([i]) => resultLanes(g).filter((l) => Kit.number(l.vals?.[i] ?? '') !== null).length > 2);
  $('seriesRowBox').hidden = !rows.length; $('seriesNone').hidden = !!rows.length; if (!rows.length) { $('seriesSay').replaceChildren(); return; }
  choice('seriesRow', rows, $('seriesRow').value); const at = Number($('seriesRow').value), { seen, last, gaps, want } = seriesRead(g, at), at_ = (k) => t('seriesLane', { n: numberOf(g, k.l), v: k.value }), only = seen.filter((k) => k.only);
  $('seriesSay').replaceChildren(...[
    last < 0 ? t(want ? 'seriesNothingWant' : 'seriesNothing') : t(want ? 'seriesLastWant' : 'seriesLast', { lane: at_(seen[last]) }), gaps.length ? t('seriesGaps', { list: gaps.map((i) => at_(seen[i])).join(', ') }) : '',
    want ? (only.length ? t('seriesOnly', { list: only.map(at_).join(', ') }) : t('seriesOnlyNone')) : t('seriesNoWant'),
  ].filter(Boolean).map((s) => el('li', {}, s)));
}
$('seriesRow').onchange = () => seriesOut(gel());

// ---------- parentage ----------
function familyPanel(g) {
  const list = compared(), pick = list.map((k, i) => [i, k.name]); for (const [i, id] of ['famChild', 'famMother', 'famMan'].entries()) choice(id, [['', '–'], ...pick], $(id).value || (pick.length > 2 ? i : ''));
  const [child, mother, man] = ['famChild', 'famMother', 'famMan'].map((id) => list[$(id).value]), ready = child && mother && man && new Set([child, mother, man]).size === 3;
  if (!ready || !child.sizes.length) { table('family', []); $('famSay').textContent = t('famNeeds'); return; }
  const r = Bench.family(child.sizes, mother.sizes, man.sizes, room()), size = (s) => show(g, Calc.round(s)), yes = (v) => (v ? '●' : '');
  table('family', [[`${t('colSize')} (${g.unit})`, t('famChild'), t('famMother'), t('famMan')], ...r.rows.map((k) => [size(k.size), yes(k.child), yes(k.mother), yes(k.man)])]);
  $('famSay').textContent = [r.notMother ? t('famMan_', { n: r.notMother, m: r.man.length }) : t('famAllMother'), r.neither.length ? t('famNeither', { list: r.neither.map(size).join(', ') }) : t('famNeitherNone'), [child, mother, man].some((k) => k.out) ? t('famOut') : ''].filter(Boolean).join(' ');
}
for (const id of ['famChild', 'famMother', 'famMan']) $(id).onchange = () => familyPanel(gel());

// ---------- what can be wrong ----------
// Which lanes have which problem, from the expected sizes. For protein: the strongest band that is not where it was expected.
function faultsIn(g) {
  const out = { none: [], wrong: [], extra: [], higher: [], lower: [] }, sized = laddersOf(g).length > 0; let neg = false, pos = null;
  for (const l of resultLanes(g)) {
    if (['uncut', 'empty'].includes(l.role)) continue; const bands = foundIn(g, l), want = wantsOf(g, l), n = numberOf(g, l), good = bands.filter((b) => b.size && !b.size.limit);
    if (l.role === 'neg') { neg ||= bands.length > 0; continue; } if (l.role === 'pos') pos = (pos ?? true) && bands.length > 0;
    if (!bands.length) { out.none.push(String(n)); continue; } if (!want.length || !sized) continue;
    const m = Bench.match(good.map((b) => b.size.size), want);
    if (g.kind === 'protein') { if (want.length === 1 && m[0] < 0 && good.length) { const s = (l.marks.length ? good : [...good].sort((a, b) => b.rise - a.rise))[0].size.size; out[s > want[0] ? 'higher' : 'lower'].push(t('faultShift', { n, a: show(g, Calc.round(s)), b: show(g, want[0]), unit: g.unit })); } }
    else if (m.every((i) => i < 0)) out.wrong.push(String(n)); else if (new Set(m.filter((i) => i >= 0)).size < bands.length) out.extra.push(String(n));
  }
  return { ...out, neg, pos };
}
let faultAt = '';
function faultPanel(g) {
  const f = faultsIn(g), kinds = g.kind === 'protein' ? ['higher', 'lower'] : ['none', 'wrong', 'extra'], first = kinds.find((k) => f[k].length) ?? kinds[0]; if (!kinds.includes(faultAt)) faultAt = '';
  options('faultKind', kinds.map((k) => [k, t('fault_' + k) + (f[k].length ? ` (${t('faultLanes', { list: f[k].map((s) => s.match(/^\d+/)?.[0] ?? s.match(/\d+/)[0]).join(', ') })})` : '')]), faultAt || first);
  const kind = $('faultKind').value, dna = g.kind !== 'protein';
  $('faultFirst').replaceChildren(...[...(dna ? [] : f[kind]), dna && f.neg ? t('faultNeg') : '', dna && kind === 'none' && f.pos === false ? t('faultPosNone') : '', dna && kind === 'none' && f.pos ? t('faultPosGood') : ''].filter(Boolean).map((s) => el('li', {}, s)));
  $('faultList').replaceChildren(el('tr', {}, el('th', {}, t('faultCause')), el('th', {}, t('faultTry'))), ...TEXT[lang].faults[kind].map(([why, how]) => el('tr', {}, el('td', {}, why), el('td', {}, how))));
  const [name, url] = dna ? ADVICE_SOURCES.nebPcr : ADVICE_SOURCES.proteintech; $('faultFrom').replaceChildren(t('sourceOf') + ' ', el('a', { href: url, target: '_blank', rel: 'noreferrer' }, name));
}
$('faultKind').onchange = () => { faultAt = $('faultKind').value; faultPanel(gel()); };
// A band just above the expected one in DNA. Only a remark: it can also be another product.
function heteroRemarks(g, shown, add) {
  if (g.kind !== 'dna' || isRna(g) || ['southern', 'northern'].includes(g.type) || !laddersOf(g).length) return;
  for (const l of shown.filter((k) => !k.ladder && ['sample', 'pos'].includes(roleOf(k)))) { const want = wantsOf(g, l), sizes = want.length ? foundIn(g, l).filter((b) => b.size && !b.size.limit).map((b) => b.size.size) : [], hit = Bench.above(sizes, want); if (hit.length) add('hetero', { n: numberOf(g, l), size: `${hit.map((s) => show(g, Calc.round(s))).join(', ')} ${g.unit}` }, 'hetero'); }
}

// ---------- the check of the ladder ----------
function ladderCheckPanel(g) {
  const c = curveOf(g), method = g.method === 'curve' ? 'curve' : 'line', rows = c ? Bench.ladderCheck(c.lane.marks, method, g.fitFrom, g.fitTo) : [], worst = Math.max(0, ...rows.map((r) => Math.abs(r.off ?? 0)));
  table('ladderOff', rows.length < 3 ? [] : [[`${t('ladder')} (${g.unit})`, `${t('ladderSays_' + method)} (${g.unit})`, t('ladderOff')], ...rows.map((r) => [show(g, r.size), r.says === null ? '–' : show(g, Number(r.says.toPrecision(3))), r.off === null ? '–' : `${r.off < 0 ? '−' : '+'}${num(Math.abs(r.off) * 100, 1)}%`])]);
  rows.forEach((r, i) => { if (r.off !== null && Math.abs(r.off) > 0.1) $('ladderOff').children[i + 1]?.classList.add('warn'); });
  $('ladderOffNote').textContent = rows.length < 3 ? '' : t(worst > 0.1 ? 'ladderOffBig' : 'ladderOffFine', { p: num(worst * 100, 0) });
}

// ---------- Ferguson plot ----------
const fergusonData = () => { const percents = sizeList($('fergPercents').value); return { percents, ...Bench.ferguson(percents, Bench.fergusonText($('fergText').value)) }; };
function fergusonSvg() {
  const d = fergusonData(), list = d.list.filter((p) => p.k !== null); if (d.percents.length < 3 || !list.length) return null;
  const W = 150, H = 85, L = 14, B = 13, T = 5, names = Math.max(...list.map((p) => measure(Figure.plain(p.name), F))) + 4, X0 = Math.min(...d.percents), X1 = Math.max(...d.percents), all = list.flatMap((p) => [...p.points.map((q) => q[1]), p.start - p.k * X0, p.start - p.k * X1]), lo = Math.min(...all) - 0.05, hi = Math.max(...all) + 0.05, X = (v) => L + 3 + (v - X0) / (X1 - X0 || 1) * (W - names - L - 6), Y = (v) => T + (hi - v) / (hi - lo) * (H - B - T), body = [stroke(L, T, L, H - B), stroke(L, H - B, W - names, H - B)];
  for (const v of new Set(d.percents)) body.push(stroke(X(v), H - B, X(v), H - B + 1.2), put(num(v, 1), X(v), H - B + 4.6, 'text-anchor="middle"'));
  const step = hi - lo > 1 ? 0.5 : hi - lo > 0.4 ? 0.2 : 0.1; for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) body.push(stroke(L - 1.2, Y(v), L, Y(v)), put(num(v, 1), L - 2, Y(v) + F * 0.35, 'text-anchor="end"'));
  body.push(put(t('fergX'), (L + W - names) / 2, H - 2, 'text-anchor="middle"'), `<g transform="translate(${F} ${(T + H - B) / 2}) rotate(-90)">${put('log10(100 × Rf)', 0, 0, 'text-anchor="middle"')}</g>`);
  const order = list.map((p, i) => ({ p, i, y: Y(p.start - p.k * X1) })).sort((a, b) => a.y - b.y), at = Figure.spread(order.map((o) => o.y), F * 1.15, T, H - B);
  order.forEach(({ p, i }, k) => { const c = HUES[i % HUES.length]; body.push(stroke(X(X0), Y(p.start - p.k * X0), X(X1), Y(p.start - p.k * X1), `stroke="${c}" stroke-width="0.35"${i >= HUES.length ? ' stroke-dasharray="1.5 1"' : ''}`), ...p.points.map((q) => `<circle cx="${X(q[0]).toFixed(2)}" cy="${Y(q[1]).toFixed(2)}" r="0.9" fill="${c}"/>`), put(Figure.plain(p.name), X(X1) + 2.5, at[k] + F * 0.35, `fill="${c}"`)); });
  return { ...page(W, H, body), ...d };
}
const fergusonRows = (d) => [[t('fergName'), t('fergK'), t('fergStart'), 'R²', `${t('colSize')} (kDa)`], ...d.list.map((p) => [p.name, p.k === null ? '–' : num(p.k, 4), p.k === null ? '–' : num(p.start, 2), p.k === null ? '–' : num(p.r2, 3), p.size ? `${num(p.size, 1)} (${t('fergKnown')})` : p.says ? `≈ ${num(Calc.round(p.says.size), 1)}${p.says.outside ? ` (${t('outside')})` : ''}` : '–'])];
function fergusonPanel(g) {
  $('fergHere').value = g.acryl || ''; const d = fergusonSvg(); drawing('ferguson', d); table('fergTable', d ? fergusonRows(d) : []); $('fergSay').textContent = !d ? t('fergNeeds') : d.line ? t('fergLine', { r: num(d.line.r2, 3) }) : t('fergNoLine');
  for (const id of ['fergPng', 'fergSvg', 'fergCsv']) $(id).disabled = !d;
}
for (const id of ['fergPercents', 'fergText']) $(id).onchange = () => fergusonPanel(gel());
$('fergHere').onchange = () => change(() => { const v = Kit.number($('fergHere').value); gel().acryl = v > 0 && v < 50 ? v : 0; });
$('fergTake').onclick = () => { // every named lane with one measured band, from the gels with a percentage and an Rf
  const gels = S.gels.filter((g) => g.kind === 'protein' && g.acryl && hasRf(g)).sort((a, b) => a.acryl - b.acryl); if (gels.length < 3) return say('fergFew', { n: gels.length });
  const names = new Map(); gels.forEach((g, i) => { for (const l of resultLanes(g)) if (l.name.trim() && l.marks.length === 1) { const n = Figure.plain(l.name).trim().replace(/[;\t]/g, ' '), row = names.get(n) ?? { size: sizeList(l.expect)[0] ?? 0, rf: gels.map(() => null) }; row.rf[i] = awayOf(g, l.marks[0].y); names.set(n, row); } });
  $('fergPercents').value = gels.map((g) => num(g.acryl, 2)).join(' '); $('fergText').value = [...names].map(([n, r]) => `${n}; ${r.size || ''}; ${r.rf.map((v) => (v === null ? '-' : num(v, 3))).join(' ')}`).join('\n'); fergusonPanel(gel()); say('fergTaken', { n: names.size });
};
$('fergPng').onclick = () => savePng(fergusonSvg(), t('fergFile')); $('fergSvg').onclick = () => { const d = fergusonSvg(); if (d) download(fileName(t('fergFile'), 'svg'), d.svg, 'image/svg+xml'); }; $('fergCsv').onclick = () => { const d = fergusonSvg(); if (d) download(fileName(t('fergFile'), 'csv'), Kit.toCsv(fergusonRows(d), lang)); };

// ---------- pipetting ----------
const pipetRows = () => {
  const [ng, total, strength] = ['pipNg', 'pipTotal', 'pipStrength'].map((id) => Kit.number($(id).value)), common = Kit.number($('pipConc').value), r = (v) => num(v, 1), lanes = Sources.layout($('layoutText').value), made = lanes.map((l) => (['ladder', 'empty', 'neg'].includes(l.role) ? null : Bench.volumes({ ng, total, strength, sample: Kit.number(l.conc ?? '') ?? common }))), most = Math.max(0, ...made.map((v) => v?.sample ?? 0)); // the control gets as much as the largest sample
  return [[t('colLane'), t('layoutName'), t('pipSample'), t('pipWater'), t('pipBuffer'), ''], ...lanes.map((l, i) => {
    const head = [String(i + 1), l.name || t('role_empty')]; if (l.role === 'ladder') return [...head, '', '', '', t('pipLadder')]; if (l.role === 'empty') return [...head, '', '', '', ''];
    const v = made[i]; if (l.role === 'neg') { const room = total * (1 - 1 / strength) * 1.1, s = most || room; return [...head, r(s), r(room - s), r(total / strength * 1.1), t('pipNeg')]; }
    return !v ? [...head, '', '', '', t('pipNoConc')] : v.most !== undefined ? [...head, '', '', '', t('pipTooMuch', { ng: num(v.most, 0) })] : [...head, r(v.sample), r(v.water), r(v.buffer), v.small ? t('pipSmall') : ''];
  })];
};
function pipetPanel() { const ok = Kit.number($('pipNg').value) > 0 && Kit.number($('pipTotal').value) > 0 && Kit.number($('pipStrength').value) > 1, lanes = Sources.layout($('layoutText').value).length; table('pipTable', ok && lanes ? pipetRows() : []); $('pipCsv').disabled = !ok || !lanes; }
for (const id of ['pipNg', 'pipTotal', 'pipStrength', 'pipConc']) $(id).oninput = pipetPanel;
$('pipCsv').onclick = () => download(`${safeName($('layoutName').value) || t('pipFile')} ${t('pipFile')}.csv`.replace(`${t('pipFile')} ${t('pipFile')}`, t('pipFile')), Kit.toCsv(pipetRows(), lang), 'text/csv');

// ---------- which panels to draw ----------
function assayPanels(g) {
  if (['lanes', 'fill'].includes(step)) { assayPanel(g); seriesPanel(g); }
  if (['compare', 'remarks'].includes(step)) { if (isOpen('faultList')) faultPanel(g); if (isOpen('seriesSay')) seriesOut(g); if (isOpen('closeUp')) closeUpPanel(g); }
  if (step === 'compare') { if (isOpen('family')) familyPanel(g); if (isOpen('ferguson')) fergusonPanel(g); }
  if (['bands', 'remarks'].includes(step)) ladderCheckPanel(g);
}
for (const id of ['family', 'ferguson', 'faultList', 'seriesSay', 'closeUp']) $(id).closest('details').addEventListener('toggle', (e) => { if (e.target.open && gel()) assayPanels(gel()); });
