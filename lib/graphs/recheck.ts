import { Graph } from "@/components/graphs/draw/scene";
import { conditions, dayOf, match, type Condition } from "@/components/graphs/draw/slice";
import { fitLine, rankLink, stats } from "./num";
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
  for (const q of [...r.facts, ...r.stated]) if (!prints(q)) return no(`${q.id} prints as ${q.text} and is ${q.value}.`);

  if (r.form === "few") {
    if (r.y.length < 2 || r.y.some((id) => !has.has(id))) return no("A number the graph draws isn't there.");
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
      continue;
    }
    const values = thinned ? null : worked(g, f, r.facts);
    if (!values?.length) {
      unread.push(f.id);
      // The smallest and largest of every column are always kept, so even a cut-down graph can show a number is impossible.
      const ends =
        ["mean", "median", "p95", "min", "max"].includes(f.kind) && isNumber(g, f.cols[0]) ? stats(g.val(f.cols[0]).filter((v) => v !== null)) : null;
      if (ends && (f.value < ends.min - 1e-9 || f.value > ends.max + 1e-9)) return no(`${f.id} says ${f.text}, which is past every row.`);
    } else if (!values.some((v) => near(v, f))) return no(`${f.id} says ${f.text}, and the rows don't give that.`);
    if (!thinned && f.of !== undefined && !wholes(g, f).includes(f.of)) return no(`${f.id} is out of ${f.of}, and the rows don't give that.`);
  }
  return { ok: true, graph: { recipe: r, data }, unread };
}

/** The rows as a table: every column whole, every group real, and the columns the form needs. */
function misfit(r: Recipe, d: PlotData): string | null {
  if (d.rows < 1 || d.rows > PLOT_LIMITS.rows) return "There are no rows, or more than a graph draws.";
  if (new Set(d.cols.map((c) => c.name)).size !== d.cols.length) return "Two columns share a name.";
  for (const c of d.cols) {
    if ((c.v ?? c.text)?.length !== d.rows || (c.text && c.text.length !== d.rows)) return `${c.name} doesn't have a value for each row.`;
    if (c.levels && c.v?.some((v) => v !== null && !c.levels![v])) return `${c.name} has a group with no name.`;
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
  return null;
}

/** The number a person reads is the number kept, to the places it is printed at. A day or a name prints as itself. */
function prints(q: { value: number; text: string; say?: string; of?: number }): boolean {
  return [q.text, q.say].every((t) => {
    const m = t === undefined || /[a-z]{3}\s*\d{4}|\d{4}-\d\d|^\d{1,2} [A-Z][a-z]{2}|Q\d/.test(t) ? null : /\d[\d,]*(?:\.(\d+))?/.exec(t);
    // "5 of 6" for a share of 83.3%, and a bare year for its first day.
    if (!m || t === `${Math.round((q.value * (q.of ?? 0)) / 100)} of ${q.of}` || (/^\d{4}$/.test(t!) && dayOf(t!) === q.value)) return true;
    const said = Number(m[0].replace(/,/g, "")),
      step = 10 ** -(m[1]?.length ?? 0);
    // "about 1,200" may round to its last figure that isn't a nought.
    const noughts = m[1] ? 1 : 10 ** /0*$/.exec(m[0].replace(/,/g, ""))![0].length;
    return Math.abs(said - Math.abs(q.value)) <= 0.501 * step * noughts + 1e-9;
  });
}

const places = (f: Fact) => /\.(\d+)/.exec(f.text)?.[1].length ?? 0;
const near = (v: number, f: Fact) => Math.abs(Math.abs(v) - Math.abs(f.value)) <= 0.501 * 10 ** -places(f) + 1e-9;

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
  return [
    g.n,
    ...cs.map((c) => {
      const has = g.val(c.col);
      return size(match(g.data, text(cs.filter((q) => q !== c)))!.map((v, i) => v && has[i] !== null));
    }),
  ];
}

/** Every value the rows give for what a fact says it is, or null when its slice can't be read against them. */
function worked(g: Graph, f: Fact, all: Fact[]): number[] | null {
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
        .filter((q) => ["mean", "median", "p95", "share"].includes(q.kind) && q.cols[0] === a)
        .map((q) => worked(g, q, all)?.find((v) => near(v, q)) ?? null);
      for (const p of own) for (const q of own) if (p !== null && q !== null && p !== q) out.push(gap(p, q));
      return out;
    }
    default:
      return null;
  }
}
