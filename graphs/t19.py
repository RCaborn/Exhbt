W='/home/user/Exhbt/.claude/worktrees/graphsix/'
def sub(p,pairs):
    s=open(W+p,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:200])
        s=s.replace(a,b)
    open(W+p,'w',encoding='utf-8').write(s)
sub('lib/graphs/recheck.ts',[
 ('''import { fitLine, rankLink, stats, unitFactor } from "./num";
import { FORM_RULES, PLOT_LIMITS, PlotDataSchema, RecipeSchema, type Fact, type PlotData, type Recipe } from "./recipe";
''','''import { between, fitLine, normaliseUnit, rankLink, stats, unitFactor } from "./num";
import { FORM_RULES, PLOT_LIMITS, PlotDataSchema, RecipeSchema, type Fact, type PlotColumn, type PlotData, type Recipe } from "./recipe";
import { totalOf } from "./recount";
import { cellNumbers, clocked, written } from "./written";
''',1),
 (''' * own table makes over rows that aren't drawn, and one of a rate, which is worked out from totals the graph hasn't
 * got. Each is held to what the rows allow, and the person is asked to look at it before anyone else sees the graph.
 */''',''' * own table makes over rows that aren't drawn, one of a rate, which is worked out from totals the graph hasn't got, and
 * how many people a table that isn't drawn counts. Each is held to what the rows allow, and the person is asked to look
 * at it before anyone else sees the graph.
 */''',1),
 ('''  for (const q of [...r.facts, ...r.stated]) if (!prints(q, fallsBy(r, q.id))) return no(`${q.id} prints as ${q.text} and is ${q.value}.`);
''','''  for (const q of [...r.facts, ...r.stated]) if (!prints(q, fallsBy(r, q.id)) && !asTyped(q, data)) return no(`${q.id} prints as ${q.text} and is ${q.value}.`);
''',1),
 ('''    if (!saidOf(g, f, r.facts)) return no(`${f.id} is said of rows its own numbers aren't of.`);
''','''    // "Sixty people asked": the write-up's own table counts them, and it isn't the one that is drawn.
    if (f.kind === "count" && !f.cols.length && !f.where && !f.parts) {
      look.push(f.say ?? f.text);
      continue;
    }
    if (!saidOf(g, f, r.facts)) return no(`${f.id} is said of rows its own numbers aren't of.`);
''',1),
 ('''  const points = (f: Fact, t: string, unit: string) => unit === "%" && f.kind === "diff" && /\\bpoints?$/.test(t);
''','''  const points = (f: Fact, t: string, unit: string) => unit === "%" && f.kind === "diff" && /\\bpoints?$/.test(t);
  // "£73,000 more" over a column in £k, and "43 seconds faster" over one in minutes: `step` is how many of the one make the other.
  const finer = (f: Fact, t: string, unit: string) => f.kind === "diff" && f.step !== undefined && unitFactor(unit, normaliseUnit(end(t) || "")) === f.step;
''',1),
 ('''[f.text, f.say].some((t) => t && !clock(t) && !points(f, t, c.unit!) && other(end(t), c.unit)))''','''[f.text, f.say].some((t) => t && !clock(t) && !points(f, t, c.unit!) && !finer(f, t, c.unit!) && !asTyped({ ...f, text: t }, g.data) && other(end(t), c.unit)))''',1),
 ('''/** One to twelve, as the reader of the write-up takes them out of a sentence. */
const SPELT = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
/** Whether the sentence a stated number was copied from has it, in figures or as a word. */
''','''/** Whether the sentence a stated number was copied from has it, in figures or in words as the reader of the write-up takes them: "fifteen", "a hundred and four". */
''',1),
 ('''  return n === undefined || figures(quote).includes(n) || (!!SPELT[n] && new RegExp(`\\\\b${SPELT[n]}\\\\b`, "i").test(quote));
}
''','''  return n === undefined || figures(quote).includes(n) || written(quote).some((w) => w.v === n);
}
''',1),
 ('''/** The number a person reads is the number kept, to the places it is printed at. A day or a name prints as itself. */
''','''/**
 * Whether a cell's number prints the way its own cell was typed: "£1.35m" beside "£850k" in a column of thousands. The
 * typed cells of that column must all be read as their numbers by one and the same factor.
 */
function asTyped(q: { text: string; kind?: string; cols?: string[]; where?: string }, d: PlotData | undefined): boolean {
  const c = q.kind === "value" ? d?.cols.find((x) => x.name === q.cols?.[0]) : undefined;
  if (!d || !c?.say || !c.v) return false;
  const on = match(d, q.where)?.flatMap((v, i) => (v ? [i] : [])) ?? [];
  return on.length === 1 && c.say[on[0]!]?.trim() === q.text.trim() && typedTrue(c);
}
function typedTrue(c: PlotColumn): boolean {
  let k: number | undefined;
  return c.say!.every((t, i) => {
    const v = c.v![i];
    if (!t.trim() || v === null || v === undefined) return true;
    const w = clocked(t, "min") ?? cellNumbers(t)[0], is = v / 10 ** (c.dp ?? 0);
    if (!w) return false;
    const said = w.v * (unitFactor(w.unit, /^£/.test(w.unit ?? "") ? "£" : w.unit) ?? 1), off = 0.501 * 10 ** -w.dp * (w.v ? said / w.v : 1);
    if (is === 0 || said === 0) return Math.abs(said) <= Math.abs(off) && is === 0;
    k ??= said / is;
    return Math.abs(said - is * k) <= Math.abs(off) + 1e-9 * Math.abs(said);
  });
}
/** The number a person reads is the number kept, to the places it is printed at. A day or a name prints as itself. */
''',1),
 ('''    case "count":
    case "tail":
      return pair && f.of !== undefined ? [pair[0]] : cs.length ? [size(rows)] : null;
''','''    case "count":
    case "tail": {
      if (pair && f.of !== undefined) return [pair[0]];
      // "Food and the venue together cost £1,075": two of the graph's own numbers added up.
      if (f.parts?.length === 2) {
        const [p, q] = f.parts.map((id) => worked(g, all.find((x) => x.id === id)!, all, said));
        return p && q ? p.flatMap((x) => q.map((y) => x + y)) : null;
      }
      // "104 animals taken in": everybody in the column they are counted in.
      return cs.length ? [size(rows)] : one(totalOf(g.data, f.cols));
    }
''',1),
 ('''      const gap = (p: number, q: number) => (f.kind === "percent" ? (100 * (q - p)) / p : f.kind === "ratio" ? Math.max(p / q, q / p) : q - p),
''','''      // A gap may be said in a smaller unit than its column's, or in the years between two days.
      const far = (p: number, q: number) => (f.kind !== "diff" || f.step === undefined ? q - p : g.col(a)?.type === "date" ? between(p, q, f.step) : (q - p) * f.step);
      const gap = (p: number, q: number) => (f.kind === "percent" ? (100 * (q - p)) / p : f.kind === "ratio" ? Math.max(p / q, q / p) : far(p, q)),
''',1),
])
