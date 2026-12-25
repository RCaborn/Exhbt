// look.mts <engine> <file>: what read.ts makes of one file: its tables, its grids, and the first of the html.
import { readFileSync } from "node:fs"; import { join, resolve, basename } from "node:path";
const eng = resolve(process.argv[2]!), R = await import(join(eng, "read.ts")); const file = process.argv[3]!;
const keys = Object.keys(R).filter((k) => typeof R[k] === "function"); console.log(keys.join(" "));
const f = { name: basename(file), bytes: new Uint8Array(readFileSync(file)) };
if (file.endsWith(".docx")) { const mammoth = (await import(join(eng, "node_modules/mammoth/lib/index.js"))).default; const html = (await mammoth.convertToHtml({ buffer: Buffer.from(f.bytes) } as any)).value; const i = html.indexOf("<table"); console.log(i, html.slice(i, i + 700)); console.log(JSON.stringify(R.htmlTables(html)).slice(0, 600)); }
const got = R.readFile ? await R.readFile(f) : R.read ? await R.read(f) : null; if (got) { console.log(Object.keys(got).join(" ")); console.log("tables", got.tables?.length, "grids", got.grids?.length); for (const t of got.tables ?? []) console.log(JSON.stringify(t).slice(0, 500)); for (const g of got.grids ?? []) console.log("GRID", g.name, JSON.stringify(g.cells).slice(0, 400)); console.log(String(got.text ?? "").length, JSON.stringify(got.problems ?? got.notes ?? "")); }
