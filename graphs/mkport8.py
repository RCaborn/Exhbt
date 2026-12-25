# One-off: port7.mjs becomes port8.mjs.
G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/'
s=open(G+'port7.mjs',encoding='utf-8').read()
def sub(a,b,n=1):
    global s
    assert s.count(a)==n,(a[:90],s.count(a))
    s=s.replace(a,b)
sub('`node port7.mjs <worktree> [--force] [--dry] [--all]`','`node port8.mjs <worktree> [--force] [--dry] [--all]`')
sub(' * The engine is `engine6e` beside this file, or the folder ENGINE names (`ENGINE=engine6 node port7.mjs <worktree>`).',' * The engine is the folder ENGINE names, beside this file (`ENGINE=engine13 node port8.mjs <worktree>`).')
sub('console.error("Which worktree? node port7.mjs <worktree>")','console.error("Which worktree? ENGINE=<folder> node port8.mjs <worktree>")')
sub('FROM = join(HERE, process.env.ENGINE ?? "engine6e"), LAST = join(HERE, process.env.LAST ?? "port-last7"), OLD = join(HERE, "port-last6");','FROM = join(HERE, process.env.ENGINE ?? "no-engine-named"), LAST = join(HERE, process.env.LAST ?? "port-last8"), OLD = join(HERE, "port-last-v");')
i=s.index("  // 2. Graphs read back out of a PDF's own drawing"); j=s.index("  // 3. The tests' files stand")
s=s[:i]+s[j:]
sub("  // 3. The tests' files stand","  // 2. The tests' files stand"); sub("  // 4. Each graph of a form's own test","  // 3. Each graph of a form's own test"); sub("  // 5. A failed check is","  // 4. A failed check is")
sub('export const OWN = join(FIXTURES, "own.json");\n`','''export const OWN = join(FIXTURES, "own.json");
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
`''')
sub('const STAY = new Set(["known", "known-means", "show-known", "round5-sent", "doors"]);','const STAY = new Set(["known", "known-means", "show-known", "round5-sent", "doors", "r14-g-proof",\n  // Five minutes of made-up answers to every small picture. The reader arrives here letter for letter, and its other three tests come with it.\n  "r15-picture-read"]);')
# time for the new slow ones
i=s.index('const SLOW = {'); sub('const SLOW = {','const SLOW = { stages: 240_000, "stages-second": 180_000, "r16-first": 240_000, "r16-shape-broken": 240_000, "r16-shape-fault": 120_000, "r15-picture-slips": 180_000, "r13-c-skyline": 120_000, "luck-second": 120_000, "luck-sums": 120_000, luckily: 120_000,')
sub('["index.ts", "forms/names.ts", "cant.ts", "forms/index.ts", "forms/one.ts", "forms/all.ts", "draw/index.ts", "draw/figure.ts", "draw/feel.ts", "draw/sketch.ts", "draw/css.ts"].forEach(reach);',
 '''/** What the site calls by name. The rest comes along because one of these needs it. */
const DOORS = ["index.ts", "forms/names.ts", "cant.ts", "forms/index.ts", "forms/one.ts", "forms/all.ts", "draw/index.ts", "draw/figure.ts", "draw/feel.ts", "draw/sketch.ts", "draw/css.ts",
  // A graph as the plan asks for it, the look at the finished pictures, and the picture itself.
  "asked.ts", "asked-paper.ts", "eye.ts", "snap.ts",
  // A student's own graph, read back and drawn again in its own shape.
  "first.ts", "picture/ask.ts", "picture/measure.ts",
  // "How it was done" and "Could it be luck?".
  "stages.ts", "luckily.ts", "luck-says.ts", "luck-told.ts", "luck-again.ts"];
DOORS.filter((f) => existsSync(join(FROM, f)) || !wrong.push(`${f} is a door the site uses, and the engine has no such file`)).forEach(reach);''')
sub('if (f.startsWith("draw/") || f === "forms/index.ts" || f === "forms/one.ts") go(f, "the page");','if (f.startsWith("draw/") || f === "forms/index.ts" || f === "forms/one.ts" || f === "snap.ts") go(f, "the page");')
# titles from the lead of a test
sub("/** What a new form's own test is called. */",'''/** A test with no title of its own here goes by the first sentence it opens with. */
const FIRST = (lead) => { const t = lead.replace(/^\\/\\*\\*|\\*\\/$/g, "").replace(/\\s*\\n\\s*\\*?\\s*/g, " ").trim(), one = /^.{12,150}?[.:](?=\\s|$)/.exec(t)?.[0].slice(0, -1); return one && !/["\\\\`$]/.test(one) ? one[0].toLowerCase() + one.slice(1) : one ? one.replace(/["\\\\`$]/g, "'") : ""; };
/** What a new form's own test is called. */''')
sub('TITLES[name] ?? (name.startsWith("form-") ? FORM_TITLE(name.slice(5)) : name)','TITLES[name] ?? (name.startsWith("form-") ? FORM_TITLE(name.slice(5)) : FIRST(lead) || name)')
# fixtures
sub('for (const f of readdirSync(join(FROM, "test")).filter((q) => /^(?:cases\\d|haiku48a?|own|shown|forms-ten)\\.json$/.test(q)))','''/** Every file below a folder of the engine's tests, under a folder of the fixtures. The programs that made them stay behind. */
const folder = (at, name) => { const from = join(FROM, "test", at); if (!existsSync(from)) { wrong.push(`test/${at} isn't there`); return; } for (const f of readdirSync(from, { recursive: true, withFileTypes: true })) if (f.isFile() && !/\\.(?:py|R|r|mjs|cjs|sh|tex|gp)$/.test(f.name)) { const p = join(f.parentPath, f.name); bytes.set(`e2e/fixtures/graphs/${name}/${p.slice(from.length + 1)}`, readFileSync(p)); } };
folder("drawn", "drawn"); folder("shapes", "shapes"); folder("r15-pictures", "pictures");
bytes.set("e2e/fixtures/graphs/stages-graphs.json.gz", readFileSync(join(FROM, "test/stages-graphs.json.gz")));
bytes.set("e2e/fixtures/graphs/asked-rules.txt", readFileSync(join(FROM, "test/r15-asked-rules.txt")));
for (const f of readdirSync(join(FROM, "test")).filter((q) => /^(?:cases\\d|haiku48a?|own|shown|forms-ten)\\.json$/.test(q)))''')
sub('const spare = ["", "forms/", "forms/curve/", "files/"].flatMap((d) => readdirSync(join(FROM, d)).filter((f) => f.endsWith(".ts")).map((f) => d + f)).filter((f) => !files.has(f));','''const under = (d) => readdirSync(join(FROM, d), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? (/^(?:node_modules|test|\\.git)$/.test(f.name) ? [] : under(`${d}${f.name}/`)) : f.name.endsWith(".ts") ? [`${d}${f.name}`] : []));
const spare = under("").filter((f) => !files.has(f));''')
sub('Not reached from index.ts, so not copied','Not reached from the doors, so not copied')
open(G+'port8.mjs','w',encoding='utf-8').write(s)
