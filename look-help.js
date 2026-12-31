// Shared by the look scripts: going to a screen or tool without the finder, and confirming every check before saving.
exports.go = (page) => (s) => page.evaluate((k) => go(k), s);
exports.seen = (page) => page.evaluate(() => change(() => { for (const g of S.gels) { g.others = []; g.two = 0; } checks().forEach(mark); }));
exports.tool = (page) => async (key) => { await page.click('#findTool'); await page.fill('#toolSearch', await page.evaluate((k) => t(k), key)); await page.press('#toolSearch', 'Enter'); }; // the way a user finds a tool
