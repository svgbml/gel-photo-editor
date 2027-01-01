'use strict';
// The screen for reading a gel: kinds of gel, how a size is calculated, expected sizes from a sequence, and comparing lanes.
// Loaded before app.js and uses its functions; nothing here runs before app.js is ready. The calculations are in read.js.

// ---------- kinds of gel ----------
// kind is what the program looks for (DNA or protein); type is what the user calls it. Agarose and SDS-PAGE have no type of their own.
const TYPES = { agarose: 'dna', rna: 'dna', dnapage: 'dna', southern: 'dna', northern: 'dna', sds: 'protein', native: 'protein', western: 'protein' };
Object.assign(Ladders, {
  ribohigh: { kind: 'rna', name: 'RiboRuler High Range', sizes: [6000, 4000, 3000, 2000, 1500, 1000, 500, 200], bright: [] },
  ribolow: { kind: 'rna', name: 'RiboRuler Low Range', sizes: [1000, 800, 600, 400, 300, 200, 100], bright: [] },
  ssrnalow: { kind: 'rna', name: 'NEB Low Range ssRNA', sizes: [1000, 500, 300, 150, 80, 50], bright: [300] },
});
const typeOf = (g) => g.type || (g.kind === 'dna' ? 'agarose' : 'sds'), isRna = (g) => ['rna', 'northern'].includes(g.type), ladderKind = (g) => (isRna(g) ? 'rna' : g.kind), baseUnit = (g) => (g.kind === 'protein' ? 'kDa' : isRna(g) ? 'nt' : 'bp');
function setType(g, type) {
  const rna = isRna(g);
  if (g.kind !== TYPES[type]) setKind(g, TYPES[type]);
  g.type = ['agarose', 'sds'].includes(type) ? '' : type; g.chosen = true; if (g.kind === 'protein') g.unit = 'kDa'; else setUnit(g, baseUnit(g));
  if (rna === isRna(g)) return;
  g.ladder = isRna(g) ? recall('ladder-rna', 'ribohigh') : recall('ladder-dna', 'gr1k'); g.picked = true; g.others = [];
  for (const l of g.lanes) { l.key = ''; if (l.ladder) l.marks = []; }
  findLadder(g);
}
$('type').onchange = () => change(() => setType(gel(), $('type').value));

// ---------- the size at a place ----------
const sizeAtOf = (g, x, y) => Read.size(laddersOf(g), x, y, { points: g.bend, top: g.top ?? 0, method: g.method, from: g.fitFrom, to: g.fitTo, kind: g.type === 'native' ? '' : g.kind });
const APART = 0.1; // from here on two ladders in one gel disagree too much
const doubtful = (g, s) => g.type === 'native' || s.apart > APART;
// The margin of a size, or null. A protein gel never gets less than the 10% that Bio-Rad mentions.
function marginOf(g, s) {
  if (!s || s.limit || g.type === 'native') return null;
  const each = laddersOf(g).map((l) => Read.spread(l.marks, g.method, g.fitFrom, g.fitTo)).filter((v) => v !== null);
  if (!each.length) return null;
  const v = Math.hypot(Math.max(...each), (s.apart ?? 0) / 2);
  return Read.roughly(Math.max(s.size * Math.max(v, g.kind === 'protein' ? 0.1 : 0), 10 ** (Math.floor(Math.log10(s.size)) - 1) / 2)); // never less than the rounding of the size itself
}
// What stands at a band: the name of a plasmid form or an RNA, or the size.
const formsOf = (g, l) => (l.ladder ? [] : isRna(g) ? ['28S', '18S', '26S', '23S', '16S'] : l.role === 'uncut' ? ['oc', 'lin', 'sc'] : []);
const formName = (f) => (/^\d/.test(f) ? f : t('form_' + f));
function sizeText(g, l, m, unit = false, margin = S.fig.margin) {
  if (m.form) return formName(m.form);
  if (l.role === 'uncut') return '';
  const s = sizeAtOf(g, l.x, m.y), d = margin ? marginOf(g, s) : null;
  return s ? (doubtful(g, s) ? '≈ ' : '') + (s.limit || '') + show(g, s.limit ? s.size : Calc.round(s.size)) + (d ? ` ± ${show(g, d)}` : '') + (unit ? ' ' + g.unit : '') : '?';
}
function sizingPanel(g) {
  options('type', Object.keys(TYPES).map((k) => [k, t('type_' + k)]), typeOf(g));
  $('typeNote').textContent = TEXT[lang]['typeNote_' + typeOf(g)] ?? '';
  options('method', ['near', 'line', 'curve'].map((k) => [k, t('method_' + k)]), g.method);
  $('aimBend').setAttribute('aria-pressed', aim === 'bend'); $('bendClear').disabled = !g.bend.length;
  $('bendNote').textContent = !g.bend.length ? '' : g.bend.length < 3 ? t('bendMore', { n: g.bend.length }) : Read.bend(g.bend) ? t('bendOn', { n: g.bend.length }) : t('bendBad');
  const ladders = laddersOf(g), off = ladders.map((l) => Read.spread(l.marks, g.method, g.fitFrom, g.fitTo)).filter((v) => v !== null), apart = ladders.length < 2 ? [] : Array.from({ length: 41 }, (_, i) => sizeAtOf(g, (Math.min(...ladders.map((l) => l.x)) + Math.max(...ladders.map((l) => l.x))) / 2, i / 40)?.apart).filter((v) => v !== undefined);
  $('marginNote').textContent = [off.length ? t('marginNote', { p: num(Math.max(...off) * 100, 0) }) : '', apart.length && Math.max(...apart) > APART ? t('apartNote', { p: num((Math.exp(Math.max(...apart)) - 1) * 100, 0) }) : ''].filter(Boolean).join(' ');
}
$('method').onchange = () => change(() => { gel().method = $('method').value; });
$('aimBend').onclick = () => { aim = aim === 'bend' ? null : 'bend'; sizingPanel(gel()); say(aim ? 'aim_bend' : null); };
$('bendClear').onclick = () => change(() => { gel().bend = []; });
// Names for the bands of uncut plasmid and total RNA. A proposal: the order on the gel is usual, not certain.
$('forms').onclick = () => {
  let n = 0;
  change(() => { const g = gel(), w = wideOf(g), to = Calc.project(g.quad), from = Calc.project(w.quad); for (const l of g.lanes) {
    if (!l.show || !formsOf(g, l).length || (isRna(g) && roleOf(l) === 'empty')) continue;
    if (!l.marks.length || isRna(g)) { const all = bandsIn(w, w.lanes[g.lanes.indexOf(l)]).map((b) => ({ y: w === g ? b.y : to.back(...from(l.x, b.y))[1], rise: b.rise })).filter((b) => b.y > 0 && b.y < 1).sort((a, b) => b.rise - a.rise); l.marks = [...l.marks.filter((m) => isRna(g) && !m.form), ...all.slice(0, isRna(g) ? 2 : 3).filter((b) => !l.marks.some((m) => Math.abs(m.y - b.y) < 0.012)).map((b) => ({ y: b.y }))]; if (isRna(g)) l.marks = l.marks.sort((a, b) => a.y - b.y).slice(0, 2); }
    const m = [...l.marks].sort((a, b) => a.y - b.y); for (const k of m) delete k.form;
    if (isRna(g)) { if (m.length === 2) { m[0].form = '28S'; m[1].form = '18S'; n += 2; } } else if (m.length) { m.at(-1).form = 'sc'; if (m.length > 1) m[0].form = 'oc'; if (m.length === 3) m[1].form = 'lin'; n += Math.min(3, m.length); }
  } });
  say(n ? 'formsDone' : 'formsNone', { n });
};
// How strong 28S is against 18S, from the area of both bands above the light around them. over: a band is cut off at the end of the scale, so the ratio would be wrong.
function rnaRatio(g, l) {
  const at = (f) => l.marks.find((m) => m.form === f)?.y, y = [at('28S'), at('18S')]; if (y.includes(undefined)) return null;
  const p = profileOf(g, l), [big, small] = y.map((v, i) => Calc.area(p, v, [y[1 - i]])), across = Calc.borders(g.lanes.map((k) => k.x), l.x), { mask } = overOf(g);
  return small.sum > 0 ? { r: big.sum / small.sum, over: Math.max(...[big, small].map((v) => Calc.atEnd(mask, baseOf(g).w, across, v.a, v.b))) } : null;
}
// Extra remarks for the list of app.js.
const hintsOf = (g) => { const p = shotOf(g); return p.hints ??= Sources.hints(p.name, p.bytes ?? null); }; // what is known about the quality of the file
function moreRemarks(g, shown, add) {
  for (const [key, v] of hintsOf(g)) add(key, v, 'copy');
  heteroRemarks(g, shown, add);
  if (isRna(g)) for (const l of shown) { const v = rnaRatio(g, l); if (v?.over > 0.05) add('rnaOver', { n: numberOf(g, l) }, 'over'); else if (v && v.r < 1) add('rnaRatio', { n: numberOf(g, l), r: num(v.r, 1) }, 'rna'); } // on invented gels the ratio was more than 10% off from 19% of the band cut off
  if (g.kind === 'dna' && !g.tone.dark && !['southern', 'northern', 'dnapage'].includes(g.type) && laddersOf(g).length) for (const y of shadowsOf(g)) {
    const s = sizeAtOf(g, 0.5, y); if (!s || s.limit) continue;
    const dye = s.size > 150 && s.size < 500 ? 'bpb' : s.size > 2500 && s.size < 6000 ? 'xc' : ''; if (dye) add('dye', { n: '', size: `${show(g, Calc.round(s.size))} ${g.unit}`, dye: t('dye_' + dye) }, 'dye');
  }
}
const shadowsOf = (g) => kept(`shadow ${toneKey(g.tone)} ${flatKey(g, PREVIEW)} ${g.lanes.map((l) => [l.x, l.ladder])}`, () => {
  const xs = natural(g).map((l) => l.x), base = baseOf(g), gaps = xs.slice(1).map((x, i) => { const m = (x + xs[i]) / 2, w = (x - xs[i]) * 0.05; return Calc.profile(base, false, [m - w, m + w]); });
  return Read.shadows(natural(g).filter((l) => !l.ladder).map((l) => profileOf(g, l)), gaps);
});

// ---------- expected sizes from a sequence ----------
let answer = null; // { sizes, text }
const answered = (sizes, text) => { answer = { sizes, text }; calcPanel(gel()); };
function calcPanel(g) {
  const protein = g.kind === 'protein'; $('calcDna').hidden = protein; $('calcProtein').hidden = !protein;
  options('calcLane', [['', t('calcAll')], ...natural(g).filter((l) => !l.ladder).map((l) => [g.lanes.indexOf(l), `${numberOf(g, l)} · ${plainOf(g, l)}`])], [...$('calcLane').options].some((o) => o.value === $('calcLane').value && (o.value === '' || g.lanes[o.value] && !g.lanes[o.value].ladder)) ? $('calcLane').value : '');
  $('calcOut').textContent = answer?.text ?? ''; $('calcUse').disabled = !answer?.sizes.length;
  if (!$('enzymeList').children.length) $('enzymeList').append(...Object.keys(Read.ENZYMES).map((k) => el('option', { value: k })));
  const want = wantedIn(g); $('percentOut').textContent = percentAdvice(g, want);
}
const seqOf = (id) => { const { seq, several } = Read.letters($(id).value); return { seq, note: several ? ' ' + t('calcSeveral') : '' }; };
$('digest').onclick = () => {
  const g = gel(), { seq, note } = seqOf('sequence'), typed = $('enzymes').value.split(/[\s,;+]+/).filter(Boolean), names = typed.map(Read.enzyme), odd = typed.filter((_, i) => !names[i]);
  if (seq.length < 20 || !typed.length) return answered([], t('digestNeeds')); if (odd.length) return answered([], t('digestOdd', { list: odd.join(', ') }));
  const circular = $('circular').checked, { cuts, sizes } = Read.digest(seq, names, circular);
  answered(cuts.length ? sizes : [], (cuts.length ? t('digestOut', { n: num(seq.length, 0), names: names.join(' + '), cuts: cuts.length, list: sizes.map((s) => num(s, 0)).join(', ') }) : t('digestNone', { names: names.join(' + ') })) + note + (names.includes('DpnI') ? ' ' + t('digestDpn') : ''));
};
$('pcr').onclick = () => {
  const { seq, note } = seqOf('sequence'), [a, b] = ['primer1', 'primer2'].map((id) => Read.letters($(id).value).seq.replace(/U/g, 'T'));
  if (seq.length < 20 || a.length < 10 || b.length < 10) return answered([], t('pcrNeeds'));
  const { products, fits } = Read.pcr(seq, a, b, $('circular').checked);
  answered(products.map((p) => p.size), (products.length ? t('pcrOut', { list: products.map((p) => num(p.size, 0) + (p.same ? ` (${t('pcrSame')})` : '')).join(', ') }) : t('pcrNone', { a: fits[0], b: fits[1] })) + note);
};
$('mass').onclick = () => { const { seq, note } = seqOf('protein'), r = Read.mass(seq); answered(r.n && !r.odd.length ? [r.kda] : [], (!r.n ? t('massNeeds') : r.odd.length ? t('massOdd', { list: r.odd.join(', ') }) : t('massOut', { n: r.n, kda: num(r.kda, 1) })) + note); };
$('calcUse').onclick = () => { const g = gel(), v = $('calcLane').value, text = answer.sizes.map((s) => (g.kind === 'protein' ? num(s, 1) : num(g.unit === 'kb' ? s / 1000 : s, 3).replace(lang === 'nl' ? /\./g : /,/g, ''))).join(' / '); change(() => { if (v === '') g.expect = text; else g.lanes[v].expect = text; }); say('calcUsed'); };
// Gel percentages that keep all these sizes apart. Sources: Qiagen (agarose), Thermo Fisher (PAGE of DNA) and Promega (SDS-PAGE), see README.md.
const PERCENT = { agarose: [[0.3, 5000, 60000], [0.5, 1000, 30000], [0.7, 800, 12000], [1, 500, 10000], [1.2, 400, 7000], [1.5, 200, 3000], [2, 100, 2000]], dnapage: [[3.5, 100, 1000], [5, 100, 500], [8, 60, 400], [12, 50, 200], [15, 25, 150], [20, 5, 100]], sds: [[8, 40, 200], [10, 21, 100], [12, 10, 40]] };
function percentAdvice(g, want) {
  const list = PERCENT[{ southern: 'agarose', western: 'sds' }[g.type] ?? typeOf(g)];
  if (!list) return t('percentNone'); if (!want.length) return t('percentNeeds');
  const fit = list.filter(([, a, b]) => want.every((s) => s >= a && s <= b)), range = ([p, a, b]) => `${num(p, 1)}% (${show(g, a)}–${show(g, b)} ${g.unit})`;
  return fit.length ? t('percentOut', { list: fit.map(range).join(', ') }) : t('percentApart');
}
// Expected sizes that this gel can't tell apart: closer than 1.5% of its height, or than the room that "found" allows.
function closeWants(g) {
  const out = new Set();
  for (const l of [null, ...g.lanes.filter((k) => k.show)]) { const w = [...new Set(l ? wantsOf(g, l) : expectedIn(g, g.expect))].sort((a, b) => b - a); for (let i = 1; i < w.length; i++) { const a = placeOf(g, w[i - 1]), b = placeOf(g, w[i]); if (Math.log(w[i - 1] / w[i]) < 0.15 || (a !== null && b !== null && Math.abs(a - b) < 0.015)) out.add(`${show(g, w[i - 1])} / ${show(g, w[i])}`); } }
  return [...out];
}

// ---------- comparing lanes ----------
const inScope = () => ($('scope').value === 'all' ? S.gels.filter((k) => ladderKind(k) === ladderKind(gel())) : [gel()]);
// The lanes that are compared, with the sizes of their bands. A size outside the ladder can't be compared.
const compared = (gels = inScope()) => gels.flatMap((g) => resultLanes(g).filter((l) => !['uncut', 'empty'].includes(l.role)).map((l) => { const bands = laddersOf(g).length ? foundIn(g, l) : [], n = `${gels.length > 1 ? letterOf(g) : ''}${numberOf(g, l)}`, name = plainOf(g, l); return { g, l, n, name: name === String(numberOf(g, l)) ? n : `${n} · ${name}`, sizes: bands.filter((b) => b.size && !b.size.limit).map((b) => b.size.size), out: bands.filter((b) => b.size?.limit).length }; }));
const room = () => Number($('room').value) / 100;
const page = (w, h, body) => ({ w, h, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w.toFixed(1)}mm" height="${h.toFixed(1)}mm" viewBox="0 0 ${w.toFixed(1)} ${h.toFixed(1)}" font-family="${Figure.FACES[S.fig.face][0]}"><rect width="100%" height="100%" fill="#fff"/>${body.join('')}</svg>` });
const F = 8 * 0.3528, put = (s, x, y, o = '') => `<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" font-size="${F.toFixed(3)}" ${o}>${Figure.esc(s)}</text>`, up = (s, x, y) => `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(-90)">${put(s, 0, 0)}</g>`, stroke = (x1, y1, x2, y2, o = 'stroke="#000" stroke-width="0.25"') => `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" ${o}/>`;
const HUES = ['#000', '#c2410c', '#1b5fd0', '#15803d'];
function profileSvg(g) { // the light along up to four lanes, from the wells to the front
  const lanes = [...$('profileLanes').querySelectorAll('[aria-pressed=true]')].map((b) => g.lanes[b.dataset.lane]).filter(Boolean).slice(0, 4);
  if (!lanes.length) return null;
  const W = 150, H = 70, L = 10, T = 8 + F * 1.2 * lanes.length, B = 13, ps = lanes.map((l) => profileOf(g, l)), top = Math.max(...ps.flatMap((p) => [...p])), low = Math.min(...ps.flatMap((p) => [...p])), X = (y) => L + y * (W - L - 3), Y = (v) => H - B - (v - low) / (top - low || 1) * (H - B - T), body = [];
  const ladder = laddersOf(g)[0]; let last = -99;
  for (const m of ladder ? [...ladder.marks].filter((k) => k.size).sort((a, b) => a.y - b.y) : []) { const x = X(m.y); body.push(stroke(x, T, x, H - B, 'stroke="#bbb" stroke-width="0.2" stroke-dasharray="0.8 0.8"')); const s = show(g, m.size), w = measure(s, F); if (x - last > w / 2 + 1) { body.push(put(s, x, H - B + 4, 'text-anchor="middle"')); last = x + w / 2; } }
  body.push(stroke(L, H - B, W - 3, H - B), stroke(L, T, L, H - B), put(ladder ? `${t('colSize')} (${g.unit}), ${t('profileWay')}` : t('profileWay'), (L + W) / 2, H - 2, 'text-anchor="middle"'), `<g transform="translate(${F * 1.3} ${(T + H - B) / 2}) rotate(-90)">${put(t('profileLight'), 0, 0, 'text-anchor="middle"')}</g>`);
  ps.forEach((p, i) => { const n = Math.min(700, p.length), d = Array.from({ length: n }, (_, k) => { const y = (k + 0.5) / n; return `${k ? 'L' : 'M'}${X(y).toFixed(2)} ${Y(p[Math.min(p.length - 1, Math.floor(y * p.length))]).toFixed(2)}`; }).join(''); body.push(`<path d="${d}" fill="none" stroke="${HUES[i]}" stroke-width="0.35"/>`, put(`${numberOf(g, lanes[i])}  ${plainOf(g, lanes[i])}`, W - 3, 4 + F * 1.2 * i, `text-anchor="end" fill="${HUES[i]}"`)); });
  return { ...page(W, H, body), lanes, ps };
}
function treeSvg() {
  const list = compared(), c = Read.classes(list.map((k) => k.sizes), room());
  if (list.length < 2 || !c.length) return null;
  const like = (i, j) => Read.dice(c, i, j), tree = Read.tree(list.length, like), low = Math.min(0.9, tree.at), names = Math.max(...list.map((k) => measure(k.name, F))) + 3, step = F * 1.5, W = 150, top = 9, X = (v) => 4 + (v - low) / (1 - low) * (W - names - 8), body = [], row = new Map(tree.list.map((i, k) => [i, top + (k + 0.5) * step])), H = top + tree.list.length * step + 3;
  for (let k = 0; k <= 4; k++) { const v = low + (1 - low) * k / 4; body.push(put(`${num(v * 100, 0)}%`, X(v), 4, `text-anchor="${k ? (k === 4 ? 'end' : 'middle') : 'start'}"`), stroke(X(v), 5, X(v), 6.5)); }
  body.push(stroke(X(low), 6.5, X(1), 6.5));
  const draw = (n) => { if (!n.a) return row.get(n.list[0]); const a = draw(n.a), b = draw(n.b), x = X(n.at); body.push(stroke(x, a, X(n.a.at), a), stroke(x, b, X(n.b.at), b), stroke(x, a, x, b)); return (a + b) / 2; };
  draw(tree); for (const i of tree.list) body.push(put(list[i].name, X(1) + 2, row.get(i) + F * 0.35));
  return { ...page(W, H, body), list, c, like, order: tree.list };
}
// A drawn gel beside the real one, at the height where each size should be.
function virtualLanes(g) {
  const typed = $('virtualText').value.trim();
  return typed ? typed.split('\n').filter((s) => s.trim()).map((s, i) => { const m = s.match(/^(.*?):(.*)$/); return { name: m ? m[1].trim() : String(i + 1), sizes: expectedIn(g, m ? m[2] : s) }; }) : resultLanes(g).map((l) => ({ name: plainOf(g, l), sizes: wantsOf(g, l) }));
}
function virtualSvg(g) {
  const lanes = virtualLanes(g);
  if (!laddersOf(g).length || !lanes.some((l) => l.sizes.length)) return null;
  const f = figureOf(PREVIEW, [g], { width: 95, cols: 1, letters: false, whole: true }), [x, y, w, h] = f.info[0].pic, left = Math.max(98, x + w + 4), step = 8, W = left + lanes.length * step + 4, names = Math.max(...lanes.map((l) => measure(l.name, F))), down = Math.max(0, names + 9 - y), H = Math.max(f.h, y + h + 6) + down, light = lightOnDark(g), out = [], missed = [];
  out.push(`<g transform="translate(0 ${down.toFixed(2)})">${f.svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '').replace('<rect width="100%" height="100%" fill="#fff"/>', '')}`, `<rect x="${left}" y="${y.toFixed(2)}" width="${lanes.length * step}" height="${h.toFixed(2)}" fill="${light ? '#111' : '#fafafa'}" stroke="#000" stroke-width="0.2"/>`);
  lanes.forEach((l, i) => { const c = left + (i + 0.5) * step; out.push(up(l.name, c + F * 0.35, y - 1.5)); for (const s of l.sizes) { const at = placeOf(g, s); if (at === null || at < 0 || at > 1) missed.push(show(g, s)); else out.push(`<rect x="${(c - 3).toFixed(2)}" y="${(y + at * h - 0.45).toFixed(2)}" width="6" height="0.9" rx="0.3" fill="${light ? '#fff' : '#222'}"/>`); } });
  out.push(put(t('virtualNote'), left, y + h + 4), '</g>');
  return { ...page(Math.max(W, left + measure(t('virtualNote'), F) + 3), H, out), missed: [...new Set(missed)] };
}
// Lanes of different gels beside each other. The heights are stretched so that equal sizes are at equal heights: only for comparing.
const beside = new Set();
function besideCanvas() {
  const list = [...beside].map((k) => { const [id, i] = k.split(' '), g = S.gels.find((s) => s.id === Number(id)); return g?.lanes[i] && laddersOf(g).length ? { g, l: g.lanes[i] } : null; }).filter(Boolean);
  if (!list.length) return null;
  const ends = list.map(({ g }) => { const all = laddersOf(g).map((l) => l.marks.map((m) => m.size).filter(Boolean)); return [Math.min(...all.map((a) => Math.max(...a))), Math.max(...all.map((a) => Math.min(...a)))]; }), big = Math.min(...ends.map((e) => e[0])), small = Math.max(...ends.map((e) => e[1]));
  if (!(big > small * 1.2)) return null;
  const k = 300 / 25.4, wide = 9, gap = 1.4, H = 90, many = new Set(list.map((o) => o.g)).size > 1, names = list.map(({ g, l }) => `${many ? letterOf(g) : ''}${numberOf(g, l)}  ${plainOf(g, l)}`), ticks = [...new Set(list.flatMap(({ g }) => laddersOf(g)[0].marks.map((m) => m.size).filter((s) => s >= small && s <= big)))].sort((a, b) => b - a), g0 = list[0].g, left = Math.max(...ticks.map((s) => measure(show(g0, s), F)), measure(g0.unit, F)) + 4, top = Math.max(...names.map((s) => measure(s, F))) + 4, note = wrapped(t('besideNote'), Math.max(60, left + list.length * (wide + gap)) - 4, F), W = Math.max(60, left + list.length * (wide + gap) + 2), all = top + H + 5 + note.length * F * 1.25, c = Object.assign(document.createElement('canvas'), { width: Math.round(W * k), height: Math.round(all * k) }), p = c.getContext('2d'), n = Math.round(H * k);
  p.fillStyle = '#fff'; p.fillRect(0, 0, c.width, c.height);
  list.forEach(({ g, l }, i) => {
    const b = baseOf(g), src = toCanvas(document.createElement('canvas'), Calc.paint(b, g.tone), b.w, b.h), [a, z] = Calc.borders(g.lanes.map((m) => m.x), l.x), x = Math.round((left + i * (wide + gap)) * k), w = Math.round(wide * k); let lo = 0;
    const sizes = Float64Array.from({ length: 601 }, (_, j) => { const s = sizeAtOf(g, l.x, j / 600); return !s ? NaN : s.limit === '>' ? Infinity : s.limit === '<' ? 0 : s.size; });
    for (let r = 0; r < n; r++) { const want = big * (small / big) ** ((r + 0.5) / n); while (lo < 600 && sizes[lo + 1] > want) lo++; const u = sizes[lo] === Infinity ? 1 : Calc.clamp(Math.log(sizes[lo] / want) / Math.log(sizes[lo] / (sizes[lo + 1] || want * 0.999)), 0, 1), y = (lo + u) / 600 * b.h; p.drawImage(src, a * b.w, Calc.clamp(y - 0.5, 0, b.h - 1), (z - a) * b.w, 1, x, Math.round(top * k) + r, w, 1); }
    p.strokeStyle = '#000'; p.lineWidth = 0.2 * k; p.strokeRect(x, Math.round(top * k), w, n);
    if (i) { p.beginPath(); p.moveTo(x - gap / 2 * k, (top - 1) * k); p.lineTo(x - gap / 2 * k, (top + H + 1) * k); p.stroke(); }
  });
  const font = `${F * k}px ${Figure.FACES[S.fig.face][0]}`; p.fillStyle = '#000'; p.font = font; let last = -99;
  p.textAlign = 'right'; p.fillText(g0.unit, (left - 2.5) * k, (top - 1.5) * k);
  for (const s of ticks) { const y = top + Math.log(big / s) / Math.log(big / small) * H; p.fillRect((left - 1.6) * k, y * k, 1.2 * k, 0.2 * k); if (y - last > F * 1.05) { p.fillText(show(g0, s), (left - 2.5) * k, (y + F * 0.35) * k); last = y; } }
  p.textAlign = 'left'; note.forEach((s, i) => p.fillText(s, 2 * k, (top + H + 4 + F * 1.25 * (i + 0.6)) * k));
  names.forEach((s, i) => { p.save(); p.translate((left + i * (wide + gap) + wide / 2 + F * 0.35) * k, (top - 1.5) * k); p.rotate(-Math.PI / 2); p.fillText(s, 0, 0); p.restore(); });
  return c;
}
// The same lane name in several gels: mean and spread of each band.
function averages() {
  const groups = new Map(); for (const k of compared(S.gels.filter((g) => ladderKind(g) === ladderKind(gel())))) if (k.l.name.trim()) { const n = Figure.plain(k.l.name).trim(); groups.set(n, [...groups.get(n) ?? [], k]); }
  return [...groups].filter(([, list]) => list.length > 1).flatMap(([name, list]) => Read.classes(list.map((k) => k.sizes), room()).filter((c) => c.has.filter(Boolean).length > 1).map((c) => { const each = list.map((k, i) => (c.has[i] ? k.sizes.reduce((a, b) => (Math.abs(Math.log(b / c.size)) < Math.abs(Math.log(a / c.size)) ? b : a)) : null)), gels = new Set(list.filter((_, i) => c.has[i]).map((k) => k.g)).size; return { name, list, each, gels, ...Read.mean(each.filter((v) => v !== null)) }; }));
}
const table = (id, rows) => $(id).replaceChildren(...rows.map((r, i) => el('tr', {}, ...r.map((c) => el(i ? 'td' : 'th', {}, c)))));
const drawing = (id, d) => { $(id).innerHTML = d ? d.svg : ''; const e = $(id).firstElementChild; if (e) { e.removeAttribute('width'); e.removeAttribute('height'); e.setAttribute('role', 'img'); } }; // our own SVG; every text in it is escaped
const isOpen = (id) => $(id).closest('details').open;
function comparePanel(g) {
  options('scope', [['one', t('scopeOne')], ['all', t('scopeAll')]], $('scope').value || 'one'); $('scope').parentElement.hidden = S.gels.length < 2; if (S.gels.length < 2) $('scope').value = 'one';
  options('room', [2, 3, 5, 8, 10].map((p) => [p, `${p}%`]), $('room').value || '5');
  assayPanels(g);
  const list = compared(); $('compareNote').textContent = !laddersOf(g).length ? t('compareNeeds') : list.some((k) => !k.l.marks.length) ? t('compareSeen') : '';
  if (isOpen('profile')) {
    const was = [...$('profileLanes').querySelectorAll('[aria-pressed=true]')].map((b) => b.dataset.lane), first = natural(g).find((l) => l.show && !l.ladder) ?? g.lanes[0];
    $('profileLanes').replaceChildren(...natural(g).map((l) => { const i = String(g.lanes.indexOf(l)), b = button(String(numberOf(g, l)), `${t('laneAt', { n: numberOf(g, l) })} ${plainOf(g, l)}`, () => { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); drawing('profile', profileSvg(gel())); }); b.dataset.lane = i; b.setAttribute('aria-pressed', was.length ? was.includes(i) : l === first); return b; }));
    drawing('profile', profileSvg(g));
  }
  if (isOpen('classes')) table('classes', classRows(true));
  if (isOpen('tree')) { const d = treeSvg(); drawing('tree', d); table('alike', d ? alikeRows(d) : []); }
  if (isOpen('besideLanes')) {
    $('besideLanes').replaceChildren(...S.gels.filter((k) => ladderKind(k) === ladderKind(g)).flatMap((k) => natural(k).filter((l) => l.show).map((l) => { const id = `${k.id} ${k.lanes.indexOf(l)}`, name = `${several() ? letterOf(k) : ''}${numberOf(k, l)}`, b = button(name, `${name} ${plainOf(k, l)}`, () => { if (!beside.delete(id)) beside.add(id); comparePanel(gel()); $('besideLanes').querySelector(`[data-id="${id}"]`)?.focus(); }); b.dataset.id = id; b.setAttribute('aria-pressed', beside.has(id)); return b; })));
    const c = besideCanvas(); $('beside').replaceChildren(...(c ? [c] : [])); $('besidePng').disabled = !c;
  }
  if (isOpen('averages')) { const rows = averages(); table('averages', rows.length ? meanRows(rows) : []); $('averageNote').textContent = rows.length ? (rows.some((r) => r.gels < 3) ? t('meanFew') : '') : t('meanNone'); }
  if (isOpen('plasmid')) { $('plasmid').value = g.plasmid || ''; table('sums', sumRows(g)); }
  if (isOpen('virtual')) { const d = virtualSvg(g); drawing('virtual', d); $('virtualOut').textContent = !d ? t('virtualNeeds') : d.missed.length ? t('virtualMissed', { list: d.missed.join(', ') }) : ''; }
}
function classRows(short) { const list = compared(), c = Read.classes(list.map((k) => k.sizes), room()); return list.length && c.length ? [[`${t('colSize')} (${gel().unit})`, ...list.map((k) => (short ? k.n : k.name)), t('inLanes')], ...c.map((r) => [short ? show(gel(), Calc.round(r.size)) : Calc.round(r.size) / (gel().unit === 'kb' ? 1000 : 1), ...r.has.map((v) => (short ? (v ? '1' : '0') : Number(v))), short ? String(r.has.filter(Boolean).length) : r.has.filter(Boolean).length])] : []; }
function alikeRows({ list, like, order }, exact) { return [['', ...order.map((i) => list[i].n)], ...order.map((i) => [exact ? list[i].name : list[i].n, ...order.map((j) => { const v = like(i, j); return v === null ? '–' : exact ? Math.round(v * 1000) / 10 : num(v * 100, 0); })])]; }
function meanRows(rows, exact) { const v = (x) => (x === null ? '–' : exact ? Math.round(x * 10) / 10 : show(gel(), x)); return [[t('laneName', { n: '' }).trim(), t('meanEach'), t('meanMean'), t('meanSd'), t('meanN')], ...rows.map((r) => [r.name, r.each.map((x, i) => `${r.list[i].n || ''}${r.list[i].n ? ': ' : ''}${exact && x !== null ? num(x, 1) : v(x)}`).join('; '), v(r.mean), v(r.sd), exact ? r.gels : String(r.gels)])]; }
function sumRows(g) {
  if (!laddersOf(g).length) return [];
  return [[t('colLane'), t('colFound'), t('sumOf'), t('colResult')], ...resultLanes(g).filter((l) => !['uncut', 'empty', 'neg'].includes(l.role)).map((l) => [l, foundIn(g, l)]).filter(([, b]) => b.length).map(([l, bands]) => {
    const inside = bands.filter((b) => b.size && !b.size.limit), sum = inside.reduce((s, b) => s + b.size.size, 0), r = g.plasmid ? sum / g.plasmid : 0;
    return [String(numberOf(g, l)), bands.map((b) => sizeWords(g, b.size)).join(' + '), show(g, Calc.round(sum || 0)), !g.plasmid ? '' : inside.length < bands.length ? t('sumLimit') : r < 0.9 ? t('sumLess', { p: num(r * 100, 0) }) : r > 1.1 ? t('sumMore', { p: num(r * 100, 0) }) : t('sumRight', { p: num(r * 100, 0) })];
  })];
}
for (const d of document.querySelectorAll('#panel [data-step=compare] details')) d.addEventListener('toggle', () => { if (d.open && gel() && step === 'compare') comparePanel(gel()); });
for (const id of ['scope', 'room', 'virtualText']) $(id).onchange = () => comparePanel(gel());
$('plasmid').onchange = () => change(() => { const v = Kit.number($('plasmid').value); gel().plasmid = v > 0 ? v : 0; });
const savePng = async (d, name, of = null) => { if (!d) return; const k = S.fig.dpi / 25.4; download(fileName(name, 'png', of), await pngOf(await raster(d.svg, Math.round(d.w * k), Math.round(d.h * k))), 'image/png'); };
const scopeGel = () => ($('scope').value === 'all' ? null : gel());
for (const [id, make, name, of] of [['profile', () => profileSvg(gel()), 'profileFile', () => gel()], ['tree', treeSvg, 'treeFile', scopeGel], ['virtual', () => virtualSvg(gel()), 'virtualFile', () => gel()]]) { $(id + 'Png').onclick = () => savePng(make(), t(name), of()); $(id + 'Svg').onclick = () => { const d = make(); if (d) download(fileName(t(name), 'svg', of()), d.svg, 'image/svg+xml'); }; }
$('profileCsv').onclick = () => { const g = gel(), d = profileSvg(g); if (d) download(fileName(t('profileFile'), 'csv', g), Kit.toCsv([[t('heightPercent'), `${t('colSize')} (${baseUnit(g)})`, ...d.lanes.map((l) => `${numberOf(g, l)} ${plainOf(g, l)}`)], ...Array.from(d.ps[0], (_, i) => { const y = (i + 0.5) / d.ps[0].length, s = sizeAtOf(g, d.lanes[0].x, y); return [Math.round(y * 1e4) / 100, s && !s.limit ? Calc.round(s.size) : '', ...d.ps.map((p) => Math.round(p[i] * 1e5) / 1e5)]; })], lang)); };
$('classesCsv').onclick = () => download(fileName(t('classFile'), 'csv', scopeGel()), Kit.toCsv(classRows(), lang));
$('treeCsv').onclick = () => { const d = treeSvg(); if (d) download(fileName(t('treeFile'), 'csv', scopeGel()), Kit.toCsv(alikeRows(d, true), lang)); };
$('averageCsv').onclick = () => download(fileName(t('meanFile'), 'csv'), Kit.toCsv(meanRows(averages(), true), lang));
$('besidePng').onclick = () => { const c = besideCanvas(); if (c) download(fileName(t('besideFile'), 'png'), Calc.pngWithDpi(fromBase64(c.toDataURL('image/png').split(',')[1]), 300), 'image/png'); };
