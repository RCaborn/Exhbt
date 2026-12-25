import {
  answers,
  beside,
  cap,
  dots,
  fine,
  finish,
  fitRows,
  footAxis,
  groups,
  has,
  headed,
  kept,
  low,
  made,
  number,
  numbers,
  plainDp,
  plainScale,
  plural,
  r1,
  say,
  sayCol,
  set,
  squash,
  ticks,
  scale,
  titleOf,
  under,
  type Axis,
} from "./kit";
import type { Col } from "../table";
import type { Fault, Form, Graph, Mark, Material, Offer, Scene, Shade, Table, Told, Vouched } from "./types";

/**
 * What a student drew as a radar: a few things measured on the same several counts. The shape a radar makes changes with the order its spokes are in, so
 * nothing is drawn round here. Each measure has a row of its own on one scale and each thing a dot on it, the named one dark, and the rows run from where
 * the named one is furthest ahead to where it is furthest behind.
 * The rows hold `what`, the measure, `name`, the thing, and `v`. `set.lo` and `set.hi` are the two ends of the scale, where the write-up gives them.
 */
export type WheelFound = {
  things: string[];
  whats: string[];
  v: (number | null)[][];
  src: number[][];
  dp: number;
  unit?: string;
  lo?: number;
  hi?: number;
  one: string;
  what: string;
  name: Col;
  parts: Record<string, string>;
};

/** Only where the write-up says it drew one: any other table of this shape has forms of its own. */
const RADAR = /\b(?:radar|spider(?:[ -]?web)?|cobweb|star|polar|web)[ -](?:chart|plot|graph|diagram)s?\b|\bspider ?grams?\b|\bkiviat\b/i;
const SUM = /^(?:(?:overall|total|sum|average|mean|rank|position|n|id|no\.?|year|age)(?: (?:score|mark|rating))?)$/i,
  MEASURE =
    /^(?:skill|measure|area|category|dimension|attribute|question|factor|trait|criteri\w+|aspect|subject|domain|quality|feature|item|statement|need|theme)/i;
const COUNT: Record<string, number> = {
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    eleven: 11,
    twelve: 12,
    both: 2,
    half: 0,
  },
  countOf = (w: string): number => COUNT[w.toLowerCase()] ?? (/^\d{1,2}$/.test(w) ? Number(w) : NaN);
const single = (w: string): string => (/ies$/.test(w) ? w.replace(/ies$/, "y") : /(?:ch|sh|x|ss)es$/.test(w) ? w.slice(0, -2) : w.replace(/s$/, ""));
/** What the write-up calls that many of them: "six skills". */
const nounOf = (n: number, text: string): string => {
  for (const m of text.matchAll(/\b(\d{1,2}|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?: \w+)? ([a-z]{3,}s)\b/gi))
    if (countOf(m[1]!) === n && !/^(?:times|days|weeks|months|years|hours|minutes|points|marks|stars|has|was|its|this)$/i.test(m[2]!))
      return low(m[2]!);
  return "";
};
/** "from 1 to 5", "out of 100": the two ends of the scale, where every number is between them. */
function endsOf(text: string, all: readonly number[]): [number, number] | null {
  const top = Math.max(...all),
    least = Math.min(...all);
  for (const m of text.matchAll(/\b([01])\s?(?:to|-|\u2013|and)\s?(4|5|6|7|9|10|20|100)\b|\bout of (4|5|6|7|9|10|20|100)\b/gi)) {
    const lo = m[1] ? Number(m[1]) : 0,
      hi = Number(m[2] ?? m[3]);
    if (least >= lo && top <= hi && top > lo + (hi - lo) / 4) return [lo, hi];
  }
  return null;
}
export function findWheel(t: Table, m: Material): WheelFound | null {
  const text = m.wrote ?? m.text;
  if (!RADAR.test(text) || t.n < 2 || t.n > 72) return null;
  const rows = kept(t),
    words = t.cols.filter(
      (c) => !c.made && !c.num && (c.type === "label" || c.type === "group") && rows.filter((i) => has(c, i)).length >= rows.length - 1,
    ),
    every = numbers(t),
    some = every.filter((c) => !SUM.test(c.name.trim())),
    nums = some.length ? some : every;
  if (!words.length || !nums.length || rows.length < 2) return null;
  const cell = (c: Col, i: number) => (has(c, i) ? c.num![i]! : null),
    wordOf = (c: Col, i: number) => squash(c.levels && c.lv ? (c.levels[c.lv[i]!] ?? "") : (c.raw[i] ?? ""));
  let things: string[] = [],
    whats: string[] = [],
    v: (number | null)[][] = [],
    src: number[][] = [],
    dp = 0,
    unit: string | undefined,
    name: Col,
    turned = false,
    parts: Record<string, string>;
  const alone = words.find((c) => new Set(rows.map((i) => low(wordOf(c, i)))).size === rows.length);
  if (alone && nums.length >= 2) {
    // One column of names and the rest of them numbers. The things are the fewer of the two, unless the heading over the names says they are what was measured.
    if (new Set(nums.map((c) => c.unit ?? "")).size > 1) return null;
    name = alone;
    dp = Math.max(...nums.map((c) => c.dp));
    unit = nums[0]!.unit;
    const down = rows.map((i) => wordOf(alone, i)),
      over = nums.map((c) => cap(sayCol(t, c.name)));
    turned = MEASURE.test(alone.name.trim()) || (rows.length > nums.length && nums.length <= 6);
    things = turned ? over : down;
    whats = turned ? down : over;
    v = whats.map((_, w) => things.map((_, k) => (turned ? cell(nums[k]!, rows[w]!) : cell(nums[w]!, rows[k]!))));
    src = whats.map((_, w) => things.map((_, k) => (turned ? rows[w]! : rows[k]!)));
    parts = { name: alone.name, from: nums[0]!.name, to: nums.at(-1)!.name };
  } else {
    // A row for each score: who, what and how much.
    const col = nums.length === 1 ? nums[0]! : headed(nums, /\b(?:score|rating|value|mark|level|mean)\b/i);
    if (!col || words.length < 2) return null;
    const pair = words
      .flatMap((a) => words.filter((b) => b !== a).map((b) => [a, b] as const))
      .find(([a, b]) => {
        const A = new Set(rows.map((i) => wordOf(a, i))),
          B = new Set(rows.map((i) => wordOf(b, i)));
        return (
          A.size >= 2 &&
          B.size >= 3 &&
          (A.size < B.size || MEASURE.test(b.name.trim())) &&
          new Set(rows.map((i) => `${wordOf(a, i)}\n${wordOf(b, i)}`)).size === rows.length &&
          rows.length >= A.size * B.size * 0.85
        );
      });
    if (!pair) return null;
    const [a, b] = pair;
    name = a;
    dp = col.dp;
    unit = col.unit;
    things = [...new Set(rows.map((i) => wordOf(a, i)))];
    whats = [...new Set(rows.map((i) => wordOf(b, i)))];
    const at = (w: string, k: string) => rows.find((i) => wordOf(a, i) === k && wordOf(b, i) === w);
    v = whats.map((w) =>
      things.map((k) => {
        const i = at(w, k);
        return i === undefined ? null : cell(col, i);
      }),
    );
    src = whats.map((w) => things.map((k) => at(w, k) ?? 0));
    parts = { name: a.name, what: b.name, v: col.name };
  }
  const all = v.flat().filter((x): x is number => x !== null);
  if (
    things.length < 2 ||
    things.length > 6 ||
    whats.length < 3 ||
    whats.length > 12 ||
    all.length < things.length * whats.length * 0.8 ||
    Math.min(...all) < 0 ||
    Math.max(...all) <= 0 ||
    new Set(things.map(low)).size < things.length
  )
    return null;
  // One scale for all of them: a price beside a weight beside a battery's hours has no place on it.
  const ends = endsOf(text, all),
    top = Math.max(...all);
  if (
    !ends &&
    !(
      unit === "%" ||
      (/\b(?:scores?|scored|scoring|rated|ratings?|marks?|index|normalised|scaled)\b/i.test(text) &&
        v.every((r) => Math.max(...r.map((x) => x ?? 0)) >= top / 8))
    )
  )
    return null;
  const head = low(sayCol(t, name.name)).trim(),
    fit = /^[a-z][a-z -]{2,17}$/.test(head) && !/^(?:name|names|label|item|id|row)$/.test(head) ? head : "",
    one = (turned ? single(nounOf(things.length, text)) : fit) || single(nounOf(things.length, text)),
    what = (turned ? fit : low(parts.what ? sayCol(t, parts.what) : "")) || single(nounOf(whats.length, text)) || "measure";
  return { things, whats, v, src, dp, unit, ...(ends ? { lo: ends[0], hi: ends[1] } : {}), one: one === what ? "" : one, what, name, parts };
}
export function wheelOffers(f: WheelFound, t: Table): Offer {
  return {
    form: "clock",
    table: t.id,
    parts: f.parts,
    set: { kind: "wheel" },
    says: `${f.things.length === 2 && f.things.join(" ").split(" ").length <= 3 ? f.things.join(" and ") : `${number(f.things.length)} ${f.one ? plural(f.one, 2) : "of them"}`} on ${number(f.whats.length)} ${plural(f.what, 2)}, a row for each instead of a radar`,
  };
}

/* ---------------- what the rows say ---------------- */

type Cell = { i: number; v: number };
type Row = {
  name: string;
  cells: (Cell | null)[];
  /** How far the named one is over the best of the others; below zero where it is behind. */ lead: number;
  hot: boolean;
  /** Whose dot the row is about: in "Ann is the quickest, and Ben the strongest", Ben on strength. */ of: number;
};
type Wheel = { things: string[]; me: number; rows: Row[]; dp: number; unit?: string; one: string; what: string; t: string };
const escaped = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  named = (t: string, w: string): number => new RegExp(`(?<![\\w-])${escaped(w)}(?![\\w-])`, "i").exec(t)?.index ?? -1;
const stem = (w: string): string => {
  const cut = w.replace(/(?:ing|ness|ed|er|es|y|e|s)$/i, "");
  return cut.length >= 4 ? cut : w;
};
/** What a title leaves out: "every measure except cleaning". */
const BAR = /\b(?:except(?: for)?|apart from|bar|other than|save for)\b/i,
  clauses = (t: string): string[] => t.split(/[,;]|\b(?:but|while|whereas|yet|though)\b/i);
/** A measure by the stem of its own word: "defender" for Defending. */
const measured = (t: string, w: string): number => {
  const own = named(t, w);
  if (own >= 0) return own;
  const L = (w.match(/[a-z]{4,}/gi) ?? []).filter((x) => !/^(?:with|from|that|this|than|level|score)$/i.test(x));
  if (!L.length) return -1;
  const at = L.map((x) => new RegExp(`\\b${escaped(stem(x))}\\w{0,4}\\b`, "i").exec(t)?.index ?? -1);
  return at.every((k) => k >= 0) ? Math.min(...at) : -1;
};
function wheelOf(g: Graph, bare = false): Wheel {
  const t = bare ? "" : titleOf(g),
    N = g.col("name")?.levels ?? [],
    W = g.col("what")?.levels ?? [],
    V = g.val("v"),
    n = N.map((x) => named(t, x)),
    first = n
      .map((at, k) => ({ at, k }))
      .filter((x) => x.at >= 0)
      .sort((a, b) => a.at - b.at)[0],
    grid = W.map(() => N.map((): Cell | null => null));
  for (let i = 0; i < g.n; i++) {
    const w = g.col("what")!.v![i],
      k = g.col("name")!.v![i],
      v = V[i];
    if (w !== null && w !== undefined && k !== null && k !== undefined && v !== undefined && v !== null && Number.isFinite(v)) grid[w]![k] = { i, v };
  }
  const lead = (cells: (Cell | null)[], k: number) =>
      cells[k] ? cells[k]!.v - Math.max(-Infinity, ...cells.flatMap((c, j) => (c && j !== k ? [c.v] : []))) : -Infinity,
    won = N.map((_, k) => grid.filter((c) => lead(c, k) > 0).length),
    given = N.indexOf(set(g, "me", "")),
    me = first && !bare ? first.k : given >= 0 ? given : won.indexOf(Math.max(...won)),
    own = new Map<string, number>();
  let who = Math.max(0, me);
  for (const c of clauses(t.slice(0, BAR.exec(t)?.index ?? t.length))) {
    const k = N.map((x, j) => ({ j, at: named(c, x) }))
      .filter((x) => x.at >= 0)
      .sort((a, b) => a.at - b.at)[0];
    if (k) who = k.j;
    for (const w of W) if (!own.has(w) && measured(c, w) >= 0) own.set(w, who);
  }
  return {
    things: N,
    me: Math.max(0, me),
    rows: W.map((name, w) => ({
      name,
      cells: grid[w]!,
      lead: lead(grid[w]!, Math.max(0, me)),
      hot: own.has(name),
      of: own.get(name) ?? Math.max(0, me),
    })).sort((a, b) => b.lead - a.lead),
    dp: g.col("v")?.dp ?? 0,
    unit: g.col("v")?.unit,
    one: set(g, "one", ""),
    what: set(g, "what", "measure"),
    t,
  };
}
const leadOf = (r: Row, k: number): number =>
    r.cells[k] ? Number((r.cells[k]!.v - Math.max(-Infinity, ...r.cells.flatMap((c, j) => (c && j !== k ? [c.v] : [])))).toFixed(6)) : -Infinity,
  trailOf = (r: Row, k: number): number =>
    r.cells[k] ? Number((Math.min(Infinity, ...r.cells.flatMap((c, j) => (c && j !== k ? [c.v] : []))) - r.cells[k]!.v).toFixed(6)) : -Infinity;
const wins = (q: Wheel, k: number) => q.rows.filter((r) => leadOf(r, k) > 0).length,
  losses = (q: Wheel, k: number) => q.rows.filter((r) => trailOf(r, k) > 0).length;
const each = (q: Wheel) => plural(q.what, 2);

/* ---------------- drawing ---------------- */

const LOOK: { shade: Exclude<Shade, "ink">; open?: boolean }[] = [
  { shade: "strong" },
  { shade: "soft" },
  { shade: "quiet" },
  { shade: "soft", open: true },
];
/** Which look each thing has: the named one dark, then up to three more told apart. Past that the rest are one grey, and the press names them. */
const lookOf = (q: Wheel, k: number) => {
  if (k === q.me) return 0;
  if (q.things.length > 4) return 2;
  const at = q.things
    .map((_, j) => j)
    .filter((j) => j !== q.me)
    .indexOf(k);
  return q.things.length === 3 ? [1, 2][at]! : at + 1;
};
function axisOf(g: Graph, q: Wheel, a: number, b: number, n: number): Axis {
  const lo = set(g, "lo", NaN),
    hi = set(g, "hi", NaN),
    all = q.rows.flatMap((r) => r.cells.flatMap((c) => (c ? [c.v] : [])));
  if (Number.isFinite(lo) && Number.isFinite(hi) && Math.min(...all) >= lo && Math.max(...all) <= hi) {
    const T =
      hi <= 10 && hi - lo <= n + 2
        ? Array.from({ length: hi - lo + 1 }, (_, k) => ({ v: lo + k, text: number(lo + k) }))
        : lo
          ? [lo, (lo + hi) / 2, hi].map((v) => ({ v, text: number(v, v % 1 ? 1 : 0) }))
          : ticks(lo, hi, n);
    return { at: scale(lo, hi, a, b), ticks: T };
  }
  return plainScale(0, Math.max(...all), a, b, { zero: true, n, unit: q.unit });
}
/** With no measure named, the rows the title counts: those the named one is ahead on, or behind on where that is what it says. */
const claimed = (q: Wheel, r: Row): boolean => (LOW.test(q.t) ? trailOf(r, r.of) : leadOf(r, r.of)) > 0;
/** One measure's dots, those that would lie on each other stood over and under the row. */
function strip(q: Wheel, r: Row, x: (v: number) => number, y: number, R: number): { x: number; y: number; k: number; i: number }[] {
  const out: { x: number; y: number; k: number; i: number }[] = [],
    gap = 2 * R + 1;
  for (const k of [q.me, ...q.things.map((_, j) => j).filter((j) => j !== q.me)]) {
    const c = r.cells[k];
    if (!c) continue;
    const at = x(c.v),
      free = (dx: number, dy: number) => !out.some((o) => Math.hypot(o.x - at - dx, o.y - y - dy) < gap - 0.5),
      p = (
        [
          [0, 0],
          [0, -1],
          [0, 1],
          [1, -1],
          [-1, 1],
          [1, 1],
          [-1, -1],
        ] as const
      ).find(([a, b]) => free(a * gap, b * gap)) ?? [0, 0];
    out.push({ x: at + p[0] * gap, y: y + p[1] * gap, k, i: c.i });
  }
  return out;
}
function rowsOf(s: Scene, g: Graph, q: Wheel, x: (v: number) => number, y: (n: number) => number, left: number, right: number, R: number): void {
  const marks: Mark[] = [],
    P: [number, number][][] = LOOK.map(() => []);
  q.rows.forEach((r, n) => {
    const at = y(n),
      D = strip(q, r, x, at, R);
    s.line("ground", `M${r1(left)} ${r1(at)}H${r1(right)}`, "gx-grid");
    const me = r.cells[r.of],
      others = r.cells.filter((c, k): c is Cell => !!c && k !== r.of).sort((a, b) => b.v - a.v),
      under1 = trailOf(r, r.of) > 0,
      best = under1 ? others.at(-1) : others[0] /* to the one it has to beat */,
      some = q.rows.some((z) => z.hot);
    if (me && best && (some ? r.hot : claimed(q, r)) && Math.abs(x(me.v) - x(best.v)) > 2 * R)
      fine(s, "guides>finding", "strong", `M${r1(x(best.v) + (me.v > best.v ? R : -R))} ${r1(at)}H${r1(x(me.v))}`, s.words ? 2.4 : 2);
    for (const d of D) {
      const l = lookOf(q, d.k);
      P[l]!.push([d.x, d.y]);
      marks.push({ x: d.x, y: d.y, k: d.i, shade: LOOK[l]!.shade });
    }
  });
  for (const l of [3, 2, 1, 0]) if (P[l]!.length) dots(s, l ? "marks" : "finding", LOOK[l]!.shade, P[l]!, l ? R : R + 0.8, LOOK[l]!.open);
  answers(
    s,
    wheel as Form /* only its `press` is asked */,
    g,
    marks,
    marks.filter((m) => m.shade === "strong").map((m) => m.k),
  );
}
/** Which dot is which, over the rows. */
const inOrder = (q: Wheel): number[] => (q.things.length === 2 ? [0, 1] : [q.me, ...q.things.map((_, j) => j).filter((j) => j !== q.me)]);
function key(s: Scene, q: Wheel, top: number): number {
  if (!s.words) return top;
  const z = s.phone ? 14 : 15,
    many = q.things.length > 4,
    L = many
      ? [
          { k: q.me, text: q.things[q.me]! },
          { k: q.things.findIndex((_, j) => j !== q.me), text: `the other ${["", "", "", "", "four", "five"][q.things.length - 1]}` },
        ]
      : inOrder(q).map((k) => ({ k, text: cap(q.things[k]!) }));
  let x = 0,
    y = top;
  for (const { k, text } of L) {
    const l = LOOK[lookOf(q, k)]!,
      line = [{ text, size: z, weight: k === q.me ? ("b" as const) : ("r" as const) }],
      w = s.size(line).w + 17;
    if (x && x + w > s.w - 4) {
      x = 0;
      y += z * 1.5;
    }
    dots(s, "groups>marks", l.shade, [[x + 6, y + z * 0.62]], 5, l.open);
    s.write("groups>marks", line, x + 17, y);
    x += w + 20;
  }
  return y + z * 1.3;
}

export const wheel: Omit<Form, "id" | "offers" | "fromFile"> = {
  facts(g) {
    const q = wheelOf(g),
      n = q.rows.length,
      out: Vouched[] = [],
      dp = q.dp;
    if (!n) return out;
    const order = [q.me, ...q.things.map((_, k) => k).filter((k) => k !== q.me)];
    for (const k of order) {
      const T = q.things[k]!;
      out.push(
        { key: `won:${T}`, value: wins(q, k), dp: 0, of: n, whole: "all", says: `${T} highest best top leads ahead ${each(q)}` },
        { key: `lost:${T}`, value: losses(q, k), dp: 0, of: n, whole: "all", says: `${T} lowest worst last behind ${each(q)}` },
      );
    }
    for (const r of q.rows)
      for (const k of order)
        if (r.cells[k])
          out.push({
            key: `v:${q.things[k]}:${r.name}`,
            value: r.cells[k]!.v,
            dp,
            ...(q.unit ? { unit: q.unit } : {}),
            says: `${q.things[k]} ${r.name}`,
          });
    for (const r of q.rows)
      for (const k of order) {
        if (Math.abs(leadOf(r, k)) < Infinity && leadOf(r, k) > 0)
          out.push({
            key: `lead:${q.things[k]}:${r.name}`,
            value: leadOf(r, k),
            dp,
            ...(q.unit ? { unit: q.unit } : {}),
            says: `${q.things[k]} ahead of next best lead difference clear more ${r.name}`,
          });
        if (q.things.length === 2 && k && r.cells[0] && r.cells[1])
          out.push({
            key: `move:${r.name}`,
            value: Math.abs(r.cells[1].v - r.cells[0].v),
            dp,
            ...(q.unit ? { unit: q.unit } : {}),
            says: `${r.name} rose fell gained difference change by`,
          });
      }
    for (const k of order) {
      const l = q.rows.flatMap((r) => (r.cells[k] ? [r.cells[k]!.v] : []));
      if (l.length)
        out.push({
          key: `mean:${q.things[k]}`,
          value: l.reduce((a, b) => a + b, 0) / l.length,
          dp: dp + 1,
          ...(q.unit ? { unit: q.unit } : {}),
          says: `${q.things[k]} average mean overall`,
        });
    }
    out.push(
      { key: "whats", value: n, dp: 0, says: each(q) },
      { key: "things", value: q.things.length, dp: 0, says: q.one ? plural(q.one, 2) : "things compared" },
    );
    return out;
  },
  draw(s, g) {
    const q = wheelOf(g),
      z = s.phone ? 14 : 15,
      R = s.phone ? 5.2 : 6,
      top = key(s, q, s.head + 2),
      wide = s.words && !s.phone ? Math.min(190, Math.max(...q.rows.map((r) => s.size([{ text: r.name, size: z, weight: "b" }]).w))) + 20 : R + 4,
      big = s.phone ? 19 : 22,
      dp = plainDp(
        q.rows.flatMap((r) => r.cells.flatMap((c) => (c ? [c.v] : []))),
        q.dp,
      ),
      text = (r: Row) => (r.cells[r.of] ? say(r.cells[r.of]!.v, dp, q.unit) : ""),
      who = (r: Row) => (r.of !== q.me && q.things[r.of]!.length <= 12 ? cap(q.things[r.of]!) : ""),
      some = q.rows.some((r) => r.hot),
      won = (r: Row) => !some && claimed(q, r),
      room = s.words
        ? Math.max(
            ...q.rows.map(
              (r) => s.size([{ text: text(r), size: r.hot ? big : z, weight: "b" }]).w + (who(r) ? s.size([{ text: who(r), size: z - 1 }]).w + 6 : 0),
            ),
          ) + 14
        : 4;
    const left = wide,
      right = s.w - room - R,
      H = s.phone ? 48 : q.rows.length > 8 ? 34 : 40,
      y0 = top + (s.phone ? 44 : 24),
      y = (n: number) => y0 + n * H,
      A = axisOf(g, q, left, right, s.phone ? 4 : 5);
    rowsOf(s, g, q, A.at, y, left, right, R);
    q.rows.forEach((r, n) => {
      if (!s.words) return;
      const w = r.hot || won(r) ? ("b" as const) : ("r" as const);
      if (s.phone) s.write("groups", [{ text: r.name, size: z, weight: w, row: true, late: w === "b" }], 0, y(n) - 30);
      else
        beside(
          s,
          "groups>marks",
          fitRows(s, r.name, 180, w, 2).map((t) => ({ text: t, size: z, weight: w, row: true, late: w === "b" })),
          0,
          y(n),
        );
      if (text(r) && (r.hot || q.rows.length <= 8))
        s.write(
          r.hot ? "finding>guides" : "guides",
          [
            {
              text: text(r),
              size: r.hot ? big : z,
              weight: r.hot ? "f" : some || won(r) ? "b" : "r",
              ...(r.hot || won(r) ? {} : { tone: "muted" as const }),
              late: won(r) && !some,
            },
          ],
          s.w - 2,
          y(n) - (r.hot ? big : z) * 0.6,
          "end",
        );
      if (who(r) && text(r))
        s.write("finding", [{ text: who(r), size: z - 1 }], s.w - 8 - s.size([{ text: text(r), size: big, weight: "f" }]).w, y(n) - z * 0.55, "end");
    });
    s.h = footAxis(s, A.at, A.ticks, y(q.rows.length - 1) + 16, left, right, q.rows.length > 8 ? "" : g.name("v"));
    under(
      s,
      "A radar joins these up into a shape, and the shape changes with the order the spokes are put in. Here every measure has a row of its own.",
      true,
    );
    under(
      s,
      `The rows run from where ${q.things[q.me]} is furthest ahead to where it is furthest behind, and a number at the end with no name to it is for ${q.things[q.me]}.`,
      true,
    );
  },
  tile(s, g) {
    const H = s.tall ?? s.w * 0.75,
      q = wheelOf(g),
      R = Math.min(5, H / q.rows.length / 3.4),
      A = axisOf(g, q, R + 6, s.w - R - 6, 4),
      gap = H / q.rows.length;
    s.h = H;
    rowsOf(s, g, q, A.at, (n) => gap * (n + 0.5), R + 2, s.w - R - 2, R);
  },
  count(g, brief) {
    const q = wheelOf(g);
    if (q.rows.length > 8) return `${g.name("v")}, a row for each ${q.what}.`;
    return brief
      ? `A row for each ${q.what}, a dot for each ${q.one || "one"}.`
      : `Each row is ${/^[aeiou]/i.test(q.what) ? "an" : "a"} ${q.what}, with a dot for each ${q.one || `of the ${["", "", "two", "three", "four", "five", "six"][q.things.length]}`}.`;
  },
  speak(g) {
    const q = wheelOf(g),
      T = q.things[q.me]!,
      r = q.rows.filter((x) => x.cells[q.me]),
      a = r[0],
      b = r.at(-1);
    return `${T} is highest on ${number(wins(q, q.me))} of ${number(q.rows.length)} ${each(q)}${a && a.lead > 0 ? `, furthest ahead on ${low(a.name)} with ${say(a.cells[q.me]!.v, q.dp, q.unit)}` : ""}${b && b !== a && b.lead < 0 ? `, and furthest behind on ${low(b.name)} with ${say(b.cells[q.me]!.v, q.dp, q.unit)}` : ""}.`;
  },
  table(g) {
    const q = wheelOf(g);
    return {
      heads: [cap(q.what), ...q.things.map((x) => cap(x))],
      rows: q.rows.map((r) => [r.name, ...r.cells.map((c) => (c ? say(c.v, q.dp, q.unit) : ""))]),
    };
  },
  press(g, k) {
    const q = wheelOf(g),
      r = q.rows.find((x) => x.cells.some((c) => c?.i === k));
    return {
      title: r?.name ?? cap(q.what),
      rows: (r?.cells ?? [])
        .flatMap((c, j) => (c ? [{ c, j }] : []))
        .sort((a, b) => b.c.v - a.c.v)
        .map(({ c, j }) => ({ shade: LOOK[lookOf(q, j)]!.shade, text: `${q.things[j]}: ${say(c.v, q.dp, q.unit)}` })),
    };
  },
  own(g) {
    const q = wheelOf(g, true),
      k = q.things.map((_, j) => wins(q, j)),
      top = Math.max(...k),
      T = q.things[k[q.me] === top ? q.me : k.indexOf(top)];
    return top
      ? `${cap(T!)} is highest on ${number(top)} of ${number(q.rows.length)} ${each(q)}`
      : `No one of the ${number(q.things.length)} is ahead on any ${q.what}`;
  },
  means(g, a) {
    return judge(g, a.title ?? titleOf(g));
  },
};

/* ---------------- whether the words are borne out ---------------- */

const LOW = /\b(?:lowest|worst|weakest|least|poorest|last|behind|trails?|trailed|smallest|fewest|slowest)\b/i,
  HIGH =
    /\b(?:highest|best|top|tops|most|strongest|greatest|leads?|led|ahead|largest|biggest)\b|\b(?!(?:inter|t|r|w|n|p|gu|qu|cont|prot|requ|sugg|low|wor|weak|l|poor|small|few|slow|for)est\b)[a-z]{3,}est\b/i,
  UNDER = /\b(?:lower|worse|weaker|behind|less|fewer|below)\b/i,
  OVER = /\b(?:beats?|ahead of|better|higher|stronger|more|outscor\w*|above)\b/i,
  UP = /\b(?:rose|risen|rise|grew|improv\w*|increas\w*|gain\w*|climb\w*|jump\w*|went up)\b/i,
  DOWN = /\b(?:fell|fallen|dropp\w*|declin\w*|decreas\w*|went down|slipped)\b/i,
  EVERY = /\b(?:every|everything|each|all)\b/i,
  LESS = /\b(?:cost|price|time|error|emission|waste|risk|stress|anxiety|pain)\w*\b/i;
function judge(g: Graph, title: string): Fault[] {
  const q = wheelOf(g),
    t = title.trim(),
    n = q.rows.length,
    fault = (what: string): Fault[] => [{ rule: "M11", what }];
  if (!t || !n) return [];
  let T = -1;
  for (const c of clauses(t)) {
    const bar = BAR.exec(c),
      not = bar ? q.rows.filter((r) => measured(c.slice(bar.index), r.name) >= 0) : [],
      who = q.things
        .map((x, k) => ({ k, at: named(c, x) }))
        .filter((x) => x.at >= 0)
        .sort((a, b) => a.at - b.at),
      Ms = not.length ? q.rows.filter((r) => !not.includes(r)) : q.rows.filter((r) => measured(c, r.name) >= 0);
    if (who.length) T = who[0]!.k;
    const U = who[1]?.k ?? -1,
      low1 = LOW.test(c),
      high = !low1 && HIGH.test(c),
      name = q.things[T] ?? "";
    if ((UP.test(c) || DOWN.test(c)) && q.things.length === 2 && (Ms.length || EVERY.test(c))) {
      const sign = UP.test(c) ? 1 : -1,
        move = (r: Row) => (r.cells[0] && r.cells[1] ? sign * (r.cells[1].v - r.cells[0].v) : 0),
        top = Math.max(...q.rows.map(move));
      for (const r of Ms.length ? Ms : q.rows) {
        if (move(r) <= 0) return fault(`${r.name} went the other way`);
        if (Ms.length && /\b(?:most|biggest|furthest|fastest)\b/i.test(c) && move(r) < top - 1e-9)
          return fault(`${q.rows.find((x) => move(x) === top)!.name} changed more than ${low(r.name)}`);
      }
      continue;
    }
    if (T < 0) continue;
    const k = /\b(\w+)(?: out)? of (?:the |its |their |all )?(\w+)\b/i.exec(c),
      a = k ? countOf(k[1]!) : NaN,
      of = k ? countOf(k[2]!) : NaN,
      got = low1 || UNDER.test(c) ? losses(q, T) : wins(q, T);
    if (of === n && Number.isFinite(a) && a > 0 && (low1 || high) && a !== got)
      return fault(`${name} is ${low1 ? "lowest" : "highest"} on ${number(got)} of the ${number(n)}`);
    const over = OVER.test(c),
      below = UNDER.test(c);
    if (U >= 0 && (over || below || /\bthan\b/i.test(c)) && !(low1 && !below)) {
      const wrong = (Ms.length ? Ms : q.rows).filter((r) => {
          const x = r.cells[T]?.v,
            y = r.cells[U]?.v;
          return x !== undefined && y !== undefined && (below ? x >= y : x <= y);
        }),
        of1 = Ms.length || EVERY.test(c) ? 0 : n / 2;
      if (wrong.length > of1 - (of1 ? 0.01 : 0))
        return fault(
          `on ${wrong
            .slice(0, 3)
            .map((r) => low(r.name))
            .join(", ")} ${name} is not ${below ? "under" : "over"} ${q.things[U]}`,
        );
      continue;
    }
    if (!low1 && !high && !(EVERY.test(c) && (over || below))) continue;
    const side = low1 || below ? trailOf : leadOf,
      sort = low1 || below ? "lowest" : "highest";
    if (!Ms.length) {
      if (EVERY.test(c)) {
        const wrong = q.rows.filter((r) => side(r, T) <= 0);
        if (wrong.length) return fault(`${name} is not the ${sort} on ${low(wrong[0]!.name)}`);
      } else if (
        new RegExp(`\\b(?:on|in|at|for|of) most\\b|\\bmost (?:of )?(?:the )?(?:${escaped(each(q))}|measures|areas|counts)\\b`, "i").test(c) &&
        got <= n / 2
      )
        return fault(`${name} is ${sort} on ${number(got)} of the ${number(n)}, which is not most`);
      continue;
    }
    if (Ms.some((r) => LESS.test(r.name)) && /\b(?:best|worst|strongest|weakest)\b/i.test(c)) continue;
    const own = (r: Row) => {
        const l = q.rows.flatMap((x) => (x.cells[T] ? [x.cells[T]!.v] : [])),
          v = r.cells[T]?.v;
        return v !== undefined && v === (low1 ? Math.min(...l) : Math.max(...l));
      },
      mine = new RegExp(`${escaped(name)}['\u2019]s|\\b(?:its|their|own)\\b`, "i").test(c),
      either = /\b(?:highest|lowest|best|worst|strongest|weakest) (?:on|in|for|at)\b/i.test(c);
    for (const r of Ms) if (mine ? !own(r) : side(r, T) <= 0 && !(either && own(r))) return fault(`${name} is not the ${sort} on ${low(r.name)}`);
  }
  return [];
}

/* ---------------- taking the rows ---------------- */

export function buildWheel(form: Form, f: WheelFound, t: Table, given: Told, text: string): ReturnType<Form["fromFile"]> {
  const cells = f.whats.flatMap((w, a) => f.things.flatMap((k, b) => (f.v[a]![b] === null ? [] : [{ w, k, v: f.v[a]![b]! }]))),
    gone = f.whats.length * f.things.length - cells.length,
    me =
      [given.title, ...given.strong].flatMap((x) =>
        f.things
          .map((k) => ({ k, at: named(x, k) }))
          .filter((y) => y.at >= 0)
          .sort((a, b) => a.at - b.at),
      )[0]?.k ?? (f.things.length === 2 ? f.things[1]! : ""),
    told = squash((given.measure ?? "").split(/, (?:higher|lower|bigger|more)\b/i)[0]!),
    measure =
      told && told.length <= 46
        ? cap(told)
        : f.hi
          ? f.lo
            ? `Score, from ${number(f.lo)} to ${number(f.hi)}`
            : `Score out of ${number(f.hi)}`
          : "Score";
  return finish(
    form,
    {
      t,
      data: {
        rows: cells.length,
        cols: [
          groups(
            "what",
            cells.map((c) => c.w),
            f.whats,
          ),
          groups(
            "name",
            cells.map((c) => c.k),
            f.things,
          ),
          made(
            "v",
            cells.map((c) => c.v),
            f.dp,
            f.unit,
          ),
        ],
      },
      names: { what: cap(f.what), name: cap(f.one || "Name"), v: measure, row: f.what, rows: plural(f.what, 2) },
      y: ["v"],
      by: "name",
      set: {
        kind: "wheel",
        what: f.what,
        ...(f.one ? { one: f.one } : {}),
        ...(me ? { me } : {}),
        ...(f.hi !== undefined ? { lo: f.lo!, hi: f.hi } : {}),
      },
      notes: gone ? [`${number(gone)} ${gone === 1 ? "score is" : "scores are"} missing.`] : [],
    },
    given,
    text,
  );
}
