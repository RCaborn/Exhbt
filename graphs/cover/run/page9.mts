/**
 * Pictures of finished graphs, from any engine folder: laptop, phone, tile, and laptop and phone in the dark look "night2".
 *
 *   import { pictures } from "/abs/cover/run/page8.mts";
 *   await pictures("/abs/engine5zb", { "stay-1": g }, "/abs/out");   // g is a Checked
 *
 * Writes index.html (every graph can be pressed) and ID.png, ID-phone.png, ID-tile.png, ID-dark.png and ID-dark-phone.png, and prints what clashes, what is
 * cut off and any graph with more than forty words in view. One browser, closed when it is done.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createRequire } from "node:module";
import { build } from "esbuild";

const HERE = new URL("./", import.meta.url).pathname, NIGHT = resolve(HERE, "../.."), FONTS = resolve(NIGHT, "../../viz/kit/fonts"), need = createRequire(import.meta.url);
const face = (family: string, file: string, weight: string): string => `@font-face{font-family:${family};src:url(data:font/woff2;base64,${readFileSync(join(FONTS, file)).toString("base64")}) format("woff2");font-weight:${weight}}`;
const LIGHT: Record<string, string> = { "--g-ground": "#fff", "--g-ink": "#0e0f12", "--g-muted": "#3e4044", "--g-faint": "#6f7278", "--g-grid": "#e5e6e8", "--g-strong": "#00755d", "--g-soft": "#2fc797", "--g-quiet": "#a4a8ae" };
const sheet = (v: Record<string, string>): string => Object.entries(v).map(([k, x]) => `${k}:${x}`).join(";");
const PAGE = `*{box-sizing:border-box}body{margin:0;background:#fff;-webkit-font-smoothing:antialiased;font:400 16px/1.4 Inter,sans-serif;color:#0e0f12}main{width:1560px;padding:32px 40px}h2{font:600 16px Inter;margin:28px 0 8px}.light,.dark{display:flex;gap:56px;align-items:flex-start;padding:28px}.laptop{width:720px;flex:none}.phone{width:340px;flex:none}.tile{width:300px;flex:none}`;
const START = `const D=JSON.parse(document.getElementById("data").textContent);Promise.all(["400 15px Inter","600 15px Inter","600 30px Bricolage"].map(f=>document.fonts.load(f))).then(()=>{document.querySelectorAll("section").forEach(s=>s.querySelectorAll("figure").forEach(f=>feel(f,D[s.dataset.id])));document.body.dataset.ready=1});`;
/** Read off the page as the browser drew it, with the page's own letters. */
const check = (root: any): string[] => {
  const R = root.getBoundingClientRect(), bad: string[] = [];
  for (const svg of root.querySelectorAll(".gx")) {
    const o = svg.getBoundingClientRect(), T = [...svg.querySelectorAll("text")].map((t: any) => ({ t: t.textContent, b: t.getBoundingClientRect() }));
    T.forEach((a, i) => {
      if (a.b.left < R.left - 1.5 || a.b.right > R.right + 1.5) bad.push(`OUT "${a.t}"`); if (a.b.top < o.top - 2 || a.b.bottom > o.bottom + 3) bad.push(`OVER "${a.t}"`);
      for (const c of T.slice(i + 1)) { const x = Math.min(a.b.right, c.b.right) - Math.max(a.b.left, c.b.left), y = Math.min(a.b.bottom, c.b.bottom) - Math.max(a.b.top, c.b.top); if (x > 0 && y > 4.5) bad.push(`CLASH "${a.t}" / "${c.t}"`); }
    });
  }
  return bad;
};

export async function pictures(engine: string, graphs: Record<string, any>, to: string, o: { /** No browser: the page alone. */ still?: boolean; title?: string } = {}): Promise<string[]> {
  const from = resolve(engine), out = resolve(to), load = (f: string): Promise<any> => import(join(from, f)), { figure, countWords } = await load("draw/figure.ts"), { GRAPH_CSS } = await load("draw/css.ts"), { layout } = await load("draw/index.ts"), { readLook } = await load("draw/look.ts"); mkdirSync(out, { recursive: true });
  const dark = JSON.parse(readFileSync(join(NIGHT, "eight-themes.json"), "utf8")).night2 as Record<string, string>, night = readLook((n: string) => dark[n]);
  const made = await build({ stdin: { contents: `${existsSync(join(from, "forms/all.ts")) ? `import ${JSON.stringify(join(from, "forms/all"))};` : ""}${existsSync(join(from, "draw/first-all.ts")) ? `import ${JSON.stringify(join(from, "draw/first-all"))};` : ""}import { feel } from ${JSON.stringify(join(from, "draw/feel"))}; window.feel = feel;`, resolveDir: HERE, loader: "ts" }, bundle: true, minify: true, write: false, format: "iife", target: "es2022", nodePaths: [join(HERE, "node_modules")], alias: { "zod/v4": join(HERE, "join/make/nozod.ts") } }), js = made.outputFiles[0]!.text;
  const ids = Object.keys(graphs).sort(), data = Object.fromEntries(ids.map((id) => [id, { recipe: graphs[id].recipe, data: graphs[id].data }]));
  // FIGS=<file>: the finished figures at the two widths a page needs, for a mock-up of the page round them.
  if (process.env.FIGS) { const F: Record<string, unknown> = {}; for (const id of Object.keys(graphs)) F[id] = { laptop: figure(graphs[id], [Number(process.env.WIDE ?? 662)], { id: "l" + id }).html, phone: figure(graphs[id], [312], { id: "p" + id }).html }; writeFileSync(process.env.FIGS, JSON.stringify({ figs: F, css: GRAPH_CSS })); }
  const pages = (id: string, look?: unknown): string => ([["laptop", 720], ["phone", 340]] as const).map(([c, w]) => `<div class="${c}">${figure(graphs[id], [w], { id: `${c}${look ? "d" : ""}${id}`, ...(look ? { look } : {}) }).html}</div>`).join("");
  const body = ids.map((id) => `<section data-id="${id}"><h2>${id}</h2><div class="light">${pages(id)}<div class="tile">${layout(graphs[id], 300, { height: 225, words: false, id: `t${id}` }).svg}</div></div><div class="dark">${pages(id, night)}</div></section>`).join("\n");
  const css = [face("Inter", "inter-latin-400-normal.woff2", "400"), face("Inter", "inter-latin-500-normal.woff2", "500"), face("Inter", "inter-latin-600-normal.woff2", "600"), face("Bricolage", "bricolage-opsz.woff2", "200 800"), `:root{${sheet(LIGHT)};--g-font:Inter,sans-serif;--g-font-figures:Bricolage,Inter,sans-serif}`, PAGE, `.dark{${sheet(dark)};background:var(--g-ground);color:var(--g-ink);border-radius:14px}`, GRAPH_CSS].join("\n");
  const page = join(out, "index.html"); writeFileSync(page, `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><title>${o.title ?? "Graphs"}</title><style>${css}</style></head><body><main>${body}</main><script type="application/json" id="data">${JSON.stringify(data).replace(/</g, "\\u003c")}</script><script>${js.replace(/<\/script/g, "<\\/script")}</script><script>${START}</script></body></html>`);
  const said: string[] = [], view = (id: string, w: number): number => countWords(figure(graphs[id], [w], { id: "n" }).html.replace(/<ul>[\s\S]*?<\/ul>/g, " ").replace(/<div class="gx-sr">[\s\S]*$/, " ").replace(/ aria-label="[^"]*"/g, ""));
  for (const id of ids) { const n = Math.max(view(id, 720), view(id, 340)); if (n > 40) said.push(`${id}: ${n} words in view`); }
  if (!o.still) {
    const { chromium } = need("/home/user/Exhbt/.claude/worktrees/viz/node_modules/playwright-core"), b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
    try {
      const p = await b.newPage({ viewport: { width: 1640, height: 1000 }, deviceScaleFactor: 2 }); p.on("pageerror", (e: Error) => said.push(`the page broke: ${e.message}`)); await p.addInitScript("globalThis.__name = (f) => f"); await p.goto(`file://${page}`); await p.waitForSelector("body[data-ready]", { timeout: 60000 }).catch((e: Error) => { throw new Error([...said, e.message].join(" | ")); });
      for (const s of await p.$$("section")) {
        const id = await s.getAttribute("data-id");
        for (const [at, n] of [[".light .laptop", id], [".light .phone", `${id}-phone`], [".light .tile", `${id}-tile`], [".dark .laptop", `${id}-dark`], [".dark .phone", `${id}-dark-phone`]]) { const e = await s.$(at), bad = await e.evaluate(check); await e.screenshot({ path: join(out, `${n}.png`) }); if (bad.length) said.push(`${n}: ${bad.slice(0, 6).join(" | ")}`); }
      }
    } finally { await b.close(); }
  }
  for (const l of said) console.log(l); return said;
}
