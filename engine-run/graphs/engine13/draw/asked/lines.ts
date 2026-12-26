import { fitRows, near, titleOf } from "../../forms/kit";
import { footAxis, leftAxis, leftRoom, nameRoom } from "../plane";
import { r1 } from "../marks";
import { dateTicks, decades, decadeTicks, ownEnds, scale, ticks, type Scale, type Tick } from "../scale";
import type { Graph, Line, Scene } from "../scene";
import { date, dateShow, unit as withUnit } from "../text";
import type { Mark } from "../../forms/types";
import { written } from "../../written";
import { normaliseUnit } from "../../num";
import { clockText } from "../../clock";
import { cutSaid, footNames, logSaid } from "./foot";
import { lineLooks, stamped, stroked, type LineLook } from "./line-looks";
import { waysOf, type At as Spot, type Way } from "./line-names";
import { runsFrom } from "../../tangled";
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
  unitOf,
} from "./marks";

/**
 * One line for each thing compared, along a scale. Straight between its readings and broken at a blank, with its name and its last number at its end. The
 * readings behind an average are small and faint behind it.
 */
type At = { m: One; x: number; y: number };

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
    own = all.map((v) => ({
      v,
      text: short
        ? place(g, v)
            .replace(/(\.\d*?)0+$/, "$1")
            .replace(/\.$/, "")
        : place(g, v),
    }));
  if (c?.type === "date") return { x, ticks: all.length <= 6 ? own : dateTicks(lo, hi, phone ? 4 : 8, dateShow(c.v ?? [])) };
  // Each reading has its own number under it while there are few of them, so nobody has to guess between two.
  if (c?.levels || (all.length <= 13 && !(log && own.some((t) => t.text.length > 7)))) return { x, ticks: own };
  if (!log) return { x, ticks: ticks(lo, hi, phone ? 5 : 8).map((t) => ({ ...t, text: yearSaid(g, t.v) ?? t.text })) };
  const tens = decadeTicks(...decades(lo, hi)).filter((t) => t.v >= lo * 0.999 && t.v <= hi * 1.001);
  return { x, ticks: tens.length > 1 ? tens : [own[0]!, own.at(-1)!] };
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
  /\b(?:r[io]se[sn]?|rising|fell|fall(?:s|en|ing)?|dropp?(?:ed|s|ing)?|gr[eo]w(?:s|n|ing|th)?|gain(?:ed|s)?|lost|los(?:es|ing)|increas\w+|decreas\w+|improv\w+|declin\w+|climb\w*|doubl\w+|halv\w+|tripl\w+|chang\w+|cut|caught up|up|down|from|went|got|became|shrank|recover\w+)\b/i;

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
/** What the line under the title says of where the names stand. */
export const namedSaid = (g: Graph): string => {
  const at = namedAt(g)?.way;
  return waySaid(g, at ?? null, at?.step === undefined ? "" : stepSaid(g, at.step));
};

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
    first = saidInTitle(g, all),
    // Where the title gives a line's peak, that is the number to see, and what the line ended at is a detail.
    peaks = (r: number): boolean => !first.has(last[r]?.k ?? -1) && all.some((m) => m.row === r && first.has(m.k)),
    apart = namedAt(g),
    // Beside the student's own graph, lines that cross have looks of their own, so that each can be followed.
    looks = frameOf(g) ? crossing(g, all, apart?.way) : null,
    named = apart ? tagsOf(s, g, apart.way, apart.rows, all, false, looks ?? undefined) : [],
    tags = list.flatMap((name, r) => {
      const m = last[r];
      if (!m) return [];
      const b = dark.includes(r),
        text: Line[] = [
          ...(list.length > 1 ? fitRows(s, name, most, b ? "b" : "r", 3).map((t): Line => ({ text: t, weight: b ? "b" : "r", row: true })) : []),
          { text: said(g, m), weight: b && !peaks(r) ? "f" : "r", ...(b && !peaks(r) ? { size: s.phone ? 21 : 24 } : { tone: "muted" as const }) },
        ];
      return [{ r, m, text, size: s.size(text) }];
    }),
    margin = !s.words ? 6 : apart ? tagRoom(named) : Math.max(0, ...tags.map((t) => t.size.w)) + 14,
    theirs = frameOf(g);
  let right = s.w - margin;

  const title = g.name("v"),
    top = nameRoom(s, title) + s.head,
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
            tags.reduce((a, t) => a + t.size.h + 6, 0),
          ),
    foot = top + tall,
    y = scale(side.lo, side.hi, foot, top, isLog(g) && side.lo > 0),
    { x, ticks: T } = footScale(g, from, right - 6, s.phone);
  leftAxis(s, y, side.ticks, left, right, title, 0, { grid: true });
  const told = (g.r.set?.darkAt as string[] | undefined) ?? [];
  s.h = !s.words
    ? (s.tall ?? foot + 8)
    : g.col("at")?.levels
      ? footNames(s, x, T, foot, left, right, g.name("at"), told)
      : footAxis(s, x, T, foot, left, right, g.name("at"), {});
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
  for (const [k] of list.entries())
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
      tone = dark.includes(k) ? "strong" : "soft",
      layer = tone === "strong" ? "finding" : "groups",
      at = own.map((m) => (m.v === null ? null : ({ m, x: x(m.at!), y: y(m.v) } as At))),
      d = at.map((p, i) => (p ? `${at[i - 1] ? "L" : "M"}${r1(p.x)} ${r1(p.y)}` : "")).join(""),
      real = at.filter((p): p is At => !!p);
    const lk = looks?.get(k);
    s.add(
      layer,
      lk
        ? stroked(lk, tone === "strong" ? 2.6 : 2, d)
        : `<path class="gx-l gx-fine gx-s-${tone}" style="--w:${tone === "strong" ? 2.6 : 2}px;stroke-linecap:round" d="${d}"/>`,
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
    if (lk) stamped(s, layer, lk.tone, lk.sign, spots1, (s.phone ? 3 : 3.4) * (lk.sign === "disc" ? 1 : 1.2));
    else s.marks(layer, tone, spots1, s.phone ? 3 : 3.4, { halo: true });
    if (!each) plainLines.add(k);
    for (const p of dots) s.room.dot(p.x, p.y);
    pts.push(...real);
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
  const spots = (apart ? [] : tags).map((t) => ({ ...t, y: y(t.m.v!) })).sort((a, b) => a.y - b.y);
  spread(spots, top - 6, foot + 8);
  if (s.words)
    for (const t of spots) {
      const end: [number, number] = [x(t.m.at!), y(t.m.v!)],
        layer = dark.includes(t.r) ? "finding" : "groups";
      if (Math.abs(t.y - end[1]) > 9 || end[0] < right - 30)
        s.line(layer, `M${r1(end[0] + 6)} ${r1(end[1])}L${r1(right + 6)} ${r1(t.y)}`, "gx-lead gx-faded");
      s.write(layer, t.text, right + 11, t.y - t.size.h / 2, "start", { halo: true });
    }

  /* What the line starts at, for the dark ones, where there is a clear place for it. */
  const box = { x: left + 2, y: top - 4, w: right - left - 4, h: foot - top + 2 };
  /* And the places along the bottom that the finding is about: October's peak and December's low. */
  const // A title about a peak has its number at the top of each dark line.
    tops = /\bpeak(?:s|ed|ing)?\b/i.test(titleOf(g)) ? dark.map((k) => pts.filter((p) => p.m.row === k).sort((a, b) => a.y - b.y)[0]) : [];
  const box1 = { ...box, w: s.w - box.x },
    named1 = new Set<number>();
  // A number the title gives stands at its own mark before any other finds a place.
  for (const p of pts)
    if (s.words && first.has(p.m.k) && last[p.m.row]?.k !== p.m.k && !named.some((t) => t.m.k === p.m.k)) {
      const by = pts.filter((q) => q.m.row === p.m.row && Math.abs(q.x - p.x) > 0.1).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
      const o = { far: 26, prefer: [0, by && by.y < p.y ? 1 : -1] as [number, number] },
        large = dark.includes(p.m.row) && peaks(p.m.row) && all.filter((m) => m.row === p.m.row && first.has(m.k)).length === 1;
      if (
        (large && near(s, "finding", "", { ...p, r: 4 }, box1, { ...o, big: said(g, p.m) })) ||
        near(s, "finding", said(g, p.m), { ...p, r: 4 }, box1, { ...o, bold: true })
      )
        named1.add(p.m.k);
    }
  for (const p of pts)
    if (
      !named1.has(p.m.k) &&
      dark.includes(p.m.row) &&
      !named.some((t) => t.m.k === p.m.k) &&
      (told.includes(place(g, p.m.at)) || tops.includes(p)) &&
      last[p.m.row]?.at !== p.m.at
    ) {
      const by = pts.filter((q) => q.m.row === p.m.row && Math.abs(q.x - p.x) > 0.1).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
      near(s, "finding", said(g, p.m), { ...p, r: 4 }, box, { bold: true, far: 14, prefer: [0, by && by.y < p.y ? 1 : -1] });
    }
  for (const k of told.length || tops.length || !CHANGED.test(titleOf(g)) ? [] : dark.length ? dark : list.length === 1 ? [0] : []) {
    const own = pts.filter((p) => p.m.row === k);
    if (own.length < 2 || named1.has(own[0]!.m.k)) continue;
    const up = own[1]!.y < own[0]!.y;
    near(s, "finding", said(g, own[0]!.m), { ...own[0]!, r: 4 }, box, { bold: true, far: 14, prefer: [0, up ? 1 : -1] });
  }
  // A dark line that is named somewhere else still says where it ended.
  if (apart && s.words)
    for (const k of dark) {
      const p = pts.filter((q) => q.m.row === k).at(-1);
      if (p && !named.some((t) => t.m.k === p.m.k && apart.way.way !== "order"))
        near(s, "finding", said(g, p.m), { ...p, r: 4 }, { ...box, w: s.w - box.x }, { bold: true, far: 14, prefer: [1, 0] });
    }
  if (lim) {
    limitName(s, g, { x, y, left, right, top, foot });
    // Two limits have a band between them, and their name under the picture says so.
    if (lim.low !== lim.high) s.below.forEach((t, k) => (s.below[k] = t.replace(/\(the line across\)$/, "(the band with slanting lines)")));
  }
  const n = noted(g, all);
  if (n && s.words) {
    const at = n.reading !== undefined ? { x: x(X[n.reading]!), y: y(g.val("v")[n.reading]!) } : { x: x(n.m.at!), y: y(n.m.v!) };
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
  return pts.map((p) => ({ x: p.x, y: p.y, k: p.m.k, shade: dark.includes(p.m.row) ? "strong" : "soft" }));
}
/** The marks whose own number the title says, on a dark line where one has it. A number that two of them share is nobody's. */
const saidInTitle = (g: Graph, all: readonly One[]): Set<number> => {
  const dark = darkRows(g);
  return new Set(
    written(titleOf(g)).flatMap((w, k, W) => {
      // "At 80 to 96 cm" speaks of centimetres twice, and a reading of 80% is something else.
      const next = W[k + 1],
        unit = w.unit ?? (next && /^\s?(?:to|and|or|-|\u2013)\s?$/.test(titleOf(g).slice(w.end, next.at)) ? next.unit : undefined);
      if (unit && unitOf(g) && normaliseUnit(unit) !== normaliseUnit(unitOf(g)!)) return [];
      const same = all.filter((m) => m.v !== null && (w.dp > 0 || Math.abs(w.v) >= 10) && said(g, m, true) === plain(w.v, w.dp)),
        own = same.filter((m) => dark.includes(m.row)),
        one = own.length ? own : same;
      return one.length === 1 ? [one[0]!.k] : [];
    }),
  );
};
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
    near(s, "guides", text, { x: o.x(lim.high), y: o.top + 12, r: 2 }, box, { far: 40 });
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
      const u = l.on === "values" ? String(g.r.set?.unit ?? "") : "";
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
