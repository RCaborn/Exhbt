import { readFileSync, readdirSync } from "node:fs";
import { choose, readAll, settle, type Settled } from "/home/user/Exhbt/.claude/worktrees/graphs/lib/graphs";
import { recheck } from "/home/user/Exhbt/.claude/worktrees/graphs/lib/graphs/recheck";
import { checkGraph } from "/home/user/Exhbt/.claude/worktrees/graphs/lib/graph-check";
const F = "/home/user/Exhbt/.claude/worktrees/graphs/e2e/fixtures/graphs/", E = { form: "marks", table: "T1", x: "", y: [], by: "", mark: "", also: [], title: "", note: "", line: "", tested: "", names: [] };
const enc = (s: string) => new TextEncoder().encode(s), seen: Record<string, number> = {}; let n = 0;
const look = (id: string, m: Settled, q: any) => {
  const o = q ? choose(m, { ...E, ...q }) : choose(m);
  for (const g of [o.graph, ...(q ? [] : (o.options ?? []))]) { if (!g) continue; n++; const r = recheck(g.recipe, g.data), k = checkGraph(g.recipe, g.data);
    for (const f of ["strong", "holds"] as const) if (g.recipe[f] !== undefined) seen[f] = (seen[f] ?? 0) + 1; if (g.data?.cols.some((c) => c.at)) seen.at = (seen.at ?? 0) + 1;
    if (!r.ok || r.unread.length && g.recipe.form !== "few") console.log(id, q ? "answer" : "code", JSON.stringify(r).slice(0, 200), "| holds", g.recipe.holds, "| strong", g.recipe.strong); else if (!k.ok) console.log(id, q ? "answer" : "code", "NOT KEPT", k.why); }
};
for (const f of ["cases6", "cases7", "cases8"]) for (const c of JSON.parse(readFileSync(`${F}${f}.json`, "utf8"))) {
  const m = settle(await readAll([...c.files.map(([name, s]: [string, string]) => ({ name, bytes: enc(s) })), { name: "report.md", bytes: enc(c.report) }])), id = (q: string) => (q.startsWith("<") ? m.ids(m.said.find((s) => s.text.startsWith(q.slice(1)))!) : q);
  look(c.id, m, { ...c.answer, y: c.answer.y.map(id), mark: id(c.answer.mark) }); look(c.id, m, null);
}
const A = JSON.parse(readFileSync(`${F}ten/answers.json`, "utf8"));
for (const d of readdirSync(`${F}ten`).filter((q) => !q.includes("."))) { const m = settle(await readAll(readdirSync(`${F}ten/${d}`).map((f) => ({ name: f, bytes: new Uint8Array(readFileSync(`${F}ten/${d}/${f}`)) })))); look(d, m, A[d]); look(d, m, null); }
console.log(n, "graphs", JSON.stringify(seen));
