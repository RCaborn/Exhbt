import { planOf } from "./engine5y/graph5";
import { filesOf } from "./engine5y/run-samples.mts";
const S="/tmp/claude-0/s/707838359436/scratchpad/night/graphs/cover/samples/211-union-election-odds";
const { paper, user } = await planOf(await (filesOf as any)("211-union-election-odds","/tmp/claude-0/s/707838359436/scratchpad/night/graphs/cover/samples"));
for (const t of paper.m.tables) console.log(t.id, t.from, t.n, t.rowName, t.notes, JSON.stringify(t.over), JSON.stringify(t.left).slice(0,300), "\n", t.cols.map((c)=>`${c.name}|${c.short}|${c.type}|${c.unit}|dp${c.dp}|${c.levels?.slice(0,6)}|${c.num?Array.from(c.num).slice(0,6):""}|made ${c.made ?? ""}|err ${c.errorOf ?? ""}`).join("\n "));
console.log(user.slice(-3500));
