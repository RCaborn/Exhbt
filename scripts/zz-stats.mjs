// How many places in a finished build name a part, and how many of them check-parts.mjs understands.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, relative, dirname, resolve } from "node:path";
const server = resolve(process.argv[2] ?? ".next", "server");
const EXPORT = /registerClientReference\)?\(function\(\)\{[^]{0,900}?\},"([^"]+)","([^"]+)"\)/g;
const files = readdirSync(server, { recursive: true }).filter((f) => f.endsWith(".js") && !f.endsWith("manifest.js"));
let calls = 0, read = 0, proxies = 0; const odd = [];
for (const f of files) {
  const s = readFileSync(join(server, f), "utf8");
  const c = (s.match(/registerClientReference\)?\(/g) ?? []).length, r = [...s.matchAll(EXPORT)].length;
  calls += c; read += r; proxies += (s.match(/createProxy/g) ?? []).length;
  if (c !== r) { const i = [...s.matchAll(/registerClientReference\)?\(/g)].map((m) => m.index).find((x) => !new RegExp(EXPORT.source, "y").test(s.slice(x, x + 2000))); odd.push([f, c, r, s.slice(Math.max(0, i - 60), i + 420)]); }
}
console.log(`STATS files ${files.length}, calls ${calls}, understood ${read}, createProxy ${proxies}, files with a call not understood ${odd.length}`);
for (const o of odd.slice(0, 4)) console.log("STATS odd", JSON.stringify(o));
// By page: its own parts, those of the files it may load, and how many files that is.
const rows = [];
for (const l of readdirSync(join(server, "app"), { recursive: true }).filter((f) => f.endsWith("_client-reference-manifest.js"))) {
  const p = join(server, "app", l.replace("_client-reference-manifest.js", ".js")); if (!existsSync(p)) continue;
  const at = (f) => new Set([...readFileSync(f, "utf8").matchAll(EXPORT)].map((m) => m[1]));
  const t = existsSync(p + ".nft.json") ? JSON.parse(readFileSync(p + ".nft.json", "utf8")).files.map((f) => resolve(dirname(p), f)).filter((f) => f.startsWith(server) && f.endsWith(".js") && !f.endsWith("manifest.js")) : [];
  rows.push([relative(join(server, "app"), p), at(p).size, new Set(t.flatMap((f) => [...at(f)])).size, t.length]);
}
rows.sort((a, b) => b[1] - a[1]); for (const r of [...rows.slice(0, 5), ...rows.slice(-4), ...rows.filter((r) => /portfolio\/page|^page|demo\/page/.test(r[0]))]) console.log("STATS page", r.join(" | "));
