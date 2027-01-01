'use strict';
// Where a photo comes from: 16-bit PNG, .1sc of Bio-Rad Quantity One, and photos inside Word, PowerPoint and PDF files.
// Also what is known about the quality of a copy, and laying two photos of one blot over each other. No screen in here.
const Sources = {
  text: (bytes) => new TextDecoder('latin1').decode(bytes),
  // Everything a compressed part holds. A damaged end still gives what came before it.
  async unpack(raw, kind, most = 4e8) {
    const parts = []; let n = 0;
    try { const r = new Blob([raw]).stream().pipeThrough(new DecompressionStream(kind)).getReader(); for (let p; n < most && !(p = await r.read()).done;) { parts.push(p.value); n += p.value.length; } r.cancel().catch(() => {}); } catch { /* bytes after the end, or a file that was cut off */ }
    const out = new Uint8Array(n); let at = 0;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  },
  // The filters of PNG, that PDF uses too: every row starts with the number of its filter. https://www.w3.org/TR/png-3/#9Filters
  unfilter(raw, row, h, step) {
    if (raw.length < (row + 1) * h) throw new TiffError('broken');
    const out = new Uint8Array(row * h);
    for (let y = 0; y < h; y++) {
      const kind = raw[y * (row + 1)], from = y * (row + 1) + 1, to = y * row;
      if (kind > 4) throw new TiffError('broken');
      for (let x = 0; x < row; x++) {
        const a = x >= step ? out[to + x - step] : 0, b = y ? out[to + x - row] : 0, c = y && x >= step ? out[to + x - row - step] : 0;
        let add = 0;
        if (kind === 1) add = a; else if (kind === 2) add = b; else if (kind === 3) add = (a + b) >> 1;
        else if (kind === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
        out[to + x] = raw[from + x] + add;
      }
    }
    return out;
  },

  // ---------- PNG with 16 bits; a browser gives only 8 of them ----------
  isPng: (b) => b.length > 33 && [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => b[i] === v),
  pngBits: (b) => (Sources.isPng(b) ? b[24] : 0),
  async png16(buffer) { // the same shape as Tiff.read, or null when the browser has to do it
    const b = new Uint8Array(buffer), v = new DataView(buffer);
    if (Sources.pngBits(b) !== 16 || b[28]) return null; // b[28]: rows in another order (interlaced)
    const w = v.getUint32(16), h = v.getUint32(20), type = b[25], spp = { 0: 1, 2: 3, 4: 2, 6: 4 }[type], parts = [];
    if (!spp || !w || !h) throw new TiffError('broken'); if (w > 16384 || h > 16384 || w * h > 2e8) throw new TiffError('large');
    for (let at = 8; at + 12 <= b.length;) { const n = v.getUint32(at), name = Sources.text(b.subarray(at + 4, at + 8)); if (name === 'IDAT') parts.push(b.subarray(at + 8, at + 8 + n)); if (name === 'IEND') break; at += n + 12; }
    const row = w * spp * 2, raw = Sources.unfilter(await Sources.unpack(new Blob(parts), 'deflate', (row + 1) * h + 1), row, h, spp * 2), channels = spp > 2 ? 3 : 1, alpha = spp % 2 === 0, data = new Uint16Array(w * h * channels);
    for (let i = 0, p = 0, o = 0; i < w * h; i++, p += spp * 2) {
      const see = alpha ? (raw[p + spp * 2 - 2] * 256 + raw[p + spp * 2 - 1]) / 65535 : 1; // what is transparent becomes white, as with other pictures
      for (let c = 0; c < channels; c++) { const x = raw[p + c * 2] * 256 + raw[p + c * 2 + 1]; data[o++] = see === 1 ? x : Math.round(x * see + 65535 * (1 - see)); }
    }
    return { w, h, channels, data, bits: 16, float: false };
  },

  // ---------- .1sc, the files of Bio-Rad Quantity One ----------
  // Bio-Rad has no public description. This follows Matthew Clapp's, https://github.com/itsayellow/biorad1sc_doc: a list of fields from byte 160, of which number 130 points to the picture.
  is1sc: (b) => b.length > 200 && b[0] === 0xaf && b[1] === 0xaf && Sources.text(b.subarray(32, 140)).includes('Bio-Rad Scan File'),
  read1sc(buffer) {
    const b = new Uint8Array(buffer), v = new DataView(buffer), little = Sources.text(b.subarray(32, 56)).startsWith('Intel Format');
    if (!little) throw new TiffError('kind');
    let from = 0, n = 0;
    for (let at = 160, end = Math.min(v.getUint32(148, true), b.length - 16); at < end;) { const type = v.getUint16(at, true), long = v.getUint16(at + 2, true); if (type === 130) { from = v.getUint32(at + 8, true); n = v.getUint32(at + 12, true); } if (!type) break; at += long > 1 ? long : 20; }
    const [, w, h] = Sources.text(b.subarray(0, from)).match(/Number Of Pixels: *\((\d+) x (\d+)\)/i)?.map(Number) ?? [];
    if (!from || !w || !h || from + w * h * 2 > b.length) throw new TiffError('broken'); if (n !== w * h * 2) throw new TiffError('kind');
    const data = new Uint16Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data[y * w + x] = v.getUint16(from + ((h - 1 - y) * w + x) * 2, true); // the lowest row comes first
    return { w, h, channels: 1, data, bits: 16, float: false };
  },

  // ---------- photos inside another file ----------
  isZip: (b) => b.length > 30 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 3 && b[3] === 4,
  isPdf: (b) => Sources.text(b.subarray(0, 1024)).includes('%PDF-'),
  async unzip(buffer, wanted) { // [{ name, bytes }] of the parts whose name fits
    const b = new Uint8Array(buffer), v = new DataView(buffer), out = [];
    let end = b.length - 22; while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw new TiffError('broken');
    for (let at = v.getUint32(end + 16, true), i = v.getUint16(end + 10, true); i > 0 && at + 46 <= b.length && v.getUint32(at, true) === 0x02014b50; i--) {
      const how = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), n = v.getUint16(at + 28, true), name = new TextDecoder().decode(b.subarray(at + 46, at + 46 + n)), local = v.getUint32(at + 42, true);
      if (wanted.test(name) && local + 30 <= b.length) { const from = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true), raw = b.subarray(from, from + size); if (how === 0 || how === 8) out.push({ name, bytes: how ? await Sources.unpack(raw, 'deflate-raw') : raw.slice() }); }
      at += 46 + n + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
    }
    return out;
  },
  async office(buffer) { // the photos of a Word, PowerPoint or Excel file, as they are stored in it
    const all = await Sources.unzip(buffer, /^(word|ppt|xl)\/media\//), usable = all.filter((f) => /\.(png|jpe?g|bmp|webp|tiff?|gif)$/i.test(f.name)), nr = (f) => Number(f.name.match(/(\d+)\.\w+$/)?.[1] ?? 0);
    return { list: usable.sort((a, b) => nr(a) - nr(b)).map((f) => ({ name: f.name.split('/').at(-1), bytes: f.bytes })), other: all.length - usable.length };
  },
  // Photos in a PDF: JPEG parts as they are, and loose pixels as a TIFF with the same values. ISO 32000-1, 7.4 and 8.9.5.
  async pdf(buffer) {
    const b = new Uint8Array(buffer), s = Sources.text(b), list = [], masks = new Set([...s.matchAll(/\/S?Mask\s+(\d+)\s+\d+\s+R/g)].map((m) => m[1])); let other = 0;
    if (/\/Encrypt\s+\d+\s+\d+\s+R/.test(s)) throw new TiffError('locked');
    const object = (id) => { const m = new RegExp(`(?:^|[^\\d])${id}\\s+\\d+\\s+obj\\b([^]{0,3000})`).exec(s); return m ? m[1].split('endobj')[0] : ''; };
    for (const m of s.matchAll(/(\d+)\s+\d+\s+obj\b((?:(?!endobj)[^]){0,6000}?)\bstream\r?\n/g)) {
      const head = m[2], number = (k) => Number(head.match(new RegExp(`/${k}\\s+(\\d+)(?!\\s+\\d+\\s+R)`))?.[1] ?? 0);
      if (!/\/Subtype\s*\/Image\b/.test(head) || masks.has(m[1]) || /\/ImageMask\s+true/.test(head)) continue;
      const from = m.index + m[0].length, w = number('Width'), h = number('Height'), bits = number('BitsPerComponent') || 8, link = head.match(/\/Length\s+(\d+)\s+\d+\s+R/)?.[1];
      let n = link ? Number(object(link).match(/\d+/)?.[0] ?? 0) : number('Length'); if (!n || !/^\s*endstream/.test(s.slice(from + n, from + n + 30))) n = s.indexOf('endstream', from) - from;
      if (!w || !h || w * h > 2e8 || n < 1) { other++; continue; } if (w < 60 || h < 60) continue; // a line or a logo
      const filters = [...(head.match(/\/Filter\s*(\[[^\]]*\]|\/\w+)/)?.[1] ?? '').matchAll(/\/(\w+)/g)].map((f) => f[1]), room = head.match(/\/ColorSpace\s*(\d+)\s+\d+\s+R/), space = room ? object(room[1]) : head.match(/\/ColorSpace\s*(\/\w+|\[[^\]]*\]?)/)?.[1] ?? '';
      let raw = b.slice(from, from + n);
      while (['FlateDecode', 'Fl'].includes(filters[0])) { filters.shift(); raw = await Sources.unpack(raw, 'deflate'); }
      const name = `${list.length + 1}`;
      if (['DCTDecode', 'DCT'].includes(filters[0])) { list.push({ name: name + '.jpg', bytes: raw }); continue; }
      const parms = head.match(/\/DecodeParms\s*\[?\s*(?:null\s*)*<<([^>]*)>>/)?.[1] ?? '', predictor = Number(parms.match(/\/Predictor\s+(\d+)/)?.[1] ?? 1), B = bits / 8;
      try {
        if (filters.length || ![1, 2].includes(B) || /Indexed|\/I\b|Separation|DeviceN|Lab/.test(space) || predictor === 2) throw 0;
        const extra = predictor > 9 ? h : 0, spp = Math.round((raw.length - extra) / (w * h * B)); if (![1, 3].includes(spp) || raw.length < w * h * B * spp + extra) throw 0;
        if (extra) raw = Sources.unfilter(raw, w * spp * B, h, spp * B);
        const flip = /\/Decode\s*\[\s*1(?:\.0*)?\s+0/.test(head); if (flip) raw = raw.map((x) => 255 - x);
        list.push({ name: name + '.tif', bytes: Sources.tiff(raw, w, h, spp, bits) });
      } catch { other++; }
    }
    return { list, other };
  },
  // Pixels in a plain TIFF, big endian like the pixels of PNG and PDF, so that they can be saved with the project.
  tiff(raw, w, h, spp, bits) {
    const size = w * h * spp * bits / 8, tags = [[256, 4, w], [257, 4, h], [258, 3, bits], [259, 3, 1], [262, 3, spp === 3 ? 2 : 1], [273, 4, 0], [277, 3, spp], [278, 4, h], [279, 4, size]], long = spp === 3, from = 8 + 2 + tags.length * 12 + 4 + (long ? 6 : 0), out = new Uint8Array(from + size), v = new DataView(out.buffer);
    v.setUint32(0, 0x4d4d002a); v.setUint32(4, 8); v.setUint16(8, tags.length);
    tags.forEach(([id, type, value], i) => { const at = 10 + i * 12, more = id === 258 && long; v.setUint16(at, id); v.setUint16(at + 2, type); v.setUint32(at + 4, more ? 3 : 1); if (more) { v.setUint32(at + 8, from - 6); for (let k = 0; k < 3; k++) v.setUint16(from - 6 + k * 2, bits); } else if (type === 3) v.setUint16(at + 8, value); else v.setUint32(at + 8, id === 273 ? from : value); });
    out.set(raw.subarray(0, size), from);
    return out;
  },

  // ---------- the quality of a copy ----------
  // The quality number (1 to 100) that the program of the Independent JPEG Group would use for these tables. Null if it is no JPEG.
  jpegQuality(b) {
    if (b[0] !== 0xff || b[1] !== 0xd8) return null;
    for (let at = 2; at + 4 < b.length && b[at] === 0xff;) {
      const mark = b[at + 1], n = b[at + 2] * 256 + b[at + 3];
      if (mark === 0xda) break;
      if (mark === 0xdb) { const wide = b[at + 4] >> 4; let sum = 0; for (let i = 0; i < 64; i++) sum += wide ? b[at + 5 + i * 2] * 256 + b[at + 6 + i * 2] : b[at + 5 + i]; const s = sum / 3688 * 100; return Math.round(Calc.clamp(s <= 100 ? 100 - s / 2 : 5000 / s, 1, 100)); } // 3688: the sum of the table for light in ITU-T T.81, K.1
      at += n + 2;
    }
    return null;
  },
  LIMIT: { jpeg: 80 }, // below this the program warns; chosen by Claude
  // What is worth a warning, from the name and the first bytes: [key, values]
  hints(name, bytes) {
    const out = [], b = bytes ? new Uint8Array(bytes.buffer ?? bytes, bytes.byteOffset ?? 0, bytes.byteLength) : new Uint8Array(0), q = Sources.jpegQuality(b);
    if (/\.(docx|pptx|xlsx|pdf) · /i.test(name)) out.push(['copyDoc', {}]);
    if (/screen ?shot|schermafbeelding|schermopname|knipsel|snipping|^image\.png$/i.test(name)) out.push(['copyScreen', {}]);
    else if (/whatsapp|-WA\d{4}/i.test(name)) out.push(['copyChat', {}]);
    if (q !== null && q < Sources.LIMIT.jpeg) out.push(['copyJpeg', { q }]);
    if (Sources.pngBits(b) === 16 && b[28]) out.push(['copyBits', {}]);
    return out;
  },

  // A shine on the gel: a spot where all colours are at their limit. rgba: a small picture of the camera.
  glare(rgba) { let n = 0; for (let i = 0; i < rgba.length; i += 4) if (rgba[i] > 250 && rgba[i + 1] > 250 && rgba[i + 2] > 250) n++; return n > rgba.length / 4 * 0.004; },

  // A lane layout made beforehand: one lane per line, "name; expected size", with after it, if known, the concentration in ng/µl. Short names for controls are understood.
  layout(text) {
    return String(text ?? '').replace(/\r/g, '').replace(/\n+$/, '').split('\n').slice(0, 60).map((line) => line.split(/[\t;]/).map((x) => x.trim())).map(([name, expect = '', conc = '']) => {
      const role = /^(m|mw|marker|ladder)$/i.test(name) ? 'ladder' : /^(-|−|leeg|empty|)$/i.test(name) ? 'empty' : /^(ntc|blanco|blank|nc|neg\w*\.?( .*)?)$/i.test(name) ? 'neg' : /^(pc|pos\w*\.?( .*)?)$/i.test(name) ? 'pos' : '';
      return { name: role === 'empty' ? '' : name, expect, role, ...(conc ? { conc } : {}) };
    }).filter((l, i, all) => all.length > 1 || l.name);
  },

  // ---------- several photos of one blot ----------
  // How much of the range the bands use and how much of the frame is at its limit. plane: values from 0 to 1 of what the camera can give.
  // ends: whether the lowest and the highest value are the end of the scale, scale: the part of the scale that the photo uses; see Calc.picture.
  exposure(plane, dark, ends = [true, true], scale = 1) {
    const s = Calc.sample(plane), at = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))]; let n = 0;
    if (ends[dark ? 0 : 1]) for (const v of plane) if (dark ? v <= 0.004 : v >= 0.996) n++;
    return { full: n / plane.length, signal: (dark ? at(0.5) - at(0.002) : at(0.998) - at(0.5)) * scale };
  },
  // The strongest signal of the photos without overexposed bands; if they all are, the one with the fewest.
  bestExposure(list, most) { const good = list.filter((e) => e.full <= most); return list.indexOf(good.length ? good.reduce((a, b) => (b.signal > a.signal ? b : a)) : list.reduce((a, b) => (b.full < a.full ? b : a))); },
  // The signal of one photo over another photo from the same spot: black bands on a light photo, white bands on a dark one.
  merge(under, signal, dark) {
    const { w, h } = signal, { ch } = under, plane = signal.ch === 3 ? Calc.plane(signal, 'grey') : signal.data, s = Calc.sample(plane), at = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))], mid = at(0.5), k = 1 / (at(dark ? 0.002 : 0.998) - mid || 1), data = new Float32Array(w * h * ch);
    const u = Calc.sample(ch === 3 ? Calc.plane(under, 'grey') : under.data), light = u[u.length >> 1] > 0.4;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = Calc.clamp((plane[y * w + x] - mid) * k, 0, 1), i = (y * w + x) * ch, from = (Math.min(under.h - 1, Math.floor((y + 0.5) * under.h / h)) * under.w + Math.min(under.w - 1, Math.floor((x + 0.5) * under.w / w))) * ch;
      for (let c = 0; c < ch; c++) data[i + c] = light ? under.data[from + c] * (1 - v) : 1 - (1 - under.data[from + c]) * (1 - v);
    }
    return { w, h, ch, data, lo: 0, hi: 255, bits: 8, top: null };
  },
};
globalThis.Sources = Sources;
