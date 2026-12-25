// bare.cjs <index.html> <label> <out>: every graph as a reader sees it (full/) and with its title and the notes under it taken away (bare/). The deep drawing where there is one, else the plain.
const { chromium } = require("/home/user/Exhbt/.claude/worktrees/viz/node_modules/playwright-core"), path = require("path"), fs = require("fs");
(async () => {
  const [page, label, out] = process.argv.slice(2), b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" }), p = await b.newPage({ viewport: { width: 1240, height: 1000 }, deviceScaleFactor: 1.35 });
  await p.goto(`file://${path.resolve(page)}`); await p.evaluate(() => document.fonts.ready); await p.waitForSelector("body[data-ready]", { timeout: 20000 });
  const ids = await p.$$eval("section", (l) => l.map((s) => s.getAttribute("data-id"))), use = ids.filter((i) => i.endsWith("-deep") || !ids.includes(i.replace("-plain", "-deep"))), rows = [];
  for (const id of use) {
    const s = await p.$(`section[data-id="${id}"]`), e = await s.$(".w720"), n = `${label}${id.split("-")[0]}`; if (!e) continue;
    await e.screenshot({ path: `${out}/full/${n}.png` });
    rows.push([n, id.split("-")[1], await e.evaluate((r) => r.querySelector(".gx-title")?.textContent.trim() ?? "")]);
  }
  await p.addStyleTag({ content: ".gx-title{display:none!important}.gx-foot{display:none!important}" });
  for (const id of use) { const e = await p.$(`section[data-id="${id}"] .w720`); if (e) await e.screenshot({ path: `${out}/bare/${label}${id.split("-")[0]}.png` }).catch(() => {}); }
  fs.writeFileSync(`${out}/titles-${label || "x"}.json`, JSON.stringify(rows)); console.log(label, rows.length, "graphs of", ids.length, "drawings"); await b.close();
})();
