import { fine, fitRows, near, titleOf, under } from "@/lib/graphs/forms/kit";
import { footAxis, leftAxis, leftRoom, nameRoom } from "../plane";
import { r1 } from "../marks";
import { dateTicks, decades, decadeTicks, ownEnds, scale, ticks, withPlaces, type Scale, type Tick } from "../scale";
import type { Graph, Line, Scene } from "../scene";
import { date, dateShow, unit as withUnit } from "../text";
import type { Mark } from "@/lib/graphs/forms/types";
import { clockText } from "@/lib/graphs/clock";
import { cutSaid, footNames, logSaid } from "./foot";
import { lineLooks, stamped, stroked, type LineLook } from "./line-looks";
import { waysOf, type At as Spot, type Way } from "./line-names";
import { runsFrom } from "@/lib/graphs/tangled";
import { besideLines } from "./line-inside";
import { nameLines, stepSaid, tagRoom, tagsOf, waySaid } from "./line-tags";
import {
  along,
  clockOf,
  darkRows,
  faint,
  frameOf,
  isLog,
  limitOf,
  marksOf,
  midSaid,
  midsOf,
  midBeside,
  crowd,
  crowded,
  crowdKey,
  names,
  niceOn,
  noteAt,
  noted,
  place,
  plain,
  pooled,
  said,
  stepValues,
  ticksOn,
  type One,
  yearSaid,
} from "./marks";
import { measured } from "@/lib/graphs/measure";
import { normaliseUnit, squash } from "@/lib/graphs/num";
import { written } from "@/lib/graphs/written";
import { placesSaid, toldOf, SIDES } from "./pointed";

/**
 * One line for each thing compared, along a scale. Straight between its readings and broken at a blank, with its name and its last number at its end. The
 * readings behind an average are small and faint behind it.
 */
type At = { m: One; x: number; y: number };

/** "40 kg N/ha" at every step of a scale called "Nitrogen applied, kg N/ha": its name says the unit once, and the steps are numbers. On a phone every other one had no room. */
function unitOnce(g: Graph, T: Tick[]): Tick[] {
  const each = T.map((t) => /^([-+\u2212]?\d[\d,.]*)\s*(\D.*)$/.exec(t.text)),
    u = each[0]?.[2],
    name = squash(g.name("at")),
    own = measured(name).unit;
  if (T.length < 3 || !u || each.some((m) => m?.[2] !== u)) return T;
  const says = name.endsWith(`, ${u}`) || name.endsWith(`(${u})`) || (!!own && normaliseUnit(own) === normaliseUnit(u));
  return says ? T.map((t, k) => ({ ...t, text: each[k]![1]! })) : T;
}
/** The scale along the bottom: to scale for numbers and days, evenly for names. */
export function footScale(g: Graph, a: number, b: number, phone: boolean): { x: Scale; ticks: Tick[] } {
  const all = stepValues(g),
    lim = limitOf(g),
    own1 = frameOf(g)?.along ?? [],
    lo = Math.min(...all, ...own1, ...(lim?.on === "across" ? [lim.low] : [])),
    hi = Math.max(...all, ...own1, ...(lim?.on === "across" ? [lim.high] : [])),
    c = g.col("at"),
    log = isLog(g, true) && lo > 0,
    x = scale(lo, hi === lo ? lo + 1 : hi, a, b, log),
    // Quarter hours beside whole ones: "0.25", "0.5", "1" and "2", each no longer than it is.
    short = !c?.levels && c?.type !== "date" && !clockOf(g, true) && !g.r.set?.stepsSaid,
    own = unitOnce(
      g,
      all.map((v) => ({
        v,
        text: short
          ? place(g, v)
              .replace(/(\.\d*?)0+$/, "$1")
              .replace(/\.$/, "")
          : place(g, v),
      })),
    );
  if (c?.type === "date") return { x, ticks: all.length <= 6 ? own : dateTicks(lo, hi, phone ? 4 : 8, dateShow(c.v ?? [])) };
  // Each reading has its own number under it while there are few of them, so nobody has to guess between two.
  if (c?.levels || (all.length <= 13 && !(log && own.some((t) => t.text.length > 7)))) return { x, ticks: own };
  if (!log) return { x, ticks: ticks(lo, hi, phone ? 5 : 8).map((t) => ({ ...t, text: yearSaid(g, t.v) ?? t.text })) };
  const tens = decadeTicks(...decades(lo, hi)).filter((t) => t.v >= lo * 0.999 && t.v <= hi * 1.001);
  return { x, ticks: tens.length > 1 ? tens : [own[0]!, own.at(-1)!] };
}
/** "In 1597", "88 cm down": the places a title names have their own numbers along the bottom, so that a reader can find them there. */
function withNamed(g: Graph, T: readonly Tick[]): Tick[] {
  const title = titleOf(g),
    dates = g.col("at")?.type === "date",
    own = [
      ...new Set(
        placesSaid(g, title)
          // "In 90 minutes" of a line that ends at 89.92 names no place to be written there.
          .filter((p) => dates || Math.abs((written(title.slice(p.from, p.from + 24))[0]?.v ?? p.at) - p.at) < 1e-9)
          .map((p) => p.at),
      ),
    ];
  return withPlaces(
    T,
    own.map((v) => {
      const had = T.find((t) => Math.abs(t.v - v) < 1e-9);
      return {
        v,
        text:
          had?.text ??
          yearSaid(g, v) ??
          place(g, v)
            .replace(/(\.\d*?)0+$/, "$1")
            .replace(/\.$/, ""),
      };
    }),
  );
}
/** The scale of the numbers, long enough for every mark, every reading and the limit. */
export function sideScale(g: Graph, all: readonly number[], n: number): { lo: number; hi: number; ticks: Tick[] } {
  const lim = limitOf(g),
    has = [...all, ...(lim?.on === "values" ? [lim.low, lim.high] : [])],
    lo = Math.min(...has),
    hi = Math.max(...has);
  if (isLog(g) && lo > 0) {
    const [a, b] = decades(lo, hi),
      T = decadeTicks(a, b),
      by = Math.ceil(T.length / (n + 1));
    return { lo: a, hi: b, ticks: T.filter((_, i) => (T.length - 1 - i) % by === 0) };
  }
  const theirs = frameOf(g)?.up;
  if (theirs) {
    const [a, b] = [Math.min(...theirs, lo), Math.max(...theirs, hi)];
    return { lo: a, hi: b, ticks: ticksOn(g, a, b, n) };
  }
  const own = ownEnds(g.name("v"), has);
  return own ? { lo: own[0], hi: own[1], ticks: ticksOn(g, own[0], own[1], n) } : roomy(lo > 0 && lo < hi * 0.4 ? 0 : lo, hi, n, g);
}
/** Out to round numbers, but with no empty band over the marks: a scale of readings up to 101 prints 100 last and doesn't run on to 125. */
export function roomy(lo: number, hi: number, n: number, g: Graph, along = false): { lo: number; hi: number; ticks: Tick[] } {
  const [a, b] = niceOn(g, lo, hi, n, along),
    T = ticksOn(g, a, b, n, along),
    step = T.length > 1 ? T[1]!.v - T[0]!.v : b - a,
    from = lo - a > step * 0.55 ? lo - (hi - lo) * 0.04 : a,
    to = b - hi > step * 0.55 ? hi + (hi - lo) * 0.04 : b;
  return { lo: from, hi: to, ticks: T.filter((t) => t.v >= from - 1e-9 && t.v <= to + 1e-9) };
}
/** Words that tell of something going from one state to another, so that a reader looks for where it started. */
export const CHANGED =
  /\b(?:r[io]se[sn]?|rising|(?:fell|fall(?:s|en|ing)?)(?!\s+(?:behind|short|below|under|outside|within|into)\b)|dropp?(?:ed|s|ing)?|gr[eo]w(?:s|n|ing|th)?|gain(?:ed|s)?|lost|los(?:es|ing)|increas\w+|decreas\w+|improv\w+|declin\w+|climb\w*|doubl\w+|halv\w+|tripl\w+|chang\w+|cut|caught up|up|down|from|went|got|became|shrank|recover\w+)\b/i;

/** Where the names of the lines go when they can't stand at the ends, each on its two rows, without being moved far from their lines. Null where they can. From the
 * readings alone, so that every size of the drawing and the words around it agree. */
export function namedAt(g: Graph): { way: Way; rows: number[] } | null {
  const all = marksOf(g).filter((m) => m.v !== null && m.at !== null),
    rows = names(g).flatMap((_, r) => (all.some((m) => m.row === r) ? [r] : []));
  if (rows.length < 2) return null;
  const side = sideScale(
      g,
      all.map((m) => m.v!),
      5,
    ),
    y = scale(side.lo, side.hi, 1, 0, isLog(g) && side.lo > 0),
    { x } = footScale(g, 0, 1, false),
    each = rows.map((r) => along(g, all, r).map((m): Spot => ({ x: x(m.at!), y: y(m.v!), i: m.k, step: m.at! }))),
    try1 = (n: number) =>
      waysOf(
        each,
        rows.map(() => n),
        !!frameOf(g),
      );
  return try1(2).way === "ends" ? null : { way: try1(1), rows };
}
/** What the line under the title says where the names stand in a key: elsewhere each stands at its own line, or has a pointer to it. */
export const namedSaid = (g: Graph): string => {
  const at = namedAt(g)?.way;
  return at?.way === "order" ? waySaid(g, at, at.step === undefined ? "" : stepSaid(g, at.step)) : "";
};

/** The names beside their own lines, inside the plot, or null where one of them has no room there. */
function inPlot(
  s: Scene,
  g: Graph,
  all: readonly One[],
  rows: readonly number[],
  o: { left: number; from: number; top: number; foot: number; y: Scale; first: ReadonlySet<number>; tells: ReturnType<typeof toldOf> | null },
): { right: number; tags: { row: number; text: Line[]; x: number; y: number }[] } | null {
  const dark = darkRows(g),
    ends = dark.flatMap(
      (r) =>
        along(g, all, r)
          .filter((m) => m.v !== null)
          .at(-1) ?? [],
    ),
    // The end of a dark line may have its number beside it.
    right = s.w - Math.max(22, ...ends.map((m) => s.m(said(g, m), s.tag, "b") + 14)),
    { x } = footScale(g, o.from, right - 6, s.phone),
    tags = rows.map((row) => {
      const weight = dark.includes(row) ? ("b" as const) : ("r" as const),
        text = fitRows(s, names(g)[row]!, s.phone ? 120 : 190, weight, 2).map((t): Line => ({ text: t, weight, row: true }));
      return { row, text, size: s.size(text) };
    }),
    at = (m: One): [number, number] => [x(m.at!), o.y(m.v!)],
    lim = limitOf(g),
    // A step or a gap has its number beside its middle.
    steps = [...(o.tells?.moves ?? []), ...(o.tells?.gaps ?? [])].map(({ a, b }): [number, number] => [at(b)[0], (at(a)[1] + at(b)[1]) / 2]),
    guides: [[number, number], [number, number]][] = [
      ...(o.tells?.moves ?? []).flatMap(({ a, b }): [[number, number], [number, number]][] => {
        const corner: [number, number] = [at(b)[0], at(a)[1]];
        return [
          [at(a), corner],
          [corner, at(b)],
        ];
      }),
      ...(o.tells?.gaps ?? []).map(({ a, b }): [[number, number], [number, number]] => [at(a), at(b)]),
      ...(lim ? [lim.low, lim.high] : []).map((v): [[number, number], [number, number]] =>
        lim!.on === "values"
          ? [
              [o.left, o.y(v)],
              [right, o.y(v)],
            ]
          : [
              [x(v), o.top],
              [x(v), o.foot],
            ],
      ),
    ],
    readings = pooled(g)
      ? g.val("v").flatMap((v, i): [number, number][] => (v === null || g.val("at")[i] === null ? [] : [[x(g.val("at")[i]!), o.y(v)]]))
      : [],
    spots = besideLines(
      tags.map((t) => {
        const runs: [number, number][][] = [[]];
        for (const m of along(g, all, t.row)) {
          if (m.v !== null) runs.at(-1)!.push(at(m));
          else if (runs.at(-1)!.length) runs.push([]);
        }
        return { runs: runs.filter((r) => r.length), ...t.size, dark: dark.includes(t.row) };
      }),
      { x: o.left + 4, y: o.top - 2, w: right - o.left - 8, h: o.foot - o.top - 2 },
      { behind: readings, keep: [...all.filter((m) => o.first.has(m.k)).map(at), ...steps], guides },
    );
  return spots && { right, tags: tags.map((t, i) => ({ row: t.row, text: t.text, ...spots[i]! })) };
}

export function lines(s: Scene, g: Graph): Mark[] {
  const all = marksOf(g),
    list = names(g),
    // One line by itself is what the finding is about.
    dark = list.length === 1 ? [0] : darkRows(g),
    readings = pooled(g) ? g.val("v").flatMap((v, i) => (v === null ? [] : [{ i, v }])) : [],
    side = sideScale(g, [...all.flatMap((m) => (m.v === null ? [] : [m.v])), ...readings.map((q) => q.v)], s.phone ? 4 : 5),
    left = leftRoom(s, side.ticks);

  /* The names at the ends of the lines, and the room they take. */
  const last = list.map((_, r) =>
      along(g, all, r)
        .filter((m) => m.v !== null)
        .at(-1),
    ),
    most = s.phone ? Math.min(112, s.w * 0.33) : 190,
    // Where the title speaks of averages, those are the numbers to see, and none of a single reading's.
    mids = midsOf(g),
    tells = mids.length ? null : toldOf(g),
    turned = CHANGED.test(titleOf(g)) || /\d\S*\s+(?:\p{L}+\s+)?to\s+[\u00a3$\u20ac\u2212-]?\d/u.test(titleOf(g)),
    // A title that tells of a change and of nothing on the picture leaves the end of the line as the thing to see.
    bare =
      !!tells &&
      (/\bfrom\b[^,;:]*\bto\b/i.test(titleOf(g)) || CHANGED.test(titleOf(g).replace(/\b(?:from|up|down)\b/gi, " "))) &&
      ![tells.marks.length, tells.crossed.length, tells.limit, tells.side, tells.gaps, tells.moves, tells.other].some(Boolean),
    first = new Set(tells?.marks.map((q) => q.m.k) ?? []),
    tied = new Set(tells?.marks.filter((q) => q.own).map((q) => q.m.k) ?? []),
    // An average that runs to its line's end is told there, beside the line's name.
    atEnd = (r: number) => (list.length > 1 ? mids.find((q) => q.row === r && last[r] && q.to >= last[r]!.at! - 1e-9) : undefined),
    // The one number of a line that is large is one the title speaks of: of a change the later, and otherwise the one it says first. Where the line happens to end is a detail.
    focus = new Map(
      dark.flatMap((r): [number, number][] => {
        const own = tells?.marks.filter((q) => q.m.row === r) ?? [];
        if (!own.length) return bare && last[r] ? [[r, last[r]!.k]] : [];
        // "Below 2% beyond 1.5 m" is of the limit, and the reading at 1.5 m only shows where. Of two lines 30 points apart, the 30 is what to see.
        if (tells?.gaps || tells?.moves || (tells?.limit && own.every((q) => !tied.has(q.m.k)))) return [];
        return [[r, own.reduce((a, q) => ((turned ? q.m.at! > a.m.at! : q.at < a.at) ? q : a)).m.k]];
      }),
    ),
    // "8 of 12 months had too few jobs": those eight are dark, and the line that joins them all is not.
    lim0 = limitOf(g),
    those = tells?.side && lim0 ? all.filter((m) => m.v !== null && SIDES[tells.side!](m.v, lim0)) : [],
    few = those.length && those.length < all.filter((m) => m.v !== null).length ? new Set(those.map((m) => m.k)) : null,
    column = namedAt(g),
    // How far a line moved up to its end is told beside its name, where no other line's number stands.
    stepAt = new Map((column ? [] : (tells?.moves ?? [])).flatMap((q) => (last[q.b.row]?.k === q.b.k ? [[q.b.row, q] as const] : []))),
    farOf = (q: { text: string; say: string }): string => `${q.text} ${q.say}`.trim(),
    // Two of them are told at one size: beside a large one a small one would look the less important.
    stepSize = s.phone ? 21 : 24,
    loud = [...stepAt.values()].every((q) => s.m(farOf(q), stepSize, "f") <= most),
    // Beside the student's own graph, lines that cross have looks of their own, so that each can be followed.
    looks = frameOf(g) ? crossing(g, all, column?.way) : null,
    named0 = column ? tagsOf(s, g, column.way, column.rows, all, false, looks ?? undefined) : [],
    tags = list.flatMap((name, r) => {
      const m = last[r];
      if (!m || (mids.length && list.length < 2)) return [];
      const b = dark.includes(r),
        end = atEnd(r),
        step = stepAt.get(r),
        far = step ? farOf(step) : "",
        text: Line[] = [
          ...(list.length > 1 ? fitRows(s, name, most, b ? "b" : "r", 3).map((t): Line => ({ text: t, weight: b ? "b" : "r", row: true })) : []),
          ...(mids.length
            ? end
              ? [
                  {
                    text: midSaid(g, end),
                    weight: b ? ("f" as const) : ("r" as const),
                    ...(b ? { size: s.phone ? 21 : 24 } : { tone: "muted" as const }),
                  },
                  ...(b && mids.length < 3 ? [{ text: midBeside(g) }] : []),
                ]
              : []
            : [
                ...(!step
                  ? []
                  : loud
                    ? [{ text: far, weight: "f" as const, size: stepSize }]
                    : fitRows(s, far, most, "b", 3).map((t): Line => ({ text: t, weight: "b" }))),
                {
                  text: said(g, m),
                  weight: focus.get(r) === m.k ? ("f" as const) : first.has(m.k) ? ("b" as const) : ("r" as const),
                  ...(focus.get(r) === m.k ? { size: s.phone ? 21 : 24 } : first.has(m.k) ? {} : { tone: "muted" as const }),
                },
              ]),
        ];
      return [{ r, m, text, size: s.size(text) }];
    }),
    // How far apart two lines end stands in the column of names, between the two.
    endGaps =
      column || !s.words
        ? []
        : (tells?.gaps ?? [])
            .filter((q) => [q.a, q.b].every((m) => last[m.row]?.k === m.k))
            .map((q) => {
              const text: Line[] = [{ text: q.text, weight: "b" }];
              return { q, text, size: s.size(text) };
            }),
    margin = !s.words ? 6 : column ? tagRoom(named0) : Math.max(0, ...[...tags, ...endGaps].map((t) => t.size.w)) + 14,
    theirs = frameOf(g);
  let right = s.w - margin;

  // A large number over a line's highest reading needs room of its own.
  const reachUp = side.hi - side.lo || 1,
    high = (m: One): boolean => m.v !== null && (side.hi - m.v) / reachUp < 0.09,
    roof = s.words && [...focus].some(([r, k]) => last[r]?.k !== k && high(all.find((m) => m.k === k)!)) ? 20 : 0;
  const title = g.name("v"),
    top = nameRoom(s, title) + s.head + roof,
    from = left + (s.words ? 12 : 4);
  // Beside the student's own graph the plot has the proportions theirs has.
  const sheet = !s.phone && !s.tall;
  if (theirs && sheet) right = Math.min(right, from + 6 + 470 * theirs.wide);
  const tall = s.tall
      ? s.tall - top - (s.words ? 40 : 8)
      : theirs && sheet
        ? (right - 6 - from) / theirs.wide
        : Math.max(
            s.phone ? 250 : 330,
            [...tags, ...endGaps].reduce((a, t) => a + t.size.h + 6, 0),
          ),
    foot = top + tall,
    y = scale(side.lo, side.hi, foot, top, isLog(g) && side.lo > 0);
  // Names that can't stand at the ends stand beside their lines, where each has room round it, and only then in a column with a pointer to every line.
  const beside0 =
    column && !["order", "ends"].includes(column.way.way) && !theirs && s.words
      ? inPlot(s, g, all, column.rows, { left, from, top, foot, y, first, tells })
      : null;
  if (beside0) right = beside0.right;
  const apart = beside0 ? null : column,
    named = beside0 ? [] : named0,
    { x, ticks: T } = footScale(g, from, right - 6, s.phone);
  leftAxis(s, y, side.ticks, left, right, title, 0, { grid: true });
  s.h = !s.words
    ? (s.tall ?? foot + 8)
    : g.col("at")?.levels
      ? footNames(s, x, T, foot, left, right, g.name("at"), (g.r.set?.darkAt as string[] | undefined) ?? [])
      : footAxis(s, x, theirs ? T : withNamed(g, T), foot, left, right, g.name("at"), {});
  logSaid(s, g);
  if (!isLog(g)) cutSaid(s, g, side, side.ticks, "The upright scale");

  /* The limit first, so that the lines lie over it. */
  const lim = limitOf(g),
    across: [number, number][][] = [];
  if (lim) {
    if (lim.on === "values" && lim.low !== lim.high) hatch(s, left, right, y(lim.high), y(lim.low));
    const at = lim.on === "values" ? [y(lim.low), y(lim.high)] : [x(lim.low), x(lim.high)];
    for (const p of new Set(at)) {
      s.line("guides", lim.on === "values" ? `M${r1(left)} ${r1(p)}H${r1(right)}` : `M${r1(p)} ${r1(top)}V${r1(foot)}`, "gx-guide");
      across.push(
        lim.on === "values"
          ? [
              [left, p],
              [right, p],
            ]
          : [
              [p, top],
              [p, foot],
            ],
      );
      if (lim.on === "values") s.room.line([left, p], [right, p], 1, true);
      else s.room.line([p, top], [p, foot], 1, true);
    }
  }

  const X = g.val("at"),
    of = g.col("name")?.v ?? [],
    r0 = s.phone ? 1.6 : 1.9;
  // Tokens given in whole numbers lie on one another, and each line's own stand beside the other's.
  const pile = readings.length ? crowd(g) : null,
    wide1 = (right - from) / Math.max(1, stepValues(g).length),
    rm = Math.min(s.phone ? 4 : 5, (wide1 * 0.42) / Math.max(1, list.length)),
    beside1 = (k: number): number => (pile && rm > 1.6 ? (k - (list.length - 1) / 2) * (rm * 2 + 0.6) : 0);
  for (const [k] of list.entries())
    if (pile && rm > 1.6)
      crowded(
        s,
        dark.includes(k) ? "strong" : "soft",
        all.flatMap((m) =>
          m.row !== k || m.at === null
            ? []
            : [...new Set(m.from.flatMap((i) => (g.val("v")[i] === null ? [] : [g.val("v")[i]!])))].map((v) => ({
                x: x(m.at!) + beside1(k),
                y: y(v),
                n: pile.n.get(crowdKey(k, m.at, v)) ?? 1,
              })),
        ),
        pile.most,
        rm,
        r0,
      );
    else
      faint(
        s,
        dark.includes(k) ? "strong" : "soft",
        readings.filter((q) => (of[q.i] ?? 0) === k && X[q.i] !== null).map((q): [number, number] => [x(X[q.i]!), y(q.v)]),
        r0,
      );

  /* The dark lines are drawn last, over the others. */
  const pts: At[] = [],
    plainLines = new Set<number>();
  for (const k of [...list.keys()].sort((a, b) => Number(dark.includes(a)) - Number(dark.includes(b)))) {
    const own = along(g, all, k),
      tone = dark.includes(k) && !few ? "strong" : "soft",
      layer = tone === "strong" ? "finding" : "groups",
      at = own.map((m) => (m.v === null ? null : ({ m, x: x(m.at!), y: y(m.v) } as At))),
      d = at.map((p, i) => (p ? `${at[i - 1] ? "L" : "M"}${r1(p.x)} ${r1(p.y)}` : "")).join(""),
      real = at.filter((p): p is At => !!p);
    const lk = looks?.get(k);
    s.add(
      layer,
      lk
        ? stroked(lk, tone === "strong" ? 2.6 : 2, d)
        : `<path class="gx-l gx-fine gx-s-${tone}" style="--w:${mids.length ? 1.3 : tone === "strong" ? 2.6 : 2}px;stroke-linecap:round" d="${d}"/>`,
    );
    real.forEach((p, i) => {
      if (i && at[at.indexOf(p) - 1]) s.room.line([real[i - 1]!.x, real[i - 1]!.y], [p.x, p.y], 2);
    });
    // Each reading is seen while they stand apart. After that the line is enough, with a dot where it ends.
    // Beside the student's own graph a line has marks where theirs has them.
    const marked = g.r.set?.marked as boolean | undefined,
      each =
        real.length <= 1 || (marked === undefined ? (right - left) / real.length > (s.phone ? 12 : 16) : marked && (right - left) / real.length > 5),
      dots = real.filter((p, i) => each || (marked === undefined && i === real.length - 1) || (!at[at.indexOf(p) - 1] && !at[at.indexOf(p) + 1]));
    const spots1 = dots.map((p): [number, number] => [p.x, p.y]);
    if (few)
      for (const on of [false, true])
        s.marks(
          on ? "finding" : layer,
          on ? "strong" : "soft",
          dots.filter((p) => few.has(p.m.k) === on).map((p): [number, number] => [p.x, p.y]),
          s.phone ? 3.6 : 4.2,
          { halo: true },
        );
    else if (lk) stamped(s, layer, lk.tone, lk.sign, spots1, (s.phone ? 3 : 3.4) * (lk.sign === "disc" ? 1 : 1.2));
    else s.marks(layer, tone, spots1, s.phone ? 3 : 3.4, { halo: true });
    if (!each) plainLines.add(k);
    for (const p of dots) s.room.dot(p.x, p.y);
    pts.push(...real);
  }

  /* The averages lie level over the readings they are averages of, the thickest lines there are. */
  for (const q of mids) {
    const h = y(q.v),
      [a, b] = [Math.max(left + 2, x(q.from) - 5), Math.min(right, x(q.to) + 5)];
    fine(s, "finding", dark.includes(q.row) ? "strong" : "soft", `M${r1(a)} ${r1(h)}H${r1(b)}`, s.phone || s.tall ? 3 : 3.8);
    s.room.line([a, h], [b, h], 4);
  }

  /* Each name stands at the height its line ends, moved only as far as the next name needs. */
  if (apart && s.words)
    nameLines(
      s,
      g,
      named.map((t) => (t.look && plainLines.has(t.r) ? { ...t, look: { ...t.look, bare: true } } : t)),
      apart.way,
      { L: from, R: right - 6, top, F: foot, at: (m) => [x(m.at!), y(m.v!)] },
    );
  for (const t of beside0?.tags ?? []) s.write(dark.includes(t.row) ? "finding" : "groups", t.text, t.x, t.y, "start", { halo: true });
  // A line that stops well before the edge, such as the lessons before a change, has its name beside its own end: a pointer from there would run through the rest.
  const early = (t: (typeof tags)[number]): boolean => {
    const end: [number, number] = [x(t.m.at!), y(t.m.v!)],
      level = atEnd(t.r);
    if (!s.words || theirs || list.length < 2 || end[0] > right - Math.max(56, (right - from) * 0.16)) return false;
    const spots: [number, number][] = [
        end,
        ...(level ? [0.5, 0.25, 0.75].map((k): [number, number] => [x(level.from) + (end[0] - x(level.from)) * k, y(level.v)]) : []),
      ],
      others = pts.filter((p) => p.m.row !== t.r).map((p): [number, number] => [p.x, p.y]);
    return spots.some(
      ([a, b]) =>
        !!s.callout(
          dark.includes(t.r) ? "finding" : "groups",
          [t.text],
          { x: a, y: b, r: 4 },
          { x: left + 2, y: top - 4, w: right - left - 4, h: foot - top + 2 },
          {
            far: 30,
            prefer: [1, 0],
            others,
            nearest: true,
            only: true,
          },
        ),
    );
  };
  const spots = [
    ...(column ? [] : tags.filter((t) => !early(t))).map((t) => {
      // A name with the number of an average belongs to the average's own line, and not to the reading its row happens to end on.
      const level = atEnd(t.r),
        h = y(level ? level.v : t.m.v!);
      return {
        text: t.text,
        size: t.size,
        layer: dark.includes(t.r) ? ("finding" as const) : ("groups" as const),
        end: [level ? Math.min(right, x(level.to) + 5) : x(t.m.at!), h],
        from: level ? 2 : 6,
        y: h,
      };
    }),
    ...endGaps.map(({ q, text, size }) => {
      const mid = (y(q.a.v!) + y(q.b.v!)) / 2;
      return { text, size, layer: "finding" as const, end: [x(q.a.at!), mid], from: 2, y: mid };
    }),
  ].sort((a, b) => a.y - b.y);
  spread(spots, top - 6, foot + 8);
  if (s.words)
    for (const { end, layer, ...t } of spots) {
      if (Math.abs(t.y - end[1]!) > 9 || end[0]! < right - 30)
        s.line(layer, `M${r1(end[0]! + t.from)} ${r1(end[1]!)}L${r1(right + 6)} ${r1(t.y)}`, "gx-lead gx-faded");
      s.write(layer, t.text, right + 11, t.y - t.size.h / 2, "start", { halo: true });
    }

  /* What the line starts at, for the dark ones, where there is a clear place for it. */
  const box = { x: left + 2, y: top - 4 - roof, w: right - left - 4, h: foot - top + 2 + roof };
  const box1 = { ...box, w: s.w - box.x },
    named1 = new Set<number>();
  // Each average's number stands on its line, over it or under it, wherever no reading does.
  if (s.words)
    for (const q of [...mids].sort((a, b) => Number(dark.includes(b.row)) - Number(dark.includes(a.row)))) {
      if (!column && atEnd(q.row) === q) continue;
      const b = dark.includes(q.row),
        big = b || mids.length < 3;
      // Two lines that average the same need the number once.
      if (!big && mids.some((o) => o !== q && dark.includes(o.row) && midSaid(g, o) === midSaid(g, q))) continue;
      const [a, z] = [x(q.from), x(q.to)],
        up = mids.some((o) => o !== q && o.from < q.to && o.to > q.from && o.v > q.v) ? 1 : -1,
        own = { ...box1, x: Math.max(box1.x, a - 8), w: Math.min(z + 8, box1.x + box1.w) - Math.max(box1.x, a - 8) },
        say = b && mids.length < 3 ? midBeside(g) : "";
      // In its own part of the picture, from the middle of its stretch outwards, and anywhere near only where that part is full.
      const at = (k: number) => ({ x: a + (z - a) * k, y: y(q.v), r: 3 }),
        along1 = [0.5, 0.28, 0.72, 0.1, 0.9],
        num = midSaid(g, q);
      if (
        [own, box1].some((within) =>
          along1.some((k) =>
            near(s, "finding", big ? say : num, at(k), within, { ...(big ? { big: num } : { bold: true }), far: 34, prefer: [0, up] }),
          ),
        )
      )
        continue;
      // In a tight picture without its word, then smaller, and at last with a pointer from further off.
      for (const [as, far] of [
        ["big", 34],
        ["bold", 34],
        ["bold", 90],
      ] as const)
        if (
          along1.some((k) =>
            near(s, "finding", as === "big" ? "" : num, at(k), box1, { ...(as === "big" ? { big: num } : { bold: true }), far, prefer: [0, up] }),
          )
        )
          break;
    }
  const beside = (p: At): [number, number] => {
    const by = pts.filter((q) => q.m.row === p.m.row && Math.abs(q.x - p.x) > 0.1).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
    return [0, by && by.y < p.y ? 1 : -1];
  };
  // Where a line crosses the limit, and the place below it that the title gives: "\u221238 \u00b0C".
  if (s.words)
    for (const c of tells?.crossed ?? []) {
      const [a, b] = [x(c.at), y(c.v)],
        big = dark.includes(c.row) || tells!.crossed.length === 1;
      s.line("finding", `M${r1(a)} ${r1(b + 5)}V${r1(foot)}`, "gx-guide");
      s.ring("finding", a, b, s.phone ? 4.6 : 5.2);
      s.room.dot(a, b);
      s.room.line([a, b], [a, foot], 1, true);
      const text = placeWords(g, c.text);
      if (!big || !near(s, "finding", "", { x: a, y: b, r: 7 }, box1, { far: 70, prefer: [1, 1], big: text }))
        near(s, "finding", text, { x: a, y: b, r: 7 }, box1, { far: 40, prefer: [1, 1], bold: true });
    }
  // How far a line moved between two of its readings: a level line from the one, and the step to the other with its number.
  for (const { a, b, text, say } of s.words ? (tells?.moves ?? []) : []) {
    const [p, q] = [a, b].map((m) => pts.find((o) => o.m.k === m.k));
    if (!p || !q || named1.has(q.m.k)) continue;
    s.line("finding", `M${r1(p.x + (q.x > p.x ? 5 : -5))} ${r1(p.y)}H${r1(q.x)}V${r1(q.y + (q.y > p.y ? -5 : 5))}`, "gx-guide");
    s.room.line([p.x, p.y], [q.x, p.y], 1, true);
    s.room.line([q.x, p.y], [q.x, q.y], 1, true);
    const at = (t: number) => ({ x: q.x, y: p.y + (q.y - p.y) * t, r: 3 }),
      put = (far: number, big: boolean): boolean =>
        [0.5, 0.3, 0.7].some((t) =>
          near(s, "finding", say, at(t), box1, { far, prefer: [q.x > (left + right) / 2 ? -1 : 1, 0], ...(big ? { big: text } : { bold: true }) }),
        );
    if (stepAt.get(b.row)?.b !== b && !put(90, true)) near(s, "finding", `${text} ${say}`.trim(), at(0.5), box1, { far: 90, bold: true });
    for (const m of [p, q])
      if (last[m.m.row]?.k !== m.m.k || column) {
        if (near(s, "finding", said(g, m.m), { ...m, r: 4 }, box1, { far: 20, prefer: beside(m) })) named1.add(m.m.k);
      } else named1.add(m.m.k);
  }
  // How far apart two lines are at one place, between the two readings: its own words first, and the two readings where there is room left.
  const between = (s.words ? (tells?.gaps ?? []) : []).flatMap((gap) => {
    const [p, q] = [gap.a, gap.b].map((m) => pts.find((o) => o.m.k === m.k));
    return p && q ? [{ gap, hi: p.y < q.y ? p : q, lo: p.y < q.y ? q : p }] : [];
  });
  for (const { hi, lo } of between) {
    s.line("finding", `M${r1(hi.x)} ${r1(hi.y + 5)}V${r1(lo.y - 5)}`, "gx-guide");
    s.room.line([hi.x, hi.y], [hi.x, lo.y], 1, true);
  }
  for (const [k, { gap, hi, lo }] of between.entries()) {
    if (endGaps.some((q) => q.q === gap)) continue;
    const at = (t: number) => ({ x: hi.x, y: hi.y + (lo.y - hi.y) * t, r: 3 }),
      put = (far: number, big: boolean) =>
        [0.5, 0.3, 0.7].some((t) =>
          near(s, "finding", big ? "" : gap.text, at(t), box1, { far, prefer: [1, 0], ...(big ? { big: gap.text } : { bold: true }) }),
        );
    if ((!k && put(90, true)) || put(60, false)) continue;
    // With no room beside the two readings, it stands between their two names.
    const line: Line = { text: gap.share ? gap.text : `${gap.text} apart`, weight: "b" },
      { w, h } = s.size([line]),
      y1 = (hi.y + lo.y) / 2 - h / 2;
    if ([hi, lo].every((m) => named.some((t) => t.m.k === m.m.k)) && right + 11 + w <= s.w && s.room.free({ x: right + 11, y: y1, w, h }, 2)) {
      s.write("finding", [line], right + 11, y1, "start", { halo: true });
      continue;
    }
    // Where names stand in a column there, it goes under the lowest of them or over the highest, with a pointer of its own.
    const said1 = right + 11 + w <= s.w ? line : { ...line, text: gap.text },
      size = s.size([said1]),
      down = Array.from({ length: 60 }, (_, i) => (hi.y + lo.y) / 2 - size.h / 2 + i * 4).filter((v) => v + size.h <= foot + 4),
      up = Array.from({ length: 60 }, (_, i) => (hi.y + lo.y) / 2 - size.h / 2 - i * 4).filter((v) => v >= top - 6),
      spot =
        hi.x > right - 30 && right + 11 + size.w <= s.w
          ? [...down, ...up].find((v) => s.room.free({ x: right + 9, y: v, w: size.w + 2, h: size.h }, 4))
          : undefined;
    if (spot === undefined) continue;
    s.line("finding", `M${r1(hi.x + 2)} ${r1((hi.y + lo.y) / 2)}L${r1(right + 6)} ${r1(spot + size.h / 2)}`, "gx-lead gx-faded");
    s.write("finding", [said1], right + 11, spot, "start", { halo: true });
  }
  for (const { hi, lo } of between)
    for (const m of [hi, lo])
      if (
        !named.some((t) => t.m.k === m.m.k) &&
        (column || last[m.m.row]?.k !== m.m.k) &&
        near(s, "finding", said(g, m.m), { ...m, r: 4 }, box1, { far: 26, prefer: [0, m === hi ? -1 : 1] })
      )
        named1.add(m.m.k);
  // What the title speaks of stands at its own mark before any other number finds a place, and the one to see first is large.
  for (const p of [...pts].sort((a, b) => Number(focus.get(b.m.row) === b.m.k) - Number(focus.get(a.m.row) === a.m.k)))
    if (s.words && first.has(p.m.k) && !named.some((t) => t.m.k === p.m.k)) {
      if (!column && last[p.m.row]?.k === p.m.k) {
        named1.add(p.m.k);
        continue;
      }
      const o = { far: 26, prefer: beside(p) };
      if (
        (focus.get(p.m.row) === p.m.k && near(s, "finding", "", { ...p, r: 4 }, box1, { ...o, big: said(g, p.m) })) ||
        near(s, "finding", said(g, p.m), { ...p, r: 4 }, box1, { ...o, bold: true }) ||
        // The title's own number is worth a pointer from further off.
        (tied.has(p.m.k) && near(s, "finding", said(g, p.m), { ...p, r: 4 }, box1, { ...o, far: 90, bold: true }))
      )
        named1.add(p.m.k);
    }
  // The other places the finding is about, and what a line that changed began at.
  const told = (g.r.set?.darkAt as string[] | undefined) ?? [];
  for (const p of pts) {
    if (named1.has(p.m.k) || mids.length || !dark.includes(p.m.row) || named.some((t) => t.m.k === p.m.k) || last[p.m.row]?.at === p.m.at) continue;
    const spoken = tells!.marks.filter((q) => q.m.row === p.m.row).length,
      began = (bare || (spoken === 1 && turned && first.has(last[p.m.row]?.k ?? -1))) && !told.length && pts.find((q) => q.m.row === p.m.row) === p;
    if (told.includes(place(g, p.m.at)) || began) near(s, "finding", said(g, p.m), { ...p, r: 4 }, box, { bold: true, far: 14, prefer: beside(p) });
  }
  // A dark line that is named somewhere else still says where it ended, unless the title speaks of other readings of it.
  if (column && s.words && !mids.length)
    for (const k of dark) {
      const p = pts.filter((q) => q.m.row === k).at(-1);
      if (
        p &&
        !named1.has(p.m.k) &&
        !first.size &&
        !tells?.gaps &&
        !tells?.moves &&
        !named.some((t) => t.m.k === p.m.k && column.way.way !== "order")
      )
        near(s, "finding", said(g, p.m), { ...p, r: 4 }, { ...box, w: s.w - box.x }, { bold: bare, far: 14, prefer: [1, 0] });
    }
  if (lim) {
    limitName(s, g, { x, y, left, right, top, foot });
    // Two limits have a band between them, and their name under the picture says so.
    if (lim.low !== lim.high) s.below.forEach((t, k) => (s.below[k] = t.replace(/\(the line across\)$/, "(the band with slanting lines)")));
  }
  const n = noted(g, all);
  if (n && s.words) {
    const at = n.reading !== undefined ? { x: x(X[n.reading]!) + beside1(n.m.row), y: y(g.val("v")[n.reading]!) } : { x: x(n.m.at!), y: y(n.m.v!) };
    noteAt(s, g, { ...at, r: 5 }, box, 110, s.phone ? 120 : 170);
  }
  const at1 = new Map(pts.map((p, i) => [p.m.k, i]));
  s.shown = {
    frame: [from, top, right - 6, foot],
    sheet,
    words: !!s.words,
    lying: false,
    along: axisKind(g),
    up: isLog(g) && side.lo > 0 ? "tens" : "numbers",
    ends: { up: [side.lo, side.hi], ...(g.col("at")?.levels ? {} : { along: [x.back(from), x.back(right - 6)] }) },
    places: (g.col("at")?.levels ?? []).map((name, k) => ({ name, at: x(k), written: false })),
    sets: list.map((name, r) => ({ name, drawn: plainLines.has(r) ? "line" : "line with marks" })),
    marks: pts.map((p) => ({ set: p.m.row, at: g.col("at")?.levels ? place(g, p.m.at) : p.m.at!, part: "v", x: p.x, y: p.y })),
    joins: list.flatMap((_, r) => {
      const own = along(g, all, r);
      return own.flatMap((m, i): [number, number][] => {
        const [a, b] = [at1.get(own[i - 1]?.k ?? -1), at1.get(m.k)];
        return a !== undefined && b !== undefined ? [[a, b]] : [];
      });
    }),
    bars: [],
    guides: across,
    ...(readings.length ? { behind: readings.flatMap((q) => (X[q.i] === null ? [] : [{ x: x(X[q.i]!), y: y(q.v) }])) } : {}),
    ...(s.words ? { titles: { along: g.name("at"), up: title } } : {}),
  };
  return [
    ...pts.map((p): Mark => ({ x: p.x, y: p.y, k: p.m.k, shade: (few ? few.has(p.m.k) : dark.includes(p.m.row)) ? "strong" : "soft" })),
    ...mids.map((q, i): Mark => ({ x: (x(q.from) + x(q.to)) / 2, y: y(q.v), k: all.length + i, shade: dark.includes(q.row) ? "strong" : "soft" })),
  ];
}
/** A place as a title's own words give it, with what it counts where it has no unit: "\u221238 \u00b0C", "49 products", "week 11". */
function placeWords(g: Graph, text: string): string {
  const head = g.name("at").split(/[,(:]/)[0]!.trim();
  if (/[^\d.,\s\u2212-]/.test(text) || !head || head.split(/\s+/).length > 2) return text;
  const word = head.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());
  return /[^s]s$/.test(word)
    ? `${text} ${word}`
    : /^(?:week|month|day|year|hour|minute|round|session|lesson|stage|site|step|cycle|run)$/.test(word)
      ? `${word} ${text}`
      : text;
}
/** Looks of their own for the lines, or none where the two shades tell them apart. */
function crossing(g: Graph, all: readonly One[], way: Way | undefined): Map<number, LineLook> | null {
  const { x } = footScale(g, 0, 1, false),
    own = names(g).map((_, r) => along(g, all, r)),
    v = own.flat().flatMap((m) => (m.v === null ? [] : [m.v])),
    side = sideScale(g, v, 5),
    y = scale(side.lo, side.hi, 1, 0, isLog(g) && side.lo > 0),
    looks = lineLooks(
      own.map((ms, r) => ({
        runs: runsFrom(
          ms.map((m) => ({ x: x(m.at!), y: m.v === null ? NaN : y(m.v) })),
          (p, i) => !Number.isNaN(p.y) && ms[i - 1]!.v !== null,
        ).filter((run) => !Number.isNaN(run[0]!.y)),
        dark: darkRows(g).includes(r),
        marked: true,
      })),
      way?.way === "order",
    );
  return looks.some((q) => q.dash || q.sign !== "disc" || q.tone === "quiet" || q.tone === "ink") ? new Map(looks.map((q, i) => [i, q])) : null;
}
/** What the scale along the bottom goes by. */
export const axisKind = (g: Graph): "names" | "dates" | "tens" | "numbers" =>
  g.col("at")?.levels ? "names" : g.col("at")?.type === "date" ? "dates" : isLog(g, true) && Math.min(...stepValues(g)) > 0 ? "tens" : "numbers";

/** A band between two limits: fine slanting lines, never a block of colour. */
export function hatch(s: Scene, x0: number, x1: number, y0: number, y1: number): void {
  let d = "";
  const h = y1 - y0;
  for (let x = x0 - h; x < x1; x += 9) {
    const a = Math.max(x, x0),
      b = Math.min(x + h, x1);
    if (b > a) d += `M${r1(a)} ${r1(y1 - (a - x))}L${r1(b)} ${r1(y1 - (b - x))}`;
  }
  s.line("ground", d, "gx-grid");
}
/** The limit's name with its number, on the line itself wherever nothing else stands. */
export function limitName(s: Scene, g: Graph, o: { x: Scale; y: Scale; left: number; right: number; top: number; foot: number }): void {
  const lim = limitOf(g)!,
    text = limitSaid(g),
    box = { x: o.left + 2, y: o.top - 2, w: o.right - o.left, h: o.foot - o.top };
  if (!s.words) return;
  if (lim.on === "across") {
    // On a phone the name takes a narrower column beside its line, and stands under the picture where there is none. A line that nobody names says nothing.
    const to = { x: o.x(lim.high), y: o.top + 12, r: 2 };
    const whole = (max: number): boolean => !fitRows(s, text, max, "r", 4).some((r) => r.endsWith("\u2026"));
    if (!near(s, "guides", text, to, box, { far: 40 }) && !(whole(72) && whole(72 * 0.7) && near(s, "guides", text, to, box, { far: 40, max: 72 })))
      under(s, `The upright line: ${text}.`);
    return;
  }
  const y = o.y(lim.high),
    pts = Array.from({ length: 33 }, (_, i): [number, number] => [o.left + 4 + ((o.right - o.left - 8) * i) / 32, y]);
  s.lineName(text, pts, box);
}
/** "Guideline depth, 50 to 60 mm", "27 J transition criterion". A number the name gives already isn't said twice. */
export function limitSaid(g: Graph): string {
  const l = limitOf(g)!;
  // A moment whose day is known says it in its name already.
  if (g.r.set?.limitDay) return l.name.trim();
  // A day has no number to print beside its name.
  if (l.on === "across" && (g.col("at")?.type === "date" || (l.low === l.high && stepValues(g).includes(l.low)))) return l.name.trim();
  if (l.on === "values" && g.col("v")?.type === "date") {
    const show = dateShow([...g.val("v"), l.low, l.high]),
      said = l.low === l.high ? date(l.high, show) : `${date(l.low, show)} to ${date(l.high, show)}`;
    return l.name.trim() ? `${l.name.trim()}, ${said}` : said;
  }
  const dp = Math.max(...[l.low, l.high].map((v) => (String(v).split(".")[1] ?? "").length)),
    as = l.on === "values" ? clockOf(g) : undefined,
    num = (v: number, bare = false) => {
      if (as) return clockText(v, as);
      const year = l.on === "across" ? yearSaid(g, v) : null;
      if (year) return year;
      // "Test frequency, Hz" along the bottom makes it "1,123 Hz".
      const u = l.on === "values" ? String(g.r.set?.unit ?? "") : (/,\s([^\s,]{1,8})$/.exec(g.name("at"))?.[1] ?? "");
      return withUnit(plain(v, dp), bare && !/^[£$€]/.test(u) ? undefined : u || undefined);
    },
    name = l.name.trim();
  if (new RegExp(`(?<![\\d.])${String(l.high).replace(".", "\\.")}(?![\\d.])`).test(name.replace(/(?<=\d),(?=\d{3})/g, ""))) return name;
  const amount = l.low === l.high ? num(l.high) : `${num(l.low, true)} to ${num(l.high)}`;
  return name ? `${name}, ${amount}` : amount;
}

/** Moves names that would touch apart, as little as it takes, and keeps them all between `top` and `foot`. */
export function spread(list: { y: number; size: { h: number } }[], top: number, foot: number, gap = 3): void {
  for (let go = 0; go < 60; go++) {
    let moved = false;
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1]!,
        b = list[i]!,
        over = a.y + a.size.h / 2 + gap - (b.y - b.size.h / 2);
      if (over > 0.3) {
        a.y -= over / 2;
        b.y += over / 2;
        moved = true;
      }
    }
    const first = list[0],
      end = list.at(-1);
    if (first && first.y - first.size.h / 2 < top) {
      first.y = top + first.size.h / 2;
      moved = true;
    }
    if (end && end.y + end.size.h / 2 > foot) {
      end.y = foot - end.size.h / 2;
      moved = true;
    }
    if (!moved) return;
  }
}
