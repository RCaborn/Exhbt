/**
 * The stages of "How it was done", for a person to look at: a picture a graph, its stages side by side, laptop over phone, each with its line under it, and one
 * page with all of them.
 *
 *   tsx test/stages-board.mjs <graphs.json> <out folder> [which, a pattern] [--wide=720] [--phone=360] [--raw] [--dark] [--one]
 *
 * graphs.json maps a name to a finished graph ({ recipe, data }). --raw shows every step there is and what it holds, whether or not it has words, and --one the laptop alone.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createRequire } from "node:module";
import { figure } from "../draw/figure";
import { GRAPH_CSS } from "../draw/css";
import { fill } from "../draw/text";
import { pieces, stagesOf, STEPS } from "../stages";

const args = process.argv.slice(2).filter((a) => !a.startsWith("--")),
  opt = (n, d) => Number(process.argv.find((a) => a.startsWith(`--${n}=`))?.split("=")[1] ?? d),
  raw = process.argv.includes("--raw"),
  dark = process.argv.includes("--dark"),
  one = process.argv.includes("--one"),
  [from, to, which] = args,
  W = opt("wide", 720),
  P = opt("phone", 360),
  need = createRequire(import.meta.url),
  NIGHT = "/tmp/claude-0/s/707838359436/scratchpad/night",
  FONTS = resolve(NIGHT, "../viz/kit/fonts"),
  G = JSON.parse(readFileSync(from, "utf8")),
  want = which ? new RegExp(which) : /./,
  face = (family, file, weight) =>
    `@font-face{font-family:${family};src:url(data:font/woff2;base64,${readFileSync(join(FONTS, file)).toString("base64")}) format("woff2");font-weight:${weight}}`,
  LIGHT =
    "--g-ground:#fff;--g-ink:#0e0f12;--g-muted:#3e4044;--g-faint:#6f7278;--g-grid:#e5e6e8;--g-strong:#00755d;--g-soft:#2fc797;--g-quiet:#a4a8ae;--g-font:Inter,sans-serif;--g-font-figures:Bricolage,sans-serif",
  night = JSON.parse(readFileSync(join(NIGHT, "graphs/eight-themes.json"), "utf8")).night2,
  esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
mkdirSync(to, { recursive: true });
const css = `${face("Inter", "inter-latin-400-normal.woff2", "400")}${face("Inter", "inter-latin-600-normal.woff2", "600")}${face("Bricolage", "bricolage-opsz.woff2", "200 800")}
:root{${dark ? Object.entries(night).map(([k, v]) => `${k}:${v}`).join(";") : LIGHT}}${GRAPH_CSS}
body{margin:0;background:${dark ? night["--g-ground"] : "#fff"};color:var(--g-ink);font:400 16px/1.35 Inter,sans-serif}section{padding:22px 26px;width:max-content;border-bottom:1px solid #ccc}
h2{font:600 26px/1.1 Bricolage;margin:0 0 4px}h2 small{font:400 14px Inter;opacity:.7;margin-left:12px}.row{display:flex;gap:34px;align-items:flex-start;margin-top:14px}.row p{margin:8px 0 0;font-size:19px;font-weight:600;max-width:100%}.row i{font:400 13px Inter;opacity:.7}`,
  body = [],
  ids = Object.keys(G).filter((id) => want.test(`${id} ${G[id].recipe.form}${G[id].recipe.small ? `/${G[id].recipe.small}` : ""}`));
for (const id of ids) {
  const g = G[id],
    S = stagesOf(g, [P, W]);
  const all = figure(g, [P, W], { id: `b${ids.indexOf(id)}` }).drawings,
    show = raw ? STEPS.filter((s) => s === "finding" || all.some((d) => pieces(d.svg).all.some((p) => p.step === s))).map((at) => ({ at, says: S.find((q) => q.at === at)?.says ?? "-" })) : S;
  const row = (d, w) =>
    `<div class="row">${show.map((s) => `<div style="width:${w}px">${d.svg.replace('data-at="finding"', `data-at="${s.at}"`)}<p>${esc(s.says)} <i>${s.at}</i></p></div>`).join("")}</div>`;
  body.push(
    `<section id="${id.replace(/\W/g, "_")}" data-id="${id.replace(/\W/g, "_")}"><h2>${esc(fill(g.recipe.title, g.recipe))}<small>${id} ${g.recipe.form} ${g.recipe.small ?? ""}</small></h2>${show.length ? row(all[1], W) + (one ? "" : row(all[0], P)) : "<p>No stages.</p>"}</section>`,
  );
}
const page = join(resolve(to), "index.html");
writeFileSync(page, `<!doctype html><meta charset="utf-8"><title>How it was done</title><style>${css}</style>${body.join("\n")}`);
const { chromium } = need("/home/user/Exhbt/.claude/worktrees/viz/node_modules/playwright-core"),
  b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: opt("scale", 0.66) });
  await p.goto(`file://${page}`);
  await p.evaluate(() => document.fonts.ready);
  for (const s of await p.$$("section")) await s.screenshot({ path: join(resolve(to), `${await s.getAttribute("data-id")}.png`) });
} finally {
  await b.close();
}
console.log(ids.length, "drawn");
