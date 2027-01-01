'use strict';
// Draws the figure as SVG text, in millimetres. The screen, the PNG, the TIFF and the SVG file all come from here.
// gel: { image (data address), ratio (height / width of the whole cut-out picture), pieces, lanes, notes, ladders: [{ marks, side, name }], unit, head, title, colour, light }
//   The image holds the pieces next to each other, without gaps.
//   rows: [{ name, values }] above the lanes and groups: [name], both with one text per lane that is shown.
//   aside: [{ y, y2, text, kind: 'tick' | 'arrow' | 'bracket' }] on the side without the ladder, and label: one text beside all of it, such as the antibody.
//   strips: [{ a, b, name }], the heights that are shown, under each other; without them the whole height.
//   notes: arrow, text, box, mark (a sign such as *) and zoom (an area that is shown again, larger, on the right).
// opt: { width, cols, font (points), angle: 'auto' | '0' | '45' | '90', letters, frame, sizes, face, clear (white on nothing, for dark slides), edit (names the texts, so that a click can change them) }
// In every text *a* is italic, ^a^ stands higher and ~a~ lower.
const Figure = {
  GAP: 1.4, // white space with a line in it, where lanes were left out or moved
  GAPY: 1.2, // between strips under each other
  FACES: { arial: ["Arial, Helvetica, 'Liberation Sans', sans-serif", 'Arial'], times: ["'Times New Roman', Times, 'Liberation Serif', serif", 'Times New Roman'], calibri: ["Calibri, Carlito, 'Segoe UI', sans-serif", 'Calibri'], verdana: ["Verdana, 'DejaVu Sans', sans-serif", 'Verdana'] },
  parts(s) { // [{ text, kind: '' | 'i' | 'up' | 'down' }]
    const out = []; let at = 0; s = String(s ?? '');
    for (const m of s.matchAll(/([*^~])(?=\S)([^*^~]*?\S)\1/g)) { if (m.index > at) out.push({ text: s.slice(at, m.index), kind: '' }); out.push({ text: m[2], kind: { '*': 'i', '^': 'up', '~': 'down' }[m[1]] }); at = m.index + m[0].length; }
    if (at < s.length) out.push({ text: s.slice(at), kind: '' });
    return out;
  },
  plain: (s) => Figure.parts(s).map((p) => p.text).join(''),
  words: (s) => String(s ?? '').replace(/([*^~])(?=\S)([^*^~]*?\S)\1/g, (_, k, x) => x.split(/ +/).map((v) => k + v + k).join(' ')).split(/ +/).filter(Boolean),
  rich(s, f) {
    const parts = Figure.parts(s); let at = 0;
    if (parts.every((p) => !p.kind)) return Figure.esc(s);
    return parts.map((p) => { const to = p.kind === 'up' ? -0.32 * f : p.kind === 'down' ? 0.16 * f : 0, dy = to - at; at = to; return `<tspan${dy ? ` dy="${dy.toFixed(3)}"` : ''}${p.kind === 'i' ? ' font-style="italic"' : ''}${to ? ` font-size="${(f * 0.7).toFixed(3)}"` : ''}>${Figure.esc(p.text)}</tspan>`; }).join('');
  },
  // Signs that XML forbids, such as the line break that Word pastes, would make the whole drawing unreadable.
  esc: (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]),
  // Labels that would overlap move apart, together as little as possible; the line to the band stays at the band.
  spread(ys, least, from, to) {
    const groups = [];
    ys.forEach((y, i) => {
      groups.push({ sum: y - i * least, n: 1 });
      for (let k = groups.length - 1; k && groups[k - 1].sum / groups[k - 1].n > groups[k].sum / groups[k].n; k--) { const g = groups.pop(); groups[k - 1].sum += g.sum; groups[k - 1].n += g.n; }
    });
    const end = Math.max(from, to - (ys.length - 1) * least);
    return groups.flatMap((g) => Array(g.n).fill(Math.min(end, Math.max(from, g.sum / g.n)))).map((z, i) => z + i * least);
  },
  // A name over at most two lines, broken at a space. Null if it does not fit in the room.
  lines(text, room, measure) {
    if (measure(text) <= room) return [text];
    const words = String(text).split(/ +/), halves = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]).map((h) => [Math.max(...h.map((x) => measure(x))), h]).sort((a, b) => a[0] - b[0]);
    return halves.length && halves[0][0] <= room ? halves[0][1] : null;
  },
  // Place in the picture (fraction of the gel) to millimetres from the left of the picture. Null for a part that is left out.
  across(pieces, scale, x) {
    let at = 0;
    for (const p of pieces) { if (x >= p.a - 1e-9 && x <= p.b + 1e-9) return at + (x - p.a) * scale; at += (p.b - p.a) * scale + Figure.GAP; }
    return null;
  },
  // least: { left, right, top, scale } from the other row of the same gel or the gel beside it, so that the pictures line up.
  panel(gel, width, letter, opt, measure, least = {}) {
    const f = opt.font * 0.3528, { esc } = Figure, dark = opt.clear ? '#fff' : '#000', text = (s, x, y, o = '', key = '') => `<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" font-size="${f.toFixed(3)}" ${o}${key && opt.edit ? ` data-e="${esc(`${gel.id} ${key}`)}"` : ''}>${Figure.rich(s, f)}</text>`, w = (s, bold) => Figure.parts(s).reduce((t, p) => t + measure(p.text, p.kind === 'up' || p.kind === 'down' ? f * 0.7 : f, bold), 0);
    // From a height on the gel to millimetres from the top of the picture. Null for a height that is left out.
    const strips = gel.strips?.length ? [...gel.strips].sort((p, q) => p.a - q.a) : [{ a: 0, b: 1, name: '' }], high = strips.reduce((t, s) => t + s.b - s.a, 0), down = (y) => { let at = 0; for (const s of strips) { if (y >= s.a - 1e-9 && y <= s.b + 1e-9) return at + (y - s.a) * scale * gel.ratio; at += (s.b - s.a) * scale * gel.ratio + Figure.GAPY; } return null; };
    let scale = 1;
    // One column of sizes per kind of ladder, under the name of that ladder. The first on a side stands against the gel, the next one outside it.
    const columns = gel.ladders.map((c) => ({ ...c, marks: c.marks.filter((m) => down(m.y) !== null) })).filter((c) => c.marks.length).map((c) => {
      const words = String(c.name ?? '').split(/ +(?!(?:bp|kb|kDa)\b)/).filter(Boolean), unit = `(${gel.unit})`, wide = Math.max(...c.marks.map((m) => w(m.text)), w(unit), ...words.map((x) => w(x))), head = [];
      for (const x of words) if (head.length && w(`${head.at(-1)} ${x}`) <= wide) head[head.length - 1] += ` ${x}`; else head.push(x);
      return { ...c, head: [...head, unit], room: wide + 3 };
    });
    let left = 0, right = 0;
    for (const c of columns) if (c.side === 'right') { c.away = right; right += c.room; } else { c.away = left; left += c.room; }
    // Marks at the side without a ladder: ticks, arrows and brackets, and outside those one text for the whole gel.
    const aside = (gel.aside ?? []).filter((m) => down(m.y) !== null).sort((p, q) => p.y - q.y), names = strips.some((s) => s.name), free = columns.some((c) => c.side === 'right') && !columns.some((c) => c.side === 'left') ? 'left' : 'right', away = {};
    const take = (what, side, room) => { away[what] = { side, at: side === 'left' ? left : right }; if (side === 'left') left += room; else right += room; };
    if (aside.length) take('aside', free, Math.max(...aside.map((m) => w(m.text))) + 3.6);
    if (names) take('names', 'left', Math.max(...strips.map((s) => w(s.name))) + 2.4);
    const label = []; if (gel.label && !gel.under) { const wide = Math.max(width * 0.18, ...Figure.words(gel.label).map((x) => w(x))); for (const x of Figure.words(gel.label)) if (label.length && w(`${label.at(-1)} ${x}`) <= wide) label[label.length - 1] += ` ${x}`; else label.push(x); take('label', free, Math.max(...label.map((x) => w(x))) + 2.4); }
    const zooms = gel.notes.filter((n) => n.kind === 'zoom').slice(0, 3), inset = zooms.length ? 0.4 : 0; // the enlarged areas get this part of the width of the picture
    // Rows such as + and −, with their name on the left, and above them the names of groups of lanes.
    const shown = gel.pieces.flatMap((p) => p.lanes), rows = shown.length ? gel.rows ?? [] : [], groups = [], rowH = f * 1.35;
    shown.forEach((_, i) => { const s = gel.groups?.[i]; if (s && groups.at(-1)?.text === s && groups.at(-1).to === i - 1) groups.at(-1).to = i; else if (s) groups.push({ text: s, from: i, to: i }); });
    left = Math.max(left, ...rows.map((r) => (r.name ? w(r.name) + 1.5 : 0)), least.left ?? 0);
    const share = gel.pieces.reduce((t, p) => t + p.b - p.a, 0), gaps = (gel.pieces.length - 1) * Figure.GAP;
    let slack = 0, picW, angle, up = 0, xs;
    for (let round = 0; round < 3; round++) { // slanted names stick out on the right, which leaves less for the picture
      picW = Math.max(5, (width - left - Math.max(right, slack, 0.2, least.right ?? 0) - (inset ? 3 : 0)) / (1 + inset)); scale = (picW - gaps) / share; if (scale > least.scale) { scale = least.scale; picW = scale * share + gaps; }
      xs = shown.map((l) => Figure.across(gel.pieces, scale, l.x));
      const long = Math.max(0, ...shown.map((l) => w(l.text))), room = shown.map((l, i) => Math.min(i ? xs[i] - xs[i - 1] : 99, i < xs.length - 1 ? xs[i + 1] - xs[i] : 99)), tight = shown.some((l, i) => w(l.text) + f * 0.3 > room[i]);
      angle = opt.angle !== 'auto' ? Number(opt.angle) : !tight ? 0 : Math.min(...room) > f * 1.5 && !right && !inset && !rows.length && !groups.length ? 45 : 90; // slanted names would run into a column on the right
      up = !shown.length ? 0 : angle === 0 ? f * 1.5 : angle === 45 ? (long + f) * 0.72 + f * 0.4 : long + f * 0.6;
      up = Math.max(up, ...columns.map((c) => f * (0.45 + 1.15 * c.head.length)));
      slack = angle === 45 ? Math.max(0, ...shown.map((l, i) => xs[i] + (w(l.text) + f * 0.5) * 0.72 - picW)) : 0;
    }
    const picH = scale * gel.ratio * high + (strips.length - 1) * Figure.GAPY, title = (letter || gel.title) && !gel.under ? f * 1.9 : 0, near = Math.min(99, ...xs.slice(1).map((x, i) => Math.abs(x - xs[i]))), half = (near === 99 ? picW * 0.5 : near) * 0.42;
    for (const g of groups) { g.a = xs[g.from] - half; g.b = xs[g.to] + half; g.lines = []; for (const s of Figure.words(g.text)) if (g.lines.length && w(`${g.lines.at(-1)} ${s}`) <= g.b - g.a) g.lines[g.lines.length - 1] += ` ${s}`; else g.lines.push(s); g.small = Math.min(1, (g.b - g.a) / Math.max(...g.lines.map((s) => w(s)))); }
    const above = rows.length * rowH + (groups.length ? f * (0.75 + 1.15 * Math.max(...groups.map((g) => g.lines.length))) : 0), top = Math.max(least.top ?? 0, title + above + up + (shown.length ? 0 : f * 0.4)), out = [], ink = gel.colour;
    if (letter) out.push(text(letter, 0, f * 1.05, `font-weight="bold" style="font-size:${(f * 1.25).toFixed(3)}px"`));
    if (gel.title && !gel.under) out.push(text(gel.title, letter ? f * 1.8 : 0, f * 1.05, 'font-weight="bold"', 'title'));
    // The one image is shown once per piece, each time through a window.
    let at = left, from = 0;
    gel.pieces.forEach((p, i) => {
      const pw = (p.b - p.a) * scale, part = p.b - p.a;
      for (const s of strips) {
        const y = (top + down(s.a)).toFixed(3), h = ((s.b - s.a) * scale * gel.ratio).toFixed(3);
        out.push(`<svg x="${at.toFixed(3)}" y="${y}" width="${pw.toFixed(3)}" height="${h}" viewBox="${(from / share * 1000).toFixed(3)} ${s.a ? (s.a * 1000).toFixed(3) : 0} ${(part / share * 1000).toFixed(3)} ${s.b - s.a === 1 ? 1000 : ((s.b - s.a) * 1000).toFixed(3)}" preserveAspectRatio="none"><use href="#${gel.id}"/></svg>`);
        if (opt.frame) out.push(`<rect x="${at.toFixed(3)}" y="${y}" width="${pw.toFixed(3)}" height="${h}" fill="none" stroke="${dark}" stroke-width="0.2"/>`);
      }
      at += pw; from += part;
      if (i < gel.pieces.length - 1) { out.push(`<line class="cut" x1="${(at + Figure.GAP / 2).toFixed(3)}" x2="${(at + Figure.GAP / 2).toFixed(3)}" y1="${(top - 0.8).toFixed(3)}" y2="${(top + picH + 0.8).toFixed(3)}" stroke="${dark}" stroke-width="0.3"/>`); at += Figure.GAP; }
    });
    shown.forEach((l, i) => {
      const x = left + xs[i], y = top - f * 0.45;
      out.push(angle === 0 ? text(l.text, x, y, 'text-anchor="middle"', `lane ${l.i}`) : `<g transform="translate(${(x + f * (angle === 90 ? 0.35 : 0.15)).toFixed(2)} ${y.toFixed(2)}) rotate(${-angle})">${text(l.text, 0, 0, '', `lane ${l.i}`)}</g>`);
    });
    const fitted = (s, x, y, k, key) => text(s, x, y, `text-anchor="middle"${k < 1 ? ` style="font-size:${(f * k).toFixed(3)}px"` : ''}`, key);
    rows.forEach((r, k) => {
      const y = top - up - f * 0.3 - (rows.length - 1 - k) * rowH;
      if (r.name) out.push(text(r.name, left - 1.5, y, 'text-anchor="end"', `row ${r.i}`));
      shown.forEach((_, i) => { const s = r.values[i]; if (s) out.push(fitted(s, left + xs[i], y, Math.min(1, half * 2.2 / w(s)), `cell ${r.i} ${shown[i].i}`)); });
    });
    for (const g of groups) {
      const y = top - up - rows.length * rowH - f * 0.4;
      out.push(`<line class="group" x1="${(left + g.a).toFixed(2)}" x2="${(left + g.b).toFixed(2)}" y1="${y.toFixed(2)}" y2="${y.toFixed(2)}" stroke="${dark}" stroke-width="0.25"/>`);
      g.lines.forEach((s, i) => out.push(fitted(s, left + (g.a + g.b) / 2, y - f * (0.35 + 1.15 * (g.lines.length - 1 - i)), g.small, `group ${shown.slice(g.from, g.to + 1).map((l) => l.i).join('-')}`)));
    }
    for (const { marks, side, away, head } of columns) {
      const ys = marks.map((m) => top + down(m.y)), small = Math.min(1, Math.max(0.6, (picH - f * 0.9) / Math.max(1, marks.length - 1) / (f * 1.05))), put = Figure.spread(ys, f * 1.05 * small, top + f * 0.9, top + picH), d = side === 'right' ? 1 : -1, edge = d < 0 ? left - away : left + picW + away, anchor = d < 0 ? 'end' : 'start';
      head.forEach((line, i) => out.push(text(line, edge + d * 2.2, top - f * (0.45 + 1.15 * (head.length - 1 - i)), `text-anchor="${anchor}"`)));
      marks.forEach((m, i) => {
        out.push(`<polyline points="${edge + d * 0.3},${ys[i].toFixed(2)} ${edge + d * 0.8},${ys[i].toFixed(2)} ${edge + d * 1.8},${put[i].toFixed(2)}" fill="none" stroke="${dark}" stroke-width="0.2"/>`);
        out.push(text(m.text, edge + d * 2.2, put[i] + f * 0.35 * small, `text-anchor="${anchor}"${small < 1 ? ` style="font-size:${(f * small).toFixed(3)}px"` : ''}`));
      });
    }
    if (aside.length) {
      const { side, at: far } = away.aside, d = side === 'right' ? 1 : -1, edge = d < 0 ? left - far : left + picW + far, Y = (y) => top + (down(Math.min(1, y)) ?? down(aside[0].y)), ys = aside.map((m) => (m.kind === 'bracket' ? (Y(m.y) + Y(down(m.y2) === null ? m.y : m.y2)) / 2 : Y(m.y))), put = Figure.spread(ys, f * 1.05, top + f * 0.4, top + picH);
      aside.forEach((m, i) => {
        const x = (k) => (edge + d * k).toFixed(2), y = ys[i];
        if (m.kind === 'arrow') out.push(`<polygon class="target" points="${x(0.4)},${y.toFixed(2)} ${x(2.2)},${(y - 0.9).toFixed(2)} ${x(2.2)},${(y + 0.9).toFixed(2)}" fill="${dark}"/>`);
        else if (m.kind === 'bracket') { const a = Y(m.y).toFixed(2), b = Y(down(m.y2) === null ? m.y : m.y2).toFixed(2); out.push(`<polyline points="${x(0.5)},${a} ${x(1.2)},${a} ${x(1.2)},${b} ${x(0.5)},${b}" fill="none" stroke="${dark}" stroke-width="0.25"/><line x1="${x(1.2)}" y1="${y.toFixed(2)}" x2="${x(2.2)}" y2="${put[i].toFixed(2)}" stroke="${dark}" stroke-width="0.2"/>`); }
        else out.push(`<polyline points="${x(0.3)},${y.toFixed(2)} ${x(0.8)},${y.toFixed(2)} ${x(2.2)},${put[i].toFixed(2)}" fill="none" stroke="${dark}" stroke-width="0.2"/>`);
        out.push(text(m.text, edge + d * 2.8, put[i] + f * 0.35, `text-anchor="${d < 0 ? 'end' : 'start'}"`, m.key));
      });
    }
    if (names) strips.forEach((s, i) => { if (s.name) out.push(text(s.name, left - away.names.at - 1.4, top + down(s.a) + (s.b - s.a) * scale * gel.ratio / 2 + f * 0.35, 'text-anchor="end"', `note ${s.i}`)); });
    if (gel.label && !gel.under) { const { side, at: far } = away.label, d = side === 'right' ? 1 : -1; label.forEach((s, i) => out.push(text(s, (d < 0 ? left - far : left + picW + far) + d * 1.8, top + picH / 2 + f * (0.35 + 1.15 * (i - (label.length - 1) / 2)), `text-anchor="${d < 0 ? 'end' : 'start'}"`, 'side'))); }
    const halo = gel.light ? '#000' : '#fff', over = `paint-order="stroke" stroke="${halo}" stroke-width="${(f * 0.18).toFixed(3)}" stroke-linejoin="round"`;
    if (opt.sizes) for (const l of shown) for (const m of l.sizes ?? []) if (down(m.y) !== null) out.push(text(m.text, left + Figure.across(gel.pieces, scale, l.x), Math.max(top + f, top + down(m.y) - f * 0.45 - (m.half ?? 0) * scale * gel.ratio), `text-anchor="middle" fill="${gel.light ? '#fff' : '#000'}" ${over}`));
    gel.notes.forEach((n, i) => {
      if (['zoom', 'bracket', 'strip'].includes(n.kind)) return;
      const X = (x) => { const v = Figure.across(gel.pieces, scale, x); return v === null ? null : left + v; }, room = strips.find((s) => (n.y2 ?? n.y) >= s.a && (n.y2 ?? n.y) <= s.b), Y = (y) => top + down(Math.min(room.b, Math.max(room.a, y))), x2 = X(n.x2 ?? n.x), home = gel.pieces.find((p) => (n.x2 ?? n.x) >= p.a && (n.x2 ?? n.x) <= p.b);
      if (!home || !room) return; // it points at a lane or a height that is left out
      const y1 = Y(n.y), y2 = Y(n.y2 ?? n.y);
      const x1 = X(Math.min(home.b, Math.max(home.a, n.x))); // a tail in a lane that is left out stops at the edge
      if (n.kind === 'text') out.push(text(n.text, x1, y1 + f * 0.35, `fill="${ink}"`, `note ${n.i ?? i}`));
      else if (n.kind === 'mark') out.push(text(n.text, x1, y1 + f * 0.45, `fill="${ink}" font-weight="bold" text-anchor="middle" style="font-size:${(f * 1.35).toFixed(3)}px"`));
      else if (n.kind === 'box') out.push(`<rect x="${Math.min(x1, x2).toFixed(2)}" y="${Math.min(y1, y2).toFixed(2)}" width="${Math.abs(x2 - x1).toFixed(2)}" height="${Math.abs(y2 - y1).toFixed(2)}" fill="none" stroke="${ink}" stroke-width="0.35"/>`);
      else { // an arrow; the point is where the mouse was released
        const a = Math.atan2(y2 - y1, x2 - x1), s = Math.min(2.2, Math.hypot(x2 - x1, y2 - y1)), p = (r, t) => `${(x2 - r * Math.cos(a + t)).toFixed(2)},${(y2 - r * Math.sin(a + t)).toFixed(2)}`;
        out.push(`<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${(x2 - s * 0.7 * Math.cos(a)).toFixed(2)}" y2="${(y2 - s * 0.7 * Math.sin(a)).toFixed(2)}" stroke="${ink}" stroke-width="0.45"/><polygon points="${x2.toFixed(2)},${y2.toFixed(2)} ${p(s, 0.4)} ${p(s, -0.4)}" fill="${ink}"/>`);
      }
    });
    // Areas that are shown again, larger, next to the gel. The factor is the same in both directions.
    const big = [], roomW = picW * inset, roomH = (picH - (zooms.length - 1) * 4) / Math.max(1, zooms.length);
    zooms.forEach((n, i) => {
      const home = gel.pieces.find((p) => (n.x + n.x2) / 2 >= p.a && (n.x + n.x2) / 2 <= p.b), strip = strips.find((s) => (n.y + n.y2) / 2 >= s.a && (n.y + n.y2) / 2 <= s.b);
      if (!home || !strip) return;
      const [a, b] = [Math.min(n.x, n.x2), Math.max(n.x, n.x2)].map((v) => Math.min(home.b, Math.max(home.a, v))), [c, e] = [Math.min(n.y, n.y2), Math.max(n.y, n.y2)].map((v) => Math.min(strip.b, Math.max(strip.a, v))), rw = (b - a) * scale, rh = (e - c) * scale * gel.ratio, k = Math.min(roomW / rw, roomH / rh), before = gel.pieces.slice(0, gel.pieces.indexOf(home)).reduce((t, p) => t + p.b - p.a, 0) + a - home.a, x = left + picW + Math.max(right, slack) + 3, y = top + i * (roomH + 4);
      const num = (v) => v.toFixed(3), box = (x, y, w, h, o) => `<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" fill="none" ${o}/>`;
      out.push(`<svg class="zoom" x="${num(x)}" y="${num(y)}" width="${num(rw * k)}" height="${num(rh * k)}" viewBox="${num(before / share * 1000)} ${num(c * 1000)} ${num((b - a) / share * 1000)} ${num((e - c) * 1000)}" preserveAspectRatio="none"><use href="#${gel.id}"/></svg>`, box(x, y, rw * k, rh * k, `stroke="${dark}" stroke-width="0.35"`), box(left + Figure.across(gel.pieces, scale, a), top + down(c), rw, rh, `stroke="${ink}" stroke-width="0.35" stroke-dasharray="1 0.6"`));
      const sign = `${k.toFixed(1).replace(/\.0$/, '')}×${zooms.length > 1 ? ` (${i + 1})` : ''}`;
      out.push(text(sign, x + 0.8, y + f * 1.05, `fill="${gel.light ? '#fff' : '#000'}" ${over}`));
      if (zooms.length > 1) out.push(text(String(i + 1), left + Figure.across(gel.pieces, scale, a) + 0.5, top + down(c) + f, `fill="${ink}"`));
      big.push(k);
    });
    return { svg: out.join('\n'), h: top + picH + 0.8, pic: [left, top, picW, picH], big, sized: columns.length > 0, scale, right: Math.max(right, slack, 0.2) };
  },
  // A gel with under: true is the second row of wells of the gel before it: it stands below it, at the same scale and in line with it.
  // Gels beside each other are equally high, so the wide one gets more room.
  build(gels, opt, measure) {
    const cells = []; for (const g of gels) if (g.under && cells.length) cells.at(-1).push(g); else cells.push([g]);
    const cols = Math.min(opt.cols, cells.length), between = 6, parts = [], info = [], most = (list, k) => Math.max(...list.map((p) => p[k]));
    const stack = (cell, width, letter, top = 0) => {
      const one = (least) => cell.map((g, i) => Figure.panel(g, width, i ? '' : letter, opt, measure, i ? { ...least, top: 0 } : { ...least, top })), first = one({}); if (cell.length === 1) return first;
      const margins = { left: Math.max(...first.map((p) => p.pic[0])), right: most(first, 'right') }, second = one(margins); return one({ ...margins, scale: Math.min(...second.map((p) => p.scale)) });
    };
    let y = 1;
    for (let from = 0; from < cells.length; from += cols) {
      const row = cells.slice(from, from + cols), n = row.length, room = opt.width - (cols - 1) * between, letters = row.map((_, i) => (opt.letters ? String.fromCharCode(65 + from + i) : '')); let wide = row.map(() => room / cols), made = row.map((c, i) => stack(c, wide[i], letters[i]));
      if (n > 1 && n === cols) for (let k = 0; k < 4; k++) {
        const slim = made.map((c) => c.reduce((s, p) => s + p.pic[3], 0) / c[0].pic[2]), margins = made.map((c, i) => wide[i] - c[0].pic[2]), H = (room - margins.reduce((s, m) => s + m, 0)) / slim.reduce((s, q) => s + 1 / q, 0), want = slim.map((q, i) => margins[i] + H / q), low = room / cols * 0.5;
        const small = want.map((v) => v < low), rest = room - small.filter(Boolean).length * low, sum = want.reduce((s, v, i) => s + (small[i] ? 0 : v), 0);
        wide = want.map((v, i) => (small[i] ? low : v / sum * rest)); made = row.map((c, i) => stack(c, wide[i], letters[i]));
      }
      if (n > 1) { const top = Math.max(...made.map((c) => c[0].pic[1])); made = row.map((c, i) => stack(c, wide[i], letters[i], top)); }
      let x = 0, tall = 0;
      made.forEach((c, i) => {
        let at = y; for (const p of c) { parts.push(`<g transform="translate(${x.toFixed(3)} ${at.toFixed(3)})">${p.svg}</g>`); info.push({ big: p.big, sized: p.sized, wide: p.pic[2], pic: [p.pic[0] + x, p.pic[1] + at, p.pic[2], p.pic[3]] }); at += p.h + 2; }
        tall = Math.max(tall, at - 2 - y); x += wide[i] + between;
      });
      y += tall + between;
    }
    y -= between; const tall = 0;
    const h = Math.ceil((y + tall + 1) * 10) / 10;
    const defs = gels.map((g) => `<image id="${g.id}" href="${g.image}" width="1000" height="1000" preserveAspectRatio="none"/>`).join('');
    return { w: opt.width, h, info, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${opt.width}mm" height="${h}mm" viewBox="0 0 ${opt.width} ${h}" font-family="${(Figure.FACES[opt.face] ?? Figure.FACES.arial)[0]}"${opt.clear ? ' fill="#fff"' : ''}><defs>${defs}</defs>${opt.clear ? '' : '<rect width="100%" height="100%" fill="#fff"/>'}${parts.join('\n')}</svg>` };
  },
};
globalThis.Figure = Figure;
