// reach.mjs <engine folder> [id,id]: the engine's own files each form's code can reach that the drawing code can't, by any import that isn't only a type (what a bundler that keeps whole modules would send).
import { build } from "/home/user/Exhbt/.claude/worktrees/rel-e/node_modules/esbuild/lib/main.js";
import { readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
const eng = process.argv[2], only = process.argv[3], one = readFileSync(join(eng, "forms/one.ts"), "utf8");
const ways = [...one.matchAll(/(\w+): async \(\) => \(await import\("(\.[^"]+)"\)\)/g)].map((m) => [m[1], join(eng, "forms", m[2] + ".ts")]);
const reach = async (f) => new Set(Object.keys((await build({ entryPoints: [f], bundle: true, write: false, metafile: true, format: "esm", outdir: "/tmp/x", logLevel: "silent", nodePaths: ["/home/user/Exhbt/.claude/worktrees/rel-e/node_modules"], external: ["unpdf", "mammoth", "jszip"] })).metafile.inputs));
const base = await reach(join(eng, "draw/index.ts")), seen = new Map();
for (const [id, f] of ways) { if (only && !only.split(",").includes(id)) continue; for (const q of await reach(f)) if (!base.has(q) && !/\/forms\//.test(q)) seen.set(q, [...(seen.get(q) ?? []), id]); }
for (const [q, ids] of [...seen].sort((a, b) => b[1].length - a[1].length)) console.log(q.split("/").slice(-1)[0], (statSync(resolve(q)).size / 1000).toFixed(0) + " KB", ids.length > 6 ? `${ids.length} forms` : ids.join(","));
