import { readFileSync } from "node:fs";
import { join } from "node:path";
import { graphSteps } from "/home/user/Exhbt/.claude/worktrees/graphs/lib/graph-maker/steps";
import { filesOf, FIXTURES } from "/home/user/Exhbt/.claude/worktrees/graphs/e2e/graphs";
const ans = JSON.parse(readFileSync(join(FIXTURES, "haiku48.json"), "utf8"));
const s = graphSteps(); await s.paper(filesOf("22-jump-training", join(FIXTURES, "more")));
for (const l of [undefined, "true"]) { const look = s.look(ans["22"])!; const looked = l && { lines: look.split("<lines>")[1]!.trim().split("\n").slice(0, -1).map((_, i) => ({ line: i + 1, check: "", answer: l, wrong: "", better: "" })) };
const m = s.draw(ans["22"], undefined, looked) as any; console.log(m.graph.recipe.title, JSON.stringify(m.graph.recipe.facts), m.graph.recipe.note, JSON.stringify(m.graph.ask)); if (l) console.log(look.slice(-900)); }
const k = JSON.parse(readFileSync("/tmp/claude-0/s/707838359436/scratchpad/night/graphs/round5/kept/22.json","utf8")); console.log(k.plain.recipe.title, JSON.stringify(k.plain.recipe.facts), k.plain.recipe.note);
