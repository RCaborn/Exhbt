import { join, resolve } from "node:path";
const eng = resolve(process.argv[2]!); const { planOf } = await import(join(eng, "graph5.ts")), { dirs, filesOf, nameOf } = await import(join(eng, "run-samples.mts")), { find } = await import(join(eng, "forms/orbit-read.ts"));
const from = resolve(process.argv[3]!), id = process.argv[4]!;
for (const dir of dirs(from)) { if (nameOf(dir) !== id) continue; const { paper } = await planOf(filesOf(dir, from)); for (const t of paper.m.tables) { console.log(t.id, t.n, t.cols.map((c: any) => `${c.name}[${c.type}${c.unit ? "," + c.unit : ""}${c.say ? "=" + c.say : ""}]`).join(" | ")); const f = find(t, paper.m); console.log(f ? { kind: f.kind, x: f.x.name, y: f.y.name, t: f.t?.name, by: f.by?.name, leg: f.leg?.name, n: f.pts.length } : null); } }
