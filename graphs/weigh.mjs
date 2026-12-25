// weigh.mjs <engine folder>: what each form's own code weighs in a page beside the drawing code, zipped, and which of the engine's files it brings.
import { build } from "/home/user/Exhbt/.claude/worktrees/rel-e/node_modules/esbuild/lib/main.js";
import { gzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { join } from "node:path";
const eng = process.argv[2], only = process.argv[3], one = readFileSync(join(eng, "forms/one.ts"), "utf8");
const ways = [...one.matchAll(/(\w+): async \(\) => \(await import\("(\.[^"]+)"\)\)/g)].map((m) => [m[1], join(eng, "forms", m[2])]);
const go = async (entry) => { const r = await build({ entryPoints: entry, bundle: true, write: false, minify: true, format: "esm", target: "es2020", metafile: true, outdir: "/tmp/x", splitting: false, logLevel: "silent", nodePaths: ["/home/user/Exhbt/.claude/worktrees/rel-e/node_modules"], external: ["unpdf", "mammoth", "jszip"] }); return r; };
const base = await go([join(eng, "draw/index.ts")]), inBase = new Set(Object.keys(base.metafile.inputs));
console.log("draw", (gzipSync(base.outputFiles[0].contents).length / 1000).toFixed(0), "KB zipped", inBase.size, "files");
for (const [id, file] of ways) {
  if (only && !only.split(",").includes(id)) continue;
  const r = await go([file + ".ts"]), z = gzipSync(r.outputFiles[0].contents).length / 1000, out = Object.values(r.metafile.outputs)[0].inputs;
  const extra = Object.entries(out).filter(([f]) => !inBase.has(f)).sort((a, b) => b[1].bytesInOutput - a[1].bytesInOutput);
  console.log(id, z.toFixed(0), "KB zipped; not in draw:", extra.slice(0, 9).map(([f, q]) => `${f.split("/").slice(-2).join("/")} ${(q.bytesInOutput / 1000).toFixed(0)}`).join(", "));
}
