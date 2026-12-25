import re
R="/home/user/Exhbt/.claude/worktrees/graphsix/"
def sub(f, pairs):
    p=R+f; s=open(p).read()
    for a,b in pairs:
        assert s.count(a)==1,(f,s.count(a),a[:80]); s=s.replace(a,b)
    open(p,"w").write(s)

sub("lib/graph-wire.ts",[
(" * `paper` is the write-up, the small tables and the cards of the long files (paperOf, lib/graphs/paper.ts)."," * `paper` is the write-up, the small tables, the cards of the long files and the pictures code can draw of them (paperOf, lib/graphs/paper.ts)."),
("/** The graph as text, with 30 rows","/** The pictures code offers: eight at most, a line each (lib/graphs/offers.ts). A line is a code, a file's name and sixteen words. */\nconst PICTURES = { most: 8, chars: 2_400, line: /^O\\d [^\\n]+: [^\\n]+$/ } as const;\n/** The graph as text, with 30 rows"),
("small_tables|long_files|graph|lines)>/","small_tables|long_files|pictures|graph|lines)>/"),
('const [words, small, long] = blocksOf(paper, ["write_up", "small_tables", "long_files"]) ?? [];','const [words, small, long, pictures] = blocksOf(paper, ["write_up", "small_tables", "long_files", "pictures"]) ?? [];'),
("  const blocks = [[\"write_up\"","  const offers = pictures?.split(\"\\n\") ?? [];\n  if (offers.length > PICTURES.most || (pictures?.length ?? 0) > PICTURES.chars || !offers.every((l) => PICTURES.line.test(l))) return null;\n  const blocks = [[\"write_up\""),
('["long_files", long]] as const','["long_files", long], ["pictures", pictures]] as const'),
])

sub("lib/ai/graph-stand-in.ts",[
(" * names, its first column of numbers as the values, the write-up's first short sentence as the title), and a look that\n * finds every word true."," * names, its first column of numbers as the values, the write-up's first short sentence as the title), and a look that\n * finds every word true. Where no small table has such a column it takes the first picture code offers to draw."),
(' *   "stand-in: look fails"',' *   "stand-in: graph picture"   takes the first picture on offer, or "stand-in: graph picture O2" that one\n *   "stand-in: look fails"'),
("  const plan = planFrom(material);","  const asked = /stand-in: graph picture(?: (O\\d))?/i.exec(material), plan = (asked && pictureFrom(material, asked[1])) || planFrom(material) || pictureFrom(material);"),
("  const [first, ...rest] = plan.rows;","  const [first, ...rest] = plan.rows;\n  if (!first) return plan;"),
("{ ...first!, values","{ ...first, values"),
("""function planFrom(paper: string): Plan | null {
  const words = /<write_up>\\n([\\s\\S]*?)\\n<\\/write_up>/.exec(paper)?.[1] ?? "";
""","""/** The write-up's first short sentence. */
const titleIn = (paper: string): string => {
  const words = /<write_up>\\n([\\s\\S]*?)\\n<\\/write_up>/.exec(paper)?.[1] ?? "";
  return words.split(/(?<=[.!?])\\s+|\\n+/).map((s) => s.trim()).find((s) => /\\w\\.$/.test(s) && s.split(" ").length > 3 && s.split(" ").length <= 12) ?? "";
};

/** One of the pictures code offered, by its code, or the first. The rows and every number come from the file (lib/graphs/offers.ts). */
function pictureFrom(paper: string, code?: string): Plan | null {
  const list = /<pictures>\\n([\\s\\S]*?)\\n<\\/pictures>/.exec(paper)?.[1]?.match(/^O\\d(?= )/gm) ?? [], took = code ? list.find((o) => o === code.toUpperCase()) : list[0], title = titleIn(paper);
  return took ? { ...EMPTY, finding: title, kind: "picture", title: title.replace(/\\.$/, ""), file: { ...EMPTY.file, form: took } } : null;
}

function planFrom(paper: string): Plan | null {
"""),
("""  const title = words.split(/(?<=[.!?])\\s+|\\n+/).map((s) => s.trim()).find((s) => /\\w\\.$/.test(s) && s.split(" ").length > 3 && s.split(" ").length <= 12) ?? "";
  const row =""","  const title = titleIn(paper), row ="),
])

# recheck
sub("lib/graphs/recheck.ts",[
('import { date } from "@/components/graphs/draw/text";','import { date, fill } from "@/components/graphs/draw/text";'),
('import { between,','import { formOf } from "./forms";\nimport { portionAgain, Ties } from "./forms/kit";\nimport type { Form, Vouched } from "./forms/types";\nimport { between,'),
('type PlotData, type Recipe } from "./recipe";','type PlotData, type Recipe, type Stated } from "./recipe";'),
(' * at it before anyone else sees the graph.\n */',' * at it before anyone else sees the graph.\n *\n * A form that is a module of its own (lib/graphs/forms) vouches for its own numbers, and is asked for each by its key\n * (`byItself`). Its code has to be there: a server loads every form, a browser the one it shows (lib/graphs/forms/one.ts).\n */'),
("  for (const q of [...r.facts, ...r.stated]) {\n","  const own = isForm(r.form) ? undefined : formOf(r.form);\n  if (own) return byItself(own, r, data);\n  for (const q of [...r.facts, ...r.stated]) {\n"),
("  // A form that is a module of its own (lib/graphs/forms) has no rule here, so nothing of it is taken on trust.\n  if (!isForm(r.form)) return \"This kind of graph can't be checked yet.\";\n","  // A form that is a module of its own answers for the rest itself (byItself).\n  if (!isForm(r.form)) return null;\n"),
("/**\n * Whether the words round a number say which way it goes","""/** What only the drawings of draw/ read. On a form of its own nobody checks them, so none may come with one. */
const NOT_A_FORMS = ["small", "x", "mark", "strong", "lead", "flip", "steps", "each", "centre", "only", "holds", "guide", "log", "window", "thin", "clamp"] as const;
/**
 * A graph in a form of its own. Each number in its words has a key, and the form works that number out again from the
 * rows alone. The sentence a stated number came from has to have it. When the form finds the title untrue of its picture
 * (`means`), the title is what the person is asked to look at.
 */
function byItself(f: Form, r: Recipe, d: PlotData | undefined): Rechecked {
  if (!d) return no("The graph's rows aren't there.");
  const odd = NOT_A_FORMS.find((k) => r[k] !== undefined) ?? (r.minis.length ? "minis" : undefined);
  if (odd) return no(`This kind of graph has no ${odd}.`);
  const wrong = misfit(r, d) ?? (d.cols.length > PLOT_LIMITS.partColumns ? "The graph has too many columns." : null);
  if (wrong) return no(wrong);
  if (r.y.some((n) => !d.cols.some((c) => c.name === n)) || (r.by !== undefined && !d.cols.find((c) => c.name === r.by)?.levels)) return no("A column the graph draws isn't there.");
  const lost = r.strongs?.find((s) => !d.cols.some((c) => c.levels?.includes(s)));
  if (lost !== undefined) return no(`Nothing in the graph is called ${lost}.`);
  try {
    const g = new Graph(r, d), now = new Map(f.facts(g).map((v) => [v.key, v]));
    for (const q of r.facts) {
      const v = q.key === undefined ? undefined : now.get(q.key);
      if (!v || q.kind !== "value" || q.cols.length || q.where !== undefined || q.parts || q.against || q.agrees || q.of !== undefined || q.pm !== undefined) return no(`${q.id} isn't a number this graph gives.`);
      if (!(Math.abs(v.value - q.value) <= 1e-9 * Math.max(1, Math.abs(v.value)))) return no(`${q.id} says ${q.text}, and the rows don't give that.`);
      const bad = [q.text, q.say].find((t) => t !== undefined && !gives(t, v));
      if (bad !== undefined) return no(`${q.id} prints as ${bad} and is ${q.value}.`);
    }
    for (const q of r.stated) {
      const bad = [q.text, q.say].find((t) => t !== undefined && !(Math.abs(Math.abs(alone(t)?.v ?? NaN) - Math.abs(q.value)) <= 1e-9 * Math.max(1, Math.abs(q.value))));
      if (bad !== undefined) return no(`${q.id} prints as ${bad} and is ${q.value}.`);
      if (q.quote && !quotes(q)) return no(`${q.id} says ${q.text}, and its sentence doesn't.`);
    }
    const title = fill(r.title, r), falls = r.facts.filter((q) => q.value < 0 && !/[-\\u2212]/.test(q.text) && /\\d/.test(q.text) && !fallsBy(r, q.id)).map((q) => q.text);
    return { ok: true, graph: { recipe: r, data: d }, unread: [], look: [...falls, ...(f.means(g, { title }).length ? [title] : [])] };
  } catch (e) {
    console.error("a form couldn't be checked", r.form, (e as Error).message);
    return no("The graph can't be drawn.");
  }
}
/** The one number a text is, or null when it holds none, or more than a number. */
const alone = (t: string) => {
  const all = written(t), [w] = all;
  return w && all.length === 1 && !t.slice(0, w.at).trim() && !t.slice(w.end).trim() ? w : null;
};
/** The sentence has the stated number, as the words of the graph were read: "42K" and "42,000" are one. */
const quotes = ({ value, quote }: Stated) => written(quote).some((w) => Math.abs(Math.abs(w.v) - Math.abs(value)) <= 1e-9 * Math.max(1, Math.abs(value)));
/** Whether a text gives a form's number: rounded to the place it is written to, in the number's own unit, or as a share in words that still holds ("nearly half"). */
function gives(t: string, v: Vouched): boolean {
  const share = portionAgain(t, v, false);
  if (share !== undefined) return share === t;
  const w = alone(t);
  if (!w) return false;
  const digits = /\\d[\\d,]*(?:\\.(\\d+))?|\\.(\\d+)/.exec(t), typed = Number(digits?.[0].replace(/,/g, "")), k = digits && typed ? Math.abs(w.v) / typed : 1;
  if (Math.abs(Math.abs(v.value) - Math.abs(w.v)) > 0.501 * k * 10 ** -(digits?.[1] ?? digits?.[2] ?? "").length + 1e-9 || (w.v < 0 && v.value > 0)) return false;
  // A small number in a word has no unit to ask about.
  if (!digits) return true;
  const tied = new Ties([{ ...v, value: w.v, of: undefined, whole: undefined }], "").tie(t);
  return !tied.loose.length && tied.words === "{F1}";
}

/**
 * Whether the words round a number say which way it goes"""),
])

sub("lib/store.ts",[('import type { PlotData } from "./graphs/recipe";','// Every way of drawing, for whatever a server page draws of what is stored here.\nimport "./graphs/forms/all";\nimport type { PlotData } from "./graphs/recipe";')])
sub("lib/graph-store.ts",[('import { PLOT_LIMITS, type PlotData','import "./graphs/forms/all";\nimport { PLOT_LIMITS, type PlotData')])

# words
sub("lib/graph-words.ts",[
('import type { PlotData, Recipe } from "./graphs/recipe";','import { Graph } from "@/components/graphs/draw/scene";\nimport { fill } from "@/components/graphs/draw/text";\nimport { formOf } from "./graphs/forms";\nimport { Ties } from "./graphs/forms/kit";\nimport type { PlotData, Recipe } from "./graphs/recipe";'),
(" * found somewhere: in the graph's own facts and names, or in a sentence of the write-up. Pure and small, so the\n * browser can ask the same questions as the server (lib/graph-check.ts)."," * found somewhere: in the graph's own facts and names, or in a sentence of the write-up. Pure, so the browser can ask\n * the same questions as the server (lib/graph-check.ts)."),
("  return stated.concat(wordsOf(recipe)","""  // A form that is a module of its own says what it vouches for, in the words a title would use: "week 26", "3 of 5".
  const own = formOf(recipe.form);
  if (own && rows) {
    const ties = new Ties(own.facts(new Graph(recipe, rows)), [...quotes, ...recipe.stated.map((s) => s.quote), ...Object.values(recipe.names)].join("\\n"), recipe.table);
    return stated.concat(wordsOf(recipe).flatMap(([field, text]) => ties.tie(fill(text, recipe)).loose.flatMap((t) => figures(t).slice(0, 1).map((f) => ({ field, n: f.n, words: t })))));
  }
  return stated.concat(wordsOf(recipe)"""),
])
