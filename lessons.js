'use strict';
// The screen for learning: why each step is there, a tour of the example, drawn problem gels, practising, and what to do differently in the next run.
// This file is loaded before app.js and uses its functions; nothing here runs before app.js is ready.

// ---------- why each step is there ----------
function whyPanel() { const why = TEXT[lang].why[step]; $('whyBox').hidden = !why; if (!why) return; const [text, name, url] = why; $('whyText').replaceChildren(text + ' ', ...(url ? [el('a', { href: url, target: '_blank', rel: 'noreferrer' }, name)] : [])); }

// ---------- for the next run ----------
// Every piece of advice once, with the remarks it belongs to.
function nextList() {
  const out = new Map();
  for (const g of S.gels) for (const { key, v, advice } of remarks(g, true)) {
    const a = TEXT[lang].advice[`${advice}_${g.kind}`] ?? TEXT[lang].advice[advice]; if (!a) continue;
    const about = (S.gels.length > 1 ? `${nameOf(g)}: ` : '') + t('see_' + key, v), e = out.get(a[1]) ?? { about: [], from: a.slice(2) }; if (!e.about.includes(about)) e.about.push(about); out.set(a[1], e);
  }
  return [...out].map(([how, e]) => ({ how, ...e }));
}
const nextText = () => nextList().map((e) => `[ ] ${e.how}\n    ${e.about.join(' ')}\n    ${t('sourceOf')} ${e.from.map((k) => ADVICE_SOURCES[k].join(', ')).join('; ')}`).join('\n\n');
function nextPanel() {
  const list = nextList(); $('nextNone').hidden = !!list.length; $('nextRow').hidden = !list.length;
  $('nextList').replaceChildren(...list.map((e) => el('li', {}, el('b', {}, e.how), el('p', { className: 'dim' }, e.about.join(' ')))));
}
$('nextCopy').onclick = async () => { try { await navigator.clipboard.writeText(nextText()); say('nextCopied'); } catch { say('copyFail'); } };
$('nextSave').onclick = () => download(fileName(t('nextFile'), 'txt'), `${t('nextTitle')}\n\n${nextText()}\n`, 'text/plain');

// ---------- what problems look like ----------
const LOOKS = { overload: 'overload', smear: 'smear', over: 'over', faint: 'faint', negBand: 'contamination', negSame: 'contamination', negDimer: 'dimer', emptyBand: 'spill', sampleNone: 'none', posNone: 'none' };
const learnt = new Map();
function problemPicture(name) { if (!learnt.has(name)) { const p = Learn.draw(Learn.problem(name)); learnt.set(name, toCanvas(el('canvas', { className: 'learnt' }), p.rgba, p.w, p.h)); } const c = learnt.get(name), copy = el('canvas', { width: c.width, height: c.height, className: 'learnt' }); copy.getContext('2d').drawImage(c, 0, 0); copy.setAttribute('role', 'img'); copy.setAttribute('aria-label', t('prob_' + name)); return copy; }
const lookButton = (key) => (LOOKS[key] ? [button(t('lookLike'), t('lookLike'), () => openGallery(LOOKS[key]), '')] : []);
function openGallery(at = '') {
  $('galleryList').replaceChildren(...Learn.PROBLEMS.map((name) => {
    const [why, how, ...from] = TEXT[lang].advice[Learn.ADVICE[name]] ?? [];
    return el('section', { id: 'prob-' + name }, el('h3', {}, t('prob_' + name)), problemPicture(name), el('p', {}, t('probSee_' + name)), ...(why ? [el('p', {}, el('b', {}, t('whyTitle') + ' '), why), el('p', {}, el('b', {}, t('howTitle') + ' '), how), el('p', { className: 'dim' }, t('sourceOf') + ' ', ...from.flatMap((k, i) => [i ? ', ' : '', el('a', { href: ADVICE_SOURCES[k][1], target: '_blank', rel: 'noreferrer' }, ADVICE_SOURCES[k][0])]))] : []));
  }));
  $('gallery').showModal(); (at ? $('prob-' + at) : $('galleryTitle')).scrollIntoView();
}
for (const id of ['openGallery', 'openGallery2']) $(id).onclick = () => openGallery();

// ---------- a tour of the example ----------
const TOUR = [['photo', 'photoAsk'], ['gel', 'strips'], ['gel', 'lanePanel'], ['gel', 'left'], ['paper', 'paperFigure'], ['paper', 'checkList'], ['paper', 'saveFor']];
let tourAt = -1;
function lit(id) { document.querySelector('.lit')?.classList.remove('lit'); if (id) { const e = $(id).closest('label') ?? $(id); e.classList.add('lit'); e.scrollIntoView({ block: 'center' }); } }
function showStop(i) {
  tourAt = i; const [where, id] = TOUR[i];
  if (step !== where) go(where);
  $('tour').hidden = false; $('tourSay').textContent = t(`tour_${i + 1}`); $('tourCount').textContent = t('tourCount', { n: i + 1, of: TOUR.length }); $('tourBack').disabled = !i; $('tourNext').textContent = t(i === TOUR.length - 1 ? 'tourEnd' : 'tourNext'); lit(id); $('tourNext').focus({ preventScroll: true });
}
function endTour() { tourAt = -1; $('tour').hidden = true; lit(''); }
$('startTour').onclick = async () => { await $('example').onclick(); showStop(0); };
$('tourNext').onclick = () => { if (tourAt >= TOUR.length - 1 || !gel()) endTour(); else showStop(tourAt + 1); };
$('tourBack').onclick = () => { if (tourAt > 0 && gel()) showStop(tourAt - 1); };
$('tourStop').onclick = endTour;

// ---------- practising ----------
let quiz = null; // { gel, part: 0 lanes, 1 ladder, 2 sizes, 3 done, xs, lane, key, said, lines }
function newQuiz(seed = Math.floor(Math.random() * 1e9)) { quiz = { gel: Learn.puzzle(seed), part: 0, xs: [], lane: -1, lines: [], points: 0, most: 0 }; quiz.photo = Learn.draw({ lanes: quiz.gel.lanes, w: 760, h: 480, seed: seed % 97 + 1 }); drawQuiz(); }
function drawQuiz() {
  const { gel: g, part, xs } = quiz, n = g.lanes.length, c = $('quizGel'), p = toCanvas(c, quiz.photo.rgba, quiz.photo.w, quiz.photo.h).getContext('2d'), W = c.width, H = c.height;
  p.font = 'bold 17px Arial, sans-serif'; p.textAlign = 'center'; p.lineWidth = 2;
  const mark = (x, y, s, colour) => { p.strokeStyle = '#000'; p.lineWidth = 4; p.strokeText(s, x, y); p.fillStyle = colour; p.fillText(s, x, y); };
  if (part === 0) for (const x of xs) { p.strokeStyle = '#ffb000'; p.setLineDash([6, 5]); p.beginPath(); p.moveTo(x * W, 0); p.lineTo(x * W, H); p.stroke(); p.setLineDash([]); }
  else g.lanes.forEach((_, i) => mark(Learn.laneX(i, n) * W, 18, String(i + 1), part === 1 && i === quiz.lane || part > 1 && i === g.ladderLane ? '#ffb000' : '#fff'));
  if (part > 1) { const half = Learn.pitch(n) * W * 0.4; g.lanes[g.ladderLane].bands.forEach(([y], i) => { const s = Ladders[g.ladder].sizes[i], x = Learn.laneX(g.ladderLane, n) * W; if (i && (y - g.lanes[g.ladderLane].bands[i - 1][0]) * H < 15) return; p.font = '14px Arial, sans-serif'; mark(x + (g.ladderLane === n - 1 ? -half - 18 : half + 18), y * H + 5, num(s, 0), '#fff'); }); p.font = 'bold 17px Arial, sans-serif'; g.asked.forEach((b, i) => mark(Learn.laneX(b.lane, n) * W - half - 8, b.y * H + 6, 'abc'[i], '#7fe0ff')); }
  $('quizAsk').textContent = part === 2 && !g.asked.length ? t('quizNoBands') : t('quizAsk_' + part, { n: xs.length, a: quiz.points, b: quiz.most });
  $('quizLadder').hidden = part !== 1; $('quizSizes').hidden = part !== 2; $('quizCheck').hidden = part === 3; $('quizCheck').disabled = part === 0 ? !xs.length : part === 1 && quiz.lane < 0;
  if (part === 1) options('quizKey', Learn.KEYS.filter((k) => Ladders[k]).map((k) => [k, `${Ladders[k].name} (${num(Ladders[k].sizes.at(-1), 0)}–${num(Ladders[k].sizes[0], 0)} bp)`]), $('quizKey').value);
  $('quizSaid').replaceChildren(...quiz.lines.map(([ok, s]) => el('li', { className: ok ? 'ok' : 'off' }, `${t(ok ? 'quizRight' : 'quizWrong')} ${s}`)));
}
$('quizGel').onclick = (e) => {
  if (!quiz || quiz.part > 1) return; const b = $('quizGel').getBoundingClientRect(), x = (e.clientX - b.left) / b.width, n = quiz.gel.lanes.length;
  if (quiz.part === 1) quiz.lane = Calc.clamp(Math.round((x - Learn.first(n)) / Learn.pitch(n)), 0, n - 1);
  else { const near = quiz.xs.findIndex((k) => Math.abs(k - x) < 0.02); if (near >= 0) quiz.xs.splice(near, 1); else quiz.xs.push(x); }
  drawQuiz();
};
const score = (ok, s) => { quiz.lines.push([ok, s]); quiz.most++; if (ok) quiz.points++; };
$('quizCheck').onclick = () => {
  const { gel: g } = quiz, n = g.lanes.length;
  if (quiz.part === 0) { const r = Learn.judgeLanes(quiz.xs, n), empty = g.lanes.map((l, i) => (l.bands.length ? 0 : i + 1)).filter(Boolean); score(!r.wrong && !r.missed, t('quizLanes', { n, right: r.right, wrong: r.wrong }) + (empty.length ? ' ' + t('quizEmpty', { list: empty.join(', ') }) : '')); }
  else if (quiz.part === 1) { const own = $('quizKey').value; score(quiz.lane === g.ladderLane, t('quizLane', { n: g.ladderLane + 1 })); score(own === g.ladder, t('quizName', { name: Ladders[g.ladder].name, n: Ladders[g.ladder].sizes.length })); $('quizSizes').replaceChildren(...g.asked.map((_, i) => { const f = el('input', { type: 'text', id: 'quizSize' + i, inputMode: 'decimal' }); return el('label', { className: 'inline' }, el('span', {}, t('quizBand', { n: 'abc'[i] })), f); })); }
  else g.asked.forEach((b, i) => { const said = Kit.number($('quizSize' + i).value); score(Learn.judgeSize(said, b.size), t('quizSize', { band: 'abc'[i], size: num(b.size, 0), said: said > 0 ? num(said, 0) : '–' })); });
  quiz.part++; if (quiz.part === 2 && !g.asked.length) quiz.part = 3; drawQuiz(); if (quiz.part === 2) $('quizSizes').querySelector('input').focus();
};
// ---------- naming the problem ----------
let riddle = null; // { name, seed, said, points, asked }
function newRiddle(seed = Math.floor(Math.random() * 1e9)) { riddle = { points: 0, asked: 0, ...riddle, ...Learn.riddle(seed, riddle?.name), said: '' }; riddle.photo = Learn.draw({ ...riddle.gel, w: 760, h: 480 }); drawRiddle(); }
function drawRiddle() {
  const { name, said, swap, photo, points, asked } = riddle, c = $('riddleGel'), p = toCanvas(c, photo.rgba, photo.w, photo.h).getContext('2d'), [why, how, ...from] = TEXT[lang].advice[Learn.ADVICE[name]] ?? [];
  p.font = 'bold 17px Arial, sans-serif'; p.textAlign = 'center'; p.lineWidth = 4; ['1 M', '2', '3', '4 –', '5 NTC', '6 M'].forEach((s, i) => { const x = Learn.laneX(i, 6) * c.width; p.strokeStyle = '#000'; p.strokeText(s, x, 18); p.fillStyle = '#fff'; p.fillText(s, x, 18); });
  $('riddleAsk').textContent = said ? t(said === name ? 'riddleRight' : 'riddleWrong', { name: t('prob_' + name), said: t('prob_' + said), a: points, b: asked }) : t('riddleAsk');
  $('riddleNames').replaceChildren(...Learn.PROBLEMS.map((k) => { const b = button(t('prob_' + k), t('prob_' + k), () => { riddle.said = k; riddle.asked++; if (k === name) riddle.points++; drawRiddle(); $('riddleNew').focus(); }, k === name && said ? 'right' : ''); b.disabled = !!said; b.setAttribute('aria-pressed', k === said); return b; }));
  $('riddleSaid').replaceChildren(...(said ? [el('p', {}, swap ? t('probSee_' + name).replace(/(laan|lane) ([23])/gi, (_, w, n) => `${w} ${5 - n}`) : t('probSee_' + name)), ...(why ? [el('p', {}, el('b', {}, t('whyTitle') + ' '), why), el('p', {}, el('b', {}, t('howTitle') + ' '), how), el('p', { className: 'dim' }, t('sourceOf') + ' ', ...from.flatMap((k, i) => [i ? ', ' : '', el('a', { href: ADVICE_SOURCES[k][1], target: '_blank', rel: 'noreferrer' }, ADVICE_SOURCES[k][0])]))] : [])] : []));
}
$('riddleNew').onclick = () => newRiddle();
$('startRiddle').onclick = () => { riddle = null; newRiddle(); $('riddle').showModal(); };

// ---------- the gel simulator ----------
function simulate() {
  const v = (id) => Number($(id).value), percent = v('simPercent') / 10, field = v('simField') / 2, minutes = v('simTime'), key = $('simLadder').value, typed = sizeList($('simSizes').value).slice(0, 12), r = Learn.simulate({ sizes: [Ladders[key].sizes, typed], bright: Ladders[key].bright, percent, field, minutes }), photo = Learn.draw({ lanes: r.lanes, smile: r.smile, w: 420, h: 480 }), pic = toCanvas(document.createElement('canvas'), photo.rgba, photo.w, photo.h), c = $('simGel'), p = c.getContext('2d'), side = 52; c.width = photo.w + side; c.height = photo.h; p.fillStyle = '#000'; p.fillRect(0, 0, c.width, c.height); p.drawImage(pic, side, 0);
  $('simPercentOut').textContent = `${num(percent, 1)}%`; $('simFieldOut').textContent = `${num(field, 1)} V/cm`; $('simTimeOut').textContent = `${minutes} min`;
  p.font = '14px Arial, sans-serif'; p.fillStyle = '#fff'; p.textAlign = 'right'; let last = -99; for (const b of r.places[0]) if (b.y < 0.99 && b.y * c.height - last > 14) { last = b.y * c.height; p.fillText(num(b.size, 0), side - 5, last + 5); }
  $('simSay').replaceChildren(...[t('simRange', { p: num(percent, 1), a: num(r.range[0], 0), b: num(r.range[1], 0) }), ...(r.lost.length ? [t('simLost', { list: r.lost.map((s) => num(s, 0)).join(', ') })] : []), ...(r.close.length ? [t('simClose', { list: r.close.map((s) => s.map((x) => num(x, 0)).join(' / ')).join(', ') })] : []), ...(field > 10 ? [t('simHigh')] : [])].map((s) => el('li', {}, s)));
}
for (const id of ['simPercent', 'simField', 'simTime', 'simLadder', 'simSizes']) $(id).oninput = () => simulate();
$('startSim').onclick = () => { options('simLadder', Learn.KEYS.filter((k) => Ladders[k]).map((k) => [k, Ladders[k].name]), $('simLadder').value || 'gr1k'); simulate(); $('sim').showModal(); };

// ---------- practising, continued ----------
$('quizNew').onclick = () => newQuiz();
$('startQuiz').onclick = () => { newQuiz(); $('quiz').showModal(); };
