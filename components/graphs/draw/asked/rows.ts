import { fine, fitRows } from "@/lib/graphs/forms/kit";
import type { Mark } from "@/lib/graphs/forms/types";
import { r1 } from "../marks";
import { footAxis, nameRoom, nameRows, tickSize } from "../plane";
import { dateTicks, endTicks, ownEnds, scale, type Scale, type Tick } from "../scale";
import type { Graph, Line, Scene, Shade } from "../scene";
import { isAll, isRest } from "@/lib/graphs/asked-numbers";
import { dateShow, number } from "../text";
import {
  darkRows,
  darkSteps,
  downLine,
  faint,
  inPlace,
  leadOf,
  limitOf,
  marksOf,
  midGap,
  midSaid,
  midsOf,
  midWord,
  crowd,
  crowded,
  crowdKey,
  names,
  outOf,
  niceOn,
  noteAt,
  noted,
  partKey,
  pooled,
  said,
  shade,
  shapeOf,
  share,
  show,
  steps,
  ticksOn,
  toldParts,
  toldSteps,
  unitOf,
  type One,
} from "./marks";
import { cutSaid } from "./foot";
import { hatch, limitSaid } from "./lines";
import { rowsSaid } from "./pointed";

/**
 * Everything that is a list of names: one number each, two each, the parts of a whole, or a part of each whole. A name stands to the left of its row, or over it
 * on a phone, and every number is printed at its mark.
 */
type Row = { id: number; name: string; is: One[]; dark: boolean };
/** `band` is the height the row has to itself: its name, its marks and the room for its note. */
type Placed = Row & { y: number; band: [number, number] };
const DASHES = 100;

/** Whether a row is for all the others together, and there are three of them or more. */
const forAll = (rows: readonly { name: string }[], r: { name: string }): boolean => rows.length > 3 && isAll(r.name, rows.length - 1);
/** The rows from the top: in their own order where it means something, and otherwise by size, with "Other" at the foot. */
function rowsOf(g: Graph, all: readonly One[]): Row[] {
  const shape = shapeOf(g),
    parts = shape === "whole" && names(g).length === 1,
    // Rows that are only counted, 27 students of one class, stand without a name.
    list = parts ? steps(g) : g.r.set?.unnamed ? names(g).map(() => "") : names(g),
    dark = parts ? darkSteps(g) : darkRows(g),
    rows = list
      .map((name, id): Row => ({ id, name, is: all.filter((m) => (parts ? m.at === id : m.row === id)), dark: dark.includes(id) }))
      .filter((r) => r.is.some((m) => m.v !== null)),
    at = (r: Row, k: number) => r.is.find((m) => m.at === k)?.v ?? 0,
    lead = leadOf(g),
    size = (r: Row): number =>
      shape === "shares"
        ? (share(g, r.is[0]!) ?? 0)
        : shape === "pairs"
          ? // A row with only one of its numbers went neither up nor down, and stands after the others.
            r.is.some((m) => m.v === null) || r.is.length < 2
            ? -Infinity
            : at(r, 1) - at(r, 0)
          : shape === "sides"
            ? at(r, lead)
            : shape === "whole" && !parts
              ? 0
              : (r.is[0]!.v ?? 0);
  // What was there before stands first.
  if (!parts && rows.length === 2 && rows.filter((r) => /^before\b/i.test(r.name)).length === 1)
    return rows.sort((a) => (/^before\b/i.test(a.name) ? -1 : 1));
  // "Other" stands at the foot, and the row for all of them together after it, where there are three groups or more to be set beside it. One the title speaks of stands at the head.
  const last = (r: Row): number => (forAll(rows, r) ? (r.dark ? -1 : 2) : isRest(r.name) ? 1 : 0);
  return inPlace(g) || g.r.set?.stacked || ((g.r.set?.inOrder || g.col("v")?.type === "date") && !parts)
    ? rows
    : rows.sort((a, b) => last(a) - last(b) || size(b) - size(a) || a.id - b.id);
}

/** A share in words. One that rounds to nought is still there. */
export const percent = (v: number, dp = 0): string =>
  v > 0 && Number(v.toFixed(dp)) === 0 ? `under ${dp ? (0.1 ** dp).toFixed(dp) : 1}%` : `${number(v, dp)}%`;
/** How exactly the shares of several wholes are printed: as the title has them, so that its 63.5% isn't 63% in the picture. */
const partDp = (g: Graph): number =>
  Math.max(
    0,
    ...g.r.facts.flatMap((f) =>
      /^share:/.test(f.key ?? "") && g.r.title.includes(`{${f.id}}`) ? [/\.(\d+)\s*%/.exec(f.text)?.[1]!.length ?? 0] : [],
    ),
  );
/** Whether the shares of every whole add up to a hundred as they are printed. 22, 58, 3, 5, 10 and 3 make 101, and then nothing is said of a hundred. */
export function hundred(g: Graph): boolean {
  return names(g).every((_, row) => {
    const is = marksOf(g).filter((m) => m.row === row && m.v !== null),
      all = is.reduce((a, m) => a + m.v!, 0),
      printed = is.map((m) => (unitOf(g) === "%" ? Number(said(g, m).replace(/[^\d.]/g, "")) : Number(((100 * m.v!) / all).toFixed(partDp(g)))));
    return Math.abs(printed.reduce((a, v) => a + v, 0) - 100) < 1e-6;
  });
}

type Plot = { rows: Placed[]; left: number; right: number; top: number; foot: number; high: number };
/** The names of the rows, over their marks or beside them, and where the marks may start. */
function sided(s: Scene, rows: readonly Row[]): { over: boolean; text: Line[][]; left: number } {
  const named = s.words && rows.some((r) => r.name),
    // Short names such as "P11" stand beside their rows on a phone too.
    over = s.phone && rows.length <= 24 && rows.some((r) => s.m(r.name, s.tag, "b") > 62),
    z = rows.length > 16 ? tickSize(s) - 1 : s.tag,
    most = over ? s.w - 8 : s.phone ? s.w * 0.42 : Math.min(230, s.w * 0.34),
    text = rows.map((r): Line[] =>
      named
        ? fitRows(s, r.name, most, r.dark ? "b" : "r", rows.length > 16 ? 1 : over ? 2 : 3).map((t) => ({
            text: t,
            size: z,
            weight: r.dark ? "b" : "r",
            row: true,
          }))
        : [],
    );
  return { over, text, left: over || !named ? 6 : Math.min(most, Math.max(...text.map((t) => s.size(t).w))) + 14 };
}
/** Names down the side, and where each row's marks stand. `tail` is the room kept on the right for numbers, `head` that over the first row, `gap` what the note needs under its own, `over` what words over the marks of some rows need, and `axis` whether numbers stand under the last row. */
function listed(
  s: Scene,
  g: Graph,
  rows: readonly Row[],
  o: {
    tail: number;
    head: number;
    high: number;
    up?: number;
    gap?: { id: number; h: number } | null;
    over?: { ids: readonly number[]; h: number };
    axis?: boolean;
  },
): Plot {
  const { over, text, left } = sided(s, rows),
    named = text.some((t) => t.length),
    size = text.map((t) => s.size(t)),
    room = s.tall ? (s.tall - o.head - 6) / rows.length : 0;
  let y = o.head;
  const put = rows.map((r, i): Placed => {
    const more = !room && o.over?.ids.includes(r.id) ? o.over.h : 0,
      h1 = over ? size[i]!.h + 4 + o.high : Math.max(size[i]!.h ? size[i]!.h + 8 : 0, o.high),
      h = room || h1 + more,
      mid = over && !room ? y + size[i]!.h + 4 + more + (o.up ?? o.high / 2) : y + (room ? h / 2 : more + (o.up ?? h1 / 2));
    if (named) s.write(r.dark ? "finding" : "groups", text[i]!, 0, over ? y : mid - size[i]!.h / 2, "start");
    const from = y;
    y +=
      h +
      (over && !room ? 8 : 0) +
      (!room && r.id === o.gap?.id && (o.axis || i < rows.length - 1) ? o.gap.h : 0) +
      // The row for all of them together stands apart from its parts.
      (!room && rows[i + 1] && forAll(rows, r) !== forAll(rows, rows[i + 1]!) ? 14 : 0);
    return { ...r, y: mid, band: [from, y] };
  });
  return { rows: put, left, right: s.w - o.tail, top: o.head, foot: y, high: o.high };
}

/** The names of the two shades, each with its mark before it, on one line where they fit and otherwise one under the other. Returns where they end. */
export function shadesNamed(s: Scene, list: { shade: Exclude<Shade, "ink">; name: string }[], y: number): number {
  if (!s.words) return y;
  let x = 0,
    at = y;
  for (const q of list) {
    const lines = fitRows(s, q.name, s.w - 24, "r", 2).map((t, i): Line => ({ text: t, ...(i ? {} : { dot: q.shade }) })),
      w = s.size(lines).w;
    if (x && x + w > s.w - 4) {
      x = 0;
      at += s.tag * 1.5;
    }
    s.write("groups", lines, x, at, "start");
    x += w + 22;
    if (lines.length > 1) {
      x = 0;
      at += s.tag * 1.24 * lines.length;
    }
  }
  return at + (x ? s.tag * 1.5 : 0) + 8;
}

/** The measure over the marks, where the title isn't followed by a scale that says it. */
function measureNamed(s: Scene, g: Graph): number {
  // Parts of several wholes print their shares, and a measure in people or tickets has to say so.
  const shared = shapeOf(g) === "whole" && names(g).length > 1 && !/%|\bshares?\b|\bper ?cent/i.test(g.name("v")),
    // "Wet weight, kg, as % of each road" would leave the reader to choose between the two.
    bare =
      shared && unitOf(g)
        ? g.name("v").replace(new RegExp(`,\\s*${unitOf(g)!.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}(?=\\s*(?:,|$))`, "u"), "")
        : g.name("v"),
    text = g.name("v") && shared ? `${bare}, as % of each ${g.name("row") || "row"}` : g.name("v");
  if (!s.words || !text || (s.tall && s.m(text, tickSize(s), "r") > s.w)) return s.head + 4;
  s.write(
    "ground",
    nameRows(s, text).map((t) => ({ text: t, size: tickSize(s), tone: "muted" as const })),
    0,
    0,
  );
  return nameRoom(s, text) + s.head;
}
/** The scale the lengths are on. From nought wherever a length is read as an amount, and on the measure's own ends where it has them. */
type Reach = {
  lo: number;
  hi: number;
  zero: boolean;
  /** The measure's own ends, "1 to 7". */ own?: true;
  /** Readings above it stand off the scale. */ past?: number;
};
/**
 * One guess of 603 among fifty under 120 presses all the others into a tenth of the picture. The scale stops above the others, and the far one is named where it
 * leaves (offScale). Only a reading may be off the scale, never an average or a limit, and never more than one in thirty.
 */
function farOne(readings: readonly number[], held: readonly number[]): number | null {
  const l = [...readings].sort((a, b) => b - a),
    floor = Math.min(0, l.at(-1) ?? 0);
  if (l.length < 12) return null;
  for (let k = 1; k <= Math.max(1, Math.floor(l.length / 30)); k++) {
    const next = l[k]!;
    if (l[0]! - floor > 2 * (next - floor) && l[k - 1]! - floor > 1.6 * (next - floor) && held.every((v) => v <= next)) return next;
  }
  return null;
}
function amounts(g: Graph, values: readonly number[], readings: readonly number[] = []): Reach {
  // Days have no nought to start from.
  const lim = limitOf(g);
  if (g.col("v")?.type === "date") {
    const all = [...values, ...(lim?.on === "values" ? [lim.low, lim.high] : [])];
    return { lo: Math.min(...all), hi: Math.max(...all), zero: false };
  }
  const held = [...values, ...(lim ? [lim.low, lim.high] : [])],
    past = readings.length ? farOne(readings, held) : null;
  if (past !== null) {
    const e = amounts(g, [...values, ...readings.filter((v) => v <= past)]);
    return e.own ? e : { ...e, hi: niceOn(g, e.lo, e.hi, 5)[1], past };
  }
  const V = [...held, ...readings],
    lo = Math.min(...V),
    hi = Math.max(...V),
    own = ownEnds(g.name("v"), V);
  if (own && own[0] > 0) return { lo: own[0], hi: own[1], zero: false, own: true };
  if (own) return { lo: 0, hi: own[1], zero: true, own: true };
  // Two numbers for each row are read by the gap between them, so a scale of near ones may leave nought out. One number is read by its length, and may not.
  // Nor are readings against a narrow band, 9.8 to 10.2 mm: what counts is on which side of its edges each stands, and from nought nobody could see that.
  const two = ["pairs", "sides"].includes(shapeOf(g)) || (lim?.on === "values" && lim.high > lim.low && lim.high - lim.low < hi / 10);
  if (two && hi < 0 && hi < 0.45 * lo) {
    const [a, b] = niceOn(g, lo, hi + (hi - lo) * 0.08, 5);
    return { lo: a, hi: Math.min(0, b), zero: b >= 0 };
  }
  if (lo < 0) return { lo: lo * 1.05, hi: Math.max(hi * 1.05, 0), zero: true };
  if (two && lo > 0.45 * hi) {
    const [a, b] = niceOn(g, lo - (hi - lo) * 0.08, hi, 5);
    return { lo: Math.max(0, a), hi: b, zero: a <= 0 };
  }
  return { lo: 0, hi, zero: true };
}
/** The numbers or the days along the foot of a list. A rating scale has every step of it. */
const marksAlong = (g: Graph, e: Reach, n: number): Tick[] =>
  e.own ? endTicks([e.lo, e.hi]) : g.col("v")?.type === "date" ? dateTicks(e.lo, e.hi, n, dateShow(g.val("v"))) : ticksOn(g, e.lo, e.hi, n);
const numbersOf = (g: Graph, m: One, b: boolean, s: Scene): Line => ({
  text: said(g, m),
  weight: b ? "b" : "r",
  ...(b ? {} : { tone: "muted" as const }),
  size: s.tag,
});
const wide = (s: Scene, texts: readonly string[], w: "b" | "r" = "b"): number => (s.words ? Math.max(0, ...texts.map((t) => s.m(t, s.tag, w))) : 0);

/** Where a number beside its mark starts, or ends: past the line of nought where it would stand on that, as long as it stays near its mark. Never past a limit: 94% on the far side of the line at 100% would say it was met. The limit's line opens for it. */
function clearOf(at: number, w: number, to: "right" | "left", lines: readonly number[], room: readonly [number, number]): number {
  const on = lines.filter((x) => (to === "right" ? x > at - 9 && x < at + w + 3 : x < at + 9 && x > at - w - 3));
  if (!on.length) return at;
  const past = to === "right" ? Math.max(...on) + 7 : Math.min(...on) - 7;
  // Too far from its own mark it would be nobody's, and the line opens for it instead.
  if (Math.abs(past - at) > 28) return at;
  return to === "right" ? (past + w <= room[1] ? past : at) : past - w >= room[0] ? past : at;
}
/** Where a limit's lines run down through the rows. */
const uprights = (g: Graph, x: Scale): number[] => {
  const lim = limitOf(g);
  return lim ? [x(lim.low), x(lim.high)] : [];
};
/** Whether the number of a pair, written beside its mark, would lie on a limit's line. */
function onLimit(s: Scene, g: Graph, rows: readonly Row[], x: Scale): boolean {
  return (
    !!limitOf(g) &&
    rows.some((r) => {
      const is = r.is.filter((m) => m.v !== null).sort((a, b) => a.v! - b.v!);
      return is.some((m, i) => {
        const at = x(m.v!),
          w = s.size([numbersOf(g, m, m.at === leadOf(g), s)]).w,
          [from, to] = i === is.length - 1 ? [at + 2, at + 12 + w] : [at - 12 - w, at - 2];
        return uprights(g, x).some((v) => v > from && v < to);
      });
    })
  );
}
/** The limit's name over the rows, and its line down through them, open where a number stands. Drawn after the numbers. */
function limitDown(s: Scene, g: Graph, x: Scale, p: Plot, nameAt: number): void {
  const lim = limitOf(g);
  if (!lim) return;
  const a = x(lim.low),
    b = x(lim.high);
  if (a !== b) hatch(s, a, b, p.top, p.foot);
  const lines = s.words ? limitRows(s, g) : [],
    size = s.size(lines);
  // The line starts at its own name, so that a row's name between the two doesn't take it away.
  for (const at of new Set([a, b])) {
    downLine(s, "guides", at, lines.length ? Math.min(p.top - 6, nameAt + size.h + 2) : p.top - 6, p.foot, "gx-guide");
    s.room.line([at, p.top], [at, p.foot], 1, true);
  }
  if (lines.length) s.write("guides", lines, Math.max(0, Math.min((a + b) / 2 - size.w / 2, s.w - size.w - 4)), nameAt, "start");
}
const limitRows = (s: Scene, g: Graph): Line[] => fitRows(s, limitSaid(g), Math.min(260, s.w * 0.7), "r", 2).map((text): Line => ({ text }));
/** The picture is as tall as its lowest words. */
const tallEnough = (s: Scene): void => {
  if (!s.tall) s.h = Math.max(s.h, ...s.room.held.filter((h) => h.kind === "label").map((h) => h.y + h.h + 4));
};
/** The room over the rows for the limit's name. Where the rows have their names over them, the line shows for a moment before the first of those. */
const limitHigh = (s: Scene, g: Graph, rows: readonly Row[]): number =>
  s.words && limitOf(g) ? limitRows(s, g).length * s.tag * 1.24 + (sided(s, rows).over ? 20 : 10) : 0;

/** The room the note takes under its row, where the row below would be in its way. */
function noteGap(s: Scene, g: Graph, rows: readonly Row[]): { id: number; h: number } | null {
  const n = s.words && !s.tall ? noted(g, marksOf(g)) : null,
    i = n ? rows.findIndex((r) => r.is.some((m) => m.k === n.m.k)) : -1;
  if (i < 0 || !n) return null;
  const words = fitRows(s, g.words(g.r.note), s.phone ? 150 : 210, "r", 4);
  return { id: rows[i]!.id, h: words.length * s.tag * 1.24 + 12 };
}
/** Numbers over their marks, in one line of them: each over its own, moved only as far as its neighbours need, and between two edges. */
function overMarks(s: Scene, list: { x: number; line: Line; dark: boolean }[], y: number, from: number, to = s.w - 2): void {
  const put = list.map((q) => ({ ...q, w: s.size([q.line]).w })).sort((a, b) => a.x - b.x),
    at = put.map((q) => q.x - q.w / 2);
  for (let go = 0; go < 40; go++)
    for (let i = 0; i < put.length; i++) {
      const over = i ? at[i - 1]! + put[i - 1]!.w + 8 - at[i]! : 0;
      if (over > 0) {
        at[i - 1]! -= over / 2;
        at[i]! += over / 2;
      }
      at[i] = Math.max(from, Math.min(at[i]!, to - put[i]!.w));
    }
  for (const [i, q] of put.entries()) s.write(q.dark ? "finding" : "groups", [q.line], at[i]!, y, "start", { halo: true });
}

/** The words about one mark, beside it, or nowhere. */
function noteBy(s: Scene, g: Graph, all: readonly One[], at: (m: One, reading?: number) => { x: number; y: number } | null, p: Plot): void {
  const n = noted(g, all),
    to = n && at(n.m, n.reading),
    own = n && p.rows.find((r) => r.is.some((m) => m.k === n.m.k)),
    // Its own row's height and no more: beside the next row it would be read as that one's. The last row has the room under it.
    [from, end] = own?.band ?? [p.top - 4, p.foot],
    last = !own || own === p.rows.at(-1);
  if (n && to && s.words)
    noteAt(
      s,
      g,
      { ...to, r: 6 },
      { x: p.left, y: from, w: s.w - p.left - 4, h: end - from + (last ? 46 : -2) },
      Math.max(16, end - to.y),
      s.phone ? 150 : 210,
    );
}

/** Under the line that the lengths start from, where no scale says what it is. */
function nought(s: Scene, at: number, foot: number): void {
  const line: Line = { text: "0", tone: "muted", tick: true, size: tickSize(s) },
    { h } = s.size([line]);
  s.write("ground", [line], at, foot + 3, "middle");
  s.h = foot + h + 6;
}
/** One number for each name: a fine line from nought to its mark. The parts of one whole are the same, each with its share. */
export function dots(s: Scene, g: Graph): Mark[] {
  const all = marksOf(g),
    rows = rowsOf(g, all),
    whole = shapeOf(g) === "whole",
    total = whole ? outOf(g) : 0,
    text = (m: One) => (whole && unitOf(g) !== "%" && total ? `${said(g, m)} (${percent((100 * m.v!) / total)})` : said(g, m)),
    readings = pooled(g) ? g.val("v") : [],
    e = amounts(
      g,
      all.flatMap((m) => (m.v === null ? [] : [m.v])),
      readings.filter((v): v is number => v !== null),
    ),
    // Dots without numbers are read off a scale.
    axis = !e.zero || (readings.length > 0 && !s.tall),
    top = measureNamed(s, g),
    lim = limitHigh(s, g, rows),
    tail =
      wide(
        s,
        rows.map((r) => text(r.is[0]!)),
      ) +
      16 +
      // Room for what the dark ones make together, beside the longest of them.
      (whole && g.r.set?.together && s.words && !s.phone && !s.tall ? s.m("100% together", s.tag, "b") + 30 : 0),
    // The average of them all has a line down through the rows, and its number over them.
    many1 = readings.length ? crowd(g) : null,
    mid = midsOf(g)[0],
    over1 = mid && s.words ? s.tag * 1.24 + 8 : 0,
    p = listed(s, g, rows, {
      tail: readings.length ? 10 : tail,
      head: top + lim + over1,
      ...(readings.length && s.words ? { high: s.phone ? 42 : 54, up: s.phone ? 28 : 36 } : { high: s.phone ? 24 : 34 }),
      gap: noteGap(s, g, rows),
      axis,
    }),
    x = scale(e.lo, e.hi, p.left + 4, p.right - (e.past === undefined ? 4 : 26)),
    base = e.zero ? 0 : e.lo,
    out: Mark[] = [];
  for (const r of p.rows) {
    const m = r.is[0]!,
      tone = r.dark ? "strong" : "soft",
      layer = r.dark ? "finding" : "groups",
      at = x(m.v!);
    if (readings.length) {
      const pts = m.from.flatMap((i): [number, number][] =>
        readings[i] === null || readings[i] === undefined || readings[i]! > (e.past ?? Infinity)
          ? []
          : [[x(readings[i]!), r.y + jitter(i) * (s.phone ? 7 : 11)]],
      );
      if (many1)
        crowded(
          s,
          tone,
          [...new Set(m.from.flatMap((i) => (readings[i] === null || readings[i] === undefined ? [] : [readings[i]!])))]
            .filter((v) => v <= (e.past ?? Infinity))
            .map((v) => ({ x: x(v), y: r.y, n: many1.n.get(crowdKey(m.row, m.at, v)) ?? 1 })),
          many1.most,
          s.phone ? 9 : 11,
          s.phone ? 1.7 : 2,
        );
      else faint(s, tone, pts, s.phone ? 1.7 : 2);
      offScale(
        s,
        g,
        m.from.map((i) => readings[i] ?? null),
        e,
        p.right,
        r.y,
        tone,
        at + s.size([{ ...numbersOf(g, m, r.dark, s), text: text(m) }]).w / 2,
      );
      fine(s, layer, tone, `M${r1(at)} ${r1(r.y - TICK(s))}V${r1(r.y + TICK(s))}`, 3);
    } else {
      if (e.zero) fine(s, layer, tone, `M${r1(x(base))} ${r1(r.y)}H${r1(at)}`, r.dark ? 2.6 : 2);
      else s.line("ground", `M${r1(p.left + 4)} ${r1(r.y)}H${r1(p.right - 4)}`, "gx-grid");
      s.room.line([x(base), r.y], [at, r.y], 2);
      s.marks(layer, tone, [[at, r.y]], s.phone ? 4.6 : 5.4, { halo: true });
    }
    s.room.dot(at, r.y);
    const say = { ...numbersOf(g, m, r.dark, s), text: text(m) };
    if (s.words && readings.length) overMarks(s, [{ x: at, line: say, dark: r.dark }], r.y - TICK(s) - s.tag * 1.24, p.left);
    else if (s.words) s.write(layer, [say], (m.v! < 0 ? Math.max(at, x(0)) : at) + 11, r.y - s.tag * 0.62, "start", { halo: true });
    out.push({ x: at, y: r.y, k: m.k, shade: tone });
  }
  s.h = s.tall ?? p.foot + 6;
  if (axis && s.words) s.h = footAxis(s, x, marksAlong(g, e, s.phone ? 4 : 6), p.foot, p.left, p.right, "", {});
  else if (e.zero && s.words && !s.tall) nought(s, x(0), p.foot);
  if (!e.zero && !e.own) cutSaid(s, g, e, marksAlong(g, e, s.phone ? 4 : 6));
  if (whole) together(s, g, p, x);
  if (mid) {
    const at = x(mid.v),
      line: Line = { text: `${midWord(g) === "median" ? "Median" : "Average"} ${midSaid(g, mid)}`, weight: "b" },
      w = s.size([line]).w;
    if (s.words) s.write("finding", [line], Math.max(0, Math.min(at - w / 2, s.w - w - 4)), top + lim - 4, "start");
    fine(s, "finding", "strong", `M${r1(at)} ${r1(p.top - 4)}V${r1(p.foot)}`, 1.6);
  }
  limitDown(s, g, x, p, top - 2);
  noteBy(
    s,
    g,
    all,
    (m, i) => {
      const r = p.rows.find((q) => q.is.includes(m));
      return r ? { x: x(i === undefined ? m.v! : readings[i]!), y: r.y + (i === undefined || many1 ? 0 : jitter(i) * (s.phone ? 7 : 11)) } : null;
    },
    p,
  );
  if (e.zero) downLine(s, "ground", x(0), p.top, p.foot, "gx-axis");
  tallEnough(s);
  return out;
}
/** What a row has beyond the end of the scale: an arrow at the edge, with its number. `taken` is where the numbers over the row's own marks end: words that would run into those stand under the arrow. */
function offScale(
  s: Scene,
  g: Graph,
  readings: readonly (number | null)[],
  e: Reach,
  right: number,
  y: number,
  tone: "soft" | "strong",
  taken: number,
): void {
  const off = readings.filter((v): v is number => v !== null && v > (e.past ?? Infinity)).sort((a, b) => b - a);
  if (!off.length) return;
  fine(s, "marks", tone, `M${r1(right - 14)} ${r1(y)}H${r1(right - 2)}m-5 -5l5 5l-5 5`, 1.8);
  s.room.hold({ x: right - 16, y: y - 6, w: 16, h: 12 }, "mark");
  if (!s.words) return;
  // A median of whole guesses may need a decimal, and the guess itself has none.
  const own = (v: number): string => (Number.isInteger(v) ? show(g, v).replace(/\.0+(?!\d)/, "") : show(g, v)),
    text = off.length === 1 ? `${own(off[0]!)}, off the scale` : `${off.length} off the scale, up to ${own(off[0]!)}`;
  const line: Line = { text, tone: "muted", size: tickSize(s) },
    under = right - s.size([line]).w < taken + 6;
  s.write("marks", [line], right, under ? y + 8 : y - 8 - tickSize(s) * 1.24, "end", { halo: true });
}
/** Half the height of the upright mark that shows an average among its readings. */
const TICK = (s: Scene): number => (s.phone ? 10 : 13);
/** Readings with the same number don't hide each other: each stands a little off the middle, always in the same place. */
const jitter = (i: number): number => (((i * 0.618034) % 1) - 0.5) * 1.7;

/** What the dark parts of a whole make together, where the finding says it: a bracket beside them. */
function together(s: Scene, g: Graph, p: Plot, x: Scale): void {
  const text = g.r.set?.together,
    is = p.rows.filter((r) => r.dark),
    first = p.rows.indexOf(is[0]!);
  if (!text || !s.words || is.length < 2 || is.some((r, i) => p.rows[first + i] !== r)) return;
  const sum = is.reduce((a, r) => a + (r.is[0]!.v ?? 0), 0),
    total = p.rows.reduce((a, r) => a + (r.is[0]!.v ?? 0), 0),
    said1 = `${number(unitOf(g) === "%" ? sum : (100 * sum) / total)}% together`,
    w = s.m(said1, s.tag, "b"),
    at = s.w - w - 16,
    a = is[0]!.y - 6,
    b = is.at(-1)!.y + 6;
  if (!s.room.free({ x: at, y: a, w: w + 14, h: b - a }, 2)) return;
  s.line("finding", `M${r1(at)} ${r1(a)}h5V${r1(b)}h-5`, "gx-lead");
  s.write("finding", [{ text: said1, weight: "b" }], at + 11, (a + b) / 2 - s.tag * 0.62, "start", { halo: true });
}

/** How high the first line of some words is, so that it can stand level with its mark. */
const firstRow = (s: Scene, t: readonly Line[]): number => (t[0]?.size ?? s.tag) * 1.24;
/** Two numbers for each name. A pair is one thing twice, so a line joins its marks. Two sides are two things, and only the faint line of their row runs through them. */
export function pairs(s: Scene, g: Graph): Mark[] {
  const all = marksOf(g),
    rows = rowsOf(g, all),
    sides = steps(g),
    joined = shapeOf(g) === "pairs",
    many = rows.length > 16,
    lead = leadOf(g),
    tone = (at: number): Exclude<Shade, "ink"> => (at === lead ? "strong" : sides.length === 3 && at === (lead === 2 ? 1 : 2) ? "quiet" : "soft"),
    readings = pooled(g) ? g.val("v") : [],
    e = amounts(
      g,
      all.flatMap((m) => (m.v === null ? [] : [m.v])),
      readings.filter((v): v is number => v !== null),
    ),
    // Answers that lie on one another stand under the row, a lane for each side.
    pile = readings.length && !s.tall ? crowd(g) : null,
    rm = s.phone ? 8 : 10,
    lane = (at: number | null): number => 15 + rm + (at ?? 0) * (rm * 2 + 2),
    axis = many || !e.zero || !!e.own || (readings.length > 0 && !s.tall);
  let top = measureNamed(s, g);
  top = shadesNamed(
    s,
    sides.map((name, at) => ({ name, shade: tone(at) })),
    top,
  );
  // The averages the title gives stand in a row of their own over everybody's.
  const mids = midsOf(g),
    crown = mids.length ? (s.tall ? Math.min(s.words ? 48 : 22, s.tall * 0.26) : s.phone ? 58 : 68) : 0;
  const lim = limitHigh(s, g, rows),
    each =
      wide(
        s,
        all.filter((m) => m.v !== null).map((m) => said(g, m)),
      ) + 14,
    // Among readings, where there are three, and where one beside its mark would lie on a limit's line, the numbers stand over their marks instead of beside them.
    above =
      s.words &&
      (readings.length > 0 || sides.length > 2 || (!many && onLimit(s, g, rows, scale(e.lo, e.hi, sided(s, rows).left + each, s.w - each - 8)))),
    // "0.14 s slower" of one row: the number only the title had stands over the line between that row's own two marks, and never beside one of them.
    wanted =
      many || !s.words
        ? []
        : rowsSaid(g).map((q) => ({
            row: q.row,
            num: { text: q.big, weight: "f", size: s.tag + (s.phone ? 3 : 5) } satisfies Line,
            say: { text: q.text, weight: "b" } satisfies Line,
          })),
    gapH = wanted.length ? Math.max(...wanted.map((q) => s.size([q.num]).h)) : 0,
    // In a small tile the marks need the room more than these words do.
    apart = !s.tall || (s.tall - top - lim - crown - 6) / rows.length >= 2 * (gapH + 9 + (above ? TICK(s) + s.tag * 1.24 : 0)) ? wanted : [],
    p = listed(s, g, rows, {
      tail: many ? 10 : each + 4,
      head: top + lim + crown,
      ...(many
        ? { high: Math.max(rows.length > 160 ? 3.6 : 5, Math.min(s.phone ? 13 : 15, 660 / rows.length)) }
        : above
          ? { high: pile ? (s.phone ? 28 : 36) + lane(sides.length - 1) + rm + 4 : s.phone ? 42 : 54, up: s.phone ? 28 : 36 }
          : { high: s.phone ? 24 : 36 }),
      ...(apart.length ? { over: { ids: apart.map((q) => q.row), h: above ? gapH : gapH - (s.phone ? 4 : 9) } } : {}),
      gap: many ? null : noteGap(s, g, rows),
      axis,
    }),
    x = scale(e.lo, e.hi, p.left + (many ? 6 : each), p.right - 4),
    // How far apart the rows really stand: in a small tile much closer than on the page.
    pitch = (p.foot - p.top) / Math.max(1, rows.length),
    out: Mark[] = [];
  if (mids.length) {
    const y = top + lim + crown * (s.words ? 0.36 : 0.5),
      R = s.phone || s.tall ? 6.4 : 7.6,
      l = [...mids].sort((a, b) => a.v - b.v),
      [lo, hi] = [l[0]!, l.at(-1)!];
    if (joined) fine(s, "finding", "strong", `M${r1(x(lo.v))} ${r1(y)}H${r1(x(hi.v))}`, 3.2);
    for (const q of [...l].sort((a, b) => Number(a.at === lead) - Number(b.at === lead))) {
      s.marks("finding", tone(q.at!), [[x(q.v), y]], R, { halo: true });
      s.room.dot(x(q.v), y);
      out.push({ x: x(q.v), y, k: all.length + mids.indexOf(q), shade: tone(q.at!) });
    }
    const gap = midGap(g, mids);
    if (s.words && gap) {
      // Neither average was given, only how far apart they are, and that stands at the end of its line.
      const t: Line[] = [{ text: gap, weight: "f", size: s.phone ? 21 : 25 }, { text: "on average" }],
        { w } = s.size(t),
        right = x(hi.v) + R + 7 + w <= s.w;
      s.write("finding", t, right ? x(hi.v) + R + 7 : x(lo.v) - R - 7, y - firstRow(s, t) / 2, right ? "start" : "end", { halo: true });
    } else if (s.words) {
      const lines = (q: (typeof l)[number]): Line[] =>
        q.at === lead
          ? [{ text: midSaid(g, q), weight: "f", size: s.phone ? 21 : 25 }, { text: midWord(g) === "median" ? "median" : "on average" }]
          : [{ text: midSaid(g, q), weight: "b", size: s.tag * 1.15 }];
      // Three averages stand too close for a side each, so the middle one's number is over its dot.
      for (const q of l) {
        const t = lines(q),
          { w } = s.size(t),
          one = t.slice(0, 1),
          mid1 = q !== lo && q !== hi,
          left = q === lo && x(q.v) - R - 7 - w >= 0;
        if (mid1) s.write("finding", t.slice(0, 1), x(q.v), y - R - 4 - s.size(t.slice(0, 1)).h, "middle", { halo: true });
        else if (left) s.write("finding", t, x(q.v) - R - 7, y - firstRow(s, t) / 2, "end", { halo: true });
        else if (q === hi && x(q.v) + R + 7 + w <= s.w) s.write("finding", t, x(q.v) + R + 7, y - firstRow(s, t) / 2, "start", { halo: true });
        else if (q === hi && x(q.v) + R + 7 + s.size(one).w <= s.w) {
          // The number beside its dot, and its words under the two of them, up to the edge.
          s.write("finding", one, x(q.v) + R + 7, y - firstRow(s, t) / 2, "start", { halo: true });
          if (t[1]) s.write("finding", [t[1]], s.w, y - firstRow(s, t) / 2 + s.size(one).h, "end", { halo: true });
        } else {
          // Under its dot and never over it: what the shades are stands there.
          const under1 = s.size(t).h + R + 4 <= crown * 0.64 ? t : one,
            half = s.size(under1).w / 2;
          s.write("finding", under1, Math.min(Math.max(x(q.v), half), s.w - half), y + R + 4, "middle", { halo: true });
        }
      }
    }
  }
  for (const r of p.rows) {
    const is = r.is.filter((m) => m.v !== null).sort((a, b) => a.v! - b.v!),
      lo = is[0]!,
      hi = is.at(-1)!;
    if (!joined || is.length < 2) {
      s.line("ground", `M${r1(x(e.lo))} ${r1(r.y)}H${r1(x(e.hi))}`, "gx-grid");
      // The pointer of a note may cross the row's own faint line: a reading stands a little over it or under it.
      if (!readings.length) s.room.line([x(e.lo), r.y], [x(e.hi), r.y], 1);
    }
    if (readings.length)
      for (const m of is)
        if (pile)
          crowded(
            s,
            m.at === lead ? "strong" : "soft",
            [...new Set(m.from.flatMap((i) => (readings[i] === null || readings[i] === undefined ? [] : [readings[i]!])))]
              .filter((v) => v <= (e.past ?? Infinity))
              .map((v) => ({ x: x(v), y: r.y + lane(m.at), n: pile.n.get(crowdKey(m.row, m.at, v)) ?? 1 })),
            pile.most,
            rm,
            s.phone ? 1.5 : 1.8,
          );
        else
          faint(
            s,
            m.at === lead ? "strong" : "soft",
            m.from.flatMap((i): [number, number][] =>
              readings[i] === null || readings[i]! > (e.past ?? Infinity) ? [] : [[x(readings[i]!), r.y + jitter(i) * (s.phone ? 6 : 10)]],
            ),
            s.phone ? 1.5 : 1.8,
          );
    if (readings.length)
      offScale(
        s,
        g,
        is.flatMap((m) => m.from.map((i) => readings[i] ?? null)),
        e,
        s.w,
        r.y,
        "soft",
        Math.max(...is.map((m) => x(m.v!) + s.size([numbersOf(g, m, m.at === lead, s)]).w / 2)),
      );
    if (joined && is.length > 1) {
      fine(s, "groups", "soft", `M${r1(x(lo.v!))} ${r1(r.y)}H${r1(x(hi.v!))}`, many ? Math.max(0.6, Math.min(1.6, pitch * 0.34)) : r.dark ? 2.6 : 2);
      s.room.line([x(lo.v!), r.y], [x(hi.v!), r.y], 2);
    }
    for (const m of [...is].sort((a, b) => Number(a.at === lead) - Number(b.at === lead))) {
      const R = many ? Math.max(0.9, Math.min(3.6, pitch * 0.4)) : s.phone ? 4.8 : 5.4,
        // Somebody who scored the same twice has both marks in one place, and the one underneath shows round the other.
        under1 = m.at !== lead && is.some((q) => q !== m && Math.abs(x(q.v!) - x(m.v!)) < Math.max(1.5, R * 0.6));
      s.marks(m.at === lead ? "finding" : "groups", tone(m.at!), [[x(m.v!), r.y]], under1 ? R + Math.min(3, R * 0.8) : R, { halo: true });
      s.room.dot(x(m.v!), r.y);
      out.push({ x: x(m.v!), y: r.y, k: m.k, shade: tone(m.at!) });
    }
    if (many || !s.words) continue;
    for (const q of apart.filter((o) => o.row === r.id)) {
      const ends = [...is].sort((a, b) => a.at! - b.at!),
        [a, b] = [x(ends[0]!.v!), x(ends.at(-1)!.v!)],
        [num, say] = [s.size([q.num]), s.size([q.say])],
        w = num.w + 7 + say.w,
        mid = Math.max(p.left, Math.min((a + b) / 2 - w / 2, s.w - w - 2));
      if (!joined && Math.abs(b - a) > 12) s.line("finding", `M${r1(Math.min(a, b) + 6)} ${r1(r.y)}H${r1(Math.max(a, b) - 6)}`, "gx-guide");
      const y0 = r.y - (above ? TICK(s) + s.tag * 1.24 + 1 : 8) - num.h;
      s.write("finding", [q.num], mid, y0, "start", { halo: true });
      // The number and its word stand on one line.
      s.write("finding", [q.say], mid + num.w + 7, y0 + (q.num.size - s.tag) * 0.97, "start", { halo: true });
    }
    if (above) {
      const l = is.map((m) => ({ x: x(m.v!), line: numbersOf(g, m, m.at === lead, s), dark: m.at === lead })),
        need = l.reduce((a, q) => a + s.size([q.line]).w + 8, 0),
        // Numbers that are all on one side of a limit stay on that side of its line, where they have room there.
        on = readings.length ? [] : uprights(g, x),
        from = Math.max(p.left, ...on.filter((v) => l.every((q) => q.x > v + 1)).map((v) => v + 5)),
        to = Math.min(s.w - 2, ...on.filter((v) => l.every((q) => q.x < v - 1)).map((v) => v - 5));
      overMarks(s, l, r.y - TICK(s) - s.tag * 1.24, ...(to - from > need ? ([from, to] as const) : ([p.left, s.w - 2] as const)));
      continue;
    }
    const down = e.zero && !limitOf(g) ? [x(0)] : [];
    for (const [m, to] of [...(is.length > 1 ? ([[lo, "left"]] as const) : []), [hi, "right"] as const]) {
      const l = [numbersOf(g, m, m.at === lead, s)],
        at = clearOf(x(m.v!) + (to === "left" ? -10 : 10), s.size(l).w, to, down, [p.left - 8, s.w - 2]);
      s.write(m.at === lead ? "finding" : "groups", l, at, r.y - s.tag * 0.62, to === "left" ? "end" : "start", { halo: true });
    }
  }
  s.h = s.tall ?? p.foot + 6;
  if (s.words && axis) s.h = footAxis(s, x, marksAlong(g, e, s.phone ? 4 : 6), p.foot, p.left, p.right, "", {});
  else if (e.zero && s.words && !s.tall && !limitOf(g)) nought(s, x(0), p.foot);
  if (!e.zero && !e.own) cutSaid(s, g, e, marksAlong(g, e, s.phone ? 4 : 6));
  limitDown(s, g, x, p, top - 2);
  noteBy(
    s,
    g,
    all,
    (m, i) => {
      const r = p.rows.find((q) => q.is.includes(m));
      return r
        ? { x: x(i === undefined ? m.v! : readings[i]!), y: r.y + (i === undefined ? 0 : pile ? lane(m.at) : jitter(i) * (s.phone ? 6 : 10)) }
        : null;
    },
    p,
  );
  if (e.zero && !many && s.words && !limitOf(g)) downLine(s, "ground", x(0), p.top, p.foot, "gx-axis");
  tallEnough(s);
  return out;
}

/** A part of each whole. Every whole is one row of fine upright lines, one for each thing in it or for each 1% of it, and the part is dark. */
export function shares(s: Scene, g: Graph): Mark[] {
  const all = marksOf(g),
    rows = rowsOf(g, all),
    top = measureNamed(s, g),
    lim = limitHigh(s, g, rows),
    text = (m: One): [string, string] => {
      const pct = g.r.set?.pct ? `${number(share(g, m)!, Number(g.r.set.dp ?? 0))}%` : percent(share(g, m)!);
      return [pct, g.r.set?.pct ? (m.of ? `of ${number(m.of)}` : "") : m.of ? `${number(m.v!)} of ${number(m.of)}` : ""];
    },
    lines = (r: Row): Line[] => {
      const [a, b] = text(r.is[0]!);
      return [
        { text: a, weight: r.dark ? "f" : "b", size: r.dark ? (s.phone ? 21 : 24) : s.tag + 2 },
        ...(b && !s.tall ? [{ text: b, tone: "muted" as const, size: tickSize(s) }] : []),
      ];
    },
    tail = s.words ? Math.max(...rows.map((r) => s.size(lines(r)).w)) + 14 : 6,
    p = listed(s, g, rows, { tail, head: top + lim, high: s.phone ? 44 : 54, gap: noteGap(s, g, rows) }),
    x = scale(0, 100, p.left + 2, p.right - 2),
    // One line for each of them in every row, or one for each per cent in every row: 67 people beside a hundred parts would be read as fewer.
    each = !g.r.set?.pct && all.every((m) => !!m.of && m.of <= DASHES),
    out: Mark[] = [];
  for (const r of p.rows) {
    const m = r.is[0]!,
      pct = Math.max(0, Math.min(100, share(g, m)!)),
      n = each ? m.of! : DASHES,
      on = Math.round((pct / 100) * n),
      half = Math.min(s.phone ? 11 : 14, (s.tall ? (p.foot - p.top) / p.rows.length : 60) * 0.34),
      at = (k: number) => x(((k + 0.5) * 100) / n),
      strokes = (a: number, b: number) => Array.from({ length: b - a }, (_, k) => `M${r1(at(a + k))} ${r1(r.y - half)}V${r1(r.y + half)}`).join("");
    fine(s, "groups", "pale" as Shade, strokes(on, n), 1.5);
    fine(s, r.dark ? "finding" : "groups", r.dark ? "strong" : "soft", strokes(0, on), Math.min(3.2, ((x(100) - x(0)) / n) * 0.55));
    s.room.hold({ x: x(0), y: r.y - half, w: x(100) - x(0), h: half * 2 }, "mark");
    if (s.words) {
      const l = lines(r);
      s.write(r.dark ? "finding" : "groups", l, p.right + 10, r.y - s.size(l).h / 2, "start");
    }
    out.push({ x: x(pct), y: r.y, k: m.k, shade: r.dark ? "strong" : "soft" });
  }
  s.h = s.tall ?? p.foot + 6;
  limitDown(s, g, x, p, top - 2);
  // The note is about the whole row, so it stands under it from where the row starts: a pointer would end at one of its lines.
  const n = s.words && !s.tall ? noted(g, all) : null,
    own = n && p.rows.find((r) => r.is.some((m) => m.k === n.m.k));
  if (own) {
    const b = s.write(
      "finding",
      fitRows(s, g.words(g.r.note), Math.min(p.right - p.left, s.phone ? 240 : 420), "r", 4).map((text) => ({ text })),
      p.left + 2,
      own.y + (s.phone ? 11 : 14) + 7,
      "start",
    );
    s.h = Math.max(s.h, b.y + b.h + 8);
  }
  tallEnough(s);
  return out;
}

/** The parts of one whole along its row, with their names over them. A name starts where its part starts, or a little before it where the names after it need the room. */
function partsOf(s: Scene, g: Graph, r: Row, left: number, right: number) {
  const total = r.is.reduce((a, m) => a + (m.v ?? 0), 0),
    w = right - left - 4 - 7 * (steps(g).length - 1),
    dark = darkSteps(g),
    told = toldParts(g);
  let from = left + 2;
  const dp = partDp(g),
    parts = steps(g).flatMap((name, k) => {
      const m = r.is.find((q) => q.at === k);
      if (!m?.v) return [];
      const pct = (100 * m.v) / total,
        long = (w * pct) / 100,
        on = told.size ? told.has(partKey(g, m)) : dark.includes(k),
        both: Line[] = [
          { text: name, size: tickSize(s), ...(on ? { weight: "b" as const } : {}), row: true },
          { text: unitOf(g) === "%" ? said(g, m) : percent(pct, dp), weight: on ? "b" : "r" },
        ],
        part = { m, k, pct, from, long, on, both, size: s.size(both), at: from };
      from += long + 7;
      return [part];
    });
  let next = s.w + 6;
  for (const t of [...parts].reverse()) next = t.at = Math.min(t.at, next - t.size.w - 10);
  // A name that has had to move off its part is joined to it with a short line. Where it would be a long one, the parts are better in a list.
  const off = parts.filter((t) => t.at < t.from - 3);
  return { parts, off: off.length > 0, fits: next >= left - 1 && off.every((t) => t.from + t.long / 2 - (t.at + t.size.w) < 28) };
}

/** Several wholes, each a row of a hundred fine lines cut into its parts, with every part's name and share at it. */
export function wholes(s: Scene, g: Graph): Mark[] {
  const rows = rowsOf(g, marksOf(g));
  // No part goes without its name: where they can't all stand on their rows, the parts are a list with a column for each whole.
  if (s.words && !rows.every((r) => partsOf(s, g, r, sided(s, rows).left, s.w - 4).fits)) return columns(s, g);
  const all = marksOf(g),
    parts = steps(g),
    dark = darkSteps(g),
    told = toldSteps(g),
    light = parts.map((_, k) => k).filter((k) => !(told.length ? told : dark).includes(k)),
    // With no part picked out, a whole that is has all of its parts dark.
    tone = (m: One): Shade =>
      (told.length ? told.includes(m.at!) : dark.includes(m.at!) || (!dark.length && darkRows(g).includes(m.row)))
        ? "strong"
        : light.indexOf(m.at!) % 2
          ? "quiet"
          : "soft",
    top = measureNamed(s, g),
    // What the dark parts of each whole make together, where the title is about that: a bracket under them, as they stand side by side.
    beside1 = [...dark].sort((a, b) => a - b),
    sum = s.words && !s.tall && !!g.r.set?.together && dark.length > 1 && beside1.every((k, i) => !i || k === beside1[i - 1]! + 1),
    size = s.phone ? 21 : 25,
    joined = s.words && rows.some((r) => partsOf(s, g, r, sided(s, rows).left, s.w - 4).off) ? 10 : 0,
    p = listed(s, g, rows, {
      tail: 4,
      head: top,
      high: (s.phone ? 84 : 92) + joined + (sum ? size * 1.24 + 14 : 0),
      up: (s.phone ? 52 : 58) + joined,
      gap: noteGap(s, g, rows),
    }),
    out: Mark[] = [];
  for (const r of p.rows) {
    const half = s.tall ? ((p.foot - p.top) / p.rows.length) * 0.32 : s.phone ? 11 : 14;
    for (const t of partsOf(s, g, r, p.left, p.right).parts) {
      const n = Math.max(1, Math.round(t.pct)),
        layer = t.on ? "finding" : "groups",
        d = Array.from({ length: n }, (_, i) => `M${r1(t.from + ((i + 0.5) * t.long) / n)} ${r1(r.y - half)}V${r1(r.y + half)}`).join("");
      fine(s, layer, tone(t.m), d, Math.min(3, ((p.right - p.left) / 100) * 0.5));
      s.room.hold({ x: t.from, y: r.y - half, w: t.long, h: half * 2 }, "mark");
      if (s.words) {
        s.write(layer, t.both, t.at, r.y - half - t.size.h - 3 - joined, "start");
        if (t.at < t.from - 3) {
          const to = t.from + t.long / 2;
          s.line(
            layer,
            `M${r1(Math.min(to, t.at + s.m(t.both[1]!.text, tickSize(s), t.both[1]!.weight ?? "r") - 3))} ${r1(r.y - half - joined - 1)}L${r1(to)} ${r1(r.y - half - 2)}`,
            "gx-lead",
          );
        }
      }
      out.push({ x: t.from + t.long / 2, y: r.y, k: t.m.k, shade: tone(t.m) });
    }
    const is = partsOf(s, g, r, p.left, p.right).parts.filter((t) => dark.includes(t.k));
    if (!sum || is.length < 2) continue;
    const [a, b, y] = [is[0]!.from, is.at(-1)!.from + is.at(-1)!.long, r.y + half + 6],
      said1 = percent(
        is.reduce((q, t) => q + t.pct, 0),
        partDp(g),
      );
    s.line("finding", `M${r1(a)} ${r1(y)}v5H${r1(b)}v-5`, "gx-lead");
    s.write("finding", [{ text: said1, size, weight: "f" }], a, y + 8, "start");
    s.write(
      "finding",
      [{ text: "together", size: tickSize(s), tone: "muted" }],
      a + s.m(said1, size, "f") + 6,
      y + 8 + (size - tickSize(s)) * 0.95,
      "start",
    );
  }
  s.h = s.tall ?? p.foot + 6;
  noteBy(
    s,
    g,
    all,
    (m) => {
      const o = out.find((q) => q.k === m.k);
      return o ? { x: o.x, y: o.y + 14 } : null;
    },
    p,
  );
  tallEnough(s);
  return out;
}

/** Several wholes with many parts: one row for each part and one column for each whole, or the other way about, whichever is the narrower. A cell is a fine line from nought, with its share. */
function columns(s: Scene, g: Graph): Mark[] {
  const all = marksOf(g),
    turned = names(g).length > steps(g).length,
    rowNames = turned ? names(g) : steps(g),
    colNames = turned ? steps(g) : names(g),
    darkR = turned ? darkRows(g) : darkSteps(g),
    darkC = turned ? darkSteps(g) : darkRows(g),
    told = toldParts(g),
    // Dark where the title gives its number. Otherwise where both its names are dark, and where only one kind of name is, all along it.
    strong = (r: number, c: number) =>
      told.size
        ? told.has(turned ? `${rowNames[r]}|${colNames[c]}` : `${colNames[c]}|${rowNames[r]}`)
        : (darkR.length > 0 || darkC.length > 0) && (!darkR.length || darkR.includes(r)) && (!darkC.length || darkC.includes(c)),
    total = names(g).map((_, k) => all.filter((m) => m.row === k).reduce((a, m) => a + (m.v ?? 0), 0)),
    share1 = (m: One) => (100 * m.v!) / total[m.row]!,
    rows = rowNames.map((name, id): Row => ({ id, name, is: all.filter((m) => (turned ? m.row : m.at) === id), dark: darkR.includes(id) })),
    { left } = sided(s, rows),
    gap = s.phone ? 10 : 22,
    wide1 = (s.w - left - gap * (colNames.length - 1)) / colNames.length,
    top = measureNamed(s, g),
    // What the bold parts of each whole make together, where the title is about that.
    sum = (c: number): string | null =>
      turned || !g.r.set?.together || darkR.length < 2
        ? null
        : percent(
            all.filter((m) => m.row === c && darkR.includes(m.at!) && m.v !== null).reduce((a, m) => a + share1(m), 0),
            partDp(g),
          ),
    heads = colNames.map((n, c): Line[] => [
      ...fitRows(s, n, wide1, darkC.includes(c) ? "b" : "r", 3).map(
        (text): Line => ({ text, size: tickSize(s), weight: darkC.includes(c) ? "b" : "r", row: true }),
      ),
      ...(sum(c)
        ? [
            { text: sum(c)!, size: s.phone ? 21 : 25, weight: "f" as const },
            { text: "in bold rows", size: tickSize(s), tone: "muted" as const },
          ]
        : []),
    ]),
    head = Math.max(...heads.map((h) => s.size(h).h)),
    text = (m: One) => (unitOf(g) === "%" ? said(g, m) : percent(share1(m), partDp(g))),
    value = wide(
      s,
      all.filter((m) => m.v !== null).map((m) => text(m)),
    ),
    // In a narrow column the number stands over its line.
    above = wide1 < value + 60,
    p = listed(s, g, rows, {
      tail: 0,
      head: top + head + 12,
      ...(above ? { high: s.phone ? 40 : 46, up: s.phone ? 28 : 32 } : { high: s.phone ? 26 : 34 }),
      gap: noteGap(s, g, rows),
    }),
    most = Math.max(...all.flatMap((m) => (m.v === null ? [] : [share1(m)]))),
    at = (c: number) => left + c * (wide1 + gap),
    long = wide1 - (above ? 6 : value + 16),
    out: Mark[] = [];
  for (const [c, h] of heads.entries()) s.write(darkC.includes(c) ? "finding" : "groups", h, at(c), top + head - s.size(h).h, "start");
  for (const r of p.rows)
    for (const m of r.is) {
      const c = turned ? m.at! : m.row;
      if (m.v === null) continue;
      const on = strong(r.id, c),
        x = at(c) + (long * share1(m)) / most,
        layer = on ? "finding" : "groups",
        line: Line = { text: text(m), weight: on ? "b" : "r", ...(on ? {} : { tone: "muted" as const }) };
      fine(s, layer, on ? "strong" : "soft", `M${r1(at(c))} ${r1(r.y)}H${r1(x)}`, on ? 2.6 : 2);
      s.marks(layer, on ? "strong" : "soft", [[x, r.y]], s.phone ? 4 : 4.8, { halo: true });
      s.room.line([at(c), r.y], [x, r.y], 2);
      s.room.dot(x, r.y);
      if (above) s.write(layer, [line], at(c) + 5, r.y - 8 - s.tag * 1.24, "start");
      else s.write(layer, [line], x + 9, r.y - s.tag * 0.62, "start");
      out.push({ x, y: r.y, k: m.k, shade: on ? "strong" : "soft" });
    }
  s.h = s.tall ?? p.foot + 6;
  noteBy(
    s,
    g,
    all,
    (m) => {
      const o = out.find((q) => q.k === m.k);
      return o ? { x: o.x, y: o.y } : null;
    },
    p,
  );
  for (const c of colNames.keys()) downLine(s, "ground", at(c), p.top, p.foot, "gx-axis");
  tallEnough(s);
  return out;
}
