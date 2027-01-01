// node cmp.js DIR    what differs between a.html and b.html
const fs = require('fs'), d = process.argv[2]; const all = {}; const walk = (p) => fs.statSync(p).isDirectory() ? fs.readdirSync(p).forEach((f) => walk(p + '/' + f)) : p.endsWith('.json') && Object.assign(all, JSON.parse(fs.readFileSync(p))); walk(d);
const c = { photos: 0, error: 0, gels: 0, frame: 0, lanes: 0, ladder: 0, marks: 0, bands: 0, sure: 0, upside: 0, two: 0 };
for (const [f, r] of Object.entries(all)) { const a = r['a.html'], b = r['b.html']; c.photos++; if (a.error || b.error) { c.error++; console.log('ERR', f, a.error ?? '', b.error ?? ''); continue; } const s = JSON.stringify, say = [];
  if (a.length !== b.length) say.push(`gels ${a.length}>${b.length}`);
  a.forEach((g, i) => { const k = b[i]; if (!k) return; c.gels++; const no = (key, x, y, t) => { if (s(x) !== s(y)) { c[key]++; say.push(t ?? key); } };
    no('frame', g.quad, k.quad); no('sure', [g.sure, g.others], [k.sure, k.others], `sure ${g.sure}/${g.others}>${k.sure}/${k.others}`); no('upside', g.upside, k.upside); no('two', g.two, k.two);
    if (s(g.lanes.map((l) => l.x)) !== s(k.lanes.map((l) => l.x))) { c.lanes++; say.push(`lanes ${g.lanes.length}>${k.lanes.length}`); return; }
    g.lanes.forEach((l, j) => { const m = k.lanes[j], t = `${j + 1}/${g.lanes.length}`; if (l.ladder !== m.ladder) { c.ladder++; say.push(`${t} ladder ${l.ladder || '-'}>${m.ladder || '-'} (${m.marks?.length ?? 0})`); } else if (s(l.marks) !== s(m.marks)) { c.marks++; say.push(`${t} ${l.ladder} marks`); } if (s(l.bands) !== s(m.bands)) { c.bands++; const gone = (l.bands ?? []).filter((y) => !(m.bands ?? []).some((z) => Math.abs(z - y) < 0.006)), more = (m.bands ?? []).filter((y) => !(l.bands ?? []).some((z) => Math.abs(z - y) < 0.006)); c.gone = (c.gone ?? 0) + gone.length; c.more = (c.more ?? 0) + more.length; if (gone.length + more.length) say.push(`${t} ${gone.length ? '-' + gone.map((y) => Math.round(y * 1000) / 10) : ''} ${more.length ? '+' + more.map((y) => Math.round(y * 1000) / 10) : ''}`); } }); });
  if (say.length) console.log(f, '|', say.join(', ')); }
console.log(c);
