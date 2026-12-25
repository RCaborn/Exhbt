/**
 * Every project of a folder, from the model's answer to the pictures, by any engine folder:
 *
 *   tsx run8.mts <engine folder> <answers.json> <samples folder>[,<another>] <out folder> [ids] [--no-pictures] [--looks=<file>]
 *
 * answers.json maps a project's number to the model's answer, or to [first answer, answer to the follow-up]. For each project it writes NN.txt (what a reader
 * sees, what is asked, what was left out and why), and NN.again.txt and NN.look.txt where something should go back to the model. Each graph is NN-plain or
 * NN-deep: .png at laptop width, -phone, -tile, -dark and -dark-phone (the look "night2"). index.html holds every graph to press, and table.txt a line for each.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pictures } from "./page8.mts";

const args = process.argv.slice(2).filter((a) => !a.startsWith("--")), still = process.argv.includes("--no-pictures"), [engine, answersFile, folders, to, only] = args;
if (!engine || !answersFile || !folders || !to) { console.log("tsx run8.mts <engine folder> <answers.json> <samples folder>[,<another>] <out folder> [ids] [--no-pictures] [--looks=<file>]"); process.exit(1); }
const from8 = resolve(engine), { speak } = await import(join(from8, "draw/index.ts")), { askAgain, graphOf, lookAt, planOf } = await import(join(from8, "graph5.ts")), { figure } = await import(join(from8, "draw/figure.ts")), { fill } = await import(join(from8, "draw/text.ts")), { dirs, filesOf, nameOf } = await import(join(from8, "run-samples.mts"));
const looksFile = process.argv.find((a) => a.startsWith("--looks="))?.slice(8), looks = looksFile ? JSON.parse(readFileSync(resolve(looksFile), "utf8")) : null, answers = JSON.parse(readFileSync(resolve(answersFile), "utf8")), out = resolve(to), ids = (only ?? "").split(",").filter(Boolean); mkdirSync(out, { recursive: true });

const plain = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
function read(g: any): string[] {
  const { html } = figure(g, [720]), part = (re: RegExp) => [...html.matchAll(re)].map((m) => plain(m[1]!)).filter(Boolean);
  return [`  title: ${part(/<h3[^>]*>(.*?)<\/h3>/gs).join(" ")}`, ...part(/<p class="gx-each">(.*?)<\/p>/gs).map((t) => `  marks: ${t}`), `  on it: ${part(/<text[^>]*>(.*?)<\/text>/gs).join(" | ")}`, ...part(/<h4>(.*?)<\/h4>/gs).map((t) => `  small: ${t}`), ...part(/<figcaption[^>]*>(.*?)<details/gs).map((t) => `  under: ${t}`), ...part(/<li>(.*?)<\/li>/gs).map((t) => `  press: ${t}`), `  spoken: ${speak(g)}`];
}
const graphs: Record<string, any> = {}, table: string[] = [];
for (const from of folders.split(",").map((f) => resolve(f))) for (const dir of dirs(from)) {
  const nn = nameOf(dir); if (ids.length && !ids.includes(nn)) continue;
  const given = answers[nn], [first, second] = Array.isArray(given) ? given : [given], { system, user, paper } = await planOf(filesOf(dir, from)); paper.looks = true;
  const more = first === undefined ? null : askAgain(first, paper), d = graphOf(paper.m, paper, first, second, looks?.[nn]), look = first === undefined ? null : lookAt(paper, first, second);
  if (look) writeFileSync(join(out, `${nn}.look.txt`), `===== SYSTEM =====\n${look.system}\n\n===== USER =====\n${look.user}\n`); if (more) writeFileSync(join(out, `${nn}.again.txt`), `===== SYSTEM =====\n${system}\n\n===== USER =====\n${user}\n\n===== ASSISTANT =====\n${typeof first === "string" ? first : JSON.stringify(first)}\n\n===== USER =====\n${more}\n`);
  if (d.plain) graphs[`${nn}-plain`] = d.plain; if (d.every) graphs[`${nn}-deep`] = d.every; const shown = d.show === "none" ? undefined : d[d.show], notes = shown?.recipe.notes ?? [];
  writeFileSync(join(out, `${nn}.txt`), [`${dir}`, `Shown first: ${d.show}${shown ? `, ${shown.recipe.form}` : ""}`, "", ...(d.plain ? ["The rows", ...read(d.plain), ""] : []), ...(d.every ? ["Every reading, or a form of its own", ...read(d.every), ""] : []), `Offered: ${paper.offers?.length ? "" : "nothing"}`, ...(paper.offers ?? []).map((o: any) => `  ${o.id} ${o.form} of ${o.table}: ${o.says}`), "", `Asked: ${d.questions.length ? "" : "nothing"}`, ...d.questions.map((q: string) => `  ${q}`), "", ...(d.marked ? [`Marked for the person: ${d.marked.join("; ")}`, ""] : []), `Left out: ${notes.length ? "" : "nothing"}`, ...notes.map((n: string) => `  ${n}`), "", more ? `The first answer ${second === undefined ? "should go" : "went"} back: ${more}` : "The first answer stands.", "", "Misses", ...d.misses.map((m: any) => `  ${m.id}: ${m.what}`), ""].join("\n"));
  table.push(`${nn} | ${d.show} | ${shown ? `${shown.recipe.form}${shown.recipe.small ? `, ${shown.recipe.small}` : ""} | ${fill(shown.recipe.title, shown.recipe)}` : "- | -"} | ${more ? (second === undefined ? "goes back" : "went back") : "stands"} | asks ${d.questions.length}`); console.log(table.at(-1));
}
writeFileSync(join(out, "table.txt"), `${table.join("\n")}\n`); if (Object.keys(graphs).length) writeFileSync(join(out, "pictures.txt"), `${(await pictures(engine, graphs, out, { still, title: "Every project, by its answer" })).join("\n")}\n`);
