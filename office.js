'use strict';
// Writes the figure as a Word file and as a PowerPoint slide. Both are ZIP files with XML, made with Extras.zip.
const Office = {
  x: (s) => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]),
  HEAD: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',
  pack: (files) => { const enc = new TextEncoder(); return Extras.zip(files.map(([name, data]) => ({ name, data: typeof data === 'string' ? enc.encode(Office.HEAD + data) : data }))); },
  rels: (list) => `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map(([id, type, target]) => `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/>`).join('')}</Relationships>`,
  types: (list) => `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>${list.map(([part, type]) => `<Override PartName="${part}" ContentType="application/vnd.openxmlformats-officedocument.${type}+xml"/>`).join('')}</Types>`,

  // ---------- the figure as separate parts ----------
  // Reads the SVG of figure.js: { w, h, shapes, images }. Places in millimetres. Text: { kind: 'text', x, y (baseline), size, anchor, turn (degrees), runs: [{ text, i, up, down }], bold, colour }
  parts(svgText) {
    const root = new DOMParser().parseFromString(svgText, 'image/svg+xml').documentElement, n = (e, k, or = 0) => parseFloat(e.getAttribute(k) ?? or), [, , w, h] = root.getAttribute('viewBox').split(' ').map(Number), shapes = [], images = {}, base = root.getAttribute('fill') ?? '#000';
    for (const i of root.querySelectorAll('defs image')) images[i.id] = i.getAttribute('href');
    const walk = (e, at) => {
      const put = (x, y) => { const c = Math.cos(at.turn * Math.PI / 180), s = Math.sin(at.turn * Math.PI / 180); return [at.x + x * c - y * s, at.y + x * s + y * c]; }, colour = e.getAttribute('fill') ?? base, stroke = { colour: e.getAttribute('stroke'), wide: parseFloat(e.style?.strokeWidth || e.getAttribute('stroke-width') || 0.2), dash: e.hasAttribute('stroke-dasharray') };
      if (e.tagName === 'defs') return;
      if (e.tagName === 'g') {
        const t = e.getAttribute('transform') ?? '', [x, y] = put(...(t.match(/translate\(([^)]*)\)/)?.[1].split(/[ ,]+/).map(Number) ?? [0, 0]));
        for (const k of e.children) walk(k, { x, y, turn: at.turn + Number(t.match(/rotate\(([^)]*)\)/)?.[1] ?? 0) });
      } else if (e.tagName === 'svg') {
        const [a, b, c, d] = e.getAttribute('viewBox').split(' ').map((v) => v / 1000), [x, y] = put(n(e, 'x'), n(e, 'y'));
        shapes.push({ kind: 'image', id: e.querySelector('use').getAttribute('href').slice(1), x, y, w: n(e, 'width'), h: n(e, 'height'), crop: [a, b, 1 - a - c, 1 - b - d].map((v) => Math.max(0, v)) });
      } else if (e.tagName === 'text') {
        const [x, y] = put(n(e, 'x'), n(e, 'y')); let rise = 0;
        const runs = e.children.length ? [...e.children].map((s) => { rise += n(s, 'dy'); return { text: s.textContent, i: s.getAttribute('font-style') === 'italic', up: rise < -1e-3, down: rise > 1e-3 }; }) : [{ text: e.textContent }];
        shapes.push({ kind: 'text', ...(e.dataset?.e ? { key: e.dataset.e } : {}), x, y, turn: at.turn, size: parseFloat(e.style.fontSize || e.getAttribute('font-size')), anchor: e.getAttribute('text-anchor') ?? 'start', bold: e.getAttribute('font-weight') === 'bold', colour, runs });
      } else if (e.tagName === 'rect' && e.getAttribute('width') !== '100%') { const [x, y] = put(n(e, 'x'), n(e, 'y')); shapes.push({ kind: 'rect', x, y, w: n(e, 'width'), h: n(e, 'height'), stroke }); }
      else if (e.tagName === 'line') shapes.push({ kind: 'path', points: [put(n(e, 'x1'), n(e, 'y1')), put(n(e, 'x2'), n(e, 'y2'))], stroke });
      else if (e.tagName === 'polyline' || e.tagName === 'polygon') shapes.push({ kind: 'path', closed: e.tagName === 'polygon', points: e.getAttribute('points').trim().split(/\s+/).map((p) => put(...p.split(',').map(Number))), stroke, fill: e.tagName === 'polygon' ? colour : null });
    };
    for (const e of root.children) walk(e, { x: 0, y: 0, turn: 0 });
    return { w, h, shapes, images };
  },

  // ---------- PowerPoint ----------
  // scene: from parts(), images as bytes. steps: per click the numbers of the shapes that appear (Pack.byLane). measure(text, size, bold) in the unit of size. face: the name of the font. dark: a dark slide.
  pptx({ w, h, shapes, images }, measure, { face = 'Arial', dark = false, title = '', steps = [] } = {}) {
    const { x: esc } = Office, W = 338.667, H = 190.5, k = Math.min((W - 24) / w, (H - 16) / h), dx = (W - w * k) / 2, dy = (H - h * k) / 2, emu = (v) => Math.round(v * 36000), hex = (c) => { const s = String(c ?? '#000').slice(1); return (s.length === 3 ? [...s].map((v) => v + v).join('') : s).toUpperCase(); }, ids = Object.keys(images);
    const box = (x, y, bw, bh, turn = 0) => `<a:xfrm${turn ? ` rot="${Math.round(((turn % 360) + 360) % 360 * 60000)}"` : ''}><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${Math.max(1, emu(bw))}" cy="${Math.max(1, emu(bh))}"/></a:xfrm>`, line = (s) => (s?.colour ? `<a:ln w="${Math.round(s.wide * k * 36000)}"><a:solidFill><a:srgbClr val="${hex(s.colour)}"/></a:solidFill>${s.dash ? '<a:prstDash val="dash"/>' : ''}</a:ln>` : '<a:ln><a:noFill/></a:ln>');
    const body = shapes.map((s, i) => {
      const id = i + 2;
      if (s.kind === 'image') return `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="Gel ${id}"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId${ids.indexOf(s.id) + 2}"/><a:srcRect ${['l', 't', 'r', 'b'].map((c, j) => `${c}="${Math.round(s.crop[j] * 100000)}"`).join(' ')}/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${box(dx + s.x * k, dy + s.y * k, s.w * k, s.h * k)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
      if (s.kind === 'text') {
        const wide = s.runs.reduce((t, r) => t + measure(r.text, s.size * (r.up || r.down ? 0.7 : 1), s.bold), 0) * 1.04 + 0.4, high = s.size * 1.2, from = s.anchor === 'middle' ? -wide / 2 : s.anchor === 'end' ? -wide : 0, a = s.turn * Math.PI / 180, mx = from + wide / 2, my = high / 2 - s.size * 0.93, cx = s.x + mx * Math.cos(a) - my * Math.sin(a), cy = s.y + mx * Math.sin(a) + my * Math.cos(a), size = Math.max(100, Math.round(s.size * k / 0.3528 * 100));
        const run = (r) => `<a:r><a:rPr lang="nl-NL" sz="${size}"${s.bold ? ' b="1"' : ''}${r.i ? ' i="1"' : ''}${r.up ? ' baseline="30000"' : r.down ? ' baseline="-20000"' : ''} dirty="0"><a:solidFill><a:srgbClr val="${hex(s.colour)}"/></a:solidFill><a:latin typeface="${esc(face)}"/><a:cs typeface="${esc(face)}"/></a:rPr><a:t>${esc(r.text)}</a:t></a:r>`;
        return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Text ${id}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${box(dx + (cx - wide / 2) * k, dy + (cy - high / 2) * k, wide * k, high * k, s.turn)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0" anchor="t"><a:noAutofit/></a:bodyPr><a:lstStyle/><a:p><a:pPr algn="${{ start: 'l', middle: 'ctr', end: 'r' }[s.anchor]}"/>${s.runs.map(run).join('')}</a:p></p:txBody></p:sp>`;
      }
      const shape = (name, geometry, xfrm, rest) => `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name} ${id}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm}${geometry}${rest}</p:spPr></p:sp>`;
      if (s.kind === 'rect') return shape('Box', '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>', box(dx + s.x * k, dy + s.y * k, s.w * k, s.h * k), `<a:noFill/>${line(s.stroke)}`);
      const xs = s.points.map((p) => p[0]), ys = s.points.map((p) => p[1]), [x0, y0] = [Math.min(...xs), Math.min(...ys)], [pw, ph] = [Math.max(...xs) - x0, Math.max(...ys) - y0], at = ([x, y]) => `<a:pt x="${emu((x - x0) * k)}" y="${emu((y - y0) * k)}"/>`;
      return shape('Line', `<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst><a:path w="${Math.max(1, emu(pw * k))}" h="${Math.max(1, emu(ph * k))}"${s.fill ? '' : ' fill="none"'}><a:moveTo>${at(s.points[0])}</a:moveTo>${s.points.slice(1).map((p) => `<a:lnTo>${at(p)}</a:lnTo>`).join('')}${s.closed ? '<a:close/>' : ''}</a:path></a:pathLst></a:custGeom>`, box(dx + x0 * k, dy + y0 * k, pw * k, ph * k), `${s.fill ? `<a:solidFill><a:srgbClr val="${hex(s.fill)}"/></a:solidFill>` : '<a:noFill/>'}${line(s.stroke)}`);
    }).join('');
    const ns = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"', empty = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>', bg = (c) => `<p:bg><p:bgPr><a:solidFill><a:srgbClr val="${c}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>`, map = '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>', fill3 = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'.repeat(3), ln3 = '<a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>'.repeat(3), colours = { dk1: '000000', lt1: 'FFFFFF', dk2: '44546A', lt2: 'E7E6E6', accent1: '4472C4', accent2: 'ED7D31', accent3: 'A5A5A5', accent4: 'FFC000', accent5: '5B9BD5', accent6: '70AD47', hlink: '0563C1', folHlink: '954F72' };
    return Office.pack([
      ['[Content_Types].xml', Office.types([['/ppt/presentation.xml', 'presentationml.presentation.main'], ['/ppt/slideMasters/slideMaster1.xml', 'presentationml.slideMaster'], ['/ppt/slideLayouts/slideLayout1.xml', 'presentationml.slideLayout'], ['/ppt/slides/slide1.xml', 'presentationml.slide'], ['/ppt/theme/theme1.xml', 'theme']])],
      ['_rels/.rels', Office.rels([['rId1', 'officeDocument', 'ppt/presentation.xml']])],
      ['ppt/presentation.xml', `<p:presentation ${ns}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst><p:sldSz cx="${emu(W)}" cy="${emu(H)}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`],
      ['ppt/_rels/presentation.xml.rels', Office.rels([['rId1', 'slideMaster', 'slideMasters/slideMaster1.xml'], ['rId2', 'slide', 'slides/slide1.xml'], ['rId3', 'theme', 'theme/theme1.xml']])],
      ['ppt/slideMasters/slideMaster1.xml', `<p:sldMaster ${ns}><p:cSld>${bg('FFFFFF')}<p:spTree>${empty}</p:spTree></p:cSld>${map}<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`],
      ['ppt/slideMasters/_rels/slideMaster1.xml.rels', Office.rels([['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'], ['rId2', 'theme', '../theme/theme1.xml']])],
      ['ppt/slideLayouts/slideLayout1.xml', `<p:sldLayout ${ns} type="blank"><p:cSld name="Blank"><p:spTree>${empty}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`],
      ['ppt/slideLayouts/_rels/slideLayout1.xml.rels', Office.rels([['rId1', 'slideMaster', '../slideMasters/slideMaster1.xml']])],
      ['ppt/slides/slide1.xml', `<p:sld ${ns}><p:cSld${title ? ` name="${esc(title)}"` : ''}>${dark ? bg('16151A') : ''}<p:spTree>${empty}${body}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>${Pack.timing(steps.map((l) => l.map((i) => ({ id: i + 2, text: shapes[i].kind !== 'image' }))))}</p:sld>`],
      ['ppt/slides/_rels/slide1.xml.rels', Office.rels([['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'], ...ids.map((_, i) => [`rId${i + 2}`, 'image', `../media/image${i + 1}.png`])])],
      ['ppt/theme/theme1.xml', `<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Geldoka"><a:themeElements><a:clrScheme name="Geldoka">${Object.entries(colours).map(([n, c]) => `<a:${n}><a:srgbClr val="${c}"/></a:${n}>`).join('')}</a:clrScheme><a:fontScheme name="Geldoka">${['major', 'minor'].map((n) => `<a:${n}Font><a:latin typeface="${esc(face)}"/><a:ea typeface=""/><a:cs typeface=""/></a:${n}Font>`).join('')}</a:fontScheme><a:fmtScheme name="Geldoka"><a:fillStyleLst>${fill3}</a:fillStyleLst><a:lnStyleLst>${ln3}</a:lnStyleLst><a:effectStyleLst>${'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${fill3}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`],
      ...ids.map((id, i) => [`ppt/media/image${i + 1}.png`, images[id]]),
    ]);
  },

  // ---------- Word ----------
  // blocks: { heading }, { text }, { image (PNG bytes), w, h (mm), alt }, { rows: [[cell, ...], ...] } with the first row as heading
  docx(blocks, { title = '', face = 'Arial' } = {}) {
    const { x: esc } = Office, pictures = blocks.filter((b) => b.image), run = (s, o = '') => `<w:r><w:rPr>${o}</w:rPr><w:t xml:space="preserve">${esc(s)}</w:t></w:r>`, rich = (s, o = '') => Figure.parts(s).map((p) => run(p.text, o + ({ i: '<w:i/>', up: '<w:vertAlign w:val="superscript"/>', down: '<w:vertAlign w:val="subscript"/>' }[p.kind] ?? ''))).join('');
    const body = blocks.map((b) => {
      if (b.heading) return `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr>${rich(b.heading)}</w:p>`;
      if (b.image) {
        const id = pictures.indexOf(b) + 1, k = Math.min(1, 160 / b.w, 225 / b.h), size = `cx="${Math.round(b.w * k * 36000)}" cy="${Math.round(b.h * k * 36000)}"`;
        return `<w:p><w:pPr><w:keepNext/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent ${size}/><wp:docPr id="${id}" name="Figure ${id}" descr="${esc(b.alt)}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="Figure ${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdP${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${size}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
      }
      if (b.rows) return `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>${['top', 'bottom', 'insideH'].map((k) => `<w:${k} w:val="single" w:sz="4" w:space="0" w:color="808080"/>`).join('')}</w:tblBorders><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="160" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${b.rows[0].map(() => '<w:gridCol w:w="1800"/>').join('')}</w:tblGrid>${b.rows.map((r, i) => `<w:tr>${i ? '' : '<w:trPr><w:tblHeader/></w:trPr>'}${r.map((c) => `<w:tc><w:tcPr><w:tcW w:w="0" w:type="auto"/></w:tcPr><w:p><w:pPr><w:spacing w:after="20"/></w:pPr>${rich(c, i ? '' : '<w:b/>')}</w:p></w:tc>`).join('')}</w:tr>`).join('')}</w:tbl><w:p/>`;
      return String(b.text).split('\n').map((s) => `<w:p>${rich(s)}</w:p>`).join('');
    }).join('');
    return Office.pack([
      ['[Content_Types].xml', Office.types([['/word/document.xml', 'wordprocessingml.document.main'], ['/word/styles.xml', 'wordprocessingml.styles']])],
      ['_rels/.rels', Office.rels([['rId1', 'officeDocument', 'word/document.xml']])],
      ['word/_rels/document.xml.rels', Office.rels([['rId1', 'styles', 'styles.xml'], ...pictures.map((_, i) => [`rIdP${i + 1}`, 'image', `media/image${i + 1}.png`])])],
      ['word/styles.xml', `<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${esc(face)}" w:hAnsi="${esc(face)}" w:cs="${esc(face)}"/><w:sz w:val="20"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="100"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="26"/></w:rPr></w:style></w:styles>`],
      ['word/document.xml', `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>${title ? `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr>${rich(title)}</w:p>` : ''}${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1418" w:bottom="1134" w:left="1418" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`],
      ...pictures.map((b, i) => [`word/media/image${i + 1}.png`, b.image]),
    ]);
  },
};
globalThis.Office = Office;
