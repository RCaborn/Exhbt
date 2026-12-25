/**
 * What the model is sent for each project of a folder, by any engine folder:
 *
 *   tsx ask8.mts <engine folder> <samples folder>[,<another>] <out folder> [ids]
 *
 * Writes NN.prompt.txt: the system part, then "===== USER =====", then the message. It prints the size of each and the pictures it offers. A truth.json is never read.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const [engine, folders, to, only] = process.argv.slice(2); if (!engine || !folders || !to) { console.log("tsx ask8.mts <engine folder> <samples folder>[,<another>] <out folder> [ids]"); process.exit(1); }
const { planOf } = await import(join(resolve(engine), "graph5.ts")), { dirs, filesOf, nameOf } = await import(join(resolve(engine), "run-samples.mts"));
const out = resolve(to), ids = (only ?? "").split(",").filter(Boolean); mkdirSync(out, { recursive: true });
for (const from of folders.split(",").map((f) => resolve(f))) for (const dir of dirs(from)) {
  const nn = nameOf(dir); if (ids.length && !ids.includes(nn)) continue;
  const t = performance.now(), { system, user, paper } = await planOf(filesOf(dir, from)), ms = Math.round(performance.now() - t);
  writeFileSync(join(out, `${nn}.prompt.txt`), `===== SYSTEM =====\n${system}\n\n===== USER =====\n${user}\n`);
  console.log(`${nn} ${ms} ms, about ${Math.ceil((system.length + user.length) / 4)} tokens${[...paper.m.problems, ...paper.cut].map((s: string) => ` | ${s}`).join("")}`); for (const o of paper.offers ?? []) console.log(`   ${o.id} ${o.form} ${o.table}: ${o.says}`);
}
