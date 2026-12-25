G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/'
s=open(G+'port5.mjs',encoding='utf-8').read()
def sub(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:120]); s=s.replace(a,b)
# the drawing's front door by its folder's name
sub('''  for (const i of imports(s)) if (i.moduleSpecifier.text.startsWith(".")) reach(join(dirname(f), i.moduleSpecifier.text) + ".ts");''','''  for (const i of imports(s)) if (i.moduleSpecifier.text.startsWith(".")) { const at = join(dirname(f), i.moduleSpecifier.text); reach(existsSync(join(FROM, `${at}.ts`)) ? `${at}.ts` : `${at}/index.ts`); }''')
sub('''files.set(f, text.replace(/ from "\\.\\/draw\\/(\\w+)";/g, ' from "@/components/graphs/draw/$1";'));''','''files.set(f, text.replace(/ from "\\.\\/draw\\/(\\w+)";/g, ' from "@/components/graphs/draw/$1";').replace(/ from "\\.\\/draw";/g, ' from "@/components/graphs/draw";'));''')
sub('''.replace(/from "\\.\\.\\/draw\\/index"/g, 'from "@/components/graphs/draw"')''','''.replace(/from "\\.\\.\\/draw(?:\\/index)?"/g, 'from "@/components/graphs/draw"')''')
sub('"../draw/index": "../components/graphs/draw",','"../draw/index": "../components/graphs/draw", "../draw": "../components/graphs/draw",')
# three tests that read the projects' own folders
sub('''  "test/small.mts": [''','''  "test/round5-copied.mts": [
    ['const here = dirname(fileURLToPath(import.meta.url)), night = join(here, "../../.."), SETS = ["graphs/samples", "fresh/samples", "fresh2/samples", "fresh3/samples"].map((d) => join(night, d));', 'const here = FIXTURES, SETS = ["samples", "more"].map((d) => join(here, d));', "must"],
  ],
  "test/round5-plain.mts": [
    ['const here = dirname(fileURLToPath(import.meta.url)), night = join(here, "../../.."), SETS = ["graphs/samples", "fresh/samples", "fresh2/samples", "fresh3/samples"].map((d) => join(night, d));', 'const here = FIXTURES, SETS = ["samples", "more"].map((d) => join(here, d));', "must"],
  ],
  // The rules' text file and the prompts of an earlier round stay with the engine.
  "test/round5-paper.mts": [
    ["const here = dirname(fileURLToPath(import.meta.url)), block = ", "const block = ", "must"],
    [/is\\("the rules the model is told are rules\\.txt, word for word"[^\\n]*\\n/, "", "must"],
    [/\\/\\* The 48 projects: every line the model was sent[\\s\\S]*?is\\("all 48 projects were looked at"[^\\n]*\\n/, "", "must"],
  ],
  "test/small.mts": [''')
sub('''  if (/join\\(FIXTURES/.test(code)) { take("node:path", ["join"]); take("./graphs", ["FIXTURES"]); }''','''  if (/(?<!\\w)FIXTURES(?!\\w)/.test(code)) { take("node:path", ["join"]); take("./graphs", ["FIXTURES"]); }''')
sub('''for (const f of readdirSync(join(FROM, "test")).filter((q) => /^cases\\d\\.json$/.test(q)))''','''for (const f of readdirSync(join(FROM, "test")).filter((q) => /^(?:cases\\d|haiku48a?)\\.json$/.test(q)))''')
# 36 more projects, 13 to 72
sub('''// Sample 12's rows are only in a graph''','''// Thirty-six more, which the round-five tests read. Small enough to stand as they are, but for the one export.
for (const set of ["fresh", "fresh2", "fresh3"]) { const at = join(HERE, "..", set, "samples"); for (const d of readdirSync(at).filter((q) => /^\\d\\d-/.test(q))) for (const f of readdirSync(join(at, d))) {
  if (f === "truth.json" || /^[._]/.test(f) || (/\\.md$/.test(f) && existsSync(join(at, d, f.replace(/\\.md$/, ".pdf"))))) continue; const b = readFileSync(join(at, d, f)), big = b.length > 60_000; bytes.set(`e2e/fixtures/graphs/more/${d}/${f}${big ? ".gz" : ""}`, big ? gzipSync(b, { level: 9 }) : b);
} }
// Sample 12's rows are only in a graph''')
# titles for the new specs
sub('''  "round4-join": "fifty-two made-up projects: what each page counts, what is written large, and which titles stand",
};''','''  "round4-join": "fifty-two made-up projects: what each page counts, what is written large, and which titles stand",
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
};''')
sub('"round4-join": 120_000 };','"round4-join": 120_000, "round4-judge": 120_000, "round5-copied": 240_000, "round5-plain": 240_000, "round5-graph": 240_000, "round5-throws": 240_000, "round5-behind": 240_000, "round5-every": 240_000, "round5-titles": 180_000, "round5-tables": 240_000, "round5-times": 240_000, "round5-held": 120_000, "round5-paper": 120_000, "round5-judged": 120_000, "round5-judged2": 120_000 };')
open(G+'port5.mjs','w',encoding='utf-8').write(s)
# the app's helper takes a folder, as the engine's does
p='/home/user/Exhbt/.claude/worktrees/graphs/e2e/graphs.ts'; t=open(p,encoding='utf-8').read()
a='''/** Twelve made-up student projects, one folder each: the files a person would send. */
export const dirs = () => readdirSync(SAMPLES).sort();
/** One project's files, ready for the reader. The one big table is kept zipped. */
export const filesOf = (dir: string) =>
  readdirSync(join(SAMPLES, dir)).map((f) => {
    const b = readFileSync(join(SAMPLES, dir, f));'''
assert t.count(a)==1
t=t.replace(a,'''/** Made-up student projects, one folder each: the files a person would send. Twelve in samples, thirty-six in more. */
export const dirs = (from = SAMPLES) => readdirSync(from).sort();
/** The number a project's folder starts with. */
export const nameOf = (dir: string) => /^\\d+/.exec(dir)?.[0] ?? dir;
/** One project's files, ready for the reader. A big table is kept zipped. */
export const filesOf = (dir: string, from = SAMPLES) =>
  readdirSync(join(from, dir)).map((f) => {
    const b = readFileSync(join(from, dir, f));'''); open(p,'w',encoding='utf-8').write(t)
