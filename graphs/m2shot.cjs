const { chromium } = require("playwright");
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1130, height: 700 }, deviceScaleFactor: 1 }); await p.goto("file://" + process.argv[2]); await p.waitForTimeout(300); await p.screenshot({ path: process.argv[3], fullPage: true }); await b.close(); })();
