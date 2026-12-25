// tsx peek.mts <engine folder> <answers.json> <samples> <ids>: the shown graph's title with its ties, what is strong and what is set.
import { readFileSync } from "node:fs"; import { join, resolve } from "node:path";
const [engine, answers, folder, only] = process.argv.slice(2), from8 = resolve(engine!), { graphOf, planOf } = await import(join(from8, "graph5.ts")), { filesOf, dirs, nameOf } = await import("./files8.mts").catch(() => ({} as any));
import { readdirSync } from "node:fs";
const A = JSON.parse(readFileSync(resolve(answers!), "utf8"));
for (const id of only!.split(",")) { const dir = readdirSync(resolve(folder!)).find((d) => d.startsWith(id + "-"))!, at = join(resolve(folder!), dir), files = readdirSync(at).filter((f) => f !== "truth.json").map((f) => ({ name: f, bytes: new Uint8Array(readFileSync(join(at, f))) }));
  const { paper } = await planOf(files); paper.looks = false; const a = A[id], [x, y] = Array.isArray(a) ? a : [a], d = graphOf(paper.m, paper, x, y), g = d[d.show]; if (!g) { console.log(id, "none", d.notes ?? ""); continue; }
  console.log(id, g.recipe.form, "|", g.recipe.title, "| strongs", JSON.stringify(g.recipe.strongs), "| set", JSON.stringify(g.recipe.set).slice(0, 400), "\n   ", g.recipe.facts.map((f: any) => `${f.id}=${f.key ?? f.kind}:${f.text}`).join("; ").slice(0, 500)); }
