'use strict';
// The screen. kit.js supplies $, el, t, num, download, readText, onFiles, seal, recall and remember.
// S is everything that can be undone. The photos themselves are in photos, and never change.
// step: one of the three screens (photo, gel, paper; see table.js) or a tool. view() says what the stage shows with it.
const STEPS = ['crop', 'light', 'lanes', 'fill', 'bands', 'compare', 'notes', 'remarks', 'figure', 'gels'], PREVIEW = 1400;
const view = () => ({ photo: 'crop', fill: 'names', compare: 'names', remarks: 'names', paper: 'figure', gels: 'figure' })[step] ?? step;
const ROLES = ['sample', 'neg', 'pos', 'own', 'uncut', 'empty'], roleOf = (l) => (l.ladder ? 'ladder' : l.role || 'sample');
const PENS = ['arrow', 'text', 'box', 'mark', 'bracket', 'strip', 'zoom'], CLICKED = ['text', 'mark'];
const photos = new Map(); // id: { name, bytes, pic, hash, w, h, note }
let S = { gels: [], fig: cleanFig(recall('fig')), caption: null };
let now = null, step = 'photo', zoom = 1, pen = 'arrow', message = null, before = false, past = [], future = [], held = null, nextId = 1;
const gel = () => S.gels.find((g) => g.id === now);
const say = (...m) => { message = m; $('status').textContent = m[0] ? t(...m) : ''; };

// ---------- unsaved work ----------
// The browser asks before the page closes or empties while there is work that is not in a file yet. The example does not count.
let safe = ''; // the work as it was when it was last saved
const unsaved = () => S.gels.some((g) => !photos.get(g.id)?.example) && snapshot() !== safe;
addEventListener('beforeunload', (e) => { if (unsaved()) e.preventDefault(); });

// ---------- undo ----------
const snapshot = () => JSON.stringify(S);
function remembered(old) { if (old !== snapshot()) { past.push(old); if (past.length > 100) past.shift(); future = []; } }
function change(fn) { const old = snapshot(), at = fields().indexOf(lastField); fn(); tie(); remembered(old); render(); if (at >= 0) keepPlace(at); }
// Drawing the screen again makes new fields. Tab and a click then still go to the field they were meant for.
const FIELDS = 'input, select, textarea, button, summary', fields = () => [...$('work').querySelectorAll(FIELDS)].filter((e) => e.offsetParent && !e.disabled);
let lastField = null, way = 0, hit = -1;
$('work').addEventListener('focusin', (e) => { lastField = e.target; });
addEventListener('keydown', (e) => { hit = -1; way = e.key === 'Tab' ? (e.shiftKey ? -1 : 1) : 0; }, true);
addEventListener('pointerdown', (e) => { way = 0; hit = fields().indexOf(e.target.closest?.(FIELDS)); }, true);
function keepPlace(at) { const to = hit >= 0 ? hit : way ? at + way : -1; if (to >= 0) setTimeout(() => { if (document.activeElement === document.body) fields()[to]?.focus(); }); }
function travel(from, to) { if (!from.length) return; to.push(snapshot()); S = JSON.parse(from.pop()); if (!gel()) now = S.gels[0]?.id ?? null; render(); }
// A slider or a drag is one step back, however many places it passes.
const hold = () => { held ??= snapshot(); };
const letGo = () => { if (held) { tie(); remembered(held); held = null; render(); } };

// ---------- pictures, calculated once per setting ----------
const cache = new Map();
function kept(key, make) {
  if (cache.has(key)) { const v = cache.get(key); cache.delete(key); cache.set(key, v); return v; }
  const v = make();
  cache.set(key, v);
  while (cache.size > 24) cache.delete(cache.keys().next().value);
  return v;
}
const viewOf = (g) => kept(`view ${srcKey(g)}${underOf(g) ? g.tone.dark : ''} ${g.turn} ${g.flip}`, () => Calc.turn(picOf(g), g.turn, g.flip));
const flatKey = (g, most) => `${srcKey(g)}${underOf(g) ? g.tone.dark : ''} ${g.turn} ${g.flip} ${g.quad.flat().map((x) => x.toFixed(2))} ${most}`;
const flatOf = (g, most = PREVIEW) => kept('flat ' + flatKey(g, most), () => Calc.cut(viewOf(g), g.quad, most));
const toneKey = ({ channel, flat, dark }) => `${channel} ${flat} ${dark}`;
const baseOf = (g, most = PREVIEW) => kept(`base ${toneKey(g.tone)} ${flatKey(g, most)}`, () => Calc.base(flatOf(g, most), g.tone));
const overOf = (g) => kept(`over ${toneKey(g.tone)} ${flatKey(g, PREVIEW)}`, () => Calc.overexposed(flatOf(g), g.tone, picOf(g).ends));
const PLAIN = { black: 0, white: 1, gamma: 1, invert: false };
const planesOf = (pic) => ({ w: pic.w, h: pic.h, planes: pic.ch === 3 ? ['r', 'g', 'b'].map((c) => Calc.plane(pic, c)) : [pic.data] });
function toCanvas(canvas, rgba, w, h) { canvas.width = w; canvas.height = h; canvas.getContext('2d').putImageData(new ImageData(rgba, w, h), 0, 0); return canvas; }

// ---------- a new gel ----------
function whole(g) { const v = viewOf(g); return [[0, 0], [v.w, 0], [v.w, v.h], [0, v.h]]; }
function unframed(g) { const v = viewOf(g), [l, t, r, b] = Calc.inner(v) ?? [0, 0, v.w, v.h]; return [[l, t], [r, t], [r, b], [l, b]]; } // without a border of one colour around the photo
function setTone(g, fresh) { // chooses the settings that suit the photo; the contrast follows as long as nobody has moved it
  const flat = flatOf(g);
  if (fresh) {
    const grey = Calc.plane(flat, 'grey'), is = (pic) => Calc.isDark(Calc.plane(pic, 'grey'), pic.w);
    g.tone.dark = is(flat);
    // Too much light: bands that end at white hardly rise above a bright gel, and then the dark between them counts as bands. The whole photo also shows how dark it is around the gel.
    if (g.tone.dark && Calc.at(Calc.sample(grey), 0.98) >= 0.995 && !is(flatOf({ ...g, quad: unframed(g) }))) g.tone.dark = false;
    g.tone.channel = Calc.bestChannel(flat, g.tone.dark);
  }
  if (!g.tone.auto) return;
  const each = rowsOfGel(g).map((k) => Calc.autoLevels(Calc.base(flatOf(k), g.tone), g.tone.dark)); // two rows on one photo get the same light
  Object.assign(g.tone, each[0], { black: Math.min(...each.map((k) => k.black)), white: Math.max(...each.map((k) => k.white)) });
}
async function addPhoto(name, raw, bytes, quad = null) {
  const id = nextId++, pic = Calc.picture(raw), sha = await shaOf(bytes);
  photos.set(id, { name, bytes, pic, sha });
  const g = { id, name, kind: 'dna', chosen: false, picked: false, others: [], turn: 0, flip: false, quad: null, free: false, angle: 0, tone: { channel: 'grey', flat: false, dark: false, black: 0, white: 1, gamma: 1, invert: false, auto: true }, shot: 0, under: -1, lanes: [], ladder: '', custom: '', unit: 'bp', notes: [], customName: '', noteColour: 'auto', title: '', side: '', hide: [], detail: '', auto: '', expect: '', done: false, rows: [], top: null, front: null, fitFrom: 0, fitTo: 0, type: '', method: 'near', bend: [], plasmid: 0, capture: '', targets: '', acryl: 0, unsure: false, two: 0, single: false, pair: 0, seen: [], away: [] };
  g.quad = quad ?? whole(g);
  setTone(g, true);
  setKind(g, g.tone.dark ? 'protein' : 'dna');
  return g;
}
function setKind(g, kind) {
  g.kind = kind; g.type = '';
  g.unit = kind === 'dna' ? 'bp' : 'kDa';
  for (const l of g.lanes) l.key = '';
  g.ladder = recall('ladder-' + kind, kind === 'dna' ? 'gr1k' : 'pp');
  g.custom = recall('custom-' + kind, ''); g.customName = recall('customName-' + kind, '');
  for (const l of g.lanes) if (l.ladder) l.marks = [];
}
// The gel in the photo, turned along with it. Undo gives the whole photo back.
function findGel(g, usual = false) {
  const q = Calc.gel(viewOf(g), 0, false, usual); g.leans = !!q?.leans;
  if (!q) { g.framed = String(g.quad); return null; }
  g.quad = q;
  setTone(g, true);
  const w = wellsOf(g), a = Math.min(0, w[0] - w.pitch / 2), b = Math.max(1, w.at(-1) + w.pitch / 2), wide = b - a;
  if (w.sure && wide > 1) { // the frame may not cut through the outer lanes
    const to = Calc.project(q), v = viewOf(g);
    g.quad = [[a, 0], [b, 0], [b, 1], [a, 1]].map(([x, y]) => to(x, y)).map(([x, y]) => [Calc.clamp(x, 0, v.w), Calc.clamp(y, 0, v.h)]);
    setTone(g, true);
    const back = Calc.project(g.quad), mid = 0.1; // the same wells, seen from the new frame
    kept(wellsKey(g), () => Object.assign(w.map((x) => back.back(...to(x, mid))[0]), { pitch: w.pitch / wide, score: w.score, sure: true, two: w.two, maybe: w.maybe, strong: w.strong, clear: w.clear, top: w.top, ends: w.ends }));
  }
  const [p0, p1, , p3] = g.quad, shape = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / Math.hypot(p3[0] - p0[0], p3[1] - p0[1]);
  let side = Wells.aside(shape, wellsOf(g), (n) => { const t = structuredClone(g); quarter(t, n); return wellsOf(t); });
  if (side && g.tone.dark) { const v = viewOf(g); if (Wells.tracks.find(v, [[0, 0], [v.w, 0], [v.w, v.h], [0, v.h]], true, Wells.wide).sure) side = 0; } // clear lanes in the photo as it is: a line drawn on it can look like wells
  if (side) { quarter(g, side); setTone(g, true); }
  setKind(g, g.tone.dark ? 'protein' : 'dna');
  g.framed = String(g.quad); // as long as the user has not moved it
  return side * 90 - slope(q);
}
// The frame that was found can lie just inside the outer lane, often the ladder. If there is a lane with several clear bands one step further in the photo, the frame gets wider. Only with dark bands: beside light ones lies a tray with a ruler.
function widen(g) {
  if (!g.tone.dark || g.framed !== String(g.quad) || wellsOf(g).sure) return; // certain wells tell where the lanes end; what lies beyond them is mostly the tray
  for (const end of [0, 1]) for (let n = 0; n < 3; n++) {
    const xs = g.lanes.map((l) => l.x), gaps = xs.slice(1).map((x, i) => x - xs[i]).sort((p, q) => p - q), p = gaps[gaps.length >> 1], own = end ? xs.at(-1) : xs[0], far = end ? own + p : own - p;
    if (xs.length < 4 || (end ? 1 - far : far) > p / 2) break; // there is room for that lane in the frame already
    const to = Calc.project(g.quad), v = viewOf(g), [l, r] = end ? [0, far + p * 0.6] : [far - p * 0.6, 1], inside = ([x, y]) => x > -v.w * 0.01 && x < v.w * 1.01 && y > -v.h * 0.05 && y < v.h * 1.05;
    const quad = [[l, 0], [r, 0], [r, 1], [l, 1]].map(([x, y]) => to(x, y));
    if (![to(far, 0.5), to(end ? far + p * 0.35 : far - p * 0.35, 0.5)].every(inside)) break;
    const t = structuredClone(g); t.lanes = []; t.quad = quad.map(([x, y]) => [Calc.clamp(x, 0, v.w), Calc.clamp(y, 0, v.h)]); setTone(t);
    const back = Calc.project(t.quad), seen = kept(`steady ${toneKey(t.tone)} ${flatKey(t, PREVIEW)}`, () => Calc.steady(baseOf(t), true)), here = (x) => back.back(...to(x, 0.5))[0], step = Math.abs(here(far) - here(own)), x = seen.find((q) => Math.abs(q - here(far)) < step * 0.3);
    if (x === undefined) break;
    const bands = (q) => Calc.fine(Calc.profile(baseOf(t), true, [q - step / 2, q + step / 2])).map((b) => b.rise), all = bands(x), top = Math.max(0, ...all), most = Math.max(...xs.map((q) => Math.max(0, ...bands(here(q))))), clear = all.filter((q) => q > top / 3).length;
    if (top < Calc.K.loud * most || clear < 3 || clear > 15) break;
    const was = JSON.stringify(g), many = g.lanes.length, rest = waits;
    g.quad = t.quad; g.lanes = []; setTone(g); findLanes(g, null, true);
    if (g.lanes.length <= many) { Object.assign(g, JSON.parse(was)); waits = rest; break; } // no lane more: all as it was
  }
  g.framed = String(g.quad);
}
// More lanes can lie outside the frame than one step at a time finds. A network that also knows whole photos looks for the row of lanes over the full width; lanes with clear bands outside the frame pull it outwards.
function stretch(g) {
  const { dark } = g.tone;
  if (g.framed !== String(g.quad) || wellsOf(g).sure || !g.lanes.length) return;
  const to = Calc.project(g.quad), v = viewOf(g), a = Math.min(0, to.back(0, to(0, 0.5)[1])[0]), b = Math.max(1, to.back(v.w, to(1, 0.5)[1])[0]), size = b - a; if (size < 1.05) return;
  const across = (l, r) => [[l, 0], [r, 0], [r, 1], [l, 1]].map(([x, y]) => to(x, y)), inside = (quad) => quad.map(([x, y]) => [Calc.clamp(x, 0, v.w), Calc.clamp(y, 0, v.h)]);
  const seen = Wells.tracks.find(v, across(a, b), dark, Wells.wide), row = seen.map((x) => a + x * size), p = seen.pitch * size; if (!seen.sure) return;
  const t = structuredClone(g); t.lanes = []; t.quad = inside(across(a, b)); setTone(t);
  const back = Calc.project(t.quad), base = baseOf(t), here = (x) => back.back(...to(x, 0.5))[0], rise = (x) => Math.max(0, ...Calc.fine(Calc.profile(base, dark, [here(x - p / 2), here(x + p / 2)])).map((q) => q.rise));
  const xs = g.lanes.map((l) => l.x), high = xs.map(rise), rises = row.map(rise), top = Calc.K.loud * Math.max(...high, ...rises), strong = xs.filter((_, i) => high[i] > top);
  const clear = row.filter((_, i) => rises[i] > top), beside = clear.filter((x) => x - 0.3 * p < 0 || x + 0.3 * p > 1); if (!beside.length) return;
  // With dark bands a light table beside the gel is brighter than the gel. With light bands there is none.
  const grey = Calc.plane(v, 'grey'), all = Calc.sample(grey), scale = Calc.at(all, 0.98) - Calc.at(all, 0.02), shade = (x) => Calc.at(Float64Array.from({ length: 81 }, (_, i) => { const [X, Y] = to(x, 0.1 + i / 100); return grey[Calc.clamp(Math.round(Y), 0, v.h - 1) * v.w + Calc.clamp(Math.round(X), 0, v.w - 1)]; }).sort(), 0.5);
  const own = Math.max(...xs.map(shade)) + Calc.K.sameShade * scale, gel = dark ? beside.filter((x) => shade(x) <= own) : beside; if (!gel.length) return;
  // The lanes found so far must fit the row, unless the frame leaves out at least half of the clear lanes: then it lies around something else.
  if (beside.length < clear.length / 2 && strong.filter((x) => row.some((r) => Math.abs(r - x) < p * 0.2)).length < Math.max(1, strong.length / 2)) return;
  const was = JSON.stringify(g), many = g.lanes.length, rest = waits;
  g.quad = inside(across(Math.max(a, Math.min(0, gel[0] - 0.6 * p)), Math.min(b, Math.max(1, gel.at(-1) + 0.6 * p)))); g.lanes = []; setTone(g); findLanes(g, null, true);
  // More new lanes than lie outside the frame or in the row means the wider frame took in something else.
  if (g.lanes.length < many || g.lanes.length > Math.max(many + gel.length, row.length)) { Object.assign(g, JSON.parse(was)); waits = rest; }
  g.framed = String(g.quad);
}
// The same comb goes on beside the frame: one lane further, or a few, there is a band like those in the lanes that were found. Then the frame gets wider and those lanes are added; the lanes found before stay as they are. Only with light bands: beside a protein gel is text or a border. And only without a clear row of wells: that row says better how many lanes there are.
function onward(g) {
  const { dark } = g.tone, xs = g.lanes.map((l) => l.x), gaps = Calc.sort(xs.slice(1).map((x, i) => x - xs[i])), p = Calc.at(gaps, 0.5);
  if (dark || g.framed !== String(g.quad) || wellsOf(g).sure || xs.length < 4 || gaps.filter((d) => Math.abs(d / p - 1) < 0.2).length < gaps.length * 0.7) return;
  const to = Calc.project(g.quad), v = viewOf(g), a = Math.min(0, to.back(0, to(0, 0.5)[1])[0]), b = Math.max(1, to.back(v.w, to(1, 0.5)[1])[0]), size = b - a; if (a > xs[0] - p * 0.8 && b < xs.at(-1) + p * 0.8) return;
  const across = (l, r) => [[l, 0], [r, 0], [r, 1], [l, 1]].map(([x, y]) => to(x, y)).map(([x, y]) => [Calc.clamp(x, 0, v.w), Calc.clamp(y, 0, v.h)]);
  const t = structuredClone(g); t.lanes = []; t.quad = across(a, b); setTone(t);
  const back = Calc.project(t.quad), base = baseOf(t), here = (x) => back.back(...to(x, 0.5))[0], gap = p * Math.abs(here(1) - here(0));
  const bands = (x) => Calc.fine(Calc.profile(base, false, [here(x - p * 0.3), here(x + p * 0.3)])).filter((q) => q.y > 0.03 && q.y < 0.97 && Calc.stands(base, false, here(x), gap, q)), rise = (x) => { const b = bands(x); return b.length > Calc.K.noise ? 0 : Math.max(0, ...b.map((q) => q.rise)); };
  const own = Calc.sort(xs.map(rise).filter((r) => r > 0)), least = Calc.K.onward * Calc.at(own, 0.5); if (own.length < Math.max(2, xs.length * 0.3)) return;
  // The edge of the gel, a tray or a white border beside it: there the empty part of the picture changes more than anywhere between the lanes that were found.
  const { w, h, grey } = base, floor = Float64Array.from({ length: w }, (_, i) => Calc.at(Float64Array.from({ length: 60 }, (_, j) => grey[Math.round((0.1 + 0.8 * j / 60) * h) * w + i]).sort(), 0.3)), level = Calc.smooth(floor, Math.max(1, Math.round(gap * w * 0.05)));
  const change = (l, r) => { const part = level.subarray(Calc.clamp(Math.round(here(l) * w), 0, w - 1), Calc.clamp(Math.round(here(r) * w), 1, w)); return part.length ? Math.max(...part) - Math.min(...part) : 0; }, calm = Calc.K.calm[0] * Math.max(Calc.K.calm[1], Calc.at(Calc.sort(xs.slice(1).map((x, i) => change(xs[i], x))), 0.5));
  const more = [];
  for (const way of [-1, 1]) for (let x = way < 0 ? xs[0] : xs.at(-1), miss = 0, wait = []; miss < 3;) {
    x += way * p; if (x - p * 0.35 < a || x + p * 0.35 > b || change(...[x - way * p * 1.8, x + way * p * 0.4].sort((q, r) => q - r)) > calm) break;
    const near = [-0.2, -0.1, 0, 0.1, 0.2].map((d) => x + d * p), high = near.map(rise), top = Math.max(...high);
    if (top > least) { const same = near.filter((_, i) => high[i] > top * 0.9); x = same[same.length >> 1]; more.push(...wait, x); wait = []; miss = 0; } else { wait.push(x); miss++; }
  }
  if (!more.length || more.length > 2 * xs.length) return;
  const from = Math.min(...more, ...xs), till = Math.max(...more, ...xs), places = more.map((x) => to(x, 0.5));
  moveFrame(g, across(Math.max(a, Math.min(0, from - 0.6 * p)), Math.min(b, Math.max(1, till + 0.6 * p)))); setTone(g);
  const now = Calc.project(g.quad);
  g.lanes = [...g.lanes, ...places.map((q) => ({ x: now.back(...q)[0], name: '', show: true, ladder: false, marks: [] }))].filter((l) => l.x > 0 && l.x < 1).sort((k, l) => k.x - l.x);
  g.framed = String(g.quad);
}
// A network reads the whole photo as well. If its lanes explain the photo clearly better than the lanes found so far, they count. The lanes are uncertain unless that row is clear.
function wholePhoto(g) {
  if (!g.tone.dark || g.framed !== String(g.quad)) return;
  const v = viewOf(g), to = Calc.project(g.quad), y = to(0.5, 0.5)[1], seen = kept(`photo ${toneKey(g.tone)} ${srcKey(g)} ${g.turn} ${g.flip}`, () => Wells.photo.find(v, [[0, 0], [v.w, 0], [v.w, v.h], [0, v.h]], true));
  if (seen.length < 2) return;
  const now = g.lanes.map((l) => to(l.x, 0.5)[0] / v.w), sure = seen.clear >= Calc.K.clearRow;
  const lost = String(g.quad) === String(whole(g)) ? 1 : 0.5; // without an edge of the gel to go by, lanes may not become fewer
  if (!(sure || g.unsure && !wellsOf(g).sure) || seen.length < now.length * lost || !(seen.worth(seen) > seen.worth(now) + Calc.K.worthMore)) { if (sure && Calc.alike(seen, now) === 1) g.unsure = false; return; } // two ways to the same lanes
  const old = g.lanes.map((l) => to(l.x, 0.5)), row = seen.map((x) => [x * v.w, y]), us = row.map((p) => to.back(...p)[0]), step = seen.pitch * v.w / Math.hypot(to(1, 0.5)[0] - to(0, 0.5)[0], to(1, 0.5)[1] - to(0, 0.5)[1]), l = Math.min(0, us[0] - 0.6 * step), r = Math.max(1, us.at(-1) + 0.6 * step);
  g.quad = [[l, 0], [r, 0], [r, 1], [l, 1]].map(([x, z]) => to(x, z)).map(([x, z]) => [Calc.clamp(x, 0, v.w), Calc.clamp(z, 0, v.h)]); setTone(g);
  const here = Calc.project(g.quad), at = (p) => here.back(...p)[0];
  g.lanes = row.map((p) => ({ x: at(p), name: '', show: true, ladder: false, marks: [] })); waits = old.map(at); g.unsure = !sure; g.framed = String(g.quad);
}
async function decode(name, bytes) {
  const head = new Uint8Array(bytes); if (Sources.is1sc(head)) return Sources.read1sc(bytes);
  const deep = await Sources.png16(bytes); if (deep) return deep;
  if (Scn.isScn(new Uint8Array(bytes))) return Scn.read(bytes);
  if (Tiff.isTiff(new Uint8Array(bytes)) || Tiff.isBigTiff(new Uint8Array(bytes))) return Tiff.read(Tiff.open(bytes), 0);
  const image = await createImageBitmap(new Blob([bytes])), k = Math.min(1, Math.sqrt(4e7 / (image.width * image.height))), w = Math.round(image.width * k), h = Math.round(image.height * k);
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), p = c.getContext('2d', { willReadFrequently: true });
  p.fillStyle = '#fff'; p.fillRect(0, 0, w, h);
  p.drawImage(image, 0, 0, w, h);
  const d = p.getImageData(0, 0, w, h).data, data = new Uint8Array(w * h * 3);
  for (let i = 0, o = 0; i < d.length; i += 4) { data[o++] = d[i]; data[o++] = d[i + 1]; data[o++] = d[i + 2]; }
  return { w, h, channels: 3, data, bits: 8, float: false, shrunk: k < 1 };
}
async function open(files) {
  say('busy');
  let old = snapshot(), first = !S.gels.length;
  const problems = [], done = [], fresh = [], project = (f) => /\.gelproject$/i.test(f.name), queue = [...files].sort((a, b) => project(b) - project(a)); // a project first, so that photos opened along with it are added to it
  for (let file; (file = queue.shift());) {
    try {
      if (project(file)) { await openProject(await file.text(), file.name); if (!queue.length) return; old = snapshot(); first = !S.gels.length; continue; }
      if (/\.gelstyle$/i.test(file.name)) { takeStyle(await file.text(), file.name); if (files.length === 1) return; continue; }
      const bytes = await file.arrayBuffer(); if (holder(new Uint8Array(bytes))) { queue.unshift(...await inside(file.name, bytes)); continue; }
      const raw = await decode(file.name, bytes), g = await addPhoto(file.name, raw, bytes);
      S.gels.push(g); fresh.push(g);
      now = g.id;
      done.push(raw.shrunk ? ['shrunk', { name: file.name }] : ['opened', { name: file.name }]);
    } catch (e) { problems.push([{ none: 'pickNone', locked: 'pickLocked' }[e.code] ?? (e.code && e.code !== 'broken' ? 'badKind' : 'badFile'), { name: file.name }]); }
  }
  if (done.length) {
    step = 'photo'; home = false; zoom = 1; lanePick = null; remembered(old);
    const flat = snapshot(), turned = fresh.map(findGel).at(-1);
    if (first) S.fig = cleanFig(recall('fig-' + fresh[0].kind), S.fig);
    const found = fresh.map((g) => { now = g.id; const m = ready(g); return ['lanesTurned', 'rowsFound'].includes(m?.[0]) ? m : null; }).find(Boolean);
    now = fresh[0].id; remembered(flat);
    if (turned !== null) done.push(Math.abs(turned) < 0.05 ? ['framed'] : ['framedTurned', { deg: num(turned, 1) }]);
    if (found) done.push(found);
  }
  render();
  say(...(problems[0] ?? done.at(-1) ?? [null]));
}

// ---------- project ----------
// A project takes the place of what was open. Work that was not saved yet comes back with Undo.
const base64 = (bytes) => { let s = ''; const b = new Uint8Array(bytes); for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
const fromBase64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
// Files are named after the gel: its title, or else the name of the photo.
const safeName = (s) => s.replace(/[^\p{L}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').replace(/^[ .]+|[ .]+$/g, '').slice(0, 60).trim();
function fileName(what, ending, of = null) { // of: the gel it is about, if the others are not in the file
  const g = of ?? S.gels[0], own = safeName(g.title || (photos.get(g.id).example ? '' : g.name.replace(/\.[a-z]{2,5}$/i, '')));
  return `${[of && S.gels.length > 1 ? nameOf(of) : '', own, !of && S.gels.length > 1 && own ? `+${S.gels.length - 1}` : '', what].filter(Boolean).join(' ')}.${ending}`;
}
function projectText() {
  const used = S.gels.map((g) => { const p = photos.get(g.id); return { id: g.id, name: p.name, bytes: p.bytes ? base64(p.bytes) : null, example: p.example, more: p.more?.map((m) => ({ name: m.name, page: m.page, bytes: m.bytes ? base64(m.bytes) : null })) }; });
  return JSON.stringify({ kind: 'gel-photo-editor', version: 1, state: S, photos: used });
}
function saveProject() {
  const name = fileName(t('projectFile'), 'gelproject');
  const text = projectText();
  download(name, text, 'application/json'); keepRecent(name, text);
  safe = snapshot();
  say('saved', { name });
}
// The gels of a project file, with their photos in photos.
async function unpack(p) {
  if (p.kind !== 'gel-photo-editor' || !Array.isArray(p.state?.gels) || !Array.isArray(p.photos)) throw new Error('kind');
  const ids = new Map(), fresh = [];
  for (const f of p.photos) {
    const raw = f.example ? Example[f.example === 'agarose' ? 'agarose' : 'protein']() : await decode(f.name, fromBase64(f.bytes)), g = await addPhoto(String(f.name), raw, f.example ? null : fromBase64(f.bytes));
    if (f.example) photos.get(g.id).example = f.example;
    for (const m of Array.isArray(f.more) ? f.more.slice(0, 200) : []) await addShot(photos.get(g.id), { name: String(m.name), page: Math.max(0, Math.round(Number(m.page)) || 0), bytes: m.bytes ? fromBase64(m.bytes) : null });
    ids.set(f.id, g);
  }
  for (const g of p.state.gels) fresh.push(tidy(g, ids.get(g.id)));
  for (const g of fresh.filter((k) => k.pair)) { const both = fresh.filter((k) => k.pair === g.pair); if (both.length === 2) for (const k of both) k.pair = -both[0].id; } // numbers of this session
  for (const g of fresh) g.pair = Math.max(0, -g.pair);
  return fresh;
}
async function openProject(text, name) {
  try {
    const p = JSON.parse(text), fresh = await unpack(p), lost = unsaved() ? snapshot() : null;
    const own = p.state.caption; S = { gels: fresh, fig: cleanFig(p.state.fig, S.fig), caption: typeof own?.auto === 'string' && typeof own.text === 'string' ? { auto: own.auto, text: own.text } : null };
    past = lost ? [lost] : []; future = []; now = S.gels[0]?.id ?? null; step = S.gels.length ? 'paper' : 'photo'; home = false; lanePick = null; for (const g of S.gels) ready(g); safe = snapshot();
    render();
    say(lost ? 'openedOver' : 'opened', { name }); keepRecent(name, text);
  } catch { render(); say('badProject', { name }); }
}
// A project file can come from someone else: only known fields of the right type are taken over.
const pick = (from, like) => Object.fromEntries(Object.entries(like).filter(([k, v]) => from?.[k] !== undefined && typeof from[k] === typeof v && (typeof v !== 'number' || Number.isFinite(from[k]))).map(([k]) => [k, from[k]]));
function tidy(g, own) {
  const nr = (v, f = 0) => (Number.isFinite(v) ? v : f), out = { ...own, ...pick(g, { ...own, id: undefined, quad: undefined, lanes: undefined, notes: undefined, tone: undefined, others: undefined, rows: undefined, top: undefined, front: undefined, hide: undefined, bend: undefined, seen: undefined, away: undefined }), id: own.id };
  out.kind = g.kind === 'protein' ? 'protein' : 'dna';
  if (TYPES[out.type] !== out.kind) out.type = '';
  const last = photos.get(own.id)?.more?.length ?? 0; out.shot = Calc.clamp(Math.round(out.shot), 0, last); out.under = Calc.clamp(Math.round(out.under), -1, last);
  if (!['line', 'curve'].includes(out.method)) out.method = 'near'; out.acryl = Calc.clamp(out.acryl, 0, 50); out.plasmid = Math.max(0, out.plasmid);
  out.bend = (Array.isArray(g.bend) ? g.bend : []).filter((p) => Number.isFinite(p?.x) && Number.isFinite(p?.y)).slice(0, 40).map(({ x, y }) => ({ x, y }));
  out.turn = ((Math.round(nr(g.turn)) % 4) + 4) % 4;
  out.tone = { ...own.tone, ...pick(g.tone, own.tone) };
  out.tone.gamma = Calc.clamp(out.tone.gamma, 0.2, 5);
  if (!['colour', 'grey', 'r', 'g', 'b'].includes(out.tone.channel)) out.tone.channel = 'grey';
  out.others = (Array.isArray(g.others) ? g.others : []).filter((k) => typeof k === 'string' && Object.hasOwn(Ladders, k));
  out.hide = (Array.isArray(g.hide) ? g.hide : []).filter((v) => Number.isFinite(v)).slice(0, 60);
  out.rows = (Array.isArray(g.rows) ? g.rows : []).slice(0, 8).map((r) => String(r ?? ''));
  for (const k of ['top', 'front']) out[k] = Number.isFinite(g[k]) ? g[k] : null;
  const q = Array.isArray(g.quad) && g.quad.length === 4 ? g.quad.map((p) => [nr(p?.[0]), nr(p?.[1])]) : null;
  out.quad = q && Calc.convex(q) ? q : whole(out);
  const ys = (list) => (Array.isArray(list) ? list : []).filter((y) => Number.isFinite(y)).slice(0, 60), few = (l) => Object.fromEntries(['not', 'more'].map((k) => [k, ys(l[k])]).filter(([, v]) => v.length));
  const mark = (m, y) => ({ y, ...(m?.size > 0 ? { size: Number(m.size) } : {}), ...(typeof m?.form === 'string' && /^(sc|lin|oc|\d\dS)$/.test(m.form) ? { form: m.form } : {}) });
  const lanesFrom = (list, a, b) => (Array.isArray(list) ? list : []).slice(0, 60).map((l) => ({ x: Calc.clamp(nr(l.x, 0.5), a, b), name: String(l.name ?? ''), show: l.show !== false, role: ROLES.includes(l.role) ? l.role : '', expect: String(l.expect ?? ''), group: String(l.group ?? ''), vals: out.rows.map((_, i) => String(l.vals?.[i] ?? '')), ladder: !!l.ladder, ...(l.ruled === true ? { ruled: true } : {}), key: typeof l.key === 'string' && (l.key === 'custom' || Object.hasOwn(Ladders, l.key)) ? l.key : '', marks: (Array.isArray(l.marks) ? l.marks : []).slice(0, 60).map((m) => mark(m, Calc.clamp(nr(m?.y), 0, 1))), ...few(l), ...(Array.isArray(l.off) && l.off.length ? { off: l.off.filter((m) => Number.isFinite(m?.y)).slice(0, 60).map((m) => mark(m, m.y)) } : {}) }));
  out.lanes = lanesFrom(g.lanes, 0, 1); out.away = lanesFrom(g.away, -9, 9); out.seen = (Array.isArray(g.seen) ? g.seen : []).filter((k) => typeof k === 'string').slice(-100).map((k) => k.slice(0, 2000));
  // What the program knew of its own find: a gel that is upside down gets no sizes, and lanes that nobody touched may still be found again.
  out.upside = g.upside === true; if (typeof g.framed === 'string') out.framed = g.framed.slice(0, 400); if (g.leans === true) out.leans = true;
  if (Array.isArray(g.lanes) && JSON.stringify(g.lanes) === g.auto) out.auto = JSON.stringify(out.lanes);
  const loose = Array.isArray(g.loose) && g.loose.length === 4 ? g.loose.map((p) => [nr(p?.[0]), nr(p?.[1])]) : null; if (loose && Calc.convex(loose) && String(g.tightened) === String(g.quad)) { out.loose = loose; out.tightened = out.quad; out.mine = g.mine === true; }
  out.notes = (Array.isArray(g.notes) ? g.notes : []).slice(0, 100).filter((n) => PENS.includes(n.kind)).map((n) => ({ kind: n.kind, ...(n.about ? { about: String(n.about) } : {}), x: nr(n.x), y: nr(n.y), x2: nr(n.x2, n.x), y2: nr(n.y2, n.y), text: String(n.text ?? '') }));
  if (!COLOURS[out.noteColour] && out.noteColour !== 'auto') out.noteColour = 'auto';
  return out;
}

// ---------- frame ----------
// Lanes, bands and marks stay at the same spot on the gel when the frame changes.
function moveFrame(g, quad, was = g.quad) {
  const from = Calc.project(was), to = Calc.project(quad), move = (x, y) => to.back(...from(x, y));
  g.quad = quad;
  for (const k of ['top', 'front']) if (g[k] !== null) g[k] = move(0.5, g[k])[1];
  g.bend = g.bend.map((p) => { const [x, y] = move(p.x, p.y); return { x, y }; });
  // What falls outside is kept beside the gel (away, and off for bands), so that it is back when the frame gets wider.
  const moved = [...g.lanes, ...g.away ?? []].map((l) => {
    const all = [...l.marks, ...l.off ?? []].map((m) => ({ ...m, y: move(l.x, m.y)[1] })), inside = (m) => m.y >= 0 && m.y <= 1, k = { ...l, x: move(l.x, 0.5)[0], marks: all.filter(inside) }, off = all.filter((m) => !inside(m));
    if (off.length) k.off = off; else delete k.off;
    for (const f of ['not', 'more']) if (l[f]) k[f] = l[f].map((y) => move(l.x, y)[1]);
    return k;
  }), here = (l) => l.x > 0 && l.x < 1, back = moved.slice(g.lanes.length).filter(here);
  g.lanes = moved.slice(0, g.lanes.length).filter(here); g.away = moved.filter((l) => !here(l));
  for (const l of back) { const at = g.lanes.findIndex((k) => k.x > l.x); g.lanes.splice(at < 0 ? g.lanes.length : at, 0, l); }
  g.notes = g.notes.map((n) => { const [x, y] = move(n.x, n.y), [x2, y2] = move(n.x2, n.y2); return { ...n, x, y, x2, y2 }; });
}
// The frame as small as the lanes, the bands and the user's own marks allow. Two rows keep the same width, and the line between them stays where it is.
function tighten(gelNow) {
  const rows = rowsOfGel(gelNow); if (rows.some((g) => !g.lanes.length && !findLanes(g, null))) return false;
  const each = rows.map(tightBox), L = Math.min(...each.map((k) => k[0])), R = Math.max(...each.map((k) => k[2]));
  rows.forEach((g, i) => { const own = JSON.stringify(g.lanes) !== g.auto, to = Calc.project(g.quad), T = i ? 0 : each[i][1], B = i < rows.length - 1 ? 1 : each[i][3]; moveFrame(g, [to(L, T), to(R, T), to(R, B), to(L, B)]); if (!own) g.auto = JSON.stringify(g.lanes); });
  setTone(gelNow); if (rows.length > 1) for (const k of rows) k.tone = { ...gelNow.tone };
  for (const g of rows) if (JSON.stringify(g.lanes) === g.auto) { smallEnd(g, true); toMiddle(g); g.auto = JSON.stringify(g.lanes); } // what was dark below the gel is gone now
  return true;
}
function tightBox(g) {
  const w = wellsOf(g), [l, t, r, b] = Calc.tight(baseOf(g), g.tone.dark, g.lanes.map((k) => k.x), w.sure ? w.top : null, g.lanes.filter((k) => k.ladder && !k.ruled).map((k) => k.x), g.lanes.flatMap((k) => bandsIn(g, k, true).map((m) => m.y))); // lines beside a ladder on a ruler are those of the ruler
  const ys = [...g.lanes.flatMap((k) => k.marks.map((m) => m.y)), ...g.notes.flatMap((k) => [k.y, k.y2])], xs = g.notes.flatMap((k) => [k.x, k.x2]);
  return [Math.min(l, ...xs), Math.min(t, ...ys.map((y) => y - 0.02)), Math.max(r, ...xs), Math.max(b, ...ys.map((y) => y + 0.02))].map((v) => Calc.clamp(v, 0, 1));
}
const slope = (q) => Math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0]) * 180 / Math.PI;
// Turning by hand always starts from the frame at the start of the movement, so turning back brings every lane back. The lanes turn along, and so does the frame from before the crop.
const atStart = (g) => JSON.parse(held).gels.find((k) => k.id === g.id);
function turnTo(g, deg) {
  const { rows } = unitOf(g); for (const k of rows) { const was = atStart(k); for (const f of ['quad', 'lanes', 'notes', 'away', 'top', 'front', 'bend', 'loose', 'tightened']) k[f] = was[f]; }
  const { quad } = unitOf(g), mid = Calc.middle(quad), by = -Calc.clamp(Math.round(deg * 10) / 10, -45, 45) - slope(quad);
  for (const k of rows) { const loose = hasLoose(k), now_ = Calc.turnPoints(k.quad, by, mid); moveFrame(k, now_); if (loose) { k.loose = Calc.turnPoints(k.loose, by, mid); k.tightened = k.quad; } }
}
function turned(g) { // after a large turn, lanes that nobody has changed are found again
  const { lanes, auto, quad } = atStart(g), own = JSON.stringify(lanes) !== auto || g.pair, far = Math.abs(slope(g.quad) - slope(quad)) > 1;
  setTone(g);
  if (lanes.length && !own && far) { if (hasLoose(g) && !g.mine) { g.loose = null; g.lanes = []; findLanes(g, null); settle(g); } else { g.lanes = []; findLanes(g, null); } }
  letGo();
  if (lanes.length && own && far) say('turnedOwn');
}
function quarter(g, n, flip = false) {
  // Turning starts again with the whole photo if the frame was not changed, and else takes the frame along.
  const v = viewOf(g), W = v.w, H = v.h, q = g.quad;
  if (flip) { g.quad = [q[1], q[0], q[3], q[2]].map(([x, y]) => [W - x, y]); g.flip = !g.flip; for (const l of [...g.lanes, ...g.away ?? [], ...g.bend]) l.x = 1 - l.x; if (g.loose) { const loose = hasLoose(g) || String(g.tightened) === String(q); g.loose = [g.loose[1], g.loose[0], g.loose[3], g.loose[2]].map(([x, y]) => [W - x, y]); g.tightened = loose ? g.quad : null; } g.lanes.reverse(); for (const k of g.notes) { k.x = 1 - k.x; k.x2 = 1 - k.x2; } return; }
  if (n === 1) { const p = q.map(([x, y]) => [H - y, x]); g.quad = [p[3], p[0], p[1], p[2]]; } else { const p = q.map(([x, y]) => [y, W - x]); g.quad = [p[1], p[2], p[3], p[0]]; }
  g.turn = (g.turn + (n === 1 ? 1 : 3) + 4) % 4;
  g.lanes = []; g.away = []; g.loose = null; g.notes = []; g.upside = false; g.top = g.front = null; g.bend = [];
}

// ---------- lanes, ladder, bands ----------
const natural = (g) => [...g.lanes].sort((a, b) => a.x - b.x);
const counted = (g) => natural(g).filter((l) => !l.ladder), numbersOf = (g) => { const n = counted(g).map((l) => numberOf(g, l)); return [n[0] ?? 1, n.at(-1) ?? 0]; }; // the lanes with a number, and the first and last of those
const between = (g, a, b) => { const all = natural(g), at = [a, b].map((n) => all.findIndex((l) => !l.ladder && numberOf(g, l) === n)); return at.includes(-1) ? [] : all.slice(Math.min(...at), Math.max(...at) + 1); }; // from number a to b, with a ladder that lies between
const spotOf = (g, l) => offsetOf(g) + natural(g).indexOf(l) + 1; // from left to right with the ladders; the lanes of a second row count on
// The number of a lane, the same on every screen and in the figure: ladders have none and are called M, all other lanes count from left to right on the gel, also those that are left out of the figure. A lane that is moved keeps its number.
const numberOf = (g, l) => (l.ladder ? ladderSets(g).find((s) => s.lanes.includes(l)).mark : rowsOfGel(g).flatMap(natural).filter((k) => !k.ladder).indexOf(l) + 1);
const ladderOf = (g, l) => l?.key || g.ladder; // a lane can have another ladder than the rest of the gel
const sizesOf = (g, l) => (ladderOf(g, l) === 'custom' ? [...new Set(sizeList(g.custom, g.kind === 'dna'))].sort((a, b) => b - a) : Ladders[ladderOf(g, l)]?.sizes ?? []);
const ladderName = (g, l) => (ladderOf(g, l) === 'custom' ? g.customName || t('customLadder') : Ladders[ladderOf(g, l)]?.name ?? '');
const ladderKinds = (g) => [...Object.entries(Ladders).filter(([, l]) => l.kind === ladderKind(g)).map(([k, l]) => [k, l.name]), ...ownList().filter((o) => o.kind === g.kind).map((o) => [`own:${o.name}`, o.name]), ['custom', t('customLadder')]];
const profileOf = (g, l) => Calc.profile(baseOf(g), g.tone.dark, Calc.borders(g.lanes.map((k) => k.x), l.x));
const wellsKey = (g) => `wells ${g.tone.dark} ${flatKey(g, 0)}`, wellsOf = (g) => kept(wellsKey(g), () => Wells.find(viewOf(g), g.quad, g.tone.dark));
const twoLadders = (g) => { // a ladder that stands twice in the same lane: two rows, also if no wells are visible. Where the second starts, or 0
  const [n, part, , weak, wide, like] = Calc.K.twins, at = g.lanes.map((l) => { const all = Calc.fine(lineOf(g, l)), top = Math.max(0, ...all.map((p) => p.rise)); return Calc.again(all.filter((p) => p.rise > top * weak)); }).filter((q) => q.n >= n && q.part >= part && q.wide >= wide && q.like <= like).map((q) => q.at);
  return at.length ? Calc.at(Calc.sort(at), 0.5) : 0;
};
const secondRow = (g) => { const w = wellsOf(g), bands = () => Calc.wellRows(baseOf(g), g.tone.dark); return w.sure && !g.tone.dark ? Wells.second(w, bands) : bands(); }; // where it starts, or 0. With dark bands the wells are less clear to the finder
// So many lanes on a gel with dark bands, starting from the lanes that were found: new ones in the gaps first and then at the sides, or the least clear ones away. null if they do not fit.
function fittedLanes(g, count, lanes) {
  if (!g.tone.dark || lanes.length < 3) return null;
  const base = baseOf(g), seen = Wells.photo.find(viewOf(g), g.quad, true), high = new Map(lanes.map((x) => [x, Math.max(0, ...Calc.fine(Calc.profile(base, true, Calc.borders(lanes, x))).map((p) => p.rise))])), top = Math.max(...high.values()), step = Calc.at(Calc.sort(lanes.slice(1).map((x, i) => x - lanes[i])), 0.5);
  const best = (list) => list.map(([x, extra, rest]) => [seen.worth(rest) + extra, x]).sort((p, q) => q[0] - p[0])[0][1];
  let xs = [...lanes];
  while (xs.length < count) {
    const free = []; xs.slice(1).forEach((x, i) => { const n = Math.round((x - xs[i]) / step); for (let k = 1; k < n; k++) free.push([xs[i] + (x - xs[i]) * k / n, 1]); });
    for (const x of [xs[0] - step, xs.at(-1) + step]) if (x > 0.2 * step && x < 1 - 0.2 * step) free.push([x, 0]);
    if (!free.length) return null;
    xs = [...xs, best(free.map(([x, extra]) => [x, extra, [...xs, x]]))].sort((p, q) => p - q);
  }
  while (xs.length > count) {
    if (xs.length < 3) return null;
    const away = best(xs.map((x, i) => [x, (high.get(x) > Calc.K.loud * top ? -4 : 0) - (i && i < xs.length - 1 ? 1 : 0), xs.filter((y) => y !== x)])); xs = xs.filter((y) => y !== away);
  }
  return xs;
}
// The user gives the number: the row with that many wells, if at least half of the lanes with clear bands lie on it. Else that many lanes from the bands alone.
// If a clear row has more wells and the shorter one would leave out clear bands, only the filled lanes were counted: then those with the clearest bands.
function countedLanes(g, count) {
  const base = baseOf(g), { dark } = g.tone, all = wellsOf(g), inside = all.sure ? all.filter((x) => x > 0 && x < 1) : [], row = kept(`count ${count} ${flatKey(g, 0)}`, () => Wells.comb(Wells.net(Wells.look(viewOf(g), g.quad, false), Wells.plain), count));
  const highs = (xs) => xs.map((x) => Math.max(0, ...Calc.fine(Calc.profile(base, dark, Calc.borders(xs, x))).map((p) => p.rise))), clear = (xs) => { const high = highs(xs); return xs.filter((_, i) => high[i] > Calc.K.loud * Math.max(...high)); }, on = (list) => list.filter((x) => row.some((w) => Math.abs(w - x) < row.pitch * 0.25)).length;
  if (row.length && inside.length > count) { const list = clear(inside); if (on(list) < list.length) { const high = highs(inside), least = [...high].sort((a, b) => b - a)[count - 1]; return inside.filter((_, i) => high[i] >= least).slice(0, count); } }
  const xs = Calc.lanes(base, dark, count), list = clear(xs);
  return row.length && on(list) >= list.length * 0.5 ? [...row] : xs;
}
let waits = null; // lanes that were possible too, for a ladder that is still to be looked for
function findLanes(g, count, later = false) { // later: without the ladder, because the frame can still change
  let fitted = null;
  if (count) { // found that many by itself: those lie best
    const lanes = g.lanes; findLanes(g); wholePhoto(g); if (g.lanes.length === count) { guessLadder(g); return count; }
    fitted = fittedLanes(g, count, g.lanes.map((l) => l.x)); g.lanes = lanes;
  }
  const base = baseOf(g), { dark } = g.tone, wells = count ? [] : wellsOf(g), inside = wells.sure ? wells.filter((x) => x > 0 && x < 1) : [], old = natural(g);
  const found = count ? fitted ?? countedLanes(g, count) : kept(`steady ${toneKey(g.tone)} ${flatKey(g, PREVIEW)}`, () => Calc.steady(base, dark)), rises = (x) => Calc.fine(Calc.profile(base, dark, Calc.borders(found, x))).map((p) => p.rise), rise = (x) => Math.max(0, ...rises(x)), high = inside.length ? found.map(rise) : [];
  if (!dark && inside.length && inside.length === wells.length) { const at = Wells.spare(inside.map((x) => Math.max(0, ...Calc.fine(Calc.profile(base, dark, Calc.borders(inside, x))).map((p) => p.rise))), wells.ends); if (at >= 0) inside.splice(at, 1); }
  // A row that passes by loaded lanes is not the row of wells. With light bands something beside the row is often a ruler; there only lanes between the wells count. With dark bands a lane beside the row counts too, if it is as far away as a next lane would be, or has 3 to 15 clear bands: a ladder half outside the frame. A ruler has more marks, the edge of a tray fewer.
  const several = (x) => { const all = rises(x), n = all.filter((v) => v > Math.max(...all) / 3).length; return n > 2 && n < 16; };
  const loud = found.filter((f, i) => high[i] > Calc.K.loud * Math.max(...high) && inside.every((x) => Math.abs(f - x) > wells.pitch * 0.35) && (f > inside[0] && f < inside.at(-1) || dark && (inside.every((x) => Math.abs(f - x) > wells.pitch * 0.85) || several(f)))).length;
  if (!found.unsure && found.length >= inside.length && loud > (dark ? 0 : 1)) inside.length = 0; // lanes that are not certain themselves, or fewer than the wells, prove nothing
  // The wells are not certain: a second network looks once more. If the lanes are not certain either, its row counts, and stays marked as uncertain.
  const agree = (row, near = 0.25, part = 0.7) => { const all = found.map(rise), strong = found.filter((_, i) => all[i] > Calc.K.loud * Math.max(...all)); return strong.filter((f) => row.some((x) => Math.abs(f - x) < row.pitch * near)).length >= strong.length * part; }; // most lanes with clear bands must lie on the row
  const again = !count && !wells.sure ? kept(`plain ${flatKey(g, 0)}`, () => Wells.find(viewOf(g), g.quad, false, Wells.plain)) : [], other = found.unsure && again.sure && agree(again) ? again.filter((x) => x > 0 && x < 1) : [];
  // With dark bands that row can miss a lane at the side: a lane with clear bands that lies one step further belongs to it.
  if (other.length && dark) {
    const all = found.map(rise), strong = found.filter((_, i) => all[i] > Calc.K.loud * Math.max(...all)), at = (x) => strong.find((f) => Math.abs(f - x) < again.pitch * Calc.K.nextTo && Math.min(f, 1 - f) > again.pitch / 2); // half a step from the edge there is no room for a lane
    for (let f; (f = at(other[0] - again.pitch)); ) other.unshift(f);
    for (let f; (f = at(other.at(-1) + again.pitch)); ) other.push(f);
  }
  let xs = other.length ? Object.assign(other, { unsure: true }) : inside.length ? inside.map((x) => found.find((f, i) => Math.abs(f - x) < wells.pitch * 0.15 && high[i] > 0.15 * Math.max(...high)) ?? x) : found;
  const alone = !count && !wells.sure && Math.max(...[wells, again].map((row) => Calc.alike(xs, row.filter((x) => x > 0 && x < 1)))) < 0.6; // no row of wells that looks like these lanes: then the user has to check them
  const unsure = !!xs.unsure || alone || !count && dark && Calc.sparse(xs);
  if (unsure && !count && dark) { // the network for the lanes decides, if at least half of the lanes with clear bands lie on its row; they stay marked as uncertain, and the ladder is only certain if both give the same one
    const seen = kept(`tracks ${flatKey(g, 0)} ${dark}`, () => Wells.tracks.find(viewOf(g), g.quad, dark));
    if (seen.sure && agree(seen, 0.2, 0.5)) xs = Object.assign([...seen], { other: xs.other ?? [...xs] });
  }
  g.lanes = xs.map((x, i) => (old.length === xs.length ? { ...old[i], x, marks: [] } : { x, name: '', show: true, ladder: false, marks: [] }));
  if (later) waits = xs.other ?? null;
  else if (old.length !== xs.length || g.two) guessLadder(g, xs.other);
  else if (certain(g)) findLadder(g);
  g.away = []; g.auto = JSON.stringify(g.lanes); g.unsure = unsure; // only a warning, the lanes stay
  return xs.length;
}
// Two rows of one gel nearly always hold the same ladder. Where a row leaves it open, the scores of both are added. Only a ladder that the user ticked can win that way: added scores alone name a wrong one too easily.
// sure: the ladder of each row that was certain before the rows were compared.
function bothRows(pair, sure = []) {
  const mine = ownLadders('dna'), of = laddersFor('dna'); if (!mine.length || pair.some((k) => k.strange) || pair.every((k) => certain(k) && laddersOf(k).length)) return;
  const best = pair.map((k) => { // per ladder the lane that fits it best, from the lanes that look like a ladder already
    const marked = k.lanes.filter((l) => l.ladder), peaks = (marked.length ? marked : k.lanes).map((l) => [l, Calc.fine(profileOf(k, l), Calc.K.least)]).filter(([, P]) => P.length > 4);
    return Object.fromEntries(Object.keys(of).map((key) => [key, peaks.map(([l, P]) => ({ l, score: Calc.fit(P, of[key].sizes, of[key].bright, Calc.CURVE.dna).score })).sort((p, q) => q.score - p.score)[0] ?? { score: 0 }]));
  });
  const all = Calc.among(of, (key) => best[0][key].score + best[1][key].score).map((key) => { const sum = best[0][key].score + best[1][key].score; return { key, sum, v: sum + (mine.includes(key) ? Calc.K.own : 0) }; }).sort((p, q) => q.v - p.v), [first, next] = all;
  if (!mine.includes(first.key) || first.sum < Calc.K.bothRows || first.v - next.v < Calc.K.close || best.some((b) => !b[first.key].l)) return;
  if (sure.some((key) => key && key !== first.key)) return; // a row that is certain of another one
  pair.forEach((k, i) => {
    if (certain(k) && laddersOf(k).length) return;
    const l = best[i][first.key].l; if (k.kind !== 'dna') setKind(k, 'dna');
    if (!l.ladder) Object.assign(l, { ladder: true, name: 'M' });
    k.ladder = first.key; k.others = []; for (const m of k.lanes) if (!sure[i] || m.key === first.key) m.key = ''; /* a second kind of ladder in a row that was certain keeps its name */ if (best[i][first.key].score >= Calc.K.bothOwn) findLadder(k); for (const m of k.lanes) if (m.key) m.marks = Calc.allLarge(m.marks, of[m.key]); k.auto = JSON.stringify(k.lanes); // a row that fits badly by itself gets the name, but no sizes: they could be a band off
  });
}
// Two rows of wells: the same photo twice, each with the frame around one row and its own lanes, ladder and sizes.
function splitRows(g) {
  const at = secondRow(g) || g.two || 0.5, to = Calc.project(g.quad), copy = (id, top, bottom) => {
    const k = { ...JSON.parse(JSON.stringify(g)), id };
    moveFrame(k, [to(0, top), to(1, top), to(1, bottom), to(0, bottom)]);
    Object.assign(k, { notes: k.notes.filter((n) => n.y >= 0 && n.y <= 1), others: [], two: 0, single: true, loose: null, seen: [], away: [], top: null, front: null });
    setTone(k);
    k.lanes = k.lanes.map(({ not, more, off, ...l }) => ({ ...l, name: '', expect: '', group: '', vals: [], ladder: false, key: '', marks: [] })); // one comb made both rows, so the lanes of the whole gel hold for each
    guessLadder(k, null, true);
    k.auto = JSON.stringify(k.lanes);
    return k;
  };
  const id = nextId++;
  photos.set(id, photos.get(g.id));
  const pair = [copy(g.id, 0, at), copy(id, at, 1)], [a, b] = pair, has = (k) => k.lanes.some((l) => l.ladder), sure = pair.map((k) => (certain(k) && laddersOf(k).length ? k.ladder : ''));
  if (!g.picked && has(a) && has(b)) { // one gel, so nearly always one ladder
    if (a.ladder === b.ladder) { // the same in both: then judge them together
      const which = (of) => Calc.which(of.flatMap((k) => k.lanes.filter((l) => l.ladder).map((l) => lineOf(k, l))), laddersFor('dna'), Calc.CURVE.dna), r = which(pair), each = pair.map((k) => which([k]));
      if (each.some((q) => q.speck && !firm('dna', q))) for (const k of pair) { k.others = k.others.length ? k.others : [r.next]; for (const l of k.lanes) l.marks = []; } // it does not fit one of the two, so the other may be chance
      else if (r.key === a.ladder && !r.others.length && firm('dna', r) && !pair.some((k) => k.strange)) for (const k of pair) if (!certain(k)) { k.others = []; findLadder(k); }
    } else if (certain(a) || certain(b)) { // one of the two may well be wrong: the user chooses
      [a.others, b.others] = [[...new Set([...a.others, b.ladder])], [...new Set([...b.others, a.ladder])]];
      for (const k of pair) for (const l of k.lanes) l.marks = [];
    }
    for (const k of pair) k.auto = JSON.stringify(k.lanes);
  }
  if (!g.picked) bothRows(pair, sure);
  loosen(g); a.pair = b.pair = g.id;
  S.gels.splice(S.gels.indexOf(g), 1, ...pair);
  now = g.id;
}
const foundText = (g) => (g.unsure ? 'lanesUnsure' : 'lanesFound');
let ahead = 0; // how far the last ladder that was looked for leads the next one
let surelyOver = false; // the last gel that was looked at lies upside down, and turned over the ladder is certain
const firm = (kind, r) => r.score >= Calc.K.firm[kind] + (r.speck ? Calc.K.extra : 0); // a good enough fit
const certain = (g) => !g.others.length && !g.upside; // wrong sizes are worse than none: if it is not certain, the user chooses first
// Many ladders look alike. Those the lab has settle a close call, and if none are ticked the protein ladder that was chosen last does. Not so for DNA: many labs use a 100 bp and a 1 kb ladder in turn.
const ownLadders = (kind) => { const mine = recall('my-ladders', []).filter((k) => Ladders[k]?.kind === kind); return mine.length || kind === 'dna' ? mine : [recall('ladder-protein', 'pp')]; };
const laddersFor = (kind) => Object.fromEntries(Object.entries(Ladders).filter(([, l]) => l.kind === kind).map(([k, l]) => { const mine = ownLadders(kind), own = mine.includes(k); return [k, { ...l, own, only: own && kind === 'dna' && mine.length > 1 }]; })); // only: the user ticked which DNA ladders the lab has
// An outer lane often has a ruler in it. This is the half away from it.
const clearHalf = (g, l) => { const [a, b] = Calc.borders(g.lanes.map((k) => k.x), l.x), mid = (a + b) / 2; return l.x <= Math.min(...g.lanes.map((k) => k.x)) ? [mid, b] : [a, mid]; }; // by place: the user can change the order
const lineOf = (g, l) => (l.ruled ? Calc.profile(baseOf(g), g.tone.dark, clearHalf(g, l)) : profileOf(g, l)); // ruled: the ladder was only found on that half, so its marks stay with it
// The other lanes once more, with the nearest ladder as the measure: a second kind of ladder is often weaker or has more bands in between. Dark bands are mostly a protein gel. Gives the lanes that became a ladder. ticked: only the ladders the user has.
function moreLadders(g, ticked = false) {
  const known = g.lanes.filter((l) => l.ladder && l.marks.length > 4); if (g.kind !== 'dna' || g.tone.dark || g.picked || !certain(g) || !known.length) return [];
  const profiles = g.lanes.map((l) => profileOf(g, l)), dna = laddersFor('dna'), own = ownLadders('dna'), mine = Object.fromEntries(own.map((k) => [k, dna[k]])), most = Math.max(0, ...profiles.flatMap((p) => Calc.fine(p, Calc.K.least)).map((p) => p.rise));
  return g.lanes.filter((l, i) => {
    if (l.ladder) return false;
    const by = known.reduce((p, q) => (Math.abs(q.x - l.x) < Math.abs(p.x - l.x) ? q : p)), look = (p) => Calc.beside(by.marks, Calc.fine(p, Calc.K.least), dna, ladderOf(g, by), most), lean = (p) => Calc.along(by.marks, Calc.fine(p, Calc.K.least), mine, most);
    const away = i === 0 || i === g.lanes.length - 1 ? Calc.profile(baseOf(g), g.tone.dark, clearHalf(g, l)) : null; // a ruler in an outer lane
    let seen = profiles[i], hit = look(seen); if (ticked && hit && !own.includes(hit.key)) hit = null; if (!hit && away) { hit = look(away); if (hit && !own.includes(hit.key)) hit = null; if (hit) seen = away; }
    const near = !!hit; hit ??= lean(seen); if (!hit && away) { hit = lean(away); if (hit) seen = away; }
    if (!hit) return false;
    let marks = Calc.finish(hit, dna[hit.key].sizes, Calc.fine(seen, Calc.K.faintest), dna[hit.key].bright, true); if (!near) marks = Calc.allLarge(marks, dna[hit.key]);
    if (ticked && Calc.beyond(marks, Calc.fine(seen), dna[hit.key].sizes)) return false; // a strong band without a size: then the sizes can be one band off
    return Object.assign(l, { ladder: true, key: hit.key === g.ladder ? '' : hit.key, name: 'M', marks }, seen === away ? { ruled: true } : {});
  });
}
// Which lanes are the ladder, and which ladder? What the user chose stays: the kind of gel and the ladder.
function guessLadder(g, other = null, half = false) { readLadder(g, other, half); sameBands(g); }
function readLadder(g, other, half) { // other: lanes that were possible too; half: one of two rows, where strong bands alone say too little
  const profiles = g.lanes.map((l) => profileOf(g, l)), outer = (i) => i === 0 || i === g.lanes.length - 1, away = (i) => Calc.profile(baseOf(g), g.tone.dark, clearHalf(g, g.lanes[i])), blue = !g.chosen && !g.picked && g.tone.dark && Calc.isBlue(flatOf(g)), kinds = g.chosen || g.picked ? [g.kind] : blue ? ['protein'] : ['protein', 'dna']; // light bands: nearly always DNA, so a protein ladder must be a clear one
  // With dark bands the lanes that look like a ladder come first, and only those say which ladder it is: a sample can fit some ladder just as well.
  let near = null, none = false;
  const looks = g.tone.dark && !g.picked && !half && kinds.includes('protein') && profiles.length > 2, seen = (list) => Calc.ladderLanes(list, laddersFor('protein'), Calc.CURVE.protein), over = profiles.map((p) => p.slice().reverse()), only = (list, on = near) => (on ? list.map((p, i) => (on[i] ? p : new Float64Array(p.length))) : list);
  if (looks) { near = seen(profiles); none = !near; }
  const fit = (list, of = kinds) => of.map((kind) => ({ kind, ...Calc.which(list, g.picked ? { [g.ladder]: { sizes: sizesOf(g), bright: Ladders[g.ladder]?.bright ?? [] } } : laddersFor(kind), Calc.CURVE[kind], kind === 'dna' && !g.tone.dark) })).sort((a, b) => b.score - a.score - (near && a.kind !== b.kind ? (b.kind === 'dna' ? 1 : -1) * Calc.K.dnaToo : 0) || (a.kind === 'dna' ? -1 : 1)), all = none ? [{ kind: 'protein', key: null, score: 0, others: [] }] : fit(only(profiles));
  // A gel that is clearly higher than wide is nearly always agarose, also with dark bands. There a DNA ladder may win from all lanes, if it fits well and no protein ladder comes near.
  const [wide, tall] = Calc.frameSize(g.loose ?? g.quad), high = looks && kinds.includes('dna') && tall >= wide * Calc.K.tall, free = high ? { kind: 'dna', ...Calc.which(profiles, laddersFor('dna'), Calc.CURVE.dna) } : null, wins = free?.key && firm('dna', free) && free.score - (all.find((f) => f.kind === 'protein')?.score ?? 0) >= Calc.K.dnaToo;
  if (wins) { all.splice(0, all.length, free); near = null; none = false; }
  const r = all.find((f) => all.length < 2 || g.tone.dark || f.kind === 'dna' || f.score >= Calc.K.second);
  surelyOver = false; ahead = r.ahead ?? 0;
  const w = wellsOf(g), rightWay = w.sure && w.top >= 0 && w.top <= Wells.HIGH; // a clear row of wells at the top: then it does not lie upside down, whatever the ladder looks like
  if (rightWay) g.upside = false;
  else if (!g.picked && (r.kind === 'protein' && r.key || g.tone.dark && kinds.includes('protein'))) { const back = near ?? (none ? seen(over) : null), o = none && !back ? { score: 0 } : fit(only(over, back), ['protein'])[0]; g.upside = o.score - Math.max(r.score, blue && !none ? fit(only(profiles), ['dna'])[0].score : 0) >= Calc.K.upside; /* the gel must fit badly this way up, by any ladder */ surelyOver = g.upside && o.sure; }
  for (const l of g.lanes) { l.ladder = false; l.key = ''; l.marks = []; delete l.ruled; }
  delete g.strange;
  g.others = r.others;
  const twice = g.tone.dark && !g.single && !g.chosen && !g.picked && w.sure && w.clear ? w.two : 0; // a clear second row of wells: a protein gel has only one
  g.two = twice || (!g.single && kinds.includes('dna') && !(r.key && r.kind === 'protein') ? secondRow(g) : 0); // a protein gel has one row
  const rows = g.two ? Calc.twoRows(profiles, laddersFor('dna'), Calc.CURVE.dna, g.two) : [];
  if (g.tone.dark && !g.chosen && !g.picked && !twice && !rows.some(Boolean)) g.two = 0; // dark bands are mostly a protein gel or a blot, so there a DNA ladder must confirm it
  if (!g.two && !g.single && !g.chosen && !g.picked) g.two = twoLadders(g);
  if (g.two && !g.picked) { // ladder lanes, but no sizes: those differ per row
    g.others = []; g.upside = surelyOver = false;
    if (g.kind !== 'dna') setKind(g, 'dna');
    rows.forEach((yes, i) => { if (yes) Object.assign(g.lanes[i], { ladder: true, name: 'M' }); });
    return;
  }
  if (!r.key && near) { // a ladder by its looks, but none of the list fits well enough
    const P = profiles.filter((_, i) => near[i]).map((p) => Calc.fine(p)), of = laddersFor('protein'), worth = Object.keys(of).map((k) => [k, P.reduce((t, p) => t + Calc.fit(p, of[k].sizes, of[k].bright, Calc.CURVE.protein).score, of[k].own ? Calc.K.own : 0)]).sort((p, q) => q[1] - p[1]);
    if (g.kind !== 'protein') setKind(g, 'protein'); g.ladder = worth[0][0]; g.others = [worth[1][0]]; near.forEach((yes, i) => { if (yes) Object.assign(g.lanes[i], { ladder: true, name: 'M' }); });
    return;
  }
  if (none && high && ownLadders('dna').length && g.kind !== 'dna') setKind(g, 'dna'); // the user works with DNA ladders
  if (none) return; // no lane looks like a ladder: a sample that fits one by chance is no ladder either
  if ((!r.key || r.kind === 'dna' && (r.others.length || !firm('dna', r))) && !half && !g.tone.dark && !g.two && !g.picked && g.lanes.length > 1 && kinds.includes('dna')) { // a ruler in an outer lane spoils the fit: once more without that half, and then only a firm fit with a ladder the lab has
    const q = Calc.which(profiles.map((p, i) => (outer(i) ? away(i) : p)), laddersFor('dna'), Calc.CURVE.dna, true);
    if (q.key && !q.others.length && firm('dna', q) && ownLadders('dna').includes(q.key)) { if (g.kind !== 'dna') setKind(g, 'dna'); g.ladder = q.key; g.others = []; ahead = q.ahead ?? 0; q.marks.forEach((m, i) => { if (m && ownLadders('dna').includes(q.keys[i])) Object.assign(g.lanes[i], { ladder: true, key: q.keys[i] === q.key ? '' : q.keys[i], name: 'M', marks: m }, outer(i) ? { ruled: true } : {}); }); flatTops(g); toMiddle(g); return; }
  }
  if (!r.key) { // marked without sizes: the user says which ladder it is
    const s = !half && !g.tone.dark && !g.two && !g.picked && kinds.includes('dna') && Calc.strong(profiles, laddersFor('dna'), Calc.CURVE.dna);
    if (s) { if (g.kind !== 'dna') setKind(g, 'dna'); g.ladder = s.key; g.others = [s.next]; Object.assign(g.lanes[s.i], { ladder: true, name: 'M' }); }
    return;
  }
  if (other && !g.picked && !g.others.length) { // only certain if the other lanes give the same ladder
    const is = g.lanes.filter((_, i) => near?.[i]).map((l) => other.reduce((p, x) => (Math.abs(x - l.x) < Math.abs(p - l.x) ? x : p))), q = fit(only(other.map((x) => Calc.profile(baseOf(g), g.tone.dark, Calc.borders(other, x))), near && other.map((x) => is.includes(x))), [r.kind])[0];
    if (q.key !== r.key || q.others.length) g.others = [...new Set([q.key, ...q.others, r.next])].filter((k) => k && k !== r.key).slice(0, 3);
  }
  if (!g.picked && !g.others.length && !firm(r.kind, r)) g.others = [r.next]; // a poor fit: that can be a sample, or a ladder that lies upside down
  const own = ownLadders(r.kind); // a ladder the lab does not use is never certain
  if (!g.picked && own.length && !own.includes(r.key)) g.others = [...new Set([...g.others.filter((k) => own.includes(k)), ...own, ...g.others])].slice(0, 3);
  if (r.kind === 'protein' && !g.picked && tall < wide * Calc.K.tall && recall('my-ladders', []).some((k) => Ladders[k]?.kind === 'protein')) { // the lab ticked its protein ladder; a gel that is clearly higher than wide is nearly always agarose
    const mine = { [own[0]]: Ladders[own[0]] }, sure = (list) => list.every((m, i) => { // two strong bands without a size: then it is another ladder after all
      if (!m) return true; const all = Calc.fine(profiles[i]), named = (p) => m.some((q) => Math.abs(q.y - p.y) < 0.004), mid = Calc.at(Calc.sort(all.filter(named).map((p) => p.rise)), 0.5); return all.filter((p) => p.y < 0.87 && p.rise > mid / 2 && !named(p)).length < 2;
    });
    if (own.includes(r.key) && firm('protein', r) && sure(r.marks)) g.others = g.others.filter((k) => own.includes(k)); // no doubt because of ladders the lab does not have
    if (own.length === 1 && !certain(g) && !g.upside) { // one ladder: then only its fit counts, and it must fit better this way up
      const solo = Calc.which(only(profiles), mine, Calc.CURVE.protein);
      if (solo.key && !solo.speck && solo.score >= Calc.K.firm.protein - 1 && sure(solo.marks) && solo.score > Calc.which(only(over), mine, Calc.CURVE.protein).score) { Object.assign(r, solo); g.others = []; }
    }
  }
  if (r.kind === 'dna' && g.tone.dark && kinds.length > 1 && !g.others.length && !(wins && ownLadders('dna').includes(r.key))) g.others = [r.next]; // dark bands: a sample on a protein gel can fit a DNA ladder well, so the user confirms it
  if (r.kind === 'dna' && !g.picked && !g.others.length && r.marks.some((m, i) => m && Calc.beyond(m, Calc.fine(profiles[i]), sizesOf({ ...g, ladder: r.key, others: [] }, { key: r.keys[i] === r.key ? '' : r.keys[i] })) > 1)) { g.others = [r.next]; g.strange = true; } // strong bands without a size: another brand, and then nothing below may make it certain again
  if (r.kind !== g.kind) setKind(g, r.kind);
  g.ladder = r.key;
  const strict = r.kind === 'dna' && g.tone.dark && !g.picked && certain(g); // dark bands: a name from the clearest lane may not take along a lane that fits badly itself
  r.marks.forEach((m, i) => { if (m && (!strict || r.own[i] >= Math.min(Calc.K.firm.dna, Math.max(...r.own)))) Object.assign(g.lanes[i], { ladder: true, key: r.keys[i] === r.key ? '' : r.keys[i], name: 'M', marks: certain(g) ? m : [] }); });
  if (near) g.lanes.forEach((l, i) => { if (near[i] && !l.ladder) Object.assign(l, { ladder: true, name: 'M', marks: certain(g) ? Calc.ladder(Calc.fine(profiles[i]), sizesOf(g, l), Ladders[g.ladder]?.bright ?? [], Calc.CURVE[g.kind]) : [] }); });
  moreLadders(g);
  smallEnd(g);
  flatTops(g);
  toMiddle(g);
}
const toMiddle = (g, only = null) => { for (const l of g.lanes) if (l.ladder && l.marks.length && (!only || l === only)) { const P = lineOf(g, l), at = l.marks.map((m) => m.y), thick = Ladders[ladderOf(g, l)]?.bright ?? [], own = Calc.amid(P, at, Calc.fine(P).map((p) => p.y)), all = Calc.amid(P, at); l.marks = l.marks.map((m, i) => ({ ...m, y: (thick.includes(m.size) ? all : own)[i] })); } }; // a thick band often splits in two
const smallEnd = (g, again = false) => { // again: the marks are in the middle of their bands by now, and this needs the peaks they came from
  for (const l of g.lanes) if (l.ladder && l.marks.length && ladderOf(g, l) === 'pp') { const P = Calc.fine(profileOf(g, l), Calc.K.faintest), top = (y) => P.filter((p) => Math.abs(p.y - y) < 0.015).reduce((p, q) => (p && p.rise >= q.rise ? p : q), null)?.y ?? y; const own = l.marks; l.marks = Calc.lower(again ? own.map((m) => ({ ...m, y: top(m.y) })) : own, P).map((m) => (m.size > 37 ? own.find((k) => k.size === m.size) : m)); } // above 37 nothing moves: there two bands can lie within one reach of top()
};
// Still open which ladder it is, often because of one the lab does not have. If the user ticked several, only those compete: a fair fit that leads clearly then counts.
function amongMine(g) {
  const mine = Object.fromEntries(Object.entries(laddersFor('dna')).filter(([, l]) => l.own).map(([k, l]) => [k, { ...l, only: false }]));
  if (!g.others.length || g.strange || g.upside || g.two || g.picked || g.tone.dark || g.kind !== 'dna' || Object.keys(mine).length < 2 || JSON.stringify(g.lanes) !== g.auto || rowsOfGel(g).length > 1) return; // what the user changed stays; with two rows one row can contradict the other
  const lanes = g.lanes.map((l) => profileOf(g, l)), q = Calc.which(lanes, mine, Calc.CURVE.dna, true);
  if (!q.key || q.others.length || q.speck || q.score < Calc.K.mine || q.ahead < 2 || g.lanes.some((l, i) => l.ladder && !q.marks[i])) return; // a ladder lane that does not fit in: the question stays
  const any = laddersFor('dna'); if (Calc.which(lanes, any, Calc.CURVE.dna, true).score > q.score + Calc.K.own || Calc.which(lanes.map((p) => p.slice().reverse()), any, Calc.CURVE.dna, true).score > q.score) return; // one that is not ticked fits far better, or the gel lies upside down
  g.ladder = q.key; g.others = [];
  g.lanes.forEach((l, i) => Object.assign(l, q.marks[i] ? { ladder: true, key: q.keys[i] === q.key ? '' : q.keys[i], name: 'M', marks: q.marks[i] } : {}));
  flatTops(g); toMiddle(g); g.auto = JSON.stringify(g.lanes);
}
// A lane with the same bands at the same heights as a ladder lane is that ladder too.
function sameBands(g) {
  if (g.kind !== 'dna' || g.picked || g.upside || g.two || !g.lanes.some((l) => l.ladder)) return;
  const [least, part, n] = Calc.K.sameBands, lists = g.lanes.map((l) => { const all = Calc.fine(lineOf(g, l)).filter((p) => p.y > 0.04 && p.y < 0.97), top = Math.max(0, ...all.map((p) => p.rise)); return all.filter((p) => p.rise > top * least).sort((p, q) => p.y - q.y); });
  const more = g.lanes.filter((l, i) => !l.ladder && g.lanes.some((k, j) => { if (!k.ladder) return false; const q = Calc.matched(lists[j], lists[i]); return q.n >= n && q.part >= part; }));
  for (const l of more) { Object.assign(l, { ladder: true, name: 'M' }); if (certain(g)) findLadder(g, l); }
}
// The name was still open in the frame before the crop. In the cropped frame the ladder can fit well: then it counts, if it is the same ladder as was suggested and leads the next one clearly.
function lookAgain(g) {
  if (g.tone.dark || g.picked || g.pair || g.two || g.upside || g.kind !== 'dna' || !g.others.length || !g.lanes.some((l) => l.ladder) || JSON.stringify(g.lanes) !== g.auto) return; // what the user changed stays
  const was = structuredClone({ lanes: g.lanes, others: g.others, ladder: g.ladder, kind: g.kind, two: g.two, upside: g.upside });
  guessLadder(g);
  if (g.two && g.kind === was.kind && wellsOf(g).two) g.auto = JSON.stringify(g.lanes); // only now the wells clearly show a second row: then that is the question
  else if (g.kind !== was.kind || g.two || !certain(g) || g.ladder !== was.ladder || ahead < 1 || was.lanes.some((l, i) => l.ladder && !g.lanes[i].ladder)) Object.assign(g, was); else g.auto = JSON.stringify(g.lanes);
}
// The name is still open, but that can hang on where the frame happens to end. Read in six frames that end a little elsewhere: certain in at least two and nowhere another name, then the name is certain. A size that lies elsewhere in one of them, or shares its place with another size, stays empty; with more than two such sizes the question stays. None certain in the first three: then the rest is not read.
function inFrames(g) {
  const own = ownLadders('dna'), { agree, frames, apart } = Calc.K;
  if (g.tone.dark || g.picked || g.two || g.upside || g.strange || g.kind !== 'dna' || !g.others.length || !own.includes(g.ladder) || !g.lanes.some((l) => l.ladder) || JSON.stringify(g.lanes) !== g.auto) return; // what the user changed stays
  const at = Calc.project(g.quad), w = wellsOf(g), seen = [], had = [...cache], back = () => { cache.clear(); for (const [key, v] of had) cache.set(key, v); }; // the other frames may not push out what is known of this one
  for (const [n, [t, b]] of frames.entries()) {
    if (n === 3 && !seen.length) return back();
    const k = { ...structuredClone(g), chosen: true }; moveFrame(k, [at(0, t), at(1, t), at(1, b), at(0, b)]); if (k.lanes.length !== g.lanes.length) continue;
    kept(wellsKey(k), () => Object.assign([...w], w, { top: (w.top - t) / (b - t), two: w.two && (w.two - t) / (b - t) })); // the same wells, seen from this frame
    Calc.floor = Calc.K.lane; try { guessLadder(k); } finally { Calc.floor = 0; }
    if (k.strange) return back();
    if (k.kind !== 'dna' || k.two || !certain(k) || !k.lanes.some((l) => l.ladder && l.marks.length > 4)) continue;
    if (k.ladder !== g.ladder || k.lanes.some((l) => l.ladder && Calc.beyond(l.marks, Calc.fine(profileOf(k, l)), sizesOf(k, l)) > 1)) return back(); // another name, or strong bands without a size: another brand
    const from = Calc.project(k.quad); seen.push(k.lanes.map((l) => ({ ...l, marks: l.marks.map((m) => ({ ...m, y: at.back(...from(l.x, m.y))[1] })) })));
  }
  back();
  if (seen.length < agree) return;
  let moved = 0;
  const lanes = g.lanes.map((l, i) => {
    const all = seen.map((k) => k[i]), { ladder, key, name, ruled } = all[0]; if (!ladder || key && !own.includes(key) || all.some((k) => !k.ladder || k.key !== key)) return l;
    const marks = all.flatMap((k) => k.marks), sizes = [...new Set(marks.map((m) => m.size))], ys = (s) => Calc.sort(marks.filter((m) => m.size === s).map((m) => m.y));
    moved = Math.max(moved, sizes.filter((s) => ys(s).at(-1) - ys(s)[0] >= apart).length);
    const good = sizes.filter((s) => { const y = ys(s); return y.length >= agree && y.at(-1) - y[0] < apart && marks.every((m) => m.size === s || Math.abs(m.y - Calc.at(y, 0.5)) >= apart / 2); });
    return { ...l, ladder, key, name, marks: good.map((s) => ({ ...marks.find((m) => m.size === s), y: Calc.at(ys(s), 0.5) })).sort((a, b) => a.y - b.y), ...(ruled ? { ruled } : {}) };
  });
  if (moved > 2 || lanes.some((l, i) => l === g.lanes[i] && l.ladder) || !lanes.some((l) => l.marks.length > 4)) return; // a ladder lane on which they do not agree: the question stays
  g.lanes = lanes; g.others = []; toMiddle(g); g.auto = JSON.stringify(g.lanes);
}
// Once more for a second ladder, now that the frame and the name are final. What the user changed stays.
function secondLadder(g) { if (JSON.stringify(g.lanes) !== g.auto) return; for (const l of moreLadders(g, true)) toMiddle(g, l); g.auto = JSON.stringify(g.lanes); }
// The crop can show the row of wells better than the first frame did. If it then has as many wells as a usual comb and the lanes do not, the wells count. A lane on a well stays as it is.
function wholeComb(g) {
  const w = wellsOf(g), row = w.sure ? w.filter((x) => x > 0 && x < 1) : [], usual = (list) => Wells.COMBS.includes(list.length);
  if (g.tone.dark || g.kind !== 'dna' || g.picked || g.pair || g.two || g.upside || !usual(row) || usual(g.lanes) || JSON.stringify(g.lanes) !== g.auto) return;
  const near = (x, l) => Math.abs(l.x - x) < w.pitch * 0.3, high = g.lanes.map((l) => Math.max(0, ...Calc.fine(lineOf(g, l)).map((p) => p.rise))), top = Calc.K.loud * Math.max(...high);
  if (g.lanes.some((l, i) => (l.ladder || high[i] > top) && !row.some((x) => near(x, l)))) return;
  g.lanes = row.map((x) => g.lanes.find((l) => near(x, l)) ?? { x, name: '', show: true, ladder: false, marks: [] }); for (const l of moreLadders(g)) toMiddle(g, l); sameBands(g); g.auto = JSON.stringify(g.lanes);
}
// No ladder found, and the user ticked these two: a lane that looks like one of them very much is marked after all, without sizes. The user says which ladder it is, or that it is none.
function maybeLadder(g) {
  const own = ownLadders('dna'); if (g.kind !== 'dna' || g.tone.dark || g.picked || g.two || g.upside || g.lanes.some((l) => l.ladder) || !Order.keys.every((k) => own.includes(k))) return;
  const s = Order.lane(g.lanes.map((l) => profileOf(g, l))); if (!s) return;
  g.ladder = s.key; g.others = [s.next]; Object.assign(g.lanes[s.i], { ladder: true, name: 'M' }); g.auto = JSON.stringify(g.lanes);
}
// The program asks which ladder it is, and the user ticked these two: then the one that the lane looks like most goes first, also if it was not offered yet. The question and the other answers stay.
function likelyFirst(g) {
  if (g.kind === 'protein' && !g.picked && g.others.length) { // a protein ladder the user ticked goes before one that is not ticked
    const mine = recall('my-ladders', []).filter((k) => Ladders[k]?.kind === 'protein'), key = mine.includes(g.ladder) ? null : g.others.find((k) => mine.includes(k));
    if (key) { g.others = [g.ladder, ...g.others.filter((k) => k !== key)]; g.ladder = key; }
    return;
  }
  const all = [g.ladder, ...g.others], own = ownLadders('dna'), lanes = g.lanes.filter((l) => l.ladder);
  if (g.kind !== 'dna' || g.tone.dark || g.picked || g.two || g.upside || !g.others.length || !lanes.length || lanes.some((l) => l.key || l.marks.length) || !Order.keys.every((k) => own.includes(k))) return;
  const key = Order.first(lanes.map((l) => profileOf(g, l)));
  if (key !== g.ladder) { g.others = all.filter((k) => k !== key); g.ladder = key; }
}
function findLadder(g, only = null) {
  for (const l of g.lanes) if (l.ladder && (!only || l === only)) l.marks = Calc.ladder(Calc.fine(lineOf(g, l)), sizesOf(g, l), Ladders[ladderOf(g, l)]?.bright ?? [], Calc.CURVE[g.kind]);
  flatTops(g, only);
  toMiddle(g, only);
}
const flatTops = (g, only = null) => { // overexposed bands, and large sizes that are one band off
  for (const l of g.lanes) if (g.kind === 'dna' && l.ladder && l.marks.length && (!only || l === only)) { const P = lineOf(g, l), sizes = sizesOf(g, l), bright = Ladders[ladderOf(g, l)]?.bright ?? []; l.marks = Calc.noCount(Calc.slid(Calc.flat(Calc.upper(l.marks, Calc.fine(P, Calc.K.faintest), sizes, bright), P, sizes, bright), P, sizes, bright), { sizes, bright }); }
};
function shift(g, by) { // moves the values along the bands that were found
  for (const l of g.lanes) if (l.ladder) { const sizes = sizesOf(g, l); l.marks.sort((a, b) => a.y - b.y); l.marks = l.marks.map((m) => { const i = sizes.indexOf(m.size), s = i < 0 ? undefined : sizes[i + by]; return s ? { y: m.y, size: s } : { y: m.y }; }); }
}
const laddersOf = (g) => g.lanes.filter((l) => l.ladder && l.marks.filter((m) => m.size).length > 1);
// The kinds of ladder with sizes in this gel, from left to right. With more than one they are called M1, M2 and so on.
const ladderSets = (g) => { const sets = new Map(); for (const k of rowsOfGel(g)) for (const l of natural(k).filter((m) => m.ladder)) { const name = ladderName(k, l), key = `${ladderOf(k, l)} ${name}`, set = sets.get(key) ?? { key: ladderOf(k, l), name, lanes: [] }; if (k === g) set.lanes.push(l); sets.set(key, set); } const list = [...sets.values()]; list.forEach((s, i) => { s.mark = list.length > 1 ? `M${i + 1}` : 'M'; }); return list.filter((s) => s.lanes.length); };
const show = (g, size) => (g.unit === 'kb' ? num(size / 1000, size < 10000 ? 2 : 1) : num(size, size < 10 ? 1 : 0));

// ---------- what is in each lane ----------
// The name the user typed, else what the lane holds. Samples without a name are counted from left to right.
function labelOf(g, l) {
  const role = roleOf(l);
  if (role === 'ladder' && (!l.name || l.name === 'M')) return ladderSets(g).find((s) => s.lanes.includes(l)).mark;
  return l.name || (['neg', 'pos', 'uncut', 'empty'].includes(role) ? t('short_' + role) : String(numberOf(g, l)));
}
function setRole(g, l, role) {
  const was = l.ladder;
  l.ladder = role === 'ladder'; l.role = l.ladder ? '' : role;
  if (l.name === 'M' && was && !l.ladder) l.name = '';
  if (was !== l.ladder) { l.marks = []; if (l.ladder && certain(g)) findLadder(g, l); }
}
// Bands in a lane that stand out against the strongest in the other lanes. Not at the edges, where the dye front is, and not the wells: those come back at the same height in nearly every lane.
const peaksOf = (g) => kept(`peaks ${toneKey(g.tone)} ${flatKey(g, PREVIEW)} ${g.kind} ${g.lanes.map((l) => [l.x, l.ladder, !!l.ruled])}`, () => {
  const all = g.lanes.map((l) => Calc.fine(lineOf(g, l)).filter((p) => p.y > 0.06 && p.y < 0.96)), well = ({ y, rise }) => y < 0.2 && g.lanes.length > 3 && all.filter((list) => list.some((p) => Math.abs(p.y - y) < 0.015 && (g.tone.dark || p.rise > rise * 0.1))).length >= g.lanes.length * 0.8; // ripples in the other lanes do not make a strong band a row of wells; with dark bands the torn wells differ more
  const found = Trouble.bands(all.map((list) => list.filter((p) => !well(p))), g.kind === 'protein', g.lanes.map((l) => l.ladder), (i, p) => Calc.across(baseOf(g), g.tone.dark, natural(g).map((l) => l.x), g.lanes[i].x, p.y));
  return Object.assign(new Map(found.map((list, i) => [g.lanes[i].x, list])), { low: found.low });
});
// An outer lane with a ruler in it: Trouble.bands trusts nothing there. The half away from the ruler still shows the clear bands. Not at the edge of the gel and not at the wells.
function besideRuler(g, l, gap, strong) {
  const half = clearHalf(g, l), w = wellsOf(g), row = w.sure && w.top > 0 && w.top <= Wells.HIGH ? w.top + 0.03 : 0.06;
  const profile = Calc.profile(baseOf(g), g.tone.dark, half), all = Calc.fine(profile), least = Math.max(strong * 0.15, 0.3 * Math.max(0, ...all.filter((p) => p.y > 0.06 && p.y < 0.96).map((p) => p.rise)));
  const bands = Calc.whole(profile, all.filter((p) => p.y > row && p.y < 0.92 && p.clear >= 20 && p.rise > least && Calc.stands(baseOf(g), g.tone.dark, (half[0] + half[1]) / 2, gap * 0.45, p, true))), places = Calc.amid(profile, bands.map((p) => p.y));
  return bands.map((p, i) => ({ ...p, y: places[i], size: sizeAtOf(g, l.x, places[i]) }));
}
// Between the lanes, over the whole width: what is there at one height runs on past the lanes.
const betweenLanes = (g, gap) => kept(`between ${toneKey(g.tone)} ${flatKey(g, PREVIEW)} ${g.lanes.map((l) => l.x)}`, () => { const xs = natural(g).map((l) => l.x), at = xs.slice(1).map((x, i) => (x + xs[i]) / 2); for (let x = xs[0] - gap / 2; x > 0.02; x -= gap) at.unshift(x); for (let x = xs.at(-1) + gap / 2; x < 0.98; x += gap) at.push(x); return at.map((x) => ({ x, P: Calc.fine(Calc.profile(baseOf(g), g.tone.dark, [Math.max(0, x - gap * 0.08), Math.min(1, x + gap * 0.08)]), 0) })); });
function alongEdge(g, l, gap, p) { // a line low in the gel that goes on from side to side is the edge of the gel, not a band
  if (g.kind !== 'dna' || p.y <= 0.8 || g.lanes.length < 3) return false;
  const all = betweenLanes(g, gap), follow = (list) => { let y = p.y, n = 0; for (const { P } of list) { const q = P.filter((k) => Math.abs(k.y - y) < 0.008 && k.rise > 0.35 * p.rise).sort((a, b) => b.rise - a.rise)[0]; if (q) { y = q.y; n++; } } return n; };
  return follow(all.filter((k) => k.x < l.x).reverse()) + follow(all.filter((k) => k.x >= l.x)) >= all.length * 0.9;
}
// weak: also bands under 12% of the strongest one elsewhere, down to 4%, if they rise clearly above the usual peak in this gel (protein: down to 5% in any case). For measuring; the remarks do without them. In a protein gel also the weaker one of two bands that touch.
function bandsIn(g, l, weak = false) {
  const all = peaksOf(g), rises = (list) => list.filter((p) => !p.shared).map((p) => p.rise), usual = (weak && Calc.at(Calc.sort(rises([...all.values()].flat())), 0.5)) || 0, most = Math.max(0, ...g.lanes.filter((k) => k !== l).flatMap((k) => rises(all.get(k.x))));
  const strong = most < all.low * 0.1 ? all.low : most; // nothing but noise beside the front or the low band that the lanes share: then that one is the measure
  const xs = natural(g).map((k) => k.x), gap = xs.length > 1 ? Calc.at(Calc.sort(xs.slice(1).map((x, i) => x - xs[i])), 0.5) : 0.2;
  if (weak && g.kind === 'dna' && !l.ladder && !all.get(l.x).length && (l === g.lanes[0] || l === g.lanes.at(-1))) return besideRuler(g, l, gap, strong);
  const one = all.get(l.x).filter((p) => (p.rise > strong * 0.12 ? Calc.stands(baseOf(g), g.tone.dark, l.x, gap, p) : weak && p.rise > Calc.weakest(strong, usual, g.kind === 'protein') && Calc.stands(baseOf(g), g.tone.dark, l.x, gap, p, true)));
  const extra = weak && !l.ladder && ['dna', 'protein'].includes(g.kind) ? Calc.lone(baseOf(g), g.tone.dark, xs, l.x, gap, strong, all.get(l.x), one).filter((p) => g.kind === 'protein' || (p.clear >= Calc.K.alone && !(wellsOf(g).sure && p.y < wellsOf(g).top + 0.1))) : []; // in DNA gels dust, specks and the edges of wells look like it: there only what is very clear
  const found = Calc.whole(lineOf(g, l), [...one, ...extra].sort((p, q) => p.y - q.y)).filter((p) => !Calc.grainy(p, g.kind === 'protein')); // only now: ripples on the flat top of an overexposed band hold its two edges together
  if (weak && g.kind === 'protein') found.push(...Calc.twins(baseOf(g), g.tone.dark, l.x, gap, Calc.borders(g.lanes.map((k) => k.x), l.x), one).filter((p) => p.rise > strong * 0.05));
  if (weak && !l.ladder && g.kind === 'dna') found.push(...Calc.broad(baseOf(g), g.tone.dark, xs, l.x, gap, lineOf(g, l), strong, found));
  const w = g.kind === 'dna' ? wellsOf(g) : {}, row = w.sure && w.top > 0 && w.top <= Wells.HIGH ? w.top + 0.02 : 0, bands = found.filter((p) => (p.y > row || p.rise > strong / 2) && (l.ladder || !Calc.drawn(baseOf(g), g.tone.dark, xs, l.x, p.y)) && !alongEdge(g, l, gap, p)).sort((a, b) => a.y - b.y); // the edges of a well look like weak bands
  const places = Calc.amid(lineOf(g, l), bands.map((p) => p.y));
  return bands.map((p, i) => ({ ...p, y: places[i], size: sizeAtOf(g, l.x, places[i]) }));
}
// What stands out in this gel: { key, v (for the sentence), advice (which explanation belongs to it) }. Only remarks: the user judges.
// known: the user has said what is in the lanes, so the controls can be judged too.
const measured = (g) => kept(`trouble ${toneKey(g.tone)} ${flatKey(g, PREVIEW)} ${g.lanes.map((l) => l.x)}`, () => { const w = wellsOf(g); return new Map(Trouble.measure(baseOf(g), g.tone.dark, g.lanes.map((l) => l.x), Calc.borders, w.sure && w.top < 0.3 ? w.top : 0).map((m, i) => [g.lanes[i].x, m])); });
// Judged in the frame from before the crop, so that cropping changes nothing about it.
let wideWas = [];
function wideOf(g) {
  if (!hasLoose(g)) return g;
  const key = JSON.stringify(g), had = wideWas.find((w) => w[0] === key); if (had) return had[1] ?? g;
  const k = JSON.parse(key); moveFrame(k, g.loose); const same = k.lanes.length === g.lanes.length; wideWas = [[key, same ? k : null], ...wideWas].slice(0, 6); return same ? k : g;
}
function remarks(gelNow, known = true) {
  const g = wideOf(gelNow);
  const out = [], add = (key, v = {}, advice = '') => out.push({ key, v, advice }), hoped = [...new Set([...expectedIn(g, g.expect), ...g.lanes.flatMap((l) => wantsOf(g, l))])], sized = laddersOf(g).length > 0, shown = natural(g).filter((l) => l.show), ms = measured(g), L = Trouble.LIMIT;
  const faint = g.lanes.length > 0 && [...ms.values()][0].scale < L.faint, found = shown.map((l) => [l, l.ladder ? [] : Trouble.name(ms.get(l.x), g.kind === 'dna').filter((f) => f !== 'smear' || !isRna(g))]), smears = found.filter(([, f]) => f.includes('smear')).length;
  if (!g.lanes.length) add('noLanes', {}, 'faint');
  if (overOf(g).share > L.over) add('over', { p: percent(overOf(g).share) }, 'over');
  if (faint) add('faint', {}, 'faint');
  if (g.unsure && smears * 3 > shown.length) add('lanesSmear', {}, 'many');
  if (!g.lanes.some((l) => l.ladder)) add('noLadder', {}, 'ladder'); else if (!sized) add('noSizes', {}, 'ladder');
  moreRemarks(g, shown, add);
  if (!faint) for (const [l, names] of found) for (const f of names) add(f, { n: numberOf(g, l) }, f);
  if (known) for (const l of shown.filter((k) => !k.ladder)) {
    const role = roleOf(l), n = numberOf(g, l), bands = bandsIn(g, l), size = bands.map((b) => sizeText(g, l, b, true)).filter((x) => x !== '?').slice(0, 3).join(', ') || t('sizeUnknown');
    if (role === 'neg' && bands.length) {
      const low = g.kind === 'dna' && bands.every((b) => b.size && (b.size.limit === '<' || b.size.size <= 100)); // small and low: rather primers than a product
      if (low) add('negDimer', { n, size }, 'dimer'); else if (sized && bands.some((b) => hoped.some((x) => nearTo(b.size, x)))) add('negSame', { n }, 'contamination'); else add('negBand', { n, size }, 'contamination');
    }
    if (role === 'empty' && bands.length) add('emptyBand', { n, size }, 'spill');
    if ((role === 'sample' || role === 'pos') && !bands.length && !found.find(([k]) => k === l)[1].includes('smear')) add(role === 'pos' ? 'posNone' : 'sampleNone', { n }, 'none');
    else if (role === 'pos' && wantsOf(g, l).length && sized && !bands.some((b) => wantsOf(g, l).some((x) => nearTo(b.size, x)))) add('posOther', { n, size: `${l.expect || g.expect} ${g.unit}` }, 'other');
  }
  return out;
}
// Remarks about the same thing in several lanes become one line, with why it happens and how to prevent it.
function remarkList(g, known, before = '') {
  const groups = new Map();
  for (const r of remarks(g, known)) { const key = r.v.size ? r : r.key; groups.set(key, [...groups.get(key) ?? [], r]); }
  return [...groups.values()].map((list) => {
    const { key, v, advice } = list[0], text = before + t('see_' + key, { ...v, n: list.map((r) => r.v.n).join(', ') }), a = TEXT[lang].advice[advice + '_' + g.kind] ?? TEXT[lang].advice[advice];
    if (!a) return el('li', {}, text);
    const [why, how, ...from] = a;
    return el('li', {}, el('details', {}, el('summary', {}, text), el('p', {}, el('b', {}, t('whyTitle') + ' '), why), el('p', {}, el('b', {}, t('howTitle') + ' '), how), el('p', { className: 'dim' }, t('sourceOf') + ' ', ...from.flatMap((k, i) => [i ? ', ' : '', el('a', { href: ADVICE_SOURCES[k][1], target: '_blank', rel: 'noreferrer' }, ADVICE_SOURCES[k][0])])), ...lookButton(key)));
  });
}

// ---------- figure ----------
const COLOURS = { black: '#000', white: '#fff', red: '#e0202b', blue: '#1b5fd0' };
const lightOnDark = (g) => { const { gamma, invert } = g.tone; return !g.tone.dark !== invert && gamma > 0; };
const probe = document.createElement('canvas').getContext('2d');
const measure = (s, size, bold) => { probe.font = `${bold ? 'bold ' : ''}100px ${Figure.FACES[S.fig.face][0]}`; return probe.measureText(s).width * size / 100; };
function composed(g, most) { // the shown pieces next to each other in one image
  const pieces = Calc.pieces(g.lanes);
  return kept(`image ${JSON.stringify([g.tone, pieces.map((p) => [p.a, p.b])])} ${flatKey(g, most)}`, () => {
    const b = baseOf(g, most), all = toCanvas(document.createElement('canvas'), Calc.paint(b, g.tone), b.w, b.h);
    if (pieces.length === 1 && pieces[0].a === 0 && pieces[0].b === 1) return { url: all.toDataURL('image/png'), ratio: b.h / b.w };
    const share = pieces.reduce((s, p) => s + p.b - p.a, 0), c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(share * b.w)), height: b.h }), p2 = c.getContext('2d');
    let x = 0;
    for (const p of pieces) { p2.drawImage(all, p.a * b.w, 0, (p.b - p.a) * b.w, b.h, x, 0, (p.b - p.a) / share * c.width, b.h); x += (p.b - p.a) / share * c.width; }
    return { url: c.toDataURL('image/png'), ratio: b.h / b.w };
  });
}
// The sizes beside the picture: every kind of ladder once, on the side where its lane is.
function columnsOf(g, shown, withMarks, all = false) {
  const sets = ladderSets(g).map((s) => ({ ...s, lane: shown.find((l) => s.lanes.includes(l) && withMarks.includes(l)) ?? s.lanes.find((l) => withMarks.includes(l)) })).filter((s) => s.lane), at = (s) => (shown.includes(s.lane) ? shown.indexOf(s.lane) / Math.max(1, shown.length - 1) : 0);
  const side = (s, i) => (sets.length === 1 ? at(s) === 1 && shown.length > 1 : sets.length === 2 ? at(s) > at(sets[1 - i]) : at(s) > 0.5) ? 'right' : 'left';
  return sets.map((s, i) => ({ side: side(s, i), name: (s.mark === 'M' ? '' : s.mark + ' ') + s.name, marks: s.lane.marks.filter((m) => m.size && (all || !g.hide.includes(m.size))).sort((a, b) => a.y - b.y).map((m) => ({ y: m.y, text: show(g, m.size) })) }));
}
function figureOf(most, list = S.gels, special = {}) {
  const gels = list.map((g) => {
    const image = composed(g, most), pieces = Calc.pieces(g.lanes), shown = pieces.flatMap((p) => p.lanes), withMarks = laddersOf(g), light = lightOnDark(g);
    const lanes = new Map(shown.map((l) => [l, { i: g.lanes.indexOf(l), x: l.x, text: labelOf(g, l), sizes: l.ladder ? [] : l.marks.map((m) => ({ y: m.y, half: 0.008, text: sizeText(g, l, m) })) }]));
    return {
      id: `gel${g.id}`, under: rowsOfGel(g)[0] !== g && list.includes(rowsOfGel(g)[0]), image: image.url, ratio: image.ratio, pieces: pieces.map((p) => ({ a: p.a, b: p.b, lanes: p.lanes.map((l) => lanes.get(l)) })), unit: g.unit, title: g.title, notes: special.whole ? g.notes.filter((n) => n.kind !== 'zoom') : g.notes, light, aside: asideOf(g), strips: special.whole ? [] : stripsOf(g), label: g.side,
      colour: COLOURS[g.noteColour] ?? (light ? '#fff' : '#000'),
      ladders: columnsOf(g, shown, withMarks), ...rowsOf(g, shown),
    };
  });
  const { width, cols, font, labelAngle, letters, frame, sizes, face, glass: clear } = S.fig;
  return Figure.build(gels, { width, cols, font, angle: labelAngle, letters: letters && several() && list.length > 1, frame, sizes, face, clear, ...special }, measure);
}
function photoDpi() { // the lowest resolution of the photos at the size they have in the figure
  const { info } = figureOf(64, S.gels, { edit: true });
  return Math.round(Math.min(...S.gels.map((g, i) => Calc.frameSize(g.quad)[0] * Calc.pieces(g.lanes).reduce((s, p) => s + p.b - p.a, 0) / (info[i].pic[2] / 25.4))));
}
async function drawn(list, clear = S.fig.glass) { // the figure as pixels
  const f = figureOf(6000, list, { clear }), k = S.fig.dpi / 25.4;
  return raster(f.svg, Math.round(f.w * k), Math.round(f.h * k), clear);
}
const pngOf = async (c) => Calc.pngWithDpi(fromBase64(c.toDataURL('image/png').split(',')[1]), S.fig.dpi);
async function saveFigure(kind) {
  say('busy');
  await new Promise((r) => setTimeout(r, 20));
  const name = fileName(t('figureFile'), kind === 'tiff' ? 'tif' : kind);
  if (kind === 'svg') download(name, figureOf(6000).svg, 'image/svg+xml');
  else if (kind === 'pdf') download(name, await figurePdf(), 'application/pdf');
  else if (kind === 'docx') download(name, await figureDocx(), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  else if (kind === 'pptx') download(name, figurePptx(), 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
  else {
    const c = await drawn(S.gels, S.fig.glass && kind === 'png');
    if (kind === 'png') download(name, await pngOf(c), 'image/png');
    else download(name, Tiff.write(c.getContext('2d').getImageData(0, 0, c.width, c.height).data, c.width, c.height, S.fig.dpi), 'image/tiff');
  }
  if (step === 'paper' && kind !== 'docx') $('saveReport').onclick(); // the list of edits belongs with the figure
  safe = snapshot();
  say('saved', { name });
}
const leftOut = (g) => (g.lanes.some((l) => l.show) ? natural(g).filter((l) => !l.show) : []); // without any lane to show, the whole gel is in the figure
function captionText(list = S.gels) {
  const firsts = list.filter((g) => !list.includes(rowsOfGel(g)[0]) || rowsOfGel(g)[0] === g), letters = firsts.length > 1 && S.fig.letters;
  return firsts.map((first) => {
    const rows = rowsOfGel(first).filter((k) => list.includes(k)), out = [], head = [letters ? `(${letterOf(first)})` : '', Figure.plain([first.title, first.side, first.detail].filter(Boolean).join(', '))].filter(Boolean).join(' ');
    if (head) out.push(head + '.');
    if (rows.length > 1) out.push(t('cap_rows'));
    for (const g of rows) for (const bit of captionBits(g)) if (!out.includes(bit)) out.push(bit);
    const hidden = rows.flatMap((g) => leftOut(g).map((l) => numberOf(g, l))), away = awayText(first);
    if (hidden.length) out.push(t('cap_hidden', { list: hidden.join(', ') }));
    if (away) out.push(t('cap_away', { list: away }));
    return out.join(' ');
  }).join('\n');
}
function captionBits(g) {
  const signs = new Map(g.notes.filter((n) => n.kind === 'mark' && n.about).map((n) => [n.text, n.about])), pieces = Calc.pieces(g.lanes), bits = [], tone = g.tone;
    const sets = ladderSets(g).filter((s) => s.lanes.some((l) => laddersOf(g).includes(l)));
    if (sets.length) bits.push(sets.map((s) => t('cap_ladder', { mark: s.mark, name: s.name, unit: g.unit })).join('; ') + '.');
    const kinds = ['neg', 'pos'].filter((r) => pieces.some((p) => p.lanes.some((l) => roleOf(l) === r && !l.name)));
    if (kinds.length) bits.push(kinds.map((r) => `${t('short_' + r)}: ${t('role_' + r).toLowerCase()}`).join('; ') + '.');
    if (pieces.length > 1 || pieces[0].b - pieces[0].a < 1) bits.push(t('cap_cut'));
    if (g.type) bits.push(t('type_' + g.type) + '.');
    const forms = [...new Set(pieces.flatMap((p) => p.lanes).flatMap((l) => l.marks.map((m) => m.form)).filter((f) => f && !/^\d/.test(f)))]; if (forms.length && S.fig.sizes) bits.push(forms.map((f) => `${t('form_' + f)}: ${t('formLong_' + f)}`).join('; ') + '.');
    if (underOf(g)) bits.push(t('cap_merge'));
    if (signs.size) bits.push([...signs].map(([s, about]) => `${s}: ${Figure.plain(about)}`).join('; ') + '.');
    if (stripsOf(g).length) bits.push(t('cap_strips'));
    if (g.notes.some((n) => n.kind === 'zoom')) bits.push(t('cap_zoom'));
    if (tone.flat) bits.push(t('cap_flat'));
    if (tone.gamma !== 1) bits.push(t('cap_gamma', { v: num(tone.gamma, 2) })); else if (tone.black > 0 || tone.white < 1) bits.push(t('cap_linear'));
    if (tone.invert) bits.push(t('cap_invert'));
  return bits;
}
const percent = (x) => num(x * 100, x < 0.01 ? 2 : 1);
function reportText(l = lang) {
  const t = (key, vars) => textIn(l, key, vars), num = (v, d) => numIn(l, v, d), percent = (x) => num(x * 100, x < 0.01 ? 2 : 1), out = [];
  for (const g of S.gels) {
    const p = srcOf(g), { pic } = p, under = underOf(g), tone = g.tone, lost = Calc.lost(baseOf(g), tone), raw = (v) => num(pic.lo + v * (pic.hi - pic.lo), pic.hi > 10 ? 0 : 3), list = (l) => numberOf(g, l) + (l.name || l.role && l.role !== 'sample' ? ` (${[Figure.plain(typedName(l)), ['neg', 'pos', 'empty'].includes(l.role) && !l.ladder ? t('role_' + l.role).toLowerCase() : ''].filter(Boolean).join(', ')})` : '').replace(' ()', '');
    out.push(t('rep_file', { name: p.name, w: pic.w, h: pic.h, bits: pic.bits }));
    if (p.sha) out.push(t('rep_hash', { hash: p.sha }));
    if (under) out.push(t('rep_merge', { name: under.name }) + (under.sha ? ' ' + t('rep_hash', { hash: under.sha }) : ''));
    if (g.turn) out.push(t('rep_turn', { n: g.turn }));
    if (g.flip) out.push(t('rep_flip'));
    if (JSON.stringify(g.quad) !== JSON.stringify(whole(g))) out.push(t('rep_crop', { points: g.quad.map((c) => `(${c.map((x) => Math.round(x)).join('; ')})`).join(' ') }));
    if (g.free) out.push(t('rep_free')); else if (Math.abs(slope(g.quad)) > 0.04) out.push(t('rep_angle', { deg: num(-slope(g.quad), 1) }));
    if (pic.ch === 3 && tone.channel !== 'colour') out.push(t('rep_channel', { name: t('channel_' + tone.channel) }));
    if (tone.flat) out.push(t(tone.dark ? 'rep_flatDark' : 'rep_flatLight'));
    if (tone.black > 0 || tone.white < 1) out.push(t('rep_levels', { black: raw(tone.black), white: raw(tone.white), lo: raw(0), hi: raw(1) }));
    if (tone.gamma !== 1) out.push(t('rep_gamma', { v: num(tone.gamma, 2) }));
    if (tone.invert) out.push(t('rep_invert'));
    for (const n of g.notes.filter((k) => k.kind === 'zoom')) out.push(t('rep_zoom', { x: num(Math.abs(n.x2 - n.x) * 100, 0), y: num(Math.abs(n.y2 - n.y) * 100, 0) }));
    if (laddersOf(g).length) out.push(t({ line: 'rep_line', curve: 'rep_curve' }[g.method] ?? (g.kind === 'protein' && g.type !== 'native' ? 'rep_nearProtein' : 'rep_near'))); if (Read.bend(g.bend)) out.push(t('rep_bend', { n: g.bend.length }));
    if (stripsOf(g).length) out.push(t('rep_strips', { list: stripsOf(g).map((s) => `${num(s.a * 100, 0)}–${num(s.b * 100, 0)}${s.name ? ` (${Figure.plain(s.name)})` : ''}`).join(', ') }));
    out.push(t('rep_lost', { p: percent(lost.black + lost.white) }), t('rep_over', { p: percent(overOf(g).share) }));
    const shown = Calc.pieces(g.lanes).flatMap((q) => q.lanes), hidden = leftOut(g);
    if (shown.length) out.push(t('rep_lanes', { list: shown.map(list).join(', ') }));
    if (hidden.length) out.push(t('rep_hidden', { list: hidden.map(list).join(', ') }));
    out.push('');
  }
  out.push(t('rep_none'), t('rep_program', { v: TOOL.version, date: new Date().toLocaleDateString(l === 'nl' ? 'nl-NL' : 'en-GB') }));
  return out.join('\n');
}

// ---------- drawing the screen ----------
const svg = (tag, props, ...kids) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(props)) e.setAttribute(k, v); e.append(...kids); return e; };
const options = (id, list, value) => { $(id).replaceChildren(...list.map(([v, text]) => el('option', { value: v }, text))); $(id).value = value; };
const PANELS = { photo: photoPanel, gel: lanePanel, paper: paperPanel, crop: cropPanel, light: lightPanel, lanes: lanesPanel, fill: fillPanel, bands: bandsPanel, compare: comparePanel, notes: notesPanel, remarks: remarksPanel, figure: figurePanel, gels: renderRack };
function render() {
  const g = gel(), start = !g || home;
  $('start').hidden = !start; $('work').hidden = start; $('history').hidden = !g; $('clear').disabled = !g;
  $('status').textContent = message?.[0] ? t(...message) : '';
  $('sources').replaceChildren(...TEXT[lang].sources.map(([name, url]) => el('li', {}, el('a', { href: url, target: '_blank', rel: 'noreferrer' }, name))));
  document.body.dataset.step = start ? 'start' : step; if (g) { document.body.dataset.kind = g.kind; document.body.dataset.gel = lightOnDark(g) ? 'dark' : 'light'; }
  barPanel(); if (!$('tools').hidden) toolPanel();
  $('shortcuts').replaceChildren(...TEXT[lang].shortcuts.map(([k, what]) => el('tr', {}, el('td', {}, el('b', {}, k)), el('td', {}, what))));
  if (start) { layoutPanel(); recentPanel(); if (!g && tourAt >= 0) endTour(); return; }
  $('undo').disabled = !past.length; $('redo').disabled = !future.length;
  const main = MAIN.includes(step);
  $('gelView').hidden = step !== 'gel'; $('paperView').hidden = step !== 'paper'; $('stage').hidden = step === 'gel' || step === 'paper'; $('toolRow').hidden = main; $('toolBack').hidden = main;
  document.querySelectorAll('#panel [data-step]').forEach((e) => { e.hidden = !e.dataset.step.split(' ').includes(step); });
  const tip = main ? '' : TEXT[lang]['tip_' + step] ?? '';
  $('tip').textContent = tip; $('tip').hidden = !tip;
  $('before').hidden = step === 'crop' || view() === 'figure';
  $('before').setAttribute('aria-pressed', before);
  $('full').title = t('full'); $('full').setAttribute('aria-label', t('full'));
  $('split').hidden = !before || $('before').hidden; $('split').setAttribute('aria-label', t('split')); $('split').title = t('split');
  $('zoomIn').hidden = $('zoomOut').hidden = $('zoomFit').hidden = view() === 'figure';
  PANELS[step](g);
  if (step === 'photo' || step === 'gel') leftPanel();
  if (step === 'paper') paperSee();
  if (['lanes', 'fill', 'notes', 'figure'].includes(step)) signPanel();
  whyPanel(); showPart();
  drawStage();
}
const turnedOver = new Set(); // gels that were turned over by the program: once, so that undo and the user's own choice stay
function prepare(g) { // finds the lanes and the ladder of a new gel, and gives the message about it
  let n = findLanes(g, null, true);
  stretch(g); widen(g); onward(g); wholePhoto(g); n = g.lanes.length || n;
  if (g.leans && g.framed === String(g.quad) && !g.unsure) { // a gel that lies turned can have two frames. If they do not give the same number of lanes, the user has to check them
    const t = structuredClone(g), rest = waits, v = viewOf(g);
    if (String(Calc.gel(v)) !== String(Calc.gel(v, 0, false, true))) { t.quad = whole(t); t.lanes = []; findGel(t, true); findLanes(t, null, true); stretch(t); widen(t); onward(t); wholePhoto(t); g.unsure = t.lanes.length !== g.lanes.length; waits = rest; }
  }
  guessLadder(g, waits);   g.auto = JSON.stringify(g.lanes);
  let over = surelyOver && !g.turn && !turnedOver.has(g.id);
  if (over) { // it stays turned only if there really is a protein ladder then
    const asItWas = JSON.stringify(g), before = n;
    turnedOver.add(g.id); quarter(g, 1); quarter(g, 1); n = findLanes(g, null);
    over = g.kind === 'protein' && certain(g) && g.lanes.some((l) => l.ladder);
    if (!over) { Object.assign(g, JSON.parse(asItWas)); n = before; }
  }
  return n ? [over ? 'lanesTurned' : g.two ? 'twoRows' : foundText(g), { n }] : ['lanesNone'];
}
function go(s, only = '') {
  step = s; part = only; home = false; before = false; zoom = 1; aim = null; chosen = null; many.clear(); hideLens(); adding = false; paperPen = ''; bandPick = null;
  if (MAIN.includes(s)) cameFrom = s;
  const g = gel(); message = null;
  if (g && !g.lanes.length && !['photo', 'crop', 'light', 'gels'].includes(s)) {
    const old = snapshot(), found = ready(g) ?? (s === 'paper' ? null : prepare(g));
    tie(); remembered(old); message = found;
  }
  render(); toPart();
}
let carried = null; // the gel that is being dragged to another place in the figure
function renderRack() {
  const list = units(), move = (from, to) => change(() => { const all = units().map(rowsOfGel); all.splice(to, 0, all.splice(from, 1)[0]); S.gels = all.flat(); }); // both rows of one gel move together
  $('thumbs').replaceChildren(...list.map((g, i) => {
    const small = kept(`thumb ${JSON.stringify(g.tone)} ${flatKey(g, 160)}`, () => { const b = baseOf(g, 160); return toCanvas(document.createElement('canvas'), Calc.paint(b, g.tone), b.w, b.h).toDataURL(); });
    const b = el('button', { type: 'button', className: 'thumb', onclick: () => { now = g.id; lanePick = null; go(cameFrom); } }, el('img', { src: small, alt: '' }), el('span', {}, `${letterOf(g)}  ${Figure.plain(g.title) || g.name}`));
    b.setAttribute('aria-current', rowsOfGel(g).includes(gel()));
    const row = el('div', { className: 'thumbRow' }, b);
    if (list.length > 1) {
      row.draggable = true; row.title = t('gelDrag');
      row.ondragstart = (e) => { carried = g.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); };
      row.ondragend = () => { carried = null; };
      row.ondragover = (e) => { if (carried === null || carried === g.id) return; e.preventDefault(); row.classList.add('over'); };
      row.ondragleave = () => row.classList.remove('over');
      row.ondrop = (e) => { if (carried === null) return; e.preventDefault(); row.classList.remove('over'); move(units().findIndex((k) => k.id === carried), i); };
    }
    const tools = el('div', { className: 'row' });
    if (i) tools.append(button('↑', t('gelEarlier', { name: g.name }), () => move(i, i - 1)));
    tools.append(button('×', t('removeGel', { name: g.name }), () => change(() => { const gone = rowsOfGel(g); S.gels = S.gels.filter((x) => !gone.includes(x)); if (!gel()) now = S.gels[0]?.id ?? null; lanePick = null; })));
    row.append(tools);
    return row;
  }));
}
const button = (text, label, onclick, className = 'small') => { const b = el('button', { type: 'button', className, onclick, title: label }, text); b.setAttribute('aria-label', label); return b; };
function cropPanel(g) {
  $('kindDna').checked = g.kind === 'dna'; $('kindProtein').checked = g.kind === 'protein';
  $('free').checked = g.free;
  const a = Math.round(slope(unitOf(g).quad) * 100) / 100;
  $('angle').value = -a; $('angleOut').value = (-a || 0).toFixed(1);
  $('angle').disabled = $('angleOut').disabled = g.free;
  shotsPanel(g);
}
function lightPanel(g) {
  const { tone } = g, pic = picOf(g), raw = (v) => num(pic.lo + v * (pic.hi - pic.lo), pic.hi > 10 ? 0 : 3), colour = pic.ch === 3;
  $('black').value = tone.black * 1000; $('white').value = tone.white * 1000; $('gamma').value = Math.log(tone.gamma) / Math.log(3) * 100;
  $('blackOut').textContent = raw(tone.black); $('whiteOut').textContent = raw(tone.white); $('gammaOut').textContent = num(tone.gamma, 2);
  $('flat').checked = tone.flat; $('invert').checked = tone.invert;
  $('channel').parentElement.hidden = !colour;
  const best = colour ? Calc.bestChannel(flatOf(g), tone.dark) : 'grey';
  options('channel', ['colour', 'grey', 'r', 'g', 'b'].map((c) => [c, c === best ? t('bestOne', { name: t('channel_' + c) }) : t('channel_' + c)]), tone.channel);
  options('polarity', [['dark', t('darkBands')], ['light', t('lightBands')]], tone.dark ? 'dark' : 'light');
  const base = baseOf(g), lost = Calc.lost(base, tone), over = overOf(g).share, list = [];
  if (over > 0.0005) list.push(t('warnOver', { p: percent(over) }));
  if (lost.black + lost.white > 0.02) list.push(t('warnLost', { p: percent(lost.black + lost.white) }));
  if (tone.gamma !== 1) list.push(t('warnGamma'));
  for (const [key, v] of hintsOf(g)) list.push(t('see_' + key, v));
  $('warnings').replaceChildren(...(list.length ? list : [t('warnNone')]).map((x) => el('li', { className: list.length ? 'warn' : 'dim' }, x)));
  drawHistogram(base, tone);
}
function drawHistogram(base, { black, white, gamma, invert }, c = $('histogram')) {
  const p = c.getContext('2d'), W = c.width, H = c.height, bins = new Float64Array(150), css = getComputedStyle(c), ink = (v) => { c.style.color = `var(${v})`; return css.color; };
  c.setAttribute('aria-label', t('histogram'));
  for (const plane of base.planes) for (const v of Calc.sample(plane, 20000)) bins[Calc.clamp(Math.floor(v * 150), 0, 149)]++;
  const most = Math.log(1 + Math.max(...bins));
  p.clearRect(0, 0, W, H);
  p.fillStyle = ink('--dim');
  bins.forEach((n, i) => { const h = Math.log(1 + n) / most * (H - 26); p.fillRect(i * W / 150, H - 22 - h, W / 150 - 0.6, h); });
  for (let x = 0; x < W; x += 2) { const v = Calc.clamp((x / W - black) / Math.max(1e-6, white - black), 0, 1) ** (1 / gamma), s = Math.round((invert ? 1 - v : v) * 255); p.fillStyle = `rgb(${s},${s},${s})`; p.fillRect(x, H - 16, 2, 16); }
  p.strokeStyle = ink('--ink'); p.lineWidth = 3;
  for (const v of [black, white]) { p.beginPath(); p.moveTo(v * W, 0); p.lineTo(v * W, H); p.stroke(); }
}
function lanesPanel(g) {
  $('upside').hidden = !g.upside; $('rows').hidden = !g.two;
  $('laneCount').value = g.lanes.length || '';
  $('laneList').replaceChildren(...g.lanes.map((l, i) => {
    const n = numberOf(g, l), name = el('input', { type: 'text', value: l.name, placeholder: String(n) }), check = el('input', { type: 'checkbox', checked: l.show }), lad = el('input', { type: 'checkbox', checked: l.ladder });
    name.setAttribute('aria-label', t('laneName', { n })); check.setAttribute('aria-label', t('laneShow', { n }));
    name.onchange = () => change(() => { l.name = name.value; });
    name.onpaste = (e) => pasteNames(e, g, g.lanes, i);
    name.onkeydown = (e) => { if (e.key === 'Enter') { name.blur(); $('laneList').children[i + 1]?.querySelector('input[type=text]').focus(); } };
    check.onchange = () => change(() => { l.show = check.checked; });
    lad.onchange = () => change(() => { l.ladder = lad.checked; l.marks = []; if (l.ladder && !l.name) l.name = 'M'; if (l.ladder && certain(g)) findLadder(g, l); });
    const swap = (d) => change(() => { g.lanes.splice(i + d, 0, g.lanes.splice(i, 1)[0]); });
    const up = button('↑', t('laneUp', { n }), () => swap(-1)), down = button('↓', t('laneDown', { n }), () => swap(1));
    up.disabled = !i; down.disabled = i === g.lanes.length - 1;
    return el('li', { className: l.show ? '' : 'off' }, check, el('b', {}, String(n)), name, el('label', { className: 'mini' }, lad, t('laneLadder')), up, down, button('×', t('laneRemove', { n }), () => change(() => { g.lanes.splice(i, 1); })));
  }));
  if (step === 'lanes') { perLanePanel(g); bulkPanel(g); calcPanel(g); layoutPanel(); assayPanels(g); namesPanel(g); }
  $('evenLanes').disabled = g.lanes.length < 3;
  $('allLanes').disabled = !g.lanes.length || (g.lanes.every((l) => l.show) && natural(g).every((l, i) => l === g.lanes[i]));
}
function fillPanel(g) {
  perLanePanel(g); bulkPanel(g); calcPanel(g); layoutPanel();
  $('expect').value = g.expect; $('expectUnit').textContent = g.unit;
  $('roles').replaceChildren(...natural(g).map((l, i) => {
    const n = numberOf(g, l), role = roleOf(l), pick = el('select', {}, ...['sample', 'neg', 'pos', 'own', ...(g.kind === 'dna' && !isRna(g) || role === 'uncut' ? ['uncut'] : []), 'empty', 'ladder'].map((r) => el('option', { value: r }, t('role_' + r)))), name = el('input', { type: 'text', value: l.name, placeholder: role === 'own' ? t('ownHint') : labelOf(g, l) });
    pick.value = role; pick.setAttribute('aria-label', t('laneRole', { n })); name.setAttribute('aria-label', t('laneName', { n }));
    const at = (k, what) => $('roles').children[k]?.querySelector(what)?.focus();
    pick.onchange = () => { change(() => setRole(g, l, pick.value)); at(i, pick.value === 'own' ? 'input' : 'select'); };
    name.onchange = () => change(() => { l.name = name.value.trim(); });
    name.onkeydown = (e) => { if (e.key === 'Enter') { name.blur(); at(i + 1, 'input'); } };
    name.onpaste = (e) => pasteNames(e, g, natural(g), i);
    return el('li', {}, el('b', {}, String(n)), pick, name);
  }));
  assayPanels(g); namesPanel(g);
}
function remarksPanel(g) {
  resultPanel(g); curvePanel(g); assayPanels(g); allowSave();
  const rows = S.gels.flatMap((k) => remarkList(k, true, S.gels.length > 1 ? nameOf(k) + ': ' : ''));
  rows.push(el('li', { className: 'dim' }, t(S.gels.some((k) => k.lanes.some((l) => ['neg', 'pos'].includes(l.role))) ? 'see_limit' : 'see_noControls')));
  $('remarks').replaceChildren(...rows); nextPanel();
}
// A figure can only be saved once everything the program found has been checked. The project can always be saved.
function allowSave() { const no = leftChecks().length > 0; for (const id of ['savePng', 'saveTiff', 'saveSvg', 'savePdf', 'saveDocx', 'savePptx', 'savePptxSteps', 'saveXlsx', 'saveEln', 'copy', 'saveEach', 'saveAll']) { $(id).disabled = no; $(id).title = no ? t('goNext') : ''; } }
function pasteNames(e, g, lanes, i) { // a list, one name per lane. A list with just as many names as there are samples is a list of samples, and then a ladder in between gets none
  const list = (e.clipboardData?.getData('text') ?? '').replace(/\r/g, '').replace(/\n+$/, '').split(/[\n\t]/);
  if (list.length < 2) return;
  e.preventDefault();
  const rest = lanes.slice(i), samples = rest.filter((l) => !l.ladder), to = list.length === samples.length ? samples : rest;
  change(() => list.forEach((s, k) => { if (to[k]) to[k].name = s.trim(); }));
}
function bandsPanel(g) {
  curvePanel(g); sizingPanel(g); assayPanels(g); $('formsBox').hidden = !g.lanes.some((l) => formsOf(g, l).length);
  const sizes = sizesOf(g), ladders = g.lanes.filter((l) => l.ladder);
  $('ladderLanes').replaceChildren(...natural(g).map((l, i) => { const n = numberOf(g, l), b = button(String(n), t('ladderLane', { n }), () => { change(() => setRole(g, l, l.ladder ? '' : 'ladder')); $('ladderLanes').children[i]?.focus(); }); b.setAttribute('aria-pressed', l.ladder); return b; }));
  options('ladder', ladderKinds(g), ladderValue(g, g.ladder));
  $('keepLadder').hidden = !g.picked || !['dna', 'protein'].includes(Ladders[g.ladder]?.kind) || recall('my-ladders', []).includes(g.ladder); // only on request: a wrong ladder in the list costs more names than a right one gains
  $('myLadders').replaceChildren(...['dna', 'protein'].map((kind) => el('fieldset', {}, el('legend', {}, t(kind === 'dna' ? 'kindDna' : 'kindProtein')), ...Object.entries(Ladders).filter(([, l]) => l.kind === kind).map(([k, l]) => {
    const check = el('input', { type: 'checkbox', value: k, checked: recall('my-ladders', []).includes(k) });
    return el('label', { className: 'check' }, check, el('span', {}, l.name));
  }))));
  $('laneLadders').replaceChildren(...(ladders.length < 2 ? [] : ladders.map((l) => {
    const s = el('select', {}, ...ladderKinds(g).map(([value, name]) => el('option', { value }, name)));
    s.value = ladderValue(g, ladderOf(g, l));
    s.onchange = () => change(() => { const key = takeOwn(g, s.value); l.key = key === g.ladder ? '' : key; findLadder(g, l); });
    return el('label', { className: 'field' }, el('span', {}, t('ladderOfLane', { n: numberOf(g, l) })), s);
  })));
  $('customRow').hidden = g.ladder !== 'custom' && !ladders.some((l) => l.key === 'custom'); $('custom').value = g.custom;
  $('ownRow').hidden = $('customRow').hidden; $('customName').value = g.customName; $('customForget').hidden = !ownOf(g);
  options('unit', (g.kind === 'dna' ? [baseUnit(g), 'kb'] : ['kDa']).map((u) => [u, u]), g.unit);
  $('findLadder').disabled = !ladders.length || sizes.length < 2;
  const found = ladders[0]?.marks.filter((m) => m.size).length ?? 0;
  $('shiftUp').disabled = $('shiftDown').disabled = !found;
  $('ladderNote').textContent = g.two && !found ? t('twoRows') : !ladders.length ? t('ladderNoLane') : g.others.length ? t('ladderUnsure', { name: ladderName(g), others: g.others.map((k) => Ladders[k].name).join(', ') }) : g.upside && !found ? t('upside') : found < 2 ? t('ladderFail') : found < sizesOf(g, ladders[0]).length ? t('ladderPart', { n: found, m: sizesOf(g, ladders[0]).length }) : t('ladderCheck');
  const rows = [];
  for (const l of g.lanes) [...l.marks].sort((a, b) => a.y - b.y).forEach((m, k) => {
    const n = numberOf(g, l), name = `${n}${l.name ? ` · ${l.name}` : ''}`;
    let value;
    if (l.ladder) {
      value = el('select', {}, el('option', { value: '' }, t('noSize')), ...sizesOf(g, l).map((s) => el('option', { value: s }, `${show(g, s)} ${g.unit}`)));
      value.value = m.size ?? ''; value.setAttribute('aria-label', t('bandSize', { n: k + 1, lane: n }));
      value.onchange = () => change(() => { const s = Number(value.value); for (const o of l.marks) if (o.size === s) delete o.size; if (s) m.size = s; else delete m.size; });
    } else if (formsOf(g, l).length) {
      value = el('select', {}, el('option', { value: '' }, isRna(g) ? sizeText(g, l, { y: m.y }, true, true) : t('noForm')), ...formsOf(g, l).map((f) => el('option', { value: f }, formName(f))));
      value.value = m.form ?? ''; value.setAttribute('aria-label', t('bandForm', { n: k + 1, lane: n })); value.onchange = () => change(() => { if (value.value) m.form = value.value; else delete m.form; });
    } else value = sizeText(g, l, m, true, true);
    rows.push(el('tr', {}, el('td', {}, name), el('td', {}, value), el('td', {}, button('×', t('bandRemove'), () => change(() => { l.marks.splice(l.marks.indexOf(m), 1); })))));
  });
  $('marks').replaceChildren(...(rows.length ? [el('tr', {}, el('th', {}, t('colLane')), el('th', {}, t('colSize')), el('th', {}))] : []), ...rows);
  $('measureNone').disabled = !g.lanes.some((l) => !l.ladder && l.marks.length);
  $('saveSizes').disabled = !g.lanes.some((l) => !l.ladder && l.marks.length);
}
function notesPanel(g) {
  $('pens').replaceChildren(...PENS.map((p) => { const b = el('button', { type: 'button', onclick: () => { pen = p; render(); if (['text', 'bracket', 'strip'].includes(p)) $('noteText').focus(); } }, t('pen_' + p)); b.setAttribute('aria-pressed', pen === p); return b; }));
  $('noteText').parentElement.hidden = !['text', 'bracket', 'strip'].includes(pen); $('noteSign').parentElement.hidden = pen !== 'mark';
  $('penHint').textContent = TEXT[lang]['pensHint_' + pen] ?? '';
  options('noteSign', ['*', '**', '***', '†', '‡', '#', '§'].map((s) => [s, s]), $('noteSign').value || '*');
  options('noteColour', ['auto', ...Object.keys(COLOURS)].map((c) => [c, t('colour_' + c)]), g.noteColour);
  $('noteList').replaceChildren(...g.notes.map((n, i) => { const name = t('pen_' + n.kind) + (n.text ? ` “${n.text}”` : ` ${i + 1}`); const typed = ['text', 'bracket', 'strip', 'mark'].includes(n.kind), sign = n.kind === 'mark', words = typed ? el('input', { type: 'text', value: sign ? n.about ?? '' : n.text, placeholder: sign ? t('signMeaning', { sign: n.text }) : '' }) : el('span', {}, name);
    if (typed) { words.setAttribute('aria-label', sign ? t('signMeaning', { sign: n.text }) : t('noteEdit', { n: i + 1 })); words.onchange = () => change(() => { const v = words.value.trim(); if (sign) { for (const k of g.notes) if (k.kind === 'mark' && k.text === n.text) k.about = v; } else if (v || n.kind !== 'text') n.text = v; }); }
     return el('li', {}, ...(typed && n.kind !== 'text' ? [el('b', {}, sign ? n.text : t('pen_' + n.kind))] : []), words, button('×', t('noteRemove', { name }), () => change(() => { g.notes.splice(i, 1); }))); }));
}
function figurePanel(g) {
  allowSave();
  const f = S.fig;
  $('gelTitle').value = g.title; $('detail').value = g.detail; $('detail').placeholder = t('detailExample_' + g.kind); $('capture').value = g.capture; $('capture').placeholder = t('captureExample');
  options('width', [...new Set([85, 120, 160, 174, f.width])].sort((a, b) => a - b).map((w) => [w, `${w} mm`]), f.width); options('cols', [1, 2, 3].map((n) => [n, n]), f.cols); options('font', [...new Set([5, 6, 7, 8, 9, 10, 12, f.font])].sort((a, b) => a - b).map((n) => [n, `${n} pt`]), f.font);
  options('labelAngle', [['auto', t('angleAuto')], ['0', t('angle0')], ['45', t('angle45')], ['90', t('angle90')]], f.labelAngle); options('dpi', [...new Set([150, 300, 600, f.dpi])].sort((a, b) => a - b).map((n) => [n, `${n} dpi`]), f.dpi);
  $('cols').parentElement.hidden = $('letters').parentElement.hidden = !several();
  $('letters').checked = f.letters; $('frame').checked = f.frame; $('sizes').checked = f.sizes;
  $('caption').value = captionNow();
  options('reportLang', [['nl', 'Nederlands'], ['en', 'English'], ['both', t('both')]], recall('report-lang', '') || lang);
  $('report').value = reportLangs().map(reportText).join('\n\n'); $('methods').value = reportLangs().map(methodsText).join('\n');
  $('saveEach').hidden = !several(); lastPanel(g);
}

// ---------- the stage ----------
function drawStage() {
  const g = gel();
  if (!g || home) return;
  if (step === 'photo') return drawPhoto();
  if (step === 'gel') return drawStrips();
  if (step === 'paper') return drawPaper();
  for (const k of ['width', 'height']) $('stage').style[k] = ''; for (const k of ['left', 'top', 'transform']) $('sheet').style[k] = '';
  const fig = view() === 'figure'; $('paperFigure').replaceChildren(); sheetTurn = 0; // one figure at a time, so that every id is there once
  $('sheet').hidden = fig; $('figure').hidden = !fig;
  if (fig) {
    const f = figureOf(PREVIEW, S.gels, { edit: true }), have = photoDpi();
    $('figure').classList.toggle('clear', S.fig.glass); finishPanel(g, f.info);
    $('figure').innerHTML = f.svg; // made by figure.js, which escapes every text
    const e = $('figure').firstElementChild, w = Math.min($('stage').clientWidth - 24, 900, ($('stage').clientHeight - 24) * f.w / f.h);
    e.setAttribute('width', w); e.setAttribute('height', w * f.h / f.w);
    e.setAttribute('role', 'img'); e.setAttribute('aria-label', t('figure'));
    $('saveNote').textContent = t('saveNote', { w: num(Math.round(f.w * S.fig.dpi / 25.4)), h: num(Math.round(f.h * S.fig.dpi / 25.4)), have: num(have) }) + (have < S.fig.dpi ? t('saveLow') : '');
    return;
  }
  const c = $('photo');
  if (step === 'crop') {
    const v = viewOf(g), small = kept(`whole ${srcKey(g)} ${g.tone.dark} ${g.turn} ${g.flip}`, () => Calc.cut(v, whole(g), PREVIEW)), tone = picOf(g).bits > 8 ? { ...PLAIN, ...Calc.autoLevels(planesOf(small), g.tone.dark) } : PLAIN; // 16 bits looks black without contrast
    toCanvas(c, Calc.paint(planesOf(small), tone), small.w, small.h);
  } else {
    const b = baseOf(g), rgba = Calc.paint(b, g.tone);
    if (step === 'light' && $('showOver').checked) { const m = overOf(g).mask; for (let i = 0; i < m.length; i++) if (m[i]) { rgba[i * 4] = 255; rgba[i * 4 + 1] = 40; rgba[i * 4 + 2] = 90; } }
    toCanvas(c, rgba, b.w, b.h);
    if (before) { // the photo without edits, up to the line
      const f = flatOf(g), p = c.getContext('2d'), x = Math.round(Number($('split').value) / 100 * f.w);
      if (x) p.drawImage(toCanvas(document.createElement('canvas'), Calc.paint(planesOf(f), PLAIN), f.w, f.h), 0, 0, x, f.h, 0, 0, x, f.h);
      p.fillStyle = '#fff'; p.fillRect(x - scale(), 0, 2 * scale(), f.h);
    }
  }
  const box = $('stage'), k = Math.min((box.clientWidth - 24) / c.width, (box.clientHeight - 24) / c.height) * zoom;
  $('sheet').style.width = `${Math.max(40, c.width * k)}px`; $('sheet').style.height = `${Math.max(40, c.height * k)}px`;
  drawOverlay();
}
const scale = () => $('photo').width / Math.max(1, $('sheet').clientWidth); // picture pixels per screen pixel
function drawOverlay() {
  const g = gel(), o = $('overlay'), W = $('photo').width, H = $('photo').height, s = scale(), kids = [];
  o.classList.toggle('grab', view() === 'crop' || (view() === 'notes' && !CLICKED.includes(pen)));
  o.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const handle = (id, x, y, label, r = 7) => { const h = svg('circle', { cx: x, cy: y, r: r * s, class: 'handle', 'data-h': id, tabindex: 0, role: 'button', 'aria-label': label }); return h; };
  if (step === 'photo') kids.push(...cropOverlay(W, H, s, g));
  else if (step === 'crop') {
    const k = W / viewOf(g).w, q = (drag?.now ?? unitOf(g)).quad.map(([x, y]) => [x * k, y * k]);
    kids.push(...cropOverlay(W, H, s, g));
    const mix = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
    if (!g.free) { // the handle to turn stands above the frame, or inside it if there is no room
      const m = mix(q[0], q[1], 0.5), a = slope(q) * Math.PI / 180, end = (r) => [m[0] + r * s * Math.sin(a), m[1] - r * s * Math.cos(a)], e = end(34), p = e[1] > 9 * s && e[0] > 9 * s && e[0] < W - 9 * s ? e : end(-34);
      kids.push(svg('line', { x1: m[0], y1: m[1], x2: p[0], y2: p[1], class: 'guide' }), handle('turn', ...p, t('turnHandle', { deg: num(-slope(q) || 0, 1) }), 9));
    }
  } else if (!before) {
    const xs = g.lanes.map((l) => l.x), wide = (text) => measure(text, 12.5, true), names = view() === 'names' ? new Map(g.lanes.map((l) => { const [a, b] = Calc.borders(xs, l.x); return [l, Figure.lines(Figure.plain(labelOf(g, l)), (b - a) * W / s - 6, wide)]; })) : null, upright = names && [...names.values()].includes(null);
    if (['lanes', 'bands', 'names'].includes(view())) for (const l of g.lanes) {
      const [a, b] = Calc.borders(xs, l.x), n = numberOf(g, l), i = g.lanes.indexOf(l), group = svg('g', { class: `lane${l.show ? '' : ' off'}${l.ladder ? ' ladder' : ''}${view() === 'lanes' && isChosen(l) ? ' picked' : ''}` });
      group.append(svg('rect', { x: a * W + 1.5 * s, y: 0, width: Math.max(1, (b - a) * W - 3 * s), height: H }));
      if (view() === 'lanes') { group.append(svg('line', { x1: l.x * W, x2: l.x * W, y1: 0, y2: H })); const h = svg('rect', { x: l.x * W - 11 * s, y: 4 * s, width: 22 * s, height: 22 * s, rx: 3 * s, class: 'handle', 'data-h': 'l' + i, tabindex: 0, role: 'button', 'aria-label': t('laneAt', { n }) }); group.append(h); }
      group.append(svg('text', { x: l.x * W, y: 20 * s, 'font-size': 13 * s, 'text-anchor': 'middle', class: 'number' }, String(n)));
      if (upright) group.append(svg('text', { transform: `translate(${l.x * W + 4 * s} ${30 * s}) rotate(-90)`, 'font-size': 12 * s, 'text-anchor': 'end', class: 'size' }, Figure.plain(labelOf(g, l)))); // one name does not fit: then all stand upright
      else if (names) names.get(l).forEach((line, k) => group.append(svg('text', { x: l.x * W, y: (38 + 14 * k) * s, 'font-size': 12 * s, 'text-anchor': 'middle', class: 'size' }, line)));
      kids.push(group);
      if (view() === 'bands') for (const m of l.marks) {
        const r = Math.min((b - a) * W * 0.42, 40 * s);
        kids.push(svg('line', { x1: l.x * W - r, x2: l.x * W + r, y1: m.y * H, y2: m.y * H, class: `band${l.ladder ? ' known' : ''}${chosen === m ? ' picked' : ''}` }), svg('line', { x1: l.x * W - r, x2: l.x * W + r, y1: m.y * H, y2: m.y * H, class: 'grip', 'data-h': `b${i},${l.marks.indexOf(m)}`, tabindex: 0, role: 'button', 'aria-label': t('bandAt', { n: l.marks.indexOf(m) + 1, lane: n }) }));
        kids.push(svg('text', { x: l.x * W, y: m.y * H - 4 * s, 'font-size': 12 * s, 'text-anchor': 'middle', class: 'size' }, l.ladder ? (m.size ? show(g, m.size) : '?') : sizeText(g, l, m)));
      }
    }
    if (['lanes', 'bands'].includes(view())) for (const k of ['top', 'front']) if (g[k] !== null) kids.push(svg('line', { x1: 0, x2: W, y1: g[k] * H, y2: g[k] * H, class: 'aim' }), svg('text', { x: 4 * s, y: g[k] * H - 4 * s, 'font-size': 12 * s, class: 'size' }, t('line_' + k)));
    if (['lanes', 'bands'].includes(view())) { const f = Read.bend(g.bend); if (f) kids.push(svg('polyline', { points: Array.from({ length: 41 }, (_, i) => `${i / 40 * W},${f(i / 40) * H}`).join(' '), class: 'aim', fill: 'none' })); for (const p of g.bend) kids.push(svg('circle', { cx: p.x * W, cy: p.y * H, r: 4 * s, class: 'aim' })); }
    if (view() === 'notes') g.notes.forEach((n, i) => {
      const name = t('pen_' + n.kind) + (n.text ? ` “${n.text}”` : ` ${i + 1}`), grip = { class: 'grip any', 'data-h': 'n' + i, tabindex: 0, role: 'button', 'aria-label': t('noteAt', { name }) }, [x1, y1, x2, y2] = [n.x * W, n.y * H, n.x2 * W, n.y2 * H];
      kids.push(...noteShape(n, W, H, s, COLOURS[g.noteColour] ?? (lightOnDark(g) ? '#fff' : '#000')));
      kids.push(CLICKED.includes(n.kind) ? svg('text', { x: x1, y: y1, 'font-size': 16 * s, 'dominant-baseline': 'middle', ...grip }, Figure.plain(n.text)) : ['box', 'zoom', 'strip'].includes(n.kind) ? svg('rect', { x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1), ...grip }) : svg('line', { x1, y1, x2, y2, ...grip }));
      if (chosen === n) { if (CLICKED.includes(n.kind)) kids.push(svg('rect', { x: x1 - 4 * s, y: y1 - 12 * s, width: measure(n.text, 16) * s + 8 * s, height: 24 * s, class: 'guide', fill: 'none' })); else kids.push(handle(`n${i}a`, x1, y1, t('noteStart', { name })), handle(`n${i}b`, x2, y2, t('noteEnd', { name }))); }
    });
  }
  o.replaceChildren(...kids);
}
function noteShape(n, W, H, s, colour) {
  const x1 = n.x * W, y1 = n.y * H, x2 = n.x2 * W, y2 = n.y2 * H;
  if (n.kind === 'text') return [svg('text', { x: x1, y: y1, 'font-size': 16 * s, fill: colour, 'dominant-baseline': 'middle' }, Figure.plain(n.text))];
  if (n.kind === 'mark') return [svg('text', { x: x1, y: y1, 'font-size': 20 * s, 'font-weight': 700, fill: colour, 'dominant-baseline': 'middle' }, n.text)];
  if (n.kind === 'bracket') return [svg('path', { d: `M${x1 - 6 * s} ${y1}h${6 * s}V${y2}h${-6 * s}`, fill: 'none', stroke: colour, 'stroke-width': 2 * s }), svg('text', { x: x1 + 6 * s, y: (y1 + y2) / 2, 'font-size': 14 * s, fill: colour, 'dominant-baseline': 'middle' }, Figure.plain(n.text))];
  if (['box', 'zoom', 'strip'].includes(n.kind)) return [svg('rect', { x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1), fill: 'none', stroke: colour, 'stroke-width': 2 * s, ...(n.kind === 'box' ? {} : { 'stroke-dasharray': `${6 * s} ${4 * s}` }) }), ...(n.text ? [svg('text', { x: Math.min(x1, x2) + 6 * s, y: Math.min(y1, y2) + 12 * s, 'font-size': 14 * s, fill: colour, 'dominant-baseline': 'middle' }, Figure.plain(n.text))] : [])];
  const a = Math.atan2(y2 - y1, x2 - x1), r = 13 * s, p = (d) => `${x2 - r * Math.cos(a + d)},${y2 - r * Math.sin(a + d)}`;
  return [svg('line', { x1, y1, x2: x2 - r * 0.7 * Math.cos(a), y2: y2 - r * 0.7 * Math.sin(a), stroke: colour, 'stroke-width': 2.5 * s }), svg('polygon', { points: `${x2},${y2} ${p(0.4)} ${p(-0.4)}`, fill: colour })];
}

// ---------- mouse, touch and arrow keys on the stage ----------
const place = (e) => { // as shares of the photo, also when it is turned on the screen
  const b = $('overlay').getBoundingClientRect(), a = -sheetTurn * Math.PI / 180, dx = e.clientX - (b.left + b.width / 2), dy = e.clientY - (b.top + b.height / 2);
  return [(dx * Math.cos(a) - dy * Math.sin(a)) / $('sheet').clientWidth + 0.5, (dx * Math.sin(a) + dy * Math.cos(a)) / $('sheet').clientHeight + 0.5];
};
// The frame after moving corner or edge i to point p. Without separate corners it stays a rectangle.
function pulled(g, q, id, p) {
  const i = Number(id.slice(1)), out = q.map((c) => [...c]);
  if (g.free) { out[i] = p; return out; }
  const a = slope(q) * Math.PI / 180, ax = [Math.cos(a), Math.sin(a)], ay = [-Math.sin(a), Math.cos(a)], dot = (v, u) => v[0] * u[0] + v[1] * u[1];
  const side = (c) => [dot(c, ax), dot(c, ay)], [l, top] = side(q[0]), [r, bottom] = side(q[2]), [px, py] = side(p), s = { l, top, r, bottom };
  if (id[0] === 'c') { if (i === 0 || i === 3) s.l = px; else s.r = px; if (i < 2) s.top = py; else s.bottom = py; } else if (i === 0) s.top = py; else if (i === 1) s.r = px; else if (i === 2) s.bottom = py; else s.l = px;
  if (s.r - s.l < 12 || s.bottom - s.top < 12) return q;
  return [[s.l, s.top], [s.r, s.top], [s.r, s.bottom], [s.l, s.bottom]].map(([u, v]) => [u * ax[0] + v * ay[0], u * ax[1] + v * ay[1]]);
}
let drag = null;
$('overlay').addEventListener('pointerdown', (e) => {
  const g = gel();
  if (!g || before || e.button) return;
  const [x, y] = place(e), id = e.target.dataset?.h, thing = id && view() !== 'crop' ? thingAt(g, id) : null;
  chosen = thing;
  if (view() === 'crop') {
    const v = viewOf(g), p = [x * v.w, y * v.h];
    hold();
    drag = { id: id ?? 'new', from: p, quad: unitOf(g).quad.map((c) => [...c]), split: unitOf(g).split };
  } else if (view() === 'lanes') {
    if (!id) return;
    hold();
    drag = { id, lane: thing, pick: e.shiftKey || $('several').checked, x, was: g.lanes.map((l) => l.x) };
  } else if (view() === 'bands') {
    if (!id) return;
    hold();
    drag = { id, mark: thing };
  } else if (view() === 'notes' && thing) {
    hold();
    drag = { id, old: { ...thing }, x, y };
  } else if (view() === 'notes' && !CLICKED.includes(pen)) {
    hold();
    const wide = pen === 'strip', n = { kind: pen, x: wide ? 0 : x, y, x2: wide ? 1 : x, y2: y, text: wide || pen === 'bracket' ? $('noteText').value.trim() : '' };
    g.notes.push(n);
    drag = { id: 'note', note: n };
  } else return;
  e.preventDefault();
  $('overlay').setPointerCapture(e.pointerId);
  if (view() !== 'crop') drawOverlay();
});
$('overlay').addEventListener('pointermove', (e) => {
  if (!drag) return;
  const g = gel(), raw = place(e), [x, y] = raw.map((v) => Calc.clamp(v, 0, 1));
  if (drag.id === 'turn') {
    const v = viewOf(g), c = Calc.middle(drag.quad), way = (p) => Math.atan2(p[1] - c[1], p[0] - c[0]) * 180 / Math.PI, d = way([raw[0] * v.w, raw[1] * v.h]) - way(drag.from);
    turnTo(g, -slope(drag.quad) - (((d + 540) % 360) - 180));
    cropPanel(g); drawOverlay();
    return;
  }
  if (drag.lane) {
    if (!drag.moved && drag.pick && Math.abs(x - drag.x) * $('overlay').clientWidth < 4) return; // still a click
    drag.moved = true; g.lanes.forEach((l, i) => { l.x = drag.was[i]; });
    shiftLanes(chosenLanes(g, drag.lane), x - drag.x);
  } else if (drag.mark) drag.mark.y = y;
  else if (drag.old) {
    const o = drag.old, dx = chosen.kind === 'strip' ? 0 : x - drag.x, dy = y - drag.y, end = drag.id.at(-1);
    if (end !== 'b') { chosen.x = o.x + dx; chosen.y = o.y + dy; }
    if (end !== 'a') { chosen.x2 = o.x2 + dx; chosen.y2 = o.y2 + dy; }
  }
  else if (drag.note) { if (!['strip', 'bracket'].includes(drag.note.kind)) drag.note.x2 = x; drag.note.y2 = y; } else {
    const v = viewOf(g), p = [x * v.w, y * v.h], d = [p[0] - drag.from[0], p[1] - drag.from[1]];
    let quad = null, { split } = drag;
    if (drag.id === 'split') { const to = Calc.project(drag.quad); split = Calc.clamp(to.back(...p)[1], 0.05, 0.95); quad = drag.quad; }
    else if (drag.id === 'move') quad = drag.quad.map(([a, b]) => [a + d[0], b + d[1]]);
    else if (drag.id === 'new') {
      if (Math.hypot(...d) < 8 * v.w / $('sheet').clientWidth) return;
      const a = g.free ? 0 : slope(drag.quad) * Math.PI / 180, ax = [Math.cos(a), Math.sin(a)], ay = [-Math.sin(a), Math.cos(a)], u = d[0] * ax[0] + d[1] * ax[1], w = d[0] * ay[0] + d[1] * ay[1], o = drag.from, at = (s, r) => [o[0] + s * ax[0] + r * ay[0], o[1] + s * ax[1] + r * ay[1]];
      const [l, r] = [Math.min(0, u), Math.max(0, u)], [top, b] = [Math.min(0, w), Math.max(0, w)];
      quad = [at(l, top), at(r, top), at(r, b), at(l, b)];
    } else quad = pulled(g, drag.quad, drag.id, p);
    if (!['move', 'split'].includes(drag.id)) split = splitIn(g, quad);
    drag.now = { quad, split };
  }
  if (drag.id !== 'move' && !drag.lane) showLens(e, drag.mark ? 'y' : '');
  drawOverlay();
});
// The user changes the crop. If it now shows more of the photo than the program has looked at, the lanes are found again, unless the user changed them.
function reframe(g, quad, split) {
  const untouched = !g.pair && JSON.stringify(g.lanes) === g.auto, seenIn = Calc.project(hasLoose(g) ? g.loose : g.quad);
  placeUnit(g, quad, split); for (const k of rowsOfGel(g)) k.mine = true; // from now on the crop only changes when the user asks for it
  if (!untouched) return;
  if (quad.some((p) => seenIn.back(...p).some((v) => v < -0.02 || v > 1.02))) { g.lanes = []; findLanes(g, null); } else g.auto = JSON.stringify(g.lanes);
}
const stop = () => {
  if (!drag) return;
  const g = gel(), d = drag;
  drag = null; hideLens();
  if (d.id === 'turn') return turned(g);
  if (d.now && Calc.convex(d.now.quad) && Math.min(...Calc.frameSize(d.now.quad)) >= 12) {
    reframe(g, d.now.quad, d.now.split);
  }
  if (d.note && Math.hypot(d.note.x2 - d.note.x, d.note.y2 - d.note.y) < 0.012) g.notes.pop();
  if (d.lane && d.pick && !d.moved) { if (!many.delete(d.lane)) many.add(d.lane); chosen = null; }
  if (d.lane) g.lanes = order(g);
  if (d.note && g.notes.includes(d.note)) chosen = d.note;
  letGo(); refocus();
};
// A lane that is dragged past its neighbour changes place in the list too, unless the person chose an order.
function order(g) { const before = JSON.parse(held).gels.find((k) => k.id === g.id).lanes.map((l) => l.x), sorted = before.every((x, i) => !i || x >= before[i - 1]); return sorted ? natural(g) : g.lanes; }
// A single click adds something. A finger that scrolls the page does not count as a click.
$('overlay').addEventListener('click', (e) => {
  const g = gel(), [x, y] = place(e);
  if (g && aim && !before && !panned) { const what = aim; if (what === 'bend') { change(() => { g.bend.push({ x, y }); }); return; } aim = null; hideLens(); say(null); change(() => { g[what] = Calc.clamp(y, 0, 1); }); return; }
  if (!g || before || panned || e.target.dataset?.h) return;
  if (view() === 'bands') addBand(g, x, y);
  else if (step === 'fill') { const xs = g.lanes.map((l) => l.x), at = natural(g).findIndex((l) => { const [a, b] = Calc.borders(xs, l.x); return x >= a && x < b; }); $('roles').children[at]?.querySelector('select').focus(); }
  else if (view() === 'lanes') change(() => { const at = g.lanes.findIndex((k) => k.x > x); g.lanes.splice(at < 0 ? g.lanes.length : at, 0, { x, name: '', show: true, ladder: false, marks: [] }); });
  else if (view() === 'notes' && pen === 'mark') { const text = $('noteSign').value, about = g.notes.find((n) => n.kind === 'mark' && n.text === text)?.about; change(() => { g.notes.push({ kind: 'mark', x, y, x2: x, y2: y, text, ...(about ? { about } : {}) }); }); }
  else if (view() === 'notes' && pen === 'text') {
    const text = $('noteText').value.trim();
    if (text) change(() => { g.notes.push({ kind: 'text', x, y, x2: x, y2: y, text }); }); else { say('noteNeedsText'); $('noteText').focus(); }
  }
});
$('overlay').addEventListener('pointerup', stop);
$('overlay').addEventListener('pointercancel', stop);
$('overlay').addEventListener('keydown', (e) => {
  const id = e.target.dataset?.h, move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], g = gel();
  if (!id || !move) return;
  e.preventDefault();
  const far = e.shiftKey ? 10 : 1;
  if (id === 'turn') { hold(); turnTo(g, -slope(unitOf(g).quad) + (move[0] + move[1]) * -far / 10); cropPanel(g); drawOverlay(); $('overlay').querySelector('[data-h="turn"]').focus(); return; } // the end of the movement is when the key comes up
  if (view() === 'lanes') { const l = thingAt(g, id); change(() => shiftLanes(chosenLanes(g, l), move[0] * far * 0.001)); }
  else if (view() === 'bands') { const m = thingAt(g, id); chosen = m; change(() => { m.y = Calc.clamp(m.y + move[1] * far * 0.001, 0, 1); }); }
  else if (view() === 'notes') { const n = thingAt(g, id), end = id.at(-1), [dx, dy] = move.map((v) => v * far * 0.001); change(() => { if (end !== 'b') { n.x += dx; n.y += dy; } if (end !== 'a') { n.x2 += dx; n.y2 += dy; } }); }
  else if (id === 'split') change(() => { const { quad, split } = unitOf(g); reframe(g, quad, Calc.clamp(split + move[1] * far * 0.001, 0.05, 0.95)); });
  else {
    const v = viewOf(g), unit = v.w / 1000 * far, { quad: q } = unitOf(g), i = Number(id.slice(1)), p = id === 'move' ? null : id[0] === 'c' ? q[i] : [(q[i][0] + q[(i + 1) % 4][0]) / 2, (q[i][1] + q[(i + 1) % 4][1]) / 2], next = !p ? q.map(([x, y]) => [x + move[0] * unit, y + move[1] * unit]) : pulled(g, q, id, [p[0] + move[0] * unit, p[1] + move[1] * unit]);
    if (Calc.convex(next)) change(() => reframe(g, next));
  }
  $('overlay').querySelector(`[data-h="${id}"]`)?.focus();
});
$('overlay').addEventListener('keyup', (e) => { if (e.target.dataset?.h === 'turn' && held && !drag) { turned(gel()); $('overlay').querySelector('[data-h="turn"]')?.focus(); } });
function addBand(g, x, y) {
  const xs = g.lanes.map((l) => l.x), l = g.lanes.find((k) => { const [a, b] = Calc.borders(xs, k.x); return x >= a && x < b; });
  if (!l) return;
  change(() => {
    if (!l.marks.length) l.marks.push(...(l.more ?? []).filter((k) => k >= 0 && k <= 1).map((k) => ({ y: k }))); // what the user added under Lanes stays
    const at = Calc.snap(lineOf(g, l), y), same = l.marks.find((m) => Math.abs(m.y - at) < 0.004);
    if (!same) l.marks.push({ y: at });
  });
}

// ---------- buttons ----------
$('undo').onclick = () => travel(past, future);
$('redo').onclick = () => travel(future, past);
addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.target.matches('input[type=text], textarea') || !gel()) return;
  if (e.key === 'z' && !e.shiftKey) { e.preventDefault(); travel(past, future); } else if (e.key === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) { e.preventDefault(); travel(future, past); }
});
$('saveProject').onclick = saveProject;
$('expect').onchange = () => change(() => { gel().expect = $('expect').value.trim(); });
$('before').onclick = () => { before = !before; render(); };
$('split').oninput = drawStage;
$('zoomIn').onclick = () => zoomMiddle(zoom * 1.4);
$('zoomOut').onclick = () => zoomMiddle(zoom / 1.4);
$('zoomFit').onclick = () => { zoom = 1; drawStage(); };
addEventListener('resize', () => { if (gel()) drawStage(); });
const quarters = (n, flip = false) => change(() => { const g = n ? joinRows(gel()) : gel(); for (const k of rowsOfGel(g)) quarter(k, n, flip); if (n) g.done = false; setTone(g); tie(); });

$('splitRows').onclick = () => { makeRows(); say('rowsSplit'); };
$('turnOver').onclick = () => change(() => { const g = joinRows(gel()); quarter(g, 1); quarter(g, 1); findLanes(g, null); settle(g); lanePick = null; });
$('kindDna').onchange = $('kindProtein').onchange = () => change(() => { for (const g of rowsOfGel(gel())) { g.chosen = true; g.picked = false; g.others = []; setKind(g, $('kindDna').checked ? 'dna' : 'protein'); } });
$('straighten').onclick = () => {
  const g = gel(), s = Calc.slant(Calc.cut(viewOf(g), Calc.grow(unitOf(g).quad, 1.12), 900)); // a little more than the frame: half a lane at the edge would pull the angle aside
  if (s === null) return say('straightNone');
  if (Math.abs(s) < 0.15) return say('straightFine');
  hold(); turnTo(g, -slope(unitOf(g).quad) - s); turned(g);
  say('straightDone', { deg: num(-s, 1) });
};
$('whole').onclick = () => change(() => { const g = gel(); g.free = false; reframe(g, whole(g)); });
$('angle').oninput = () => { hold(); turnTo(gel(), Number($('angle').value)); $('angleOut').value = Number($('angle').value).toFixed(1); drawOverlay(); };
$('angle').onchange = () => { hold(); turned(gel()); };
$('angleOut').onchange = () => { hold(); turnTo(gel(), Number($('angleOut').value) || 0); turned(gel()); };
$('tight').onclick = () => {
  let n;
  change(() => { n = crops(gel()); });
  say(n ? 'tightDone' : 'lanesNone');
};
$('turnLeft').onclick = () => quarters(-1);
$('turnRight').onclick = () => quarters(1);
$('mirror').onclick = () => quarters(0, true);
$('free').onchange = () => change(() => {
  const g = gel();
  g.free = $('free').checked;
  if (!g.free) { const { quad } = unitOf(g), [w, h] = Calc.frameSize(quad), [x, y] = Calc.middle(quad); placeUnit(g, Calc.turnPoints([[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]], slope(quad), [x, y])); }
});

for (const id of ['black', 'white', 'gamma']) {
  $(id).oninput = () => {
    hold();
    const tone = gel().tone, v = Number($(id).value) / 1000;
    if (id === 'gamma') tone.gamma = Math.round(3 ** (v * 10) * 100) / 100; else { tone.auto = false; if (id === 'black') tone.black = Math.min(v, tone.white - 0.01); else tone.white = Math.max(v, tone.black + 0.01); }
    tie(); lightPanel(gel()); drawStage();
  };
  $(id).onchange = letGo;
}
$('auto').onclick = () => change(() => { const { tone } = gel(); tone.auto = true; tone.gamma = 1; setTone(gel()); });
$('plain').onclick = () => change(() => { Object.assign(gel().tone, PLAIN, { auto: false, flat: false, channel: picOf(gel()).ch === 3 ? 'colour' : 'grey' }); });
$('flat').onchange = () => change(() => { gel().tone.flat = $('flat').checked; setTone(gel()); });
$('invert').onchange = () => change(() => { gel().tone.invert = $('invert').checked; });
$('channel').onchange = () => change(() => { gel().tone.channel = $('channel').value; setTone(gel()); });
$('polarity').onchange = () => change(() => { gel().tone.dark = $('polarity').value === 'dark'; setTone(gel()); });
$('showOver').onchange = drawStage;

$('findLanes').onclick = () => { let n; change(() => { n = relane(gel(), null); }); say(...(n ? [foundText(gel()), { n }] : ['lanesNone'])); };
$('laneCount').onchange = () => { const n = Math.round(Number($('laneCount').value)); if (n >= 1 && n <= 60) change(() => relane(gel(), n)); else render(); };
$('allLanes').onclick = () => change(() => { const g = gel(); g.lanes = natural(g); for (const l of g.lanes) l.show = true; });
$('ladder').onchange = () => pickLadder(gel(), $('ladder').value);
function pickLadder(g, value, only = null) { // only: just this lane, when the ladders on the gel differ. The question also kept the sizes of the other ladder away
  change(() => { const key = takeOwn(g, value); if (only) { only.key = key === g.ladder ? '' : key; g.others = []; for (const l of g.lanes) if (l === only || l.ladder && l.key && !l.marks.length) findLadder(g, l); return; } g.ladder = key; remember('ladder-' + ladderKind(g), g.ladder); if (g.ladder === 'custom') keepOwn(g); g.picked = true; g.others = []; for (const l of g.lanes) l.key = ''; findLadder(g); });
  if (!only) usedAgain(g);
}
// The same ladder chosen on a second photo is one the lab uses, so it gets its tick under My ladders. Once is not enough: a wrong ladder there costs more names than a right one gains. Who takes the tick away keeps it away.
function usedAgain(g) {
  const key = g.ladder, sha = photos.get(g.id).sha, seen = recall('ladders-chosen', {}), was = seen[key];
  if (!['dna', 'protein'].includes(Ladders[key]?.kind) || recall('my-ladders', []).includes(key) || was === false || was === sha) return;
  remember('ladders-chosen', { ...seen, [key]: sha }); if (!was) return;
  remember('my-ladders', [...recall('my-ladders', []), key]); render(); say('ladderKept', { name: ladderName(g) });
}
$('keepLadder').onclick = () => { const g = gel(); remember('my-ladders', [...recall('my-ladders', []), g.ladder]); render(); say('ladderKept', { name: ladderName(g) }); $('ladder').focus(); };
$('myLadders').onchange = (e) => {
  const at = e.target.value;
  if (!e.target.checked) remember('ladders-chosen', { ...recall('ladders-chosen', {}), [at]: false });
  remember('my-ladders', [...$('myLadders').querySelectorAll('input:checked')].map((c) => c.value));
  change(() => { const g = gel(); if (!g.picked && JSON.stringify(g.lanes) === g.auto) { guessLadder(g); g.auto = JSON.stringify(g.lanes); amongMine(g); } }); // what the user changed stays
  $('myLadders').querySelector(`[value="${at}"]`).focus();
};
$('custom').onchange = () => { const g = gel(); change(() => { g.custom = $('custom').value; keepOwn(g); findLadder(g); }); };
$('unit').onchange = () => change(() => setUnit(gel(), $('unit').value));
$('findLadder').onclick = () => change(() => { gel().others = []; findLadder(gel()); });
$('shiftUp').onclick = () => change(() => shift(gel(), 1));
$('shiftDown').onclick = () => change(() => shift(gel(), -1));
$('saveSizes').onclick = () => {
  const rows = sizeRows(gel());
  download(fileName(t('sizesFile'), 'csv', gel()), Kit.toCsv(rows, lang));
};
$('noteColour').onchange = () => change(() => { gel().noteColour = $('noteColour').value; });

$('gelTitle').onchange = () => change(() => { gel().title = $('gelTitle').value; });
$('detail').onchange = () => change(() => { gel().detail = $('detail').value; });
for (const id of ['width', 'cols', 'font', 'labelAngle', 'dpi', 'letters', 'frame', 'sizes', 'face', 'glass', 'poles', 'lines', 'target', 'margin']) $(id).onchange = () => {
  const e = $(id);
  change(() => { S.fig[id] = e.type === 'checkbox' ? e.checked : ['labelAngle', 'face'].includes(id) ? e.value : Number(e.value); });
  keepFig();
};
$('savePng').onclick = () => saveFigure('png');
$('saveTiff').onclick = () => saveFigure('tiff');
$('saveSvg').onclick = () => saveFigure('svg');
$('savePdf').onclick = () => saveFigure('pdf');
$('saveDocx').onclick = () => saveFigure('docx');
$('savePptx').onclick = () => saveFigure('pptx');
$('copy').onclick = async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': drawn().then(pngOf).then((b) => new Blob([b], { type: 'image/png' })) })]); say('copied'); } catch { say('copyFail'); } };
$('caption').onchange = () => ownCaption($('caption').value);
$('saveReport').onclick = () => download(fileName(t('reportFile'), 'txt'), notesFile(), 'text/plain');

$('example').onclick = async () => {
  for (const [make, kind, name] of [['agarose', 'dna', 'exampleDna'], ['protein', 'protein', 'exampleProtein']]) {
    const raw = Example[make](), g = await addPhoto(t(name), raw, null, raw.quad ?? null);
    photos.get(g.id).example = make;
    if (g.kind !== kind) setKind(g, kind);
    g.chosen = g.picked = true; g.ladder = kind === 'dna' ? 'gr1k' : 'prplus';
    g.tone.flat = true; setTone(g);
    findLanes(g, null);
    g.lanes.forEach((l, i) => { l.name = all('exampleLanes_' + kind)[i] ?? ''; });
    if (kind === 'dna' && g.lanes[4]) g.lanes[4].role = 'neg'; g.done = true;
    g.title = t('exampleTitle_' + kind); g.detail = t('detailExample_' + kind);
    if (kind === 'protein') { const l = g.lanes[6]; if (l) l.marks.push({ y: Calc.snap(profileOf(g, l), Example.proteinAt(29)) }); g.notes = []; } else for (const [i, bp] of [[1, 1480], [3, 620]]) if (g.lanes[i]) g.lanes[i].marks.push({ y: Calc.snap(profileOf(g, g.lanes[i]), Example.dnaAt(bp)) });
    S.gels.push(g);
  }
  S.fig = { ...S.fig, width: 174, cols: 2 };
  now = S.gels[0].id; step = 'gel'; home = false; lanePick = null; past = [];
  render();
};
const all = (key) => TEXT[lang][key];
onFiles(open);
// A photo from the clipboard, such as a screenshot. Text keeps going to the field it is pasted in.
addEventListener('paste', async (e) => {
  const files = [...e.clipboardData?.files ?? []].filter((f) => f.type.startsWith('image/'));
  if (!files.length || e.defaultPrevented) return;
  e.preventDefault(); seal(); await open(files);
});
start();
