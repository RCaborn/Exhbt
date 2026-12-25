import { above, type Apart, apart, squared } from "./behind";
import { settle, type Settled } from "./card";
import { chancePart } from "./chance";
import { choose, finish, TITLE_ASK, type Miss } from "./check";
import { count, LOOSE } from "./claims";
import { wordCount, type View } from "./choose";
import { layout, type Checked } from "@/components/graphs/draw";
import { figure } from "@/components/graphs/draw/figure";
import { brief, fill, number } from "@/components/graphs/draw/text";
import { laid, lengthText, moreBelow, tailSaid } from "./laid";
import { afterNumber } from "./measure";
import { turnOf } from "@/components/graphs/draw/order";
import { partSaid } from "@/components/graphs/draw/parts";
import { leadLine } from "@/components/graphs/draw/tells";
import { spell } from "./reader";
import { doubted, toldOf } from "./told";
import { component, scaleNames, setApart, typedHeading, unnamed, type Called } from "./scales";
import { match } from "@/components/graphs/draw/slice";
import { factsOf, whereOf, type Cond, type F } from "./facts";
import { kin, stretches, wordsOf } from "./likeness";
import { book, MONTH, plainName, plainNumber, round, squash, unitFactor, withUnit } from "./num";
import type { Behind, Cell, Copied, Plan, Split, Stat } from "./plan";
import type { Material } from "./read-all";
import { many } from "./reader";
import { FORM_RULES, PLOT_LIMITS, RecipeSchema, type FactKind, type Pick, type Recipe } from "./recipe";
import { has, type Col, type Table, sayCol } from "./table";
import { LASTS, nullWords } from "./text";
import { LAID } from "./shapes";
import { clockIn, clockSaid, clockWant, hoursIn } from "./times";
import { believable } from "./trust";
import { testCut } from "./sure";
import { heading, listed, lostRows, meanSaid, onlySaid, rowsSaid, workedOut, type Rows } from "./undrawn";

/**
 * Every measurement behind the copied numbers, with those numbers marked and printed on it. The readings go into a table
 * of their own under the write-up's names, today's checks make the recipe, and each copied number is worked out once more
 * from the rows that are drawn. A picture that can't give one back isn't drawn at all.
 */
export type Deep = {
  every: Checked | null;
  /** Which of the two the page shows first, and why: for the log. */
  show: "every" | "plain";
  why: string;
  misses: Miss[];
};
export function every(copied: Copied, behind: Behind, material: Material): Checked | null {
  return deep(copied, behind, material).every;
}

/**
 * What the drawing can do with readings: turn a scale over, leave room beside the last day or year, and print the name of
 * a stretch beside its level line (the recipe holds it in `names`, under the number's id). test/round5-every.mts holds
 * each of these to the drawing itself.
 */
export const CAN = { turn: true, days: true, names: true };

/** The most groups with their averages printed, lines side by side, stretches with a level line, points along a scale, and cases drawn one by one, things drawn by name; and the fewest pairs a cloud of them is worth. */
export const MOST = { groups: 8, lines: 5, stretches: 4, points: 24, cases: 200, pairs: 20, named: 30 } as const;

/* ---------------- the table of readings, under the write-up's names ---------------- */

/** One copied number on the new table: which it is, its slice, and how many readings it was worked out from. */
type Mine = {
  i: number;
  j: number;
  kind: FactKind;
  cols: string[];
  conds: Cond[];
  n: number;
  /** Not an average of the marks as drawn. */ own?: true;
};
type Built = {
  t: Table;
  v: View;
  facts: Mine[];
  parts?: { part: string; whole: string }[];
  pairs?: { diff: string; a: string; b: string }[];
  /** The copied numbers drawn as level lines, in order. */
  steps?: number[];
  guide?: Recipe["guide"];
  /** Rows picked out by code, and the words that say what they are. */
  aside?: { conds: Cond[]; text: string; n: number };
  notes?: string[];
  names?: Record<string, string>;
  /** The scale along the bottom goes up by multiplying. */
  times?: true;
  /** The slice that is drawn, where it isn't the whole match: one copied row of several. */
  part?: string;
  /** A line the shares are taken at, in the units of the scale drawn, and what a day number is made from where the scale is a clock or dates. */
  line?: { v: number; name: string; col: string; day?: { from: number; per: number; time: boolean } };
};
type Ask = {
  c: Copied;
  b: Behind;
  s: Apart;
  m: Material;
  rows: number;
  names: number;
  /** What each new column is really called, where its name had to be cut or changed to stand in a slice. */
  full: Record<string, string>;
  Y: string;
  G: string;
  unit?: string;
  scale: number;
} & Rows;
const numbers = (name: string, v: number[], unit: string | undefined, dp: number, more: Partial<Col> = {}): Col => ({
  name,
  short: name,
  say: name,
  type: "number",
  ...(unit ? { unit } : {}),
  dp,
  raw: v.map((q) => (Number.isNaN(q) ? "" : String(q))),
  num: Float64Array.from(v),
  gaps: v.filter((q) => Number.isNaN(q)).length,
  ...more,
});
const groupsOf = (name: string, levels: string[], lv: number[], more: Partial<Col> = {}): Col => ({
  name,
  short: name,
  say: name,
  type: "group",
  dp: 0,
  raw: lv.map((k) => levels[k] ?? ""),
  levels,
  lv: Int16Array.from(lv),
  gaps: lv.filter((k) => k < 0).length,
  ...more,
});
const tableOf = (from: Table, n: number, cols: Col[], rowName: string): Table => ({
  id: "T1",
  from: from.from,
  n,
  cols,
  left: [],
  keep: new Uint8Array(n).fill(1),
  notes: [],
  rowName,
  rowSaid: true,
  made: true,
});
const view = (form: View["form"], y: string[], more: Partial<View> = {}): View => ({ form, table: "T1", y, only: [], score: 1, ...more });
/** The scale a column runs along, with its own kind kept: a date stays a date. */
const alongOf = (name: string, from: Col, rows: number[]): Col => ({
  ...numbers(
    name,
    rows.map((i) => from.num![i]!),
    from.unit,
    from.dp,
  ),
  type: from.type === "date" || from.type === "order" ? from.type : "number",
  ...(from.grain ? { grain: from.grain } : {}),
  ...(from.type === "order" && from.levels && from.lv
    ? { raw: rows.map((i) => from.raw[i]!), levels: from.levels, lv: Int16Array.from(rows, (i) => from.lv![i]!), ordered: true }
    : {}),
});

const cap = (s: string) => (/^[a-z][A-Z]/.test(s) ? s : s.charAt(0).toUpperCase() + s.slice(1)),
  low = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const dpOf = (c: Copied) => Math.max(0, ...c.rows.flatMap((r) => r.cells.map((q) => q?.dp ?? 0)));
/** Decimals enough to hold these values, and no more than two past what the write-up prints. */
function places(v: number[], printed: number): number {
  for (let d = 0; d < printed + 2; d++) {
    const f = 10 ** d;
    if (v.every((q) => Number.isNaN(q) || Math.abs(q * f - Math.round(q * f)) < 1e-6 * Math.max(1, Math.abs(q * f)))) return d;
  }
  return printed + 2;
}
/** "mm:ss" after a measure: the scale these times are drawn on counts in minutes or hours. */
const CLOCKED = /[\s,;]*[([]?\b(?:h{1,2}:)?m{1,2}:s{1,2}\b[)\]]?|[\s,;]*[([]?\bh{1,2}:m{1,2}\b[)\]]?/gi;
/** What one reading measures: each dot is one cube's strength, and only the line through them is a mean. */
const reading = (measure: string) =>
  cap(
    measure
      .replace(CLOCKED, "")
      .replace(/^(?:the )?(?:mean|average|avg\.?|median|typical|total)\s+(?=\S)/i, "")
      .replace(/\s*\((?:mean|average|median)\)|,\s*(?:(?:group|class|cohort|overall|condition) )?(?:mean|average|median)s?(?=\s*(?:,|$))/gi, "")
      .replace(/,\s*(?:mean|average|median)\s+(?=(?:on|out|from)\b)/i, ", ")
      .trim() || measure,
  );
/** A name that can stand in a slice: no signs in it, cut where a word ends, and nothing else called the same. The whole of it goes on the page. */
function called(a: Ask, want: string, taken: string[]): string {
  const said = want.replace(/\s+/g, " ").trim() || "Value";
  let s = said
    .replace(/[<>=!{}]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^__proto__$/, "proto");
  if (s.length > PLOT_LIMITS.nameChars)
    s = s
      .slice(0, PLOT_LIMITS.nameChars + 1)
      .replace(/\s+\S*$/, "")
      .replace(/(?:[\s,]+(?:a|an|the|of|from|to|in|on|at|by|for|and|or|per|with))+$/i, "")
      .slice(0, PLOT_LIMITS.nameChars);
  const clash = (n: string) => taken.some((t) => t.toLowerCase() === n.toLowerCase() || t.toLowerCase().includes(` and ${n.toLowerCase()}`));
  let n = s;
  for (let k = 2; clash(n) && k < 99; k++) n = `${s.slice(0, PLOT_LIMITS.nameChars - 3)} ${k}`;
  if (n !== said) a.full[n] = said;
  return n;
}
const KIND: Partial<Record<Stat, FactKind>> = { mean: "mean", median: "median", p95: "p95", highest: "max", lowest: "min" };
const written = (c: Cell, unit?: string) =>
  `${c.bound === "<" || c.bound === ">" ? c.bound : ""}${withUnit(plainNumber(c.v, c.dp), unit)}${c.bound === "+" ? "+" : ""}`;

/** The column a set of stretches is cut from, and where each begins and ends. */
function run(split: Split | undefined, t: Table): { x: Col; at: [number, number][] } | null {
  if (!split || (split.kind !== "ranges" && split.kind !== "levels")) return null;
  const g = t.cols.find((c) => c.name === split.col)!;
  if (split.kind === "ranges") return g?.num ? { x: g, at: split.ranges } : null;
  const x = g?.spans && t.cols.find((c) => c.name === g.spans!.on);
  if (!x?.num || !g.lv) return null;
  const at = split.levels.map((l): [number, number] => {
    const k = g.levels!.indexOf(l);
    let lo = Infinity,
      hi = -Infinity;
    for (let i = 0; i < t.n; i++)
      if (g.lv![i] === k && has(x, i)) {
        lo = Math.min(lo, x.num![i]!);
        hi = Math.max(hi, x.num![i]!);
      }
    return [lo, hi];
  });
  return at.every(([lo, hi]) => lo <= hi) ? { x, at } : null;
}
const dayAs = (n: number) => new Date(Math.floor(n) * 864e5).toISOString().slice(0, 10);
/** A time of day has no day of its own, so all of them stand on the same one, which nobody is shown. */
const TODAY = Date.UTC(2000, 0, 1) / 864e5,
  clockAs = (n: number) => `${new Date(Math.round(n * 1440) * 6e4).toISOString().slice(0, 16)}Z`;
const YEAR = /^(?:1[4-9]|20)\d\d$/,
  DATED = new RegExp("\\b(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*\\b|\\d[/.-]\\d{1,2}[/.-]\\d", "i");
type Scale = {
  at: number[];
  grain?: "year" | "month" | "day" | "time";
  /** Each reading stands at the middle of a stretch. */ middle?: true;
  /** Or at its start: "6 to 7 am" at six. */ start?: true;
};
/** Where names stand along a scale whose own numbers a reader will see: the number in the name, the middle of a stretch, a year or a day. A name with no number in it stands nowhere. */
function standing(side: { name: string; at?: number }[], on: { x: Col; at: [number, number][] } | null, few = true): Scale | null {
  const names = side.map((x) => x.name.trim()),
    given = side.every((x) => x.at !== undefined) ? side.map((x) => x.at!) : null;
  if (names.every((n) => YEAR.test(n))) return { at: names.map((n) => Date.UTC(Number(n), 0, 1) / 864e5), grain: "year" };
  if (given && names.every((n) => DATED.test(n)))
    return given.every((v) => v > 0 && v < 50000 && v > 3000) ? { at: given.map(Math.floor), grain: "day" } : null;
  // Hours of one day, in order: on past midnight they would need a date, and there is none to give.
  const hours = names.map((n) => hoursIn(n, false));
  if (names.length > 2 && hours.every((q, i) => q && (!i || q.a > hours[i - 1]!.a)))
    return {
      at: hours.map((q) => Date.parse(clockAs(TODAY + q!.a / 24)) / 864e5),
      grain: "time",
      ...(hours.some((q) => q!.b !== undefined) ? { start: true as const } : {}),
    };
  // Months a date column was cut into, each at its first day, where there are too many to stand as groups under their own names.
  if (
    !few &&
    on?.x.type === "date" &&
    names.length > 2 &&
    on.at.every(([lo, hi]) => dayAs(lo).slice(0, 7) === dayAs(hi).slice(0, 7)) &&
    new Set(on.at.map(([lo]) => dayAs(lo).slice(0, 7))).size === names.length &&
    names.every((n) => new RegExp(`\\b${MONTH}\\b`, "i").test(n))
  )
    return { at: on.at.map(([lo]) => Date.parse(`${dayAs(lo).slice(0, 7)}-01`) / 864e5), grain: "month" };
  const plain = names.map((n) => /^[£$€]?(\d[\d,]*(?:\.\d+)?)\s*([^\d\s,.-][^\d]{0,11})?$/.exec(n));
  if (plain.every(Boolean) && new Set(plain.map((q) => q![2] ?? "")).size === 1) return { at: plain.map((q) => Number(q![1]!.replace(/,/g, ""))) };
  // "Week 4" stands at 4, and a control at 0. A month or a weekday has a place in the order and no number of its own.
  if (given)
    return given.filter((v, i) =>
      names[i]!.replace(/(?<=\d),(?=\d)/g, "")
        .match(/\d+(?:\.\d+)?/g)
        ?.some((t) => Number(t) === v),
    ).length >=
      given.length - (given.includes(0) ? 1 : 0)
      ? { at: given }
      : null;
  const sp = stretches(names);
  if (sp?.at.every((q) => Number.isFinite(q.lo + q.hi))) return { at: sp.at.map((q) => (q.lo + q.hi) / 2), middle: true };
  return on && on.x.type !== "date" ? { at: on.at.map(([lo, hi]) => (lo + hi) / 2), middle: true } : null;
}
/** A stretch as the rows between its first reading and its last, in the grammar of a slice. */
const between = (X: string, x: Col, rows: number[]): string => {
  const v = rows.map((i) => x.num![i]!),
    say = (n: number) => (x.type === "date" ? dayAs(n) : x.type === "order" && x.levels && x.lv ? x.levels[x.lv[rows[v.indexOf(n)]!]!]! : String(n));
  return `${X} >= ${say(Math.min(...v))} and ${X} <= ${say(Math.max(...v))}`;
};

/** Words that only place a stretch on its scale. */
const PLACING =
  /^(?:the|a|and|of|in|at|to|up|than|less|more|fewer|under|over|below|above|plus|before|after|from|until|till|since|between|onwards?|on|first|last|early|late|end|wks?|weeks?|days?|months?|yrs?|years?|hrs?|hours?|mins?|minutes?|secs?|seconds?|ages?|aged)$/i;
/** What a stretch's name says that the scale under it can't: "In the town" of "In the town (Chapters 1 to 7)", "Before" of "Before (wk 1-10)", nothing of "Weeks 11 to 18" or "May to July". */
export function beyond(name: string, X: string): string {
  const dated = new RegExp(`^${MONTH}$`, "i"),
    bare = name
      .replace(/\s*[([]([^)\]]*)[)\]]\s*$/, (all, held: string) =>
        /\d/.test(held) || held.split(/[^A-Za-z]+/).some((w) => dated.test(w)) ? "" : all,
      )
      .trim(),
    scale = wordsOf(X).words;
  // Where it holds a number or a month, only a word of another kind says more.
  const says = (t: string) => {
    const w = t.replace(/(\d)\s*[A-Za-z\u00b5\u00b0%]{1,3}\b/g, "$1").match(/[A-Za-z]{2,}/g) ?? [];
    return /\d/.test(t) || w.some((q) => dated.test(q))
      ? w.some((q) => !PLACING.test(q) && !dated.test(q) && !scale.some((z) => kin(z, q.toLowerCase()) >= 0.8))
      : w.length > 0;
  };
  const own = bare.split(/\s*[:;]\s+|,\s+|\s+[-\u2013\u2014]\s+/).filter((t) => !/\d/.test(t) && says(t));
  return !says(bare) ? "" : /\d/.test(bare) && own.length === 1 ? cap(own[0]!) : bare;
}

/* ---------------- the pictures ---------------- */

/** Statistics of the same readings: how they spread, with the copied ones marked. */
function spread(a: Ask): Built | null {
  const split = a.b.rows?.kind === "stats" ? a.b.rows : a.b.across?.kind === "stats" ? a.b.across : null;
  if (!split) return null;
  const down = split === a.b.rows,
    sets = down ? a.names : a.rows,
    other = down ? a.c.across.map((q) => q.name) : a.c.rows.map((r) => r.name);
  if (sets < 2 || sets > 3) return null;
  const first = Array.from({ length: sets }, (_, g) => a.s.cells.find((q) => (down ? q.j : q.i) === g)!);
  if (first.some((q) => !q?.y?.num)) return null;
  const v = first.flatMap((q) => q.rows.map((r) => q.y!.num![r]! * a.scale)),
    G = called(a, down || !a.c.rowIs ? "Set" : a.G, [a.Y, ...other]),
    marked = a.s.cells.filter((q) => KIND[q.stat] && a.c.rows[q.i]!.cells[q.j]),
    rest = [...new Set(a.s.cells.filter((q) => !KIND[q.stat]).map((q) => (down ? a.c.rows[q.i]!.name : a.c.across[q.j]!.name)))];
  return {
    t: tableOf(
      a.s.t,
      v.length,
      [
        groupsOf(
          G,
          other,
          first.flatMap((q, g) => q.rows.map(() => g)),
        ),
        numbers(a.Y, v, a.unit, places(v, dpOf(a.c))),
      ],
      a.row,
    ),
    v: view("spreads", [a.Y], { by: G }),
    ...(rest.length ? { notes: [`Not marked: ${listed(rest)}.`] } : {}),
    facts: marked.map((q) => ({
      i: q.i,
      j: q.j,
      kind: KIND[q.stat]!,
      cols: [a.Y, G],
      conds: [{ col: G, op: "=", value: other[down ? q.j : q.i]! }],
      n: q.rows.length,
    })),
  };
}

/** The same people or things measured twice: one against the other, with the line of no difference, and each one's own difference under it. */
function twice(a: Ask): Built | null {
  const [p, q] = a.s.cells;
  if (
    a.rows * a.names !== 2 ||
    !a.b.both ||
    a.b.stat !== "mean" ||
    !p?.y?.num ||
    !q?.y?.num ||
    p.rows.length < MOST.pairs ||
    p.rows.some((r, k) => r !== q.rows[k])
  )
    return null;
  const at = [p, q].map((c) => c.rows.map((r) => c.y!.num![r]! * a.scale)) as [number[], number[]],
    name = [p, q].map((c) => (a.names === 1 ? a.c.rows[c.i]!.name : a.c.across[c.j]!.name)),
    kinds = new Set(at[1]).size;
  if (kinds <= 24 && p.rows.length >= 2.5 * kinds) return null;
  const mean = [p, q].map((c) => written(a.c.rows[c.i]!.cells[c.j]!, a.unit)),
    Y = called(a, name[0]!, []),
    X = called(a, name[1]!, [Y]),
    cols = [Y, X].map((n, k) => numbers(n, at[k]!, a.unit, places(at[k]!, dpOf(a.c)))),
    /* Neither scale says what was timed: "Phone on desk, reaction time". */ what = squash(a.c.measure.replace(/^(?:mean|average|median)\s+/i, "")),
    full = (k: number) =>
      what && what.split(" ").length < 6 && !name[k]!.toLowerCase().includes(what.toLowerCase())
        ? `${name[k]!}, ${what.charAt(0).toLowerCase()}${what.slice(1)}`
        : name[k]!,
    axis = (k: number) => `${full(k)} (average ${mean[k]})`;
  return {
    t: tableOf(a.s.t, p.rows.length, cols, a.thing),
    v: view("cloud", [Y], { x: X }),
    guide: { kind: "same" },
    names: { [Y]: axis(0), [X]: axis(1), measure: a.Y },
    facts: [Y, X].map((n, k) => ({ i: [p, q][k]!.i, j: [p, q][k]!.j, kind: "mean" as const, cols: [n], conds: [], n: p.rows.length })),
  };
}

/** What a filled dot counts, in the words the rows have over them: "Under 7 hours, % of students" says what "Under 7 hours" leaves out. */
const over = (scale: string) => (scale.length <= 2 * PLOT_LIMITS.nameChars ? { names: { scale } } : {});
/** "Visitors under 18", out of visitors, is "under 18" after its percentage. */
const ofThem = (part: string, whole: string) => {
  const p = part.trim(),
    w =
      whole
        .toLowerCase()
        .match(/[a-z'\u2019-]+/g)
        ?.filter((q) => /^(?:people|children|men|women)$|[^s]s$/.test(q))
        .pop() ?? "";
  return w.length > 2 && p.toLowerCase().startsWith(`${w} `) ? p.slice(w.length + 1) : p;
};
/**
 * A share whose line is a number or a time the words name: every reading on its own scale, a strip for each group, and the
 * line through them all. The share is said on the side that counts. No average is drawn, because none was given.
 */
function sides(a: Ask): Built | null {
  const S = a.s.t,
    cut = a.b.cut,
    num = cut && S.cols.find((c) => c.name === a.b.y[0])?.cut?.num,
    of = cut && S.cols.find((c) => c.name === cut.of),
    shares = a.c.kind === "shares";
  if (!cut || !num || !of || a.b.stat !== "share" || a.b.ofYes || a.b.each) return null;
  const cells = a.s.cells.filter((x) => (shares ? x.j === 1 : a.c.rows[x.i]!.cells[x.j])),
    names = cellNames(a, cells),
    n = cells.reduce((s, x) => s + x.rows.length, 0),
    clock = cut.as === "clock",
    days = cut.as === "date";
  if (!names || cells.length > MOST.groups || (shares && cells.length < a.rows)) return null;
  if (!shares && (a.unit !== "%" || a.scale !== 100 || cells.some((x) => x.rows.length < PLOT_LIMITS.shareRows))) return null;
  // A clock is counted in minutes until it is drawn, and each day of dates is a whole number. A file in minutes is drawn in the hours the write-up speaks of.
  const k = clock ? 60 : (cut.to?.by ?? 1),
    head = heading(S, of),
    unit = cut.to?.unit ?? cut.unit,
    v = cells.flatMap((x) => x.rows.map((i) => Number((num[i]! * k).toFixed(4)))),
    at = Number((cut.v * k).toFixed(4)),
    Y = called(a, head, names),
    G = called(a, a.G, [Y, ...names]),
    one = cells.length < 2 && !a.c.rowIs;
  const say = low(shares ? ofThem(a.c.across[0]!.name, a.c.across[1]!.name) : cut.say),
    dp = clock || days ? places(v, 2) : cut.to ? places(v, 4) : places(v, Math.max(of.dp, 2));
  // A bare number is named by its scale: "Age 18", "pH 7".
  const name = !/^[-\u2212]?[\d.,]+$/.test(cut.name)
    ? cut.name.replace(/, ([-\u2212]?[\d.,]*\d)$/, (_, n: string) => `, ${withUnit(n, unit)}`)
    : head.split(" ").length < 3
      ? `${head} ${cut.name}`
      : withUnit(cut.name, unit);
  // Where the counts take a reading on the line itself another way than the words do, the page says which.
  const exact = cut.exact
    ? [
        `${/^[aeiou]/i.test(a.row) ? "An" : "A"} ${a.row} ${days ? "on" : "at exactly"} ${low(cut.name)} ${cut.exact === "in" ? "counts" : "doesn't count"} as "${say}" here.`,
      ]
    : [];
  return {
    t: tableOf(
      S,
      n,
      [
        groupsOf(
          G,
          names,
          cells.flatMap((x, g) => x.rows.map(() => g)),
          { ordered: !!stretches(names) },
        ),
        numbers(Y, v, clock || days ? undefined : unit, dp),
      ],
      a.row,
    ),
    v: view("marks", [Y], one ? {} : { by: G }),
    notes: [...exact, ...(shares ? [] : blanks(a))],
    names: { share: /^[£$€\d]/.test(say) ? `at ${say}` : say },
    line: {
      v: at,
      name,
      col: Y,
      ...(clock ? { day: { from: TODAY, per: 1440, time: true } } : days ? { day: { from: 0, per: 1, time: false } } : {}),
    },
    facts: cells.map((x, g) => ({
      i: x.i,
      j: shares ? 0 : x.j,
      kind: "share" as const,
      cols: one ? [Y] : [Y, G],
      conds: [...(one ? [] : [{ col: G, op: "=" as const, value: names[g]! }]), { col: Y, op: cut.op, value: String(at) }],
      n: x.rows.length,
    })),
  };
}
/** Part of a whole: each one a dot, filled or open. */
function cases(a: Ask): Built | null {
  if (a.b.stat !== "share" || !a.b.yes) return null;
  if (a.c.kind !== "shares") return rated(a);
  const S = a.s.t,
    q = S.cols.find((c) => c.name === a.b.y[0]),
    of = a.s.cells.filter((x) => x.j === 1),
    yes = (i: number) => a.b.yes!.includes(q!.levels![q!.lv![i]!]!);
  if (!q?.levels || !q.lv || of.length !== a.rows || a.rows < 2 || a.rows > MOST.groups) return null;
  // Of all the yeses: each group's own are filled, and everybody else's are open.
  const part = (i: number) => a.s.cells.find((z) => z.i === i && z.j === 0)!.rows,
    all = a.b.ofYes ? of.flatMap((x) => part(x.i)) : [],
    filled = of.map((x) => {
      if (!a.b.ofYes) return x.rows.map(yes);
      const own = new Set(part(x.i));
      return all.map((i) => own.has(i));
    }),
    n = filled.reduce((s, r) => s + r.length, 0);
  if (n > MOST.cases || of.some((x, k) => filled[k]!.length !== a.c.rows[x.i]!.cells[1]?.v)) return null;
  const names = a.c.rows.map((r) => r.name),
    P = called(a, a.c.across[0]!.name, names),
    G = called(a, a.G, [P, ...names]),
    side = filled.map((r) => [...r].sort((x, y) => Number(y) - Number(x)));
  return {
    t: tableOf(
      S,
      n,
      [
        groupsOf(
          G,
          names,
          side.flatMap((r, g) => r.map(() => g)),
        ),
        groupsOf(
          P,
          ["No", "Yes"],
          side.flatMap((r) => r.map(Number)),
        ),
      ],
      a.row,
    ),
    v: view("shares", [P], { x: G }),
    ...over(partSaid(a.c.across[0]!.name, a.c.across[1]?.name, `${a.c.title}. ${a.c.tested}`)),
    facts: names.map((name, i) => ({
      i,
      j: 0,
      kind: "count",
      cols: [P, G],
      conds: [
        { col: G, op: "=", value: name },
        { col: P, op: "=", value: "Yes" },
      ],
      n: filled[i]!.length,
    })),
  };
}

/** Percentages copied without their counts, over a yes-or-no column: the same dots, with the percentages as the numbers. Under ten cases a percentage says more than was seen. */
function rated(a: Ask): Built | null {
  const q = a.s.t.cols.find((c) => c.name === a.b.y[0]),
    cells = a.s.cells.filter((x) => a.c.rows[x.i]!.cells[x.j]),
    names = cellNames(a, cells),
    n = cells.reduce((s, x) => s + x.rows.length, 0);
  if (
    !q?.levels ||
    !q.lv ||
    a.b.ofYes ||
    a.unit !== "%" ||
    a.scale !== 100 ||
    !names ||
    cells.length < 2 ||
    cells.length > MOST.groups ||
    n > MOST.cases ||
    cells.some((x) => x.rows.length < PLOT_LIMITS.shareRows)
  )
    return null;
  const P = called(
      a,
      cap(a.c.measure.replace(/^(?:the )?(?:share|percentage|proportion|per ?cent|%)(?: (?:of|that|who))?(?: (?:the|all))? /i, "")),
      names,
    ),
    G = called(a, a.G, [P, ...names]),
    side = cells.map((x) => x.rows.map((i) => a.b.yes!.includes(q.levels![q.lv![i]!]!)).sort((x1, y) => Number(y) - Number(x1)));
  return {
    t: tableOf(
      a.s.t,
      n,
      [
        groupsOf(
          G,
          names,
          side.flatMap((r, g) => r.map(() => g)),
        ),
        groupsOf(
          P,
          ["No", "Yes"],
          side.flatMap((r) => r.map(Number)),
        ),
      ],
      a.row,
    ),
    v: view("shares", [P], { x: G }),
    notes: blanks(a),
    ...over(`${a.c.measure}${a.c.tail ? `, ${a.c.tail}` : ""}`),
    facts: cells.map((x, g) => ({
      i: x.i,
      j: x.j,
      kind: "share",
      cols: [P, G],
      conds: [
        { col: G, op: "=", value: names[g]! },
        { col: P, op: "=", value: "Yes" },
      ],
      n: x.rows.length,
    })),
  };
}
/** What each number is of, by its row, its place across or both. Null where two would be called the same. */
function cellNames(a: Ask, cells: Apart["cells"], lead = -1): string[] | null {
  const names = cells.map((x) => cellName(a, x, lead));
  return new Set(names.map((n) => n.toLowerCase())).size < names.length ? null : names;
}
const cellName = (a: Ask, x: Apart["cells"][number], lead = -1) =>
  lead >= 0
    ? a.c.across[x.j]!.name
    : a.names === 1
      ? a.c.rows[x.i]!.name
      : a.rows === 1
        ? a.c.across[x.j]!.name
        : `${a.c.rows[x.i]!.name}, ${low(a.c.across[x.j]!.name)}`;
/** Groups the write-up leaves blank and the file has readings of. Dots stand by their group's number, so they aren't drawn. */
function blanks(a: Ask, lead = -1): string[] {
  const l = a.s.cells
    .filter((x) => !a.c.rows[x.i]!.cells[x.j] && x.rows.length && (lead < 0 || x.i === lead))
    .map((x) => `"${cellName(a, x, lead)}"`);
  return l.length
    ? [
        `Not shown: ${l.length > 4 ? `${l.length} groups` : listed(l)}, as the write-up gives no ${l.length === 1 ? "number for it" : "numbers for them"}.`,
      ]
    : [];
}

/** Totals by stage through time: each row's own share, with the stages' as level lines. */
function weeks(a: Ask): Built | null {
  if (a.b.stat !== "share" || a.b.yes || a.b.y.length !== 2 || a.c.kind !== "shares") return null;
  const S = a.s.t,
    r = run(a.b.rows, S),
    [p, w] = a.b.y.map((n) => S.cols.find((c) => c.name === n)),
    of = a.s.cells.filter((q) => q.j === 1);
  const told = a.c.rows.flatMap((q, i) => (q.cells.every(Boolean) ? [i] : []));
  if (!r || a.rows > MOST.stretches || !p?.num || !w?.num || told.length < 2) return null;
  const names = a.c.rows.map((q) => q.name),
    at = of
      .flatMap((q) => q.rows.map((i) => ({ i, k: q.i })))
      .filter((q) => has(r.x, q.i))
      .sort((f, g) => r.x.num![f.i]! - r.x.num![g.i]!),
    idx = at.map((q) => q.i);
  if (new Set(idx.map((i) => r.x.num![i])).size <= MOST.groups) return null;
  const P = called(a, a.c.across[0]!.name, names),
    W = called(a, a.c.across[1]!.name, [P, ...names]),
    X = called(a, heading(S, r.x), [P, W, ...names]),
    T = called(a, a.G, [P, W, X, ...names]),
    x = alongOf(X, r.x, idx);
  return {
    t: tableOf(
      S,
      at.length,
      [
        { ...x, type: x.type === "date" ? "date" : "order" },
        numbers(
          P,
          idx.map((i) => p.num![i]!),
          undefined,
          0,
        ),
        numbers(
          W,
          idx.map((i) => w.num![i]!),
          undefined,
          0,
        ),
        groupsOf(
          T,
          names,
          at.map((q) => q.k),
          {
            ordered: true,
            made: "the write-up's own stretches",
            spans: {
              on: X,
              where: names.map((_, k) =>
                between(
                  X,
                  r.x,
                  at.filter((q) => q.k === k).map((q) => q.i),
                ),
              ),
            },
          },
        ),
      ],
      a.row,
    ),
    v: view("shares", [P, W], { x: X, stage: T }),
    parts: [{ part: P, whole: W }],
    steps: told.map((_, k) => k),
    facts: told.map((i) => ({ i, j: 0, kind: "share", cols: [P, W, T], conds: [{ col: T, op: "=", value: names[i]! }], n: of[i]!.rows.length })),
  };
}

/** Names that tell a reader who is who: a word in each, and more between them than a number. "P01" to "P24" and "Site 1" to "Site 9" say nothing a dot doesn't. */
const telling = (names: string[]) =>
  names.every((n) => /[a-z]{2}/i.test(n) && n.trim().length <= 40) &&
  new Set(names.map((n) => n.toLowerCase().replace(/\d+/g, "#").trim())).size === names.length;
/** A few things with names of their own, in the groups the copied rows are made from: six schools with the scheme and six without. Each stands by name, and its group's own number is a line through it and the rest of its group. */
function members(a: Ask): Built | null {
  const S = a.s.t,
    shares = a.c.kind === "shares",
    kind = shares
      ? a.b.stat === "share" && !a.b.yes && a.b.y.length === 2
        ? ("share" as const)
        : undefined
      : a.b.stat === "total"
        ? ("sum" as const)
        : KIND[a.b.stat];
  if (a.b.each || !kind || !["share", "mean", "median", "sum"].includes(kind) || (!shares && a.rows > 1 && a.names > 1)) return null;
  const cells = a.s.cells.filter((x) => a.c.rows[x.i]!.cells[x.j] && (!shares || x.j === 1)),
    idx = cells.flatMap((x) => x.rows),
    at = cells.flatMap((x, k) => x.rows.map(() => k));
  if (
    cells.length < 2 ||
    cells.length > MOST.stretches ||
    idx.length > MOST.named ||
    cells.some((x) => x.rows.length < 2 || (!shares && !x.y?.num)) ||
    new Set(idx).size < idx.length
  )
    return null;
  const who = S.cols.find((c) => (c.type === "label" || (c.levels && !c.num)) && telling(idx.map((i) => c.raw[i] ?? ""))),
    names = cellNames(a, cells);
  if (!who || !names) return null;
  const each = idx.map((i) => who.raw[i]!.trim());
  // Their names are words in view, and a picture has room for forty with its title.
  const words = (t: string[]) =>
    t
      .join(" ")
      .split(/\s+/)
      .filter((w) => /[a-z]/i.test(w)).length;
  if (words([...each, ...names, a.c.title, a.c.measure]) > PLOT_LIMITS.seenWords - 3) return null;
  const W = called(a, heading(S, who), [...names, ...each]),
    T = called(a, a.G, [W, ...names, ...each]),
    where = names.map((_, k) => `${W} >= ${each[at.indexOf(k)]} and ${W} <= ${each[at.lastIndexOf(k)]}`),
    stage = groupsOf(T, names, at, { ordered: true, made: "the write-up's own groups", spans: { on: W, where } }),
    people = groupsOf(
      W,
      each,
      idx.map((_, k) => k),
    ),
    steps = cells.map((_, k) => k),
    facts = (cols: string[]) =>
      cells.map((x, k) => ({
        i: x.i,
        j: shares ? 0 : x.j,
        kind,
        cols: [...cols, T],
        conds: [{ col: T, op: "=" as const, value: names[k]! }],
        n: x.rows.length,
      }));
  if (shares) {
    const [p, w] = a.b.y.map((n) => S.cols.find((c) => c.name === n));
    if (!p?.num || !w?.num) return null;
    const P = called(a, a.c.across[0]!.name, [W, T, ...names]),
      Q = called(a, a.c.across[1]!.name, [P, W, T, ...names]);
    return {
      t: tableOf(
        S,
        idx.length,
        [
          people,
          numbers(
            P,
            idx.map((i) => p.num![i]!),
            undefined,
            0,
          ),
          numbers(
            Q,
            idx.map((i) => w.num![i]!),
            undefined,
            0,
          ),
          stage,
        ],
        a.row,
      ),
      v: view("shares", [P, Q], { x: W, stage: T }),
      parts: [{ part: P, whole: Q }],
      steps,
      facts: facts([P, Q]),
    };
  }
  const v = cells.flatMap((x) => x.rows.map((i) => x.y!.num![i]! * a.scale));
  return {
    t: tableOf(S, idx.length, [people, numbers(a.Y, v, a.unit, places(v, dpOf(a.c))), stage], a.row),
    v: view("marks", [a.Y], { by: W, stage: T, small: "names" }),
    steps,
    facts: facts([a.Y]),
  };
}

/** Steps that each multiply the last, over fifty times or more: 100, 1,000, 10,000. */
function multiplies(at: number[]): boolean {
  const v = [...at].sort((a, b) => a - b),
    k = v.slice(1).map((x, i) => x / v[i]!);
  return v[0]! > 0 && v.at(-1)! / v[0]! >= 50 && k.every((x) => x >= 1.8) && Math.max(...k) / Math.min(...k) <= 2.6;
}

/** What runs along the bottom when the answer didn't name it: the word before every number, "Week" of "Week 1" to "Week 5", or the heading the steps stand under. */
function alongName(side: { name: string }[], split: Split | undefined, t: Table): string {
  const words = side.map((q) => /^([A-Za-z][A-Za-z ]*?)\s*\d/.exec(q.name.trim())?.[1]?.toLowerCase());
  if (words[0] && words.every((w) => w === words[0])) return cap(words[0]);
  const g = split && (split.kind === "levels" || split.kind === "ranges") ? t.cols.find((c) => c.name === split.col) : undefined;
  return g ? heading(t, g) : "";
}

/** Readings in columns along a measured scale, with their averages joined: a line for each thing compared. */
function columns(a: Ask): Built | null {
  const kind = KIND[a.b.stat];
  if ((a.rows > MOST.lines && a.names > 1) || (kind !== "mean" && kind !== "median")) return null;
  // Rows that are stretches of a scale run along it as well as names across do.
  const flat = a.names === 1,
    side: { name: string; at?: number }[] = flat ? a.c.rows.map((r) => ({ name: r.name })) : a.c.across,
    on = run(flat ? a.b.rows : a.b.across, a.s.t),
    few = side.length * (flat ? 1 : a.rows) <= MOST.groups,
    st = side.length < 3 || side.length > MOST.points ? null : standing(side, on, few);
  if (
    !st ||
    (st.grain && !CAN.days) ||
    (flat && !st.middle && (st.grain !== "time" || few) && a.c.kind !== "lines") ||
    ((st.middle || on) && side.length <= MOST.stretches && (flat || a.rows === 1))
  )
    return null;
  const { at, grain } = st;
  if (new Set(at).size < at.length) return null;
  const cells = a.s.cells.filter((x) => x.y?.num && x.rows.length),
    n = cells.reduce((s, x) => s + x.rows.length, 0),
    lines = flat ? 1 : a.rows,
    spot = (x: Apart["cells"][number]) => at[flat ? x.i : x.j]!;
  if (n < side.length * 2.5 || (grain === "time" && n < cells.length * 2)) return null;
  const v = cells.flatMap((x) => x.rows.map((r) => x.y!.num![r]! * a.scale)),
    names = a.c.rows.map((r) => r.name),
    X = called(
      a,
      a.c.acrossName ?? (on ? heading(a.s.t, on.x) : flat && a.c.rowIs ? a.G : alongName(side, flat ? a.b.rows : a.b.across, a.s.t) || a.G),
      [a.Y, ...names],
    ),
    G = called(a, a.G, [a.Y, X, ...names]);
  const scale = numbers(
      X,
      cells.flatMap((x) => x.rows.map(() => spot(x))),
      a.c.acrossUnit ?? (flat ? on?.x.unit : undefined),
      places(at, 2),
    ),
    t = tableOf(
      a.s.t,
      n,
      [
        grain ? { ...scale, type: "date" as const, grain } : scale,
        numbers(a.Y, v, a.unit, places(v, dpOf(a.c))),
        ...(lines > 1
          ? [
              groupsOf(
                G,
                names,
                cells.flatMap((q) => q.rows.map(() => q.i)),
              ),
            ]
          : []),
      ],
      a.row,
    );
  return {
    t,
    v: view("cloud", [a.Y], { x: X, ...(lines > 1 ? { by: G } : {}) }),
    ...(!grain && multiplies(at) ? { times: true as const } : {}),
    ...(st.middle
      ? { notes: ["Each reading stands at the middle of its stretch."] }
      : st.start
        ? { notes: ["Each reading stands at the start of its stretch."] }
        : {}),
    facts: cells
      .filter((q) => a.c.rows[q.i]!.cells[q.j])
      .map((q) => ({
        i: q.i,
        j: q.j,
        kind,
        cols: [a.Y, ...(lines > 1 ? [G] : []), X],
        conds: [
          ...(lines > 1 ? [{ col: G, op: "=" as const, value: names[q.i]! }] : []),
          { col: X, op: "=" as const, value: grain === "time" ? clockAs(spot(q)) : grain ? dayAs(spot(q)) : String(spot(q)) },
        ],
        n: q.rows.length,
      })),
  };
}

/** The copied row the finding is about, where each row is a part of the file. With none picked out it is the one that holds the most readings, so that as few as can be are left out: standing last is no reason. */
function leading(a: Ask): number {
  const k = a.c.rows.findIndex((r) => r.name === a.c.strong[0]),
    n = a.c.rows.map((_, i) => a.s.cells.reduce((s, x) => s + (x.i === i ? x.rows.length : 0), 0));
  return k < 0 ? n.indexOf(Math.max(...n)) : k;
}

/** What a rate is worked out from, by the file's own headings. */
const totals = (S: Table, p: Col, w: Col) => `the total of "${heading(S, p)}" over the total of "${heading(S, w)}"`;
/** Every reading along the column the stretches are cut from, with each stretch's average as a level line over it. */
function along(a: Ask): Built | null {
  const rate = a.b.stat === "rate",
    kind = rate ? "mean" : KIND[a.b.stat];
  if (kind !== "mean" && kind !== "median") return null;
  // Where the rows are parts of the file, the one the finding is about gives the lines.
  const lead = a.b.each ? leading(a) : 0,
    down = !a.b.each && a.names === 1,
    names = down ? a.c.rows.map((r) => r.name) : a.c.across.map((q) => q.name),
    S = a.s.t,
    r = run(down ? a.b.rows : a.b.across, S);
  if (!r || names.length < 2 || names.length > MOST.stretches || (!down && !a.b.each && a.rows > 1)) return null;
  const mine = a.s.cells.filter((q) => down || q.i === lead).sort((p, q) => (down ? p.i - q.i : p.j - q.j));
  if (mine.length !== names.length || mine.some((q) => !q.y?.num && !rate)) return null;
  // A stretch the write-up gives no number for has its readings, and no level line.
  const told = mine.filter((q) => a.c.rows[q.i]!.cells[q.j]);
  if (told.length < 2) return null;
  const [p, w] = rate ? a.b.y.map((n) => S.cols.find((c) => c.name === n)!) : [],
    y0 = mine[0]!.y,
    val = (i: number) => (rate ? (a.scale * p!.num![i]!) / w!.num![i]! : y0!.num![i]! * a.scale),
    of = new Map<number, number>();
  mine.forEach((q, k) => q.rows.forEach((i) => of.set(i, k)));
  const rest = new Set(a.s.cells.flatMap((q) => q.rows).filter((i) => !of.has(i))),
    at = [...of.keys(), ...rest].filter((i) => has(r.x, i) && Number.isFinite(val(i))).sort((i, j) => r.x.num![i]! - r.x.num![j]!);
  const out = rest.size ? called(a, "Left out", names) : "",
    X = called(a, down ? heading(S, r.x) : (a.c.acrossName ?? heading(S, r.x)), [a.Y, ...names, out]),
    T = called(a, a.G, [a.Y, X, ...names, out]),
    v = at.map(val);
  const where = names.map(
      (_, k) =>
        `${between(
          X,
          r.x,
          at.filter((i) => of.get(i) === k),
        )}${out ? ` and ${T} != ${out}` : ""}`,
    ),
    stage = groupsOf(
      T,
      out ? [...names, out] : names,
      at.map((i) => of.get(i) ?? names.length),
      { ordered: true, made: "the write-up's own stretches", spans: { on: X, where: out ? [...where, `${T} = ${out}`] : where } },
    );
  return {
    t: tableOf(S, at.length, [alongOf(X, r.x, at), numbers(a.Y, v, a.unit, places(v, dpOf(a.c) + (rate ? 1 : 0))), stage], a.row),
    v: view("time", [a.Y], { x: X, stage: T }),
    steps: told.map((_, k) => k),
    facts: told.map((q) => ({
      i: q.i,
      j: q.j,
      kind,
      cols: [a.Y, T],
      conds: [{ col: T, op: "=", value: names[mine.indexOf(q)]! }],
      n: q.rows.length,
      ...(rate ? { own: true as const } : {}),
    })),
    ...(rest.size
      ? {
          aside: {
            conds: [{ col: T, op: "=", value: out }],
            text: `${many(a.row)} left out${kind === "mean" ? " of the average" : ""}`,
            n: rest.size,
          },
        }
      : {}),
    ...(rate ? { notes: [`Each level line is ${totals(S, p!, w!)} in that part.`] } : {}),
  };
}

/** Every reading by group, each group's average a tick with its number. */
function groups(a: Ask): Built | null {
  // Where the rows are parts of the file, the one the finding is about is drawn: the same reading twice would be two readings.
  const lead = a.b.each ? leading(a) : -1,
    cells = a.s.cells.filter((x) => a.c.rows[x.i]!.cells[x.j] && x.y?.num && (lead < 0 || x.i === lead)),
    kind = KIND[a.b.stat];
  if (cells.length < 2 || cells.length > MOST.groups || (kind !== "mean" && kind !== "median") || cells.some((x) => x.stat !== a.b.stat)) return null;
  const mine = new Set(cells.flatMap((x) => x.rows)),
    rest = lead < 0 ? 0 : new Set(a.s.cells.flatMap((x) => x.rows).filter((i) => !mine.has(i))).size;
  const names = cellNames(a, cells, lead);
  if (!names) return null;
  const v = cells.flatMap((x) => x.rows.map((r) => x.y!.num![r]! * a.scale)),
    G = called(a, a.G, [a.Y, ...names]);
  return {
    t: tableOf(
      a.s.t,
      v.length,
      [
        groupsOf(
          G,
          names,
          cells.flatMap((x, g) => x.rows.map(() => g)),
          { ordered: !!stretches(names) },
        ),
        numbers(a.Y, v, a.unit, places(v, dpOf(a.c))),
      ],
      a.row,
    ),
    v: view("marks", [a.Y], { by: G }),
    notes: [
      ...(rest
        ? [
            `${plainNumber(rest, 0)} ${rest === 1 ? `${a.row} isn't` : `${many(a.row)} aren't`} in "${a.c.rows[lead]!.name}", so ${rest === 1 ? "it isn't" : "they aren't"} drawn.`,
          ]
        : []),
      ...blanks(a, lead),
    ],
    ...(lead >= 0 ? { part: a.b.each![lead]! } : {}),
    facts: cells.map((x, g) => ({ i: x.i, j: x.j, kind, cols: [a.Y, G], conds: [{ col: G, op: "=", value: names[g]! }], n: x.rows.length })),
  };
}

/** Each row's own rate by group, with the group's rate a tick: all of one thing over all of the other, so a busy month counts for more than a quiet one. */
function overs(a: Ask): Built | null {
  if (a.b.stat !== "rate" || a.b.y.length !== 2 || a.b.each) return null;
  const S = a.s.t,
    [p, w] = a.b.y.map((n) => S.cols.find((c) => c.name === n)),
    cells = a.s.cells.filter((x) => a.c.rows[x.i]!.cells[x.j]),
    names = cellNames(a, cells);
  if (!p?.num || !w?.num || !names || cells.length < 2 || cells.length > MOST.groups) return null;
  const val = (i: number) => (a.scale * p.num![i]!) / w.num![i]!,
    each = cells.map((x) => x.rows.filter((i) => Number.isFinite(val(i))));
  if (each.some((r) => r.length < 2)) return null;
  const v = each.flatMap((r) => r.map(val)),
    G = called(a, a.G, [a.Y, ...names]);
  return {
    t: tableOf(
      S,
      v.length,
      [
        groupsOf(
          G,
          names,
          each.flatMap((r, g) => r.map(() => g)),
          { ordered: !!stretches(names) },
        ),
        numbers(a.Y, v, a.unit, places(v, dpOf(a.c) + 1)),
      ],
      a.row,
    ),
    v: view("marks", [a.Y], { by: G }),
    notes: [`Each tall tick is ${totals(S, p, w)} in that group.`],
    facts: cells.map((x, g) => ({
      i: x.i,
      j: x.j,
      kind: "mean" as const,
      cols: [a.Y, G],
      conds: [{ col: G, op: "=" as const, value: names[g]! }],
      n: each[g]!.length,
      own: true as const,
    })),
  };
}

/* ---------------- the recipe ---------------- */

/** `rows` is the recipe the copied rows were given: its words are said again here, each number tied to the cell it was tied to there. */
export function deep(copied: Copied, behind: Behind, material: Material, rows?: Recipe): Deep {
  const given0 = copied;
  const no = (why: string, misses: Miss[] = []): Deep => ({ every: null, show: "plain", why, misses });
  if (behind.miss) return no("one of the copied numbers doesn't come back");
  copied = squared(behind.above ? above(copied) : copied);
  const s = apart(behind, copied, material);
  if (!s) return no("the rows can't be told apart again");
  const own = s.cells.find((q) => q.y)?.y,
    a: Ask = {
      c: copied,
      b: behind,
      s,
      m: material,
      rows: copied.rows.length,
      names: copied.kind === "shares" ? 1 : Math.max(1, copied.across.length),
      full: book({}),
      Y: "",
      G: cap(copied.rowIs || "Group"),
      scale: behind.scale ?? 1,
      unit: afterNumber(copied) ?? (!copied.tail && (behind.scale ?? 1) === 1 && behind.y.length === 1 ? own?.unit : undefined),
      ...rowsSaid(s, material, !!behind.cut),
    };
  const each = meanSaid(s.t, behind.y);
  a.Y = called(a, each ? `${each} ${low(reading(copied.measure))}` : reading(copied.measure), [
    ...copied.rows.map((r) => r.name),
    ...copied.across.map((q) => q.name),
  ]);
  // How a group is made up, band by band, is clearer as the write-up's own rows: no drawing of every reading prints a band's share yet.
  if (behind.bands) return no("no picture of every reading prints how much of a group falls in a band");
  const misses: Miss[] = [];
  let why = "no picture of every reading suits these numbers";
  for (const make of [sides, spread, twice, cases, weeks, columns, along, members, groups, overs]) {
    const q = make(a);
    if (!q) continue;
    if (q.t.n < (q.v.small ? 4 : FORM_RULES[q.v.form].rows[0])) {
      why = "too few readings for the picture";
      continue;
    }
    const g = drawn(a, q, misses, rows ? { p: given0, rows, say: new Map() } : undefined);
    if (typeof g === "string") {
      why = g;
      continue;
    }
    return {
      every: g,
      ...(copied.limit && Number.isFinite(copied.limit.v) && g.recipe.guide?.kind !== "level"
        ? { show: "plain" as const, why: "the limit the write-up works to has no place on this picture" }
        : first(a, q, !!g.recipe.log?.includes("y"))),
      misses,
    };
  }
  return no(why, misses);
}

/** Less is more on this scale: a star's magnitude, a finishing place. Its axis runs the other way up. */
export function turned(c: Copied): boolean {
  const n = c.measure.toLowerCase(),
    all = `${c.title} ${c.note?.text ?? ""} ${c.tested ?? ""} ${n}`.toLowerCase();
  return (
    (/\bmag(?:nitude)?s?\b/.test(n) && /\b(?:bright|faint|dim|star|variable)/.test(all)) ||
    (!c.unit && /\b(?:place|placing|position|rank|ranking)\b/.test(n) && /\b(?:race|league|finish|podium|won|win|first|last|chart)/.test(all))
  );
}

/** Words about each reading, which the readings can deny where the averages couldn't. */
const EACH = /\b(?:every(?:body|one|thing)?|each|all|none|nobody|no one|nothing|never|always|any|(?:most|half)(?= (?:of|the|[a-z]+s)\b))\b/i;

function drawn(a: Ask, q: Built, misses: Miss[], told?: Told): Checked | string {
  const { c, m } = a,
    clock = clockIn(c),
    id = q.t.id,
    work = { tables: [q.t], parts: new Map([[id, q.parts ?? []]]), pairs: new Map([[id, q.pairs ?? []]]), cuts: new Map() },
    fs = factsOf(work, m.said),
    key = (l: Cond[]) =>
      l
        .map((x) => `${x.col}|${x.op}|${x.value}`)
        .sort()
        .join("&")
        .toLowerCase();
  // The copied numbers, as the write-up prints them, in place of the same ones worked out here.
  const places1 = q.line && c.kind === "shares" ? percentPlaces(c, m) : 1,
    mine = q.facts.map((f): F => {
      const cell = c.rows[f.i]!.cells[f.j]!,
        share = f.kind === "share" && c.kind === "shares",
        whole = c.kind === "shares" ? c.rows[f.i]!.cells[1]?.v : undefined,
        had = fs.find((x) => x.kind === f.kind && x.cols[0] === f.cols[0] && key(x.conds) === key(f.conds));
      if (had && (share || f.kind === "count")) return had;
      const value = share ? round((100 * cell.v) / whole!, q.line ? 4 : 1) : cell.v,
        text = share ? `${plainNumber(value, places1)}%` : clock ? cell.text : written(cell, f.kind === "count" ? undefined : a.unit);
      if (had) return Object.assign(had, { value, text, n: f.n });
      const x: F = {
        id: "",
        kind: f.kind,
        table: id,
        cols: [...new Set(f.cols)],
        ...(f.conds.length ? { where: whereOf(f.conds) } : {}),
        conds: f.conds,
        value,
        text,
        ...(whole !== undefined ? { of: whole } : f.kind === "share" ? { of: f.n } : {}),
        from: "all",
        n: f.n,
        ...(a.unit && !share && f.kind !== "count" ? { unit: a.unit } : {}),
        meets: [],
        pull: 1,
        words: [low(a.Y), ...f.conds.map((z) => z.value)].join(", "),
      };
      fs.push(x);
      return x;
    });
  // Where the words speak in percentages of the counts, the picture prints them too, and to the same places.
  const rate = q.v.form === "shares" && c.kind === "shares" ? rates(c) : null,
    shares = !rate
      ? []
      : q.facts.map((f, k): F => {
          const cell = c.rows[f.i]!.cells,
            v = (100 * cell[0]!.v) / cell[1]!.v,
            x =
              mine[k]!.kind === "share"
                ? mine[k]!
                : (fs.find((z) => z.kind === "share" && z.cols[0] === f.cols[0] && key(z.conds) === key(f.conds)) ?? {
                    ...mine[k]!,
                    id: "",
                    kind: "share" as const,
                    value: round(v, 1),
                    of: cell[1]!.v,
                  });
          if (!fs.includes(x)) fs.push(x);
          x.text = `${plainNumber(v, rate.dp)}%`;
          return x;
        });
  const aside: F | undefined = q.aside && {
    id: "",
    table: id,
    from: "all",
    meets: [],
    pull: 0.2,
    kind: "count",
    cols: q.v.stage ? [q.v.stage] : [],
    conds: q.aside.conds,
    where: whereOf(q.aside.conds),
    value: q.aside.n,
    text: plainNumber(q.aside.n, 0),
    n: q.aside.n,
    words: "in one of the rows only",
  };
  if (aside) fs.push(aside);
  // Measured twice, the size of the finding is the average of each one's own difference.
  const gap = q.guide?.kind === "same" ? apartBy(a, q, mine, fs) : undefined;
  const S: Settled = settle({ ...work, facts: fs, said: m.said, sentences: m.sentences, text: m.text, problems: [] }),
    cell = (i: number, j: number) => {
      const k = q.facts.findIndex((f) => f.i === i && f.j === j);
      return k < 0 ? undefined : mine[k];
    };

  // What is picked out: the note's own number, or the one row the finding is about.
  const row = (n: string) => c.rows.findIndex((r) => r.name.toLowerCase() === n.trim().toLowerCase()),
    over = (n?: string) => (n ? c.across.findIndex((x) => x.name.toLowerCase() === n.trim().toLowerCase()) : -1),
    /* Two sorts, "Flashcards" and "Rereading", and no two times: the one the title calls by name is what it says of a row. */ sorts =
      c.kind === "pairs" && c.across.length === 2 && !turnOf(c.across.map((x) => x.name)) ? c.across.map((x) => x.name) : [],
    told1 = sorts.flatMap((n, j) =>
      new RegExp(`(?<![\\w-])${n.replace(/\s*\([^)]*\)$/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`, "i").test(c.title) ? [j] : [],
    ),
    last = c.kind === "shares" ? 0 : told1.length === 1 ? told1[0]! : a.names - 1,
    spreads = q.v.form === "spreads";
  const on = c.note ? row(c.note.on) : -1,
    at = over(c.note?.at),
    noted = on >= 0 ? cell(on, at >= 0 ? at : last) : undefined,
    one = c.strong.length === 1 ? row(c.strong[0]!) : -1,
    main = one >= 0 ? cell(one, last) : undefined,
    two = q.v.form === "marks" && mine.length === 2 ? fs.find((f) => f.kind === "diff" && f.parts?.every((p) => mine.includes(p))) : undefined;
  const end = spreads ? endOf(mine, c, row) : undefined,
    about = end ?? gap ?? (main && on !== one ? main : noted) ?? main ?? two ?? mine.at(-1)!;
  const slots = (t: string) =>
    slotted(
      (rate?.at ?? []).reduce(
        (w, [say, i]) => w.replace(new RegExp(`(?<![\\d.,])${say.replace(".", "\\.")}`), `{${shares[q.facts.findIndex((f) => f.i === i)]!.id}}`),
        t,
      ),
      mine,
      a.unit,
      !!clock,
    );
  const pick: Pick = {
      form: q.v.form,
      table: id,
      x: q.v.x ?? "",
      y: q.v.y,
      by: q.v.by ?? "",
      mark: "",
      also: [],
      title: slots(c.title),
      note: c.note ? slots(c.note.text) : "",
      tested: c.tested ?? "",
      line: "",
      names: [],
    },
    from = misses.length;
  const o = finish(S, pick, { ...q.v, mark: about }, about, undefined, [], misses, []),
    g = o.graph;
  if (!g) return "the checks left nothing to draw";
  const r = g.recipe;
  if (r.form !== q.v.form || r.small !== q.v.small || r.x !== q.v.x || r.by !== q.v.by || r.y.join("|") !== q.v.y.join("|"))
    return `asked for ${q.v.form} and got ${r.small ?? r.form}`;

  // The words were held to the copied numbers when they were read. Here only the readings may still deny them: "every cube passed". Times can't deny what is said of shares.
  const missed = (what: RegExp) => misses.slice(from).some((x) => what.test(x.what)),
    each1 = (words: string) => EACH.test(words.replace(LASTS, " ")) && !nullWords(words),
    denied = !q.line && missed(/^title:/) && each1(c.title),
    denied1 = !q.line && !!c.note && missed(/^note:/) && each1(c.note.text);
  if (missed(/^title:/) && !denied) {
    r.title = pick.title;
    r.origin = "ai-repaired";
  }
  if (c.note && missed(/^note:/) && !denied1) r.note = pick.note;
  if (told) {
    const over = (t: string, was: string) => {
      if (sameWords(fill(t, r), fill(was, told.rows))) return t;
      const had = r.stated.length,
        next = retold(was, told, q, c, mine, r);
      if (r.stated.length <= PLOT_LIMITS.facts) return next;
      r.stated.length = had;
      return t;
    };
    if (!denied) r.title = over(r.title, told.rows.title);
    if (!denied1 && r.note && told.rows.note) r.note = over(r.note, told.rows.note);
  }
  // The line on how it was tested passed those checks too. What the readings may still deny is a number: one that counts a group of the file's own rows stands.
  const gone = c.tested && !r.tested ? misses.findIndex((x, k) => k >= from && /^tested: /.test(x.what)) : -1;
  if (gone >= 0) {
    const sizes = a.s.cells.map((x) => x.rows.length),
      line = stillTold(c.tested!, misses[gone]!.what, [...sizes, sizes.reduce((n, x) => n + x, 0), sizes.length]);
    if (line) r.tested = line;
    if (line === c.tested) misses.splice(gone, 1);
  }
  // The copied numbers are the ones marked, so what the checks picked out for themselves gives way to them.
  const keepFact = (f: F): string => {
    if (!r.facts.some((x) => x.id === f.id))
      r.facts.push({
        id: f.id,
        kind: f.kind,
        table: f.table,
        cols: f.cols,
        ...(f.conds.length ? { where: sliced(f.conds, q.t, r) } : f.where ? { where: f.where } : {}),
        value: f.value,
        text: f.text,
        ...(f.of !== undefined ? { of: f.of } : {}),
        from: "all",
      });
    return f.id;
  };
  // Percentages are printed where the number picked out is one.
  const mark =
    aside ??
    end ??
    gap ??
    (main && on !== one ? main : noted) ??
    main ??
    (q.line ? mine[0] : q.v.form === "shares" && c.kind !== "shares" ? about : undefined);
  if (mark) r.mark = keepFact(mark);
  else delete r.mark;
  delete r.strong;
  delete r.strongs;
  if (!spreads) {
    const levels = q.t.cols.find((x) => x.name === (q.v.by ?? (q.v.form === "shares" && !q.v.stage ? q.v.x : undefined)))?.levels,
      sort = sorts.length && c.rows.length < 3 && c.strong.length === 1 && row(c.strong[0]!) < 0 ? over(c.strong[0]) : -1,
      named = (sort >= 0 ? c.rows.map((r) => r.name) : c.strong).flatMap((n) => {
        const f = row(n) >= 0 ? cell(row(n), sort >= 0 ? sort : last) : undefined,
          l = f?.conds.find((x) => levels?.includes(x.value))?.value;
        return l ? [l] : [];
      });
    // Lines over their readings: were they all alike, nobody could tell whose dot is whose. One stands out: the one the title names first, or the note's own, and of two lines always one.
    if (levels) {
      const lines = q.v.form === "cloud",
        two1 = lines && levels.length === 2,
        own = noted?.conds.find((x) => levels.includes(x.value))?.value,
        lead2 = two1
          ? leadLine(
              c.title,
              c.rows.map((x) => x.name),
              c.strong,
              c.note?.on,
            )
          : -1,
        levelOf = (i: number) => cell(i, last)?.conds.find((x) => levels.includes(x.value))?.value,
        both2 = two1 && lead2 < 0 ? [0, 1].flatMap((i) => levelOf(i) ?? []) : [],
        first1 = two1 ? (lead2 < 0 ? undefined : levelOf(lead2)) : own && named.includes(own) ? own : named[0];
      /* Neither of two is the story, and neither is drawn as if it were. */ if (both2.length === 2) r.strongs = both2;
      else {
        if (named.length === 2 && !two1) r.strongs = named;
        r.strong = first1 ?? (lines ? own : undefined) ?? (two1 ? levels[1]! : "");
      }
    }
  } else {
    const sets = q.t.cols.find((x) => x.name === q.v.by)?.levels ?? [],
      own = c.strong.filter((n) => sets.includes(n));
    if (own.length === 1) r.strong = own[0]!;
    else if (own.length === 2 && sets.length > 2) r.strongs = own;
  }
  if (aside) r.note = `{${aside.id}} ${q.aside!.text}`;
  else if (gap) r.note = c.note ? pick.note : undefined;
  else if (c.note && !(noted ?? end)) delete r.note;
  else if (!c.note) delete r.note;
  if (r.note === undefined) delete r.note;
  // What the words name comes first, then as many of the copied numbers as a recipe holds.
  for (const [, x] of `${r.title} ${r.note ?? ""}`.matchAll(/\{(F\d+)\}/g)) {
    const f = fs.find((z) => z.id === x);
    if (f) keepFact(f);
  }
  for (const f of [...new Set(mine)]) if (r.facts.length < PLOT_LIMITS.facts - (q.steps?.length ?? 0)) keepFact(f);
  // They print as the write-up has them, £447.83 and not £448, unless the title rounds one: "from 1,207 ms to 296 ms".
  const plainly = mine.filter((f) => f.kind !== "count" && !(f.kind === "share" && c.kind === "shares"));
  for (const f of plainly) {
    const x = r.facts.find((z) => z.id === f.id);
    if (!x) continue;
    x.text = f.text;
    const t = shorter(f, plainly, c.title);
    if (t) x.say = t;
    else delete x.say;
  }
  for (const [id, t] of told?.say ?? []) {
    const x = r.facts.find((z) => z.id === id);
    if (x && x.text !== t) x.say = t;
  }
  // The note stands by its own number, whichever row is drawn strong.
  if (r.note && noted && (mark === noted || mark === main)) r.noteOn = r.facts.find((x) => x.id === noted.id)?.where;
  if (!r.noteOn) delete r.noteOn;
  // Each stretch is named where its line stands, when its name says more than the scale does.
  const stage = q.t.cols.find((x) => x.name === q.v.stage),
    stages: Record<string, string> = {};
  if (q.steps)
    r.steps = q.steps.map((k) => {
      const f = mine[k]!,
        id = keepFact(f),
        name = beyond(f.conds.find((x) => x.col === stage?.name)?.value ?? "", q.v.x ?? "");
      if (!name) return id;
      stages[id] = name;
      if (CAN.names) return id;
      r.facts.push({ ...r.facts.find((x) => x.id === id)!, id: `${id}a`, text: `${name} ${f.text}` });
      return `${id}a`;
    });
  else delete r.steps;
  if (!["shares", "spreads"].includes(q.v.form) && (a.b.stat === "median" || a.b.stat === "mean" || a.b.stat === "rate"))
    r.centre = a.b.stat === "median" ? "median" : "mean";
  if (turned(c) || (moreBelow(c) && ["cloud", "time"].includes(q.v.form))) r.flip = true;
  else delete r.flip;
  if (q.times && !r.log?.includes("x")) r.log = ["x", ...(r.log ?? [])];
  // Whether every gap between these averages could be chance, by the rows of the file itself: the new table has lost whose each reading is.
  const gaps = r.form === "marks" && !r.small ? fs.filter((f) => f.kind === "diff" && f.parts?.every((p) => mine.includes(p))) : [],
    cols = (s?: Split) => (!s || s.kind === "stats" ? [] : s.kind === "columns" ? s.cols : [s.col]);
  if (
    gaps.length &&
    gaps.every((f) => f.unclear) &&
    believable(
      a.s.t,
      a.s.cells.map((x) => x.rows),
      { y: a.b.y, by: [...cols(a.b.rows), ...cols(a.b.across)] },
      m.sentences,
      c.tested,
    )
  )
    r.unclear = true;
  else delete r.unclear;
  delete r.guide;
  if (q.guide) r.guide = q.guide;
  if (q.line) lined(r, q, mine, g.data);
  const off = c.limit && !(q.line && c.limit.v === a.b.cut!.told) ? limited(r, c) : "";
  const names: Record<string, string> = { row: q.t.rowName };
  for (const x of q.t.cols) names[x.name] = a.full[x.name] ?? x.name;
  if (c.tail && !a.unit && names[a.Y]) names[a.Y] = `${names[a.Y]}, ${tailSaid(c) === "24-hour clock" ? "24-hour clock" : c.tail}`;
  r.names = { ...(r.names.scale ? { scale: r.names.scale } : {}), ...names, ...q.names, ...stages };
  r.minis = [];
  // "12 months in 12 readings" says one thing twice: where a picture has a mark for each thing, its marks are the things.
  const alone = !!a.holds && Number(/^\d[\d,]*/.exec(a.holds)?.[0].replace(/,/g, "")) === g.data?.rows;
  if (alone && q.t.rowName === a.row) r.names.row = a.thing;
  if (a.holds && !alone && q.t.rowName === a.row) r.holds = a.holds;
  else delete r.holds;
  const only = onlySaid(q.part === undefined ? a.b : { ...a.b, only: q.part }, a.s.t, a.unit),
    notes = [
      ...a.s.t.notes.filter((n) => LAID.test(n)),
      ...workedOut(a.b, a.s.t, c, a.full[a.Y] ?? a.Y, a.thing),
      ...(q.notes ?? []),
      ...hidden(a, q),
      ...lostRows(a.b, a.s, c, a.thing, low(a.Y)).filter(
        (n) => !(only?.startsWith("without the ") && /^The \S+(?: \S+)? reading is left out/.test(n)) /* The count under the title says it. */,
      ),
    ].slice(0, off ? 6 : 7);
  if (off) notes.unshift(off);
  if (only) r.only = only;
  else delete r.only;
  if (notes.length) r.notes = notes;
  else delete r.notes;
  // A mark for each shop's own average, or for a row the file calls a mean, is no one reading.
  const own = meanSaid(a.s.t, a.b.y);
  if (own || notes.some((n) => /^Each mark is (?:one .+'s average "|the average of one )/.test(n))) r.each = own === "Median" ? "median" : "average";
  else delete r.each;
  // Each reading is named the way the write-up writes its times: "17:17", and not 17.28 minutes.
  const times = clock && g.data && g.data.rows <= PLOT_LIMITS.inlineRows ? g.data.cols.find((x) => x.name === a.Y && !x.levels && x.v) : undefined,
    like = lengthText(c, c.rows.flatMap((x) => x.cells).find((x) => x)?.text ?? "");
  if (times && clock) times.say = times.v!.map((v) => (v === null ? "" : clockSaid(v / 10 ** (times.dp ?? 0), clock, like)));
  const back = given(a, q, mine, g.data, r);
  if (back) return back;
  const ok = RecipeSchema.safeParse(JSON.parse(JSON.stringify(r)));
  return ok.success
    ? { recipe: ok.data, ...(g.data ? { data: g.data } : {}) }
    : `the recipe doesn't parse: ${ok.error.issues[0]?.path.join(".")} ${ok.error.issues[0]?.message}`;
}
/** What stands of a line on how it was tested, of which the checks found numbers nobody wrote: all of it where each of them counts a group in the file, and otherwise the part that speaks of chance. */
function stillTold(tested: string, why: string, sizes: number[]): string {
  const bad = /^tested: (.*) isn't in the material$/
    .exec(why)?.[1]
    ?.split(", ")
    .filter((n) => !sizes.includes(count(n.toLowerCase()) ?? parseFloat(n)));
  return bad && !bad.length ? tested : chancePart(tested, (s) => !bad?.some((n) => s.toLowerCase().includes(n.toLowerCase())));
}
/** Dots that stand exactly on another, where the picture doesn't set them side by side: 51 pupils with whole marks stand on 45 spots. */
function hidden(a: Ask, q: Built): string[] {
  if (q.v.form !== "time" && q.guide?.kind !== "same") return [];
  const [x, y] = [q.v.x, q.v.y[0]].map((n) => q.t.cols.find((c) => c.name === n)?.num);
  if (!x || !y) return [];
  const spots = new Set(Array.from(x, (v, i) => `${v}|${y[i]}`)).size,
    n = q.t.n - spots;
  return n ? [`${plainNumber(n, 0)} ${n === 1 ? `${a.row} is` : `${many(a.row)} are`} hidden behind another with the same two numbers.`] : [];
}
/** Percentages in the words that are the copied counts' own shares: "from 24% to 67%" over 11 of 45 and 14 of 21. Which rows they are, and the decimals they are given to. */
function rates(c: Copied): { dp: number; at: [string, number][] } | null {
  const at: [string, number, number][] = [];
  for (const [all, t] of `${c.title} ; ${c.note?.text ?? ""}`.matchAll(/(?<![\d.,])(\d{1,3}(?:\.\d+)?)\s?(?:%|per ?cent\b)/gi)) {
    const d = t!.split(".")[1]?.length ?? 0,
      own = c.rows.flatMap((r, i) => (r.cells[0] && r.cells[1]?.v && plainNumber((100 * r.cells[0].v) / r.cells[1].v, d) === t ? [i] : []));
    if (own.length === 1) at.push([all, own[0]!, d]);
  }
  return at.length ? { dp: at[0]![2], at: at.filter((x) => x[2] === at[0]![2]).map(([t, i]) => [t, i]) } : null;
}
/** The average of each one's own difference, first less second. */
function apartBy(a: Ask, q: Built, mine: F[], fs: F[]): F {
  const [y, x] = [q.v.y[0]!, q.v.x!],
    dp = dpOf(a.c),
    v = q.t.cols[0]!.num!.map((n, i) => n - q.t.cols[1]!.num![i]!).reduce((p, n) => p + n, 0) / q.t.n,
    f: F = {
      id: "",
      kind: "diff",
      table: q.t.id,
      cols: [y, x],
      conds: [],
      value: round(v, dp + 1),
      text: withUnit(plainNumber(Math.abs(round(v, dp + 1)), dp + 1), a.unit),
      ...(a.unit ? { unit: a.unit } : {}),
      parts: [mine[0]!, mine[1]!],
      from: "all",
      n: q.t.n,
      meets: [],
      pull: 0.5,
      words: "the average difference",
    };
  fs.push(f);
  return f;
}
/** For a spread, the end of the scale the finding is about: the slow end of both runs, or both their middles. */
function endOf(mine: F[], c: Copied, row: (n: string) => number): F | undefined {
  const want = c.strong[0] ? row(c.strong[0]) : -1,
    kinds = mine.map((f) => f.kind),
    said =
      want >= 0
        ? /95/.test(c.rows[want]!.name)
          ? "p95"
          : /median|\bp ?50\b/i.test(c.rows[want]!.name)
            ? "median"
            : /mean|average/i.test(c.rows[want]!.name)
              ? "mean"
              : undefined
        : undefined,
    kind = said && kinds.includes(said) ? said : kinds.includes("p95") ? "p95" : kinds[0];
  return mine.filter((f) => f.kind === kind).at(-1);
}
/** A slice in the words of the columns that are drawn: a stretch by where it runs along the scale. */
const sliced = (conds: Cond[], t: Table, r: Recipe): string =>
  conds
    .map((x) => {
      const c = t.cols.find((z) => z.name === x.col);
      return c?.spans && (c.spans.on === r.x || c.spans.on === r.by) ? c.spans.where[c.levels!.indexOf(x.value)]! : whereOf([x]);
    })
    .join(" and ");
/** The limit the write-up works to, on the scale it belongs to. A picture without that scale can't draw it, and says so: counted shares, or a limit of 0 on a scale that goes up in tens. */
function limited(r: Recipe, c: Copied): string {
  const l = c.limit!,
    across = l.on === "across",
    strips = r.form === "marks",
    sign = /^\s*([£$€])/.exec(l.text)?.[1] ?? /(%)\s*$/.exec(l.text)?.[1],
    unit = (across ? c.acrossUnit : afterNumber(c)) ?? sign,
    bare = l.text.replace(/[^\d.,]+$/, "").replace(/^[£$€]/, ""),
    name = cap(
      l.name
        .replace(/\s*\([^)]*\)\s*$/, "")
        .replace(/,.*$/, "")
        .trim() || "Limit",
    );
  if (!Number.isFinite(l.v) || !/\d/.test(bare)) return "";
  const axis = across || strips ? "x" : "y",
    tens = strips ? !!r.log?.length : !!r.log?.includes(axis),
    not = `Not drawn: the line for "${name}", ${withUnit(bare, unit ?? (c.unit && !across ? c.tail : undefined))}.`;
  if (r.guide || r.form === "shares" || r.form === "spreads" || (across && strips)) return not;
  if (tens && l.v <= 0) return `${not} Each step up this scale is ten times the last, so it never reaches 0.`;
  const id = `S${1 + Math.max(0, ...r.stated.map((s) => Number(s.id.slice(1)) || 0))}`;
  r.stated.push({ id, text: bare, value: l.v, ...(unit ? { unit } : {}), quote: "" });
  r.guide = {
    kind: "level",
    at: id,
    axis,
    name: `${name}${l.about ? ", about" : ""} ${withUnit(bare, unit && /^[a-z]/i.test(unit) && !brief(unit) ? undefined : unit)}`.trim(),
  };
  return "";
}
/** The decimals a write-up gives its percentages to, where it gives any of these; whole ones where it gives none, unless two would then read alike. */
function percentPlaces(c: Copied, m: Material): number {
  const v = c.rows.flatMap((r) => (r.cells[0] && r.cells[1]?.v ? [(100 * r.cells[0].v) / r.cells[1].v] : [])),
    said = [c.title, c.note?.text ?? "", c.tested ?? "", ...m.sentences.map((s) => s.text)].join(" ; "),
    given = (d: number) =>
      v.filter((x) => new RegExp(`(?<![\\d.,])${plainNumber(x, d).replace(".", "\\.")}\\s?(?:%|per ?cent\\b)`, "i").test(said)).length,
    n = [0, 1, 2].map(given),
    best = Math.max(...n);
  if (best) return n.indexOf(best);
  return new Set(v.map((x) => plainNumber(x, 0))).size < new Set(v.map((x) => plainNumber(x, 1))).size ? 1 : 0;
}
/** The line the shares are taken at, and its scale as a clock or as dates where it is one. Only the shares are kept beside it: anything else the checks brought was in minutes. */
function lined(r: Recipe, q: Built, mine: F[], data: Checked["data"]): void {
  const { v, name, col, day } = q.line!,
    ids = new Set(mine.map((f) => f.id)),
    own = (t: string) => t.replace(/\{(F\d+)\}/g, (all, id: string) => (ids.has(id) ? all : fill(all, r))),
    on = (x: number) => (day ? day.from + x / day.per : x),
    as = (x: string) => (!day ? x : day.time ? clockAs(on(Number(x))) : dayAs(Number(x)));
  r.title = own(r.title);
  if (r.note) r.note = own(r.note);
  r.facts = mine.flatMap((f, k) => {
    const x = r.facts.find((z) => z.id === f.id);
    return x ? [{ ...x, where: whereOf(q.facts[k]!.conds.map((z) => (z.col === col ? { ...z, value: as(z.value) } : z))) }] : [];
  });
  delete r.centre;
  delete r.steps;
  delete r.log;
  if (r.noteOn) r.noteOn = r.facts.find((x) => x.id === r.mark)?.where;
  const id = `S${1 + Math.max(0, ...r.stated.map((s) => Number(s.id.slice(1)) || 0))}`;
  r.stated.push({ id, text: name, value: on(v), quote: "" });
  r.guide = { kind: "level", at: id, axis: "x", name };
  const x = day && data?.cols.find((c) => c.name === col);
  if (x) {
    const f = 10 ** (x.dp ?? 0);
    x.v = x.v!.map((n) => (n === null ? null : on(n / f)));
    x.type = "date";
    delete x.dp;
    delete x.unit;
  }
}
/** The plan the rows were laid out from, and the recipe they were given. */
type Told = {
  p: Copied;
  rows: Recipe;
  /** How the words write a number, where the graph writes it another way: "17 MPa" for 17.0. */ say: Map<string, string>;
};
const sameWords = (a: string, b: string): boolean => a.replace(/\s+/g, " ").trim().toLowerCase() === b.replace(/\s+/g, " ").trim().toLowerCase();
/**
 * Words that were held to the rows, said again over the readings. A number that is one cell of the rows is tied to that
 * cell here, and any other stays as it was said there: "under 7 hours" isn't the 7 people of another row. A count has
 * its whole said after it on this picture, so "up from 2" is kept as it was typed.
 */
function retold(from: string, told: Told, q: Built, c: Copied, mine: F[], r: Recipe): string {
  const g = laid(told.p),
    cells = told.p.rows.flatMap((row, i) => row.cells.flatMap((x, j) => (x ? [{ i, j, x, row: row.name, over: told.p.across[j]?.name }] : [])));
  const say = (s: Omit<Recipe["stated"][number], "id">): string => {
    const had = r.stated.find((x) => x.text === s.text && x.value === s.value && x.unit === s.unit && x.tail === s.tail && x.of === s.of);
    if (had) return `{${had.id}}`;
    const id = `S${1 + Math.max(0, ...r.stated.map((x) => Number(x.id.slice(1)) || 0))}`;
    r.stated.push({ ...s, id });
    return `{${id}}`;
  };
  const out = from.replace(/\{([FS]\d+)\}/g, (all: string, id: string, at: number) => {
    const s = told.rows.stated.find((x) => x.id === id),
      f = told.rows.facts.find((x) => x.id === id);
    if (s) {
      const { id: _, name: __, ...rest } = s;
      return say(rest);
    }
    if (!f) return all;
    const z = f.kind === "value" ? cells.find((k) => g.where({ i: k.i, j: k.j }) === f.where && g.col(k.j) === f.cols[0]) : undefined,
      k = z
        ? q.facts.findIndex((o) => {
            const n = c.rows[o.i],
              x = n?.cells[o.j];
            return (
              !!x &&
              x.text === z.x.text &&
              x.v === z.x.v &&
              [n!.name, c.across[o.j]?.name].includes(z.row) &&
              (!z.over || [n!.name, c.across[o.j]?.name].includes(z.over))
            );
          })
        : -1,
      m = k < 0 ? undefined : mine[k],
      typed = f.say ?? f.text;
    if (m?.id && (m.kind !== "count" || /^\s*(?:out )?of\b/i.test(from.slice(at + all.length)))) {
      if (typed !== m.text) told.say.set(m.id, typed);
      return `{${m.id}}`;
    }
    return say({ text: typed, value: f.value, quote: "" });
  });
  return out;
}
/** Numbers in the words that are the copied ones become slots, so they are marked where they stand and change with the data. */
function slotted(text: string, mine: F[], unit?: string, clock = false): string {
  let out = text;
  for (const f of [...new Set(mine)].sort((x, y) => y.text.length - x.text.length)) {
    if (!f.id || !/\d/.test(f.text) || mine.some((g) => g !== f && g.text === f.text)) continue;
    const bare = plainNumber(f.value, /\.(\d+)/.exec(f.text)?.[1]?.length ?? 0),
      forms = clock ? [f.text] : [...new Set([f.text, bare, ...(/\.0+$/.test(bare) ? [bare.replace(/\.0+$/, "")] : [])])];
    for (const t of forms) {
      const tail = unit && t !== f.text && f.text !== bare ? `(?:\\s?${unit.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")})` : "",
        re = new RegExp(
          `(?<![\\d.,£$€{FS-]${clock ? "|:" : ""})${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}${tail}(?![\\d%]|[.,${clock ? ":" : ""}]\\d)`,
        );
      if (re.test(out)) {
        out = out.replace(re, `{${f.id}}`);
        break;
      }
    }
  }
  return out;
}

/** A copied number as the title rounds it, where no other rounds to the same. "17 MPa" for 17.0 is the same number: it keeps its place, like those beside it. */
function shorter(f: F, all: F[], title: string): string | null {
  const dp = /\.(\d+)/.exec(f.text)?.[1]?.length ?? 0,
    there = (t: string) => new RegExp(`(?<![\\d.,])${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\d]|[.,]\\d)`).test(title);
  if (there(plainNumber(f.value, dp))) return null;
  for (let d = dp - 1; d >= 0; d--) {
    const t = plainNumber(f.value, d);
    if (
      t !== plainNumber(f.value, dp).replace(/\.?0+$/, "") &&
      t.replace(/\D/g, "").replace(/^0+/, "").length > 1 &&
      there(t) &&
      all.every((g) => g === f || plainNumber(g.value, d) !== t)
    )
      return f.text.replace(plainNumber(f.value, dp), t);
  }
  return null;
}

/* ---------------- the last look ---------------- */

/** Every copied number worked out again from the rows that are drawn, through the recipe's own slices. */
function given(a: Ask, q: Built, mine: F[], data: Checked["data"], r: Recipe): string | null {
  if (!data) return "no rows to draw";
  if (r.thin) return null;
  const clock = clockIn(a.c);
  for (const [k, f] of q.facts.entries()) {
    const stored = r.facts.find((x) => x.id === mine[k]!.id);
    if (f.own || !stored) continue;
    const on = match(data, stored.where ?? "");
    if (!on) return `the slice "${stored.where}" can't be read`;
    const cell = a.c.rows[f.i]!.cells[f.j]!,
      col = data.cols.find((c) => c.name === f.cols[0]),
      v = (col?.v ?? []).flatMap((x, i) => (x !== null && on[i] ? [x / 10 ** (col!.dp ?? 0)] : [])).sort((x, y) => x - y),
      time = clock && clockWant(cell, clock),
      aim = time ? time.v : cell.v,
      half = (time ? time.tol : 0.5 * 10 ** -cell.dp) + 10 ** -(col?.dp ?? 0) * 0.51 + 1e-9;
    if (q.line) {
      const whole = match(data, whereOf(f.conds.slice(0, -1)))?.filter(Boolean).length ?? 0,
        part = on.filter(Boolean).length,
        p = (100 * part) / whole,
        ok = a.c.kind === "shares" ? part === cell.v && whole === a.c.rows[f.i]!.cells[1]!.v : Math.abs(p - cell.v) <= 0.5 * 10 ** -cell.dp + 1e-9;
      if (!ok) return `${part} of ${whole} are drawn where the write-up gives ${cell.text}`;
      continue;
    }
    if (f.kind === "count") {
      const n = on.filter(Boolean).length;
      if (n !== cell.v) return `${n} are drawn where the write-up gives ${cell.text}`;
      continue;
    }
    if (f.kind === "share" && a.c.kind !== "shares") {
      const of = match(data, whereOf(q.facts[k]!.conds.slice(0, 1)))?.filter(Boolean).length ?? 0,
        p = (100 * on.filter(Boolean).length) / of;
      if (!(Math.abs(p - cell.v) <= 0.5 * 10 ** -cell.dp + 1e-9)) return `${p}% are drawn where the write-up gives ${cell.text}`;
      continue;
    }
    if (f.kind === "share") {
      const sum = (n: string) => data.cols.find((c) => c.name === n)!.v!.reduce<number>((s, x, i) => s + (on[i] ? (x ?? 0) : 0), 0);
      if (sum(r.y[0]!) !== cell.v || sum(r.y[1]!) !== a.c.rows[f.i]!.cells[1]!.v) return "the shares drawn add up to other counts";
      continue;
    }
    const at = (p: number) => {
        const z = (v.length - 1) * p,
          l = Math.floor(z);
        return l + 1 < v.length ? v[l]! + (z - l) * (v[l + 1]! - v[l]!) : v[l]!;
      },
      sum = v.reduce((p, x) => p + x, 0),
      got =
        f.kind === "sum"
          ? sum
          : f.kind === "mean"
            ? sum / v.length
            : f.kind === "median"
              ? at(0.5)
              : f.kind === "p95"
                ? at(0.95)
                : f.kind === "max"
                  ? v.at(-1)!
                  : v[0]!;
    if (!(Math.abs(got - aim) <= half) && !cell.bound) return `the rows drawn give ${got} where the write-up gives ${cell.text}`;
  }
  return null;
}

/* ---------------- which is shown first ---------------- */

/** A title that says itself how small the gap is, or that there is none: "did not seem more important", "only 4.6% up". A hair's breadth among the readings is what it means. */
const SMALL =
  /\b(?:not|never|only|just|barely|hardly|scarcely|similar|alike|equal(?:ly)?|the same|(?:did|does|was|were|is|are|has|have|could|would)n['\u2019]t)\b/i;
/** A gap too small to see in the cloud it stands in is shown plain first, unless the finding is that there is no gap. */
function first(a: Ask, q: Built, tens = false): { show: "every" | "plain"; why: string } {
  if (q.line) return { show: "every", why: "the line the shares are taken at is drawn through every reading" };
  // A finding about the slowest one in ten can't stand on a picture that marks only the middle.
  const bare =
    q.v.form !== "spreads"
      ? undefined
      : a.s.cells.find((x) => {
          const r = a.c.rows[x.i]!,
            t = r.cells[x.j]?.text;
          return (
            !KIND[x.stat] &&
            !!t &&
            (a.c.strong.includes(r.name) ||
              a.c.strong.includes(a.c.across[x.j]?.name ?? "") ||
              new RegExp(`(?<![\\d.,])${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\d]|[.,]\\d)`).test(a.c.title))
          );
        });
  if (bare) return { show: "plain", why: `the finding is about ${bare.stat}, which this picture doesn't mark` };
  const y = q.t.cols.find((c) => c.name === q.v.y[0]);
  if (q.v.form === "shares" || q.v.form === "spreads" || q.guide?.kind === "same" || !y?.num) return { show: "every", why: "each one is drawn" };
  if (turned(a.c) && !CAN.turn && ["time", "cloud"].includes(q.v.form))
    return { show: "plain", why: "less is more on this scale, and this picture can't be drawn the other way up" };
  const by = q.t.cols.find((c) => c.name === (q.v.by ?? q.v.stage)),
    v = q.facts.map((f) => a.c.rows[f.i]!.cells[f.j]!.v),
    gap = Math.max(...v) - Math.min(...v),
    sets = new Map<number, number[]>();
  for (let i = 0; i < q.t.n; i++) {
    const k = by?.lv?.[i] ?? 0;
    (sets.get(k) ?? sets.set(k, []).get(k)!).push(y.num[i]!);
  }
  let ss = 0,
    n = 0;
  for (const s of sets.values()) {
    const m = s.reduce((p, x) => p + x, 0) / s.length;
    for (const x of s) ss += (x - m) ** 2;
    n += s.length;
  }
  const sd = Math.sqrt(ss / Math.max(1, n)),
    size = sd ? gap / sd : Infinity;
  // One reading far off stretches the scale until the gap is a hair on it. Two rows the title compares by name are the gap, whatever the others are.
  const told =
      a.c.across.length < 2 && a.c.rows.length > 2
        ? a.c.rows
            .filter((r) => r.cells[0] && new RegExp(`(?<![\\w-])${r.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`, "i").test(a.c.title))
            .map((r) => r.cells[0]!.v)
        : [],
    ends = told.length === 2 ? told : v,
    all = q.t.cols.filter((c) => q.v.y.includes(c.name) && c.num).flatMap((c) => [...c.num!].filter((x) => Number.isFinite(x))),
    lo = all.reduce((p, x) => Math.min(p, x), Infinity),
    hi = all.reduce((p, x) => Math.max(p, x), -Infinity),
    log = lo > 0 && tens,
    at = (x: number) => (log ? Math.log(x) : x),
    part = (at(Math.max(...ends)) - at(Math.min(...ends))) / (at(hi) - (log ? at(lo) : lo > 0 && lo < hi * 0.35 ? 0 : lo) || 1);
  if (part < 0.03 && ends.length > 1 && !nullWords(a.c.title) && !SMALL.test(a.c.title))
    return { show: "plain", why: `the gap is ${(100 * part).toFixed(1)}% of the scale's width` };
  if (size < 0.3 && q.t.n > 400 && !nullWords(a.c.title))
    return { show: "plain", why: `the gap is ${size.toFixed(2)} of the readings' own spread, among ${q.t.n} of them` };
  return { show: "every", why: `the gap is ${size === Infinity ? "all" : size.toFixed(2)} of the readings' own spread` };
}

/** Every number in these words, as it is typed: "9.3" of "9.3%", "13:08", "1207" of "1,207 ms". */
const typed = (words: string): string[] => (words.match(/\d[\d,]*(?:\.\d+)?(?::\d\d(?:\.\d+)?)*/g) ?? []).map((t) => t.replace(/,(?=\d{3})|,$/g, "")),
  dpIn = (t: string) => t.split(".")[1]?.length ?? 0;
/** The same number, or one that rounds to it: "296" in a title is the 295.8 on the picture. */
const sameNumber = (said: string, drawn: string) =>
  said === drawn || (!said.includes(":") && !drawn.includes(":") && dpIn(drawn) > dpIn(said) && Number(drawn).toFixed(dpIn(said)) === said);
/** The numbers on a drawing at both of its sizes as its page shows them, which may have given some up, without those of its scales. It is asked more than once of the same picture, and drawn once. */
const onIt = (g: Checked): string[][] => {
    const had = drawnOnce.get(g);
    if (had) return had;
    const l = figure(g, [340, 720])
      .drawings.slice(0, 2)
      .map((d) =>
        typed(
          (d.svg.match(/<text\b[^>]*>[\s\S]*?<\/text>/g) ?? [])
            .filter((t) => !/^[^>]*gx-tk/.test(t))
            .map((t) => t.replace(/<[^>]+>/g, " "))
            .join(" ; "),
        ),
      );
    drawnOnce.set(g, l);
    return l;
  },
  drawnOnce = new WeakMap<Checked, string[][]>();
/**
 * The first number in the title that the copied rows print and this picture doesn't, at one of its sizes: "from 9.3% to 3.3%" over twelve months, none of them
 * 3.3%. A number neither of them prints, like the £10 of a deposit, decides nothing.
 */
export function unseen(every: Checked, flat: Checked): string | null {
  const said = typed(fill(flat.recipe.title, flat.recipe));
  if (!said.length) return null;
  const h = layout(flat, 720).hits,
    rows = h.x.flatMap((_, k) => typed(h.read(k).title));
  return said.find((t) => rows.some((n) => sameNumber(t, n)) && onIt(every).some((l) => !l.some((n) => sameNumber(t, n)))) ?? null;
}
/**
 * The other way about: the first number in the title that this picture prints and the copied rows don't at either size, like the "4.6% more" worked out between two
 * averages. The wide drawing decides, as a phone's own letters may still find room for what isn't on the narrow one here.
 */
export function onlyHere(every: Checked, flat: Checked): string | null {
  const said = typed(fill(every.recipe.title, every.recipe));
  return (
    said.find(
      (t) =>
        onIt(every)
          .at(-1)!
          .some((n) => sameNumber(t, n)) && !onIt(flat).some((l) => l.some((n) => sameNumber(t, n))),
    ) ?? null
  );
}

/* ---------------- a view of one long file, where the model gave no rows ---------------- */

/** The model's names for codes, on the levels themselves and on every fact about them: "1" is "Friend or family". */
function relabelled(m: Material, table: string, by: string, groups: { code: string; name: string }[]): Material {
  const t = m.tables.find((q) => q.id === table),
    g = t?.cols.find((c) => c.name === by);
  if (!t || !g?.levels || !groups.length) return m;
  const to = new Map(
      groups.map((q) => [
        q.code.trim().toLowerCase(),
        q.name
          .replace(/[<>=!{}]/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, PLOT_LIMITS.nameChars),
      ]),
    ),
    levels = g.levels.map((l) => to.get(l.toLowerCase()) || l);
  if (new Set(levels.map((l) => l.toLowerCase())).size < levels.length) return m;
  const old = new Map(g.levels.map((l, k) => [l.toLowerCase(), levels[k]!])),
    col: Col = { ...g, levels, raw: g.raw.map((r, i) => (g.lv![i]! < 0 ? r : levels[g.lv![i]!]!)) },
    facts = m.facts.map((f) => {
      if (f.table !== table || !f.conds.some((x) => x.col === by)) return f;
      const conds = f.conds.map((x) => (x.col === by ? { ...x, value: old.get(x.value.toLowerCase()) ?? x.value } : x));
      return { ...f, conds, where: whereOf(conds) };
    });
  return { ...m, tables: m.tables.map((q) => (q === t ? { ...t, cols: t.cols.map((c) => (c === g ? col : c)) } : q)), facts };
}
const short = (s: string): boolean => wordCount(s) <= PLOT_LIMITS.testedWords;
/** The model named a view of one file in place of rows: round four's checks hold it to the file, and draw it as they did. */
export function fromFile(
  file: Plan["file"] & { groups?: { code: string; name: string }[]; /** One of several measures asked for. */ cut?: boolean },
  words: { title: string; note?: string; tested?: string } & Called,
  material: Material,
): {
  every: Checked | null;
  questions: string[];
  misses: Miss[];
  /** The one question that comes before any drawing: what a scale measures. */ asks?: string;
} {
  if (!file.table || !file.form) return { every: null, questions: [], misses: [] };
  const m = relabelled(material, file.table, file.by, file.groups ?? []),
    said = m.sentences.map((q) => q.text).join(" "),
    t0 = m.tables.find((q) => q.id === file.table),
    names = t0 ? scaleNames(t0, file, words, said, (n) => cap(spell(sayCol(t0, n), m.sentences, t0.cols.find((c) => c.name === n)?.unit))) : [],
    o = choose(
      settle(m),
      {
        form: file.form,
        table: file.table,
        x: file.x,
        y: file.y,
        by: file.by,
        mark: "",
        also: [],
        title: words.title,
        note: words.note ?? "",
        tested: short(words.tested ?? "") ? (words.tested ?? "") : (testCut(words.tested!, undefined, short) ?? words.tested!),
        line: "",
        names: t0 && [file.x, ...file.y].some((n) => typedHeading(n)) ? names : [],
      },
      file.cut,
    );
  // Those checks take a title down where our own sum doubts its gap. The person is asked about that instead, so the title stands as it was typed.
  const g = o.graph,
    faults = o.misses.filter((q) => q.what.startsWith("title: ")),
    t = g && m.tables.find((q) => q.id === g.recipe.table),
    by = t?.cols.find((c) => c.name === g!.recipe.by);
  // A line under the graph calls a column what its scale does.
  if (g?.recipe.notes && t)
    for (const [i, n] of [file.x, ...file.y].filter((q) => q && !/^none$/i.test(q)).entries())
      if (names[i] && t.cols.some((c) => c.name === n)) {
        const old = cap(plainName(n)),
          old2 = cap(sayCol(t, n));
        g.recipe.notes = g.recipe.notes.map((q) => [old, old2].reduce((a, o) => a.split(o).join(names[i]!).split(low(o)).join(low(names[i]!)), q));
      }
  if (g && t) {
    const scales = [...(g.recipe.form === "cloud" || g.recipe.form === "time" ? [g.recipe.x ?? ""] : []), ...g.recipe.y];
    for (const n of scales) {
      const c = component(n, said);
      if (c) g.recipe.names[n] = c;
    }
    const q = unnamed(t, scales, g.recipe.names, said);
    if (q)
      return {
        every: null,
        questions: [],
        misses: [...o.misses, { id: "words", what: `nothing says in words what "${q}" measures` }],
        asks: `What does \u201c${q}\u201d measure? A few words will do.`,
      };
    const pair = scales.length === 3 && g.recipe.form === "time" && !g.recipe.by ? g.recipe.y.map((n) => t.cols.find((c) => c.name === n)!) : [],
      run = t.cols.find((c) => c.name === g.recipe.x);
    if (pair.length === 2 && run && (pair[0]!.unit ?? "") !== (pair[1]!.unit ?? "")) {
      const q = toldOf(t, run, pair, m.sentences, Math.max(0, ...g.recipe.facts.map((f) => Number(f.id.slice(1)) || 0)));
      delete g.recipe.window;
      delete g.recipe.steps;
      if (q) {
        g.recipe.facts = [...g.recipe.facts, ...q.facts];
        g.recipe.steps = q.facts.map((f) => f.id);
        Object.assign(g.recipe.names, q.names);
      }
      const odd = doubted(pair, t.n, m.sentences);
      if (odd.length) g.recipe.notes = [...(g.recipe.notes ?? []), ...odd];
    }
    if (by?.levels && g.recipe.form === "cloud" && !g.recipe.strong && !g.recipe.strongs?.length) {
      const one = setApart(words.title, by.levels);
      if (one) g.recipe.strong = one;
    }
  }
  if (!g || !t || !by?.levels || faults.length !== 1 || faults[0]!.what !== `title: ${LOOSE}`)
    return { every: g, questions: o.questions, misses: o.misses };
  const { unclear: _, ...r } = g.recipe,
    rows = by.levels
      .map((_l, k) =>
        Array.from({ length: t.n }, (_i, i) => i).filter(
          (i) => t.keep[i] && by.lv![i] === k && r.y.every((n) => has(t.cols.find((c) => c.name === n)!, i)),
        ),
      )
      .filter((l) => l.length),
    title = words.title.trim().replace(/\.$/, "");
  return {
    every: {
      ...g,
      recipe: {
        ...r,
        title: cap(title),
        origin: "ai-repaired",
        ...(believable(t, rows, { y: r.y, by: [by.name] }, m.sentences, words.tested) ? { unclear: true } : {}),
      },
    },
    questions: o.questions.filter((q) => q !== TITLE_ASK),
    misses: o.misses,
  };
}
/**
 * A view of a long file is marked with the number its title or its finding gives, or with none. Code's own pick, "12 of 240" buses past a line nobody drew, was read
 * as the finding's "44 of 240". Where the write-up works to a limit, the readings past it are the ones counted, and the limit is drawn.
 */
export function saidLarge(g: Checked, words: string, limit: { value: string; name: string; on: string } | undefined, m: Material): Checked {
  const r = g.recipe,
    f = r.facts.find((x) => x.id === r.mark),
    edge = typed(limit?.value ?? "")[0],
    /* "More than 10 minutes" doesn't say that 10 of them were. */ said = typed(words).filter(
      (x) => !(f && ["tail", "count"].includes(f.kind) && x === edge),
    ),
    held = (t: string) => typed(t).some((x) => said.some((q) => sameNumber(q, x))),
    t = m.tables.find((q) => q.id === r.table),
    col = t?.cols.find((c) => c.name === r.y[0]);
  if (
    !f ||
    r.small ||
    held(f.say ?? f.text) ||
    held(f.text) ||
    (["ratio", "percent"].includes(f.kind) && /\b(?:halv|half|twice|doubl|tripl|treb|times)/i.test(words)) ||
    !onIt(g).some((q) => q.includes(typed(f.say ?? f.text)[0] ?? ""))
  )
    return g;
  const used = `${r.title} ${r.note ?? ""} ${r.tested ?? ""}`,
    rest = r.facts.filter((x) => x !== f || used.includes(`{${f.id}}`)),
    { mark: _, ...bare } = r;
  const read = /^\s*[\u00a3$\u20ac]?\s*(-?[\d,]*\.?\d+)\s*(.*?)\s*$/.exec(limit?.value ?? ""),
    v = read ? Number(read[1]!.replace(/,/g, "")) : NaN,
    there = Number.isFinite(v) && m.sentences.some((s) => typed(s.text).some((x) => Number(x) === v)),
    mine = !read?.[2] || unitFactor(read[2], col?.unit) === 1;
  if (
    limit?.on === "values" &&
    there &&
    mine &&
    col?.num &&
    t &&
    ["tail", "marks"].includes(r.form) &&
    !r.by &&
    !r.only &&
    r.y.length === 1 &&
    !r.guide &&
    !r.log?.length
  ) {
    const rows = Array.from({ length: t.n }, (_x, i) => i).filter((i) => t.keep[i] && has(col, i)),
      over = rows.filter((i) => col.num![i]! > v).length,
      below = rows.filter((i) => col.num![i]! < v).length,
      down =
        !said.includes(String(over)) && (said.includes(String(below)) || /\b(?:under|below|less than|fewer than|short of|missed)\b/i.test(words)),
      n = down ? below : over;
    if (n > 0 && n < rows.length) {
      const id = `F${1 + Math.max(0, ...r.facts.map((x) => Number(x.id.slice(1)) || 0))}`,
        sid = `S${1 + Math.max(0, ...r.stated.map((x) => Number(x.id.slice(1)) || 0))}`,
        text = read![1]!;
      return {
        ...g,
        recipe: {
          ...r,
          mark: id,
          facts: [
            ...rest,
            {
              id,
              kind: "tail",
              table: r.table,
              cols: [col.name],
              where: whereOf([{ col: col.name, op: down ? "<" : ">", value: String(v) }]),
              value: n,
              text: number(n),
              of: rows.length,
              from: "all",
            },
          ],
          stated: [...r.stated, { id: sid, text, value: v, ...(col.unit ? { unit: col.unit } : {}), quote: "" }],
          guide: { kind: "level", at: sid, axis: "x", name: `${cap(limit.name.trim()) || "Limit"} ${withUnit(text, col.unit)}` },
        },
      };
    }
  }
  // Another number of the same picture that the words do give stands in its place.
  const other = r.facts.find(
    (x) =>
      x !== f &&
      ["mean", "median", "max", "min", "p95", "count", "share", "diff", "change", "percent"].includes(x.kind) &&
      (held(x.say ?? x.text) || held(x.text)),
  );
  return { ...g, recipe: other ? { ...r, mark: other.id } : { ...bare, facts: r.guide?.at === f.id ? r.facts : rest } };
}
