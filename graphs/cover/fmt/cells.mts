// cells.mts <engine> <kind> [ids] [-v]: every pipe table of mdt against the tables read from the PDF (or Word file), cell by cell.
import { readFileSync, readdirSync, existsSync } from "node:fs"; import { join, resolve } from "node:path";
const eng = resolve(process.argv[2]!), kind = process.argv[3]!, only = (process.argv[4] ?? "").split(",").filter((x) => /^\d/.test(x)), V = process.argv.includes("-v");
const R = await import(join(eng, "read.ts"));
const nrm = (s: string) => s.replace(/\*\*|__|`/g, "").replace(/\\([*_|])/g, "$1").replace(/<br\s*\/?>/g, " ").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/…/g, "...").replace(/[\u2013\u2014\u2212]/g, "-").replace(/-{2,3}/g, "-").replace(/\s+/g, "").replace(/^\*|\*$/g, "").toLowerCase();
let T = 0, F = 0, C = 0, G = 0, extra = 0; 
for (const d of readdirSync("mdt").sort((a, b) => parseInt(a) - parseInt(b))) {
  if (only.length && !only.includes(d.split("-")[0]!)) continue;
  const md = readFileSync(`mdt/${d}/report.md`, "utf8").split("\n"), truth: string[][][] = [];
  for (let i = 0; i < md.length; i++) if (/^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(md[i]!) && md[i - 1]?.includes("|")) {
    const cut = (l: string) => l.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((x) => x.trim()); const w = cut(md[i - 1]!).length, t = [cut(md[i - 1]!)]; let j = i + 1; for (; j < md.length && md[j]!.includes("|"); j++) t.push(Array.from({ length: w }, (_, c) => cut(md[j]!)[c] ?? "")); truth.push(t); i = j; }
  const p = `${kind}/${d}/report.${kind === "word" ? "docx" : "pdf"}`; if (!existsSync(p)) continue;
  const got = await R.readFile({ name: p, bytes: new Uint8Array(readFileSync(p)) }); const L = got.tables.filter((t: any) => t.from.kind === "doc-table").map((t: any) => ({ from: t.from.part, cap: t.caption, g: [t.head, ...t.rows] as string[][], used: false }));
  for (const [n, t] of truth.entries()) { T++;
    const score = (g: string[][]) => { let ok = 0; const bad: string[] = []; t.forEach((r, i) => r.forEach((c, k) => { if (nrm(c) === nrm(g[i]?.[k] ?? "")) ok++; else if (bad.length < 3) bad.push(`[${i},${k}] «${c}» got «${g[i]?.[k]}»`); })); return { ok, bad }; };
    const all = t.flat().length; let best: any = null; for (const q of L) if (!q.used) { const s = score(q.g); if (!best || s.ok > best.ok) best = { ...s, q }; }
    C += all; if (best && best.ok > all * 0.3) { best.q.used = true; G += best.ok; const xr = best.q.g.length - t.length; if (best.ok === all && !xr) F++; else console.log(`${d} table ${n + 1}: ${best.ok}/${all} cells, ${best.q.g.length} rows of ${t.length}; ${best.bad.join("; ")}`); } else console.log(`${d} table ${n + 1} MISSED (${t.length}x${t[0]!.length}) ${JSON.stringify(t.slice(0, 2)).slice(0, 160)}`);
  }
  for (const q of L) if (!q.used) { extra++; console.log(`${d} EXTRA ${q.from} ${JSON.stringify(q.g.slice(0, 3)).slice(0, 220)}`); }
  if (V) for (const q of L) console.log(d, q.from, "|", q.cap, "\n", q.g.map((r: string[]) => r.join(" | ")).join("\n "));
}
console.log(`${F} of ${T} tables whole; ${G} of ${C} cells; ${extra} extra`);
