import { readFileSync } from "node:fs";
const E = process.argv[2]!, { planOf, askAgain, graphOf } = await import(`${E}/graph5`), { dirs, filesOf, nameOf } = await import(`${E}/run-samples.mts`), { layout } = await import(`${E}/draw`), { onlyHere, unseen } = await import(`${E}/every`);
const A = JSON.parse(readFileSync("fair/answers-6.json", "utf8")), L = JSON.parse(readFileSync("fair/looks-6.json", "utf8"));
for (const from of readFileSync("folders.txt", "utf8").trim().split(",")) for (const dir of dirs(from)) { if (nameOf(dir) !== "08") continue;
  const g = A["08"], [a, b] = Array.isArray(g) ? g : [g], { paper } = await planOf(filesOf(dir, from)); paper.looks = true; askAgain(a, paper); const d = graphOf(paper.m, paper, a, b, L["08"]);
  console.log(d.show, "onlyHere:", onlyHere(d.every, d.plain), "unseen:", unseen(d.every, d.plain)); for (const q of ["every", "plain"]) for (const w of [340, 720]) console.log(q, w, (layout(d[q], w).svg.match(/<text\b[^>]*>[\s\S]*?<\/text>/g) ?? []).filter((t: string) => !/^[^>]*gx-tk/.test(t)).map((t: string) => t.replace(/<[^>]+>/g, "")).join(" ; ")); }
