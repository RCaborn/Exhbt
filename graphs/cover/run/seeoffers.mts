// seeoffers.mts <engine> <samples> [ids]: the pictures offered for each project, in the order the model reads them, with what code would title each.
import { join, resolve } from "node:path";
const eng = resolve(process.argv[2]!), from = resolve(process.argv[3]!), ids = process.argv[4]?.split(",");
const { planOf } = await import(join(eng, "graph5.ts")), { dirs, filesOf, nameOf } = await import(join(eng, "run-samples.mts")), { formOf } = await import(join(eng, "forms/index.ts")), { withRecasts } = await import(join(eng, "recast.ts")).catch(() => ({ withRecasts: (m: unknown) => m }));
for (const dir of dirs(from)) {
  if (ids && !ids.includes(nameOf(dir))) continue;
  const { paper } = await planOf(filesOf(dir, from));
  console.log("##", nameOf(dir), dir.split("/").pop());
  for (const o of paper.offers ?? []) {
    let t = "";
    try { const q = formOf(o.form)!.fromFile(o, { title: "", strong: [] }, withRecasts(paper.m) as never) as { g?: { recipe: { title: string } }; miss?: string }; t = q.g ? q.g.recipe.title : `MISS ${q.miss}`; } catch (e) { t = `THROWS ${(e as Error).message}`; }
    console.log(`  ${o.id} ${o.form} ${o.table} ${JSON.stringify(o.parts)}${o.set ? ` ${JSON.stringify(o.set)}` : ""}\n     says: ${o.says.slice(0, 260)}\n     code's title: ${t}`);
  }
  if (!(paper.offers ?? []).length) console.log("  none");
}
