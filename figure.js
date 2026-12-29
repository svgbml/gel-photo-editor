'use strict';
// Draws the figure as SVG text, in millimetres. The screen, the PNG, the TIFF and the SVG file all come from here.
// gel: { image (data address), ratio (height / width of the whole cut-out picture), pieces, lanes, notes, ladders: [{ marks, side, name }], unit, head, title, colour, light }
//   The image holds the pieces next to each other, without gaps.
//   rows: [{ name, values }] above the lanes and groups: [name], both with one text per lane that is shown; corners: marks the four corners of a cut-out.
// opt: { width, cols, font (points), angle: 'auto' | '0' | '45' | '90', letters, frame, sizes }
const Figure = {
  GAP: 1.4, // white space with a line in it, where lanes were left out or moved
  esc: (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]),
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
  panel(gel, width, letter, opt, measure) {
    const f = opt.font * 0.3528, { esc } = Figure, text = (s, x, y, o = '') => `<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" font-size="${f.toFixed(3)}" ${o}>${esc(s)}</text>`, w = (s, bold) => measure(String(s), f, bold);
    // One column of sizes per kind of ladder, under the name of that ladder. The first on a side stands against the gel, the next one outside it.
    const columns = gel.ladders.filter((c) => c.marks.length).map((c) => {
      const words = String(c.name ?? '').split(/ +(?!(?:bp|kb|kDa)\b)/).filter(Boolean), unit = `(${gel.unit})`, wide = Math.max(...c.marks.map((m) => w(m.text)), w(unit), ...words.map((x) => w(x))), head = [];
      for (const x of words) if (head.length && w(`${head.at(-1)} ${x}`) <= wide) head[head.length - 1] += ` ${x}`; else head.push(x);
      return { ...c, head: [...head, unit], room: wide + 3 };
    });
    let left = 0, right = 0;
    for (const c of columns) if (c.side === 'right') { c.away = right; right += c.room; } else { c.away = left; left += c.room; }
    // Rows such as + and −, with their name on the left, and above them the names of groups of lanes.
    const shown = gel.pieces.flatMap((p) => p.lanes), rows = shown.length ? gel.rows ?? [] : [], groups = [], rowH = f * 1.35;
    shown.forEach((_, i) => { const s = gel.groups?.[i]; if (s && groups.at(-1)?.text === s && groups.at(-1).to === i - 1) groups.at(-1).to = i; else if (s) groups.push({ text: s, from: i, to: i }); });
    left = Math.max(left, ...rows.map((r) => (r.name ? w(r.name) + 1.5 : 0)));
    const share = gel.pieces.reduce((t, p) => t + p.b - p.a, 0), gaps = (gel.pieces.length - 1) * Figure.GAP;
    let slack = 0, picW, scale, angle, up = 0, xs;
    for (let round = 0; round < 3; round++) { // slanted names stick out on the right, which leaves less for the picture
      picW = Math.max(5, width - left - Math.max(right, slack, 0.2)); scale = (picW - gaps) / share;
      xs = shown.map((l) => Figure.across(gel.pieces, scale, l.x));
      const long = Math.max(0, ...shown.map((l) => w(l.text))), room = shown.map((l, i) => Math.min(i ? xs[i] - xs[i - 1] : 99, i < xs.length - 1 ? xs[i + 1] - xs[i] : 99)), tight = shown.some((l, i) => w(l.text) + f * 0.3 > room[i]);
      angle = opt.angle !== 'auto' ? Number(opt.angle) : !tight ? 0 : Math.min(...room) > f * 1.5 && !right && !rows.length && !groups.length ? 45 : 90; // slanted names would run into a column on the right
      up = !shown.length ? 0 : angle === 0 ? f * 1.5 : angle === 45 ? (long + f) * 0.72 + f * 0.4 : long + f * 0.6;
      up = Math.max(up, ...columns.map((c) => f * (0.45 + 1.15 * c.head.length)));
      slack = angle === 45 ? Math.max(0, ...shown.map((l, i) => xs[i] + (w(l.text) + f * 0.5) * 0.72 - picW)) : 0;
    }
    const picH = scale * gel.ratio, title = letter || gel.title ? f * 1.9 : 0, near = Math.min(99, ...xs.slice(1).map((x, i) => Math.abs(x - xs[i]))), half = (near === 99 ? picW * 0.5 : near) * 0.42;
    for (const g of groups) { g.a = xs[g.from] - half; g.b = xs[g.to] + half; g.lines = []; for (const s of g.text.split(/ +/)) if (g.lines.length && w(`${g.lines.at(-1)} ${s}`) <= g.b - g.a) g.lines[g.lines.length - 1] += ` ${s}`; else g.lines.push(s); g.small = Math.min(1, (g.b - g.a) / Math.max(...g.lines.map((s) => w(s)))); }
    const above = rows.length * rowH + (groups.length ? f * (0.75 + 1.15 * Math.max(...groups.map((g) => g.lines.length))) : 0), top = title + above + up + (shown.length ? 0 : f * 0.4), out = [], ink = gel.colour;
    if (letter) out.push(text(letter, 0, f * 1.05, `font-weight="bold" style="font-size:${(f * 1.25).toFixed(3)}px"`));
    if (gel.title) out.push(text(gel.title, letter ? f * 1.8 : 0, f * 1.05, 'font-weight="bold"'));
    // The one image is shown once per piece, each time through a window.
    let at = left, from = 0;
    gel.pieces.forEach((p, i) => {
      const pw = (p.b - p.a) * scale, part = p.b - p.a;
      out.push(`<svg x="${at.toFixed(3)}" y="${top.toFixed(3)}" width="${pw.toFixed(3)}" height="${picH.toFixed(3)}" viewBox="${(from / share * 1000).toFixed(3)} 0 ${(part / share * 1000).toFixed(3)} 1000" preserveAspectRatio="none"><use href="#${gel.id}"/></svg>`);
      if (opt.frame) out.push(`<rect x="${at.toFixed(3)}" y="${top.toFixed(3)}" width="${pw.toFixed(3)}" height="${picH.toFixed(3)}" fill="none" stroke="#000" stroke-width="0.2"/>`);
      at += pw; from += part;
      if (i < gel.pieces.length - 1) { out.push(`<line class="cut" x1="${(at + Figure.GAP / 2).toFixed(3)}" x2="${(at + Figure.GAP / 2).toFixed(3)}" y1="${(top - 0.8).toFixed(3)}" y2="${(top + picH + 0.8).toFixed(3)}" stroke="#000" stroke-width="0.3"/>`); at += Figure.GAP; }
    });
    shown.forEach((l, i) => {
      const x = left + xs[i], y = top - f * 0.45;
      out.push(angle === 0 ? text(l.text, x, y, 'text-anchor="middle"') : `<g transform="translate(${(x + f * (angle === 90 ? 0.35 : 0.15)).toFixed(2)} ${y.toFixed(2)}) rotate(${-angle})">${text(l.text, 0, 0)}</g>`);
    });
    const fitted = (s, x, y, k) => text(s, x, y, `text-anchor="middle"${k < 1 ? ` style="font-size:${(f * k).toFixed(3)}px"` : ''}`);
    rows.forEach((r, k) => {
      const y = top - up - f * 0.3 - (rows.length - 1 - k) * rowH;
      if (r.name) out.push(text(r.name, left - 1.5, y, 'text-anchor="end"'));
      shown.forEach((_, i) => { const s = r.values[i]; if (s) out.push(fitted(s, left + xs[i], y, Math.min(1, half * 2.2 / w(s)))); });
    });
    for (const g of groups) {
      const y = top - up - rows.length * rowH - f * 0.4;
      out.push(`<line class="group" x1="${(left + g.a).toFixed(2)}" x2="${(left + g.b).toFixed(2)}" y1="${y.toFixed(2)}" y2="${y.toFixed(2)}" stroke="#000" stroke-width="0.25"/>`);
      g.lines.forEach((s, i) => out.push(fitted(s, left + (g.a + g.b) / 2, y - f * (0.35 + 1.15 * (g.lines.length - 1 - i)), g.small)));
    }
    for (const { marks, side, away, head } of columns) {
      const ys = marks.map((m) => top + m.y * picH), small = Math.min(1, Math.max(0.6, (picH - f * 0.9) / Math.max(1, marks.length - 1) / (f * 1.05))), put = Figure.spread(ys, f * 1.05 * small, top + f * 0.9, top + picH), d = side === 'right' ? 1 : -1, edge = d < 0 ? left - away : left + picW + away, anchor = d < 0 ? 'end' : 'start';
      head.forEach((line, i) => out.push(text(line, edge + d * 2.2, top - f * (0.45 + 1.15 * (head.length - 1 - i)), `text-anchor="${anchor}"`)));
      marks.forEach((m, i) => {
        out.push(`<polyline points="${edge + d * 0.3},${ys[i].toFixed(2)} ${edge + d * 0.8},${ys[i].toFixed(2)} ${edge + d * 1.8},${put[i].toFixed(2)}" fill="none" stroke="#000" stroke-width="0.2"/>`);
        out.push(text(m.text, edge + d * 2.2, put[i] + f * 0.35 * small, `text-anchor="${anchor}"${small < 1 ? ` style="font-size:${(f * small).toFixed(3)}px"` : ''}`));
      });
    }
    const halo = gel.light ? '#000' : '#fff', over = `paint-order="stroke" stroke="${halo}" stroke-width="${(f * 0.18).toFixed(3)}" stroke-linejoin="round"`;
    if (opt.sizes) for (const l of shown) for (const m of l.sizes ?? []) out.push(text(m.text, left + Figure.across(gel.pieces, scale, l.x), Math.max(top + f, top + m.y * picH - f * 0.45 - (m.half ?? 0) * picH), `text-anchor="middle" fill="${gel.light ? '#fff' : '#000'}" ${over}`));
    for (const n of gel.notes) {
      const X = (x) => { const v = Figure.across(gel.pieces, scale, x); return v === null ? null : left + v; }, Y = (y) => top + y * picH, x2 = X(n.x2 ?? n.x), y1 = Y(n.y), y2 = Y(n.y2 ?? n.y), home = gel.pieces.find((p) => (n.x2 ?? n.x) >= p.a && (n.x2 ?? n.x) <= p.b);
      if (!home) continue; // it points at a lane that is left out
      const x1 = X(Math.min(home.b, Math.max(home.a, n.x))); // a tail in a lane that is left out stops at the edge
      if (n.kind === 'text') out.push(text(n.text, x1, y1, `fill="${ink}" dominant-baseline="middle"`));
      else if (n.kind === 'box') out.push(`<rect x="${Math.min(x1, x2).toFixed(2)}" y="${Math.min(y1, y2).toFixed(2)}" width="${Math.abs(x2 - x1).toFixed(2)}" height="${Math.abs(y2 - y1).toFixed(2)}" fill="none" stroke="${ink}" stroke-width="0.35"/>`);
      else { // an arrow; the point is where the mouse was released
        const a = Math.atan2(y2 - y1, x2 - x1), s = Math.min(2.2, Math.hypot(x2 - x1, y2 - y1)), p = (r, t) => `${(x2 - r * Math.cos(a + t)).toFixed(2)},${(y2 - r * Math.sin(a + t)).toFixed(2)}`;
        out.push(`<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${(x2 - s * 0.7 * Math.cos(a)).toFixed(2)}" y2="${(y2 - s * 0.7 * Math.sin(a)).toFixed(2)}" stroke="${ink}" stroke-width="0.45"/><polygon points="${x2.toFixed(2)},${y2.toFixed(2)} ${p(s, 0.4)} ${p(s, -0.4)}" fill="${ink}"/>`);
      }
    }
    return { svg: out.join('\n'), h: top + picH + 0.8, pic: [left, top, picW, picH] };
  },
  build(gels, opt, measure) {
    const cols = Math.min(opt.cols, gels.length), between = 6, each = (opt.width - (cols - 1) * between) / cols, parts = [];
    let y = 1, tall = 0;
    gels.forEach((g, i) => {
      if (i && i % cols === 0) { y += tall + between; tall = 0; }
      const p = Figure.panel(g, each, opt.letters ? String.fromCharCode(65 + i) : '', opt, measure);
      parts.push(`<g transform="translate(${((i % cols) * (each + between)).toFixed(3)} ${y.toFixed(3)})">${p.svg}</g>`);
      tall = Math.max(tall, p.h);
    });
    const h = Math.ceil((y + tall + 1) * 10) / 10;
    const defs = gels.map((g) => `<image id="${g.id}" href="${g.image}" width="1000" height="1000" preserveAspectRatio="none"/>`).join('');
    return { w: opt.width, h, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${opt.width}mm" height="${h}mm" viewBox="0 0 ${opt.width} ${h}" font-family="Arial, Helvetica, 'Liberation Sans', sans-serif"><defs>${defs}</defs><rect width="100%" height="100%" fill="#fff"/>${parts.join('\n')}</svg>` };
  },
};
globalThis.Figure = Figure;
