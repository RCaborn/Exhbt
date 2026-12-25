import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { graphSteps } from "/home/user/Exhbt/.claude/worktrees/graphs/lib/graph-maker/steps";
import { checkGraph } from "/home/user/Exhbt/.claude/worktrees/graphs/lib/graph-check";
import { dirs, filesOf, FIXTURES, SAMPLES } from "/home/user/Exhbt/.claude/worktrees/graphs/e2e/graphs";
const ans = JSON.parse(readFileSync(join(FIXTURES, "haiku48.json"), "utf8"));
for (const from of [SAMPLES, join(FIXTURES, "more")]) for (const d of dirs(from)) {
  const nn = d.slice(0, 2), s = graphSteps(), t0 = performance.now();
  const p = await s.paper(filesOf(d, from)); const t1 = performance.now();
  const again = s.again(ans[nn]); const look = s.look(ans[nn]); const t2 = performance.now();
  const looked = look && { lines: look.split("<lines>")[1]!.trim().split("\n").slice(0, -1).map((_, i) => ({ line: i + 1, check: "", answer: "true", wrong: "", better: "" })) };
  const made = s.draw(ans[nn], undefined, looked ?? undefined); const t3 = performance.now();
  let res = "none: " + ("question" in made ? made.question : "");
  if (made.graph) { const g = made.graph; const a = checkGraph(g.recipe, g.rows, { quotes: g.ask.quotes, strict: true }), b = g.other ? checkGraph(g.other, g.otherRows, { quotes: g.ask.quotes, strict: true }) : null; res = (a.ok ? "ok" : "REFUSED " + a.why) + (b ? (b.ok ? " +pair" : " PAIR " + b.why) : "") + " q" + g.ask.questions.length + " m" + g.ask.marked.length; }
  console.log(nn, p?.length, look?.length, again ? "AGAIN" : "-", [t1 - t0, t2 - t1, t3 - t2].map(Math.round).join("/"), res);
}
