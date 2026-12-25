import { readFileSync } from "node:fs"; import { join, resolve } from "node:path";
const [engine, af, folders, ids] = process.argv.slice(2); const e = resolve(engine);
const { graphOf, planOf } = await import(join(e, "graph5.ts")), { dirs, filesOf, nameOf } = await import(join(e, "run-samples.mts"));
const A = JSON.parse(readFileSync(af, "utf8")), want = ids.split(",");
for (const from of folders.split(",").map((f) => resolve(f))) for (const dir of dirs(from)) { const nn = nameOf(dir); if (!want.includes(nn)) continue;
  const g = A[nn], [a, b] = Array.isArray(g) ? g : [g], { paper } = await planOf(filesOf(dir, from)); paper.looks = true; const d = graphOf(paper.m, paper, a, b);
  for (const k of ["plain", "every"]) if (d[k]) { const r = { ...d[k].recipe }; delete r.data; delete r.sketch; console.log(nn, k, d.show, JSON.stringify(r).slice(0, 1500)); } }
