// swcparse.cjs <worktree>: puts every copied graph file through the site's own compiler, so nothing the engine's runner takes and the site's doesn't gets sent off.
const { join } = require("node:path"), { readdirSync, readFileSync, statSync } = require("node:fs");
const wt = process.argv[2], swc = require(join(wt, "node_modules/next/dist/build/swc"));
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(f) ? [p] : []; });
(async () => {
  await swc.loadBindings();
  let bad = 0, n = 0;
  for (const f of [...walk(join(wt, "lib/graphs")), ...walk(join(wt, "components/graphs"))]) {
    n++;
    try { await swc.transform(readFileSync(f, "utf8"), { filename: f, jsc: { parser: { syntax: "typescript", tsx: f.endsWith("x") }, target: "es2020", transform: { react: { runtime: "automatic" } } } }); }
    catch (e) { bad++; console.log(f.slice(wt.length + 1), String(e.message).split("\n").slice(0, 8).join("\n  ").slice(0, 500)); }
  }
  console.log(`${n} files, ${bad} the site's compiler can't read`);
  process.exit(bad ? 1 : 0);
})();
