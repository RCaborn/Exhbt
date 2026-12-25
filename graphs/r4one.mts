import { readFileSync } from "node:fs";
import { choose, readAll, settle } from "/home/user/Exhbt/.claude/worktrees/graphs/lib/graphs";
import { recheck } from "/home/user/Exhbt/.claude/worktrees/graphs/lib/graphs/recheck";
const F = "/home/user/Exhbt/.claude/worktrees/graphs/e2e/fixtures/graphs/";
for (const f of ["cases6", "cases7", "cases8"]) for (const c of JSON.parse(readFileSync(`${F}${f}.json`, "utf8"))) if (c.id === "subtitles") {
  const m = settle(await readAll([...c.files.map(([name, s]: [string, string]) => ({ name, bytes: new TextEncoder().encode(s) })), { name: "report.md", bytes: new TextEncoder().encode(c.report) }])), o = choose(m);
  console.log(c.report.slice(0, 700)); for (const g of [o.graph, ...(o.options ?? [])]) if (g) { const r: any = recheck(g.recipe, g.data); console.log(JSON.stringify(g.data), "FORM", g.recipe.form, g.recipe.small, g.recipe.by, r.why ?? "", r.unread, JSON.stringify(g.recipe.facts), JSON.stringify(g.recipe.stated), "| mark", g.recipe.mark, "| cols", g.data?.cols.map((q) => q.name).join()); }
}
