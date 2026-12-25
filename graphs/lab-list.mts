import { DEFAULT_THEME } from "/home/user/Exhbt/.claude/worktrees/graphs/lib/portfolio-themes";
import { made, SMALL } from "/home/user/Exhbt/.claude/worktrees/graphs/e2e/fixtures/graphs/cases/made";
import { checkGraph } from "/home/user/Exhbt/.claude/worktrees/graphs/lib/graph-check";
import { drawGraph } from "/home/user/Exhbt/.claude/worktrees/graphs/components/graphs/drawn";
for (const [k, g] of Object.entries(made())) { const { data, ...r } = g.recipe as any; const rows = (g as any).data ?? data?.in; const c = checkGraph(r, rows, {}); const a = SMALL[k] as any; console.log(k, a?.kind ?? "deep:" + r.form, `${rows?.rows}x${rows?.cols.length}`, r.kind ?? "", JSON.stringify(g).length, c.ok ? "ok" : c.why, drawGraph(r, rows, DEFAULT_THEME) ? "" : "NOT DRAWN", r.title.slice(0, 60), "|", a?.finding?.slice?.(0,40) ?? ""); }
