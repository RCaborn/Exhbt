import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
const side = process.argv[2], B = "http://localhost:3100"; mkdirSync(`/tmp/pages/${side}`, { recursive: true });
let bytes = 0; const seen = new Set();
for (const f of JSON.parse(readFileSync("/tmp/fixtures.json", "utf8"))) {
  const r = await fetch(B + "/dev/portfolio-parity", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(f) });
  if (r.status !== 200) { console.log("DB|", side, f.username, r.status, (await r.text()).slice(0, 200)); process.exit(1); }
  const p = await fetch(`${B}/p/${f.username}/northfield`, { headers: { "user-agent": "Mozilla/5.0 Chrome/143.0.0.0 Safari/537.36" } });
  const html = await p.text(); if (p.status !== 200) console.log("DB|", side, f.username, "answered", p.status);
  writeFileSync(`/tmp/pages/${side}/${f.username}.html`, html);
  for (const [, s] of html.matchAll(/<script[^>]+src="([^"]+)"/g)) seen.add(s);
}
for (const s of seen) bytes += (await (await fetch(B + s)).arrayBuffer()).byteLength;
console.log(`DB| ${side}: scripts the pages name: ${seen.size}, ${bytes} bytes before compression`);
