/**
 * Copies the graph engine, forms and all, into the app: `node port8.mjs <worktree> [--force] [--dry] [--all]`.
 * The engine is the folder ENGINE names, beside this file (`ENGINE=engine13 node port8.mjs <worktree>`).
 *
 *   engine/*.ts          -> lib/graphs/            what index.ts reaches, and no more
 *   engine/forms/**      -> lib/graphs/forms/      one.ts fetches one form's code at a time; all.ts has every one, for a server
 *   engine/draw/*.ts     -> components/graphs/draw/
 *   engine/test/*.mts    -> e2e/graphs-*.spec.ts
 *   engine/test/*.ts     -> e2e/fixtures/graphs/cases/   the made-up projects and answers those tests share
 *   samples, test/files  -> e2e/fixtures/graphs/
 *
 * An engine file arrives as it is, in the engine's own formatting, but for the line of an import that points across the two folders.
 * Every other difference is one the site makes necessary and is listed in PLACES. There is no list of mends: a mend goes into the engine.
 *
 * It says what differs from the last run. All or nothing: a file that doesn't parse, or an import that leads nowhere, stops it before
 * anything is written. A copied file someone edited by hand in the worktree stops it too, unless --force is given.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const HERE = dirname(fileURLToPath(import.meta.url)), FROM = join(HERE, process.env.ENGINE ?? "no-engine-named"), LAST = join(HERE, process.env.LAST ?? "port-last8"), OLD = join(HERE, "port-last-v");
const to = process.argv[2], force = process.argv.includes("--force");
if (!to || !existsSync(join(to, "tsconfig.json"))) { console.error("Which worktree? ENGINE=<folder> node port8.mjs <worktree>"); process.exit(2); }
const ts = createRequire(join(to, "package.json"))("typescript");
const prettier = createRequire(join(HERE, "fmt/node_modules/"))("prettier");
const wrong = [];

/** What the site has already, and what it does not have yet. The first is read from there; the second has a file of the site's own in its place, written here. */
const PLACES = {
  // 1. lib/figures/office.ts opens a zip somebody else made, for the whole site, and it is one of the guarded files: the site has one such reader.
  "capped.ts": { from: "@/lib/figures/office" },
  // 2. The tests' files stand in e2e/fixtures/graphs, zipped where they are large.
  "test/where.ts": {
    text: `import { join } from "node:path";
import { FIXTURES } from "@/e2e/graphs";

/** Where the tests' own files stand in the site. The engine has its own copy of this file. */
export const SETS = ["samples", "more"].map((d) => join(FIXTURES, d));
export const SMALL = join(FIXTURES, "small");
export const KEPT = FIXTURES;
export const TEN = join(FIXTURES, "ten");
export const ANSWERS = [join(FIXTURES, "haiku-answers.json"), join(FIXTURES, "haiku-answers-2.json")] as const;
export const DRAW = join(process.cwd(), "components/graphs/draw");
export const FORMS = join(process.cwd(), "lib/graphs/forms");
export const PDFS = join(FIXTURES, "pdf");
export const OWN = join(FIXTURES, "own.json");
/** Small PDFs with a graph or two each, and the numbers they were drawn from. */
export const DRAWN = join(FIXTURES, "drawn");
/** The code that reads graphs drawn in a PDF. */
export const READER = join(process.cwd(), "lib/graphs/drawn");
/** Reports whose graphs are redrawn in their own shape. */
export const SHAPED = join(FIXTURES, "shapes");
/** Pictures of graphs, each with the numbers it was drawn from. */
export const PICTURED = join(FIXTURES, "pictures");
/** Finished graphs of many kinds, for the tests of "How it was done". */
export const STAGED = join(FIXTURES, "stages-graphs.json.gz");
/** The rules a plan is asked for by, as they were tried. */
export const RULES = join(FIXTURES, "asked-rules.txt");
/** The answers those rules were given stay with the engine. */
export const TRIED = join(FIXTURES, "asked-rules-tried.txt");
`,
  },
  // 3. Each graph of a form's own test also goes through the server's check, the plain chart and the table behind the press.
  "test/kept.ts": { from: "@/e2e/graphs-own" },
  // 4. A failed check is Playwright's to count.
  "test/ok.ts": { from: "@/e2e/graphs" },
};

/** Titles for the specs, by the engine's test file. One not listed here comes across under its own name. */
const TITLES = {
  answers: "a model's answer: right ones pass as they are, wrong ones are put right or refused",
  "draw-all": "every sample's graph with no model parses, fills its slots and draws",
  facts: "the numbers worked out in Python for each sample are among the facts",
  haiku: "the answers Claude Haiku gave to the twelve samples say what they should",
  hostile: "files that are empty of numbers, too big or trying something",
  small: "small projects that were each got wrong once",
  round3: "tables of a few rows, wide tables and surveys: what each draws, and which titles it keeps",
  round3b: "the glass, clear places for words, a title that says nothing changed, and one way to print a temperature",
  printed: "every number a graph prints is worked out again from its rows",
  sceptic: "fifty-six made-up projects: true titles are kept and false ones are refused",
  "round4-read": "nothing a student wrote is lost without a word, and each page says what one mark is",
  "round4-say": "what is said and what is picked out: names, marks, notes, limits and labels",
  "round4-join": "fifty-two made-up projects: what each page counts, what is written large, and which titles stand",
  "round4-judge": "what the round-four judges found, held for good",
  "round4-last": "the last mends of round four",
  "round5-paper": "the paper: what is read from each kind of file and what the model is sent",
  "round5-copied": "a copied number is found in the source or refused, and swaps are caught",
  "round5-held": "a wrong name, unit, sign or limit never stands beside a right number",
  "round5-plain": "the graph of the copied rows: every number and word on it comes from somewhere",
  "round5-behind": "the search for the readings behind the copied numbers, and what it must not find",
  "round5-every": "the graph of every reading agrees with the numbers the student wrote",
  "round5-graph": "from the answer to the graph, whole",
  "round5-drawn": "what the drawing shows for each kind of row",
  "round5-titles": "which titles stand, are mended or are asked about",
  "round5-told": "what is left out is told",
  "round5-word": "words that say more than the test did",
  "round5-prove": "a title's claim is worked out from the rows",
  "round5-throws": "rubbish in never throws",
  "round5-mends": "the first judges' mends, held for good",
  "round5-judged": "the fair test's mends, held for good",
  "round5-judged2": "the sealed test's mends, held for good",
  "round5-fair": "twelve unseen projects' faults, held for good",
  "round5-seen": "what a reader sees of a rating, an average and a tick",
  "round5-look": "the second look: what it mends, and what it can't let in",
  "round5-tables": "tallies, tables on their side, rates and several tables on a sheet",
  "round5-times": "lengths of time, times of day, dates and bands",
  "round5-runs": "the whole run is drawn where two of its points were copied, and nothing is drawn by luck",
  "round5-splits": "every reading either side of a line somebody named, and no line nobody did",
  "round6-left": "a worked-out number stands on the picture, a doubt is said once, and marks go by their shape",
  "round6-tiles": "a graph in a tile: rows, circles and names in the height it is given",
  "round6-together": "a whole table on one line, as text pasted out of a PDF often is",
  means: "what a line may join, and what a finished picture has to say",
  names: "what a graph's scales, keys and marks are called, and the numbers a table has that an answer left out",
  averages: "averages with a spread: what the range is, drawn and said",
  whole: "a whole split into its parts, drawn whole and said the same everywhere",
  preamble: "a file that opens with notes: the headings are found and the notes are kept",
  offers: "what a table is offered as, and an offer taken up",
  files: "files from Office, SPSS, Stata, R, MATLAB, old Excel, OpenDocument and JSON, whole, cut short and lied about",
  "forms-one": "a page fetches the code of one form and no other",
  "places-sets": "every map's places: how many, where, and by which names",
  "round8-drawn": "the known kinds of row are still drawn as they were",
  "round9-main": "what the main review of round nine found, held for good",
  "left-far": "what a write-up says was left out is found in the file by its value",
  "round6-review": "162 small made-up projects: 35 faults found with them stay mended",
};
/** A test with no title of its own here goes by the first sentence it opens with. */
const FIRST = (lead) => { const t = lead.replace(/^\/\*\*|\*\/$/g, "").replace(/\s*\n\s*\*?\s*/g, " ").trim(), one = /^.{12,150}?[.:](?=\s|$)/.exec(t)?.[0].slice(0, -1); return one && !/["\\`$]/.test(one) ? one[0].toLowerCase() + one.slice(1) : one ? one.replace(/["\\`$]/g, "'") : ""; };
/** What a new form's own test is called. */
const FORM_TITLE = (id) => `the ${id} form: what it is offered for, what it draws and says, and what it won't draw`;
/** These read every project there has ever been, most of them kept outside the app. They stay with the engine, and so does the one that reads the rules' own text file. */
const STAY = new Set(["known", "known-means", "show-known", "round5-sent", "doors", "r14-g-proof",
  // Five minutes of made-up answers to every small picture. The reader arrives here letter for letter, and its other three tests come with it.
  "r15-picture-read"]);
/** What a page has loaded is what these are about, so each needs a program of its own. A worker of the tests has run other specs before it, and Playwright no longer reads "@/" once a spec is under way. */
const ALONE = new Set(["forms-one"]);
const LOOSE = new Set(["round5-held", "round5-throws"]);
const SLOW = { stages: 240_000, "stages-second": 180_000, "r16-first": 240_000, "r16-shape-broken": 240_000, "r16-shape-fault": 120_000, "r15-picture-slips": 180_000, "r13-c-skyline": 120_000, "luck-second": 120_000, "luck-sums": 120_000, luckily: 120_000, "round5-runs": 180_000, "round5-splits": 180_000, hostile: 180_000, haiku: 120_000, facts: 90_000, answers: 90_000, "draw-all": 90_000, round3: 90_000, round3b: 90_000, sceptic: 120_000, printed: 240_000, "round4-read": 90_000, "round4-say": 120_000, "round4-join": 120_000, "round4-judge": 120_000, "round5-copied": 240_000, "round5-plain": 240_000, "round5-graph": 240_000, "round5-throws": 240_000, "round5-behind": 240_000, "round5-every": 240_000, "round5-titles": 180_000, "round5-tables": 240_000, "round5-times": 240_000, "round5-held": 120_000, "round5-paper": 120_000, "round5-judged": 120_000, "round5-judged2": 120_000 };

const read = (f) => readFileSync(join(FROM, f), "utf8");
const parse = (f, text) => {
  const s = ts.createSourceFile(f, text, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TS);
  if (s.parseDiagnostics.length) wrong.push(`${f} doesn't parse: ${ts.flattenDiagnosticMessageText(s.parseDiagnostics[0].messageText, " ")}`);
  return s;
};
const imports = (s) => s.statements.filter((q) => (ts.isImportDeclaration(q) || ts.isExportDeclaration(q)) && q.moduleSpecifier);

/** The engine's file an import in `f` names. */
const target = (f, spec) => { const at = join(dirname(f), spec); return existsSync(join(FROM, `${at}.ts`)) ? `${at}.ts` : `${at}/index.ts`; };
/** What a file loads only when it needs it. */
const later = (text) => [...text.matchAll(/(?<![\w.])import\("(\.[^"]+)"\)/g)].map((m) => m[1]);

/* 1. What the front doors reach. */
const files = new Map();
const reach = (f) => {
  if (files.has(f)) return;
  if (!existsSync(join(FROM, f))) { wrong.push(`${f} is imported and isn't there`); return; }
  if (PLACES[f]?.from) return;
  const text = PLACES[f]?.text ?? read(f), s = parse(f, text);
  files.set(f, text);
  for (const i of [...imports(s).map((q) => q.moduleSpecifier.text), ...later(text)]) if (i.startsWith(".")) reach(target(f, i));
};
/** What the site calls by name. The rest comes along because one of these needs it. */
const DOORS = ["index.ts", "forms/names.ts", "cant.ts", "forms/index.ts", "forms/one.ts", "forms/all.ts", "draw/index.ts", "draw/figure.ts", "draw/feel.ts", "draw/sketch.ts", "draw/css.ts",
  // A graph as the plan asks for it, the look at the finished pictures, and the picture itself.
  "asked.ts", "asked-paper.ts", "eye.ts", "snap.ts",
  // A student's own graph, read back and drawn again in its own shape.
  "first.ts", "picture/ask.ts", "picture/measure.ts",
  // "How it was done" and "Could it be luck?".
  "stages.ts", "luckily.ts", "luck-says.ts", "luck-told.ts", "luck-again.ts"];
DOORS.filter((f) => existsSync(join(FROM, f)) || !wrong.push(`${f} is a door the site uses, and the engine has no such file`)).forEach(reach);

const CASES = "e2e/fixtures/graphs/cases";
/** Where an engine file stands in the app, as an import names it. */
const placeOf = (t) => PLACES[t]?.from ? PLACES[t].from.slice(2) : t.startsWith("test/") ? `${CASES}/${t.slice(5, -3)}` : (t.startsWith("draw/") ? `components/graphs/${t}` : `lib/graphs/${t}`).replace(/\.ts$/, "").replace(/\/index$/, "");

/* 2. What a page loads. The script a reader's browser carries has no zod in it: the plain constants are in limits.ts, and recipe.ts is for the server. */
const browser = new Set();
{
  const values1 = (i) => (i.isTypeOnly || i.importClause?.isTypeOnly ? [] : (i.importClause?.namedBindings?.elements ?? i.exportClause?.elements ?? [{ name: { text: "*" } }]).filter((e) => !e.isTypeOnly));
  const go = (f, by) => {
    if (browser.has(f)) return;
    if (f === "recipe.ts") { wrong.push(`${by} is loaded by a page and takes a value from recipe.ts, which brings zod with it. Plain constants are in limits.ts`); return; }
    browser.add(f);
    const text = files.get(f);
    if (text === undefined) return;
    for (const i of imports(parse(f, text))) { if (!values1(i).length) continue; const spec = i.moduleSpecifier.text; if (!spec.startsWith(".")) wrong.push(`${f} is loaded by a page and brings "${spec}" with it`); else go(target(f, spec), f); }
    for (const q of later(text)) go(target(f, q), f);
  };
  for (const f of files.keys()) if (f.startsWith("draw/") || f === "forms/index.ts" || f === "forms/one.ts" || f === "snap.ts") go(f, "the page");
  if (browser.has("forms/all.ts")) wrong.push("a page would load forms/all.ts, which is every form at once");
}
/** The site's lint takes a function called "use" for a React hook, and refuses `a() ?? b()` standing alone. The engine is asked to put it right: nothing is rewritten here. */
for (const [f, text] of files) {
  if (/(?<![\w.$])use = \(/.test(text)) wrong.push(`${f} has a function called "use", which the site's lint takes for a React hook`);
  const see = (n) => { const e = ts.isExpressionStatement(n) ? n.expression : null; if (e && ((ts.isBinaryExpression(e) && [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.AmpersandAmpersandToken].includes(e.operatorToken.kind)) || ts.isConditionalExpression(e))) wrong.push(`${f} has a line that only looks like a sum, which the site's lint refuses: ${e.getText().slice(0, 70)}. Write "void (…)" or "if"`); ts.forEachChild(n, see); };
  see(parse(f, text));
}

/* 3. Imports that point from one folder to the other, or to what the site has already. */
for (const [f, text] of files) files.set(f, text.replace(/(from |(?<![\w.])import\(|(?<![\w.])import )"(\.[^"]*)"/g, (all, how, spec) => {
  const t = target(f, spec), over = f.startsWith("draw/") !== t.startsWith("draw/");
  return PLACES[t]?.from ? `${how}"${PLACES[t].from}"` : over ? `${how}"@/${placeOf(t)}"` : all;
}));

/* 4. The tests. */
const out = new Map();
for (const [f, text] of files) out.set(f.startsWith("draw/") ? `components/graphs/${f}` : `lib/graphs/${f}`, text);
// What the tests share, apart from ok.ts and run-samples.mts, which e2e/graphs.ts stands in for: the files beside them, and those in folders that one of them reads.
const TESTS = readdirSync(join(FROM, "test")).filter((q) => q.endsWith(".mts") && !STAY.has(q.slice(0, -4))), shared = new Set();
{
  const go = (f) => { if (PLACES[f]?.from || shared.has(f) || !f.startsWith("test/")) return; shared.add(f); follow(f); };
  const follow = (f) => { const text = PLACES[f]?.text ?? read(f); for (const i of [...imports(parse(f, text)).map((q) => q.moduleSpecifier.text), ...later(text)]) if (/^\./.test(i) && !i.endsWith(".mts")) go(target(f, i)); };
  for (const f of readdirSync(join(FROM, "test")).filter((q) => q.endsWith(".ts"))) go(`test/${f}`);
  for (const f of readdirSync(join(FROM, "test/review6")).filter((q) => q.endsWith(".ts"))) go(`test/review6/${f}`);
  for (const f of TESTS) follow(`test/${f}`);
}
const ANY = "/* eslint-disable @typescript-eslint/no-explicit-any -- the engine's own check, which looks inside a finished graph by hand */";
const hasAny = (f, text) => { let found = false; const see = (n) => { if (n.kind === ts.SyntaxKind.AnyKeyword) found = true; if (!found) ts.forEachChild(n, see); }; see(parse(f, text)); return found; };
for (const f of shared) {
  const text = PLACES[f]?.text ?? quiet(f, read(f)).replace(/(from |(?<![\w.])import\(|(?<![\w.])import )"(\.[^"]*)"/g, (all, how, spec) => { const t = target(f, spec); return t.startsWith("test/") && !PLACES[t]?.from ? all : `${how}"@/${placeOf(t)}"`; });
  if (/import\.meta|__dirname/.test(text)) wrong.push(`${f} looks for a file beside itself: test/where.ts says where the tests' files are`);
  out.set(`${placeOf(f)}.ts`, hasAny(f, text) && !/eslint-disable[^\n]*no-explicit-any/.test(text) ? `${ANY}\n${text}` : text);
}
/** Pictures a run can take for its author. */
const unphotographed = (f, code) => { const cuts = []; for (const q of parse(f, code).statements) if (ts.isIfStatement(q) && /^process\.env\.(?:PICS|OUT)$/.test(q.expression.getText())) cuts.push([q.getStart(), q.end]); for (const [a, b] of cuts.reverse()) code = code.slice(0, a) + code.slice(b); return code; };
/** The code without what a run prints for its author: each console.log, and an if or a loop that does nothing else. */
function quiet(f, code) {
  const cuts = [], prints = (q) => ts.isExpressionStatement(q) ? ts.isCallExpression(q.expression) && /^console\.(?:log|error)$/.test(q.expression.expression.getText()) : ts.isBlock(q) ? q.statements.length > 0 && q.statements.every(prints) : ts.isIfStatement(q) ? prints(q.thenStatement) && (!q.elseStatement || prints(q.elseStatement)) : ts.isForOfStatement(q) || ts.isForStatement(q) || ts.isForInStatement(q) ? prints(q.statement) : false;
  const walk = (q) => { if (prints(q) && !ts.isBlock(q)) cuts.push([q.getStart(), q.end]); else ts.forEachChild(q, walk); }; walk(parse(f, code));
  for (const [a, b] of cuts.reverse()) code = code.slice(0, a) + code.slice(b); return code;
}
/** The same for a spec, which stands in e2e/. */
const nameIn = (f, spec) => { if (!spec.startsWith(".")) return spec; if (spec === "../run-samples.mts") return "./graphs"; const p = placeOf(target(f, spec)); return p.startsWith("e2e/") ? `./${p.slice(4)}` : `../${p}`; };
for (const f of TESTS) {
  const name = f.slice(0, -4), text = read(`test/${f}`).replace(/^export (?=const |function |type )/gm, ""), s = parse(f, text), head = new Map(), body = [], bare = new Set();
  const lead = /^\/\*\*[\s\S]*?\*\//.exec(text)?.[0] ?? "";
  const take = (from, names) => head.set(from, new Set([...(head.get(from) ?? []), ...names]));
  for (const q of s.statements) {
    if (ts.isImportDeclaration(q)) {
      const from = nameIn(`test/${f}`, q.moduleSpecifier.text);
      if (!q.importClause) { bare.add(from); continue; }
      const named = (q.importClause?.namedBindings?.elements ?? []).map((e) => `${e.isTypeOnly || q.importClause.isTypeOnly ? "type " : ""}${e.getText().replace(/^type /, "")}`).filter((n) => n !== "end");
      if (q.importClause?.namedBindings && ts.isNamespaceImport(q.importClause.namedBindings)) { take(`${from}#`, [q.importClause.namedBindings.name.text]); continue; }
      take(from, q.importClause?.name ? [`default ${q.importClause.name.text}`, ...named] : named);
      continue;
    }
    if (/^(void all; )?end\(\);?$/.test(q.getText())) continue;
    body.push(text.slice(q.getFullStart(), q.end).replace(body.length ? "" : lead, ""));
  }
  let code = body.join("").trim();
  // The one form or case a run can be asked for: a worker of the tests has words of its own there.
  code = unphotographed(f, code).replace(/(?<=only = )process\.argv\[2\]/g, "undefined as string | undefined").replace(/(?<![\w.])import\("(\.[^"]+)"\)/g, (_, q) => `import("${nameIn(`test/${f}`, q)}")`);
  // What a run prints for its author has no reader here.
  code = quiet(f, code);
  if (/import\.meta|__dirname/.test(code)) wrong.push(`test/${f} looks for a file beside itself: test/where.ts says where the tests' files are`);
  if (/(?<!\w)FIXTURES(?!\w)/.test(code)) { take("node:path", ["join"]); take("./graphs", ["FIXTURES"]); }
  const lines = [...head].map(([from, n]) => { if (from.endsWith("#")) return `import * as ${[...n][0]} from "${from.slice(0, -1)}";`; const d = [...n].find((q) => q.startsWith("default "))?.slice(8), r = [...n].filter((q) => !q.startsWith("default ") && new RegExp(`(?<!\\w)${q.replace(/^type |^.* as /, "")}(?!\\w)`).test(code)); return d || r.length ? `import ${[d, r.length ? `{ ${r.sort().join(", ")} }` : ""].filter(Boolean).join(", ")} from "${from}";` : ""; }).filter(Boolean);
  // A line that only loads a file is there for what the file does.
  for (const from of bare) if (!lines.some((l) => l.endsWith(`"${from}";`))) lines.push(`import "${from}";`);
  // A spec that keeps its own count would pass whatever it found.
  if (!/(?<!\w)(?:is|expect)(?!\w)/.test([...head].filter(([from]) => from === "./graphs" || from === "@playwright/test").map(([, n]) => [...n].join(" ")).join(" "))) wrong.push(`test/${f} has no check that can fail in the app`);
  if (LOOSE.has(name)) lines.unshift("/* eslint-disable @typescript-eslint/no-explicit-any -- answers that don't fit their type are what this spec is about */");
  else if (hasAny(f, code)) lines.unshift(ANY);
  if (ALONE.has(name)) {
    const app = (t) => t.replace(/"\.\.\/(lib|components)\//g, '"@/$1/'), at = `${CASES}/${name}.ts`;
    out.set(at, `/** Run by e2e/graphs-${name}.spec.ts in a program of its own, where nothing has been loaded yet. It prints what it found. */\n${lines.filter((l) => !l.includes("./graphs")).map(app).join("\n")}\n\nconst told: [name: string, ok: boolean, more: string][] = [], is = (name: string, ok: boolean, more = "") => void told.push([name, ok, more]);\nasync function run() {\n${app(code)}\n}\nvoid run().then(() => console.log(JSON.stringify(told)));\n`);
    out.set(`e2e/graphs-${name}.spec.ts`, `import { execFileSync } from "node:child_process";\nimport { expect, test } from "@playwright/test";\nimport { is } from "./graphs";\n\n${lead}\ntest("${TITLES[name] ?? name}", () => {\n// Everything another spec loaded would still be there in a worker they shared.\nconst told = JSON.parse(execFileSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "${at}"], { encoding: "utf8" })) as [name: string, ok: boolean, more: string][];\nexpect(told.length, "how many things were looked at").toBeGreaterThan(9);\nfor (const [name, ok, more] of told) is(name, ok, more);\n});\n`);
    continue;
  }
  // Playwright can't follow the engine's own "@/" from a file a test only loads part of the way through, so each of those is loaded at the top too.
  for (const at of new Set([...code.matchAll(/await import\("(\.[^"]+)"\)/g)].map((q) => q[1]))) if (!lines.some((l) => l.endsWith(`from "${at}";`))) lines.push(`import "${at}";`);
  out.set(`e2e/graphs-${name}.spec.ts`, `${['import { test } from "@playwright/test";', ...lines].join("\n")}\n\n${lead}\ntest("${TITLES[name] ?? (name.startsWith("form-") ? FORM_TITLE(name.slice(5)) : FIRST(lead) || name)}", async () => {\n${SLOW[name] ? `test.setTimeout(${SLOW[name].toLocaleString("en-GB").replace(/,/g, "_")});\n` : ""}${code}\n});\n`);
}

/* 5. The fixtures: what a person would send for each sample, and the small files. */
const bytes = new Map(), SAMPLES = join(HERE, "samples");
for (const d of readdirSync(SAMPLES).filter((q) => /^\d\d-/.test(q))) for (const f of readdirSync(join(SAMPLES, d))) {
  if (f === "truth.json" || /^[._]/.test(f) || (f === "report.md" && existsSync(join(SAMPLES, d, "report.pdf")))) continue;
  const b = readFileSync(join(SAMPLES, d, f)), big = b.length > 200_000;
  bytes.set(`e2e/fixtures/graphs/samples/${d}/${f}${big ? ".gz" : ""}`, big ? gzipSync(b, { level: 9 }) : b);
}
// Thirty-six more, which the round-five tests read. Small enough to stand as they are, but for the one export.
for (const set of ["fresh", "fresh2", "fresh3"]) { const at = join(HERE, "..", set, "samples"); for (const d of readdirSync(at).filter((q) => /^\d\d-/.test(q))) for (const f of readdirSync(join(at, d))) {
  if (f === "truth.json" || /^[._]/.test(f) || (/\.md$/.test(f) && existsSync(join(at, d, f.replace(/\.md$/, ".pdf"))))) continue; const b = readFileSync(join(at, d, f)), big = b.length > 60_000; bytes.set(`e2e/fixtures/graphs/more/${d}/${f}${big ? ".gz" : ""}`, big ? gzipSync(b, { level: 9 }) : b);
} }
// Sample 12's rows are only in a graph inside its PDF, which the app doesn't read yet. Its tests get them as the file behind that graph.
{
  const { rows, cols } = JSON.parse(readFileSync(join(HERE, "haiku/12.fallback.json"), "utf8")).data;
  const lines = [cols.map((c) => c.name), ...Array.from({ length: rows }, (_, i) => cols.map((c) => c.v[i] / 10 ** (c.dp ?? 0)))].map((r) => r.join(","));
  bytes.set(`e2e/fixtures/graphs/samples/${readdirSync(SAMPLES).find((d) => d.startsWith("12-"))}/pebbles.csv`, Buffer.from(`${lines.join("\n")}\n`));
}
for (const f of readdirSync(join(FROM, "test/files")).filter((q) => !/\.(?:py|R)$/.test(q))) bytes.set(`e2e/fixtures/graphs/small/${f}`, readFileSync(join(FROM, "test/files", f)));
for (const f of existsSync(join(FROM, "test/pdf")) ? readdirSync(join(FROM, "test/pdf")).filter((q) => /\.(?:pdf|json)$/.test(q)) : []) bytes.set(`e2e/fixtures/graphs/pdf/${f}`, readFileSync(join(FROM, "test/pdf", f)));
bytes.set("e2e/fixtures/graphs/haiku-answers.json", readFileSync(join(HERE, "haiku/answers/try-1.json")));
bytes.set("e2e/fixtures/graphs/haiku-answers-2.json", readFileSync(join(HERE, "tries/try2.json")));
/** Every file below a folder of the engine's tests, under a folder of the fixtures. The programs that made them stay behind. */
const folder = (at, name) => { const from = join(FROM, "test", at); if (!existsSync(from)) { wrong.push(`test/${at} isn't there`); return; } for (const f of readdirSync(from, { recursive: true, withFileTypes: true })) if (f.isFile() && !/\.(?:py|R|r|mjs|cjs|sh|tex|gp)$/.test(f.name)) { const p = join(f.parentPath, f.name); bytes.set(`e2e/fixtures/graphs/${name}/${p.slice(from.length + 1)}`, readFileSync(p)); } };
folder("drawn", "drawn"); folder("shapes", "shapes"); folder("r15-pictures", "pictures");
bytes.set("e2e/fixtures/graphs/stages-graphs.json.gz", readFileSync(join(FROM, "test/stages-graphs.json.gz")));
bytes.set("e2e/fixtures/graphs/asked-rules.txt", readFileSync(join(FROM, "test/r15-asked-rules.txt")));
for (const f of readdirSync(join(FROM, "test")).filter((q) => /^(?:cases\d|haiku48a?|own|shown|forms-ten)\.json$/.test(q))) bytes.set(`e2e/fixtures/graphs/${f}`, readFileSync(join(FROM, "test", f)));
{
  const at = join(FROM, "test/ten");
  if (existsSync(at)) for (const f of readdirSync(at, { recursive: true, withFileTypes: true }).filter((q) => q.isFile())) { const p = join(f.parentPath, f.name); bytes.set(`e2e/fixtures/graphs/ten/${p.slice(at.length + 1)}`, readFileSync(p)); }
}

/* Every import leads to a file that is copied or that the app has. The type check says nothing about a line that only loads a file. */
for (const [f, text] of out) for (const m of text.matchAll(/(?:from |(?<![\w.])import\(|(?<![\w.])import )"((?:\.|@\/)[^"]*)"/g)) {
  const at = m[1].startsWith("@/") ? m[1].slice(2) : join(dirname(f), m[1]);
  if (!["", ".ts", ".tsx", ".mjs", "/index.ts", "/index.tsx"].some((e) => out.has(at + e) || (e && existsSync(join(to, at + e))) || (/\.(?:json|css|mjs|js)$/.test(at) && existsSync(join(to, at))))) wrong.push(`${f} loads "${m[1]}", and there is no such file`);
}

/* 6. Compare and write, in the engine's own formatting, so a file that points nowhere else is the engine's to the letter. */
const RC = { ...JSON.parse(readFileSync(join(HERE, "fmt/rc.json"), "utf8")), parser: "typescript" };
if (!wrong.length) for (const [f, text] of out) try { out.set(f, await prettier.format(text, RC)); } catch (e) { wrong.push(`${f}: ${String(e.message).split("\n")[0]}`); }
if (wrong.length) { console.error(`Nothing copied.\n${wrong.map((w) => `  ${w}`).join("\n")}`); process.exit(1); }
for (const [f, b] of bytes) out.set(f, b);

const last = existsSync(join(LAST, "files.json")) ? LAST : OLD, listed = join(last, "files.json"), before = existsSync(listed) ? JSON.parse(readFileSync(listed, "utf8")) : [], same = (a, b) => existsSync(a) && Buffer.compare(readFileSync(a), Buffer.from(b)) === 0;
const edited = before.filter((f) => existsSync(join(to, f)) && existsSync(join(last, f)) && !same(join(to, f), readFileSync(join(last, f))));
if (edited.length && !force && !process.argv.includes("--dry")) { console.error(`Nothing copied. Edited by hand since the last run (put the change in the engine, or run with --force to lose it):\n${edited.map((f) => `  ${f}`).join("\n")}`); process.exit(1); }
const taken = [...out].filter(([f, b]) => !before.includes(f) && existsSync(join(to, f)) && !same(join(to, f), b)).map(([f]) => f);
if (taken.length && !force) { console.error(`Nothing copied. The app has a file of its own by the same name:\n${taken.map((f) => `  ${f}`).join("\n")}`); process.exit(1); }
const dry = process.argv.includes("--dry"), put = (at, b) => { if (dry) return; mkdirSync(dirname(at), { recursive: true }); writeFileSync(at, b); };
let news = 0, changed = 0;
for (const [f, b] of [...out].sort()) {
  const old = join(last, f);
  if (!existsSync(old)) { news++; if (before.length) console.log(`new      ${f}`); }
  else if (!same(old, b)) {
    changed++;
    let d = ""; try { execFileSync("diff", ["-U0", old, "-"], { input: b }); } catch (e) { d = String(e.stdout); }
    console.log(`changed  ${f}\n${d.split("\n").slice(2).filter((l) => /^[+-]/.test(l)).map((l) => `    ${l.slice(0, 170)}`).slice(0, process.argv.includes("--all") ? undefined : 12).join("\n")}`);
  }
  put(join(LAST, f), b); if (!same(join(to, f), b)) put(join(to, f), b);
}
const gone = before.filter((f) => !out.has(f));
for (const f of gone) console.log(`gone     ${f}: the engine no longer has it. Nothing is deleted here, so take the copy out by hand.`);
put(join(LAST, "files.json"), JSON.stringify([...out.keys()].sort(), null, 1));
const under = (d) => readdirSync(join(FROM, d), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? (/^(?:node_modules|test|\.git)$/.test(f.name) ? [] : under(`${d}${f.name}/`)) : f.name.endsWith(".ts") ? [`${d}${f.name}`] : []));
const spare = under("").filter((f) => !files.has(f));
console.log(`${out.size} files: ${news} new, ${changed} changed, ${gone.length} gone.${spare.length ? ` Not reached from the doors, so not copied: ${spare.join(", ")}.` : ""}`);
