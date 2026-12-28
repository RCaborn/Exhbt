import { Graph } from "@/components/graphs/draw/scene";
import { isSided } from "@/components/graphs/draw/sided";
import { conditions, dayOf, match, type Condition } from "@/components/graphs/draw/slice";
import { date, fill } from "@/components/graphs/draw/text";
import { scaleOf } from "@/lib/graph-cells";
import { bears } from "./backed";
import { formOf } from "./forms";
import { portionAgain, Ties } from "./forms/kit";
import type { Form, Vouched } from "./forms/types";
import { between, fitLine, normaliseUnit, rankLink, stats, unitFactor } from "./num";
import { FORM_RULES, isForm, PLOT_LIMITS, PlotDataSchema, RecipeSchema, type Fact, type PlotData, type Recipe, type Stated } from "./recipe";
import { totalOf } from "./recount";
import { written } from "./written";

/**
 * A stored graph checked against its own rows, on the server, before it is saved and again before it is
 * drawn. A browser sends the recipe and the rows, so either could have been changed on the way: a number
 * in the recipe is only a claim until the rows give the same one. Nothing here mends anything. A graph
 * passes or is refused with a reason, and the page falls back to the plain `chart` beside it.
 *
 * What the rows can't settle is named in `unread`: a graph cut down from a longer file (Recipe.thin), a
 * slice of a column that wasn't kept, and the numbers the person's own writing gives (`stated`), which
 * the draft checks against their words (lib/exhbt/verify.ts).
 *
 * `look` holds the printed numbers that can be true and that these rows alone don't prove: an average the person's
 * own table makes over rows that aren't drawn, one of a rate, which is worked out from totals the graph hasn't got, and
 * how many people a table that isn't drawn counts. Each is held to what the rows allow, and the person is asked to look
 * at it before anyone else sees the graph.
 *
 * A form that is a module of its own (lib/graphs/forms) vouches for its own numbers, and is asked for each by its key
 * (`byItself`). Its code has to be there: a server loads every form, a browser the one it shows (lib/graphs/forms/one.ts).
 */
export type Rechecked = { ok: true; graph: { recipe: Recipe; data?: PlotData }; unread: string[]; look: string[] } | { ok: false; why: string };

const no = (why: string): Rechecked => ({ ok: false, why });

export function recheck(recipe: unknown, rows?: unknown): Rechecked {
  const parsed = RecipeSchema.safeParse(recipe);
  if (!parsed.success) return no("The recipe isn't in the right shape.");
  // A tile's sketch is a drawing, and a drawing is never taken from outside. drawSketch() makes it again.
  const r: Recipe = { ...parsed.data, sketch: undefined };
  const kept = rows ?? (r.data && "in" in r.data ? r.data.in : undefined);
  let data: PlotData | undefined;
  if (kept !== undefined) {
    const d = PlotDataSchema.safeParse(kept);
    if (!d.success) return no("The rows aren't in the right shape.");
    data = d.data;
  }

  const ids = [...r.facts, ...r.stated].map((q) => q.id),
    has = new Set(ids);
  if (has.size !== ids.length) return no("Two numbers share an id.");
  const points = [
    ...[r.title, r.note ?? "", ...r.minis.map((m) => m.title)].flatMap((t) => [...t.matchAll(/\{([FS]\d+)\}/g)].map((m) => m[1])),
    ...(r.steps ?? []),
    ...r.minis.map((m) => m.fact),
  ];
  for (const id of [...points, r.mark, r.guide?.at]) if (id !== undefined && !has.has(id)) return no(`${id} isn't one of the graph's numbers.`);
  for (const f of r.facts) {
    if (f.against !== undefined && !r.stated.some((q) => q.id === f.against)) return no(`${f.id} is measured from ${f.against}, and that isn't there.`);
    if (!settles(f, r.facts)) return no(`${f.id} is made of numbers that aren't there.`);
  }
  const own = isForm(r.form) ? undefined : formOf(r.form);
  if (own) return byItself(own, r, data);
  if (!isForm(r.form)) return no("Nobody here knows this kind of graph.");
  for (const q of [...r.facts, ...r.stated]) {
    const wrong = [q.text, "say" in q ? q.say : undefined].find((t) => t !== undefined && !prints({ ...q, text: t, say: undefined }, fallsBy(r, q.id)) && !asTyped({ ...q, text: t }, data));
    if (wrong !== undefined) return no(`${q.id} prints as ${wrong} and is ${q.value}.`);
  }
  // A stated number is copied out of a sentence, which goes with it until the graph is published.
  for (const q of r.stated) if (q.quote && !quoted(q)) return no(`${q.id} says ${q.text}, and its sentence doesn't.`);

  if (r.form === "few") {
    if (!r.y.length || r.y.some((id) => !has.has(id))) return no("A number the graph draws isn't there.");
    return { ok: true, graph: { recipe: r }, unread: r.facts.map((f) => f.id), look: [] };
  }
  if (!data) return no("The graph's rows aren't there.");
  const wrong = misfit(r, data);
  if (wrong) return no(wrong);

  const g = new Graph(r, data),
    unread: string[] = [],
    look: string[] = [],
    spare = new Set<string>(),
    thinned = !!r.thin && r.thin.of > data.rows;
  const odd = pointsWrong(g) ?? otherUnits(g);
  if (odd) return no(odd);
  // "Nothing" is the form that says the rows don't clearly differ. A graph renamed to it would say that of rows that do, so the rows are asked.
  if (r.form === "nothing" && !thinned && differs(g)) return no("The rows do differ, so the graph can't say nothing changed.");
  for (const f of r.facts) {
    // Where a line stands (a week, a day, no difference) is a place on a scale. It must be on the scale.
    if (f.id === r.guide?.at && f.kind === "min" && !f.where) {
      const on = g.val(f.cols[0]).filter((v): v is number => v !== null);
      if (f.value !== 0 && !(f.value >= Math.min(...on) && f.value <= Math.max(...on))) return no(`The line at ${f.text} is off the graph.`);
      if (f.value !== 0 && !cutsAt(g, f)) return no(`Nothing in the graph changes at ${f.text}, where the line is.`);
      if (!saysDay(g, f)) return no(`${f.id} prints as ${f.text} and is another day.`);
      continue;
    }
    // Where a line stood before the graph was given a limit in its place. Nothing prints it, so it goes, and the table can't call it the smallest.
    if (f.kind === "min" && !f.where && !points.includes(f.id) && r.mark !== f.id && !r.facts.some((q) => q.parts?.includes(f.id)) && !worked(g, f, r.facts)?.some((v) => near(v, f))) {
      spare.add(f.id);
      continue;
    }
    // "Sixty people asked": the write-up's own table counts them, and it isn't the one that is drawn.
    if (f.kind === "count" && !f.cols.length && !f.where && !f.parts) {
      look.push(f.say ?? f.text);
      continue;
    }
    if (!saidOf(g, f, r.facts)) return no(`${f.id} is said of rows its own numbers aren't of.`);
    const values = thinned ? null : worked(g, f, r.facts, r.stated);
    if (!saysDay(g, f)) return no(`${f.id} prints as ${f.text} and is another day.`);
    const same = f.agrees === undefined ? undefined : r.stated.find((q) => q.id === f.agrees);
    if (f.agrees !== undefined && !same) return no(`${f.id} agrees with ${f.agrees}, and that isn't there.`);
    if (same && !agree(g, f, same, values ?? [])) return no(`${f.id} says ${f.text}, and the write-up says ${same.text}.`);
    if (!values?.length) {
      unread.push(f.id);
      // The smallest and largest of every column are always kept, so even a cut-down graph can show a number is impossible.
      const ends =
        ["mean", "median", "p95", "min", "max"].includes(f.kind) && isNumber(g, f.cols[0]) ? stats(g.val(f.cols[0]).filter((v) => v !== null)) : null;
      if (ends && (f.value < ends.min - 1e-9 || f.value > ends.max + 1e-9)) return no(`${f.id} says ${f.text}, which is past every row.`);
    } else if (!values.some((v) => near(v, f) || ((sizeOf(f, r.facts) || f.kind === "diff") && near(-v, f)))) {
      if (!mayBe(g, f)) return no(`${f.id} says ${f.text}, and the rows don't give that.`);
      look.push(f.say ?? f.text);
    }
    if (!thinned && f.of !== undefined && !wholes(g, f).includes(f.of)) return no(`${f.id} is out of ${f.of}, and the rows don't give that.`);
  }
  return { ok: true, graph: { recipe: spare.size ? { ...r, facts: r.facts.filter((f) => !spare.has(f.id)) } : r, data }, unread, look };
}

/** What only the drawings of draw/ read. On a form of its own nobody checks them, so none may come with one. */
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
  if (r.form === "tree" && loops(d.cols.find((c) => c.name === "up")?.v ?? [])) return no("A fork can't hang from one of its own branches.");
  // A map as wide as nothing, or wider than the world: its places would lie so far apart that setting out their names never ends.
  if (r.form === "places" && ["w", "h"].some((k) => { const v = r.set?.[k]; return v !== undefined && !(typeof v === "number" && v > 0 && v < 1e6); })) return no("The size of this map isn't one a map can have.");
  // The squares of a map laid in squares stand where the engine put them, a few dozen across at most. The border round far-off ones is looked for square by square, and that never ends either.
  if (r.form === "places" && r.set?.map !== "ground" && ["x", "y"].some((n) => d.cols.find((c) => c.name === n)?.v?.some((v) => v !== null && !(v >= 0 && v < 100)))) return no("A place isn't on this map.");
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
    const title = fill(r.title, r), falls = r.facts.filter((q) => q.value < 0 && !/[-\u2212]/.test(q.text) && /\d/.test(q.text) && !fallsBy(r, q.id)).map((q) => q.text);
    return { ok: true, graph: { recipe: r, data: d }, unread: [], look: [...falls, ...(f.means(g, { title }).length ? [title] : [])] };
  } catch (e) {
    console.error("a form couldn't be checked", r.form, (e as Error).message);
    return no("The graph can't be drawn.");
  }
}
/** Whether following each row to the one it hangs from ever comes round again. */
const loops = (up: readonly (number | null)[]) => up.some((v, at) => {
  let k = v, n = 0;
  while (typeof k === "number" && k !== at && n++ <= up.length) k = up[k] ?? null;
  return typeof k === "number";
});
/** The one number a text is, or null when it holds none, or more than a number. */
const alone = (t: string) => {
  const all = written(t), [w] = all;
  return w && all.length === 1 && !t.slice(0, w.at).trim() && !t.slice(w.end).trim() ? w : null;
};
/** The sentence has the stated number, by the rule that found it there (backed.ts): "42K" and "42,000" are one, and so are "10 seconds" and the write-up's 9.9. */
const quotes = ({ text, quote }: Stated) => {
  const w = alone(text);
  return !!w && bears(quote, w);
};
/** Whether a text gives a form's number: rounded to the place it is written to, in the number's own unit, or as a share in words that still holds ("nearly half"). */
function gives(t: string, v: Vouched): boolean {
  const share = portionAgain(t, v, false);
  if (share !== undefined) return share === t;
  const w = alone(t);
  if (!w) return false;
  // Three risks of twelve are "a third", and "25%" once an edit has made that too far off.
  if (v.of && v.unit !== "%" && /^\d[\d.]*\s?%$/.test(t.trim())) return gives(t, { ...v, value: (100 * v.value) / v.of, unit: "%", of: undefined, whole: undefined });
  const digits = /\d[\d,]*(?:\.(\d+))?|\.(\d+)/.exec(t), typed = Number(digits?.[0].replace(/,/g, "")), k = digits && typed ? Math.abs(w.v) / typed : 1;
  if (Math.abs(Math.abs(v.value) - Math.abs(w.v)) > 0.501 * k * 10 ** -(digits?.[1] ?? digits?.[2] ?? "").length + 1e-9 || (w.v < 0 && v.value > 0)) return false;
  // A small number in a word has no unit to ask about.
  if (!digits) return true;
  const tied = new Ties([{ ...v, value: w.v, of: undefined, whole: undefined }], "").tie(t);
  return !tied.loose.length && tied.words === "{F1}";
}

/**
 * Whether the words round a number say which way it goes, so it is printed without its minus: "fell 1.8%", "0.12 s
 * faster", "43% softer than control". "A gap of 3 points" goes neither way, unless the words also say it rose.
 */
const LESS = /\b(?:fell|falls?|falling|fallen|drop(?:s|ped)?|lost|loss|loses|cut|cuts|down|off|less|fewer|lower|under|below|short|shorter|shrank|shrinks?|declined?|reduced|sank|slid|slipped|slowed|saved|shaved|knocked|faster|quicker|sooner|earlier|slower|smaller|lighter|cheaper|cooler|colder|quieter|weaker|younger|\w{3,}er than)\b/i,
  EVEN = /\b(?:gaps?|differ(?:ed|s|ences?|ent)?|apart|margin|lead|ahead|behind|separated?|changed?|shift(?:ed)?)\b/i,
  MORE = /\b(?:rose|rises?|risen|rising|up|gain(?:s|ed)?|grew|grown?|growth|climb(?:s|ed)?|increased?|more|higher|greater|longer|bigger|larger|above|extra|added)\b/i;
const fallsBy = (r: Recipe, id: string) => [r.title, r.note ?? "", ...(r.minis ?? []).map((m) => m.title)].some((t) => t.includes(`{${id}}`) && (LESS.test(t) || (EVEN.test(t) && !MORE.test(t))));

/** The rows a recipe points at by name are there: the ones drawn strong, and the one the note stands by. */
function pointsWrong(g: Graph): string | null {
  const r = g.r, has = (name: string) => g.data.cols.some((c) => c.name.toLowerCase() === name || [...(c.levels ?? []), ...(c.text ?? [])].some((l) => l.toLowerCase() === name));
  const lost = (r.strongs ?? []).find((s) => !has(s.toLowerCase()) && !r.y.some((y) => (r.names[y] ?? "").toLowerCase() === s.toLowerCase()));
  if (lost !== undefined) return `Nothing in the graph is called ${lost}.`;
  return r.noteOn !== undefined && !match(g.data, r.noteOn)?.some(Boolean) ? "The note stands by a row that isn't there." : null;
}
/** A number prints in its own column's unit, and a limit is in the unit of the scale it is drawn on: a graph in ms never holds a number in s. */
function otherUnits(g: Graph): string | null {
  const r = g.r;
  // "£21k" is in £k, and "£12.4k" can be said of a column in £.
  const end = (t: string) => {
    const m = /([£$€]?)\d[\d,.]*\s*([a-zA-Z\u00b5\u03bc\u00b0%][^\d]*)?$/.exec(t.trim());
    return m && (m[1] ?? "") + (m[2]?.trim() ?? "");
  };
  const other = (a?: string | null, b?: string) => !!a && !!b && a !== b && !(/^[£$€]$/.test(b) && a[0] === b) && unitFactor(a, b) !== 1;
  // How far one percentage is from another is in points.
  const points = (f: Fact, t: string, unit: string) => unit === "%" && f.kind === "diff" && /\bpoints?$/.test(t);
  // "£73,000 more" over a column in £k, and "43 seconds faster" over one of times: `step` is how many of the one make the other.
  const finer = (f: Fact, t: string): boolean => {
    const c = g.col(f.cols[0]), s = c?.unit ? { unit: c.unit, k: 1 } : c && scaleOf(c), to = normaliseUnit((end(t) || "").replace(/\s.*$/, ""));
    // Times are kept in minutes, or in hours where the scale says so.
    const from = s && "clock" in s && /^hours/.test(r.names.scale ?? "") ? "h" : s?.unit;
    return !!s && Math.abs((unitFactor(from, to) ?? 0) * s.k - f.step!) < 1e-6 * f.step!;
  };
  for (const f of r.facts) {
    const c = g.col(f.cols[0]), step = f.kind === "diff" && f.step !== undefined && c?.type !== "date";
    if (step && ![f.text, f.say].every((t) => !t || finer(f, t))) return `${f.id} says ${f.text}, and its gap is counted ${f.step} to the unit.`;
    if (step) continue;
    if (c?.unit && !["share", "percent", "count", "rows", "ratio", "link", "fit", "slope", "tail", "top"].includes(f.kind) && [f.text, f.say].some((t) => t && !clock(t) && !points(f, t, c.unit!) && !asTyped({ ...f, text: t }, g.data) && other(end(t), c.unit))) return `${f.id} says ${f.text}, and its column is in ${c.unit}.`;
  }
  const s = r.guide?.kind === "level" && r.stated.find((q) => q.id === r.guide!.at), c = g.col(r.guide?.axis === "x" ? r.x : r.y[0]);
  return s && (other(s.unit, c?.unit) || other(end(s.text), c?.unit)) ? `The line at ${s.text} is in another unit than ${c!.unit}.` : null;
}

/** An average that these rows allow and don't settle (`look`): over rows the graph says it leaves out, or of a rate. */
function mayBe(g: Graph, f: Fact): boolean {
  if (f.kind !== "mean" || !isNumber(g, f.cols[0])) return false;
  const on = match(g.data, f.where), v = g.val(f.cols[0]).filter((q, i): q is number => !!on?.[i] && q !== null), s = stats(v);
  if (!s) return false;
  const out = (g.r.notes ?? []).flatMap((t) => /\bnot shown: (.+)$/.exec(t)?.[1]?.split(/,\s*|\s+and\s+/).filter(Boolean) ?? []).length;
  if (!f.where && g.r.small && out) {
    // The rows left out would have to be ones like the rest.
    const each = (f.value * (v.length + out) - s.mean * v.length) / out, slack = (tolerance(f) * (v.length + out)) / out;
    return each >= s.min - slack && each <= s.max + slack;
  }
  // "Uses per 10,000 words": all the uses over all the words, where a long chapter counts for more than a short one.
  const rate = /\bper\b/i.test(`${f.cols[0]} ${g.r.names[f.cols[0]!] ?? ""}`);
  return rate && !!f.where && Math.abs(f.value - s.mean) <= Math.min(0.15 * Math.abs(s.mean), (s.max - s.min) / 2);
}

/** Whether the numbers a fact is made of are there, and none of them is made of the fact itself. */
function settles(f: Fact, all: Fact[], above: string[] = []): boolean {
  return (f.parts ?? []).every((id) => {
    const part = all.find((q) => q.id === id);
    return !!part && id !== f.id && !above.includes(id) && settles(part, all, [...above, f.id]);
  });
}

/** "Loans fell by 41%" prints without its minus, beside the change itself: the fact it is the size of. */
export const sizeOf = (f: Fact, all: Fact[]): Fact | undefined =>
  f.value > 0 ? all.find((q) => q !== f && q.kind === f.kind && q.value === -f.value && q.where === f.where && q.cols.join("|") === f.cols.join("|")) : undefined;

/**
 * Whether the rows of a "nothing" graph clearly differ, by the rule the engine makes one with (lib/graphs/facts.ts): two measures go together more than
 * chance would have them, or every two groups stand further apart than twice the standard error of their gap, by their averages and by their middles.
 * Among more than two groups the graph is about one pair, the two its marked number is the gap between, and those two are asked. Where it marks no such
 * pair, one pair that doesn't differ is enough to pass.
 */
function differs(g: Graph): boolean {
  const r = g.r, y = g.val(r.y[0]!), x = r.x ? g.val(r.x) : null;
  if (x) {
    const both = y.flatMap((v, i) => (v !== null && x[i] !== null ? [[x[i]!, v] as const] : [])), X = both.map((p) => p[0]), Y = both.map((p) => p[1]);
    return both.length > 2 && Math.abs(both.length <= 20_000 ? rankLink(X, Y) : (fitLine(X, Y)?.r ?? 0)) >= 2 / Math.sqrt(both.length);
  }
  const by = g.col(r.by), each = (by?.levels ?? []).flatMap((name, k) => {
    const s = stats(y.filter((v, i): v is number => v !== null && by!.v![i] === k));
    return s && s.n > 1 ? [{ ...s, name }] : [];
  });
  const apart = (a: (typeof each)[number], b: (typeof each)[number]) => Math.min(Math.abs(b.mean - a.mean), Math.abs(b.median - a.median)) >= 2 * Math.sqrt(a.sd ** 2 / a.n + b.sd ** 2 / b.n);
  // "Before" against "With the card": the two groups the marked gap is between, each named by the one condition its number has.
  const names = g.data.cols.map((c) => c.name), groupOf = (id: string) => {
    const cs = conditions(r.facts.find((f) => f.id === id)?.where, names) ?? [], c = cs.length === 1 ? cs[0]! : undefined;
    return c && c.op === "=" && (c.col || r.by) === r.by ? each.find((e) => e.name === c.value) : undefined;
  };
  const [a, b, ...more] = (r.facts.find((f) => f.id === r.mark)?.parts ?? []).map(groupOf);
  if (a && b && a !== b && !more.length) return apart(a, b);
  return each.length > 1 && each.every((a, i) => each.every((b, j) => i === j || apart(a, b)));
}

/** A gap or a distance is said of the rows its own two numbers are of, or of nothing. */
function saidOf(g: Graph, f: Fact, all: Fact[]): boolean {
  const names = g.data.cols.map((c) => c.name), of = (q: Fact | undefined) => (conditions(q?.where, names) ?? []).map((c) => `${c.col || g.r.x}${f.kind === "change" ? " " : c.op}${c.value}`);
  if (!f.parts?.length || !f.where) return true;
  return of(f).every((c) => f.parts!.some((id) => of(all.find((q) => q.id === id)).includes(c)));
}

/** The first day of the year 1 and the last of 9999, counted from 1970. */
const FIRST_DAY = -719162, LAST_DAY = 2932897;
/** The rows as a table: every column whole, every group real, every day a day, and the columns the form needs. */
function misfit(r: Recipe, d: PlotData): string | null {
  if (d.rows < 1 || d.rows > PLOT_LIMITS.rows) return "There are no rows, or more than a graph draws.";
  if (new Set(d.cols.map((c) => c.name)).size !== d.cols.length) return "Two columns share a name.";
  for (const c of d.cols) {
    if ((c.v ?? c.text)?.length !== d.rows || (c.text && c.text.length !== d.rows)) return `${c.name} doesn't have a value for each row.`;
    // One line drawn from a file with nothing to split it by is a single group with no name ("asked", by "name", levels [""]), and so is the one set of a graph of the student's own (decision 0058).
    const lone = c.levels?.length === 1 && c.levels[0] === "";
    if (c.levels && c.v?.some((v) => v !== null && (lone ? v !== 0 : !c.levels![v]))) return `${c.name} has a group with no name.`;
    if (c.type === "date" && c.v?.some((v) => v !== null && !(v >= FIRST_DAY && v <= LAST_DAY))) return `${c.name} has a day no calendar holds.`;
    if (c.at && (c.at.length !== c.levels?.length || c.at.some((v, i) => i > 0 && !(v > c.at![i - 1]!)) || !stepsFit(c.levels, c.at))) return `${c.name} doesn't say where each step stands.`;
  }
  // A form that is a module of its own answers for the rest itself (byItself).
  if (!isForm(r.form)) return null;
  const rule = FORM_RULES[r.form],
    col = (n: string) => d.cols.find((c) => c.name === n);
  const suits = (n: string, types: readonly string[]) => {
    const c = col(n);
    // Two measures against each other, where the one across is a time of day.
    if (c && n === r.x && r.form === "cloud" && (c.type === "date" || c.type === "order")) return true;
    // Readings either side of a line on the clock: "64% before midnight".
    if (c?.type === "date" && n === r.y[0] && isSided(r)) return true;
    return !!c && (types.includes(c.type) || (c.type === "group" && !c.levels && types.includes("number")));
  };
  if (r.x ? !suits(r.x, [...rule.x.types, ...(rule.x.max ? ["group"] : [])]) : rule.x.min) return "The column across doesn't suit the graph.";
  if (r.y.length < rule.y.min || r.y.length > Math.max(rule.y.max, 2) || r.y.some((n) => !suits(n, [...rule.y.types, "group"])))
    return "A measured column doesn't suit the graph.";
  if (r.by !== undefined && !col(r.by)?.levels) return "The groups aren't there.";
  // A scale that grows tenfold at a time has no place for nought.
  for (const n of [...(r.log?.includes("x") && r.x ? [r.x] : []), ...(r.log?.includes("y") ? r.y : [])]) if ((col(n)?.at ?? col(n)?.v ?? []).some((v) => v !== null && v <= 0)) return `${n} has a value the scale can't show.`;
  const off = isSided(r) ? offItsLine(r, d) : null;
  if (off) return off;
  // "" is none darker than another.
  const lead = r.strong && (col(r.by ?? "") ?? (r.form === "shares" ? col(r.x ?? "") : undefined))?.levels;
  if (lead && !lead.some((l) => l.toLowerCase() === r.strong!.toLowerCase())) return `Nothing in the graph is called ${r.strong}.`;
  if (r.holds !== undefined && !holdsUp(r, d)) return `The graph says it is of ${r.holds}, and nothing with it gives that number.`;
  return null;
}

const LOWER = /\b(?:before|under|below|less|fewer|earlier|younger|shorter|within|up to|at most|until)\b/i, UPPER = /\b(?:after|over|above|more|later|longer|older|at least|past|beyond)\b/i;
/** Shares either side of a line: the line stands where they are cut, they are all of one side, and "before midnight" is said of what is before it. */
function offItsLine(r: Recipe, d: PlotData): string | null {
  const names = d.cols.map((c) => c.name), dates = d.cols.find((c) => c.name === r.y[0])?.type === "date", said = r.names.share!;
  const line = r.stated.find((q) => q.id === r.guide!.at) ?? r.facts.find((q) => q.id === r.guide!.at);
  const cuts = r.facts.filter((f) => f.kind === "share").map((f) => (conditions(f.where, names) ?? []).filter((c) => c.col === r.y[0]));
  if (!line || cuts.some((c) => c.length !== 1 || !(Math.abs((dates ? dayOf(c[0]!.value) : Number(c[0]!.value)) - line.value) < 1e-6))) return "The line isn't where the shares are taken.";
  const sides = new Set(cuts.map((c) => c[0]!.op[0]));
  if (sides.size > 1) return "The shares are of both sides of the line.";
  // "Late" and "not before ten" don't say a side in a word that can be checked.
  const lower = LOWER.test(said), upper = UPPER.test(said), plain = lower !== upper && !/\b(?:no|not|never)\b|n['\u2019]t\b/i.test(said);
  return plain && !sides.has(lower ? "<" : ">") ? `The graph says ${said}, and its shares are of the other side.` : null;
}

/** Steps named by a number stand as far apart as their numbers say: 15.2, 25.1 and 34.8 °C, FY2020 to FY2024. */
function stepsFit(levels: string[], at: number[]): boolean {
  const n = levels.map((l) => /^\D*(-?\d+(?:\.\d+)?)\D*$/.exec(l)), bare = (m: RegExpExecArray) => m[0].replace(m[1]!, "#");
  // "Baseline" is where the counting starts. Months stand where the year puts them.
  if (n.some((m) => !m || bare(m) !== bare(n[0]!))) return /\d|^(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(levels[0]!) || at[0] === 0;
  if (levels.length < 3) return true;
  const v = n.map((m) => Number(m![1])), k = (at.at(-1)! - at[0]!) / (v.at(-1)! - v[0]!);
  return v.every((q, i) => Math.abs((q - v[0]!) * k - (at[i]! - at[0]!)) <= 1e-6 * Math.max(1, Math.abs(at.at(-1)! - at[0]!)));
}

/** "51 pupils" in "51 pupils in 3 groups": the drawn counts add up to it, or the write-up gives it, or each of them is in the rows as many times as it was measured. */
function holdsUp(r: Recipe, d: PlotData): boolean {
  const n = Number(/^(\d[\d,]*) \S/.exec(r.holds!)?.[1]!.replace(/,/g, ""));
  if (n > d.rows) return r.stated.some((q) => q.value === n) || d.cols.some((c) => !c.levels && c.v?.reduce<number>((a, v) => a + (v ?? 0), 0) === n);
  const k = d.rows / n;
  return [r.by, r.x].some((name) => {
    const v = d.cols.find((c) => c.name === name)?.v, each = new Map<number | null, number>();
    v?.forEach((q) => each.set(q, (each.get(q) ?? 0) + 1));
    // Eight plates with a disc of each of five mouthwashes, where one disc slid: 8, 7, 8, 8 and 8. Fewer are missing than there are groups.
    const gaps = each.size * n - d.rows;
    if (gaps > 0 && gaps < each.size && Math.max(...each.values()) === n) return true;
    // 24 areas before and after are 48 rows: 10, 10, 14 and 14 of them. 14 swatches at five times are 14 rows at each.
    if (!Number.isInteger(k) || k <= 1) return false;
    const alike = new Map<number, number>();
    for (const size of each.values()) alike.set(size, (alike.get(size) ?? 0) + 1);
    return each.size > 1 && [...alike.keys()].every((size) => size > 1) && [...alike.values()].every((times) => times % k === 0);
  });
}

/** Whether the sentence a stated number was copied from has it, in figures or in words as the reader of the write-up takes them: "fifteen", "a hundred and four". */
function quoted({ text, quote, pm }: Recipe["stated"][number]): boolean {
  const figures = (t: string) => [...t.matchAll(/\d+(?:,\d{3})*(?:\.\d+)?|\.\d+/g)].map((m) => Number(m[0].replace(/,/g, ""))),
    [n] = figures(text);
  if (pm !== undefined && !figures(quote).includes(pm)) return false;
  const w = alone(text);
  return n === undefined || figures(quote).includes(n) || written(quote).some((q) => q.v === n) || (!!w && bears(quote, w));
}
/** A number worked out from the rows and the write-up's own, said to be the same: they are, to the places the write-up gives and in its unit. */
function agree(g: Graph, f: Fact, s: Recipe["stated"][number], exact: number[]): boolean {
  if (s.of !== undefined && f.of !== undefined && f.kind !== "share" && s.of !== f.of) return false;
  const own = g.col(f.cols[0])?.unit, k = f.kind === "percent" || f.kind === "share" ? 1 : (unitFactor(s.unit?.replace(/\/[^/]*$/, ""), own?.replace(/\/[^/]*$/, "")) ?? 1);
  const places = /\.(\d+)/.exec(s.text)?.[1].length ?? 0;
  return [f.value, ...exact].some((v) => Math.abs(Math.abs(v / k) - Math.abs(s.value)) <= 0.501 * 10 ** -places + 1e-9);
}
/** A line that isn't at nothing stands where the graph's own numbers are cut in two, or where its rows go from one group to the next. */
function cutsAt(g: Graph, f: Fact): boolean {
  const [name] = f.cols, dates = g.col(name)?.type === "date", v = g.val(name);
  const ends = g.r.facts.flatMap((q) => conditions(q.where, g.data.cols.map((c) => c.name)) ?? []).filter((c) => (c.col || g.r.x) === name).map((c) => (dates ? dayOf(c.value) : Number(c.value)));
  // "Weeks 1 to 10" and "weeks 11 to 18" are cut at 10.5.
  if (ends.some((a) => a === f.value || ends.some((b) => a < b && (a + b) / 2 === f.value && !v.some((q) => q !== null && q > a && q < b)))) return true;
  return g.data.cols.some((c) => {
    if (!c.levels || c.levels.length < 2) return false;
    const on = c.levels.map((_, k) => v.filter((q, i): q is number => q !== null && c.v![i] === k)).filter((q) => q.length);
    return on.some((a) => on.some((b) => { const last = Math.max(...a), next = Math.min(...b); return last < f.value && next >= f.value && !v.some((q) => q !== null && q > last && q < next); }));
  });
}
/** A day prints as the day it is, however finely. */
function saysDay(g: Graph, f: Fact): boolean {
  if (g.col(f.cols[0])?.type !== "date" || !["min", "max", "value", "mean", "median"].includes(f.kind) || !/\d/.test(f.text)) return true;
  const plain = (t: string) => t.replace(/\b([A-Z][a-z]{2})[a-z]+\b/g, "$1").replace(/, \d\d:\d\d$/, "");
  return (["year", "quarter", "month", "day", "time"] as const).some((show) => plain(date(f.value, show)) === plain(f.text));
}

/** A time of day in words, in hours: midnight, noon, "9 am", "8.30pm". Null for anything else. */
function hourOf(t: string): number | null {
  if (/^\s*(?:midnight|noon|midday)\s*$/i.test(t)) return /midnight/i.test(t) ? 0 : 12;
  const m = /^\s*(1[0-2]|0?[1-9])(?:[:.]([0-5]\d))?\s*([ap])\.?m\.?\s*$/i.exec(t);
  return m && (Number(m[1]) % 12) + (m[3]!.toLowerCase() === "p" ? 12 : 0) + Number(m[2] ?? 0) / 60;
}

/** Whether a cell's number prints the way its own cell was typed: "£1.35m" beside "£850k" in a column of thousands. */
function asTyped(q: { text: string; kind?: string; cols?: string[]; where?: string }, d: PlotData | undefined): boolean {
  const c = q.kind === "value" ? d?.cols.find((x) => x.name === q.cols?.[0]) : undefined;
  if (!d || !c?.say || !c.v) return false;
  const on = match(d, q.where)?.flatMap((v, i) => (v ? [i] : [])) ?? [];
  return on.length === 1 && c.say[on[0]!]?.trim() === q.text.trim() && scaleOf(c) !== null;
}
/** The number a person reads is the number kept, to the places it is printed at. A day or a name prints as itself. */
function prints(q: { value: number; text: string; say?: string; of?: number }, less = false): boolean {
  return [q.text, q.say].every((t) => {
    // On a clock, or on a scale of hours.
    const hour = t === undefined ? null : hourOf(t);
    if (hour !== null) return [(q.value % 1) * 24, q.value % 24].some((v) => Math.min(Math.abs(v - hour), 24 - Math.abs(v - hour)) < 1e-6);
    const time = t === undefined ? null : clock(t);
    if (time) return time.is.some((v) => Math.abs(v - q.value) <= (v === time.is[0] ? time.step : 60 * time.step) + 1e-9) || Math.abs((q.value % 1) * 24 - time.is[0]!) <= time.step + 1e-6;
    const m = t === undefined || /[A-Za-z]{3}\s*\d{4}|\d{4}-\d\d|^\d{1,2} [A-Z][a-z]{2}|Q\d/.test(t) ? null : /\d[\d,]*(?:\.(\d+))?/.exec(t);
    // "5 of 6" for a share of 83.3%, and a bare year for its first day.
    if (!m || t === `${Math.round((q.value * (q.of ?? 0)) / 100)} of ${q.of}` || (/^\d{4}$/.test(t!) && dayOf(t!) === q.value)) return true;
    // A fall prints with its minus, and a rise without one. A number that rounds to nothing has neither.
    const said = Number(m[0].replace(/,/g, "")), minus = /[-\u2212]\s*[£$€]?$/.test(t!.slice(0, m.index));
    return Math.abs(said - Math.abs(q.value)) <= 0.501 * 10 ** -(m[1]?.length ?? 0) + 1e-9 && (said === 0 || minus === q.value < 0 || (less && !minus && q.value < 0));
  });
}
/**
 * "13:08", "07:20.4" and "13 min 8 s" are one length of time each, in the larger of its two units and then in the smaller.
 * `step` is half of the last place printed, in the larger unit. Null for anything else.
 */
export function clock(t: string): { is: [number, number]; step: number } | null {
  const m = /^[-\u2212]?(\d+):(\d\d(?:\.(\d+))?)$/.exec(t.trim()) ?? /^[-\u2212]?(\d+)\s*(?:min|h)\s+(\d+(?:\.(\d+))?)\s*(?:s|min)$/.exec(t.trim());
  if (!m || Number(m[2]) >= 60) return null;
  const sign = /^[-\u2212]/.test(t.trim()) ? -1 : 1, a = Number(m[1]), b = Number(m[2]);
  return { is: [sign * (a + b / 60), sign * (a * 60 + b)], step: (0.501 * 10 ** -(m[3]?.length ?? 0)) / 60 };
}

const places = (f: Fact) => /\.(\d+)/.exec(f.text)?.[1].length ?? 0;
/** How far a number may be from the one it was rounded from: half of the last place printed. */
const tolerance = (f: Fact) => { const t = clock(f.text); return t ? (Math.abs(t.is[0] - f.value) < 1 ? 1 : 60) * t.step : 0.501 * 10 ** -places(f); };
const near = (v: number, f: Fact) => Math.abs(v - f.value) <= tolerance(f) + 1e-9;

const text = (cs: Condition[]) => cs.map((c) => `${c.col} ${c.op} ${c.value}`).join(" and ");
const size = (on: boolean[]) => on.filter(Boolean).length;
const isNumber = (g: Graph, name: string | undefined) => {
  const c = g.col(name);
  return !!c?.v && !c.levels;
};
/** A part and the whole it is of, added up over the rows that have both. */
function parts(g: Graph, f: Fact, on: boolean[]): [number, number] | null {
  // A share of two counts drawn side by side names the part and its row: 14 of the 21 in "17 to 24 hours".
  const beside = f.kind === "share" && g.r.form === "shares" && g.r.y.length === 2 && f.cols[0] === g.r.y[0], [a, b] = beside ? g.r.y : f.cols;
  if (!isNumber(g, a) || !isNumber(g, b)) return null;
  const x = g.val(a),
    y = g.val(b);
  return on.reduce<[number, number]>(([p, q], v, i) => (v && x[i] !== null && y[i] !== null ? [p + x[i], q + y[i]] : [p, q]), [0, 0]);
}
/** What a count may be out of: the whole beside it, or its slice with one condition let go. */
function wholes(g: Graph, f: Fact): number[] {
  const cs =
      conditions(
        f.where,
        g.data.cols.map((c) => c.name),
      ) ?? [],
    rows = match(g.data, f.where),
    pair = rows && parts(g, f, rows);
  if (pair) return [pair[1]];
  // One cell of a table of counts is out of everything counted.
  const all = f.kind === "value" && isNumber(g, f.cols[0]) ? [g.val(f.cols[0]).reduce<number>((a, v) => a + (v ?? 0), 0)] : [];
  return [
    g.n,
    ...all,
    ...cs.map((c) => {
      const has = g.val(c.col);
      return size(match(g.data, text(cs.filter((q) => q !== c)))!.map((v, i) => v && has[i] !== null));
    }),
  ];
}

/** Every value the rows give for what a fact says it is, or null when its slice can't be read against them. */
function worked(g: Graph, f: Fact, all: Fact[], said: Recipe["stated"] = []): number[] | null {
  const cs = conditions(
      f.where,
      g.data.cols.map((c) => c.name),
    ),
    rows = match(g.data, f.where);
  if (!cs || !rows) return null;
  const of = (on: boolean[], n: string) => g.val(n).filter((v, i): v is number => on[i] && v !== null);
  const [a] = f.cols,
    nums = f.cols.filter((n) => isNumber(g, n)),
    pair = parts(g, f, rows);
  const middle = (on: boolean[], kind: "mean" | "median" | "p95" | "min" | "max") => (isNumber(g, a) ? (stats(of(on, a))?.[kind] ?? null) : null);
  const share = (on: boolean[]) => {
    const p = parts(g, f, on);
    return p?.[1] ? (100 * p[0]) / p[1] : null;
  };
  const one = (v: number | null) => (v === null ? null : [v]);

  switch (f.kind) {
    // How many rows a count is of, as well as how many there are.
    case "rows":
      return [size(rows), ...wholes(g, f)];
    case "mean":
    case "median":
    case "p95":
    case "min":
    case "max":
      return one(middle(rows, f.kind));
    // What the rows of one group add up to.
    case "sum": {
      const v = isNumber(g, a) ? of(rows, a) : [];
      return v.length ? [v.reduce((p, q) => p + q, 0)] : null;
    }
    // One cell of a small table: its slice must leave exactly one row.
    case "value": {
      const v = isNumber(g, a) ? of(rows, a) : [];
      return v.length === 1 ? v : null;
    }
    // How far one of the graph's own numbers stands from a level the write-up gives.
    case "past": {
      const from = all.find((q) => q.id === f.parts?.[0]),
        level = said.find((q) => q.id === f.against);
      return from && level ? (worked(g, from, all, said)?.map((v) => v - level.value) ?? null) : null;
    }
    case "count":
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
    case "share":
      return pair ? one(share(rows)) : cs.length ? wholes(g, f).map((n) => (100 * size(rows)) / n) : null;
    case "link":
    case "slope":
    case "fit": {
      if (nums.length < 2) return null;
      const y = g.val(nums[0]),
        x = g.val(nums[1]),
        on = rows.map((v, i) => v && x[i] !== null && y[i] !== null),
        X = of(on, nums[1]),
        Y = of(on, nums[0]),
        l = fitLine(X, Y);
      if (!l) return null;
      return f.kind === "slope" ? [l.slope * (f.step ?? 1)] : f.kind === "fit" ? [l.r ** 2] : [l.r, rankLink(X, Y)];
    }
    case "diff":
    case "percent":
    case "ratio":
    case "change": {
      // A gap may be said in a smaller unit than its column's, or in the years between two days.
      const far = (p: number, q: number) => (f.kind !== "diff" || f.step === undefined ? q - p : g.col(a)?.type === "date" ? between(p, q, f.step) : (q - p) * f.step);
      const gap = (p: number, q: number) => (f.kind === "percent" ? (100 * (q - p)) / p : f.kind === "ratio" ? Math.max(p / q, q / p) : far(p, q)),
        out: number[] = [];
      // The two numbers it says it is made of settle it.
      const two = f.parts?.map((id) => all.find((q) => q.id === id)) ?? [];
      if (two.length === 2 && two[0] && two[1]) {
        const [p, q] = two.map((t) => worked(g, t!, all, said));
        return p && q ? p.flatMap((x) => q.map((y) => gap(x, y))) : null;
      }
      // One level of a group against another, on the same measure.
      for (const c of g.data.cols)
        if (c.levels) {
          const rest = cs.filter((q) => q.col !== c.name),
            each = c.levels
              .map((value) => match(g.data, text([...rest, { col: c.name, op: "=", value }])))
              .filter((m): m is boolean[] => !!m && m.some(Boolean));
          const values = pair ? [each.map(share)] : (["mean", "median", "p95"] as const).map((k) => each.map((m) => middle(m, k)));
          for (const v of values) for (const p of v) for (const q of v) if (p !== null && q !== null && p !== q) out.push(gap(p, q));
        }
      // One measure against another, over the same rows.
      if (!pair || !f.of)
        for (const k of ["mean", "median"] as const) {
          const v = nums.map((n) => stats(of(rows, n))?.[k]);
          if (v[0] !== undefined && v[1] !== undefined) out.push(gap(v[0], v[1]));
        }
      // Or one of the graph's own numbers against another, each checked on its own.
      const own = all
        .filter((q) => ["mean", "median", "p95", "share", "value"].includes(q.kind) && q.cols[0] === a)
        .map((q) => worked(g, q, all, said)?.find((v) => near(v, q)) ?? null);
      for (const p of own) for (const q of own) if (p !== null && q !== null && p !== q) out.push(gap(p, q));
      return out;
    }
    default:
      return null;
  }
}
