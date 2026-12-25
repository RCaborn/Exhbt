import { join, resolve } from "node:path";
const eng = resolve(process.argv[2]!), from = resolve(process.argv[3]!), id = process.argv[4]!;
const { planOf } = await import(join(eng, "graph5.ts")), { dirs, filesOf, nameOf } = await import(join(eng, "run-samples.mts")), { formOf } = await import(join(eng, "forms/index.ts")); await import(join(eng, "forms/all.ts"));
for (const dir of dirs(from)) { if (nameOf(dir) !== id) continue; const { paper } = await planOf(filesOf(dir, from)); const t = paper.m.tables[0]!;
  console.log("offers from grid:", JSON.stringify(formOf("grid")!.offers(t as never, paper.m as never)));
  for (const c of t.cols as any[]) console.log(c.name, c.type, "levels", c.levels?.slice(0, 8), "lv", c.lv ? [...c.lv].slice(0, 8) : null); }
