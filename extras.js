'use strict';
// Calculations and drawings around the figure: the calibration curve and the appendix sheet. No screen in here.
const Extras = {
  // ---------- ZIP ----------
  // files: [{ name, data }]. Stored without compressing: pictures are already compressed.
  zip(files, when = new Date()) {
    const enc = new TextEncoder(), parts = [], list = [], num16 = (v) => [v & 255, v >>> 8 & 255], num32 = (v) => [...num16(v), ...num16(v >>> 16)]; let at = 0;
    const put = (to, x) => { const b = x instanceof Uint8Array ? x : Uint8Array.from(x); to.push(b); return b.length; }, day = (when.getFullYear() - 1980) << 9 | (when.getMonth() + 1) << 5 | when.getDate(), time = when.getHours() << 11 | when.getMinutes() << 5 | when.getSeconds() >> 1, used = new Set();
    for (const f of files) {
      let title = f.name; for (let k = 2; used.has(title.toLowerCase()); k++) title = f.name.replace(/(\.[^.]*)?$/, (e) => ` ${k}${e}`);
      used.add(title.toLowerCase());
      const name = enc.encode(title), data = new Uint8Array(f.data), head = [...num16(20), ...num16(0x800), ...num16(0), ...num16(time), ...num16(day), ...num32(Extras.crc(data)), ...num32(data.length), ...num32(data.length), ...num16(name.length), 0, 0], from = at;
      at += put(parts, [80, 75, 3, 4, ...head]) + put(parts, name) + put(parts, data);
      put(list, [80, 75, 1, 2, 20, 0, ...head, ...Array(8).fill(0), 0, 0, ...num32(from)]); put(list, name);
    }
    const long = list.reduce((s, b) => s + b.length, 0), out = new Uint8Array(at + long + 22);
    let pos = 0; for (const b of [...parts, ...list, Uint8Array.from([80, 75, 5, 6, 0, 0, 0, 0, ...num16(files.length), ...num16(files.length), ...num32(long), ...num32(at), 0, 0])]) { out.set(b, pos); pos += b.length; }
    return out;
  },
  crc(data) {
    Extras.table ??= Uint32Array.from({ length: 256 }, (_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? i >>> 1 ^ 0xedb88320 : i >>> 1; return i; });
    let c = 0xffffffff; for (const b of data) c = Extras.table[(c ^ b) & 255] ^ c >>> 8; return (c ^ 0xffffffff) >>> 0;
  },

  // ---------- calibration curve ----------
  // A straight line through log10(size) against the place on the gel. points: [{ x, size }]. Null with fewer than three.
  line(points) {
    const n = points.length;
    if (n < 3) return null;
    const ys = points.map((p) => Math.log10(p.size)), mx = points.reduce((s, p) => s + p.x, 0) / n, my = ys.reduce((s, y) => s + y, 0) / n;
    let xx = 0, xy = 0, yy = 0;
    points.forEach((p, i) => { xx += (p.x - mx) ** 2; xy += (p.x - mx) * (ys[i] - my); yy += (ys[i] - my) ** 2; });
    if (!xx || !yy) return null;
    const slope = xy / xx, start = my - slope * mx;
    return { slope, start, r2: xy * xy / (xx * yy), size: (x) => 10 ** (slope * x + start), from: Math.min(...points.map((p) => p.x)), to: Math.max(...points.map((p) => p.x)) };
  },
  // points: ladder bands with used: is it part of the line? samples: measured bands { x, name }. words: { x, y, equation, line }.
  curve(points, samples, line, words, num) {
    const W = 120, H = 86, L = 19, R = 4, T = 11, B = 13, f = 8 * 0.3528, { esc } = Figure, inside = samples.filter((s) => s.x >= line.from && s.x <= line.to);
    const xs = [...points, ...inside].map((p) => p.x), pad = (Math.max(...xs) - Math.min(...xs)) * 0.04, a = Math.min(...xs) - pad, b = Math.max(...xs) + pad, logs = [...points.map((p) => Math.log10(p.size)), Math.log10(line.size(line.from)), Math.log10(line.size(line.to))], room = (Math.max(...logs) - Math.min(...logs)) * 0.05, lo = Math.min(...logs) - room, hi = Math.max(...logs) + room;
    const X = (x) => L + (x - a) / (b - a) * (W - L - R), Y = (size) => T + (hi - Math.log10(size)) / (hi - lo) * (H - T - B), out = [], text = (s, x, y, o = '') => out.push(`<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" font-size="${f.toFixed(3)}" ${o}>${esc(s)}</text>`), rule = (x1, y1, x2, y2, o = '') => out.push(`<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="#000" stroke-width="0.25" ${o}/>`);
    rule(L, T, L, H - B); rule(L, H - B, W - R, H - B);
    const step = [0.01, 0.02, 0.05, 0.1, 0.2, 0.25, 0.5].find((s) => (b - a) / s <= 7) ?? 1;
    for (let i = Math.ceil(a / step); i * step <= b + 1e-9; i++) { const v = i * step || 0; rule(X(v), H - B, X(v), H - B + 1.2); text(num(v, 2), X(v), H - B + 4.6, 'text-anchor="middle"'); }
    let last = -99; // the sizes of the ladder stand along the axis, as far as they fit
    for (const p of [...points].sort((p, q) => q.size - p.size)) { const y = Y(p.size); rule(L - 1.2, y, L, y); if (y - last >= f * 1.05) { text(num(p.size, 1), L - 2, y + f * 0.35, 'text-anchor="end"'); last = y; } }
    text(words.x, (L + W - R) / 2, H - 2, 'text-anchor="middle"');
    out.push(`<text transform="translate(${f.toFixed(2)} ${((T + H - B) / 2).toFixed(2)}) rotate(-90)" font-size="${f.toFixed(3)}" text-anchor="middle">${esc(words.y)}</text>`);
    text(words.equation, W - R, f * 1.2, 'text-anchor="end"'); text(words.r2, W - R, f * 2.5, 'text-anchor="end"');
    if (line.curved) out.push(`<polyline class="fit" points="${Array.from({ length: 61 }, (_, i) => { const x = line.from + (line.to - line.from) * i / 60; return `${X(x).toFixed(2)},${Y(line.size(x)).toFixed(2)}`; }).join(' ')}" fill="none" stroke="#000" stroke-width="0.4"/>`);
    else rule(X(line.from), Y(line.size(line.from)), X(line.to), Y(line.size(line.to)), 'class="fit" style="stroke-width:0.4px"');
    for (const p of points) out.push(`<circle cx="${X(p.x).toFixed(2)}" cy="${Y(p.size).toFixed(2)}" r="1" fill="${p.used ? '#000' : '#fff'}" stroke="#000" stroke-width="0.3"/>`);
    for (const s of inside) { const x = X(s.x), y = Y(line.size(s.x)); out.push(`<path class="sample" d="M${(x - 1.3).toFixed(2)} ${(y + 1).toFixed(2)}h2.6l-1.3 -2.3z" fill="#c2410c"/>`); }
    return { w: W, h: H, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}" font-family="Arial, Helvetica, 'Liberation Sans', sans-serif"><rect width="100%" height="100%" fill="#fff"/>${out.join('\n')}</svg>` };
  },

  // ---------- appendix sheet ----------
  // Where a lane leaves the photo at the top, and where the line of a band leaves it at a side: 0 to 1 of the photo.
  // to: from a place in the frame to pixels of the photo (Calc.project)
  laneTop(to, x, w) { const [x0, y0] = to(x, 0), [x1, y1] = to(x, 1), u = y1 === y0 ? 0 : -y0 / (y1 - y0); return Math.min(1, Math.max(0, (x0 + u * (x1 - x0)) / w)); },
  bandSide(to, y, right, w, h) { const [x0, y0] = to(0, y), [x1, y1] = to(1, y), at = right ? w : 0, u = x1 === x0 ? 0 : (at - x0) / (x1 - x0); return Math.min(1, Math.max(0, (y0 + u * (y1 - y0)) / h)); },
  // A PDF. Each page is a picture of the text with, if there is one, the photo on top in its own pixels, without loss. size: [w, h] of the page in mm, else A4.
  // pages: [{ back: { w, h, data }, photo: { w, h, ch, data }, at: [x, y, w, h] in mm, lines: [[x1, y1, x2, y2], ...] in mm }], data already compressed with zlib
  pdf(pages, title) {
    const enc = new TextEncoder(), parts = [], at = [], k = 72 / 25.4; let size = 0;
    const put = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); size += b.length; }, object = (n, head, data = null) => { at[n] = size; put(`${n} 0 obj\n${head}\n`); if (data) { put('stream\n'); put(data); put('\nendstream\n'); } put('endobj\n'); };
    const n = (v) => v.toFixed(3), hex = [0xfeff, ...Array.from(title, (c) => c.charCodeAt(0))].map((c) => c.toString(16).padStart(4, '0')).join(''), image = (i) => `<< /Type /XObject /Subtype /Image /Width ${i.w} /Height ${i.h} /ColorSpace /${i.ch === 3 ? 'DeviceRGB' : 'DeviceGray'} /BitsPerComponent 8 /Filter /FlateDecode /Length ${i.data.length} >>`;
    put('%PDF-1.4\n'); put(Uint8Array.from([37, 200, 201, 202, 203, 10]));
    object(1, '<< /Type /Catalog /Pages 2 0 R >>');
    object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 4} 0 R`).join(' ')}] >>`);
    object(3, `<< /Title <${hex}> /Producer (Geldoka) >>`);
    pages.forEach((p, i) => {
      const o = 4 + i * 4, [W, H] = p.size ?? [210, 297], [x, y, w, h] = p.at ?? [0, 0, 0, 0], draw = enc.encode(`q ${n(W * k)} 0 0 ${n(H * k)} 0 0 cm /B Do Q\n${!p.photo ? '' : `q ${n(w * k)} 0 0 ${n(h * k)} ${n(x * k)} ${n((H - y - h) * k)} cm /P Do Q\n`}1 0.35 0 RG 0.8 w\n${(p.lines ?? []).map(([a, b, c, d]) => `${n(a * k)} ${n((H - b) * k)} m ${n(c * k)} ${n((H - d) * k)} l S`).join('\n')}\n`);
      object(o, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(W * k)} ${n(H * k)}] /Resources << /XObject << /B ${o + 2} 0 R /P ${o + 3} 0 R >> >> /Contents ${o + 1} 0 R >>`);
      object(o + 1, `<< /Length ${draw.length} >>`, draw);
      object(o + 2, image(p.back), p.back.data);
      if (p.photo) object(o + 3, image(p.photo), p.photo.data); else object(o + 3, 'null');
    });
    const table = size, count = 4 + pages.length * 4;
    put(`xref\n0 ${count}\n0000000000 65535 f \n${Array.from({ length: count - 1 }, (_, i) => `${String(at[i + 1]).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${table}\n%%EOF\n`);
    const out = new Uint8Array(size); let pos = 0; for (const b of parts) { out.set(b, pos); pos += b.length; }
    return out;
  },
};
globalThis.Extras = Extras;
