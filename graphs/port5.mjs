/**
 * Copies the graph engine into the app: `node port.mjs <worktree> [--force]`.
 *
 *   engine/*.ts          -> lib/graphs/            what index.ts reaches, and no more
 *   engine/draw/*.ts     -> components/graphs/draw/
 *   engine/test/*.mts    -> e2e/graphs-*.spec.ts
 *   engine/test/*.ts     -> e2e/fixtures/graphs/cases/   the made-up projects and answers those tests share
 *   samples, test/files  -> e2e/fixtures/graphs/
 *
 * It makes the same small changes every time (CHANGES below), formats the result, and says what
 * differs from the last run. All or nothing: a file that doesn't parse, or a change that no longer
 * finds its place, stops it before anything is written. A copied file someone edited by hand in the
 * worktree stops it too, unless --force is given.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const HERE = dirname(fileURLToPath(import.meta.url)), FROM = join(HERE, process.env.ENGINE ?? "engine"), LAST = join(HERE, "port-last");
const to = process.argv[2], force = process.argv.includes("--force");
if (!to || !existsSync(join(to, "tsconfig.json"))) { console.error("Which worktree? node port.mjs <worktree>"); process.exit(2); }
const ts = createRequire(join(to, "package.json"))("typescript");
const prettier = createRequire("/opt/node-tools/node_modules/")("prettier");
const wrong = [];

/** What changes on the way in. [find, put, "must"]: a "must" that isn't found stops the run; the rest may have been dealt with in the engine. */
const CHANGES = {
  "recipe.ts": [
    [" (DESIGN.md beside this file's folder explains the choices)", " (decision 0046 explains the choices)"],
    [" * In the app this file becomes lib/graphs/recipe.ts.\n", ""],
    ["the theme variables the drawing reads (THEME_VARS)", "the theme variables the drawing reads (THEME_VARS, in limits.ts)"],
    // Two comments sit over SHAPES; the first is about THEME_VARS.
    [/(\/\*\*\n \* Every variable the drawing reads[\s\S]*?\*\/\n)([\s\S]*?)(export const THEME_VARS)/, "$2$1$3"],
  ],
  // lib/figures/office.ts already opens a hostile zip safely, so the engine's own two helpers go.
  "zip.ts": [
    [/ In the app, `readCapped`[\s\S]*?delete these two\./, ""],
    [/function entryCount\(b: Uint8Array\)[\s\S]*?\n}\n\n/, "", "must"],
    ['import JSZip from "jszip";\n', 'import JSZip from "jszip";\nimport { readCapped, zipEntryCount } from "@/lib/figures/office";\n', "must"],
    ["entryCount(bytes)", "zipEntryCount(bytes)", "must"],
    [/const said = \(e as unknown as[\s\S]*?s\.resume\(\);\n\s*}\);/, "const b = await readCapped(e, cap);\nif (!b) throw new TooBig(name);\nreturn new TextDecoder(\"utf-8\").decode(b);", "must"],
  ],
  // Graphs read back out of a PDF's own drawing come later (BUILD.md, "Leave for later"). A PDF gives its words.
  "read.ts": [
    [", and the points of each vector graph with the reader in pdf/extract.mjs (in the app: lib/graphs/pdf-graphs.mjs)", ""],
    ["const { extractText, getDocumentProxy, getResolvedPDFJS } =", "const { extractText, getDocumentProxy } =", "must"],
    [/ {2}const \{ extractGraphs \} = [\s\S]*?(?=\n}\n)/, "", "must"],
    [/\nexport function figureTable\([\s\S]*?\n}\n/, "", "must"],
    [/type Series = .*\ntype Figure = .*\n/, "", "must"],
  ],
  // The server writes a graph at three widths. With this many marks the heaviest one stays under 60 KB in
  // all, and one number is true at every width. A cross or a triangle takes more to write than a dot.
  "draw/curves.ts": [
    ["const cap = !s.words ? 220 : s.phone ? 900 : 2600;", "const cap = !s.words ? 220 : [s.look.soft, s.look.strong].some((k) => [\"line\", \"fill\"].includes(paintOf(k))) ? 150 : 400;", "must"],
    ['import { r1 } from "./marks";', 'import { paintOf, r1 } from "./marks";', "must"],
    ["let end = footAxis(", "const end = footAxis("],
    ["  void leftRoom; void end;\n", ""],
    [/for \(const v of \[\[a, yy\], \[b, yy\]\]\) (s\.room\.hold\([^;]*\)), void v;/, "$1;"],
  ],
  // The repo's lint takes anything called \"use\" for a React hook.
  "draw/scene.ts": [
    ["const use = (cls", "const stamp = (cls"], [/(?<![\w.])use\(`/g, "stamp(`"],
    // One path for the same dots, however many shades draw them, and none that nothing draws: a third off the heaviest graph.
    ["private uses = 0;", "/** Each path of marks, once, with its id. */ private paths = new Map<string, string>();"],
    ["paint = paintOf(shape), id = `${this.id}p${this.uses++}`;", "paint = paintOf(shape), d = shapePath(shape, pts, rad), id = this.paths.get(d) ?? `${this.id}p${this.paths.size}`;"],
    ["this.defs.push(`<path id=\"${id}\" d=\"${shapePath(shape, pts, rad)}\"/>`);", "this.paths.set(d, id);"],
    ["  readonly defs: string[] = [];\n", ""],
    ["return `<svg class=\"gx\"", "const defs = [...this.paths].filter(([, id]) => body.includes(`#${id}\"`)).map(([d, id]) => `<path id=\"${id}\" d=\"${d}\"/>`).join(\"\");\n    return `<svg class=\"gx\""],
    ["${this.defs.length ? `<defs>${this.defs.join(\"\")}</defs>` : \"\"}", "${defs ? `<defs>${defs}</defs>` : \"\"}"],
  ],
  "every.ts": [["const use = (f: F)", "const keepFact = (f: F)", "must"], [/(?<![\w.])use\(/g, "keepFact(", "must"]],
  // Names nothing reads.
  "draw/parts.ts": [["by = g.col(r.by), z = tickSize(s);", "by = g.col(r.by);"]],
  "draw/strips.ts": [["filter((q) => q.v), z = tickSize(s);", "filter((q) => q.v);"]],
  "claims.ts": [["const { v, f } = at;", "const { f } = at;"]],
  // One plain sentence and then the question: the site's word check refuses a question answered in the same breath.
  "check.ts": [
    ["Is this your graph? We read these points back from the picture in your PDF.", "These points were read back from the picture in your PDF. Do they match your graph?"],
  ],
  "test/haiku.mts": [[/let (through|refused) = 0;\n/g, ""], [/if \(ok\) (through|refused)\+\+; /g, ""]],
  "test/answers.mts": [[/(EMPTY\b[^\n]*?tested: "", )(names: \[\] \})/, '$1line: "", $2'], [" s1 = fact(w7, \"share\", /weeks 1 to 10$/),", ""]],
  "test/round5-copied.mts": [
    ['const here = dirname(fileURLToPath(import.meta.url)), night = join(here, "../../.."), SETS = ["graphs/samples", "fresh/samples", "fresh2/samples", "fresh3/samples"].map((d) => join(night, d));', 'const here = FIXTURES, SETS = ["samples", "more"].map((d) => join(here, d));', "must"],
  ],
  "test/round5-plain.mts": [
    ['const here = dirname(fileURLToPath(import.meta.url)), night = join(here, "../../.."), SETS = ["graphs/samples", "fresh/samples", "fresh2/samples", "fresh3/samples"].map((d) => join(night, d));', 'const here = FIXTURES, SETS = ["samples", "more"].map((d) => join(here, d));', "must"],
  ],
  // The rules' text file and the prompts of an earlier round stay with the engine.
  "test/round5-paper.mts": [
    ["const here = dirname(fileURLToPath(import.meta.url)), block = ", "const block = ", "must"],
    [/is\("the rules the model is told are rules\.txt, word for word"[^\n]*\n/, "", "must"],
    [/\/\* The 48 projects: every line the model was sent[\s\S]*?is\("all 48 projects were looked at"[^\n]*\n/, "", "must"],
  ],
  "test/small.mts": [[" (test/files, written by make1.py to make3.py)", ""]],
  "test/draw-all.mts": [[/ {2}const bytes = .*\n/, ""]],
  "test/hostile.mts": [["let t0 = performance.now(), big = \"\";", "let big = \"\";"], [", size = JSON.stringify(g?.data ?? \"\").length + JSON.stringify(g?.recipe ?? \"\").length", ""], ["void all; end();", "end();"], [", all = JSON.stringify(r.out)", ""]],
};
/** `a() ?? b()` standing alone reads as a slip to the repo's lint; `void` says it is meant. */
const meant = (f, text) => {
  const at = [], see = (n) => { if (ts.isExpressionStatement(n) && ((ts.isBinaryExpression(n.expression) && [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.AmpersandAmpersandToken].includes(n.expression.operatorToken.kind)) || ts.isConditionalExpression(n.expression))) at.push(n.expression); ts.forEachChild(n, see); };
  see(parse(f, text));
  for (const e of at.reverse()) text = `${text.slice(0, e.getStart())}void (${text.slice(e.getStart(), e.end)})${text.slice(e.end)}`;
  return text;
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
  "round6-review": "162 small made-up projects: 35 faults found with them stay mended",
};
const LOOSE = new Set(["round5-held", "round5-throws"]);
const SLOW = { "round5-runs": 180_000, "round5-splits": 180_000, hostile: 180_000, haiku: 120_000, facts: 90_000, answers: 90_000, "draw-all": 90_000, round3: 90_000, round3b: 90_000, sceptic: 120_000, printed: 240_000, "round4-read": 90_000, "round4-say": 120_000, "round4-join": 120_000, "round4-judge": 120_000, "round5-copied": 240_000, "round5-plain": 240_000, "round5-graph": 240_000, "round5-throws": 240_000, "round5-behind": 240_000, "round5-every": 240_000, "round5-titles": 180_000, "round5-tables": 240_000, "round5-times": 240_000, "round5-held": 120_000, "round5-paper": 120_000, "round5-judged": 120_000, "round5-judged2": 120_000 };

const read = (f) => readFileSync(join(FROM, f), "utf8");
const parse = (f, text) => {
  const s = ts.createSourceFile(f, text, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TS);
  if (s.parseDiagnostics.length) wrong.push(`${f} doesn't parse: ${ts.flattenDiagnosticMessageText(s.parseDiagnostics[0].messageText, " ")}`);
  return s;
};
const imports = (s) => s.statements.filter((q) => (ts.isImportDeclaration(q) || ts.isExportDeclaration(q)) && q.moduleSpecifier);

/* 1. What the two front doors reach. */
const files = new Map();
const reach = (f) => {
  if (files.has(f)) return;
  if (!existsSync(join(FROM, f))) { wrong.push(`${f} is imported and isn't there`); return; }
  const text = read(f), s = parse(f, text);
  files.set(f, text);
  for (const i of imports(s)) if (i.moduleSpecifier.text.startsWith(".")) { const at = join(dirname(f), i.moduleSpecifier.text); reach(existsSync(join(FROM, `${at}.ts`)) ? `${at}.ts` : `${at}/index.ts`); }
};
["index.ts", "draw/index.ts", "draw/figure.ts", "draw/feel.ts", "draw/sketch.ts", "draw/css.ts"].forEach(reach);

/* 2. The constants the drawing uses move out of recipe.ts, so the browser's script never carries zod. */
const wants = new Set();
for (const [f, text] of files) if (f.startsWith("draw/")) for (const i of imports(parse(f, text))) if (i.moduleSpecifier.text === "../recipe" && !i.importClause?.isTypeOnly) for (const e of i.importClause?.namedBindings?.elements ?? []) if (!e.isTypeOnly) wants.add(e.name.text);
const change = (f, text) => {
  for (const [find, put, must] of CHANGES[f] ?? []) {
    const next = text.replace(find, put);
    if (next === text && must) wrong.push(`${f}: a change found no place: ${String(find).slice(0, 90)}`);
    else if (next === text) console.log(`skipped  ${f}: nothing there to change any more: ${String(find).slice(0, 90)}`);
    text = next;
  }
  return text;
};
for (const [f, text] of files) files.set(f, meant(f, change(f, text)));
{
  const text = files.get("recipe.ts"), s = parse("recipe.ts", text), moved = [], kept = [];
  let at = 0;
  for (const q of s.statements) {
    const name = ts.isVariableStatement(q) ? q.declarationList.declarations[0].name.getText() : ts.isTypeAliasDeclaration(q) ? q.name.text : "", block = text.slice(at, q.end);
    // A type read off a moved constant (Shape, off SHAPES) goes with it.
    const goes = wants.has(name) || (ts.isTypeAliasDeclaration(q) && [...wants].some((w) => q.type.getText().includes(`typeof ${w})`)));
    // A section's banner stays with the file.
    const banner = goes ? /^[\s\S]*\/\* -{20,} \*\/\n/.exec(block)?.[0] ?? "" : "";
    if (goes) { moved.push(block.slice(banner.length).trim()); kept.push(banner); } else kept.push(block);
    at = q.end;
  }
  const rest = kept.join("") + text.slice(at), uses = [...wants].filter((w) => new RegExp(`(?<!\\w)${w}(?!\\w)`).test(rest.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "")));
  files.set("limits.ts", `/**\n * The graph engine's plain constants: what is drawn, stored and said at most, the mark shapes and the\n * theme's variables. Apart from recipe.ts so the script a reader's browser loads doesn't carry zod.\n */\n\n${moved.join("\n\n")}\n`);
  files.set("recipe.ts", rest.replace('import { z } from "zod/v4";\n', `import { z } from "zod/v4";\nimport { ${uses.join(", ")} } from "./limits";\n\nexport * from "./limits";\n`));
}

/* 3. Imports. */
const values = (names) => names.filter((n) => wants.has(n.replace(/^type /, "")) || n === "type Shape"), types = (names) => names.filter((n) => !values([n]).length);
for (const [f, text] of files) if (f.startsWith("draw/")) files.set(f, text.replace(/^import (type )?\{ ([^}]*) \} from "\.\.\/recipe";$/gm, (_, all, list) => {
  const names = list.split(", ").map((n) => (all ? `type ${n}` : n)), a = values(names), b = types(names), line = (n, from) => (n.length ? [`import ${n.every((q) => q.startsWith("type ")) ? `type { ${n.map((q) => q.slice(5)).join(", ")} }` : `{ ${n.join(", ")} }`} from "@/lib/graphs/${from}";`] : []);
  return [...line(b, "recipe"), ...line(a, "limits")].join("\n");
}).replace(/ from "\.\.\/(\w+)";/g, ' from "@/lib/graphs/$1";'));

for (const [f, text] of files) if (!f.startsWith("draw/")) files.set(f, text.replace(/ from "\.\/draw\/(\w+)";/g, ' from "@/components/graphs/draw/$1";').replace(/ from "\.\/draw";/g, ' from "@/components/graphs/draw";'));

/* 4. The tests. */
const out = new Map();
for (const [f, text] of files) out.set(f.startsWith("draw/") ? `components/graphs/${f}` : `lib/graphs/${f}`, text);
// What the tests share, apart from ok.ts and run-samples.mts, which e2e/graphs.ts stands in for.
const SHARED = readdirSync(join(FROM, "test")).filter((q) => q.endsWith(".ts") && q !== "ok.ts").map((q) => q.slice(0, -3)), CASES = "e2e/fixtures/graphs/cases";
for (const n of SHARED) {
  const text = read(`test/${n}.ts`).replace(/from "\.\.\/index"/g, 'from "@/lib/graphs"').replace(/from "\.\.\/recipe"/g, 'from "@/lib/graphs/recipe"').replace(/from "\.\.\/draw(?:\/index)?"/g, 'from "@/components/graphs/draw"').replace(/from "\.\.\/draw\//g, 'from "@/components/graphs/draw/').replace(/from "\.\.\/(?!\.)/g, 'from "@/lib/graphs/')
    .replace('new URL("./shown.json", import.meta.url)', 'join(process.cwd(), "e2e/fixtures/graphs/shown.json")').replace(/^import \{ readFileSync \} from "node:fs";$/m, '$&\nimport { join } from "node:path";');
  if (/import\.meta/.test(text)) wrong.push(`test/${n}.ts reads a file this script doesn't know`);
  parse(n, text); out.set(`${CASES}/${n}.ts`, text);
}
// The cases round six's reviewer wrote, in a folder of their own.
const REVIEW = readdirSync(join(FROM, "test/review6")).filter((q) => q.endsWith(".ts")).map((q) => q.slice(0, -3));
for (const n of REVIEW) {
  const text = read(`test/review6/${n}.ts`).replace(/from "\.\.\/\.\.\/recipe"/g, 'from "@/lib/graphs/recipe"').replace(/from "\.\.\/\.\.\/draw(?:\/index)?"/g, 'from "@/components/graphs/draw"').replace(/from "\.\.\/\.\.\/draw\//g, 'from "@/components/graphs/draw/').replace(/from "\.\.\/\.\.\//g, 'from "@/lib/graphs/')
    .replace(", by show.mts beside this file and by the script that photographs the same cases", "");
  if (/import\.meta/.test(text)) wrong.push(`test/review6/${n}.ts reads a file this script doesn't know`);
  parse(n, text); out.set(`${CASES}/review6/${n}.ts`, text);
}
/** The code without what a run prints for its author: each console.log, and an if or a loop that does nothing else. */
function quiet(f, code) {
  const cuts = [], prints = (q) => ts.isExpressionStatement(q) ? ts.isCallExpression(q.expression) && /^console\.(?:log|error)$/.test(q.expression.expression.getText()) : ts.isBlock(q) ? q.statements.length > 0 && q.statements.every(prints) : ts.isIfStatement(q) ? prints(q.thenStatement) && (!q.elseStatement || prints(q.elseStatement)) : ts.isForOfStatement(q) || ts.isForStatement(q) || ts.isForInStatement(q) ? prints(q.statement) : false;
  const walk = (q) => { if (prints(q) && !ts.isBlock(q)) cuts.push([q.getStart(), q.end]); else ts.forEachChild(q, walk); }; walk(parse(f, code));
  for (const [a, b] of cuts.reverse()) code = code.slice(0, a) + code.slice(b); return code;
}
const HELPERS = { ...Object.fromEntries(SHARED.map((n) => [`./${n}`, `./fixtures/graphs/cases/${n}`])), ...Object.fromEntries(REVIEW.map((n) => [`./review6/${n}`, `./fixtures/graphs/cases/review6/${n}`])), "../index": "../lib/graphs", "../recipe": "../lib/graphs/recipe", "../draw/index": "../components/graphs/draw", "../draw": "../components/graphs/draw", "../run-samples.mts": "./graphs", "./ok": "./graphs" };
for (const f of readdirSync(join(FROM, "test")).filter((q) => q.endsWith(".mts"))) {
  const name = f.slice(0, -4), text = change(`test/${f}`, read(`test/${f}`)), s = parse(f, text), head = new Map(), body = [];
  const lead = /^\/\*\*[\s\S]*?\*\//.exec(text)?.[0] ?? "";
  const take = (from, names) => head.set(from, new Set([...(head.get(from) ?? []), ...names]));
  for (const q of s.statements) {
    if (ts.isImportDeclaration(q)) {
      const spec = q.moduleSpecifier.text, from = HELPERS[spec] ?? (spec.startsWith("../") ? spec.replace(/^\.\.\/draw\//, "../components/graphs/draw/").replace(/^\.\.\/(?!components)/, "../lib/graphs/") : spec);
      const named = (q.importClause?.namedBindings?.elements ?? []).map((e) => `${e.isTypeOnly || q.importClause.isTypeOnly ? "type " : ""}${e.getText().replace(/^type /, "")}`).filter((n) => n !== "end");
      take(from, q.importClause?.name ? [`default ${q.importClause.name.text}`, ...named] : named);
      continue;
    }
    if (/^(void all; )?end\(\);?$/.test(q.getText())) continue;
    body.push(text.slice(q.getFullStart(), q.end).replace(body.length ? "" : lead, ""));
  }
  let code = body.join("").trim();
  // What a run prints for its author has no reader here.
  code = quiet(f, code).replace(/new URL\(`files\/\$\{f\}`, import\.meta\.url\)/g, "join(FIXTURES, \"small\", f)");
  code = code.replace(/new URL\("\.\.\/\.\.\/haiku\/answers\/try-1\.json", import\.meta\.url\)/g, 'join(FIXTURES, "haiku-answers.json")');
  code = code.replace(/new URL\("\.\.\/\.\.\/tries\/try2\.json", import\.meta\.url\)/g, 'join(FIXTURES, "haiku-answers-2.json")');
  code = code.replace(/new URL\("\.\/(cases\d\.json)", import\.meta\.url\)/g, 'join(FIXTURES, "$1")').replace(/new URL\(`\.\/\$\{n\}\.json`, import\.meta\.url\)/g, "join(FIXTURES, `${n}.json`)")
    .replace(/new URL\(`\.\/ten\/\$\{id\}\/`, import\.meta\.url\)/g, 'join(FIXTURES, "ten", id)').replace(/new URL\(n, h\)/g, "join(h, n)").replace(/new URL\("\.\/ten\/", import\.meta\.url\)\.pathname/g, 'join(FIXTURES, "ten/")').replace(/new URL\("\.\/ten\/answers\.json", import\.meta\.url\)/g, 'join(FIXTURES, "ten/answers.json")');
  if (/new URL\("\.\.\/draw\//.test(code)) { code = code.replace(/new URL\("\.\.\/draw\/(\w+)\.ts", import\.meta\.url\)/g, 'join(process.cwd(), "components/graphs/draw/$1.ts")'); take("node:path", ["join"]); }
  if (/import\.meta/.test(code)) wrong.push(`test/${f} reads a file this script doesn't know`);
  if (/(?<!\w)FIXTURES(?!\w)/.test(code)) { take("node:path", ["join"]); take("./graphs", ["FIXTURES"]); }
  const lines = [...head].map(([from, n]) => { const d = [...n].find((q) => q.startsWith("default "))?.slice(8), r = [...n].filter((q) => !q.startsWith("default ") && new RegExp(`(?<!\\w)${q.replace(/^type |^.* as /, "")}(?!\\w)`).test(code)); return d || r.length ? `import ${[d, r.length ? `{ ${r.sort().join(", ")} }` : ""].filter(Boolean).join(", ")} from "${from}";` : ""; }).filter(Boolean);
  // A spec that keeps its own count would pass whatever it found.
  if (!/(?<!\w)(?:is|expect)(?!\w)/.test([...head].filter(([from]) => from === "./graphs" || from === "@playwright/test").map(([, n]) => [...n].join(" ")).join(" "))) wrong.push(`test/${f} has no check that can fail in the app`);
  if (LOOSE.has(name)) lines.unshift("/* eslint-disable @typescript-eslint/no-explicit-any -- answers that don't fit their type are what this spec is about */");
  out.set(`e2e/graphs-${name}.spec.ts`, `${['import { test } from "@playwright/test";', ...lines].join("\n")}\n\n${lead}\ntest("${TITLES[name] ?? name}", async () => {\n${SLOW[name] ? `test.setTimeout(${SLOW[name].toLocaleString("en-GB").replace(/,/g, "_")});\n` : ""}${code}\n});\n`);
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
for (const f of readdirSync(join(FROM, "test/files")).filter((q) => !q.endsWith(".py"))) bytes.set(`e2e/fixtures/graphs/small/${f}`, readFileSync(join(FROM, "test/files", f)));
bytes.set("e2e/fixtures/graphs/haiku-answers.json", readFileSync(join(HERE, "haiku/answers/try-1.json")));
bytes.set("e2e/fixtures/graphs/haiku-answers-2.json", readFileSync(join(HERE, "tries/try2.json")));
bytes.set("e2e/fixtures/graphs/shown.json", readFileSync(join(FROM, "test/shown.json")));
for (const f of readdirSync(join(FROM, "test")).filter((q) => /^(?:cases\d|haiku48a?)\.json$/.test(q))) bytes.set(`e2e/fixtures/graphs/${f}`, readFileSync(join(FROM, "test", f)));
{
  const at = join(FROM, "test/ten");
  if (existsSync(at)) for (const f of readdirSync(at, { recursive: true, withFileTypes: true }).filter((q) => q.isFile())) { const p = join(f.parentPath, f.name); bytes.set(`e2e/fixtures/graphs/ten/${p.slice(at.length + 1)}`, readFileSync(p)); }
}

/* 6. Format, compare, write. */
if (!wrong.length) for (const [f, text] of out) try { out.set(f, await prettier.format(text, { parser: "typescript", printWidth: 160, embeddedLanguageFormatting: "off" })); } catch (e) { wrong.push(`${f}: ${String(e.message).split("\n")[0]}`); }
if (wrong.length) { console.error(`Nothing copied.\n${wrong.map((w) => `  ${w}`).join("\n")}`); process.exit(1); }
for (const [f, b] of bytes) out.set(f, b);

const listed = join(LAST, "files.json"), before = existsSync(listed) ? JSON.parse(readFileSync(listed, "utf8")) : [], same = (a, b) => existsSync(a) && Buffer.compare(readFileSync(a), Buffer.from(b)) === 0;
const edited = before.filter((f) => existsSync(join(to, f)) && existsSync(join(LAST, f)) && !same(join(to, f), readFileSync(join(LAST, f))));
if (edited.length && !force && !process.argv.includes("--dry")) { console.error(`Nothing copied. Edited by hand since the last run (move the change into CHANGES, or run with --force to lose it):\n${edited.map((f) => `  ${f}`).join("\n")}`); process.exit(1); }
const dry = process.argv.includes("--dry"), put = (at, b) => { if (dry) return; mkdirSync(dirname(at), { recursive: true }); writeFileSync(at, b); };
let news = 0, changed = 0;
for (const [f, b] of [...out].sort()) {
  const old = join(LAST, f);
  if (!existsSync(old)) { news++; if (before.length) console.log(`new      ${f}`); }
  else if (!same(old, b)) {
    changed++;
    let d = ""; try { execFileSync("diff", ["-U0", old, "-"], { input: b }); } catch (e) { d = String(e.stdout); }
    console.log(`changed  ${f}\n${d.split("\n").slice(2).filter((l) => /^[+-]/.test(l)).map((l) => `    ${l.slice(0, 170)}`).slice(0, process.argv.includes("--all") ? undefined : 12).join("\n")}`);
  }
  put(old, b); if (!same(join(to, f), b)) put(join(to, f), b);
}
const gone = before.filter((f) => !out.has(f));
for (const f of gone) console.log(`gone     ${f}: the engine no longer has it. Nothing is deleted here, so take the copy out by hand.`);
put(listed, JSON.stringify([...out.keys()].sort(), null, 1));
const spare = readdirSync(FROM).filter((f) => f.endsWith(".ts") && !files.has(f));
console.log(`${out.size} files: ${news} new, ${changed} changed, ${gone.length} gone.${spare.length ? ` Not reached from index.ts, so not copied: ${spare.join(", ")}.` : ""}`);
