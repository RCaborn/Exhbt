import { fine, fitRows, near, titleOf, under } from "@/lib/graphs/forms/kit";
import { footAxis, leftAxis, leftRoom, nameRoom } from "../plane";
import { r1 } from "../marks";
import { dateTicks, decades, decadeTicks, ownEnds, scale, ticks, withPlaces, type Scale, type Tick } from "../scale";
import type { Graph, Line, Scene } from "../scene";
import { date, dateShow, unit as withUnit } from "../text";
import type { Mark } from "@/lib/graphs/forms/types";
import { clockText, clockTicks } from "@/lib/graphs/clock";
import { PLOT_LIMITS } from "@/lib/graphs/limits";
import { cutSaid, footNames, logSaid } from "./foot";
import { lineLooks, stamped, stroked, type LineLook } from "./line-looks";
import { waysOf, type At as Spot, type Way } from "./line-names";
import { endGroups, paired, together } from "./line-ends";
import type { Box } from "../place";
import { runsFrom, tangles, together as sideBySide } from "@/lib/graphs/tangled";
import { besideLines } from "./line-inside";
import { nameLines, tagRoom, tagsOf, waySaid } from "./line-tags";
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
  quietRows,
  said,
  stepSaid,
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
    // Written only where they are used: a log can have thousands.
    own = () =>
      unitOnce(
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
  if (c?.type === "date") {
    const show = dateShow(c.v ?? []);
    // A dozen years are as few as a dozen weeks, and a line that ends in 2025 says so.
    return { x, ticks: all.length <= (show === "year" ? 13 : 6) ? own() : dateTicks(lo, hi, phone ? 4 : 8, show) };
  }
  // Each reading has its own number under it while there are few of them, so nobody has to guess between two.
  if (c?.levels || (all.length <= 13 && !(log && own().some((t) => t.text.length > 7)))) return { x, ticks: own() };
  // Fourteen times of a day are still times: "16:00", and never "16".
  const as = clockOf(g, true);
  if (as) return { x, ticks: clockTicks(lo, hi, phone ? 5 : 8, as) };
  if (!log) return { x, ticks: ticks(lo, hi, phone ? 5 : 8).map((t) => ({ ...t, text: yearSaid(g, t.v) ?? t.text })) };
  const tens = decadeTicks(...decades(lo, hi)).filter((t) => t.v >= lo * 0.999 && t.v <= hi * 1.001);
  if (tens.length > 1) return { x, ticks: tens };
  const ends = own();
  return { x, ticks: [ends[0]!, ends.at(-1)!] };
}
/** "In 1597", "88 cm down": the places a title names have their own numbers along the bottom, so that a reader can find them there. */
export function withNamed(g: Graph, T: readonly Tick[]): Tick[] {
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
export function namedAt(
  g: Graph,
): { way: Way; rows: number[]; /** Lines that end together, where one name for each such group says it all. */ groups: number[][] | null } | null {
  const all = marksOf(g).filter((m) => m.v !== null && m.at !== null),
    span = spanOf(g),
    quiet = quietRows(g),
    rows = names(g).flatMap((_, r) => (all.some((m) => m.row === r) && r !== span?.low && r !== span?.high && !quiet.has(r) ? [r] : []));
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
  if (try1(2).way === "ends") return null;
  const last = each.map((l, i) => ({ row: rows[i]!, ...l.at(-1)! })),
    late = last.filter((p) => p.x >= LATE),
    // A number the title gives is printed as it is, and never as one of a few.
    told = new Set(midsOf(g).length ? [] : toldOf(g).marks.map((q) => q.m.k)),
    groups =
      midsOf(g).length || frameOf(g) || last.some((p) => p.x < LATE && told.has(p.i))
        ? null
        : endGroups(late, darkRows(g), (a, b) => paired(names(g)[a]!, names(g)[b]!)),
    by = new Map(all.map((m) => [m.k, m])),
    end = (r: number): One => by.get(last.find((p) => p.row === r)!.i)!;
  const way = try1(1);
  return {
    way,
    rows,
    groups:
      way.way !== "ends" &&
      groups?.every(
        (l) =>
          (!l.some((r) => told.has(end(r).k)) || new Set(l.map((r) => said(g, end(r)))).size === 1) &&
          [true, false].every((d) => {
            const own = l.filter((r) => darkRows(g).includes(r) === d);
            return (
              !own.length ||
              together(
                own.map((r) => names(g)[r]!),
                g.name("row"),
              )
            );
          }),
      )
        ? [...groups, ...last.filter((p) => p.x < LATE).map((p) => [p.row])]
        : null,
  };
}
/** From here on along the bottom a line ends at the edge of the plot. */
const LATE = 0.94,
  /** No pointer to a name is longer than this much of the plot. */ LONG = 0.3;
/** What the line under the title says where the names stand in a key: elsewhere each stands at its own line, or has a pointer to it. */
export const namedSaid = (g: Graph): string => {
  const n = namedAt(g),
    at = n?.way;
  return at?.way === "order" && !n!.groups ? waySaid(g, at, at.step === undefined ? "" : stepSaid(g, at.step)) : "";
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

/** `how` is for names that have no place beside their own lines: lines that end together under one name, or a key with a sample of each line. */
export function lines(s: Scene, g: Graph, how?: "groups" | "key"): Mark[] {
  const all = marksOf(g),
    list = names(g),
    // The lowest and the highest that go with an average are a bar behind its line, and no lines of their own.
    span = spanOf(g),
    edges = new Set(span ? [span.low, span.high] : []),
    quiet = quietRows(g),
    // One line by itself is what the finding is about.
    dark = list.length === 1 ? [0] : span ? [span.mid] : darkRows(g),
    readings = pooled(g) ? g.val("v").flatMap((v, i) => (v === null ? [] : [{ i, v }])) : [],
    side = sideScale(g, [...all.flatMap((m) => (m.v === null ? [] : [m.v])), ...readings.map((q) => q.v)], s.phone ? 4 : 5),
    left = leftRoom(s, side.ticks);

  /* The names at the ends of the lines, and the room they take. */
  const last = list.map((_, r) =>
      along(g, all, r)
        .filter((m) => m.v !== null && !edges.has(r) && !quiet.has(r))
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
    first = new Set(tells?.marks.filter((q) => !edges.has(q.m.row)).map((q) => q.m.k) ?? []),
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
    at0 = namedAt(g),
    ways = how === "key" && at0 ? { ...at0, way: { ...at0.way, way: "order" as const } } : at0,
    column = how === "groups" ? null : ways,
    groups = how === "groups" ? (at0?.groups ?? null) : null,
    // How far a line moved up to its end is told beside its name, where no other line's number stands.
    stepAt = new Map((column ? [] : (tells?.moves ?? [])).flatMap((q) => (last[q.b.row]?.k === q.b.k ? [[q.b.row, q] as const] : []))),
    farOf = (q: { text: string; say: string }): string => `${q.say} ${q.text}`.trim(),
    // Two of them are told at one size: beside a large one a small one would look the less important.
    stepSize = s.phone ? 21 : 24,
    loud = [...stepAt.values()].every((q) => s.m(farOf(q), stepSize, "f") <= most),
    // Beside the student's own graph, lines that cross have looks of their own, so that each can be followed, and in a key every line has one.
    looks = frameOf(g) || column?.way.way === "order" ? crossing(g, all, column?.way) : null,
    // Whoever has no look has at least a break of its own, where it would be taken for another in its shade. Lines that share one name at their end are told apart by nobody.
    broken =
      looks || few
        ? null
        : brokenOf(
            g,
            all,
            [...list.keys()].filter((r) => !quiet.has(r) && !groups?.some((l) => l.length > 1 && l.includes(r))),
          ),
    named0 = column ? tagsOf(s, g, column.way, column.rows, all, false, looks ?? undefined) : [],
    tags = list.flatMap((name, r): { r: number; m: One; of: number[]; text: Line[]; size: { w: number; h: number } }[] => {
      const m = last[r];
      if (!m || (mids.length && list.length < 2)) return [];
      const shared = groups?.find((l) => l.length > 1 && l.includes(r));
      if (shared) {
        if (shared[0] !== r) return [];
        const text = groupSaid(
          s,
          g,
          shared.map((q) => last[q]!),
          { dark, first, most },
        );
        return [{ r: shared.find((q) => dark.includes(q)) ?? r, m, of: shared, text, size: s.size(text) }];
      }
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
      return [{ r, m, of: [r], text, size: s.size(text) }];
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
  else if (column && !theirs && !how && s.words) {
    if (column.groups) return lines(s, g, "groups");
    if (column.way.way !== "order" && Math.min(...column.way.at.map((p) => p.x)) < 1 - LONG) return lines(s, g, "key");
  }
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

  if (span) under(s, `Each bar behind the line runs from the ${soft(list[span.low]!)} to the ${soft(list[span.high]!)}.`);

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
    // The readings of the faint lines: each can be pressed, and none has words beside it.
    pale: At[] = [],
    // Marks on one line and none on the other would look like two kinds of thing.
    most1 = Math.max(...list.map((_, r) => (quiet.has(r) ? 0 : along(g, all, r).filter((m) => m.v !== null).length))),
    plainLines = new Set<number>();
  if (span)
    for (const { at, lo, hi } of span.bars) {
      const [a, b, c] = [x(at), y(hi.v!), y(lo.v!)],
        w = Math.max(2, Math.min(s.phone ? 5 : 8, ((right - from) / span.bars.length) * 0.42));
      s.add("groups", `<path class="gx-l gx-fine gx-s-soft gx-faded" style="--w:${r1(w)}px" d="M${r1(a)} ${r1(b)}V${r1(c)}"/>`);
      s.room.line([a, b], [a, c], w);
    }
  for (const k of quiet) {
    const own = along(g, all, k).map((m) => (m.v === null ? null : { m, x: x(m.at!), y: y(m.v) }));
    s.add(
      "groups",
      `<path class="gx-l gx-fine gx-s-soft gx-faded" style="--w:1.3px;stroke-linecap:round" d="${own.map((p, i) => (p ? `${own[i - 1] ? "L" : "M"}${r1(p.x)} ${r1(p.y)}` : "")).join("")}"/>`,
    );
    // A reading with a gap on either side would show nothing.
    const alone = own.flatMap((p, i): [number, number][] => (p && !own[i - 1] && !own[i + 1] ? [[p.x, p.y]] : []));
    if (alone.length) faint(s, "soft", alone, 1.8);
    own.forEach((p, i) => p && own[i - 1] && s.room.line([own[i - 1]!.x, own[i - 1]!.y], [p.x, p.y], 1, true));
    pale.push(...own.filter((p): p is At => !!p));
  }
  for (const k of [...list.keys()]
    .filter((r) => !edges.has(r) && !quiet.has(r))
    .sort((a, b) => Number(dark.includes(a)) - Number(dark.includes(b)))) {
    const own = along(g, all, k),
      tone = dark.includes(k) && !few ? "strong" : "soft",
      layer = tone === "strong" ? "finding" : "groups",
      at = own.map((m) => (m.v === null ? null : ({ m, x: x(m.at!), y: y(m.v) } as At))),
      parts = unbroken(at),
      d = parts
        .map((part) =>
          slim(part, 0.5)
            .map((p, i) => `${i ? "L" : "M"}${r1(p.x)} ${r1(p.y)}`)
            .join(""),
        )
        .join(""),
      real = at.filter((p): p is At => !!p),
      // Whether each of them has a reading straight before it, and one straight after.
      before = at.flatMap((p, i) => (p ? [!!at[i - 1]] : [])),
      after = at.flatMap((p, i) => (p ? [!!at[i + 1]] : []));
    const lk = looks?.get(k);
    s.add(
      layer,
      lk
        ? stroked(lk, tone === "strong" ? 2.6 : 2, d)
        : broken?.get(k)
          ? stroked({ tone, dash: broken.get(k)! }, mids.length ? 1.3 : tone === "strong" ? 2.6 : 2, d)
          : `<path class="gx-l gx-fine gx-s-${tone}" style="--w:${mids.length ? 1.3 : tone === "strong" ? 2.6 : 2}px;stroke-linecap:round" d="${d}"/>`,
    );
    for (const part of parts) slim(part, 2).forEach((p, i, l) => i && s.room.line([l[i - 1]!.x, l[i - 1]!.y], [p.x, p.y], 2));
    // Each reading is seen while they stand apart. After that the line is enough, with a dot where it ends.
    // Beside the student's own graph a line has marks where theirs has them.
    const marked = g.r.set?.marked as boolean | undefined,
      each = real.length <= 1 || (marked === undefined ? (right - left) / most1 > (s.phone ? 12 : 16) : marked && (right - left) / real.length > 5),
      dots = real.filter((p, i) => each || (marked === undefined && i === real.length - 1) || (!before[i] && !after[i]));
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
    else {
      const R = s.phone ? 3 : 3.4,
        // Under a dark mark at the very same place a light one is a little larger, and shows round it.
        under1 =
          tone === "soft" && each
            ? dots.filter((p) => all.some((m) => dark.includes(m.row) && m.v !== null && Math.hypot(x(m.at!) - p.x, y(m.v) - p.y) < 1.6))
            : [];
      s.marks(layer, tone, under1.length ? dots.filter((p) => !under1.includes(p)).map((p): [number, number] => [p.x, p.y]) : spots1, R, {
        halo: true,
      });
      if (under1.length)
        s.marks(
          layer,
          tone,
          under1.map((p): [number, number] => [p.x, p.y]),
          R + 2.8,
          { halo: true },
        );
    }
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
  const early = (t: (typeof tags)[number], inside = false): boolean => {
    const end: [number, number] = [x(t.m.at!), y(t.m.v!)],
      level = atEnd(t.r);
    if (!s.words || theirs || list.length < 2) return false;
    const others = pts.filter((p) => p.m.row !== t.r).map((p): [number, number] => [p.x, p.y]),
      room = { x: left + 2, y: top - 4, w: right - left - 4, h: foot - top + 2 },
      layer = dark.includes(t.r) ? ("finding" as const) : ("groups" as const),
      lone = t.of.length === 1 && !level,
      weight = dark.includes(t.r) ? ("b" as const) : ("r" as const),
      // On one row where two have no room.
      flat: Line[] = [{ text: `${list[t.r]!}\u00a0 ${said(g, t.m)}`, weight, row: true }],
      forms = lone && list[t.r]!.length < 14 ? [t.text, flat] : [t.text],
      // A line that ends on another's mark can't be named there: whose end is it? Its name stands at a place it has to itself.
      met = others.some(([a, b]) => Math.hypot(a - end[0], b - end[1]) < 7);
    // At the last step every line ends, and the names stand in their column.
    if (met ? end[0] > right - 12 : end[0] > right - Math.max(56, (right - from) * 0.16)) return false;
    if (inside) {
      // Nor does a pointer run through other words or lines on its way out to the edge.
      const out: Box = { x: end[0] + 8, y: end[1] - 1, w: right + 4 - end[0] - 8, h: 2 };
      if (!lone || (!met && s.room.free(out, 1))) return false;
      const own = pts.filter((p) => p.m.row === t.r).reverse(),
        name = [most, most * 0.85].map((m) => fitRows(s, list[t.r]!, m, weight, 3).map((q): Line => ({ text: q, weight, row: true })));
      return [12, 40].some((far) =>
        own.some((p) => !!s.callout(layer, name, { x: p.x, y: p.y, r: 4 }, room, { far, prefer: [0, 1], others, nearest: true, only: true })),
      );
    }
    if (lone && met) return false;
    const spots: [number, number][] = [
      end,
      ...(level ? [0.5, 0.25, 0.75].map((k): [number, number] => [x(level.from) + (end[0] - x(level.from)) * k, y(level.v)]) : []),
    ];
    return spots.some(
      ([a, b]) =>
        !!s.callout(layer, forms, { x: a, y: b, r: 4 }, room, {
          far: 30,
          prefer: [1, 0],
          others,
          nearest: true,
          only: true,
        }),
    );
  };
  const spots = [
    ...(column ? [] : tags.filter((t) => !early(t)).filter((t) => !early(t, true))).map((t) => {
      // A name with the number of an average belongs to the average's own line, and not to the reading its row happens to end on.
      const level = atEnd(t.r),
        h = y(level ? level.v : t.m.v!);
      return {
        text: t.text,
        size: t.size,
        layer: dark.includes(t.r) ? ("finding" as const) : ("groups" as const),
        reach: t.of.map((r) => y(last[r]!.v!)),
        end: [level ? Math.min(right, x(level.to) + 5) : x(t.m.at!), h],
        from: level ? 2 : 6,
        y: h + (t.of.length > 1 ? (Math.min(...t.of.map((r) => y(last[r]!.v!))) + Math.max(...t.of.map((r) => y(last[r]!.v!)))) / 2 - h : 0),
      };
    }),
    ...endGaps.map(({ q, text, size }) => {
      const mid = (y(q.a.v!) + y(q.b.v!)) / 2;
      return { text, size, layer: "finding" as const, reach: [] as number[], end: [x(q.a.at!), mid], from: 2, y: mid };
    }),
  ].sort((a, b) => a.y - b.y);
  spread(spots, top - 6, foot + 8);
  if (s.words)
    for (const { end, layer, reach, ...t } of spots) {
      const [hi, lo] = [Math.min(...reach), Math.max(...reach)];
      // Several ends under one name are held together by a small bracket.
      if (reach.length > 1) {
        const x1 = right + 3;
        if (lo - hi > 5) s.line(layer, `M${r1(x1 - 3)} ${r1(hi)}H${r1(x1)}V${r1(lo)}H${r1(x1 - 3)}`, "gx-lead gx-faded");
        if (t.y < hi - 9 || t.y > lo + 9) s.line(layer, `M${r1(x1)} ${r1((hi + lo) / 2)}L${r1(right + 9)} ${r1(t.y)}`, "gx-lead gx-faded");
        s.write(layer, t.text, right + 11, t.y - t.size.h / 2, "start", { halo: true });
        continue;
      }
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
  const starts = (p: At): boolean => p === pts.find((q) => q.m.row === p.m.row),
    // Two lines whose starts the title gives begin close to one another, and two large numbers there would each stand nearer to the other's.
    begun = pts.filter((p) => starts(p) && focus.get(p.m.row) === p.m.k).length;
  // What the title speaks of stands at its own mark before any other number finds a place, and the one to see first is large.
  for (const p of [...pts].sort(
    (a, b) => Number(focus.get(b.m.row) === b.m.k) - Number(focus.get(a.m.row) === a.m.k) || (begun > 1 && starts(a) && starts(b) ? a.y - b.y : 0),
  ))
    if (s.words && first.has(p.m.k) && !named.some((t) => t.m.k === p.m.k)) {
      if (!column && last[p.m.row]?.k === p.m.k) {
        named1.add(p.m.k);
        continue;
      }
      const o = { far: 26, prefer: beside(p) };
      if (
        (focus.get(p.m.row) === p.m.k && !(starts(p) && begun > 1) && near(s, "finding", "", { ...p, r: 4 }, box1, { ...o, big: said(g, p.m) })) ||
        near(s, "finding", said(g, p.m), { ...p, r: 4 }, box1, { ...o, bold: true }) ||
        // The title's own number is worth a pointer from further off, and so is what a line starts at.
        ((tied.has(p.m.k) || starts(p)) && near(s, "finding", said(g, p.m), { ...p, r: 4 }, box1, { ...o, far: 90, bold: true }))
      )
        named1.add(p.m.k);
    }
  // The other places the finding is about, and what a line that changed began at.
  const told = (g.r.set?.darkAt as string[] | undefined) ?? [];
  for (const p of pts) {
    if (named1.has(p.m.k) || mids.length || !dark.includes(p.m.row) || named.some((t) => t.m.k === p.m.k) || last[p.m.row]?.at === p.m.at) continue;
    const spoken = tells!.marks.filter((q) => q.m.row === p.m.row).length,
      began =
        !span &&
        (bare || (spoken === 1 && turned && first.has(last[p.m.row]?.k ?? -1))) &&
        !told.length &&
        pts.find((q) => q.m.row === p.m.row) === p;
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
    // In a gap the pointer ends where nothing else runs, above it if it can, so that it is no pointer at the limit or at another line.
    if (all.find((m) => m.k === n.m.k)?.v === null) {
      const free = (h: number): boolean => {
        const b = { x: at.x - 6, y: h - 12, w: 12, h: 24 };
        return h > top + 8 && h < foot - 8 && s.room.free(b, 2) && s.room.clear(b);
      };
      at.y = [...Array(24).keys(), ...[...Array(24).keys()].map((i) => -i)].map((i) => at.y - i * 5).find(free) ?? at.y;
    }
    noteAt(s, g, { ...at, r: 5 }, box, 110, s.phone ? 120 : 170);
  }
  pts.push(...pale);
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
    sets: list.map((name, r) => ({ name, drawn: plainLines.has(r) || quiet.has(r) ? "line" : "line with marks" })),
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
/** "Lower limit" in the middle of a sentence, and "GDP low" as it is. */
const soft = (t: string): string => t.replace(/^\p{Lu}(?=\p{Ll})/u, (c) => c.toLowerCase());
const EDGE = String.raw`(?:limits?|bounds?|ends?|edges?|value|estimate|confidence|ci|range|case)(?!\s+(?!of\b)\p{L})`,
  LOW = new RegExp(
    String.raw`^(?:lowest|minimum|min)$|\b(?:lower|lowest|low|minimum|min)\s+(?:\d+\s?%\s+)?${EDGE}|\b(?:limits?|range|ci|bounds?),?\s+(?:lower|low|min(?:imum)?)$`,
    "iu",
  ),
  HIGH = new RegExp(
    String.raw`^(?:highest|maximum|max|upper)$|\b(?:upper|highest|high|higher|maximum|max)\s+(?:\d+\s?%\s+)?${EDGE}|\b(?:limits?|range|ci|bounds?),?\s+(?:upper|high|max(?:imum)?)$`,
    "iu",
  ),
  MIDDLE = /\b(?:averages?|means?|medians?|estimates?|estimated|central|typical|best guess|expected)\b/i,
  /** A middle that is a sum by its name, and no kind of thing: "low, average and high" may be three groups of pupils. */ SUM =
    /^(?:the\s+)?(?:mean|median|(?:best |central )?estimate|best guess)$/i;
/**
 * Three lines that are one: an average with the lowest and the highest that go with it, step by step. By their names, and by never crossing: a low, a middle and a
 * high dose are three things, and so are low value, average and high value customers. Null where there is any doubt, and where the finding is about the lowest or the
 * highest itself: then that one is a line.
 */
export function spanOf(g: Graph): { low: number; mid: number; high: number; bars: { at: number; lo: One; hi: One }[] } | null {
  const list = names(g),
    bare = list.some((n) => SUM.test(n.trim()));
  if (list.length !== 3 || frameOf(g) || pooled(g) || midsOf(g).length) return null;
  const low = list.findIndex((n) => LOW.test(n.trim()) || (bare && /^low(?:er)?$/i.test(n.trim()))),
    high = list.findIndex((n) => HIGH.test(n.trim()) || (bare && /^high(?:er)?$/i.test(n.trim()))),
    mid = [0, 1, 2].find((r) => r !== low && r !== high)!;
  if (low < 0 || high < 0 || low === high || !MIDDLE.test(list[mid]!) || darkRows(g).some((r) => r !== mid)) return null;
  const by = [low, mid, high].map((r) => new Map(along(g, marksOf(g), r).flatMap((m) => (m.v === null ? [] : [[m.at!, m] as const])))),
    bars = [...by[0]!.keys()].flatMap((at) => (by[2]!.has(at) ? [{ at, lo: by[0]!.get(at)!, hi: by[2]!.get(at)! }] : []));
  if (!bars.length || by[0]!.size !== bars.length || by[2]!.size !== bars.length) return null;
  return [...by[1]!].every(([at, m]) => !by[0]!.has(at) || (by[0]!.get(at)!.v! <= m.v! && m.v! <= by[2]!.get(at)!.v!))
    ? { low, mid, high, bars }
    : null;
}
/** What stands at the end of several lines that end together: the names of the dark ones, of the others, and their last numbers, one where they share it. */
function groupSaid(s: Scene, g: Graph, ends: readonly One[], o: { dark: readonly number[]; first: ReadonlySet<number>; most: number }): Line[] {
  const of = (d: boolean): Line[] => {
      const own = ends.filter((m) => o.dark.includes(m.row) === d),
        weight = d ? ("b" as const) : ("r" as const);
      return own.length
        ? fitRows(
            s,
            together(
              own.map((m) => names(g)[m.row]!),
              g.name("row"),
            )!,
            o.most,
            weight,
            4,
          ).map((t): Line => ({ text: t, weight, row: true }))
        : [];
    },
    by = [...ends].sort((a, b) => a.v! - b.v!),
    [lo, hi] = [by[0]!, by.at(-1)!],
    amount = said(g, lo) === said(g, hi) ? said(g, hi) : `${said(g, lo, !/^\D?[£$€]/.test(said(g, lo)))} to ${said(g, hi)}`;
  return [
    ...of(true),
    ...of(false),
    {
      text: amount,
      weight: ends.some((m) => o.first.has(m.k)) ? "b" : "r",
      ...(ends.some((m) => o.first.has(m.k)) ? {} : { tone: "muted" as const }),
    },
  ];
}
/** Looks of their own for the lines, or none where the two shades tell them apart. */
function crossing(g: Graph, all: readonly One[], way: Way | undefined): Map<number, LineLook> | null {
  const looks = lineLooks(
    runsOf(g, all).map((runs, r) => ({ runs, dark: darkRows(g).includes(r), marked: true })),
    way?.way === "order",
  );
  return looks.some((q) => q.dash || q.sign !== "disc" || q.tone === "quiet" || q.tone === "ink") ? new Map(looks.map((q, i) => [i, q])) : null;
}
/** Every line's stretches as places on a plot one high and one wide. */
function runsOf(g: Graph, all: readonly One[]): { x: number; y: number }[][][] {
  const { x } = footScale(g, 0, 1, false),
    own = names(g).map((_, r) => along(g, all, r)),
    v = own.flat().flatMap((m) => (m.v === null ? [] : [m.v])),
    side = sideScale(g, v, 5),
    y = scale(side.lo, side.hi, 1, 0, isLog(g) && side.lo > 0);
  return own.map((ms) =>
    runsFrom(
      ms.map((m) => ({ x: x(m.at!), y: m.v === null ? NaN : y(m.v) })),
      (p, i) => !Number.isNaN(p.y) && ms[i - 1]!.v !== null,
    ).filter((run) => !Number.isNaN(run[0]!.y)),
  );
}
/** Past this many of one shade they are the faint ones behind, and nobody follows each. */
const FOLLOWED = 4;
/**
 * Lines of one shade that cross or run beside each other can't be told apart until their names, so all but the first of them are broken, each in its own way. The dark ones and
 * the pale ones are looked at by themselves: a dark and a pale one are told apart already.
 */
function brokenOf(g: Graph, all: readonly One[], rows: readonly number[]): Map<number, LineLook["dash"]> {
  if (rows.length < 2) return new Map();
  const runs = runsOf(g, all),
    dark = darkRows(g),
    out = new Map<number, LineLook["dash"]>();
  for (const l of [rows.filter((r) => dark.includes(r)).sort((a, b) => dark.indexOf(a) - dark.indexOf(b)), rows.filter((r) => !dark.includes(r))])
    if (l.length <= FOLLOWED)
      for (const [i, r] of l.entries()) {
        const met = l.slice(0, i).filter((q) => tangles([runs[q]!, runs[r]!]).length > 0 || sideBySide(runs[q]!, runs[r]!)),
          free = (["", "long", "dots", "mixed"] as const).find((d) => !met.some((q) => (out.get(q) ?? "") === d));
        if (free) out.set(r, free);
      }
  return out;
}
/** What the scale along the bottom goes by. */
export const axisKind = (g: Graph): "names" | "dates" | "tens" | "numbers" =>
  g.col("at")?.levels ? "names" : g.col("at")?.type === "date" ? "dates" : isLog(g, true) && Math.min(...stepValues(g)) > 0 ? "tens" : "numbers";

/** A line in its parts, each without a gap. */
function unbroken<T>(at: readonly (T | null)[]): T[][] {
  const out: T[][] = [];
  at.forEach((p, i) => {
    if (!p) return;
    if (at[i - 1]) out.at(-1)!.push(p);
    else out.push([p]);
  });
  return out;
}
/** Thousands of readings stand many to a point of the screen's width. The first of them, the highest, the lowest and the last draw the same line, in a fraction of the time. */
export function slim<T extends { x: number; y: number }>(line: readonly T[], wide: number): readonly T[] {
  if (line.length <= PLOT_LIMITS.slim) return line;
  const out: T[] = [];
  for (let i = 0, j = 0; i < line.length; i = j) {
    const col = Math.floor(line[i]!.x / wide);
    let [up, down] = [i, i];
    for (j = i; j < line.length && Math.floor(line[j]!.x / wide) === col; j++) {
      if (line[j]!.y < line[up]!.y) up = j;
      if (line[j]!.y > line[down]!.y) down = j;
    }
    out.push(...[...new Set([i, up, down, j - 1])].sort((a, b) => a - b).map((k) => line[k]!));
  }
  return out;
}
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
    const to = { x: o.x(lim.high), y: o.top + 12, r: 2 },
      heights = Array.from({ length: 12 }, (_, k) => o.top + 12 + k * 8).filter((y) => y < (o.top + o.foot) / 2);
    const whole = (max: number): boolean => !fitRows(s, text, max, "r", 4).some((r) => r.endsWith("\u2026"));
    // Beside the line itself and clear of the grid, whose name it would seem to be. With no such place across a line of the grid, and only then with a pointer.
    const forms = [190, 120, 80]
        .map((m) => fitRows(s, text, m, "r", 4).map((t): Line => ({ text: t })))
        .filter((f) => !f.some((l) => l.text.endsWith("\u2026"))),
      by = (level: boolean): boolean =>
        forms.some((f) =>
          heights.some((y) =>
            [to.x + 7, o.x(lim.low) - 7 - s.size(f).w].some((x0, side) => {
              const b = { x: x0, y: y - s.size([f[0]!]).h / 2, ...s.size(f) };
              if (
                b.x < box.x ||
                b.x + b.w > box.x + box.w ||
                b.y + b.h > box.y + box.h ||
                !s.room.free(b, 4) ||
                !s.room.clear(b) ||
                (level && s.room.onGrid(b, 2))
              )
                return false;
              s.write("guides", f, side ? x0 + b.w : x0, b.y, side ? "end" : "start", { halo: true });
              return true;
            }),
          ),
        );
    if (
      !by(true) &&
      !by(false) &&
      !near(s, "guides", text, to, box, { far: 40 }) &&
      !(whole(72) && whole(72 * 0.7) && near(s, "guides", text, to, box, { far: 40, max: 72 }))
    )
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
