import { against, inFull, wayOf, type Way } from "./build-read";
import { Graph as Drawn } from "@/components/graphs/draw/scene";
import { oneOf } from "@/components/graphs/draw/text";
import type { Box } from "@/components/graphs/draw/place";
import {
  about,
  answers,
  beside,
  cap,
  dark,
  fine,
  finish,
  fitRows,
  groups,
  inside,
  list,
  low,
  made,
  plainScale,
  r1,
  say,
  set,
  short,
  ticks,
  titleOf,
  under,
  word,
  EDGE,
  LEAD,
  squash,
} from "./kit";
import type {
  Copied,
  Form,
  Graph,
  Line,
  Made,
  Material,
  Offer,
  Scene,
  Shade,
  Sheet,
  Table,
  Told,
  Vouched,
  Around,
  Fault,
  Readout,
} from "./build-types";

/**
 * From one total to another by the steps between: a budgeted profit to the one that was made, a town at two counts, what a boiler burns and what the rooms get.
 * The two totals stand on the ground. Each step hangs from where the last one ended, and is drawn in equal strokes, each worth the same, that point the
 * way it went: down for what took away, up for what added. Two that the title names stand first and dark with a bracket over what they come to. The steps
 * have to add up to the last total, or `means` asks by how much they miss.
 *
 * On the recipe: `set.own` is a list whose order says something, `set.thing` what is counted, `set.also` the names a title gives where there are over two.
 */
type Row = { i: number; name: string; v: number; role: "start" | "step" | "stop" | "end"; x?: number; y?: number };
type Bar = Row & { from: number; to: number; /** The small ones drawn as one. */ fold?: Row[] };
const FOLD = -1;

const vals = (g: Graph, c: string) => (g.col(c) ? g.val(c) : []);
/** A bar's name where there is little room. "Net profit, 2025" and "Net profit, 2026" keep what tells them apart. */
const cutTo = (b: Bar, B: readonly Bar[]): string =>
  B.some((q) => q !== b && q.name !== b.name && short(q.name) === short(b.name)) ? b.name : short(b.name);
/** The rows as the file gives them. In a table of two states a line's worth is how far it moved, turned round where more of it takes away. */
/** "the profit", "wages", "the total". */
const theOne = (t: string): string => (!t || t === "the total" ? "the total" : `${/s$/.test(t) && !/(?:ss|surplus)$/.test(t) ? "" : "the "}${t}`);
const kept = new WeakMap<Graph, Row[]>();
function rowsOf(g: Graph): Row[] {
  const had = kept.get(g);
  if (had) return had;
  const V = vals(g, "v"),
    X = vals(g, "before"),
    Y = vals(g, "after"),
    W = vals(g, "way"),
    S = vals(g, "stop"),
    two = !!g.col("before"),
    out: Row[] = [];
  for (let i = 0; i < g.n; i++) {
    const total = word(g, "total", i),
      name = word(g, "name", i);
    if (two) {
      const x = X[i],
        y = Y[i];
      if (x === null || x === undefined || y === null || y === undefined) continue;
      if (!name) {
        out.push({ i, name: set(g, "from", "At first"), v: x, role: "start" }, { i, name: set(g, "to", "In the end"), v: y, role: "end" });
      } else out.push({ i, name, v: (W[i] ?? 1) * (y - x), role: "step", x, y });
    } else {
      const v = V[i];
      if (v === null || v === undefined) continue;
      out.push({ i, name: name || total, v, role: total ? (S[i] ? "stop" : i === 0 ? "start" : "end") : "step" });
    }
  }
  kept.set(g, out);
  return out;
}
const unitOf = (g: Graph) => (g.col("v") ?? g.col("before"))?.unit,
  dpOf = (g: Graph) => (g.col("v") ?? g.col("before"))?.dp ?? 0,
  thing = (g: Graph): string => set<string>(g, "thing", "");
const steps = (g: Graph) => rowsOf(g).filter((r) => r.role === "step"),
  sum = (l: readonly { v: number }[]) => l.reduce((a, r) => a + r.v, 0),
  first = (g: Graph) => rowsOf(g).find((r) => r.role === "start"),
  last = (g: Graph) => rowsOf(g).find((r) => r.role === "end");
/** A name in the middle of a line, small where the write-up has it so. */
const mid = (g: Graph, t: string): string => (set(g, "small", [] as string[]).includes(t) ? low(t) : inside(t));
/** A total, in the unit of the levels. */
const tot = (g: Graph, v: number): string => say(v, dpOf(g), set<string>(g, "level", "") || unitOf(g));
/**
 * What the two columns of a table of two states are called. "Budgeted profit" is true of the last row alone: over sales and wages it is "Budgeted". With nothing left
 * of a name once the thing is out of it, the columns are what came before and after.
 */
export function heads(from: string, to: string, what: string): [string, string] {
  const bare = (t: string): string => {
      const w = what && what !== "the total" ? what : "",
        out = squash(
          w ? t.replace(new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i"), " ") : (/^(\S+) (in|at|on) (.+)$/i.exec(t)?.[3] ?? ""),
        )
          .replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, "")
          .replace(/^(?:the|in|at|for|of)\s+/i, "");
      return cap(out);
    },
    [a, b] = [bare(from), bare(to)];
  return a && b && a.toLowerCase() !== b.toLowerCase() ? [a, b] : ["Before", "After"];
}
const signed = (g: Graph, v: number, dp = dpOf(g)): string => (v > 0 ? `+${say(v, dp, unitOf(g))}` : say(v, dp, unitOf(g))),
  size = (g: Graph, v: number) => say(Math.abs(v), dpOf(g), unitOf(g));
/** The steps a title is about. It can name three or more, where the recipe keeps two. */
export const leads = (g: Graph): Row[] => {
  const R = steps(g),
    also = set(g, "also", [] as string[]),
    hot = dark(g),
    many = also.length > 2 && g.r.origin !== "code" ? R.filter((r) => also.includes(r.name)) : [];
  return many.length > 2 ? many : R.filter((r) => hot.includes(r.i));
};
const gapOf = (g: Graph): number => {
  const a = first(g),
    b = last(g),
    R = steps(g),
    tol = 0.5 * 10 ** -dpOf(g) * (R.length + 1) + 1e-9,
    d = a && b ? b.v - a.v - sum(R) : 0;
  return Math.abs(d) <= tol ? 0 : d;
};
/** Those that come to more than nothing, in the order they are walked: the file's own where that means something, else the title's first, then what took away, largest first, and what gave. */
function walk(g: Graph): Row[] {
  const R = rowsOf(g).filter((r) => r.role === "stop" || (r.role === "step" && r.v !== 0));
  if (set(g, "own", false)) return R;
  const L = leads(g),
    S = sum(L) || sum(R),
    d = S < 0 ? 1 : -1,
    by = (p: Row, q: Row) => Number(L.includes(q)) - Number(L.includes(p)) || (Math.sign(p.v) - Math.sign(q.v)) * d || Math.abs(q.v) - Math.abs(p.v);
  return [...R].sort(by);
}
/** The walk with at most `most` steps, the small ones no title names drawn as one. */
function bars(g: Graph, most: number): Bar[] {
  const a = first(g),
    b = last(g);
  if (!a || !b) return [];
  let W: (Row & { fold?: Row[] })[] = walk(g);
  const L = leads(g),
    S = W.filter((r) => r.role === "step");
  if (S.length > most && !W.some((r) => r.role === "stop")) {
    const small = S.filter((r) => !L.includes(r))
      .sort((p, q) => Math.abs(p.v) - Math.abs(q.v))
      .slice(0, S.length - most + 1);
    W = [...W.filter((r) => !small.includes(r)), { i: FOLD, name: `${small.length} smaller ones`, v: sum(small), role: "step", fold: small }];
  }
  let at = a.v;
  const out: Bar[] = [{ ...a, from: 0, to: a.v }];
  for (const r of W)
    if (r.role === "stop") out.push({ ...r, from: 0, to: r.v });
    else {
      out.push({ ...r, from: at, to: at + r.v });
      at += r.v;
    }
  return [...out, { ...b, from: 0, to: b.v }];
}

/* ---------------- from the files ---------------- */

export function offers(t: Table, m: Material): Offer[] {
  const w = wayOf(t, m);
  if (!w) return [];
  const a = low(w.from),
    b = low(w.to);
  const says = `from ${a} to ${b}, what each ${/^[a-z][a-z ]{2,14}$/.test(low(w.rowName)) && !/^(?:row|step|name)$|^(?:what|which|how|who)\b|^column/i.test(w.rowName) ? low(w.rowName).split(" ").slice(0, 2).join(" ") : "step"} added or took away`;
  return [
    {
      form: "build",
      table: t.id,
      parts: { v: w.col },
      set: { view: "way" },
      says: says.split(" ").length <= 14 ? says : `from one total to the other, what each step added or took away`,
    },
  ];
}
export function fromFile(f: Form, t: Table, told: Told, m: Material): Made {
  const w = wayOf(t, m);
  if (!w) return { miss: "no two totals with steps between them", ask: "Which two totals do the steps lead from and to?" };
  return build(f, w, t, told, m.wrote ?? m.text);
}
/** Whether an answer's copied numbers are these steps: what each came to, or its two states. */
export function holds(t: Table, m: Material, p: Copied): boolean {
  const w = wayOf(t, m);
  if (!w || p.kind === "dates" || p.kind === "cloud" || p.across.length > 3) return false;
  const by = new Map(w.steps.map((s) => [s.name.toLowerCase(), s])),
    R = p.rows.filter((r) => r.cells.some(Boolean)),
    ends = [w.a, w.b];
  const hits = R.map((r) => {
    const s = by.get(squash(r.name).toLowerCase()) ?? w.steps.find((q) => about([q.name], r.name, [r.name]).length > 0),
      l = r.cells.flatMap((c) => (c ? [c.v] : [])),
      near = (a: number, b: number | undefined) => b !== undefined && Math.abs(Math.abs(a) - Math.abs(b)) <= 0.5 * 10 ** -w.dp + 1e-9;
    return s ? l.every((v) => near(v, s.v) || near(v, s.x) || near(v, s.y)) : l.every((v) => ends.some((e) => near(v, e))) ? null : false;
  });
  return !hits.includes(false) && hits.filter(Boolean).length >= Math.max(3, w.steps.filter((s) => s.v !== 0 && !s.stop).length * 0.6);
}
export function build(f: Form, w: Way, t: Table, told: Told, text: string): Made {
  const names = w.steps.filter((s) => !s.stop).map((s) => s.name),
    un = w.unit,
    notes = [...w.notes];
  const data =
    w.kind === "states"
      ? {
          rows: w.steps.length + 1,
          cols: [
            groups("name", [...w.steps.map((s) => s.name), null]),
            groups("total", [...w.steps.map(() => null), cap(w.what)]),
            made("before", [...w.steps.map((s) => s.x!), w.a], w.dp, un),
            made("after", [...w.steps.map((s) => s.y!), w.b], w.dp, un),
            made("way", [...w.steps.map((s) => s.way!), 1]),
          ],
        }
      : {
          rows: w.steps.length + 2,
          cols: [
            groups("name", [null, ...w.steps.map((s) => (s.stop ? null : s.name)), null]),
            groups("total", [w.from, ...w.steps.map((s) => (s.stop ? s.name : null)), w.to]),
            made("v", [w.a, ...w.steps.map((s) => s.v), w.b], w.dp, un),
            ...(w.steps.some((s) => s.stop) ? [made("stop", [0, ...w.steps.map((s) => (s.stop ? 1 : 0)), 0])] : []),
          ],
        };
  const [was, is] = heads(w.from, w.to, w.what);
  const also = names.filter((n) => told.strong.some((s) => squash(s).toLowerCase() === n.toLowerCase()) || about(names, told.title).includes(n)),
    measure = squash(told.measure || `${w.what ? `Effect on ${w.what}` : "What each step came to"}`).split(/[;.]/)[0]!,
    row = told.rowIs || "step";
  const out = finish(
    f,
    {
      t,
      data,
      by: "name",
      y: w.kind === "states" ? ["before", "after"] : ["v"],
      names: {
        name: cap(row),
        total: "Total",
        v: measure,
        before: was,
        after: is,
        way: "Adds or takes away",
        stop: "A total on the way",
        row,
        rows: told.rowsAre || "steps",
      },
      set: {
        view: "way",
        from: w.from,
        to: w.to,
        thing: w.what,
        own: w.own,
        ...(w.noun ? { noun: w.noun } : {}),
        ...(w.level ? { level: w.level } : {}),
        ...(also.length > 2 ? { also } : {}),
        small: names.filter((n) => inside(n, text) !== n).slice(0, 40),
      },
      notes,
    },
    told,
    text,
  );
  if ("g" in out && out.g.data) {
    const said = orderSaid(new Drawn(out.g.recipe, out.g.data));
    if (said) out.g.recipe.notes = [...(out.g.recipe.notes ?? []), said];
  }
  return out;
}
/** How the steps stand, read off the walk itself, where that is not the file's own order. */
function orderSaid(g: Graph): string | null {
  const own = rowsOf(g).filter((r) => r.role === "step" && r.v !== 0),
    W = walk(g).filter((r) => r.role === "step"),
    L = leads(g).filter((r) => W.includes(r) || W.some((q) => q.i === r.i));
  if (own.length < 3 || own.every((r, k) => r.i === W[k]!.i)) return null;
  const first = L.length && L.length < W.length && W.slice(0, L.length).every((r) => L.some((q) => q.i === r.i)) ? L.length : 0,
    rest = W.slice(first),
    bySize = rest.every((r, k) => !k || Math.abs(r.v) <= Math.abs(rest[k - 1]!.v)),
    both = rest.some((r) => r.v < 0) && rest.some((r) => r.v > 0),
    down = (rest[0]?.v ?? 0) < 0,
    how = bySize
      ? "by size"
      : both
        ? `by size, those that ${down ? "took away before those that added" : "added before those that took away"}`
        : "by size";
  return first
    ? `${first === 1 ? `${W[0]!.name} comes first, as the title is about it` : "The steps the title is about come first"}. The others stand ${how}.`
    : `The steps stand ${how}, not in the file's own order.`;
}

/* ---------------- drawing ---------------- */

/** What one stroke is worth: a round amount that puts the strokes three to eight apart. */
export function worth(range: number, room: number, whole: boolean): number {
  const u = (3.3 * range) / room,
    p = 10 ** Math.floor(Math.log10(u || 1)),
    n = [1, 2, 5, 10].map((k) => k * p).find((k) => k >= u * (1 - 1e-9)) ?? u;
  return whole ? Math.max(1, Math.round(n)) : n;
}
/** Decimals a round amount needs. */
export const dpFor = (u: number) => Math.max(0, -Math.floor(Math.log10(u) + 1e-9));
/** How far the totals dwarf the steps: then the scale starts near them, and says where. */
function reach(B: Bar[]): { lo: number; hi: number; cut: boolean } {
  const L = B.flatMap((b) => (b.role === "step" ? [b.from, b.to] : [b.to])),
    lo = Math.min(...L),
    hi = Math.max(...L),
    cut = (lo > 0 && hi - lo < 0.3 * hi) || (hi < 0 && hi - lo < 0.3 * -lo);
  if (!cut) return { lo: Math.min(0, lo), hi: Math.max(0, hi), cut };
  const pad = (hi - lo) * 0.45,
    p = 10 ** Math.floor(Math.log10(hi - lo)) / 2;
  return lo > 0 ? { lo: Math.floor((lo - pad) / p) * p, hi, cut } : { lo, hi: Math.ceil((hi + pad) / p) * p, cut };
}
/** One bar as strokes across its way: level ones for a total, pointed ones for a step. The last of them is as wide as what is left over. */
export function strokes(o: {
  from: number;
  to: number;
  unit: number;
  at: (v: number) => number;
  mid: number;
  half: number;
  tip: number;
  down: boolean;
}): string {
  const { from, to, unit: u, at, mid, half, tip, down } = o,
    n = Math.abs(to - from) / u,
    d = Math.sign(to - from) || 1;
  let out = "";
  for (let k = 0; k < n - 0.02; k++) {
    const part = Math.min(1, n - k);
    if (k && part < 0.12) break;
    const h = Math.max(1.5, half * (part < 1 ? Math.max(0.3, part) : 1)),
      y = at(from + d * u * (k + (k ? 0.5 : part / 2))),
      way = Math.sign(at(from + d * u) - at(from)) || 1,
      e = tip * way * 0.5,
      a = y + e - 2 * e * (h / half);
    out += down
      ? tip
        ? `M${r1(mid - h)} ${r1(a)}L${r1(mid)} ${r1(y + e)}L${r1(mid + h)} ${r1(a)}`
        : `M${r1(mid - h)} ${r1(y)}H${r1(mid + h)}`
      : tip
        ? `M${r1(a)} ${r1(mid - h)}L${r1(y + e)} ${r1(mid)}L${r1(a)} ${r1(mid + h)}`
        : `M${r1(y)} ${r1(mid - h)}V${r1(mid + h)}`;
  }
  return out;
}
/** A title about no one step is about where they end, and then the last total is the dark one. */
const shadeOf = (g: Graph): ((b: Row) => Shade) => {
  const L = new Set(leads(g).map((r) => r.i)),
    ways = new Set(
      steps(g)
        .map((r) => Math.sign(r.v))
        .filter(Boolean),
    );
  /* Where some add and some take away, what takes away is grey, so the two are told apart by more than the way they point. */ return (b) =>
    b.role === "end" && !L.size ? "strong" : b.role !== "step" ? "quiet" : L.has(b.i) ? "strong" : ways.size > 1 && b.v < 0 ? "quiet" : "soft";
};
const layerOf = (sh: Shade) => (sh === "strong" ? ("finding" as const) : ("marks" as const));
/** The leads where they stand side by side and go one way, so that one bracket can take them in. */
function run(g: Graph, B: Bar[]): Bar[] {
  const L = leads(g).map((r) => r.i),
    at = B.flatMap((b, k) => (b.role === "step" && L.includes(b.i) ? [k] : []));
  return at.length > 1 && at.at(-1)! - at[0]! === at.length - 1 && new Set(at.map((k) => Math.sign(B[k]!.to - B[k]!.from))).size === 1
    ? at.map((k) => B[k]!)
    : [];
}

const worthOf = (g: Graph, s: { phone: boolean; w: number }): number => {
  const B = bars(g, MOST),
    q = reach(B),
    H = s.phone || !stands(g, B) ? (s.phone ? s.w - 8 : s.w - 330) : 330;
  return worth(q.hi - q.lo, H, /^[a-z]+$/.test(set(g, "noun", "")) || (dpOf(g) === 0 && q.hi - q.lo < 100 && !unitOf(g)));
};
const MOST = 9;
/** Upright while every name has a column wide enough to be read in. */
const stands = (g: Graph, B: Bar[]): boolean => B.length <= 11 && B.every((b) => short(b.name).length < 46);

const widest = (s: Scene, name: string, w: "b" | "r"): number => Math.max(...name.split(/\s+/).map((q) => s.m(q, s.tag, w)));
export function draw(s: Scene, f: Form, g: Graph): void {
  const B = bars(g, MOST),
    wide = s.w / B.length;
  if (B.length < 3) {
    s.h = 40;
    return;
  }
  if (s.phone || s.w < 600 || !stands(g, B) || !B.every((b) => b.role !== "step" || widest(s, b.name, "b") < wide + 14) || !up(s, f, g, B))
    lying(s, f, g, B);
  tell(s, g, B);
}
function tell(s: Scene, g: Graph, B: Bar[]): void {
  const none = steps(g).filter((r) => r.v === 0),
    fold = B.find((b) => b.fold),
    q = reach(B);
  if (q.cut) under(s, `The scale starts at ${say(floorOf(q), dpFor((q.hi - q.lo) / 5), unitOf(g))}, not zero, so the totals look short.`);
  if (none.length)
    under(
      s,
      none.length > 2
        ? `${none.length} ${g.r.names.rows ?? "steps"} didn't change.`
        : `${list(none.map((r) => mid(g, r.name)))} didn't change.`.replace(/^./, (c) => c.toUpperCase()),
      g.brief,
    );
  if (fold)
    under(s, `${fold.name.replace(/^./, (c) => c.toUpperCase())}: ${fold.fold!.map((r) => `${mid(g, r.name)} ${signed(g, r.v)}`).join(", ")}.`, true);
}
const floorOf = (q: { lo: number; hi: number }) => (q.lo > 0 ? q.lo : q.hi);

/** A laptop: the totals on the ground, the steps hanging between them, each with its number and its name at its own end. Nothing is drawn where two names would meet. */
function up(s: Scene, f: Form, g: Graph, B: Bar[]): boolean {
  let big = 25;
  const z = s.tag,
    n = B.length,
    hot = leads(g),
    on = shadeOf(g),
    R = run(g, B),
    q = reach(B),
    H = 330,
    top = 30,
    nice = q.cut ? plainScale(q.lo, q.hi, top + H, top, { n: 4, unit: unitOf(g) }) : null,
    left = nice ? Math.max(...nice.ticks.map((t) => s.m(t.text, 14, "r")), s.m(say(q.lo, dpFor((q.hi - q.lo) / 5), unitOf(g)), 14, "r")) + 16 : 0,
    wide = (s.w - EDGE - left) / n,
    half = Math.min(25, wide * 0.36),
    y = (v: number) => top + H - ((v - q.lo) / (q.hi - q.lo)) * H,
    unit = worthOf(g, s),
    x = (k: number) => left + (k === 0 ? half : k === n - 1 ? s.w - EDGE - left - half : wide * (k + 0.5)),
    base = y(q.lo > 0 ? q.lo : q.hi < 0 ? q.hi : 0),
    foot = top + H;
  let reached = foot;
  type Put = { L: Line[]; x: number; y: number; w: number; h: number; k: number };
  const puts: Put[] = [],
    meets = (p: Box, q: Box, gap = 3) => p.x < q.x + q.w + gap && q.x < p.x + p.w + gap && p.y < q.y + q.h + gap && q.y < p.y + p.h + gap;
  const place = (b: Bar, k: number, max: number): Put => {
    const lead = on(b) === "strong",
      w = lead ? ("b" as const) : ("r" as const),
      name = fitRows(s, g.brief ? cutTo(b, B) : b.name, Math.max(max, widest(s, b.name, w)), w, 5).map((text) => ({
        text,
        weight: w,
        row: true,
        late: lead,
      })),
      one = lead && hot.length === 1,
      value: Line = { text: signed(g, b.v), weight: one ? "f" : "b", size: one ? big : z },
      rise = b.to > b.from,
      z2 = s.size([...name, value]),
      px = Math.max(z2.w / 2, Math.min(s.w - EDGE - z2.w / 2, x(k)));
    const clear = (t: number, way: number) =>
        !q.cut && q.lo < 0 && t < base + 2 && t + z2.h > base - 2 ? (way > 0 ? base + 5 : base - 5 - z2.h) : t,
      high = clear(Math.min(y(b.from), y(b.to)) - 9 - z2.h, -1),
      deep = clear(Math.max(y(b.from), y(b.to)) + 8, 1),
      sits = deep + z2.h <= (q.cut || q.lo < 0 ? foot : base) - 1,
      above = rise ? high >= 0 : !sits && high >= 0;
    return { L: above ? [...name, value] : [value, ...name], x: px - z2.w / 2, y: above ? high : deep, w: z2.w, h: z2.h, k };
  };
  const tight = () => {
    puts.length = 0;
    B.forEach((b, k) => {
      if (b.role === "step") puts.push(place(b, k, wide - 6));
    });
    return puts.some((p, i) => puts.some((o, j) => j > i && meets(p, o, 2)));
  };
  if (tight()) {
    big = 18;
    if (tight()) return false;
  }
  if (nice)
    for (const t of [{ v: q.lo, text: say(q.lo, dpFor((q.hi - q.lo) / 5), unitOf(g)) }, ...nice.ticks.filter((t) => t.v > q.lo)]) {
      if (t.v > q.hi * 1.001 || (t.v !== q.lo && y(q.lo) - y(t.v) < 24)) continue;
      s.line("ground", `M${r1(left)} ${r1(y(t.v))}H${r1(s.w - EDGE)}`, "gx-grid");
      s.room.grids.push([left, s.w - EDGE, y(t.v)]);
      s.write("ground", [{ text: t.text, size: 14, tone: "muted", tick: true }], left - 8, y(t.v) - 9, "end");
    }
  else s.line("ground", `M0 ${r1(base)}H${r1(s.w - EDGE)}`, "gx-axis");
  // Where one ends the next begins.
  B.slice(0, -1).forEach((b, k) => s.line("ground", `M${r1(x(k) + half)} ${r1(y(b.to))}H${r1(x(k + 1) - half)}`, "gx-lead gx-tick"));
  B.forEach((b, k) => {
    const sh = on(b),
      step = b.role === "step",
      a = step ? b.from : q.cut ? floorOf(q) : 0;
    fine(
      s,
      layerOf(sh),
      sh,
      strokes({ from: a, to: b.to, unit, at: y, mid: x(k), half, tip: step ? 7 : 0, down: true }),
      sh === "strong" ? 1.9 : 1.6,
    );
    s.room.hold({ x: x(k) - half, y: Math.min(y(a), y(b.to)) - 3, w: half * 2, h: Math.abs(y(a) - y(b.to)) + 6 }, "mark");
  });
  B.forEach((b, k) => {
    if (b.role === "step") return;
    const side = k ? ("end" as const) : ("start" as const),
      px = b.role === "stop" ? x(k) : k ? s.w - EDGE : left,
      an = b.role === "stop" ? ("middle" as const) : side;
    s.write("groups>marks", [{ text: tot(g, b.v), weight: "b", size: 17 }], px, (b.v < 0 && !q.cut ? base : y(b.to)) - 8 - 17 * LEAD, an);
    const at = s.write(
      "groups",
      fitRows(s, g.brief ? cutTo(b, B) : b.name, wide * 1.7, "b", 3).map((text) => ({ text, weight: "b" as const, row: true, keep: true })),
      px,
      foot + 8,
      an,
    );
    reached = Math.max(reached, at.y + at.h);
  });
  const held: Box[] = [...s.room.held];
  if (R.length) {
    const a = R[0]!.from,
      b = R.at(-1)!.to,
      k = B.indexOf(R.at(-1)!),
      px = x(k) + half + 11,
      lines: Line[] = [
        { text: signed(g, b - a), weight: "f", size: big },
        ...together(s, g, R, Math.min(190, s.w - EDGE - px - 14)).map((text) => ({ text })),
      ],
      sz = s.size(lines),
      y0 = Math.min(y(a), y(b)),
      y1 = Math.max(y(a), y(b)),
      all = [...held, ...puts],
      at = [y0 + 2, (y0 + y1) / 2 - sz.h / 2, y1 - sz.h - 2, y0 - sz.h * 0.4]
        .map((yy) => ({ x: px + 12, y: yy, w: sz.w, h: sz.h }))
        .find((p) => p.y >= 0 && p.x + p.w < s.w && !all.some((h) => meets(p, h, 5)));
    s.line("guides>finding", `M${r1(px - 5)} ${r1(y0)}H${r1(px)}V${r1(y1)}H${r1(px - 5)}`, "gx-level");
    held.push({ x: px - 6, y: y0 - 2, w: 9, h: y1 - y0 + 4 });
    if (at) {
      s.write("finding", lines, at.x, at.y, "start", { halo: true });
      held.push(at);
    }
  }
  // A long name takes more room than its column where nothing else stands there.
  for (const p of [...puts])
    for (const max of [wide * 2.4, wide * 1.8, wide * 1.35]) {
      const n = place(B[p.k]!, p.k, max);
      if (n.L.length < p.L.length && !held.some((h) => meets(n, h)) && !puts.some((o) => o.k !== p.k && meets(n, o, 6))) {
        puts[puts.findIndex((o) => o.k === p.k)] = n;
        break;
      }
    }
  for (const p of puts) {
    // The number set large is the finding's, and the names round it are the marks'.
    let at = p.y;
    for (const l of p.L) {
      s.write(on(B[p.k]!) !== "strong" ? "groups>marks" : l.weight === "f" ? "finding" : "finding>marks", [l], p.x + p.w / 2, at, "middle", {
        halo: true,
      });
      at += (l.over ?? 0) + (l.size ?? s.tag) * LEAD;
    }
    reached = Math.max(reached, p.y + p.h);
  }
  s.h = reached + 4;
  answers(
    s,
    f,
    g,
    B.map((b, k) => ({ x: x(k), y: y((b.role === "step" ? b.from + b.to : b.to + (q.cut ? floorOf(q) : 0)) / 2), k: keyOf(g, B, k), shade: on(b) })),
    hot.length ? hot.map((r) => r.i) : [g.n + 1],
  );
  return true;
}
/** What the bracket takes in, by name. */
const together = (s: Scene, g: Graph, R: Bar[], max: number): string[] => fitRows(s, cap(list(R.map((r) => short(mid(g, r.name))))), max, "r", 3);
/** A mark's own number: its row, and past the rows the folded ones and the second total of a table of two states. */
const keyOf = (g: Graph, B: Bar[], k: number): number =>
  B[k]!.fold ? g.n : B[k]!.role === "end" ? g.n + 1 : B[k]!.role === "start" ? g.n + 2 : B[k]!.i;

/** A phone, or names too long for columns: the same walk lying down, a line for each, its name over it. */
function lying(s: Scene, f: Form, g: Graph, B: Bar[]): void {
  const z = s.tag,
    big = s.phone ? 21 : 25,
    hot = leads(g),
    on = shadeOf(g),
    R = run(g, B),
    q = reach(B),
    row = z * LEAD,
    names = s.phone ? 0 : 200,
    right = s.phone
      ? s.w - EDGE
      : s.w -
        24 -
        Math.max(
          ...B.map((b) =>
            on(b) === "strong" && hot.length === 1 ? s.m(signed(g, b.v), big, "f") : s.m(b.role === "step" ? signed(g, b.v) : tot(g, b.v), z, "b"),
          ),
        ),
    x = (v: number) => names + 2 + ((v - q.lo) / (q.hi - q.lo)) * (right - names - 4),
    unit = worthOf(g, s),
    half = 7,
    zero = x(q.lo > 0 ? q.lo : q.hi < 0 ? q.hi : 0);
  let y = 0;
  const Y: number[] = [],
    words: Box[] = [];
  B.forEach((b, k) => {
    const sh = on(b),
      step = b.role === "step",
      lead = sh === "strong",
      w = lead || !step ? ("b" as const) : ("r" as const),
      one = lead && hot.length === 1,
      value: Line = { text: step ? signed(g, b.v) : tot(g, b.v), weight: one ? "f" : "b", size: one ? big : z },
      layer = one ? ("finding" as const) : lead ? ("finding>marks" as const) : ("groups>marks" as const),
      vw = s.size([value]).w,
      name = fitRows(s, g.brief ? cutTo(b, B) : b.name, s.phone ? s.w - vw - 14 : names - 12, w, 2).map((text) => ({
        text,
        weight: w,
        row: true,
        late: lead && step,
        ...(step ? {} : { keep: true }),
      }));
    const h = s.phone ? name.length * row + (one ? 5 : 0) : Math.max(name.length * row, 22),
      top = y;
    const mid = s.phone ? top + h + 4 + half : top + h / 2 + 2;
    Y[k] = mid;
    if (s.phone)
      words.push(
        s.write(layer, name, 0, top + (one ? 5 : 0), "start", { halo: true }),
        s.write(layer, [value], s.w - EDGE, top + h - (value.size ?? z) * LEAD + (one ? 1 : 0), "end", { halo: true }),
      );
    else {
      beside(s, layer, name, 0, mid);
      beside(s, layer, [value], s.w - EDGE, mid, "end");
    }
    const a = step ? b.from : q.cut ? floorOf(q) : 0;
    fine(s, layerOf(sh), sh, strokes({ from: a, to: b.to, unit, at: x, mid, half, tip: step ? 5 : 0, down: false }), lead ? 1.8 : 1.5);
    s.room.hold({ x: Math.min(x(a), x(b.to)) - 2, y: mid - half, w: Math.abs(x(a) - x(b.to)) + 4, h: 2 * half }, "mark");
    y = Math.max(mid + half + (s.phone ? 11 : 9), s.phone ? 0 : top + name.length * row + 5);
    if (R.length && b === R.at(-1)) {
      const p = R[0]!.from,
        e = b.to,
        x0 = Math.min(x(p), x(e)),
        x1 = Math.max(x(p), x(e)),
        by = mid + half + 7,
        lines: Line[] = [{ text: signed(g, e - p), weight: "f", size: big }],
        num = s.size(lines),
        cx = Math.max((s.phone ? 0 : names + 9) + num.w / 2, Math.min(s.w - EDGE - num.w / 2, (x0 + x1) / 2));
      s.line("guides>finding", `M${r1(x0)} ${r1(by - 5)}V${r1(by)}H${r1(x1)}V${r1(by - 5)}`, "gx-level");
      const words = together(s, g, R, 400)[0]!,
        all = num.w + 8 + s.m(words, z, "r"),
        fits = all < s.w - EDGE - (s.phone ? 0 : names + 9),
        lx = Math.max(s.phone ? 0 : names + 9, Math.min(s.w - EDGE - all, (x0 + x1) / 2 - all / 2));
      const at = s.write("finding", lines, fits ? lx : cx - num.w / 2, by + 5, "start", { halo: true });
      if (fits) s.write("finding", [{ text: words }], lx + num.w + 8, by + 5 + num.h - row - 2, "start", { halo: true });
      y = at.y + at.h + 10;
    }
  });
  // On a phone the names and numbers stand between the rows. A line that would run into one of them is left out: the next strokes start under where the last ended.
  B.slice(0, -1).forEach((b, k) => {
    const px = x(b.to),
      y0 = Y[k]! + half,
      y1 = Y[k + 1]! - half;
    if (!s.phone || !words.some((w) => px > w.x - 4 && px < w.x + w.w + 4 && w.y < y1 && w.y + w.h > y0))
      s.line("ground", `M${r1(px)} ${r1(y0)}V${r1(y1)}`, "gx-lead gx-tick");
  });
  if (q.cut) scaleOf();
  else if (!s.phone) s.line("ground", `M${r1(zero)} ${r1(Y[0]! - half - 2)}V${r1(Y.at(-1)! + half + 2)}`, "gx-axis");
  else if (q.lo < 0) s.line("ground", Y.map((m) => `M${r1(zero)} ${r1(m - half - 2)}v${2 * half + 4}`).join(""), "gx-axis"); // On a phone the names stand between the rows, so the line for nothing is drawn beside each row alone.
  function scaleOf(): void {
    const T = ticks(q.lo, q.hi, 3);
    for (const t of T) {
      s.line("ground", `M${r1(x(t.v))} ${r1(y)}v5`, "gx-tick");
      const text = say(t.v, dpFor(T[1] ? T[1].v - T[0]!.v : 1), unitOf(g)),
        w = s.m(text, 13, "r");
      s.write("ground", [{ text, size: 13, tone: "muted", tick: true }], Math.max(w / 2, Math.min(s.w - w / 2, x(t.v))), y + 7, "middle");
    }
    y += 26;
  }
  s.h = y - 4;
  answers(
    s,
    f,
    g,
    B.map((b, k) => ({ x: x((b.role === "step" ? b.from + b.to : b.to + (q.cut ? floorOf(q) : 0)) / 2), y: Y[k]!, k: keyOf(g, B, k), shade: on(b) })),
    hot.length ? hot.map((r) => r.i) : [g.n + 1],
  );
}
export function tile(s: Scene, f: Form, g: Graph): void {
  const B = bars(g, 7),
    H = s.tall ?? s.w * 0.75;
  s.h = H;
  if (B.length < 3) return;
  const on = shadeOf(g),
    q = reach(B),
    y = (v: number) => H - 6 - ((v - q.lo) / (q.hi - q.lo)) * (H - 14),
    wide = s.w / B.length,
    half = wide * 0.36,
    unit = worth(q.hi - q.lo, (H - 14) / 1.5, false),
    x = (k: number) => wide * (k + 0.5);
  if (!q.cut) s.line("ground", `M0 ${r1(y(0))}H${r1(s.w)}`, "gx-axis");
  B.slice(0, -1).forEach((b, k) => s.line("ground", `M${r1(x(k) + half)} ${r1(y(b.to))}H${r1(x(k + 1) - half)}`, "gx-lead gx-tick"));
  B.forEach((b, k) => {
    const sh = on(b);
    fine(
      s,
      layerOf(sh),
      sh,
      strokes({
        from: b.role === "step" ? b.from : q.cut ? floorOf(q) : 0,
        to: b.to,
        unit,
        at: y,
        mid: x(k),
        half,
        tip: b.role === "step" ? Math.min(7, half * 0.4) : 0,
        down: true,
      }),
      sh === "strong" ? 2.6 : 2,
    );
  });
  answers(
    s,
    f,
    g,
    B.map((b, k) => ({
      x: x(k),
      y: y(b.role === "step" ? (b.from + b.to) / 2 : (b.to + (q.cut ? floorOf(q) : 0)) / 2),
      k: keyOf(g, B, k),
      shade: on(b),
    })),
    leads(g).length ? leads(g).map((r) => r.i) : [g.n + 1],
  );
}

/* ---------------- in words ---------------- */

const each = (g: Graph): string => {
  const u = worthOf(g, { phone: false, w: 720 }),
    many = set(g, "noun", ""),
    noun = u === 1 && many ? oneOf(many) || many : many;
  return `${say(u, dpFor(u), unitOf(g))}${noun ? ` ${noun}` : ""}`;
};
export function count(g: Graph, brief: boolean): string {
  const t = thing(g),
    of = t && t !== "the total" ? t : "";
  if (brief) return `Each stroke is ${each(g)}${of && !set(g, "noun", "") ? ` of ${of}` : ""}.`;
  return `Each stroke is ${each(g)}, pointing the way ${theOne(of)} went.`;
}
export function facts(g: Graph): Vouched[] {
  const R = steps(g),
    L = leads(g),
    a = first(g),
    b = last(g),
    un = unitOf(g),
    dp = dpOf(g),
    t = thing(g),
    order = [...L, ...R.filter((r) => !L.includes(r))],
    d = a && b ? b.v - a.v : 0,
    down = R.filter((r) => r.v < 0),
    upw = R.filter((r) => r.v > 0),
    way = (v: number) => (v < 0 ? "took away cost lost less below down hurt" : "added gained more brought in up helped"),
    out: Vouched[] = [];
  if (L.length > 1)
    out.push({ key: "lead", value: sum(L), dp, unit: un, says: `together between them ${way(sum(L))} ${L.map((r) => r.name).join(" ")}` });
  out.push(...order.map((r) => ({ key: `step:${r.name}`, value: r.v, dp, unit: un, says: `${way(r.v)} ${r.name}` })));
  if (a) out.push({ key: "start", value: a.v, dp, unit: set<string>(g, "level", "") || un, says: `from ${a.name} ${t} at first` });
  if (b) out.push({ key: "end", value: b.v, dp, unit: set<string>(g, "level", "") || un, says: `to ${b.name} ${t} made ended` });
  if (a && b)
    out.push({
      key: "change",
      value: d,
      dp,
      unit: un,
      says: `${t} ${d < 0 ? "shortfall short fell missed by lower drop fall" : "rose grew growth more higher rise increase"} in all overall`,
    });
  if (a && b && a.v)
    out.push(
      {
        key: "pct",
        value: Math.abs(d / a.v) * 100,
        dp: 0,
        unit: "%",
        says: `${t} ${d < 0 ? "fell down lower drop" : "rose up grew growth higher"} in all`,
      },
      { key: "left", value: (100 * b.v) / a.v, dp: 0, unit: "%", says: `${b.name} of ${a.name} left reached` },
    );
  const share = (k: string, l: Row[]) => {
    const v = sum(l),
      same = v < 0 ? sum(down) : sum(upw),
      names = l.map((r) => r.name).join(" ");
    if (same)
      out.push({
        key: `of:${k}`,
        value: (100 * v) / same,
        dp: 0,
        unit: "%",
        says: `share of everything ${v < 0 ? "lost taken away" : "added gained"} ${names}`,
      });
    if (d && v / d > 0)
      out.push({
        key: `net:${k}`,
        value: (100 * v) / d,
        dp: 0,
        unit: "%",
        says: `share of the ${d < 0 ? "shortfall fall drop" : "rise growth increase"} ${names}`,
      });
  };
  if (L.length > 1) share("lead", L);
  for (const r of order.slice(0, 12)) if (r.v) share(r.name, [r]);
  if (upw.length && down.length)
    out.push(
      { key: "down", value: sum(down), dp, unit: un, says: "everything lost taken away in all" },
      { key: "up", value: sum(upw), dp, unit: un, says: "everything added gained in all" },
    );
  if (a?.v)
    for (const r of order.slice(0, 12))
      if (r.x)
        out.push({
          key: `own:${r.name}`,
          value: (100 * Math.abs(r.v)) / Math.abs(r.x),
          dp: 0,
          unit: "%",
          says: `${r.name} ${(r.y ?? 0) > r.x ? "over budget higher rose up" : "under budget lower fell down"}`,
        });
  for (const r of order)
    if (r.x !== undefined)
      out.push(
        { key: `x:${r.name}`, value: r.x, dp, unit: un, says: `${r.name} ${set(g, "from", "")}` },
        { key: `y:${r.name}`, value: r.y!, dp, unit: un, says: `${r.name} ${set(g, "to", "")}` },
      );
  out.push(
    { key: "ndown", value: down.length, dp: 0, of: R.length, says: `${g.r.names.rows} that took away` },
    { key: "nup", value: upw.length, dp: 0, of: R.length, says: `${g.r.names.rows} that added` },
    { key: "rows", value: R.length, dp: 0, says: `${g.r.names.rows} in all` },
  );
  // One against another: "5,670 more than moving out took", "twice as much as the roof".
  const one = L[0] ?? order[0];
  if (one)
    for (const r of order.slice(0, 14))
      if (r !== one && r.v)
        out.push(
          {
            key: `more:${r.name}`,
            value: Math.abs(Math.abs(one.v) - Math.abs(r.v)),
            dp,
            unit: un,
            says: `${one.name} more than less than against ${r.name}`,
          },
          {
            key: `times:${r.name}`,
            value: Math.max(Math.abs(one.v / r.v), Math.abs(r.v / one.v)),
            dp: 1,
            says: `times as much as ${one.name} ${r.name}`,
          },
        );
  return inFull(out);
}
export const speak = (g: Graph): string => {
  const a = first(g),
    b = last(g),
    L = leads(g),
    W = walk(g).filter((r) => r.role === "step"),
    rest = W.filter((r) => !L.includes(r));
  if (!a || !b) return "There is nothing to draw.";
  return `${cap(a.name)} ${tot(g, a.v)}; ${low(b.name)} ${tot(g, b.v)}. ${L.length > 1 ? `Together ${signed(g, sum(L))}: ` : ""}${[
    ...(L.length > 1 ? L : []),
    ...(L.length > 1 ? rest : [...L, ...rest]),
  ]
    .slice(0, 9)
    .map((r) => `${r.name} ${signed(g, r.v)}`)
    .join("; ")}${W.length > 9 ? `; and ${W.length - 9} smaller` : ""}.`;
};
export function table(g: Graph): Sheet {
  const two = !!g.col("before"),
    un = (v?: number) => (v === undefined ? "" : say(v, dpOf(g), unitOf(g))),
    B = bars(g, MOST),
    fold = B.find((b) => b.fold),
    L = run(g, B),
    // Steps and totals share the last column where it is the only one, so its heading has to be true of both.
    cols = [
      g.name("name") || "Step",
      ...(two
        ? [...heads(set(g, "from", ""), set(g, "to", ""), thing(g)), "Added or taken away"]
        : ["Amount, with a sign where it was added or taken away"]),
    ],
    a = first(g),
    b = last(g),
    blank = two ? ["", ""] : [];
  if (!a || !b) return { heads: cols, rows: [[...cols.map(() => "")]] };
  return {
    heads: cols,
    rows: [
      ...(two ? [] : [[a.name, tot(g, a.v)]]),
      ...rowsOf(g)
        .filter((r) => r.role === "step" || r.role === "stop")
        .map((r) => [r.name, ...(two ? [un(r.x), un(r.y)] : []), r.role === "stop" ? un(r.v) : r.v ? signed(g, r.v) : "No change"]),
      ...(fold ? [[fold.name, ...blank, signed(g, fold.v)]] : []),
      ...(L.length ? [[`${cap(list(L.map((r) => mid(g, r.name))))} together`, ...blank, signed(g, L.at(-1)!.to - L[0]!.from)]] : []),
      ...(two
        ? [[cap(thing(g) || "the total"), tot(g, a.v), tot(g, b.v), signed(g, b.v - a.v)]]
        : [
            [b.name, tot(g, b.v)],
            ["The whole change", signed(g, b.v - a.v)],
          ]),
    ],
  };
}
export function press(g: Graph, k: number): Readout {
  const B = bars(g, MOST),
    b = k === g.n ? B.find((q) => q.fold) : k === g.n + 1 ? B.at(-1) : k === g.n + 2 ? B[0] : B.find((q) => q.i === k && !q.fold),
    un = (v: number) => say(v, dpOf(g), unitOf(g));
  if (!b) return { title: "Nothing here", rows: [{ text: "No number" }] };
  const shade = shadeOf(g)(b);
  if (b.role !== "step") return { title: b.name, rows: [{ shade, text: tot(g, b.v) }] };
  if (b.fold) return { title: `${b.name} ${signed(g, b.v)}`, rows: b.fold.slice(0, 8).map((r) => ({ shade, text: `${r.name} ${signed(g, r.v)}` })) };
  const t = thing(g),
    of = t ? ` to ${theOne(t)}` : "";
  return {
    title: b.name,
    rows: [
      { shade, text: `${b.v < 0 ? `Took away ${size(g, b.v)}` : `Added ${size(g, b.v)}${of}`}` },
      ...(b.x !== undefined
        ? [
            {
              text: `${un(b.x)} before, ${un(b.y!)} after`.replace(/^(.*) before, (.*) after$/, (_, p: string, q: string) =>
                /^budget/i.test(set(g, "from", "")) ? `Budget ${p}, actual ${q}` : `${p}, then ${q}`,
              ),
            },
          ]
        : []),
      { text: `Leaves ${tot(g, b.to)}` },
    ],
  };
}
export function own(g: Graph): string {
  const a = first(g),
    b = last(g),
    R = [...steps(g)].sort((p, q) => Math.abs(q.v) - Math.abs(p.v)),
    d = a && b ? Math.sign(b.v - a.v) : 0,
    top = R.find((r) => Math.sign(r.v) === d) ?? R[0];
  if (!top || !a || !b) return "The steps between the two totals";
  const n = short(top.name).split(/\s+/).slice(0, 5).join(" "),
    t = thing(g),
    the = theOne(t);
  return top.v < 0 ? `${cap(n)} took the most from ${the}, ${size(g, top.v)}` : `${cap(n)} added the most to ${the}, ${size(g, top.v)}`;
}
const LOST = /\b(?:took|takes|taking|cost|costs|cut|cuts|ate|drained|hurt|dragged|wiped|lost|lose|loses|lowered|reduced|swallowed|escapes?|sank)\b/i,
  WON = /\b(?:added|adds|brought in|boosted|lifted|helped|saved|offset|raised|gained|grew)\b/i,
  MOST_OF = /\b(?:biggest|largest|most|main|mainly|mostly|chief|worst|greatest|top)\b/i;
export function means(g: Graph, a: Around): Fault[] {
  const s = first(g),
    e = last(g),
    R = steps(g),
    t = a.title ?? titleOf(g),
    L = leads(g),
    un = (v: number) => say(v, dpOf(g), unitOf(g));
  if (!s || !e || R.filter((r) => r.v !== 0).length < 2)
    return [
      { rule: "M11", what: "there aren't two totals with two steps between them", ask: "What are the two totals, and what changed between them?" },
    ];
  const gap = gapOf(g);
  if (gap)
    return [
      {
        rule: "M2",
        what: `the steps come to ${un(s.v + sum(R))} and the last total is ${un(e.v)}`,
        ask: `The steps from ${un(s.v)} come to ${un(s.v + sum(R))}, but the last total is ${un(e.v)}, so ${un(Math.abs(gap))} is ${Math.abs(s.v + sum(R)) < Math.abs(e.v) ? "missing" : "too much"}. Which line needs putting right?`,
      },
    ];
  // A stop has to be what the steps before it came to.
  let at = s.v;
  for (const r of rowsOf(g))
    if (r.role === "step") at += r.v;
    else if (r.role === "stop" && Math.abs(r.v - at) > 0.5 * 10 ** -dpOf(g) * (R.length + 1) + 1e-9)
      return [
        {
          rule: "M2",
          what: `${inside(r.name)} is ${un(r.v)} and the steps before it come to ${un(at)}`,
          ask: `${r.name} is ${un(r.v)}, but the steps before it come to ${un(at)}. Which is right?`,
        },
      ];
  const total = thing(g),
    d = e.v - s.v;
  if (
    (total &&
      total !== "the total" &&
      new RegExp(`\\b${total.split(" ").at(-1)}\\b[^,;]{0,12}\\b(?:fell|dropped|shrank|sank|missed)\\b`, "i").test(t) &&
      d > 0) ||
    (total &&
      total !== "the total" &&
      new RegExp(`\\b${total.split(" ").at(-1)}\\b[^,;]{0,12}\\b(?:rose|grew|climbed|beat)\\b`, "i").test(t) &&
      d < 0)
  )
    return [{ rule: "M11", what: `the title has ${total} going the wrong way` }];
  const off = against(
    t,
    R.map((r) => r.name),
    (n) => R.find((r) => r.name === n)?.v ?? 0,
  );
  if (off) return [{ rule: "M11", what: off }];
  if (!L.length) return [];
  const S = sum(L),
    took = LOST.test(t),
    gave = WON.test(t);
  if (took !== gave && L.every((r) => (took ? r.v > 0 : r.v < 0)))
    return [
      {
        rule: "M11",
        what: `the title says ${inside(L[0]!.name)} ${took ? "took away" : "added"} and it ${took ? "added" : "took away"} ${un(Math.abs(L[0]!.v))}`,
      },
    ];
  // "Food sales and wages cost the most": both of them have to have gone that way.
  const odd =
    took !== gave && L.length === 2 && new RegExp(`^[^,;]*\\band\\b[^,;]*${(took ? LOST : WON).source}`, "i").test(t)
      ? L.find((r) => (took ? r.v > 0 : r.v < 0))
      : undefined;
  if (odd)
    return [
      {
        rule: "M11",
        what: `the title says ${inside(odd.name)} ${took ? "took away" : "added"} and it ${took ? "added" : "took away"} ${un(Math.abs(odd.v))}`,
      },
    ];
  if (MOST_OF.test(t) && !/\b(?:second|third|not|than most|almost)\b/i.test(t) && L.length === 1) {
    const same = R.filter((r) => Math.sign(r.v) === Math.sign(L[0]!.v)),
      top = [...same].sort((p, q) => Math.abs(q.v) - Math.abs(p.v))[0]!;
    if (top !== L[0] && Math.abs(top.v) > Math.abs(S))
      return [{ rule: "M11", what: `the title gives ${inside(L[0]!.name)} as the largest and ${inside(top.name)} is` }];
  }
  return [];
}
