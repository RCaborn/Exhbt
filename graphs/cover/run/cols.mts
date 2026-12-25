import { join, resolve } from "node:path";
const eng = resolve(process.argv[2]!); const { planOf } = await import(join(eng, "graph5.ts")), { dirs, filesOf, nameOf } = await import(join(eng, "run-samples.mts"));
const from = resolve(process.argv[3]!), ids = process.argv[4]!.split(",");
for (const dir of dirs(from)) { if (!ids.includes(nameOf(dir))) continue; const { paper } = await planOf(filesOf(dir, from)); console.log("##", nameOf(dir)); for (const t of paper.m.tables) { console.log(t.id, t.n, t.from.file, t.made ? "made" : ""); for (const c of t.cols as any[]) console.log("    ", c.name, "|", c.type, "| unit", c.unit, "| say", c.say, "| alias", c.alias, "| code", c.code, c.work ? `| WORK ${c.work.sum} hits ${c.work.hits} by ${JSON.stringify(c.work.by)}` : ""); } }
