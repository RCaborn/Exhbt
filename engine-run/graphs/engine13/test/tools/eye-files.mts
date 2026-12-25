/**
 * The last look at a project's graphs, as files: what Haiku is asked, with the pictures it is shown, and afterwards what its answer leads to.
 *
 *   tsx test/tools/eye-files.mts ask  <engine folder> <samples folder> <plans.json> <out folder> [id,id …]
 *   tsx test/tools/eye-files.mts take <engine folder> <samples folder> <plans.json> <out folder> [id,id …]
 *
 * The samples folder holds one folder of files for each project, named by its number. plans.json holds the plans by that number, or one plan alone.
 * Plans may be answers to an older question: they are read in the newest shape.
 * "ask" writes for each project <out>/eye/<id>/question.txt (the instructions, then the message, with the file name of each picture where it goes), A.png to
 * D.png at 720 px, and list.json (what each picture is). A project whose plan can't be drawn gets <out>/again/<id>.txt, the whole second try: the
 * question, the first answer and the one reason, in order. A plan of the kind "none" gets nothing.
 * "take" reads <out>/eye/<id>/answer.json, which holds Haiku's answer in the shape of EyeSchema, and writes shown.png or none.txt, and says what was taken off.
 *
 * One browser, closed at the end. PLAYWRIGHT, CHROMIUM and FONTS name other places than the ones this was written with.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const HOME = "/tmp/claude-0/s/707838359436/scratchpad/viz/kit/fonts",
  FONTS = process.env.FONTS ?? HOME,
  PLAYWRIGHT = process.env.PLAYWRIGHT ?? "/home/user/Exhbt/.claude/worktrees/viz/node_modules/playwright-core",
  CHROMIUM = process.env.CHROMIUM ?? "/opt/pw-browsers/chromium";
const [mode, engine, samples, plansAt, to, only] = process.argv.slice(2);
if (!only && !to) throw new Error("tsx eye-files.mts ask|take <engine folder> <samples folder> <plans.json> <out folder> [ids]");
const load = (f: string): Promise<any> => import(join(resolve(engine!), f)),
  { askedGraph, candidates, chosen, eyeAsk, EyeSchema } = await load("eye.ts"),
  { planOf } = await load("graph5.ts"),
  { ASKED_RULES, askedAgain } = await load("asked.ts"),
  { askedPaper } = await load("asked-paper.ts"),
  { newer } = await load("test/tools/older.ts"),
  { figure } = await load("draw/figure.ts"),
  { GRAPH_CSS } = await load("draw/css.ts"),
  { dirs, filesOf, nameOf } = await load("run-samples.mts");

/** The page a picture is taken of: the engine's own rules in the light look, with the site's two typefaces. */
const face = (family: string, file: string, weight: string) =>
  `@font-face{font-family:${family};src:url(data:font/woff2;base64,${readFileSync(join(FONTS, file)).toString("base64")}) format("woff2");font-weight:${weight}}`;
const LOOK =
  "--g-ground:#fff;--g-ink:#0e0f12;--g-muted:#3e4044;--g-faint:#6f7278;--g-grid:#e5e6e8;--g-strong:#00755d;--g-soft:#2fc797;--g-quiet:#a4a8ae;--g-font:Inter,sans-serif;--g-font-figures:Bricolage,Inter,sans-serif";
const css = [
  face("Inter", "inter-latin-400-normal.woff2", "400"),
  face("Inter", "inter-latin-500-normal.woff2", "500"),
  face("Inter", "inter-latin-600-normal.woff2", "600"),
  face("Bricolage", "bricolage-opsz.woff2", "200 800"),
  `:root{${LOOK}}*{box-sizing:border-box}body{margin:0;background:#fff;-webkit-font-smoothing:antialiased;font:400 16px/1.4 Inter,sans-serif;color:#0e0f12}main{width:720px;padding:12px}`,
  GRAPH_CSS,
].join("\n");
const { chromium } = createRequire(import.meta.url)(PLAYWRIGHT),
  browser = await chromium.launch({ executablePath: CHROMIUM });
const page = await browser.newPage({ viewport: { width: 720, height: 900 } });
// A page is slow to come where many programs share the machine.
page.setDefaultTimeout(180_000);
/** One finished graph as a PNG, 720 px wide, as a reader first sees it. */
async function photo(g: unknown, file: string): Promise<void> {
  await page.setContent(`<!doctype html><style>${css}</style><main>${figure(g, [696], { id: "eye" }).html}</main>`);
  await page.evaluate(() => Promise.all(["400 15px Inter", "600 15px Inter", "600 30px Bricolage"].map((f) => document.fonts.load(f))));
  await (await page.$("main"))!.screenshot({ path: file });
}

const plans = JSON.parse(readFileSync(resolve(plansAt!), "utf8")),
  ids = (only ?? "").split(/[,\s]+/).filter(Boolean),
  tally: Record<string, number> = {};
const count = (what: string) => (tally[what] = (tally[what] ?? 0) + 1);
try {
  for (const dir of dirs(resolve(samples!))) {
    const id = nameOf(dir),
      first = plans.finding ? plans : plans[id],
      plan = first && newer(first);
    if (plan?.kind === "none") {
      count("none asked for");
      continue;
    }
    if (!plan || (ids.length && !ids.includes(id))) continue;
    const at = join(resolve(to!), "eye", id),
      { paper } = await planOf(filesOf(dir, resolve(samples!))),
      // The question again with the first answer as it was given, and why it came to nothing. No project's number is in it.
      again = (cant: string) => {
        const { id: _, ...answer } = first;
        mkdirSync(join(resolve(to!), "again"), { recursive: true });
        writeFileSync(
          join(resolve(to!), "again", `${id}.txt`),
          [ASKED_RULES, askedPaper(paper.m), `Your answer:\n${JSON.stringify(answer, null, 1)}`, askedAgain(cant)].join("\n\n"),
        );
      },
      asked = await askedGraph(paper.m, paper, plan),
      list = candidates(paper.m, paper, plan, asked);
    if (list.length) mkdirSync(at, { recursive: true });
    else {
      if (mode === "ask") again(asked.cant ?? "Nothing was drawn.");
      console.log(`${id}: can't: ${asked.cant}`);
      count("can't");
      continue;
    }
    if (mode === "ask") {
      const ask = eyeAsk(plan, paper, list);
      writeFileSync(
        join(at, "question.txt"),
        [ask.system, ...ask.parts.map((p: any) => p.text ?? `[the picture is in the file ${p.picture}.png, beside this one]`)].join("\n\n"),
      );
      for (const c of list) await photo(c.g, join(at, `${c.letter}.png`));
      writeFileSync(
        join(at, "list.json"),
        JSON.stringify(
          list.map((c: any) => ({ letter: c.letter, from: c.from, form: c.g.recipe.form, set: c.g.recipe.set?.shape ?? c.g.recipe.small ?? "" })),
          null,
          1,
        ),
      );
      console.log(`${id}: ${list.map((c: any) => `${c.letter} ${c.from} (${c.g.recipe.set?.shape ?? c.g.recipe.form})`).join(", ")}`);
      count(`${list.length} pictures`);
    } else {
      const took = chosen(list, EyeSchema.parse(JSON.parse(readFileSync(join(at, "answer.json"), "utf8"))));
      if ("cant" in took) {
        writeFileSync(join(at, "none.txt"), `${took.cant}\n`);
        again(took.cant);
      } else await photo(took.g, join(at, "shown.png"));
      console.log(`${id}: ${"cant" in took ? `none. ${took.cant}` : `${took.letter}${took.off.length ? `, without: ${took.off.join(" | ")}` : ""}`}`);
      count("cant" in took ? "none" : took.off.length ? "shown without a line" : "shown");
    }
  }
} finally {
  await browser.close();
}
console.log(JSON.stringify(tally));
