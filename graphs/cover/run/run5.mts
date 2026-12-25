/**
 * Every project of a folder, from the model's answer to the pictures:
 *
 *   tsx run5.mts <answers.json> <samples folder>[,<another>] <out folder> [ids]
 *
 * answers.json maps a project's number to the model's answer, or to [first answer, answer to the follow-up].
 * For each project it writes NN-plain.png and NN-deep.png at laptop width, the same with -phone, NN.txt (what a
 * reader sees, what is asked, what was left out and why) and, when the first answer should go back, NN.again.txt with
 * the follow-up. index.html holds every graph to press and drag, and table.txt a line for each project.
 * `--no-pictures` stops before the browser. `--looks=<file>` maps a project's number to the second look's answer; without
 * it, NN.look.txt holds what the look is to be sent, and the title waits for it.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Checked } from "../engine/draw";
import { figure } from "../engine/draw/figure";
import { fill } from "../engine/draw/text";
import { askAgain, graphOf, lookAt, planOf } from "../engine/graph5";
import { dirs, filesOf, nameOf } from "../engine/run-samples.mts";
import { writePage } from "./join/make/page";

const args = process.argv.slice(2).filter((a) => !a.startsWith("--")), still = process.argv.includes("--no-pictures"), [answersFile, folders, to, only] = args;
if (!answersFile || !folders || !to) { console.log("tsx run5.mts <answers.json> <samples folder>[,<another>] <out folder> [ids] [--no-pictures]"); process.exit(1); }
const looksFile = process.argv.find((a) => a.startsWith("--looks="))?.slice(8), looks = looksFile ? (JSON.parse(readFileSync(resolve(looksFile), "utf8")) as Record<string, unknown>) : null;
const HERE = new URL("./", import.meta.url).pathname, out = resolve(to), ids = (only ?? "").split(",").filter(Boolean), answers = JSON.parse(readFileSync(resolve(answersFile), "utf8")) as Record<string, unknown>;
mkdirSync(out, { recursive: true });

const plainText = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
/** What a reader sees at laptop width, in the order they meet it, and what waits behind the press. */
function read(g: Checked): string[] {
  const { html } = figure(g, [720]), part = (re: RegExp) => [...html.matchAll(re)].map((m) => plainText(m[1]!)).filter(Boolean), words = part(/<text[^>]*>(.*?)<\/text>/gs);
  return [`  title: ${part(/<h3[^>]*>(.*?)<\/h3>/gs).join(" ")}`, ...part(/<p class="gx-each">(.*?)<\/p>/gs).map((t) => `  marks: ${t}`), `  on it: ${words.join(" | ")}`, ...part(/<h4>(.*?)<\/h4>/gs).map((t) => `  small: ${t}`), ...part(/<figcaption[^>]*>(.*?)<details/gs).map((t) => `  under: ${t}`), ...part(/<li>(.*?)<\/li>/gs).map((t) => `  press: ${t}`)];
}

const graphs: Record<string, Checked> = {}, table: string[] = [];
for (const from of folders.split(",").map((f) => resolve(f))) for (const dir of dirs(from)) {
  const nn = nameOf(dir); if (ids.length && !ids.includes(nn)) continue;
  const given = answers[nn], [first, second] = Array.isArray(given) ? given : [given], t0 = performance.now(), { system, user, paper } = await planOf(filesOf(dir, from)), t1 = performance.now(); paper.looks = true;
  const more = first === undefined ? null : askAgain(first, paper), t2 = performance.now(), d = graphOf(paper.m, paper, first, second, looks?.[nn]), t3 = performance.now();
  const look = first === undefined ? null : lookAt(paper, first, second); if (look) writeFileSync(join(out, `${nn}.look.txt`), `===== SYSTEM =====\n${look.system}\n\n===== USER =====\n${look.user}\n`);
  if (d.plain) graphs[`${nn}-plain`] = d.plain; if (d.every) graphs[`${nn}-deep`] = d.every;
  if (more) writeFileSync(join(out, `${nn}.again.txt`), `===== SYSTEM =====\n${system}\n\n===== USER =====\n${user}\n\n===== ASSISTANT =====\n${typeof first === "string" ? first : JSON.stringify(first)}\n\n===== USER =====\n${more}\n`);
  const shown = d.show === "none" ? undefined : d[d.show], notes = shown?.recipe.notes ?? [], b = d.behind;
  writeFileSync(join(out, `${nn}.txt`), [
    `${dir}`, `Shown first: ${d.show}`, `Read in ${Math.round(t1 - t0)} ms, checked and drawn in ${Math.round(t3 - t2)} ms`, "",
    ...(d.plain ? ["The rows", ...read(d.plain), ""] : []), ...(d.every ? ["Every reading", ...read(d.every), ""] : []),
    `Asked: ${d.questions.length ? "" : "nothing"}`, ...d.questions.map((q) => `  ${q}`), "",
    ...(d.marked ? [`Marked for the person: ${d.marked.join("; ")}`, ""] : []),
    `Left out: ${notes.length ? "" : "nothing"}`, ...notes.map((n) => `  ${n}`), "",
    ...(b ? [`Behind: ${b.table}, ${b.y.join(" and ")}, ${b.stat}, ${b.hit} of ${b.of} numbers from ${b.n} readings, sure ${b.sure.toFixed(1)}${b.miss ? ", one doesn't come back" : ""}`, ""] : []),
    more ? (second === undefined ? `The first answer should go back: ${more}` : `The first answer went back: ${more}`) : "The first answer stands.", "", "Misses", ...d.misses.map((m) => `  ${m.id}: ${m.what}`), "",
  ].join("\n"));
  table.push(`${nn} | ${d.show} | ${shown ? `${shown.recipe.form}${shown.recipe.small ? `, ${shown.recipe.small}` : ""} | ${fill(shown.recipe.title, shown.recipe)}` : "- | -"} | ${more ? (second === undefined ? "goes back" : "went back") : "stands"} | asks ${d.questions.length}`); console.log(table.at(-1));
}
writeFileSync(join(out, "table.txt"), `${table.join("\n")}\n`);
if (Object.keys(graphs).length) {
  writePage(graphs, join(out, "index.html"), "Every project, by its answer");
  if (!still) {
    // One browser, closed when it is done. It says what clashes, what is cut off and how many words are in view.
    const shoot = [`${HERE}../show/make/shoot.cjs`].find((f) => existsSync(f)); const said = execFileSync("node", [shoot!, "", "", out, join(out, "index.html"), ""], { encoding: "utf8", timeout: 900_000, maxBuffer: 1 << 26 }); writeFileSync(join(out, "pictures.txt"), said);
    for (const l of said.split("\n")) { const n = Number(/ (\d+) words/.exec(l)?.[1] ?? 0); if (/ERROR|CLASH|OUT |OVER |SMALL|ON MARK/.test(l) || n > 40 && !/-phone/.test(l)) console.log(l); }
  }
}
