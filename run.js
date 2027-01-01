// node run.js SHARD OF    every photo in every page of pages/, read with look.js; results in out/SHARD.json
const { chromium } = require('playwright'), fs = require('fs');
const [shard, of] = process.argv.slice(2).map(Number), ask = fs.readFileSync('look.js', 'utf8'), set = JSON.parse(fs.readFileSync('settings.json', 'utf8'));
const ids = [...new Set(JSON.parse(fs.readFileSync('photos.json')).map((p) => p.f.split('/')[1].split('_')[0]))].sort(), mine = new Set(ids.filter((_, i) => i % of === shard));
const files = JSON.parse(fs.readFileSync('photos.json')).filter((p) => mine.has(p.f.split('/')[1].split('_')[0]) && (!set.dna || p.dna) && fs.existsSync(p.f)).map((p) => p.f), pages = fs.readdirSync('pages').filter((p) => p.endsWith('.html')).sort();
(async () => {
  const b = await chromium.launch(), out = {}; let n = 0;
  const one = async (html, f) => {
    const p = await b.newPage(); p.setDefaultTimeout(120000);
    try {
      await p.goto(`file://${process.cwd()}/pages/${html}`); await p.evaluate((s) => { remember('guide', false); remember('my-ladders', s.ladders); }, set); await p.reload(); await p.setInputFiles('#files', f);
      await p.waitForFunction(() => { const s = document.querySelector('#status').textContent; return s && !/working|bezig/i.test(s); });
      return await p.evaluate(ask);
    } catch (e) { return { error: e.message.slice(0, 200) }; } finally { await p.close().catch(() => {}); }
  };
  const work = async () => { while (n < files.length) { const f = files[n++], r = {}; for (const h of pages) r[h] = await one(h, f); out[f] = r; } };
  const t = Date.now(); await Promise.all([work(), work(), work(), work()]); fs.mkdirSync('out', { recursive: true }); fs.writeFileSync(`out/${shard}.json`, JSON.stringify(out));
  console.log('photos', files.length, 'errors', Object.values(out).flatMap((r) => Object.values(r)).filter((r) => r.error).length, 'seconds', Math.round((Date.now() - t) / 1000)); await b.close();
})();
