/**
 * Puts model answers through the engine: `tsx judge-picks.mts <answers.json> [outdir] [samples folder]`.
 * Prints what a reader would see. With an outdir it writes NN.outcome.json there, a page of every graph at
 * 720 and 340 px as show/<set>.html, and its pictures as show/<set>-NN.png and show/<set>-NN-phone.png.
 * <set> is the answers file's own name. With OLD=1 the answers were made against the cards of try 1 and
 * try 2, so each id in them is turned into the one the same number has today (test/shown.ts).
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { choose, readAll, settle } from "./index";
import { fill } from "./draw/text";
import type { Checked } from "./draw/index";
import { asShown } from "./test/shown";
import { dirs, filesOf, nameOf, SAMPLES } from "./run-samples.mts";

const file = process.argv[2]!,
  answers = JSON.parse(readFileSync(file, "utf8")) as Record<string, any>,
  out = process.argv[3],
  from = resolve(process.argv[4] ?? SAMPLES);
if (out) mkdirSync(out, { recursive: true });
const old = process.env.OLD === "1";
const graphs: Record<string, Checked> = {};
for (const nn of Object.keys(answers).sort()) {
  const dir = dirs(from).find((d) => nameOf(d) === nn || d === nn);
  if (!dir) {
    console.log(`\n${nn} has no folder in ${from}`);
    continue;
  }
  const m = settle(await readAll(filesOf(dir, from))),
    pick = old ? asShown(nn, m, answers[nn]) : answers[nn],
    o = choose(m, pick),
    r = o.graph?.recipe;
  const say = (id: string) => {
    const f = m.facts.find((q) => q.id === id),
      s = m.sid(id);
    return f ? `${id} ${f.text}: ${f.words}` : s ? `${id} ${s.text}: ${s.quote.slice(0, 80)}` : id;
  };
  console.log(`\n${nn} ${o.origin.toUpperCase()}  ${r?.form ?? "no graph"}  table ${r?.table} x ${r?.x} y ${JSON.stringify(r?.y)} by ${r?.by}`);
  console.log(
    `   MODEL  form ${pick.form} table ${pick.table} x "${pick.x}" y ${JSON.stringify(pick.y)} by "${pick.by}" mark ${say(String(pick.mark))} also ${JSON.stringify(pick.also)}`,
  );
  console.log(
    `          title "${pick.title}" note "${pick.note}" line "${pick.line ?? ""}"\n          tested "${pick.tested}" names ${JSON.stringify(pick.names)}`,
  );
  if (r)
    console.log(
      `   PAGE   title "${fill(r.title, r)}"\n          mark ${r.mark ? say(r.mark) : "-"} | note "${fill(r.note ?? "", r)}"${r.unclear ? " | could be chance" : ""} | line "${r.guide?.name ?? ""}"\n          tested "${r.tested ?? ""}" | names ${JSON.stringify(r.names)}`,
    );
  if (o.misses.length) console.log(`   MISSES ${JSON.stringify(o.misses)}`);
  if (o.questions?.length) console.log(`   ASKS   ${JSON.stringify(o.questions)}`);
  if (out)
    writeFileSync(
      join(out, `${nn}.outcome.json`),
      JSON.stringify(
        { origin: o.origin, misses: o.misses, questions: o.questions, unsure: o.unsure ?? false, recipe: r ?? null, data: o.graph?.data ?? null },
        null,
        1,
      ),
    );
  if (o.graph) graphs[nn] = o.graph;
}
if (out && Object.keys(graphs).length) {
  const show = join(SAMPLES, "../show"),
    set = basename(file).replace(/\.json$/, ""),
    page = join(show, `${set}.html`);
  const { writePage } = await import("../show/make/page.ts");
  writePage(graphs, page, `${Object.keys(graphs).length} projects, from the model's answers`);
  console.log(execFileSync("node", [join(show, "make/shoot.cjs"), "", "", show, page, `${set}-`], { encoding: "utf8", timeout: 300_000 }));
}
