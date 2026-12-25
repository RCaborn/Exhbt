import { join, resolve } from "node:path";
const eng = resolve(process.argv[2]!); const { planOf } = await import(join(eng, "graph5.ts")), { dirs, filesOf, nameOf } = await import(join(eng, "run-samples.mts")), { formOf } = await import(join(eng, "forms/all.ts"));
const from = resolve(process.argv[3]!), ids = process.argv[4]!.split(","), form = process.argv[5]!;
for (const dir of dirs(from)) { if (!ids.includes(nameOf(dir))) continue; const { paper } = await planOf(filesOf(dir, from)); console.log("##", nameOf(dir)); for (const t of paper.m.tables) { let o: any[] = []; try { o = formOf(form)!.offers(t, paper.m); } catch (e) { console.log(t.id, "BREAKS", String(e).slice(0, 200)); } for (const q of o) console.log("  ", t.id, JSON.stringify(q).slice(0, 700)); } }
