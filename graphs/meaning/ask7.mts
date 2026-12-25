/**
 * What the model is sent for each known project, with round seven's prompt:
 *
 *   tsx ask7.mts <out folder> [ids or sets] [--engine=engine5q]
 *
 * An id is a set's letter and the project's number, "b04" or "e208", as in the strangers' answers; a set is the letter alone:
 * a = the fair set, b = the 48, c = 81 to 104, d = 105 to 116, e = the 35 made for the cover test. Writes <id>.prompt.txt:
 * the system part, then "===== USER =====", then the message. A truth.json is never read, and fresh7 is never opened.
 * A project that is in two sets is written once, under the later letter, since nothing in its prompt differs.
 * It also writes batches.json: { folder, batches } in threes, the args for plans7.js.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2), [to, only] = args.filter((a) => !a.startsWith("--")), engine = args.find((a) => a.startsWith("--engine="))?.slice(9) ?? "engine5q"; if (!to) { console.log("tsx ask7.mts <out folder> [ids or sets] [--engine=engine5q]"); process.exit(1); }
const HERE = dirname(fileURLToPath(import.meta.url)), E = resolve(HERE, "..", engine), { known } = await import(join(E, "test/known.mts"));
const out = resolve(to); mkdirSync(out, { recursive: true }); const seen = new Map<string, { id: string; system: string; user: string; paper: { m: { problems: string[] }; cut: string[] } }>();
for await (const k of known((only ?? "").split(",").filter(Boolean))) seen.set(join(k.from, k.dir), k);
const ids: string[] = []; for (const { id, system, user, paper } of seen.values()) {
  writeFileSync(join(out, `${id}.prompt.txt`), `===== SYSTEM =====\n${system}\n\n===== USER =====\n${user}\n`); ids.push(id);
  console.log(`${id} about ${Math.ceil((system.length + user.length) / 4)} tokens${[...paper.m.problems, ...paper.cut].map((s: string) => ` | ${s}`).join("")}`);
}
const batches = Array.from({ length: Math.ceil(ids.length / 3) }, (_, i) => ids.slice(i * 3, i * 3 + 3)); writeFileSync(join(out, "batches.json"), JSON.stringify({ folder: out, batches })); console.log(`${ids.length} prompts, ${batches.length} batches`);
