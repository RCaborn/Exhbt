// Shoots the app's graphs beside the kit's, from port-pics/page.html, and prints the heights and widths of both.
const { chromium } = require("/home/user/Exhbt/.claude/worktrees/graphs/node_modules/playwright");
const O = __dirname + "/port-pics/";
(async () => {
  const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
  const p = await b.newPage({ viewport: { width: 1300, height: 1000 } });
  p.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
  await p.goto("file://" + O + "page.html");
  await p.waitForSelector("body[data-ready]");
  for (const s of await p.$$("section")) {
    const id = (await s.getAttribute("id")).slice(1);
    await s.evaluate((e) => scrollTo(0, e.offsetTop + 1400 - 1300));
    await p.waitForFunction((i) => [...document.querySelectorAll("#s" + i + " .app .gx-plot")].every((e) => e.getAttribute("role") === "group"), id, { timeout: 15000 }).catch(() => console.log(id, "the feel script never ran"));
    const cols = await s.$$(".col");
    for (const [k, n] of [[0, "720"], [1, "340"]]) {
      for (const w of ["kit", "app"]) await (await cols[k].$("." + w + " figure")).screenshot({ path: O + id + "-" + n + "-" + w + ".png" });
      const r = await cols[k].evaluate((c) => {
        const q = (x) => c.querySelector(x + " figure").getBoundingClientRect().height, v = (x) => c.querySelector(x + " svg").viewBox.baseVal.width;
        return [q(".kit"), q(".app"), v(".kit"), v(".app"), c.querySelector(".app .gx-plot").getAttribute("style")];
      });
      console.log(id, n, JSON.stringify(r));
    }
  }
  console.log("errors", await p.evaluate(() => window.errors));
  await b.close();
})();
