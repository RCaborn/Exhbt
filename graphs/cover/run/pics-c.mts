/** tsx pics-c.mts <thirds|quarters> <out> [names] */
import { pictures } from "./page8.mts";
const E = "/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5nc", [form, out, only] = process.argv.slice(2);
const { TABLES } = await import(`${E}/test/${form}-tables.ts`), { drawn, material } = await import(`${E}/test/forms-kit.ts`), { fill } = await import(`${E}/draw/text.ts`), graphs: Record<string, any> = {};
for (const [k, v] of Object.entries<any>(TABLES)) { if (only && !only.split(",").includes(k)) continue; const m = await material(`${k}.csv`, v.rows, v.report), g = drawn(form, m, { strong: [], ...v }); if (!g) { console.log(k, "nothing", m.tables.map((t: any) => t.cols.map((c: any) => `${c.name}:${c.type}:${c.unit}`).join(", ")).join(" // ")); continue; } graphs[k] = g; console.log(k, "|", fill(g.recipe.title, g.recipe), "|", g.recipe.origin, g.recipe.misses.join("; "), "|", (g.recipe.notes ?? []).join(" ")); }
console.log((await pictures(E, graphs, out!)).join("\n"));
