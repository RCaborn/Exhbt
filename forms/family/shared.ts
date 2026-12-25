import { plainName } from "../../num";
import { cap, has, headed, kept, low, nice, number, r1, say, scale, set, ticks, word, type Axis } from "../kit";
import type { Around, Fault, Form, Graph, Made, Material, Offer, Readout, Scene, Sheet, Table, Told, Vouched } from "../types";
import type { Col } from "../../table";
import type { Line, Shade } from "../../draw/scene";

/**
 * What the pictures of `family` share: a line for each of several things along steps that have an order. Each is a Kin, and the recipe keeps which in `set.kind`:
 * places in a table (standings), parts of a whole as time passes (parts), two scales in steps of ten (powers), a fall that halves (halving), curves that start
 * higher at each setting (starts), and one line measured twice (between).
 */
export interface Kin {
  offers(t: Table, m: Material): Offer[];
  made(f: Form, o: Offer, told: Told, m: Material): Made;
  facts(g: Graph): Vouched[];
  draw(f: Form, s: Scene, g: Graph): void;
  /** The small picture, and the two scales it was drawn on, from which a press finds its reading. */ tile(
    s: Scene,
    g: Graph,
  ): [(x: number) => number, (y: number) => number] | null;
  count(g: Graph, short: boolean): string;
  speak(g: Graph): string;
  table(g: Graph): Sheet;
  press(g: Graph, k: number): Readout;
  own(g: Graph): string;
  means(g: Graph, a: Around): Fault[];
}
export type P = [number, number];
export { cap, headed, low };

/** A scale that stops at its own first and last reading, with a little air, and whose round numbers are the ones inside it. */
export function tight(lo: number, hi: number, a: number, b: number, o: { n?: number; unit?: string; air?: number } = {}): Axis {
  const pad = (hi - lo) * (o.air ?? 0),
    [L, H] = [lo - pad, hi + pad],
    T = ticks(...nice(lo, hi, o.n ?? 5), o.n ?? 5).filter((t) => t.v >= L - 1e-9 && t.v <= H + 1e-9);
  return {
    at: scale(L, H, a, b),
    ticks: T.map((t, i) => ({
      v: t.v,
      text: o.unit && i === T.length - 1 ? say(t.v, Math.max(0, (t.text.split(".")[1] ?? "").length), o.unit) : t.text,
    })),
  };
}

/* ---------------- steps ---------------- */

export type Step = { v: number; text: string };
const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
type Read = { kind: string; v: number };
function stepOf(n: string): Read | null {
  const s = n.trim();
  let m = /^((?:1[6-9]|20)\d\d)$/.exec(s);
  if (m) return { kind: "year", v: Number(m[1]) };
  m = /^((?:1[6-9]|20)\d\d)\s?[-/\u2013]\s?(\d\d|\d{4})$/.exec(s);
  if (m) return (Number(m[1]) + 1) % 100 === Number(m[2]) % 100 ? { kind: "season", v: Number(m[1]) } : null;
  m = /^(week|wk|term|year|yr|round|month|day|wave|visit|season|quarter|session|game ?week|match ?day|census)\s?(\d{1,3})$/i.exec(s);
  if (m) return { kind: m[1]!.toLowerCase(), v: Number(m[2]) };
  m = /^([A-Za-z]{3,9})\.?$/.exec(s);
  const k = m ? MONTHS.indexOf(m[1]!.toLowerCase().slice(0, 3)) : -1;
  return k >= 0 &&
    (m![1]!.length === 3 || /^(?:january|february|march|april|june|july|august|sept|september|october|november|december)$/i.test(m![1]!))
    ? { kind: "month", v: k }
    : null;
}
/** Headings or cells that are steps in an order, every one written the same way and each later than the last: "1998-99", "Week 3", "1990", "Mar". Null where one isn't. */
export function stepsOf(names: readonly string[]): Step[] | null {
  if (names.length < 2) return null;
  const got = names.map(stepOf);
  if (got.some((q) => !q) || new Set(got.map((q) => q!.kind)).size > 1) return null;
  const v = got.map((q) => q!.v);
  return v.every((x, i) => !i || x > v[i - 1]!) ? v.map((x, i) => ({ v: x, text: names[i]!.trim() })) : null;
}

/* ---------------- a wide table ---------------- */

/** Several things over the same steps, whichever way round the table holds them: a value for thing `k` at step `j` is `Y[k][j]`. */
export type Wide = {
  whos: string[];
  steps: Step[];
  Y: (number | null)[][];
  who: string;
  step: string;
  unit?: string;
  dp: number;
  x?: Col;
  /** The one column of readings, in a table with a row for each. */ y?: Col;
  cols: Col[];
};
const ALL = /^(?:(?:grand|sub)[ -]?)?(?:total|sum|all|overall)s?\b/i;
export function wideOf(t: Table): Wide | null {
  const rows = kept(t),
    nums = t.cols.filter(
      (c) => !c.made && !!c.num && (c.type === "number" || c.type === "order" || (c.type === "group" && !c.levels?.some((l) => /[a-z]/i.test(l)))),
    );
  // Things down the side, steps along the top.
  const label = t.cols.find((c) => !c.made && (c.type === "label" || (c.type === "group" && !c.num)) && c.gaps === 0 && new Set(c.raw).size === t.n),
    heads = label ? nums.map((c) => ({ c, name: plainName(c.name).replace(/\s*\(.*\)$/, "") })) : [],
    along = heads.length >= 4 ? stepsOf(heads.map((h) => h.name)) : null;
  if (label && along && t.n >= 3 && t.n <= 30) {
    const on = rows.filter((i) => !ALL.test(label.raw[i]!));
    return {
      whos: on.map((i) => label.raw[i]!.trim()),
      steps: along,
      Y: on.map((i) => heads.map(({ c }) => (has(c, i) ? c.num![i]! : null))),
      who: plainName(label.name),
      step: "",
      ...(nums[0]!.unit ? { unit: nums[0]!.unit } : {}),
      dp: Math.max(...nums.map((c) => c.dp)),
      cols: nums,
    };
  }
  // Steps down the side, things along the top.
  const x = t.cols.find(
    (c) =>
      !c.made &&
      (c.type === "date" || c.type === "label" || c.type === "group" || c.type === "order" || c.type === "number") &&
      !!stepsOf(rows.map((i) => c.raw[i] ?? "")),
  );
  if (!x || rows.length < 4) return null;
  const on = nums.filter((c) => c !== x && !ALL.test(plainName(c.name)) && /[a-z]/i.test(c.name)),
    /* A unit the write-up gave to some of the columns holds for the rest. */ units = new Set(on.flatMap((c) => (c.unit ? [c.unit] : [])));
  if (on.length < 3 || on.length > 30 || units.size > 1) return null;
  return {
    whos: on.map((c) => plainName(c.name)),
    steps: stepsOf(rows.map((i) => x.raw[i] ?? ""))!,
    Y: on.map((c) => rows.map((i) => (has(c, i) ? c.num![i]! : null))),
    who: "",
    step: plainName(x.name),
    ...(units.size ? { unit: [...units][0]! } : {}),
    dp: Math.max(...on.map((c) => c.dp)),
    x,
    cols: on,
  };
}

const COUNTED = /^(?:week|wk|term|year|yr|round|month|day|wave|visit|season|quarter|session|game ?week|match ?day|census)s?$/i;
/** The same from a tidy table, a row for each thing at each step: "round, rider, position". One reading at most for a thing at a step, and seven in ten of them there. */
function pivoted(t: Table): Wide[] {
  const on = kept(t),
    cols = t.cols.filter((c) => !c.made && c.gaps === 0),
    out: Wide[] = [];
  for (const by of cols.filter((c) => (c.type === "group" || c.type === "label") && c.raw.some((r) => /[a-z]/i.test(r)))) {
    const whos = [...new Set(on.map((i) => by.raw[i]!.trim()))].filter((n) => !ALL.test(n));
    if (whos.length < 3 || whos.length > 30 || on.length < whos.length * 3) continue;
    for (const x of cols) {
      if (x === by) continue;
      // Round 3 is written as a bare 3 under its heading.
      const head = plainName(x.name).trim(),
        text = (i: number) =>
          COUNTED.test(head) && /^\d{1,3}$/.test(x.raw[i]!.trim()) ? `${cap(head.toLowerCase())} ${x.raw[i]!.trim()}` : x.raw[i]!.trim(),
        seen = [...new Set(on.map(text))],
        at = seen.map((n) => ({ n, s: stepOf(n) }));
      if (seen.length < 4 || at.some((q) => !q.s)) continue;
      const steps = stepsOf(at.sort((a, b) => a.s!.v - b.s!.v).map((q) => q.n));
      if (!steps) continue;
      for (const y of t.cols.filter(
        (c) => !c.made && !!c.num && c !== x && c !== by && (c.type === "number" || c.type === "order" || c.type === "group"),
      )) {
        const Y = whos.map((): (number | null)[] => steps.map(() => null));
        let twice = false,
          n = 0;
        for (const i of on) {
          const k = whos.indexOf(by.raw[i]!.trim());
          if (k < 0 || !has(y, i)) continue;
          const j = steps.findIndex((q) => q.text === text(i));
          if (Y[k]![j] !== null) twice = true;
          Y[k]![j] = y.num![i]!;
          n++;
        }
        if (!twice && n >= whos.length * steps.length * 0.7)
          out.push({ whos, steps, Y, who: plainName(by.name), step: head, ...(y.unit ? { unit: y.unit } : {}), dp: y.dp, x, y, cols: [y] });
      }
    }
  }
  return out;
}
/** Every way a table holds several things over the same steps. */
export const widesOf = (t: Table): Wide[] => {
  const w = wideOf(t);
  return w ? [w] : pivoted(t);
};

/* ---------------- words ---------------- */

/** A name as the write-up writes it where the file has it in small letters or in code: "turing" is Turing, and "x2b" is X2B. */
export function writtenAs(name: string, text: string): string {
  const n = name.replace(/_/g, " ").trim();
  if (!n || /[A-Z]/.test(n)) return n;
  const all = [...text.matchAll(new RegExp(`(?<![\\w-])${n.replace(/[^\w ]/g, "\\$&")}(?![\\w-])`, "gi"))].map((m) => m[0]),
    by = new Map<string, number>();
  for (const w of all) by.set(w, (by.get(w) ?? 0) + 1);
  return [...by].sort((a, b) => b[1] - a[1])[0]?.[0] ?? cap(n);
}
/** What one of the things is called, one and many: from the write-up's own word, the heading, or "thing". */
export function nounsOf(told: Told, head: string): [string, string] {
  const one = low((told.rowIs || (/^[a-z][a-z ]{2,}$/i.test(head) ? head : "") || "line").trim()),
    many = told.rowsAre?.trim() || (/(?:s|x|ch|sh)$/.test(one) ? `${one}es` : /[^aeiou]y$/.test(one) ? `${one.slice(0, -1)}ies` : `${one}s`);
  return [one, low(many)];
}
/** "Euler\u2019s", and "Birds\u2019" for a name that is many already. */
export const whose = (n: string): string => `${n}\u2019${/s$/.test(n) && !/(?:ss|us|is)$/.test(n) ? "" : "s"}`;
export const ORD = (n: number): string => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

/** The names a title speaks of, in the order it speaks of them, short ones like "K7" too. A name that stands inside a longer one of the list isn't spoken of. */
export function spoken(names: readonly string[], title: string): string[] {
  const at = names
    .map((n) => ({ n, i: title.toLowerCase().search(new RegExp(`(?<![\\w-])${n.toLowerCase().replace(/[^\w ]/g, "\\$&")}(?![\\w-])`)) }))
    .filter((q) => q.n.trim() && q.i >= 0);
  // A lone letter is only a name where it is written large: "a" isn't thing A.
  return at
    .filter(
      (q) =>
        (q.n.length > 1 || (/[B-HJ-Z\d]/.test(q.n) && title.includes(q.n))) &&
        !at.some((r) => r.n !== q.n && r.n.length > q.n.length && r.i <= q.i && r.i + r.n.length >= q.i + q.n.length),
    )
    .sort((a, b) => a.i - b.i)
    .map((q) => q.n);
}
/** The clauses of a title, each with the names it speaks of: "Red rose while Blue fell" is two. */
export const clauses = (title: string): string[] => title.split(/\b(?:while|whereas|but|and|as)\b|[,;]/i);
const UPS =
    /\b(?:rose|rise[ns]?|rising|climb\w*|improv\w*|(?:moved|went|gone|going) up|up|grew|grow[ns]?|gain(?:ed|s)|increas\w+|overt(?:ook|akes?))\b/i,
  DOWNS =
    /\b(?:fell|fall(?:s|en|ing)?|slip\w*|dropp?\w*|declin\w*|sank|slid|(?:moved|went|gone|going) down|down|lost|shr[aiu]nk\w*|decreas\w+|cut|dwindl\w+)\b/i,
  TURNED = /\b(?:not?|never|nor|neither|hardly|barely|before|until|then|again|back)\b|n['\u2019]t\b/i;
/** The first thing a title says went one way whose own line went the other, or null. `went` is 1 for up, -1 for down and 0 where it can't tell. */
export function wrongWay(title: string, names: (clause: string) => string[], went: (name: string) => number): string | null {
  for (const c of clauses(title)) {
    if (TURNED.test(c)) continue;
    const up = UPS.test(c),
      down = DOWNS.test(c),
      who = names(c);
    if (up === down || who.length !== 1) continue;
    const w = went(who[0]!);
    if (w && w > 0 !== up) return `${who[0]} went the other way`;
  }
  return null;
}

/* ---------------- a finished graph's lines ---------------- */

/** One thing's readings, in the order of its steps. `i` is the row each came from. */
export type Run = { k: number; name: string; pts: { x: number; y: number; i: number }[] };
const RUNS = new WeakMap<Graph, Run[]>();
export function runsOf(g: Graph): Run[] {
  const had = RUNS.get(g);
  if (had) return had;
  const X = g.val("x"),
    Y = g.val("y"),
    names = g.col("name")?.levels ?? [""],
    by = g.col("name")?.v,
    out: Run[] = names.map((name, k) => ({ k, name, pts: [] }));
  for (let i = 0; i < g.n; i++) {
    const x = X[i],
      y = Y[i],
      k = by ? by[i] : 0;
    if (x === null || x === undefined || y === null || y === undefined || k === null || k === undefined || !out[k]) continue;
    out[k]!.pts.push({ x, y, i });
  }
  for (const r of out) r.pts.sort((a, b) => a.x - b.x || a.i - b.i);
  const on = out.filter((r) => r.pts.length);
  RUNS.set(g, on);
  return on;
}
export const named = (g: Graph): string[] => g.r.strongs ?? [];
export const isDark = (g: Graph, name: string): boolean => named(g).includes(name);
export const stepText = (g: Graph, x: number): string => {
  const c = g.col("x"),
    i = g.val("x").findIndex((v) => v === x),
    t = g.col("when") && i >= 0 ? word(g, "when", i) : "";
  return t || number(x, c?.dp ?? 0);
};
/** Feet of the steps, thinned to what fits: the first, the last, and even ones between. */
export function footSteps(g: Graph, s: Scene, xs: readonly number[], wide: number, size: number): Axis["ticks"] {
  const text = xs.map((x) => stepText(g, x)),
    w = Math.max(...text.map((t) => s.m(t, size, "r"))) + 16,
    most = Math.max(2, Math.floor(wide / w)),
    n = xs.length - 1;
  if (n < 1) return xs.map((v, i) => ({ v, text: text[i]! }));
  const by = [1, 2, 3, 4, 5, 10, 20, 25, 50].find((b) => n / b + 1 <= most) ?? n;
  return xs.flatMap((v, i) => (i === n || (i % by === 0 && (n - i) * (wide / n) >= w - 6) ? [{ v, text: text[i]! }] : []));
}
export const poly = (p: readonly P[]): string => (p.length > 1 ? `M${p.map(([a, b]) => `${r1(a)} ${r1(b)}`).join("L")}` : "");
/** A line through a run in one shade, with its room held. */
export function ran(s: Scene, layer: "marks" | "finding" | "guides", shade: Shade, p: readonly P[], width: number, cls = ""): void {
  if (p.length < 2) return;
  s.add(layer, `<path class="gx-l gx-fine gx-s-${shade}${cls}" style="--w:${r1(width)}px" d="${poly(p)}"/>`);
  for (let i = 1; i < p.length; i++) s.room.line(p[i - 1]!, p[i]!, width / 2 + 1);
}
export const big = (s: Scene, text: string): Line => ({ text, size: s.phone ? 21 : 25, weight: "f" });
/** A row for each reading while there are sixty or fewer, else the first and the last of each line. */
export function sheet(g: Graph, of: (r: Run, p: Run["pts"][number]) => string[], heads: string[]): Sheet {
  const R = runsOf(g),
    n = R.reduce((a, r) => a + r.pts.length, 0);
  return { heads, rows: R.flatMap((r) => (n <= 60 || isDark(g, r.name) ? r.pts : [r.pts[0]!, r.pts.at(-1)!]).map((p) => of(r, p))) };
}
export const nouns = (g: Graph): [string, string] => [g.name("row") || "line", g.name("rows") || "lines"];
export const units = (g: Graph, v: number, part = "y"): string => say(v, g.col(part)?.dp ?? 0, g.col(part)?.unit);
export const gone = (g: Graph): boolean => !runsOf(g).length;
export const kindOf = (g: Graph): string => set(g, "kind", "standings");
export const median = (v: readonly number[]): number => {
  const s = [...v].sort((a, b) => a - b);
  return s.length ? (s[(s.length - 1) >> 1]! + s[s.length >> 1]!) / 2 : 0;
};
/** The straight line through points, by least squares. */
export function straight(p: readonly P[]): { a: number; b: number; r2: number } | null {
  const n = p.length,
    mx = p.reduce((t, q) => t + q[0], 0) / n,
    my = p.reduce((t, q) => t + q[1], 0) / n;
  let xx = 0,
    xy = 0,
    yy = 0;
  for (const [x, y] of p) {
    xx += (x - mx) ** 2;
    xy += (x - mx) * (y - my);
    yy += (y - my) ** 2;
  }
  return n > 1 && xx > 0 ? { a: my - (xy / xx) * mx, b: xy / xx, r2: yy ? (xy * xy) / (xx * yy) : 1 } : null;
}
/** "12 seasons", or "11 teams" where the two forms of the word are known. */
export const count = (
  n: number,
  one: string,
  many = /(?:s|x|ch|sh)$/.test(one) ? `${one}es` : /[^aeiou]y$/.test(one) ? `${one.slice(0, -1)}ies` : `${one}s`,
): string => `${number(n, 0)} ${n === 1 ? one : many}`;
