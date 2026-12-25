import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { extractGraphs } from "./extract.mjs";
import { getDocumentProxy, getResolvedPDFJS } from "/home/user/Exhbt/.claude/worktrees/words/node_modules/unpdf/dist/index.mjs";
const { OPS } = await getResolvedPDFJS(), dir = process.argv[2], out = []; let P = 0, T = 0;
for (const f of readdirSync(dir).filter((q) => q.endsWith(".pdf"))) {
  const t = performance.now(); let r; try { const pdf = await getDocumentProxy(new Uint8Array(readFileSync(`${dir}/${f}`))); r = await extractGraphs(pdf, OPS, { maxPages: 700 }); pdf.loadingTask.destroy(); } catch (e) { console.log(f, "FAILED", e.message.slice(0, 80)); continue; }
  const ms = performance.now() - t; P += r.pages; T += ms; const ok = r.graphs.filter((g) => g.status === "read");
  console.log(f.padEnd(34), `${r.pages}p ${Math.round(ms)}ms found ${r.graphs.length} read ${ok.length} err ${r.errors.length} ${r.errors[0]?.error?.slice(0, 80) ?? ""}`);
  out.push(...r.graphs.map((g) => ({ file: `${dir}/${f}`, ...g })));
}
writeFileSync(`log/wild-${dir.split("/").pop()}.json`, JSON.stringify(out)); console.log(P, "pages", Math.round(T), "ms", out.length, "found", out.filter((g) => g.status === "read").length, "read");
const b = {}; out.filter((g) => g.status !== "read").forEach((g) => (g.blockers.length ? g.blockers : ["low " + g.confidence]).forEach((q) => { const k = q.replace(/\d+/g, "N").replace(/"[^"]*"/g, '"…"'); b[k] = (b[k] ?? 0) + 1; })); console.log(Object.entries(b).sort((a, c) => c[1] - a[1]).slice(0, 22).map(([k, v]) => `${v} ${k}`).join("\n"));
