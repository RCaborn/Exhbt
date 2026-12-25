// real.mts <engine>: a table the engine finds in the typed report, one cell to a line or with gaps between its columns, becomes a real table in mdt/, as it would stand in the student's own Word file.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs"; import { join, resolve } from "node:path";
const eng = resolve(process.argv[2]!), R = await import(join(eng, "read.ts")), C = "/tmp/claude-0/s/707838359436/scratchpad/night/graphs/cover/fmt/"; let real = 0, left: string[] = [];
for (const d of readdirSync(C + "md").sort()) { const p = `${C}md/${d}/report.md`; if (!existsSync(p)) continue; let L = readFileSync(p, "utf8").split("\n"); const got = await R.readFile({ name: "report.md", bytes: new Uint8Array(readFileSync(p)) });
  const esc = (r: string[]) => `| ${r.map((c) => String(c).replace(/\|/g, "/")).join(" | ")} |`, squash = (s: string) => s.replace(/\s+/g, " ").trim();
  for (const t of got.tables ?? []) { if (t.from?.kind !== "doc-table") continue; const cells = [...t.head, ...t.rows.flat()].map((c: string) => squash(String(c))), w = t.head.length; let done = false;
    if (L.some((l) => /^\s*\|/.test(l) && squash(l).includes(cells[w]!))) continue; // it is a real one already
    const at: number[] = [], words: string[] = []; L.forEach((l, i) => { if (l.trim()) { at.push(i); words.push(squash(l)); } });
    const full = cells.filter(Boolean); for (let i = 0; i + full.length <= words.length && !done; i++) if (full.every((c, k) => words[i + k] === c)) { L = [...L.slice(0, at[i]!), "", esc(t.head), `|${"---|".repeat(w)}`, ...t.rows.map((r: string[]) => esc(r)), "", ...L.slice(at[i + full.length - 1]! + 1)]; done = true; }
    if (!done) { const flat = t.rows.map((r: string[]) => squash(r.join(" "))), hd = squash(t.head.join(" ")), i = L.findIndex((l, k) => squash(l) === flat[0] && flat.every((f: string, j: number) => squash(L[k + j] ?? "") === f)); if (i > 0) { const h = squash(L[i - 1]!) === hd ? i - 1 : i; L = [...L.slice(0, h), "", esc(t.head), `|${"---|".repeat(w)}`, ...t.rows.map((r: string[]) => esc(r)), "", ...L.slice(i + flat.length)]; done = true; } }
    if (done) real++; else left.push(`${d.slice(0, 3)} ${t.from.part}`); }
  mkdirSync(`${C}mdt/${d}`, { recursive: true }); writeFileSync(`${C}mdt/${d}/report.md`, L.join("\n")); }
console.log(real, "made real; not found again:", left.join(", "));
