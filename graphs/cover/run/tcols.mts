import { join, resolve } from "node:path";
const eng = resolve(process.argv[2]!), from = resolve(process.argv[3]!), ids = process.argv[4]?.split(",");
const { planOf } = await import(join(eng, "graph5.ts")), { dirs, filesOf, nameOf } = await import(join(eng, "run-samples.mts")), { sayCol } = await import(join(eng, "table.ts"));
for (const dir of dirs(from)) { if (ids && !ids.includes(nameOf(dir))) continue; const { paper } = await planOf(filesOf(dir, from)); console.log("##", nameOf(dir));
  for (const t of paper.m.tables) console.log(" ", t.id, t.from.file, t.n, "rows; row is", t.rowName, "\n   ", t.cols.map((c: any) => `${c.name}[${c.type}${c.num ? ",num" : ""}${c.levels ? `,${c.levels.length} levels` : ""}${c.unit ? `,unit ${c.unit}` : ""}${c.made ? ",made" : ""}${c.id ? ",id" : ""}] "${sayCol(t, c.name)}"`).join("\n    ")); }
