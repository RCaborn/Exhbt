// Renders the samples through the app's component and through the kit, side by side, to one static page.
import { readFileSync, writeFileSync } from "node:fs";
import { build } from "esbuild";
import { createElement as h } from "react";
import { renderToStaticMarkup, renderToString } from "react-dom/server";
import * as React from "react"; (globalThis as any).React = React;
const W = "/home/user/Exhbt/.claude/worktrees/graphs/", G = "/tmp/claude-0/s/707838359436/scratchpad/night/graphs/", K = `${G}engine/`;
const app = await import(`${W}lib/graphs/index.ts`), kit = await import(`${K}index.ts`), kd = await import(`${K}draw/index.ts`), kf = await import(`${K}draw/figure.ts`);
const { Graph } = await import(`${W}components/graphs/Graph.tsx`), { dirs, filesOf } = await import(`${W}e2e/graphs.ts`);
const A = JSON.parse(readFileSync(`${G}haiku/answers/try-1.json`, "utf8")), f = (n: string) => readFileSync(`${G}port-pics/fonts/${n}.woff2`).toString("base64");
const face = (family: string, file: string, w: string) => `@font-face{font-family:${family};src:url(data:font/woff2;base64,${f(file)}) format("woff2");font-weight:${w}}`;
const kitGraphs: any = {}, appGraphs: any = {}, parts: string[] = [];
for (const d of dirs()) {
  const id = d.slice(0, 2), kg = kit.choose(kit.settle(await kit.readAll(filesOf(d))), A[id]).graph, ag = app.choose(app.settle(await app.readAll(filesOf(d))), A[id]).graph;
  if (JSON.stringify(kg) !== JSON.stringify(ag)) console.log(id, "the two engines chose differently");
  kitGraphs[id] = kg; appGraphs[id] = { recipe: ag.recipe, rows: ag.data };
  parts.push(`<section id="s${id}" style="top:${4000 + 3000 * parts.length}px">${[720, 340].map((w) => `<div class="col" style="width:${w}px"><div class="kit" data-id="${id}">${kf.figure(kg, [w], { id: `k${id}${w}` }).html}</div><div class="app" data-id="${id}">${renderToString(h(Graph, appGraphs[id])).replace(/<style[\s\S]*?<\/style>/, "")}</div></div>`).join("")}</section>`);
}
const { CSS } = await import(`${W}components/graphs/css.ts`);
const js = (await build({ stdin: { resolveDir: W, loader: "tsx", contents: `import { createElement as h } from "react"; import { hydrateRoot } from "react-dom/client"; import { Graph } from "./components/graphs/Graph"; import { feel } from "${K}draw/feel";
  const D = JSON.parse(document.getElementById("app-data").textContent), Q = JSON.parse(document.getElementById("kit-data").textContent);
  window.errors = []; addEventListener("error", (e) => window.errors.push(e.message)); addEventListener("unhandledrejection", (e) => window.errors.push(String(e.reason)));
  document.fonts.ready.then(() => { document.querySelectorAll(".kit").forEach((k) => feel(k.querySelector("figure"), Q[k.dataset.id])); document.querySelectorAll(".app").forEach((a) => hydrateRoot(a, h(Graph, D[a.dataset.id]), { onRecoverableError: (e) => window.errors.push(String(e)) })); document.body.dataset.ready = 1; });` }, bundle: true, minify: true, write: false, format: "iife", target: "es2022", jsx: "automatic", alias: { "zod/v4": `${W}node_modules/zod/v4` }, define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" } })).outputFiles[0].text;
const data = (id: string, v: unknown) => `<script type="application/json" id="${id}">${JSON.stringify(v).replace(/</g, "\\u003c")}</script>`;
const vars = "--g-ground:#fff;--g-ink:#0e0f12;--g-muted:#3e4044;--g-faint:#6f7278;--g-grid:#e5e6e8;--g-strong:#00755d;--g-soft:#2fc797;--g-quiet:#a4a8ae;--g-font:Inter,sans-serif;--g-font-figures:Bricolage,Inter,sans-serif";
writeFileSync(`${G}port-pics/page.html`, `<!doctype html><meta charset="utf-8"><style>${face("Inter", "inter-latin-400-normal", "400")}${face("Inter", "inter-latin-500-normal", "500")}${face("Inter", "inter-latin-600-normal", "600")}${face("Bricolage", "bricolage-opsz", "200 800")}
:root{${vars}}body.same .graph{${vars.replace(/;|$/g, "!important;")}}*{box-sizing:border-box}body{margin:0;background:#fff;font:400 16px/1.4 Inter,sans-serif;color:#0e0f12}main{position:relative;height:45000px}section{position:absolute;left:40px;display:flex;gap:80px;height:2900px}.col{flex:none;position:relative}.kit,.app{position:absolute;inset:0 0 auto}.app{top:1400px}body.same :is(.graph-see){display:none}${kd.GRAPH_CSS === "" ? "" : CSS}</style><body class="same" style="--font-display:Bricolage,Inter,sans-serif;--pf-font-body:Inter,sans-serif"><main>${parts.join("")}</main>${data("app-data", appGraphs)}${data("kit-data", kitGraphs)}<script>${js.replace(/<\/script/g, "<\\/script")}</script>`);
writeFileSync(`${G}port-pics/graphs.json`, JSON.stringify(appGraphs));
void renderToStaticMarkup;
