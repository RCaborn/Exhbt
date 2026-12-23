import { Graph } from "@/components/graphs/draw/scene";
import { conditions, dayOf, match, type Condition } from "@/components/graphs/draw/slice";
import { date } from "@/components/graphs/draw/text";
import { fitLine, rankLink, stats, unitFactor } from "./num";
import { FORM_RULES, PLOT_LIMITS, PlotDataSchema, RecipeSchema, type Fact, type PlotData, type Recipe } from "./recipe";

/**
 * A stored graph checked against its own rows, on the server, before it is saved and again before it is
 * drawn. A browser sends the recipe and the rows, so either could have been changed on the way: a number
 * in the recipe is only a claim until the rows give the same one. Nothing here mends anything. A graph
 * passes or is refused with a reason, and the page falls back to the plain `chart` beside it.
 *
 * What the rows can't settle is named in `unread`: a graph cut down from a longer file (Recipe.thin), a
 * slice of a column that wasn't kept, and the numbers the person's own writing gives (`stated`), which
 * the draft checks against their words (lib/exhbt/verify.ts).
 */
export type Rechecked = { ok: true; graph: { recipe: Recipe; data?: PlotData }; unread: string[] } | { ok: false; why: string };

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
  for (const q of [...r.facts, ...r.stated]) if (!prints(q)) return no(`${q.id} prints as ${q.text} and is ${q.value}.`);
  // A stated number is copied out of a sentence, which goes with it until the graph is published.
  for (const q of r.stated) if (q.quote && !quoted(q)) return no(`${q.id} says ${q.text}, and its sentence doesn't.`);

  if (r.form === "few") {
    if (!r.y.length || r.y.some((id) => !has.has(id))) return no("A number the graph draws isn't there.");
    return { ok: true, graph: { recipe: r }, unread: r.facts.map((f) => f.id) };
  }
  if (!data) return no("The graph's rows aren't there.");
  const wrong = misfit(r, data);
  if (wrong) return no(wrong);

  const g = new Graph(r, data),
    unread: string[] = [],
    thinned = !!r.thin && r.thin.of > data.rows;
  for (const f of r.facts) {
    // Where a line stands (a week, a day, no difference) is a place on a scale. It must be on the scale.
    if (f.id === r.guide?.at && f.kind === "min" && !f.where) {
      const on = g.val(f.cols[0]).filter((v): v is number => v !== null);
      if (f.value !== 0 && !(f.value >= Math.min(...on) && f.value <= Math.max(...on))) return no(`The line at ${f.text} is off the graph.`);
      if (f.value !== 0 && !cutsAt(g, f)) return no(`Nothing in the graph changes at ${f.text}, where the line is.`);
      if (!saysDay(g, f)) return no(`${f.id} prints as ${f.text} and is another day.`);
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
    } else if (!values.some((v) => near(v, f) || (sizeOf(f, r.facts) && near(-v, f)))) return no(`${f.id} says ${f.text}, and the rows don't give that.`);
    if (!thinned && f.of !== undefined && !wholes(g, f).includes(f.of)) return no(`${f.id} is out of ${f.of}, and the rows don't give that.`);
  }
  return { ok: true, graph: { recipe: r, data }, unread };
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

/** A gap or a distance is said of the rows its own two numbers are of, or of nothing. */
function saidOf(g: Graph, f: Fact, all: Fact[]): boolean {
  const names = g.data.cols.map((c) => c.name), of = (q: Fact | undefined) => (conditions(q?.where, names) ?? []).map((c) => `${c.col || g.r.x}${f.kind === "change" ? " " : c.op}${c.value}`);
  if (!f.parts?.length || !f.where) return true;
  return of(f).every((c) => f.parts!.some((id) => of(all.find((q) => q.id === id)).includes(c)));
}

/** The rows as a table: every column whole, every group real, and the columns the form needs. */
function misfit(r: Recipe, d: PlotData): string | null {
  if (d.rows < 1 || d.rows > PLOT_LIMITS.rows) return "There are no rows, or more than a graph draws.";
  if (new Set(d.cols.map((c) => c.name)).size !== d.cols.length) return "Two columns share a name.";
  for (const c of d.cols) {
    if ((c.v ?? c.text)?.length !== d.rows || (c.text && c.text.length !== d.rows)) return `${c.name} doesn't have a value for each row.`;
    if (c.levels && c.v?.some((v) => v !== null && !c.levels![v])) return `${c.name} has a group with no name.`;
    if (c.at && (c.at.length !== c.levels?.length || c.at[0] !== 0 || c.at.some((v, i) => i > 0 && !(v > c.at![i - 1]!)))) return `${c.name} doesn't say where each step stands.`;
  }
  const rule = FORM_RULES[r.form],
    col = (n: string) => d.cols.find((c) => c.name === n);
  const suits = (n: string, types: readonly string[]) => {
    const c = col(n);
    return !!c && (types.includes(c.type) || (c.type === "group" && !c.levels && types.includes("number")));
  };
  if (r.x ? !suits(r.x, [...rule.x.types, ...(rule.x.max ? ["group"] : [])]) : rule.x.min) return "The column across doesn't suit the graph.";
  if (r.y.length < rule.y.min || r.y.length > Math.max(rule.y.max, 2) || r.y.some((n) => !suits(n, [...rule.y.types, "group"])))
    return "A measured column doesn't suit the graph.";
  if (r.by !== undefined && !col(r.by)?.levels) return "The groups aren't there.";
  // "" is none darker than another.
  const lead = r.strong && (col(r.by ?? "") ?? (r.form === "shares" ? col(r.x ?? "") : undefined))?.levels;
  if (lead && !lead.some((l) => l.toLowerCase() === r.strong!.toLowerCase())) return `Nothing in the graph is called ${r.strong}.`;
  if (r.holds !== undefined && !holdsUp(r, d)) return `The graph says it is of ${r.holds}, and nothing with it gives that number.`;
  return null;
}

/** "51 pupils" in "51 pupils in 3 groups": the drawn counts add up to it, or the write-up gives it. */
function holdsUp(r: Recipe, d: PlotData): boolean {
  const n = Number(/^(\d[\d,]*) \S/.exec(r.holds!)?.[1]!.replace(/,/g, ""));
  return n > d.rows && (r.stated.some((q) => q.value === n) || d.cols.some((c) => !c.levels && c.v?.reduce<number>((a, v) => a + (v ?? 0), 0) === n));
}

/** One to twelve, as the reader of the write-up takes them out of a sentence. */
const SPELT = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
/** Whether the sentence a stated number was copied from has it, in figures or as a word. */
function quoted({ text, quote, pm }: Recipe["stated"][number]): boolean {
  const figures = (t: string) => [...t.matchAll(/\d+(?:,\d{3})*(?:\.\d+)?|\.\d+/g)].map((m) => Number(m[0].replace(/,/g, ""))),
    [n] = figures(text);
  if (pm !== undefined && !figures(quote).includes(pm)) return false;
  return n === undefined || figures(quote).includes(n) || (!!SPELT[n] && new RegExp(`\\b${SPELT[n]}\\b`, "i").test(quote));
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

/** The number a person reads is the number kept, to the places it is printed at. A day or a name prints as itself. */
function prints(q: { value: number; text: string; say?: string; of?: number }): boolean {
  return [q.text, q.say].every((t) => {
    const m = t === undefined || /[A-Za-z]{3}\s*\d{4}|\d{4}-\d\d|^\d{1,2} [A-Z][a-z]{2}|Q\d/.test(t) ? null : /\d[\d,]*(?:\.(\d+))?/.exec(t);
    // "5 of 6" for a share of 83.3%, and a bare year for its first day.
    if (!m || t === `${Math.round((q.value * (q.of ?? 0)) / 100)} of ${q.of}` || (/^\d{4}$/.test(t!) && dayOf(t!) === q.value)) return true;
    // A fall prints with its minus, and a rise without one. A number that rounds to nothing has neither.
    const said = Number(m[0].replace(/,/g, "")), minus = /[-\u2212]\s*[£$€]?$/.test(t!.slice(0, m.index));
    return Math.abs(said - Math.abs(q.value)) <= 0.501 * 10 ** -(m[1]?.length ?? 0) + 1e-9 && (said === 0 || minus === q.value < 0);
  });
}

const places = (f: Fact) => /\.(\d+)/.exec(f.text)?.[1].length ?? 0;
const near = (v: number, f: Fact) => Math.abs(v - f.value) <= 0.501 * 10 ** -places(f) + 1e-9;

const text = (cs: Condition[]) => cs.map((c) => `${c.col} ${c.op} ${c.value}`).join(" and ");
const size = (on: boolean[]) => on.filter(Boolean).length;
const isNumber = (g: Graph, name: string | undefined) => {
  const c = g.col(name);
  return !!c?.v && !c.levels;
};
/** A part and the whole it is of, added up over the rows that have both. */
function parts(g: Graph, f: Fact, on: boolean[]): [number, number] | null {
  const [a, b] = f.cols;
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
    case "tail":
      return pair && f.of !== undefined ? [pair[0]] : cs.length ? [size(rows)] : null;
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
      const gap = (p: number, q: number) => (f.kind === "percent" ? (100 * (q - p)) / p : f.kind === "ratio" ? Math.max(p / q, q / p) : q - p),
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
