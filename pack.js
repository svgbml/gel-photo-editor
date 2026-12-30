'use strict';
// Files that other programs read: an Excel workbook, an archive for electronic lab notebooks, a list of samples from a table, and the figure cut up by lane for a slide. No screen in here.
const Pack = {
  // ---------- Excel ----------
  column: (i) => (i > 25 ? Pack.column(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + i % 26),
  // At most 31 characters, without the signs that Excel refuses, and every name once.
  titles(names) { const used = new Set(); return names.map((n) => { const clean = String(n).replace(/[[\]:*?/\\]+/g, ' ').replace(/\s+/g, ' ').replace(/^'+|'+$/g, '').trim().slice(0, 31) || 'x'; let s = clean; for (let k = 2; used.has(s.toLowerCase()); k++) s = `${clean.slice(0, 28)} ${k}`; used.add(s.toLowerCase()); return s; }); },
  // sheets: [{ name, rows }]; numbers stay numbers, the first row is bold and stays in sight.
  xlsx(sheets) {
    const { x: esc } = Office, names = Pack.titles(sheets.map((s) => s.name)), main = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', cell = (v, r, c) => (v === '' || v === null || v === undefined ? '' : typeof v === 'number' && Number.isFinite(v) ? `<c r="${Pack.column(c)}${r + 1}"><v>${v}</v></c>` : `<c r="${Pack.column(c)}${r + 1}"${r ? '' : ' s="1"'} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`);
    return Office.pack([
      ['[Content_Types].xml', Office.types([['/xl/workbook.xml', 'spreadsheetml.sheet.main'], ['/xl/styles.xml', 'spreadsheetml.styles'], ...sheets.map((_, i) => [`/xl/worksheets/sheet${i + 1}.xml`, 'spreadsheetml.worksheet'])])],
      ['_rels/.rels', Office.rels([['rId1', 'officeDocument', 'xl/workbook.xml']])],
      ['xl/workbook.xml', `<workbook ${main} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', Office.rels([...sheets.map((_, i) => [`rId${i + 1}`, 'worksheet', `worksheets/sheet${i + 1}.xml`]), [`rId${sheets.length + 1}`, 'styles', 'styles.xml']])],
      ['xl/styles.xml', `<styleSheet ${main}><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf xfId="0"/><xf fontId="1" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
      ...sheets.map(({ rows }, i) => [`xl/worksheets/sheet${i + 1}.xml`, `<worksheet ${main}><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${Array.from({ length: Math.max(1, ...rows.map((r) => r.length)) }, (_, c) => `<col min="${c + 1}" max="${c + 1}" width="${Math.min(60, 2 + Math.max(6, ...rows.map((r) => String(r[c] ?? '').length)))}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map((r, y) => `<row r="${y + 1}">${r.map((v, c) => cell(v, y, c)).join('')}</row>`).join('')}</sheetData></worksheet>`]),
    ]);
  },

  // ---------- electronic lab notebooks ----------
  // The .eln format 1.2: a ZIP with one folder, described in RO-Crate 1.2. See README.md for the page of the ELN Consortium.
  plain: (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.-]+/g, '_').replace(/^[._]+|_+$/g, '') || 'x', // names without spaces and accents, so that every program finds the file
  TYPES: { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', tif: 'image/tiff', tiff: 'image/tiff', txt: 'text/plain', csv: 'text/csv', gelproject: 'application/json', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
  // files: [{ name, data, about }]; sha: async (bytes) => text. Returns { name (of the folder and the file), bytes }.
  async eln({ name, title, text, keywords, version, when = new Date(), files }, sha) {
    const root = Pack.plain(name), home = './experiment/', used = new Set(), list = files.map((f) => { const base = Pack.plain(f.name); let s = base; for (let k = 2; used.has(s.toLowerCase()); k++) s = base.replace(/(\.[^.]*)?$/, (e) => `_${k}${e}`); used.add(s.toLowerCase()); return { ...f, path: s, bytes: new Uint8Array(f.data) }; }), date = when.toISOString(), nodes = [];
    for (const f of list) { const hash = await sha(f.bytes); nodes.push({ '@id': home + f.path, '@type': 'File', name: f.name, ...(f.about ? { description: f.about } : {}), encodingFormat: Pack.TYPES[f.path.split('.').at(-1).toLowerCase()] ?? 'application/octet-stream', contentSize: String(f.bytes.length), ...(hash ? { sha256: hash } : {}), dateModified: date }); }
    const ids = nodes.map((n) => ({ '@id': n['@id'] })), crate = { '@context': 'https://w3id.org/ro/crate/1.2/context', '@graph': [
      { '@id': 'ro-crate-metadata.json', '@type': 'CreativeWork', about: { '@id': './' }, conformsTo: { '@id': 'https://w3id.org/ro/crate/1.2' }, dateCreated: date, version: '1.0', sdPublisher: { '@id': 'https://github.com/svgbml/gel-photo-editor' } },
      { '@id': 'https://github.com/svgbml/gel-photo-editor', '@type': 'Organization', name: 'Geldoka', url: 'https://github.com/svgbml/gel-photo-editor', description: `Version ${version}` },
      { '@id': './', '@type': 'Dataset', name: title, description: title, conformsTo: { '@id': 'https://purl.org/elnconsortium/eln-spec/1.2+20260923' }, datePublished: date, hasPart: [{ '@id': home }, ...ids] },
      { '@id': home, '@type': 'Dataset', name: title, genre: 'experiment', dateCreated: date, dateModified: date, keywords, text, encodingFormat: 'text/plain', hasPart: ids },
      ...nodes] };
    return { name: `${root}.eln`, bytes: Extras.zip([{ name: `${root}/ro-crate-metadata.json`, data: new TextEncoder().encode(JSON.stringify(crate, null, 2)) }, ...list.map((f) => ({ name: `${root}/experiment/${f.path}`, data: f.bytes }))], when) };
  },

  // ---------- a list of samples ----------
  // The first sheet of an Excel file as rows of text.
  async sheet(buffer) {
    const parts = await Sources.unzip(buffer, /^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/), read = (p) => new TextDecoder().decode(p.bytes), clean = (s) => s.replace(/<rPh\b[^]*?<\/rPh>/g, '').replace(/<[^>]+>/g, '').replace(/&(lt|gt|quot|apos|amp|#\d+|#x[\da-f]+);/gi, (_, k) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[k] ?? String.fromCodePoint(/^#x/i.test(k) ? parseInt(k.slice(2), 16) : Number(k.slice(1))));
    const words = [...(parts.find((p) => /shared/.test(p.name)) ? read(parts.find((p) => /shared/.test(p.name))) : '').matchAll(/<si>([^]*?)<\/si>/g)].map((m) => clean(m[1])), first = parts.filter((p) => /sheet\d/.test(p.name)).sort((a, b) => a.name.length - b.name.length || a.name.localeCompare(b.name))[0]; if (!first) return [];
    return [...read(first).matchAll(/<row\b[^>]*?(?:\/>|>([^]*?)<\/row>)/g)].map((r) => { const row = []; for (const c of (r[1] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([^]*?)<\/c>)/g)) { const at = [...(c[1].match(/\br="([A-Z]+)/)?.[1] ?? Pack.column(row.length))].reduce((n, k) => n * 26 + k.charCodeAt(0) - 64, 0) - 1, value = c[2]?.match(/<v[^>]*>([^]*?)<\/v>/)?.[1]; if (at < 200) row[at] = (/\bt="s"/.test(c[1]) ? words[Number(value)] ?? '' : clean(value ?? c[2] ?? '')).trim(); } return Array.from(row, (v) => v ?? ''); }).filter((r) => r.some(Boolean));
  },
  // The names in a table: the column whose heading says so, or else the first one that is mostly text and hardly repeats itself.
  names(rows) {
    const heads = /^(sample|monster|naam|name|sample ?(name|id)|monster ?(naam|nummer|id)|label|description|omschrijving)$/i, wide = Math.max(0, ...rows.map((r) => r.length)), at = rows.slice(0, 5).findIndex((r) => r.some((v) => heads.test(v.trim()))), col = at >= 0 ? rows[at].findIndex((v) => heads.test(v.trim())) : -1;
    const from = (c, start) => rows.slice(start).map((r) => String(r[c] ?? '').trim()).filter(Boolean), good = (list) => list.filter((v) => Kit.number(v) === null).length / (list.length || 1) * new Set(list).size / (list.length || 1);
    const pick = col >= 0 ? from(col, at + 1) : Array.from({ length: wide }, (_, c) => from(c, 0)).map((list, i) => [good(list) * Math.min(1, list.length / (rows.length * 0.5)) - i * 0.01, list]).sort((a, b) => b[0] - a[0])[0]?.[1] ?? [];
    return [...new Set(pick.map((s) => s.slice(0, 80)))].slice(0, 500);
  },

  // ---------- a slide on which the lanes appear one by one ----------
  // scene: from Office.parts, made with names on the texts. gels: [{ id, box: [x, y, w, h] of the picture, lanes: [{ i, x, stay }] }], in millimetres. The picture is cut up between the lanes.
  // Returns the scene with steps: per click the numbers of the shapes that appear. What has no step is there from the start: the frame, the titles, the ladder and its sizes.
  byLane(scene, gels) {
    const shapes = [], steps = [], late = [];
    const inBox = (s, [x, y, w, h]) => { const [cx, cy] = s.kind === 'path' ? [0, 1].map((k) => s.points.reduce((t, p) => t + p[k], 0) / s.points.length) : s.kind === 'text' ? [s.x, s.y] : [s.x + s.w / 2, s.y + s.h / 2]; return cx > x && cx < x + w && cy > y && cy < y + h; };
    const plan = gels.map((g) => { const lanes = [...g.lanes].sort((a, b) => a.x - b.x), own = new Map(); for (const l of lanes) if (!l.stay) { own.set(l.i, []); steps.push(own.get(l.i)); } return { ...g, lanes, own, near: (x) => lanes.reduce((p, q) => (Math.abs(q.x - x) < Math.abs(p.x - x) ? q : p)) }; }), add = (shape, step) => { shapes.push(shape); step?.push(shapes.length - 1); };
    for (const s of scene.shapes) {
      const [id, what, ...rest] = (s.key ?? '').split(' '), named = plan.find((g) => g.id === id), g = named ?? plan.find((k) => (s.kind !== 'image' || s.id === k.id) && inBox(s, k.box));
      if (named) { const i = what === 'lane' ? Number(rest[0]) : what === 'cell' ? Number(rest[1]) : what === 'group' ? Number(rest[0].split('-')[0]) : null; add(s, i !== null ? named.own.get(i) : what === 'note' ? late : null); continue; }
      if (!g?.lanes.length) { add(s, s.kind === 'image' ? late : null); continue; }
      if (s.kind === 'image') { // one piece of the gel
        const inside = g.lanes.filter((l) => l.x > s.x && l.x < s.x + s.w), cuts = [s.x, ...inside.slice(1).map((l, i) => (l.x + inside[i].x) / 2), s.x + s.w], [a, , r] = s.crop, part = (1 - a - r) / s.w;
        if (!inside.length) add(s); inside.forEach((l, i) => { const x0 = cuts[i], x1 = Math.min(s.x + s.w, cuts[i + 1] + (i < inside.length - 1 ? 0.3 : 0)); // runs on a little below the next lane: a seam would look like a cut in the gel
          add({ ...s, x: x0, w: x1 - x0, crop: [a + (x0 - s.x) * part, s.crop[1], 1 - a - (x1 - s.x) * part, s.crop[3]] }, g.own.get(l.i)); });
      } else if (s.kind === 'text') add(s, g.own.get(g.near(s.x).i)); // a size at a band
      else if (s.kind === 'rect' && s.w > g.box[2] * 0.02 && s.h >= g.box[3] / 40 && !s.stroke?.dash && Math.abs(s.stroke?.wide - 0.2) < 1e-6) add(s); // the frame
      else add(s, s.kind === 'path' && !s.fill && Math.abs(s.points[0][0] - s.points[1][0]) < 1e-6 && Math.abs(s.points[0][1] - s.points[1][1]) > g.box[3] ? null : late); // the line where lanes were left out stays; arrows and boxes come last
    }
    return { ...scene, shapes, steps: [...steps, late].filter((l) => l.length) };
  },
  // The part of the slide that makes shapes appear with a click. groups: per click [{ id, text }].
  timing(groups) {
    let n = 2; const id = () => ++n, start = '<p:stCondLst><p:cond delay="0"/></p:stCondLst>';
    const clicks = groups.map((g) => `<p:par><p:cTn id="${id()}" fill="hold"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst><p:childTnLst><p:par><p:cTn id="${id()}" fill="hold">${start}<p:childTnLst>${g.map((s, i) => `<p:par><p:cTn id="${id()}" presetID="1" presetClass="entr" presetSubtype="0" fill="hold"${s.text ? ' grpId="0"' : ''} nodeType="${i ? 'withEffect' : 'clickEffect'}">${start}<p:childTnLst><p:set><p:cBhvr><p:cTn id="${id()}" dur="1" fill="hold">${start}</p:cTn><p:tgtEl><p:spTgt spid="${s.id}"/></p:tgtEl><p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set></p:childTnLst></p:cTn></p:par>`).join('')}</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>`).join(''), texts = groups.flat().filter((s) => s.text);
    const way = (tag, evt) => `<p:${tag}><p:cond evt="${evt}" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:${tag}>`;
    return !groups.length ? '' : `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>${clicks}</p:childTnLst></p:cTn>${way('prevCondLst', 'onPrev')}${way('nextCondLst', 'onNext')}</p:seq></p:childTnLst></p:cTn></p:par></p:tnLst>${texts.length ? `<p:bldLst>${texts.map((s) => `<p:bldP spid="${s.id}" grpId="0"/>`).join('')}</p:bldLst>` : ''}</p:timing>`;
  },
};
globalThis.Pack = Pack;
