'use strict';
// The screen of the rows above the lanes, the expected sizes, measuring all bands, the calibration curve and the appendix sheet.
// This file is loaded before app.js and uses its functions; nothing here runs before app.js is ready.

// ---------- expected sizes ----------
// whole: in bp 1.500 or 1,500 is a number with a sign for thousands, as the program itself writes it. A band of 1,5 bp does not exist.
const sizeList = (text, whole = false) => String(text ?? '').split(/[\s;/]+|,(?!\d)/).map((s) => (whole ? Bench.whole(s) : Kit.number(s))).filter((x) => x > 0);
const expectedIn = (g, text) => { const k = g.unit === 'kb' ? 1000 : 1; return sizeList(text, g.kind === 'dna' && k === 1).map((x) => x * k); }; // in bp or kDa
const typedNumber = (v) => num(v, 6).replace(lang === 'nl' ? /\./g : /,/g, ''); // as someone types it, without a separator for thousands
// Another unit: the sizes that were typed go along, so that 620 bp becomes 0,62 kb and not 620 kb.
function setUnit(g, unit) {
  const k = (g.unit === 'kb' ? 1000 : 1) / (unit === 'kb' ? 1000 : 1), other = (text) => String(text ?? '').split(/([\s;/]+|,(?!\d))/).map((s, i) => { const v = i % 2 ? null : g.kind === 'dna' && g.unit !== 'kb' ? Bench.whole(s) : Kit.number(s); return v === null ? s : typedNumber(v * k); }).join('');
  for (const r of rowsOfGel(g)) { r.unit = unit; if (k !== 1) { r.expect = other(r.expect); for (const l of [...r.lanes, ...r.away ?? []]) if (l.expect) l.expect = other(l.expect); } }
}
// What should be in a lane, in bp or kDa. The lane's own sizes come before those of the whole gel; "-" means nothing.
const wantsOf = (g, l) => (l.ladder || ['empty', 'uncut'].includes(l.role) || (l.role === 'neg' && !l.expect) ? [] : expectedIn(g, l.expect || g.expect));
const bandWords = (g, l, b) => (b.mark?.form ? formName(b.mark.form) : l.role === 'uncut' ? t('noForm') : (b.size && doubtful(g, b.size) ? '≈ ' : '') + sizeWords(g, b.size));
const nearTo = (size, want) => !!size && !size.limit && Math.abs(Math.log(size.size / want)) < 0.15;
const sizeWords = (g, s) => (s ? (s.limit || '') + show(g, s.limit ? s.size : Calc.round(s.size)) : '?');
// The bands of a lane: those the user marked, or else those the program sees.
function foundIn(g, l) {
  if (l.marks.length) return [...l.marks].sort((a, b) => a.y - b.y).map((m) => ({ mark: m, y: m.y, size: sizeAtOf(g, l.x, m.y) }));
  const near = (list, y) => (list ?? []).some((k) => Math.abs(k - y) < 0.012), out = seenIn(g, l).filter((b) => !near(l.not, b.y)); // without what the user removed, and with what they added
  for (const y of l.more ?? []) if (y >= 0 && y <= 1 && !near(out.map((b) => b.y), y)) out.push({ y, size: sizeAtOf(g, l.x, y) });
  return out.sort((a, b) => a.y - b.y);
}
// What the program sees, judged in the frame from before the crop, with the heights in the frame as it is now. What lies outside the crop is left out.
let seenWas = [];
function seenIn(g, l) {
  const key = JSON.stringify([g.id, g.quad, g.loose, g.tone, g.lanes, g.ladder, g.custom, g.method, g.bend, g.top, g.front, g.unit, g.turn, g.flip, g.under, g.type]), i = g.lanes.indexOf(l), had = seenWas.find((k) => k[0] === key) ?? [key, new Map()]; if (!seenWas.includes(had)) seenWas = [had, ...seenWas].slice(0, 6);
  if (!had[1].has(i)) { const w = wideOf(g), k = w.lanes[i], from = Calc.project(w.quad), to = Calc.project(g.quad); had[1].set(i, bandsIn(w, k).map((b) => (w === g ? b : { ...b, y: to.back(...from(k.x, b.y))[1] })).filter((b) => b.y >= 0 && b.y <= 1)); }
  return had[1].get(i).map((b) => ({ ...b }));
}
function verdictOf(g, l, bands = foundIn(g, l)) {
  const want = wantsOf(g, l), extra = bands.filter((b) => !want.some((x) => nearTo(b.size, x))).length;
  if (l.role === 'uncut') return { key: 'resUncut' };
  if (!want.length) return l.role === 'neg' || l.role === 'empty' || l.expect ? { key: bands.length ? 'resBand' : 'resClean', bad: bands.length > 0 } : { key: '' };
  if (!laddersOf(g).length) return { key: 'resNoLadder', bad: true };
  const n = want.filter((x) => bands.some((b) => nearTo(b.size, x))).length;
  return { key: !bands.length ? 'resNone' : !n ? 'resOther' : n < want.length ? 'resPart' : extra ? 'resExtra' : 'resFound', n, m: want.length, bad: n < want.length };
}
const plainOf = (g, l) => Figure.plain(labelOf(g, l));
const resultLanes = (g) => natural(g).filter((l) => l.show && !l.ladder);
const wantText = (g, l) => wantsOf(g, l).map((x) => show(g, x)).join(' / ') || '–';
const namedBand = (g, l, bands, b) => { const name = targetName(g, bands, b); return bandWords(g, l, b) + (name ? ` ${name}` : ''); };
function resultPanel(g) {
  $('results').replaceChildren(el('tr', {}, ...['colLane', 'colExpect', 'colFound', 'colResult'].map((k) => el('th', {}, t(k) + (k === 'colExpect' || k === 'colFound' ? ` (${g.unit})` : '')))), ...resultLanes(g).map((l) => {
    const bands = foundIn(g, l), v = verdictOf(g, l, bands), n = numberOf(g, l);
    const chips = bands.map((b, i) => (b.mark ? button(`${namedBand(g, l, bands, b)} ×`, t('bandDrop', { size: sizeWords(g, b.size), n }), () => change(() => { l.marks.splice(l.marks.findIndex((m) => m.y === b.mark.y), 1); }), 'chip') : el('span', {}, namedBand(g, l, bands, b) + (i < bands.length - 1 ? ', ' : ''))));
    return el('tr', {}, el('td', {}, plainOf(g, l) === String(n) ? String(n) : `${n} · ${plainOf(g, l)}`), el('td', {}, wantText(g, l)), el('td', {}, ...(chips.length ? chips : ['–'])), el('td', { className: v.bad ? 'warn' : '' }, (v.key ? t(v.key, v) : '') + (missingNames(g, l, bands).length ? `; ${t('resMissing', { list: missingNames(g, l, bands).join(', ') })}` : '')));
  }));
  const close = closeWants(g); $('closeNote').textContent = close.length ? t('closeWants', { list: close.join(', ') }) : '';
  $('saveResults').disabled = !resultLanes(g).length;
}
function saveResults() {
  download(fileName(t('resultsFile'), 'csv', gel()), Kit.toCsv(resultRows(gel()), lang));
}

// ---------- measure all bands ----------
// Bands are looked for in the frame from before the crop, because the wells and the edges are needed to judge them. The bands the user added by hand under Lanes are measured too.
function measureAll(g) {
  const w = wideOf(g), from = Calc.project(w.quad), to = Calc.project(g.quad), list = w.lanes.map((l) => (l.ladder || !l.show || l.role === 'empty' ? [] : bandsIn(w, l, true).map((b) => (w === g ? b.y : to.back(...from(l.x, b.y))[1]))));
  let n = 0;
  g.lanes.forEach((l, i) => { for (const y of [...list[i], ...(l.ladder || !l.show ? [] : l.more ?? [])]) if (y > 0 && y < 1 && !l.marks.some((m) => Math.abs(m.y - y) < 0.012) && !l.not?.some((k) => Math.abs(k - y) < 0.012)) { l.marks.push({ y }); n++; } });
  return n;
}

// ---------- rows and groups above the lanes ----------
const MINUS = (s) => (s === '-' ? '−' : s);
function perLanePanel(g) {
  const lanes = natural(g), at = (c, r) => $('perLane').querySelector(`[data-at="${c},${r}"]`);
  const cell = (c, r, value, label, save, extra = {}) => {
    const e = el('input', { type: 'text', value, ...extra }); e.dataset.at = `${c},${r}`; e.setAttribute('aria-label', label);
    e.onchange = () => change(() => save(lanes[r], e.value.trim()));
    e.onkeydown = (k) => { if (k.key === 'Enter') { e.blur(); at(c, r + 1)?.focus(); } };
    e.onpaste = (k) => { // a list fills the lanes below, a table also the columns beside it
      const list = (k.clipboardData?.getData('text') ?? '').replace(/\r/g, '').replace(/\n+$/, '').split('\n').map((x) => x.split('\t'));
      if (list.length < 2 && list[0].length < 2) return;
      k.preventDefault();
      change(() => list.forEach((row, i) => row.forEach((v, j) => { const l = lanes[r + i]; if (!l) return; if (c + j === 0) l.expect = v.trim(); else if (c + j <= g.rows.length) setVal(l, c + j - 1, v.trim()); })));
    };
    return el('td', {}, e);
  };
  const setVal = (l, i, v) => { l.vals = Array.from({ length: g.rows.length }, (_, k) => (k === i ? MINUS(v) : l.vals?.[k] ?? '')); };
  $('perLane').replaceChildren(el('tr', {}, el('th', {}, t('colLane')), el('th', {}, `${t('colExpect')} (${g.unit})`), ...g.rows.map((name, i) => {
    const e = el('input', { type: 'text', value: name, placeholder: t('rowName', { n: i + 1 }) }); e.setAttribute('aria-label', t('rowName', { n: i + 1 }));
    e.onchange = () => change(() => { g.rows[i] = e.value.trim(); });
    return el('th', {}, el('span', { className: 'rowHead' }, e, button('×', t('rowRemove', { n: i + 1 }), () => change(() => { g.rows.splice(i, 1); for (const l of g.lanes) l.vals?.splice(i, 1); }))));
  })), ...lanes.map((l, r) => el('tr', {}, el('td', {}, String(numberOf(g, l))), cell(0, r, l.expect ?? '', t('expectLane', { n: numberOf(g, l) }), (k, v) => { k.expect = v; }, { disabled: l.ladder, placeholder: l.ladder || l.role === 'neg' || l.role === 'empty' ? '' : g.expect }), ...g.rows.map((name, i) => cell(i + 1, r, l.vals?.[i] ?? '', t('rowCell', { name: name || i + 1, n: numberOf(g, l) }), (k, v) => setVal(k, i, v))))));
  $('addRow').disabled = g.rows.length >= 8;
  const runs = [], [low, high] = numbersOf(g), numbers = (r) => ({ ...r, from: numberOf(g, lanes[r.from - 1]), to: numberOf(g, lanes[r.to - 1]) });
  lanes.forEach((l, i) => { if (!l.group) return; if (runs.at(-1)?.name === l.group && runs.at(-1).to === i) runs.at(-1).to = i + 1; else runs.push({ name: l.group, from: i + 1, to: i + 1 }); });
  $('groupList').replaceChildren(...runs.map((r) => el('li', {}, el('span', {}, t('groupLine', numbers(r))), button('×', t('groupRemove', numbers(r)), () => change(() => { for (let i = r.from; i <= r.to; i++) lanes[i - 1].group = ''; })))));
  $('groupFrom').min = $('groupTo').min = low; $('groupFrom').max = $('groupTo').max = high;
}
$('addRow').onclick = () => { change(() => { gel().rows.push(''); }); [...$('perLane').querySelectorAll('th input')].at(-1).focus(); };
$('addGroup').onclick = () => {
  const g = gel(), name = $('groupName').value.trim(), a = Math.round(Number($('groupFrom').value)), b = $('groupTo').value ? Math.round(Number($('groupTo').value)) : a, lanes = between(g, a, b), [low, high] = numbersOf(g);
  if (!name || !lanes.length) return say('groupNeeds', { from: low, n: high });
  change(() => { for (const l of lanes) l.group = name; });
  $('groupName').value = $('groupFrom').value = $('groupTo').value = ''; $('groupName').focus();
};
const rowsOf = (g, lanes) => ({ rows: g.rows.map((name, i) => ({ name, i, values: lanes.map((l) => l.vals?.[i] ?? '') })).filter((r) => r.name || r.values.some(Boolean)), groups: lanes.map((l) => l.group ?? '') });

// ---------- calibration curve ----------
let aim = null, curveAt = 0; // aim: 'top' or 'front', the line the next click sets
const hasRf = (g) => g.top !== null && g.front !== null && g.front > g.top;
const awayOf = (g, y) => (hasRf(g) ? (y - g.top) / (g.front - g.top) : y);
function curveOf(g) {
  const ladders = natural(g).filter((l) => laddersOf(g).includes(l)), lane = ladders[Math.min(curveAt, ladders.length - 1)];
  if (!lane) return null;
  const big = g.fitFrom || Infinity, small = g.fitTo || 0, points = lane.marks.filter((m) => m.size).sort((a, b) => a.y - b.y).map((m) => ({ x: awayOf(g, m.y), size: m.size, used: m.size <= big && m.size >= small }));
  const samples = resultLanes(g).flatMap((l) => [...l.marks].sort((a, b) => a.y - b.y).map((m) => ({ x: awayOf(g, m.y), n: numberOf(g, l), name: plainOf(g, l) })));
  return { lane, ladders, points, samples, line: (g.method === 'curve' && Read.curveOf(points)) || Extras.line(points.filter((p) => p.used)) };
}
function curveSvg(g) {
  const c = curveOf(g);
  if (!c?.line) return null;
  const { slope: a, start: b, r2 } = c.line, x = hasRf(g) ? 'Rf' : 'x';
  return Extras.curve(c.points, c.samples, c.line, { x: hasRf(g) ? t('curveRf') : t('curvePlace'), y: `${t('colSize')} (${baseUnit(g)}), log`, equation: c.line.curved ? t('curveEquation') : `log10(${t('colSize').toLowerCase()}) = ${num(a, 3)} · ${x} ${b < 0 ? '−' : '+'} ${num(Math.abs(b), 3)}`.replace('= -', '= −'), r2: `R² = ${num(r2, 4)}` }, num);
}
function curvePanel(g) {
  const c = curveOf(g), drawn = c?.line && curveSvg(g), sizes = c?.points.map((p) => p.size) ?? [], label = (s) => `${show(g, s)} ${g.unit}`;
  for (const id of ['aimTop', 'aimFront']) $(id).setAttribute('aria-pressed', aim === (id === 'aimTop' ? 'top' : 'front'));
  $('aimClear').disabled = g.top === null && g.front === null;
  $('curve').innerHTML = drawn ? drawn.svg : ''; // made by extras.js, which escapes every text
  if (drawn) { const e = $('curve').firstElementChild; e.removeAttribute('width'); e.removeAttribute('height'); e.setAttribute('role', 'img'); e.setAttribute('aria-label', t('curveTitle')); }
  $('curveLaneRow').hidden = !(c?.ladders.length > 1); options('curveLane', (c?.ladders ?? []).map((l, i) => [i, `${t('laneAt', { n: numberOf(g, l) })} · ${ladderName(g, l)}`]), Math.min(curveAt, Math.max(0, (c?.ladders.length ?? 1) - 1)));
  $('curveRange').hidden = sizes.length < 3 || g.method === 'curve';
  options('fitFrom', sizes.map((s) => [s, label(s)]), Math.max(0, ...sizes.filter((s) => !g.fitFrom || s <= g.fitFrom)));
  options('fitTo', sizes.map((s) => [s, label(s)]), Math.min(Infinity, ...sizes.filter((s) => s >= g.fitTo)));
  $('curveNote').textContent = !drawn ? t('curveNeeds') : [hasRf(g) ? '' : t('curveNoRf'), c.line.r2 < 0.98 && !c.line.curved ? t('curveBent') : ''].filter(Boolean).join(' ');
  for (const id of ['curvePng', 'curveSvg', 'curveCsv']) $(id).disabled = !drawn;
}
for (const [id, what] of [['aimTop', 'top'], ['aimFront', 'front']]) $(id).onclick = () => { aim = aim === what ? null : what; curvePanel(gel()); say(aim ? `aim_${aim}` : null); };
$('aimClear').onclick = () => change(() => { gel().top = gel().front = null; });
$('curveLane').onchange = () => { curveAt = Number($('curveLane').value); curvePanel(gel()); };
for (const id of ['fitFrom', 'fitTo']) $(id).onchange = () => change(() => { const g = gel(), v = Number($(id).value), all = curveOf(g).points.map((p) => p.size); g[id] = v === (id === 'fitFrom' ? Math.max(...all) : Math.min(...all)) ? 0 : v; });
$('curveSvg').onclick = () => download(fileName(t('curveFile'), 'svg', gel()), curveSvg(gel()).svg, 'image/svg+xml');
$('curvePng').onclick = async () => { const f = curveSvg(gel()), k = S.fig.dpi / 25.4; download(fileName(t('curveFile'), 'png', gel()), await pngOf(await raster(f.svg, Math.round(f.w * k), Math.round(f.h * k))), 'image/png'); };
$('curveCsv').onclick = () => {
  const g = gel(), c = curveOf(g), kind = baseUnit(g), x = hasRf(g) ? 'Rf' : t('curvePlace'), r = (v, n) => Math.round(v * 10 ** n) / 10 ** n;
  download(fileName(t('curveFile'), 'csv', gel()), Kit.toCsv([[t('colLane'), x, `${t('colSize')} (${kind})`, 'log10', t('curveUsed'), `${t('curveSize')} (${kind})`],
    ...c.points.map((p) => [`${numberOf(g, c.lane)} · ${ladderName(g, c.lane)}`, r(p.x, 4), p.size, r(Math.log10(p.size), 4), t(p.used ? 'yes' : 'no'), Calc.round(c.line.size(p.x))]),
    ...c.samples.map((s) => { const inside = s.x >= c.line.from && s.x <= c.line.to; return [`${s.n} · ${s.name}`, r(s.x, 4), '', '', '', inside ? Calc.round(c.line.size(s.x)) : t('outside')]; }),
    [], ...(c.line.curved ? [[t('curveEquation')]] : [[t('curveSlope'), r(c.line.slope, 4)], [t('curveStart'), r(c.line.start, 4)]]), ['R²', r(c.line.r2, 5)]], lang));
};

// ---------- appendix sheet ----------
async function raster(svgText, w, h, clear = false) { // an SVG as pixels, on white
  const image = new Image(), url = URL.createObjectURL(new Blob([svgText.replace(/width="[\d.]+mm" height="[\d.]+mm"/, `width="${w}" height="${h}"`)], { type: 'image/svg+xml' }));
  image.src = url;
  await image.decode();
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), p = c.getContext('2d');
  if (!clear) { p.fillStyle = '#fff'; p.fillRect(0, 0, w, h); } p.drawImage(image, 0, 0, w, h);
  URL.revokeObjectURL(url);
  return c;
}
const packed = async (bytes) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
function wrapped(text, room, size) { // lines that fit; a word that is too long is broken
  const out = [''];
  for (const word of text.split(' ')) {
    if (out.at(-1) && measure(`${out.at(-1)} ${word}`, size) <= room) { out[out.length - 1] += ` ${word}`; continue; }
    if (out.at(-1)) out.push('');
    for (const c of word) if (measure(out.at(-1) + c, size) > room) out.push(c); else out[out.length - 1] += c;
  }
  return out;
}
// One page: the whole photo with the lanes above it and the ladder beside it. Everything but the photo itself is text and lines.
async function sheetPage(g, i) {
  const p = srcOf(g), v = viewOf(g), to = Calc.project(g.quad), lanes = natural(g), used = new Set(Calc.pieces(g.lanes).flatMap((q) => q.lanes)), many = S.gels.length > 1 && S.fig.letters, f = 8 * 0.3528, M = 15, W = 180;
  const deep = p.pic.bits > 8 || p.pic.top === null, tone = deep ? { ...PLAIN, ...Calc.autoLevels(planesOf(Calc.cut(v, whole(g), PREVIEW)), g.tone.dark) } : PLAIN;
  const panel = { id: 'none', ratio: v.h / v.w, pieces: [{ a: 0, b: 1, lanes: lanes.map((l) => ({ x: Extras.laneTop(to, l.x, v.w), text: used.has(l) ? labelOf(g, l) : `X${l.name ? ` ${l.name}` : ''}`, sizes: [] })) }], unit: g.unit, title: '', notes: [], light: false, colour: '#000', ...rowsOf(g, lanes), ladders: columnsOf(g, lanes, laddersOf(g), true).map((c) => ({ ...c, marks: c.marks.map((m) => ({ ...m, y: Extras.bandSide(to, m.y, c.side === 'right', v.w, v.h) })) })) };
  const head = [t('sheetTitle') + (many ? ` ${nameOf(g)}` : ''), ...(g.title ? [Figure.plain(g.title)] : [])], words = [
    t('rep_file', { name: p.name, w: p.pic.w, h: p.pic.h, bits: p.pic.bits }), ...(p.sha ? [t('rep_hash', { hash: p.sha })] : []), ...(underOf(g) ? [t('rep_merge', { name: underOf(g).name })] : []), ...(g.capture ? [t('sheetCapture', { text: g.capture })] : []), ...(g.detail ? [Figure.plain(g.detail)] : []),
    ...(laddersOf(g).length ? [`${t('ladder')}: ${ladderSets(g).map((s) => (s.mark === 'M' ? '' : `${s.mark} `) + s.name).join(', ')}`] : []), t('sheetMarks'),
    ...(g.turn ? [t('rep_turn', { n: g.turn })] : []), ...(g.flip ? [t('rep_flip')] : []), t(deep ? 'sheetDeep' : 'sheetSame', { bits: p.pic.bits }), t('rep_program', { v: TOOL.version, date: new Date().toLocaleDateString(lang === 'nl' ? 'nl-NL' : 'en-GB') }),
  ].flatMap((s) => wrapped(s, W, f));
  const top = M + f * 1.6 * head.length + 3, room = 297 - M - top - words.length * f * 1.35 - 4, opt = { font: 8, angle: 'auto', frame: true, sizes: false, face: S.fig.face };
  let width = W, d = Figure.panel(panel, width, '', opt, measure);
  for (let k = 0; k < 6 && d.h > room; k++) { width = Math.max(30, width * room / d.h * 0.99); d = Figure.panel(panel, width, '', opt, measure); }
  const { esc } = Figure, [x, y, w, h] = [M + d.pic[0], top + d.pic[1], d.pic[2], d.pic[3]], line = (s, k, bold) => `<text x="${M}" y="${k.toFixed(2)}" font-size="${(bold ? f * 1.25 : f).toFixed(3)}"${bold ? ' font-weight="bold"' : ''}>${esc(s)}</text>`;
  const back = await raster(`<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297" font-family="${Figure.FACES[S.fig.face][0]}"><rect width="100%" height="100%" fill="#fff"/>${head.map((s, k) => line(s, M + f * 1.6 * (k + 0.8), !k)).join('')}<g transform="translate(${M} ${top.toFixed(3)})">${d.svg}</g>${words.map((s, k) => line(s, top + d.h + 4 + f * 1.35 * (k + 1))).join('')}</svg>`, 2480, 3508);
  const page = back.getContext('2d').getImageData(0, 0, back.width, back.height).data, grey = new Uint8Array(back.width * back.height);
  for (let k = 0; k < grey.length; k++) grey[k] = page[k * 4 + 1];
  const rgba = Calc.paint(planesOf(v), tone), bytes = new Uint8Array(v.w * v.h * v.ch);
  for (let k = 0; k < v.w * v.h; k++) for (let c = 0; c < v.ch; c++) bytes[k * v.ch + c] = rgba[k * 4 + c];
  const mm = ([a, b]) => [x + a / v.w * w, y + b / v.h * h], q = g.quad.map(mm), corners = JSON.stringify(g.quad) === JSON.stringify(whole(g)) ? [] : q.flatMap((a, k) => [q[(k + 1) % 4], q[(k + 3) % 4]].map((b) => { const n = Math.min(0.3, 5 / Math.max(0.1, Math.hypot(b[0] - a[0], b[1] - a[1]))); return [...a, a[0] + (b[0] - a[0]) * n, a[1] + (b[1] - a[1]) * n]; }));
  return { back: { w: back.width, h: back.height, ch: 1, data: await packed(grey) }, photo: { w: v.w, h: v.h, ch: v.ch, data: await packed(bytes) }, at: [x, y, w, h], lines: corners };
}
async function saveSheet() {
  say('busy');
  await new Promise((r) => setTimeout(r, 20));
  const pages = [], name = fileName(t('sheetFile'), 'pdf');
  for (const [i, g] of S.gels.entries()) pages.push(await sheetPage(g, i));
  const bytes = Extras.pdf(pages, t('sheetTitle'));
  download(name, bytes, 'application/pdf');
  if (bytes.length > 20e6) say('sheetBig', { name, mb: num(bytes.length / 1e6, 0) }); else say('saved', { name });
}
$('sheetPdf').onclick = saveSheet;
$('capture').onchange = () => change(() => { gel().capture = $('capture').value.trim(); });
$('saveResults').onclick = saveResults;
for (const id of ['measureAll', 'measureAll2']) $(id).onclick = () => { let n; change(() => { n = measureAll(gel()); }); say(n ? 'measured' : 'measuredNone', { n }); };
for (const id of ['measureNone', 'measureNone2']) $(id).onclick = () => change(() => { for (const l of gel().lanes) if (!l.ladder) l.marks = []; });
