import { cap, EDGE, fitRows, listed, noteWords, short, under } from "./kit";
import { r1 } from "./marks";
import { stepsOf, whenOf } from "./order";
import { tickSize } from "./plane";
import { greys, walk } from "./rows";
import { LEAD, type Graph, type Line, type Scene, type Shade } from "./scene";
import { conditions, match } from "./slice";
import { esc, number, own, plural, saysNumber, unit, wrap } from "./text";

/**
 * `whole`: each whole is one line, all of one length, split into its parts. A line is made of fine marks: one for each thing in it,
 * as long as its amount, and one part's marks stand side by side. The parts the finding is about are dark, with a bracket over them
 * and what they come to in large print. The picture, the hidden table and the line under the title are all made from `wholesOf`.
 */
export type Part = {
  k: number;
  name: string;
  lead: boolean;
  /** What it comes to, in the amount's own unit, and its share of the whole, 0 to 1. */ a: number;
  share: number;
  /** Its items from the longest down, where the rows are items, and how many there are. */ items: number[];
  n: number;
};
export type Whole = { k: number; name: string; parts: Part[]; all: number; n: number; /** The parts picked out, together. */ lead: number };
export type Split = {
  lines: Whole[];
  /** What one mark is: an item as long as its amount, one thing counted, `per` things counted, or 1 in 100. */
  mark: "item" | "thing" | "some" | "hundredth";
  per: number;
  /** Few enough things to be told apart as dots. */
  dots: boolean;
  /** The parts have an order of their own, and stand in it. */
  ordered: boolean;
  /** Numbers printed are counts or amounts, and no percentages. */
  plain: boolean;
};

/** Marks to a line at the most: more would be too fine to see on a phone. And the most that are drawn as dots. */
const FINE = 150,
  DOTS = 40;
/** Steps of a scale of answers, which a list of names in some order isn't. */
const LADDERS: readonly RegExp[] = [
  /^(?:strongly |slightly |somewhat |mostly |completely |totally |tend to )?(?:dis)?agree(?: strongly| slightly| somewhat| completely)?$|^(?:neither|neutral|undecided|not sure|unsure|no opinion|mixed|don['\u2019]t know)(?:[ ,].*)?$/i,
  /^(?:very |fairly |quite |extremely |completely |somewhat |slightly )?(?:un|dis)?(?:satisfied|likely|happy|confident|easy|difficult|hard|important|useful|safe|comfortable|interested|concerned|worried)$|^(?:not (?:very|at all|so) \w+|neither|neutral|not sure|unsure|don['\u2019]t know)(?:[ ,].*)?$/i,
];
/** Whether these parts, in this order, are steps of one scale: bands of age or marks, years, answers from disagree to agree. */
export const laddered = (names: readonly string[]): boolean => {
  if (names.length < 3) return false;
  if (
    LADDERS.some(
      (r) =>
        names.every((n) => r.test(n.trim())) &&
        names.filter((n) => /agree|satisf|like|happ|confid|eas|hard|difficult|import|useful|safe|comfort|interest|concern|worr/i.test(n)).length > 1,
    )
  )
    return true;
  const at = stepsOf(names);
  return !!at && (at.every((v, i) => !i || v > at[i - 1]!) || at.every((v, i) => !i || v < at[i - 1]!));
};
/** An amount that is measured and never counted one by one, however whole its numbers are. */
const GAUGE =
  /\b(?:hours?|hrs?|minutes?|mins?|seconds?|secs?|marks|points|scores?|pounds|pence|litres?|grams|kilos?|metres?|miles?|budget|costs?|prices?|income|wages?|money|spend(?:ing)?|spent|time|length|distance|weight|mass|volume|area|duration|amount)\b/i;

export function wholesOf(g: Graph): Split {
  const r = g.r,
    xc = g.col(r.x),
    by = g.col(r.by),
    yn = r.y[0],
    yc = g.col(yn),
    V = yn ? g.val(yn) : [],
    want = new Set((r.lead ?? []).map((t) => t.toLowerCase())),
    names = xc?.levels ?? [],
    cells = new Map<string, number[]>();
  for (let i = 0; i < g.n; i++) {
    const p = xc?.v?.[i],
      w = by ? by.v?.[i] : 0,
      a = yn ? V[i] : 1;
    if (p === null || p === undefined || w === null || w === undefined || a === null || a === undefined || !(a > 0)) continue;
    const key = `${w}|${p}`;
    (cells.get(key) ?? cells.set(key, []).get(key)!).push(a);
  }
  // One row for a part of a whole is what that part comes to. More than one, and each is an item of its own.
  const rows = !yn || [...cells.values()].some((l) => l.length > 1),
    sum = (l: number[]) => l.reduce((n, v) => n + v, 0),
    counted =
      !!yn &&
      !rows &&
      !yc?.unit &&
      !(yc?.dp ?? 0) &&
      !GAUGE.test(`${g.name(yn)} ${r.names.scale ?? ""}`) &&
      [...cells.values()].every(([a]) => a! % 1 === 0);
  const lines0 = (by?.levels ?? [""])
    .map((l, k): Whole => {
      const parts = names.flatMap((t, p): Part[] => {
          const items = (cells.get(`${k}|${p}`) ?? []).sort((a, b) => b - a),
            a = sum(items);
          return a > 0
            ? [{ k: p, name: g.called(t, r.x), lead: want.has(t.toLowerCase()), a, share: 0, items, n: rows ? items.length : counted ? a : 0 }]
            : [];
        }),
        all = parts.reduce((n, q) => n + q.a, 0);
      for (const q of parts) q.share = q.a / all;
      return {
        k,
        name: by ? g.called(l, r.by) : "",
        parts,
        all,
        n: parts.reduce((n, q) => n + q.n, 0),
        lead: parts.reduce((n, q) => n + (q.lead ? q.a : 0), 0),
      };
    })
    .filter((w) => w.all > 0);
  const most = Math.max(0, ...lines0.map((w) => w.n)),
    mark: Split["mark"] = rows && yn ? (most <= FINE ? "item" : "hundredth") : rows || counted ? (most <= FINE ? "thing" : "some") : "hundredth",
    per = mark === "some" ? ([2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 1e4, 1e5, 1e6].find((q) => most / q <= FINE) ?? 1e7) : 1;
  // Parts in an order of their own keep it. It is turned round when those picked out are at its far end, so that they stand first.
  const here = names.map((_, k) => k).filter((k) => lines0.some((w) => w.parts.some((q) => q.k === k))),
    lead = (k: number) => want.has(names[k]!.toLowerCase()),
    at = here.flatMap((k, i) => (lead(k) ? [i] : [])),
    together = at.every((v, i) => !i || v === at[i - 1]! + 1),
    ordered = together && laddered(here.map((k) => names[k]!)),
    turn = ordered && at.length > 0 && at.at(-1) === here.length - 1 && at[0]! > 0,
    total = new Map(here.map((k) => [k, lines0.reduce((n, w) => n + (w.parts.find((q) => q.k === k)?.share ?? 0), 0)]));
  const many = lines0.length > MANY;
  for (const w of lines0)
    w.parts.sort((a, b) =>
      ordered
        ? turn
          ? b.k - a.k
          : a.k - b.k
        : Number(b.lead) - Number(a.lead) ||
          (a.lead ? leadAt(r.lead!, names, a.k) - leadAt(r.lead!, names, b.k) : many ? total.get(b.k)! - total.get(a.k)! : b.a - a.a) ||
          a.k - b.k,
    );
  const order = lines0.map((w) => w.name),
    steps = whenOf(order) ?? stepsOf(order),
    lines = steps
      ? rising(steps)
        ? lines0
        : [...lines0].sort((a, b) => steps[lines0.indexOf(a)]! - steps[lines0.indexOf(b)]!)
      : [...lines0].sort((a, b) => b.lead / b.all - a.lead / a.all || a.k - b.k);
  // The words settle whether shares are printed or what they come to: "11 silent pupils" over 11 and no 39%.
  const f = g.fact(r.mark),
    title = g.words(r.title),
    told = (say: (w: Whole) => [number, string]) =>
      lines.some((w) => {
        const [v, t] = say(w);
        return saysNumber(title, v, t);
      }),
    pc = told((w) => [Math.round((100 * w.lead) / w.all), `${Math.round((100 * w.lead) / w.all)}%`]) && /\d\s?%|per ?cent/i.test(title),
    low = Math.min(...lines.map((w) => w.all)),
    num =
      !pc &&
      ((rows && !yn) || counted) &&
      (told((w) => [w.lead, number(w.lead)]) || f?.kind === "count" || low < 10 || (new Set(lines.map((w) => w.all)).size === 1 && low <= DOTS));
  const plain = num || (!pc && !!yc?.unit && yc.unit !== "%" && told((w) => [w.lead, amountSaid(g, w.lead)]));
  return { lines, mark, per, dots: mark === "thing" && most <= DOTS, ordered, plain };
}
const leadAt = (lead: readonly string[], names: readonly string[], k: number): number =>
  lead.findIndex((t) => t.toLowerCase() === names[k]!.toLowerCase());
const rising = (v: readonly number[]): boolean => v.every((x, i) => !i || x > v[i - 1]!) || v.every((x, i) => !i || x < v[i - 1]!);
/** More lines than this stand close together, with their names at the left and their numbers at the right. */
const MANY = 4;

/* ---------------- how things are said ---------------- */

const LONG: Record<string, [number, string]> = {
  s: [1, "second"],
  sec: [1, "second"],
  secs: [1, "second"],
  second: [1, "second"],
  seconds: [1, "second"],
  min: [60, "minute"],
  mins: [60, "minute"],
  minute: [60, "minute"],
  minutes: [60, "minute"],
  h: [3600, "hour"],
  hr: [3600, "hour"],
  hrs: [3600, "hour"],
  hour: [3600, "hour"],
  hours: [3600, "hour"],
};
/** The unit of what is added up, which may be the column's whole name: "seconds". */
const timeOf = (g: Graph): [number, string] | undefined => {
  const n = g.r.y[0],
    c = g.col(n);
  return n ? own(LONG, (c?.unit ?? short(g.name(n)).split(" ").at(-1)!).toLowerCase()) : undefined;
};
/** What a part comes to: "£640", "103 minutes" of a column of seconds, "12.5 kg". */
export function amountSaid(g: Graph, a: number): string {
  const n = g.r.y[0],
    c = g.col(n),
    t = timeOf(g);
  if (!n) return number(a);
  if (t) {
    const s = a * t[0],
      [k, w] = s >= 7200 && t[0] < 3600 && s / 3600 >= 10 ? [3600, "hour"] : s >= 120 && t[0] === 1 ? [60, "minute"] : t,
      v = s / k,
      dp = t[0] === k ? (c?.dp ?? 0) : v < 10 ? 1 : 0,
      text = number(v, dp);
    return `${text} ${text === "1" ? w : `${w}s`}`;
  }
  return unit(number(a, c?.dp ?? 0), c?.unit);
}
/** A share as the source gives it where the numbers are percentages, else to the whole per cent, and finer for one under 1%. */
function shareSaid(g: Graph, w: Whole, a: number): string {
  const c = g.col(g.r.y[0]);
  if (c?.unit === "%" && Math.abs(w.all - 100) < 5) return `${number(a, c.dp ?? 0)}%`;
  const f = g.fact(g.r.mark),
    dp = f?.kind === "share" ? (/\.(\d+)/.exec(f.text)?.[1]?.length ?? 0) : 0,
    v = (100 * a) / w.all;
  return `${number(v, Math.max(dp, v < 0.95 && v > 0 ? 1 : 0))}%`;
}
const said = (g: Graph, S: Split, w: Whole, a: number): string => (S.plain ? amountSaid(g, a) : shareSaid(g, w, a));
/** What the parts picked out are together: "politics and world". */
export function leadName(g: Graph, S?: Split): string {
  const r = g.r,
    given = own(r.names, "lead");
  if (given) return given;
  const w = S?.ordered ? S.lines.find((q) => q.parts.filter((p) => p.lead).length === r.lead?.length) : null,
    l = w ? w.parts.filter((p) => p.lead).map((p) => p.name) : (r.lead ?? []).map((t) => g.called(t, r.x)),
    text = `${g.words(r.title)} ${r.tested ?? ""}`;
  return listed(
    l.map((t) => {
      const w = /^[A-Z][a-z]+/.exec(t)?.[0];
      return w && !new RegExp(`(?<=[a-z,;] )${w}\\b`).test(text) ? t.charAt(0).toLowerCase() + t.slice(1) : t;
    }),
  );
}
const things = (g: Graph, n: number): string => {
  const N = g.r.names;
  return N.row ? (n === 1 ? N.row : (N.rows ?? plural(N.row, n))) : "";
};
/** Films, bulletins and songs run; anything else that takes time lasts. */
const RUNS = /\b(?:items?|films?|videos?|clips?|songs?|tracks?|episodes?|programmes?|adverts?|ads?|scenes?|bulletins?|podcasts?|shows?)$/i;
/** What one mark is, as the line under the title says it. */
export function wholeCount(g: Graph, short1: boolean, dot: string): string {
  const S = wholesOf(g),
    n = S.lines.reduce((a, w) => a + w.n, 0),
    mark = S.dots ? dot : "dash",
    same = new Set(S.lines.map((w) => w.n)).size === 1 && S.lines.length > 1,
    per = `${number(S.per)} ${things(g, S.per)}`.trim(),
    r = g.r;
  if (S.mark === "hundredth")
    return `Each dash is 1%${short1 || !r.y[0] || g.col(r.y[0])?.unit === "%" ? "" : ` of the ${timeOf(g) ? "time" : "total"}`}.`;
  if (S.mark === "some") return `${number(n)}${things(g, n) ? ` ${things(g, n)}` : ""}, one dash for every ${per}.`;
  const what = things(g, n),
    many = !what
      ? ""
      : same && S.mark === "thing" && S.lines.length < 13
        ? `${number(S.lines[0]!.n)} ${things(g, S.lines[0]!.n)} in each, `
        : `${number(n)} ${what}, `;
  if (!many)
    return S.mark === "item"
      ? `${number(n)} in all, one ${mark} each, as long as its share.`
      : same
        ? `${number(S.lines[0]!.n)} in each, one ${mark} each.`
        : `${number(n)} in all, one ${mark} each.`;
  if (S.mark === "thing") return `${many}one ${mark} each.`;
  const t = timeOf(g),
    y = g
      .name(r.y[0])
      .replace(/,(?!\d).*$/, "")
      .replace(/\s*\([^)]*\)$/, "")
      .toLowerCase();
  return `${many}one ${mark} each, as long as ${t ? (RUNS.test(what) ? "it ran" : "it lasted") : /^(?:value|total|sum|£|amount\b.*)?$/.test(y) || !/^[a-z][a-z ]+$/.test(y) ? "its amount" : `its ${y}`}.`;
}
/** What a screen reader hears after the title and the count: each whole with the parts picked out. */
export function wholeSaid(g: Graph): string {
  const S = wholesOf(g),
    name = leadName(g, S);
  return `${cap(name)}: ${S.lines.map((w) => `${w.name}${w.name ? " " : ""}${said(g, S, w, w.lead)}${S.plain ? ` of ${amountSaid(g, w.all)}` : ""}`).join(", ")}.`;
}
/** Every whole with every part, its share and what it comes to. */
export function wholeTable(g: Graph, caption: string): string {
  const S = wholesOf(g),
    r = g.r,
    xc = g.col(r.x)!,
    first = S.lines.flatMap((w) => w.parts),
    ks = [...new Set([...(S.lines[0]?.parts ?? []), ...first].map((q) => q.k))],
    lead = ks.filter((k) => first.some((q) => q.k === k && q.lead)),
    full = (w: Whole, a: number, n: number) => {
      const pc = shareSaid(g, w, a),
        c = g.col(r.y[0]),
        what = S.mark !== "item" && S.mark !== "hundredth" ? "" : r.y[0] && c?.unit !== "%" ? amountSaid(g, a) : "";
      return [
        S.plain && !what ? `${number(a)} (${pc})` : pc,
        what,
        n && !(S.plain && !what) ? `${number(n)}${things(g, n) ? ` ${things(g, n)}` : ""}` : "",
      ]
        .filter(Boolean)
        .join(", ");
    };
  const heads = [
    r.by ? g.name(r.by) : "",
    ...(lead.length > 1 ? [`${cap(leadName(g))}, together`] : []),
    ...ks.map((k) => g.called(xc.levels![k]!, r.x)),
    "All",
  ];
  const rows = S.lines.map((w) => [
    w.name || "All of it",
    ...(lead.length > 1
      ? [
          full(
            w,
            w.lead,
            w.parts.reduce((n, q) => n + (q.lead ? q.n : 0), 0),
          ),
        ]
      : []),
    ...ks.map((k) => {
      const q = w.parts.find((p) => p.k === k);
      return q ? full(w, q.a, q.n) : S.plain ? "0" : "0%";
    }),
    [
      r.y[0] && g.col(r.y[0])?.unit !== "%" ? amountSaid(g, w.all) : "",
      w.n && (!r.y[0] || S.mark === "item" || S.mark === "hundredth") ? `${number(w.n)}${things(g, w.n) ? ` ${things(g, w.n)}` : ""}` : "",
    ]
      .filter(Boolean)
      .join(", ") || "100%",
  ]);
  return `<table>${caption}<thead><tr>${heads.map((h) => (h ? `<th scope="col">${esc(h)}</th>` : "<td></td>")).join("")}</tr></thead><tbody>${rows
    .map(
      (q) =>
        `<tr><th scope="row">${esc(q[0]!)}</th>${q
          .slice(1)
          .map((v) => `<td>${esc(v)}</td>`)
          .join("")}</tr>`,
    )
    .join("")}</tbody></table>`;
}
/** The number the finding's fact stands for, read off the rows again: the share, or the amount, of the parts it names, or of those picked out. */
export function wholeAgain(g: Graph, where: string | undefined, kind: string): { value: number; of: number } | null {
  const r = g.r,
    m = match(g.data, where);
  if (!m) return null;
  const x = g.col(r.x),
    V = r.y[0] ? g.val(r.y[0]) : null,
    names = conditions(
      where,
      g.data.cols.map((c) => c.name),
    )?.some((c) => c.col === r.x),
    rest = conditions(
      where,
      g.data.cols.map((c) => c.name),
    )
      ?.filter((c) => c.col !== r.x)
      .map((c) => `${c.col} ${c.op} ${c.value}`)
      .join(" and "),
    all = match(g.data, rest),
    lead = new Set((r.lead ?? []).map((t) => t.toLowerCase()));
  if (!all || !x?.levels) return null;
  let a = 0,
    b = 0;
  for (let i = 0; i < g.n; i++) {
    const p = x.v?.[i],
      v = V ? V[i] : 1;
    if (!all[i] || p === null || p === undefined || v === null || v === undefined || !(v > 0)) continue;
    b += v;
    if (names ? m[i] : lead.has(x.levels[p]!.toLowerCase())) a += v;
  }
  return b ? { value: kind === "share" ? (100 * a) / b : a, of: b } : null;
}

/* ---------------- the drawing ---------------- */

type Seg = { q: Part; x0: number; x1: number };
/** The line's parts from left to right: each as long as its share, with a little room between two. */
function along(w: Whole, left: number, right: number, between: number): Seg[] {
  const per = (right - left - between * (w.parts.length - 1)) / 1;
  let x = left;
  return w.parts.map((q) => {
    const x0 = x,
      x1 = x0 + q.share * per;
    x = x1 + between;
    return { q, x0, x1 };
  });
}
/** Where each mark of a part starts and ends. */
function marksIn(S: Split, w: Whole, { q, x0, x1 }: Seg): [number, number][] {
  const span = x1 - x0;
  if (S.mark === "item") {
    let at = x0;
    return q.items.map((a) => {
      const from = at;
      at += (a / q.a) * span;
      return [from, at];
    });
  }
  const n = S.mark === "thing" ? q.n : S.mark === "some" ? q.n / S.per : q.share * 100,
    step = span / n,
    out: [number, number][] = [];
  for (let i = 0; i < n - 1e-6; i++) {
    const to = Math.min(x1, x0 + (i + 1) * step);
    if (to - (x0 + i * step) < Math.min(0.5, step / 4) && out.length) {
      out.at(-1)![1] = to;
      break;
    }
    out.push([x0 + i * step, to]);
  }
  return out;
}

export function whole(s: Scene, g: Graph) {
  const r = g.r,
    S = wholesOf(g),
    n = S.lines.length,
    z = tickSize(s),
    phone = s.phone,
    tile = !!s.tall,
    close = n > MANY || (tile && (!s.words || s.tall! / n < 62)),
    words = s.words,
    W = s.w - (words ? EDGE : 0),
    P = Math.max(...S.lines.map((w) => w.parts.length));
  const between = Math.max(2, (phone ? 5 : 9) * (P > 8 ? 0.62 : 1)),
    gap = phone ? 1.1 : 1.8,
    thick = !words ? 12 : tile && !close ? (phone ? 10 : 12) : phone ? 7 : 8,
    big = close ? (phone ? 17 : 19) : phone ? 23 : 28,
    name = leadName(g, S),
    first = (r.lead ?? []).length > 1,
    bigOf = (w: Whole) => said(g, S, w, w.lead),
    wide = (t: string, size: number, k: "r" | "b" | "f" = "r") => (words ? s.m(t, size, k) + 1 : 0);
  let y = s.head;
  const part = r.x ? g.name(r.x).toLowerCase() : "",
    u = g.col(r.y[0])?.unit,
    scale1 = r.names.scale ?? (r.y[0] ? g.title(r.y[0], true) : ""),
    scale2 = u ? scale1.replace(new RegExp(`(?:,\\s*|\\s*\\()${u.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\)?$`), "") : scale1,
    scale0 = S.mark !== "hundredth" && scale2.toLowerCase() === (r.names.rows ?? "").toLowerCase() ? "" : scale2,
    scale =
      !g.brief &&
      scale0 &&
      /^[a-z][a-z ]+$/.test(part) &&
      !/^(?:part|answer|name)s?$/.test(part) &&
      !new RegExp(`\\b(?:by|${part})\\b`, "i").test(scale0)
        ? `${scale0}, by ${part}`
        : scale0;
  // The title may say it already: "Channel A gave most bulletin time to …" over shares of bulletin time.
  const told = g.words(r.title).toLowerCase(),
    big1 =
      scale0
        .toLowerCase()
        .match(/[a-z]{4,}/g)
        ?.filter((w) => !/^(?:share|number|percentage|proportion|total|count)$/.test(w)) ?? [],
    twice = !!scale0 && (told.includes(scale0.toLowerCase()) || (!!g.brief && big1.length > 0 && big1.every((w) => told.includes(w))));
  if (words && scale && !twice && !tile) {
    const l = wrap(scale, W, z, "r", s.m);
    s.write(
      "ground",
      l.map((text) => ({ text, size: z, tone: "muted" as const })),
      0,
      y,
    );
    y += l.length * z * LEAD + (phone ? 14 : 18);
  }

  // Where the title names some of the lines, the others stand in two greys, with their names in ordinary weight and their numbers small.
  const on1 = new Set(g.leads() ?? []),
    greyed = greys(
      g,
      on1,
      S.lines.map((q) => q.k),
    ),
    quiet = (w: Whole) => greyed && !on1.has(w.k),
    hits: { x: number; y: number; shade: Shade; q: Part; w: Whole; mid: boolean }[] = [];
  /** One line's marks. The dark ones stand light until the step of the story that picks them out. */
  const strip = (w: Whole, segs: Seg[], mid: number, h: number) => {
    const grey = quiet(w),
      dark: string[][] = [[], []],
      light: string[][] = [[], []],
      pts: Record<"strong" | "soft", [number, number][]> = { strong: [], soft: [] };
    let rad = 9;
    for (const seg of segs) {
      s.strips.push({
        x0: seg.x0,
        x1: Math.max(seg.x0 + 0.5, seg.x1 - Math.min(gap, 1.8)),
        y: mid,
        shade: grey ? (seg.q.lead ? "quiet" : "pale") : seg.q.lead ? "strong" : "soft",
      });
      const all = marksIn(S, w, seg),
        shade = seg.q.lead ? "strong" : "soft";
      all.forEach(([a, b], i) => {
        const c = (a + b) / 2;
        hits.push({ x: c, y: mid, shade: grey ? "quiet" : shade, q: seg.q, w, mid: i === all.length >> 1 });
        if (S.dots) {
          rad = Math.min(rad, (b - a) * 0.36, tile ? 6 : 4.6);
          pts[shade].push([c, mid]);
          return;
        }
        const cut = Math.min(gap, (b - a) * 0.34),
          l = Math.max(0.7, b - a - cut),
          k = Math.min(1.1, l / 2),
          round = l >= 2.4 && /^(?:disc|ring)$/.test(s.look[shade]),
          put = seg.q.lead ? dark : light;
        if (round) put[0]!.push(`M${r1(a + k)} ${r1(mid - h / 2 + k)}h${r1(l - 2 * k)}v${r1(h - 2 * k)}h${r1(2 * k - l)}z`);
        else put[1]!.push(`M${r2(a)} ${r1(mid - h / 2)}h${r2(l)}v${r1(h)}h${r2(-l)}z`);
      });
    }
    s.room.hold({ x: segs[0]!.x0, y: mid - h / 2, w: segs.at(-1)!.x1 - segs[0]!.x0, h }, "mark");
    if (S.dots) {
      const o = grey ? { grey } : {};
      s.marks("marks", "soft", pts.soft, rad, o);
      s.marks("finding", "strong", pts.strong, rad * (grey ? 1 : 1.06), o);
      return;
    }
    const put = (as0: "strong" | "soft", [a, b]: string[][], as = !grey ? as0 : as0 === "strong" ? "quiet" : "pale") =>
      (a!.length ? `<path class="gx-dash gx-${as}" d="${a!.join("")}"/>` : "") +
      (b!.length ? `<path class="gx-fill gx-${as}" d="${b!.join("")}"/>` : "");
    s.add("marks", put("soft", light));
    if (dark[0]!.length + dark[1]!.length) {
      s.add("marks", `<g class="gx-till-finding">${put("soft", dark)}</g>`);
      s.add("finding", put("strong", dark));
    }
  };
  const bracket = (segs: Seg[], mid: number, h: number, pale = false): [number, number] | null => {
    const l = segs.filter((q) => q.q.lead);
    if (!l.length) return null;
    const a = l[0]!.x0,
      b = Math.max(a + 6, l.at(-1)!.x1 - Math.min(gap, 1.8)),
      top = mid - h / 2 - (phone ? 10 : 11);
    s.line("finding", `M${r1(a + 0.5)} ${r1(top + 5)}v-5H${r1(b)}v5`, pale ? "gx-axis" : "gx-lead");
    return [a, b];
  };

  if (!close) {
    const rows = S.lines.map((w) => ({
      w,
      segs: along(w, 0, W, between),
      text: bigOf(w),
      nm: words && w.name ? fitRows(s, w.name, W, quiet(w) ? "r" : "b") : [],
      heavy: quiet(w) ? ("r" as const) : ("b" as const),
      size: quiet(w) ? s.tag : big,
      face: quiet(w) ? ("r" as const) : ("f" as const),
    }));
    // The number stands at the end of the bracket, or over its middle where the parts picked out aren't the first, and never nearer to the name than a word's space. Where a name is long, or stands far over the bracket, the names have lines of their own.
    const nameW = rows.map((q) => (q.nm.length ? Math.max(...q.nm.map((t) => wide(t, s.tag, q.heavy))) : -14)),
      over = (i: number, from: number) => {
        const { segs, text, size, face } = rows[i]!,
          l = segs.filter((q) => q.q.lead),
          t = wide(text, size, face),
          a = l[0]?.x0 ?? 0,
          b = l.at(-1)?.x1 ?? 0;
        return Math.max(from, Math.min(W - t, a > 1 ? (a + b - t) / 2 : b - t));
      };
    const level = rows.every((q, i) => {
        const x = over(i, nameW[i]! + 14);
        return q.nm.length < 2 && x + wide(q.text, q.size, q.face) <= W && x - over(i, 0) <= W * 0.36;
      }),
      at = rows.map((_, i) => over(i, level ? nameW[i]! + 14 : 0)),
      lh = z * 1.2;
    // What the dark part is stands on the first line that has the room: beside the number, or else under the part.
    let untold = !!name;
    const names1 = tile && words && name ? fitRows(s, name, W, "r") : [];
    rows.forEach(({ w, segs, text, nm, heavy, size: big, face }, i) => {
      // In a tile each line has the same share of the height, and the names of the parts are left to the page.
      if (tile) y = (s.tall! / n) * (i + 0.5) - ((level || !nm.length ? big * 0.86 : nm.length * s.tag * LEAD + big * 0.86 + 1) + 23 + thick / 2) / 2;
      // Beside the first number stands what it is a share of, on a line or two.
      const of = S.plain && new Set(rows.map((q) => q.w.all)).size > 1 ? `of ${amountSaid(g, w.all)}` : "",
        tell = [of, untold && !quiet(w) ? name : ""].filter(Boolean).join(", "),
        from = at[i]! + wide(text, big, face) + (phone ? 7 : 10),
        right = W - from,
        l = words && tell ? wrap(tell, right, s.tag, "r", s.m) : [],
        one = l.length === 1 && wide(l[0]!, s.tag) <= right,
        two = l.length === 2 && (level || nameW[i]! + 10 <= from) && l.every((q) => wide(q, s.tag) <= right);
      const base = Math.max(
          y + (level || !nm.length ? big * 0.86 : nm.length * s.tag * LEAD + big * 0.86 + 1),
          two && !tile ? y + s.tag * (0.97 + LEAD) : 0,
        ),
        mid = base + (phone ? 21 : 23),
        h = thick;
      if (nm.length)
        s.write(
          "marks",
          nm.map((text) => ({ text, weight: heavy, row: true })),
          0,
          level ? base - s.tag * 0.97 : y,
        );
      s.write(
        face === "f" ? "finding" : "marks",
        [{ text, size: big, weight: face, ...(quiet(w) ? { tone: "muted" as const } : {}) }],
        at[i]!,
        base - big * 0.97,
      );
      let under = "";
      if (tell && words) {
        const before = at[i]! - (level ? nameW[i]! + 14 : 0) - 10,
          lines = (q: string[]): Line[] => q.map((text) => ({ text, tone: "muted" }));
        if (one || two) s.write("finding", lines(l), from, base - s.tag * 0.97 - (l.length - 1) * s.tag * LEAD);
        else if (wide(tell, s.tag) <= before) s.write("finding", lines([tell]), at[i]! - 10, base - s.tag * 0.97, "end");
        else {
          const l = segs.filter((q) => q.q.lead),
            room = (l.at(-1)?.x1 ?? 0) - (l[0]?.x0 ?? 0);
          if (untold && !quiet(w) && !first && !tile && l.length === 1 && wrap(l[0]!.q.name, room, z, "r", s.m).every((q) => wide(q, z) <= room))
            under = l[0]!.q.name;
        }
        if (one || two || wide(tell, s.tag) <= before || under || (first && !tile)) untold = untold && quiet(w);
        // A tile has no line under it to say what the dark part is, so a long name stands under the first marks, on as many lines as there is height for.
        if (untold && tile && !quiet(w)) {
          const top = mid + h / 2 + 7,
            room = Math.floor(((s.tall! / n) * (i + 1) - top) / (s.tag * LEAD)),
            l = names1.length <= room ? names1 : room > 0 ? fitRows(s, name, W, "r", 1) : [];
          if (l.length) {
            s.write("finding", lines(l), 0, top);
            untold = false;
          }
        }
        if (untold && i === rows.length - 1) s.said.push(`Dark is ${name}`);
      }
      bracket(segs, mid, h, quiet(w));
      strip(w, segs, mid, h);
      const foot =
        words && !tile
          ? named(s, segs, {
              top: mid + h / 2 + (phone ? 7 : 8),
              z,
              lh,
              right: W,
              between,
              ordered: S.ordered,
              own: first,
              under,
              most: !g.brief ? Infinity : quiet(w) ? 0 : 2,
              say: (q) =>
                said(
                  g,
                  S,
                  w,
                  q.reduce((n, p) => n + p.a, 0),
                ),
            })
          : mid + h;
      y = foot + (phone ? 20 : 26);
    });
    s.h = tile ? s.tall! : y - (phone ? 14 : 18);
  } else {
    // Lines close together: the names in a column at the left, the numbers in one at the right. On a phone long names stand over their lines.
    const nums = S.lines.map(bigOf),
      numW = words ? Math.ceil(Math.max(...nums.map((t) => wide(t, big, "f")))) : 0,
      most = Math.max(0, ...S.lines.map((w) => wide(w.name, s.tag))),
      side = !words || tile || most <= W * (phone ? 0.3 : 0.34) || !phone,
      nm = S.lines.map((w) =>
        words && w.name
          ? fitRows(s, w.name, side ? W * (tile && phone ? 0.42 : 0.34) : W - numW - 14, "r", tile && s.tall! / n < s.tag * 2.7 ? 1 : 2)
          : [],
      ),
      nameW = side && words ? Math.ceil(Math.max(0, ...nm.flat().map((t) => wide(t, s.tag)))) : 0,
      left = nameW ? nameW + (phone ? 12 : 20) : 0,
      right = words && side ? W - numW - (phone ? 10 : 16) : W,
      h = !words ? Math.min(12, (s.tall! / n) * 0.34) : thick;
    const strong = g.leads(),
      segs = S.lines.map((w) => along(w, left, right, between));
    // The parts are named once, over the first of the lines, and stand in the same order in every one.
    if (words && tile && name && y + s.tag * LEAD + n * s.tag * 1.15 < s.tall!) {
      s.write(
        "ground",
        fitRows(s, cap(name), W, "r", 1).map((text) => ({ text, tone: "muted" as const })),
        W,
        y,
        "end",
      );
      y += s.tag * LEAD;
    }
    if (words && !tile) {
      const head = heads(s, segs[0]!, { z, right, name: cap(name), own: first });
      y = head(y) + 5;
    }
    const pitch = tile ? Math.max(words ? s.tag * 1.15 : 4, (s.tall! - y - 2) / n) : side ? (n <= 8 ? 36 : 31) : 46;
    S.lines.forEach((w, i) => {
      const rowH = tile ? pitch : Math.max(pitch, nm[i]!.length * s.tag * LEAD + 6),
        mid = side ? y + rowH / 2 : y + s.tag * LEAD + 6 + h / 2,
        on = !!strong?.includes(w.k),
        weight = on ? ("b" as const) : ("r" as const);
      if (words) {
        s.write(
          "marks",
          nm[i]!.map((text) => ({ text, weight, row: true })),
          0,
          side ? mid - (nm[i]!.length * s.tag * LEAD) / 2 : y,
        );
        const size = quiet(w) ? s.tag : big;
        s.write(
          "finding",
          [{ text: nums[i]!, size, weight: quiet(w) ? "r" : "f", ...(quiet(w) ? { tone: "muted" as const } : {}) }],
          W,
          side ? mid - size * 0.62 : y + s.tag * 0.97 - size * 0.97,
          "end",
        );
      }
      if (!i && words && !tile && side) bracket(segs[i]!, mid, h, quiet(w));
      strip(w, segs[i]!, mid, h);
      y += rowH;
    });
    s.h = tile ? Math.max(s.tall!, y) : y + 2;
  }
  const seen = hits.map((q, i) => ({ q, i })).filter((q) => q.q.mid),
    line = (q: (typeof hits)[number]) => {
      const c = g.col(r.y[0]),
        amount = r.y[0] && c?.unit !== "%" && !(S.mark === "thing" || S.mark === "some") ? amountSaid(g, q.q.a) : "",
        count = q.q.n ? `${number(q.q.n)}${things(g, q.q.n) ? ` ${things(g, q.q.n)}` : ""}` : "";
      return amount && count ? `${amount} in ${count}` : amount || count;
    };
  s.hits = {
    x: hits.map((q) => q.x),
    y: hits.map((q) => q.y),
    shade: hits.map((q) => q.shade),
    steps: walk(seen.length, (j) => seen[j]!.q.q.lead).map((j) => seen[j]!.i),
    read: (k) => {
      const q = hits[k]!,
        l = S.plain
          ? `${shareSaid(g, q.w, q.q.a)} of ${amountSaid(g, q.w.all)}${r.y[0] && g.col(r.y[0])?.unit ? "" : ` ${things(g, q.w.all)}`}`.trim()
          : line(q);
      return {
        title: S.plain ? amountSaid(g, q.q.a) : shareSaid(g, q.w, q.q.a),
        rows: [{ shade: q.shade, text: [q.q.name, q.w.name].filter(Boolean).join(", ") }, ...(l ? [{ text: l }] : [])],
      };
    },
  };
  // 28% and 38% under a 65%: each was rounded on its own.
  if (!S.plain)
    for (const w of S.lines) {
      const l = w.parts.filter((q) => q.lead).map((q) => shareSaid(g, w, q.a)),
        all = shareSaid(g, w, w.lead),
        n = (t: string) => parseFloat(t.replace(/,/g, ""));
      if (l.length > 1 && Math.abs(l.reduce((a, t) => a + n(t), 0) - n(all)) > 1e-6) {
        s.asides.push(`Each share is rounded, so ${listed(l)} make ${all}.`);
        break;
      }
    }
  if (words && !tile) {
    const note = noteWords(g);
    if (note) under(s, note);
  }
}
const r2 = (v: number): string => (Math.round(v * 100) / 100).toString();

/** Each part's name and number under its own marks, on as few lines as they fit, and what is left as one: "4 more, 13%". No two of them touch. Returns where the lowest ends. */
function named(
  s: Scene,
  segs: Seg[],
  o: {
    top: number;
    z: number;
    lh: number;
    right: number;
    between: number;
    ordered: boolean;
    /** The parts picked out are more than one, so each has its own number. */ own: boolean;
    /** The name to stand under the one picked out, whose number is over it. */ under: string;
    /** The most of the others that are named. */ most: number;
    say: (q: Part[]) => string;
  },
): number {
  const { z } = o,
    clear = s.phone ? 4.5 : 9,
    w = (t: string) => s.m(t, z, "r") + 1;
  let foot = o.top;
  const lay = (q: Part[], name: string, room: number, rows = 3): string[] | null => {
    const n = o.say(q),
      whole = name ? `${name}${/\d/.test(name) ? ":" : ""} ${n}` : n;
    if (w(whole) <= room) return [whole];
    const l = name ? wrap(name, room, z, "r", s.m) : [];
    if ([...l, n].some((t) => w(t) > room)) return null;
    const end = /\d/.test(name) ? "" : `${l.at(-1) ?? ""} ${n}`.trim(),
      out = end && l.length > 1 && w(end) <= room ? [...l.slice(0, -1), end] : [...l, n];
    return out.length <= rows ? out : null;
  };
  const put = (l: string[], x: number, anchor: "start" | "end", dark: boolean) => {
    s.write(
      dark ? "finding" : "marks",
      l.map((text) => ({ text, size: z, ...(dark ? {} : { tone: "muted" as const, tick: true }) })),
      x,
      o.top,
      anchor,
    );
    foot = Math.max(foot, o.top + l.length * z * LEAD);
  };
  const got = segs.map(({ q, x0, x1 }) =>
      q.lead && !o.own ? (o.under ? wrap(o.under, x1 - x0, z, "r", s.m) : []) : lay([q], q.name, x1 - x0 + o.between - clear),
    ),
    end = segs.length - 1;
  // From the right: the parts whose names have no room under them, and with them as many more as it takes to say so.
  let from = segs.length;
  if (o.ordered) {
    while (from > 0 && !got[from - 1] && !segs[from - 1]!.q.lead) from--;
  } else {
    from = segs.findIndex((q, i) => !q.q.lead && !got[i]);
    if (from < 0) from = segs.length;
  }
  // The last of them may reach back over its neighbour's empty end sooner than take three lines.
  if (from > end && !segs[end]!.q.lead && (got[end]?.length ?? 0) > 2) from = end;
  const light = segs.flatMap(({ q }, i) => (q.lead ? [] : [i]));
  if (light.length > o.most + 1) from = Math.min(from, light[o.most]!);
  const right = (i: number) => {
    for (let k = i - 1; k >= 0; k--) if (got[k]?.length) return segs[k]!.x0 + Math.max(...got[k]!.map(w));
    return -clear;
  };
  let tail: string[] | null = null;
  const least = segs.findLastIndex((q) => q.q.lead) + 1;
  for (; from <= end; from--) {
    const left = segs.slice(from).map((q) => q.q),
      room = o.right - right(from) - clear;
    tail = left.length === 1 ? lay(left, left[0]!.name, room, 3) : null;
    if (!tail && left.length > 1) {
      const one = `${left.length} more, ${o.say(left)}`,
        two = [`${left.length} more`, o.say(left)];
      tail = w(one) <= room ? [one] : w(two[0]!) <= room && w(two[1]!) <= room ? two : null;
    }
    if (tail || from <= least) break;
  }
  segs.forEach((q, i) => {
    if ((i >= from && !q.q.lead) || !got[i]?.length) return;
    put(got[i]!, q.x0, "start", q.q.lead);
  });
  if (tail) put(tail, o.right, "end", false);
  return foot;
}
/** Over the first of many lines: the name of what is picked out, and those of the other parts for as long as they fit. */
function heads(s: Scene, segs: Seg[], o: { z: number; right: number; name: string; own: boolean }): (y: number) => number {
  const { z } = o,
    clear = 8,
    w = (t: string) => s.m(t, z, "r") + 1,
    lead = segs.filter((q) => q.q.lead),
    a = lead[0]?.x0 ?? segs[0]!.x0,
    rest = segs.filter((q) => !q.q.lead && q.x0 > (lead.at(-1)?.x0 ?? 0)),
    out: { l: string[]; x: number; dark: boolean }[] = [];
  const mine = wrap(o.name, Math.max((rest[0]?.x0 ?? o.right) - a - clear, s.phone ? 96 : 120), z, "r", s.m),
    end = a + Math.max(...mine.map(w));
  out.push({ l: mine, x: a, dark: true });
  for (let i = 0; i < rest.length; i++) {
    const q = rest[i]!,
      last = i === rest.length - 1,
      room = (last ? s.w - EDGE : rest[i + 1]!.x0) - q.x0 - (last ? 0 : clear);
    if (q.x0 < end + clear) continue;
    const l = wrap(q.q.name, room, z, "r", s.m);
    if (l.length < 4 && l.every((t) => w(t) <= room)) {
      out.push({ l, x: q.x0, dark: false });
      continue;
    }
    const more = `${rest.length - i} more`;
    if (!last && w(more) <= s.w - EDGE - q.x0) out.push({ l: [more], x: q.x0, dark: false });
    break;
  }
  const tall = Math.max(...out.map((q) => q.l.length)) * z * LEAD;
  return (y) => {
    for (const q of out)
      s.write(
        q.dark ? "finding" : "marks",
        q.l.map((text) => ({ text, size: z, ...(q.dark ? {} : { tone: "muted" as const, tick: true }) })),
        q.x,
        y + tall - q.l.length * z * LEAD,
      );
    return y + tall;
  };
}
