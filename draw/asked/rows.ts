import { fine, fitRows } from "../../forms/kit";
import type { Mark } from "../../forms/types";
import { r1 } from "../marks";
import { footAxis, nameRoom, nameRows, tickSize } from "../plane";
import { nice, ownEnds, scale, ticks, type Scale } from "../scale";
import type { Graph, Line, Scene, Shade } from "../scene";
import { number } from "../text";
import {
  clearOf,
  darkRows,
  darkSteps,
  downLine,
  faint,
  limitOf,
  marksOf,
  names,
  noteAt,
  noted,
  pooled,
  said,
  shade,
  shapeOf,
  share,
  steps,
  unitOf,
  type One,
} from "./marks";
import { hatch, limitSaid } from "./lines";

/**
 * Everything that is a list of names: one number each, two each, the parts of a whole, or a part of each whole. A name stands to the left of its row, or over it
 * on a phone, and every number is printed at its mark.
 */
type Row = { id: number; name: string; is: One[]; dark: boolean };
type Placed = Row & { y: number };
const DASHES = 100;

/** The rows from the top: in their own order where it means something, and otherwise by size. */
function rowsOf(g: Graph, all: readonly One[]): Row[] {
  const shape = shapeOf(g),
    parts = shape === "whole" && names(g).length === 1,
    list = parts ? steps(g) : names(g),
    dark = parts ? darkSteps(g) : darkRows(g),
    rows = list
      .map((name, id): Row => ({ id, name, is: all.filter((m) => (parts ? m.at === id : m.row === id)), dark: dark.includes(id) }))
      .filter((r) => r.is.some((m) => m.v !== null)),
    at = (r: Row, k: number) => r.is.find((m) => m.at === k)?.v ?? 0,
    lead = darkSteps(g)[0] ?? 1,
    size = (r: Row): number =>
      shape === "shares"
        ? (share(g, r.is[0]!) ?? 0)
        : shape === "pairs"
          ? at(r, 1) - at(r, 0)
          : shape === "sides"
            ? at(r, lead)
            : shape === "whole" && !parts
              ? 0
              : (r.is[0]!.v ?? 0);
  return g.r.set?.inOrder && !parts ? rows : rows.sort((a, b) => size(b) - size(a) || a.id - b.id);
}

type Plot = { rows: Placed[]; left: number; right: number; top: number; foot: number; high: number };
/** Names down the side, and where each row's marks stand. `tail` is the room kept on the right for numbers, `head` that over the first row. */
function listed(s: Scene, g: Graph, rows: readonly Row[], o: { tail: number; head: number; high: number; up?: number }): Plot {
  const named = s.words && rows.some((r) => r.name),
    // Short names such as "P11" stand beside their rows on a phone too.
    over = s.phone && rows.length <= 16 && rows.some((r) => s.m(r.name, s.tag, "b") > 62),
    z = rows.length > 16 ? tickSize(s) - 1 : s.tag,
    most = over ? s.w - 8 : Math.min(s.phone ? 60 : 230, s.w * 0.34),
    text = rows.map((r): Line[] =>
      named
        ? fitRows(s, r.name, most, r.dark ? "b" : "r", rows.length > 16 ? 1 : over ? 2 : 3).map((t) => ({
            text: t,
            size: z,
            weight: r.dark ? "b" : "r",
            row: true,
          }))
        : [],
    ),
    size = text.map((t) => s.size(t)),
    left = over || !named ? 6 : Math.min(most, Math.max(...size.map((q) => q.w))) + 14,
    room = s.tall ? (s.tall - o.head - 6) / rows.length : 0;
  let y = o.head;
  const put = rows.map((r, i): Placed => {
    const h = room || (over ? size[i]!.h + 4 + o.high : Math.max(size[i]!.h + 8, o.high)),
      mid = over && !room ? y + size[i]!.h + 4 + (o.up ?? o.high / 2) : y + (room ? h / 2 : (o.up ?? h / 2));
    if (named) s.write(r.dark ? "finding" : "groups", text[i]!, 0, over ? y : mid - size[i]!.h / 2, "start");
    y += h + (over && !room ? 8 : 0);
    return { ...r, y: mid };
  });
  return { rows: put, left, right: s.w - o.tail, top: o.head, foot: y, high: o.high };
}

/** The names of the two shades, each with its mark before it, on one line where they fit and otherwise one under the other. Returns where they end. */
function shadesNamed(s: Scene, list: { shade: Exclude<Shade, "ink">; name: string }[], y: number): number {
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
  const text = g.name("v");
  if (!s.words || !text) return s.head + 4;
  s.write(
    "ground",
    nameRows(s, text).map((t) => ({ text: t, size: tickSize(s), tone: "muted" as const })),
    0,
    0,
  );
  return nameRoom(s, text) + s.head;
}
/** The scale the lengths are on. From nought wherever a length is read as an amount, and on the measure's own ends where it has them. */
function amounts(g: Graph, values: readonly number[]): { lo: number; hi: number; zero: boolean } {
  const lim = limitOf(g),
    V = [...values, ...(lim ? [lim.low, lim.high] : [])],
    lo = Math.min(...V),
    hi = Math.max(...V),
    own = ownEnds(g.name("v"), V);
  if (own && own[0] > 0) return { lo: own[0], hi: own[1], zero: false };
  if (own) return { lo: 0, hi: own[1], zero: true };
  if (lo < 0) return { lo: lo * 1.05, hi: Math.max(hi * 1.05, 0), zero: true };
  // Two numbers for each row are read by the gap between them, so a scale of near ones may leave nought out. One number is read by its length, and may not.
  if (["pairs", "sides"].includes(shapeOf(g)) && lo > 0.45 * hi) {
    const [a, b] = nice(lo - (hi - lo) * 0.08, hi, 5);
    return { lo: Math.max(0, a), hi: b, zero: a <= 0 };
  }
  return { lo: 0, hi, zero: true };
}
const numbersOf = (g: Graph, m: One, b: boolean, s: Scene): Line => ({
  text: said(g, m),
  weight: b ? "b" : "r",
  ...(b ? {} : { tone: "muted" as const }),
  size: s.tag,
});
const wide = (s: Scene, texts: readonly string[], w: "b" | "r" = "b"): number => (s.words ? Math.max(0, ...texts.map((t) => s.m(t, s.tag, w))) : 0);

/** The limit's name over the rows, and its line down through them, open where a number stands. Drawn after the numbers. */
function limitDown(s: Scene, g: Graph, x: Scale, p: Plot, nameAt: number): void {
  const lim = limitOf(g);
  if (!lim) return;
  const a = x(lim.low),
    b = x(lim.high);
  if (a !== b) hatch(s, a, b, p.top, p.foot);
  for (const at of new Set([a, b])) {
    downLine(s, "guides", at, p.top - 6, p.foot, "gx-guide");
    s.room.line([at, p.top], [at, p.foot], 1, true);
  }
  if (!s.words) return;
  const lines = fitRows(s, limitSaid(g), Math.min(260, s.w * 0.7), "r", 2).map((text): Line => ({ text })),
    w = s.size(lines).w;
  s.write("guides", lines, Math.max(0, Math.min((a + b) / 2 - w / 2, s.w - w - 4)), nameAt, "start");
}
/** The picture is as tall as its lowest words. */
const tallEnough = (s: Scene): void => {
  if (!s.tall) s.h = Math.max(s.h, ...s.room.held.filter((h) => h.kind === "label").map((h) => h.y + h.h + 4));
};
const limitHigh = (s: Scene, g: Graph): number =>
  s.words && limitOf(g) ? fitRows(s, limitSaid(g), Math.min(260, s.w * 0.7), "r", 2).length * s.tag * 1.24 + 10 : 0;

/** The words about one mark, beside it, or nowhere. */
function noteBy(s: Scene, g: Graph, all: readonly One[], at: (m: One, reading?: number) => { x: number; y: number } | null, p: Plot): void {
  const n = noted(g, all),
    to = n && at(n.m, n.reading);
  if (n && to && s.words)
    // No further off than the next row, so that its line never runs through somebody else's.
    noteAt(
      s,
      g,
      { ...to, r: 6 },
      { x: p.left, y: p.top - 4, w: s.w - p.left - 4, h: p.foot - p.top + 46 },
      Math.max(16, (p.foot - p.top) / p.rows.length - 14),
      s.phone ? 150 : 210,
    );
}

/** One number for each name: a fine line from nought to its mark. The parts of one whole are the same, each with its share. */
export function dots(s: Scene, g: Graph): Mark[] {
  const all = marksOf(g),
    rows = rowsOf(g, all),
    whole = shapeOf(g) === "whole",
    total = whole ? all.reduce((a, m) => a + (m.v ?? 0), 0) : 0,
    text = (m: One) => (whole && unitOf(g) !== "%" && total ? `${said(g, m)} (${number((100 * m.v!) / total)}%)` : said(g, m)),
    readings = pooled(g) ? g.val("v") : [],
    e = amounts(g, [...all.flatMap((m) => (m.v === null ? [] : [m.v])), ...readings.filter((v): v is number => v !== null)]),
    top = measureNamed(s, g),
    lim = limitHigh(s, g),
    tail =
      wide(
        s,
        rows.map((r) => text(r.is[0]!)),
      ) + 16,
    p = listed(s, g, rows, { tail, head: top + lim, high: s.phone ? 24 : readings.length ? 40 : 34 }),
    x = scale(e.lo, e.hi, p.left + 4, p.right - 4),
    base = e.zero ? 0 : e.lo,
    out: Mark[] = [];
  for (const r of p.rows) {
    const m = r.is[0]!,
      tone = r.dark ? "strong" : "soft",
      layer = r.dark ? "finding" : "groups",
      at = x(m.v!);
    if (readings.length) {
      const pts = m.from.flatMap((i): [number, number][] =>
        readings[i] === null || readings[i] === undefined ? [] : [[x(readings[i]!), r.y + jitter(i) * (s.phone ? 7 : 11)]],
      );
      faint(s, tone, pts, s.phone ? 1.7 : 2);
      fine(s, layer, tone, `M${r1(at)} ${r1(r.y - 13)}V${r1(r.y + 13)}`, 3);
    } else {
      if (e.zero) fine(s, layer, tone, `M${r1(x(base))} ${r1(r.y)}H${r1(at)}`, r.dark ? 2.6 : 2);
      else s.line("ground", `M${r1(p.left + 4)} ${r1(r.y)}H${r1(p.right - 4)}`, "gx-grid");
      s.room.line([x(base), r.y], [at, r.y], 2);
      s.marks(layer, tone, [[at, r.y]], s.phone ? 4.6 : 5.4, { halo: true });
    }
    s.room.dot(at, r.y);
    const say = { ...numbersOf(g, m, r.dark, s), text: text(m) },
      far = clearOf(at, readings.length ? m.from.flatMap((i) => (readings[i] === null ? [] : [x(readings[i]!)])) : [], 1, s.size([say]).w + 26);
    if (s.words)
      s.write(layer, [say], (m.v! < 0 ? Math.max(at, x(0)) : far) + 11, r.y - s.tag * 0.62, "start", {
        halo: true,
      });
    out.push({ x: at, y: r.y, k: m.k, shade: tone });
  }
  s.h = s.tall ?? p.foot + 6;
  if (!e.zero && s.words) s.h = footAxis(s, x, ticks(e.lo, e.hi, s.phone ? 4 : 6), p.foot, p.left, p.right, "", {});
  if (e.zero) downLine(s, "ground", x(0), p.top, p.foot, "gx-axis");
  if (whole) together(s, g, p, x);
  limitDown(s, g, x, p, top - 2);
  noteBy(
    s,
    g,
    all,
    (m, i) => {
      const r = p.rows.find((q) => q.is.includes(m));
      return r ? { x: x(i === undefined ? m.v! : readings[i]!), y: r.y + (i === undefined ? 0 : jitter(i) * (s.phone ? 7 : 11)) } : null;
    },
    p,
  );
  tallEnough(s);
  return out;
}
/** Readings with the same number don't hide each other: each stands a little off the middle, always in the same place. */
const jitter = (i: number): number => (((i * 0.618034) % 1) - 0.5) * 1.7;

/** What the dark parts of a whole make together, where the finding says it: a bracket beside them. */
function together(s: Scene, g: Graph, p: Plot, x: Scale): void {
  const text = String(g.r.set?.together ?? ""),
    is = p.rows.filter((r) => r.dark),
    first = p.rows.indexOf(is[0]!);
  if (!text || !s.words || is.length < 2 || is.some((r, i) => p.rows[first + i] !== r)) return;
  const sum = is.reduce((a, r) => a + (r.is[0]!.v ?? 0), 0),
    total = p.rows.reduce((a, r) => a + (r.is[0]!.v ?? 0), 0),
    said1 = `${number(unitOf(g) === "%" ? sum : (100 * sum) / total)}% together`,
    w = s.m(said1, s.tag, "b"),
    at = Math.min(s.w - w - 16, x(is[0]!.is[0]!.v!) + 100),
    a = is[0]!.y - 6,
    b = is.at(-1)!.y + 6;
  if (!s.room.free({ x: at, y: a, w: w + 14, h: b - a }, 2)) return;
  s.line("finding", `M${r1(at)} ${r1(a)}h5V${r1(b)}h-5`, "gx-lead");
  s.write("finding", [{ text: said1, weight: "b" }], at + 11, (a + b) / 2 - s.tag * 0.62, "start", { halo: true });
}

/** Two numbers for each name. A pair is one thing twice, so a line joins its marks. Two sides are two things, and only the faint line of their row runs through them. */
export function pairs(s: Scene, g: Graph): Mark[] {
  const all = marksOf(g),
    rows = rowsOf(g, all),
    sides = steps(g),
    joined = shapeOf(g) === "pairs",
    many = rows.length > 16,
    lead = darkSteps(g)[0] ?? sides.length - 1,
    tone = (at: number): Exclude<Shade, "ink"> => (at === lead ? "strong" : sides.length === 3 && at === (lead === 2 ? 1 : 2) ? "quiet" : "soft"),
    readings = pooled(g) ? g.val("v") : [],
    e = amounts(g, [...all.flatMap((m) => (m.v === null ? [] : [m.v])), ...readings.filter((v): v is number => v !== null)]);
  let top = measureNamed(s, g);
  top = shadesNamed(
    s,
    sides.map((name, at) => ({ name, shade: tone(at) })),
    top,
  );
  const lim = limitHigh(s, g),
    each =
      wide(
        s,
        all.filter((m) => m.v !== null).map((m) => said(g, m)),
      ) + 14,
    p = listed(s, g, rows, {
      tail: many ? 10 : each + 4,
      head: top + lim,
      high: many ? (s.phone ? 13 : 15) : s.phone ? 24 : readings.length ? 42 : 36,
    }),
    x = scale(e.lo, e.hi, p.left + (many ? 6 : each), p.right - 4),
    out: Mark[] = [];
  for (const r of p.rows) {
    const is = r.is.filter((m) => m.v !== null).sort((a, b) => a.v! - b.v!),
      lo = is[0]!,
      hi = is.at(-1)!;
    if (!joined || is.length < 2) {
      s.line("ground", `M${r1(x(e.lo))} ${r1(r.y)}H${r1(x(e.hi))}`, "gx-grid");
      s.room.line([x(e.lo), r.y], [x(e.hi), r.y], 1);
    }
    if (readings.length)
      for (const m of is)
        faint(
          s,
          m.at === lead ? "strong" : "soft",
          m.from.flatMap((i): [number, number][] => (readings[i] === null ? [] : [[x(readings[i]!), r.y + jitter(i) * (s.phone ? 6 : 10)]])),
          s.phone ? 1.5 : 1.8,
        );
    if (joined && is.length > 1) {
      fine(s, "groups", "soft", `M${r1(x(lo.v!))} ${r1(r.y)}H${r1(x(hi.v!))}`, many ? 1.6 : r.dark ? 2.6 : 2);
      s.room.line([x(lo.v!), r.y], [x(hi.v!), r.y], 2);
    }
    for (const m of [...is].sort((a, b) => Number(a.at === lead) - Number(b.at === lead))) {
      s.marks(m.at === lead ? "finding" : "groups", tone(m.at!), [[x(m.v!), r.y]], many ? 3.6 : s.phone ? 4.8 : 5.4, { halo: true });
      s.room.dot(x(m.v!), r.y);
      out.push({ x: x(m.v!), y: r.y, k: m.k, shade: tone(m.at!) });
    }
    if (many || !s.words) continue;
    const reach = (m: One, d: 1 | -1) =>
      clearOf(
        x(m.v!),
        readings.length ? is.flatMap((q) => q.from.flatMap((i) => (readings[i] === null ? [] : [x(readings[i]!)]))) : [],
        d,
        s.m(said(g, m), s.tag, "b") + 26,
      );
    if (is.length > 1)
      s.write(lo.at === lead ? "finding" : "groups", [numbersOf(g, lo, lo.at === lead, s)], reach(lo, -1) - 10, r.y - s.tag * 0.62, "end", {
        halo: true,
      });
    s.write(hi.at === lead ? "finding" : "groups", [numbersOf(g, hi, hi.at === lead, s)], reach(hi, 1) + 10, r.y - s.tag * 0.62, "start", {
      halo: true,
    });
  }
  s.h = s.tall ?? p.foot + 6;
  if (s.words && (many || !e.zero)) s.h = footAxis(s, x, ticks(e.lo, e.hi, s.phone ? 4 : 6), p.foot, p.left, p.right, "", {});
  else if (e.zero && s.words && !limitOf(g)) downLine(s, "ground", x(0), p.top, p.foot, "gx-axis");
  limitDown(s, g, x, p, top - 2);
  noteBy(
    s,
    g,
    all,
    (m, i) => {
      const r = p.rows.find((q) => q.is.includes(m));
      return r ? { x: x(i === undefined ? m.v! : readings[i]!), y: r.y + (i === undefined ? 0 : jitter(i) * (s.phone ? 6 : 10)) } : null;
    },
    p,
  );
  tallEnough(s);
  return out;
}

/** A part of each whole. Every whole is one row of fine upright lines, one for each thing in it or for each 1% of it, and the part is dark. */
export function shares(s: Scene, g: Graph): Mark[] {
  const all = marksOf(g),
    rows = rowsOf(g, all),
    top = measureNamed(s, g),
    lim = limitHigh(s, g),
    text = (m: One): [string, string] => {
      const pct = `${number(share(g, m)!, g.r.set?.pct ? Number(g.r.set.dp ?? 0) : 0)}%`;
      return [pct, g.r.set?.pct ? (m.of ? `of ${number(m.of)}` : "") : m.of ? `${number(m.v!)} of ${number(m.of)}` : ""];
    },
    lines = (r: Row): Line[] => {
      const [a, b] = text(r.is[0]!);
      return [
        { text: a, weight: r.dark ? "f" : "b", size: r.dark ? (s.phone ? 21 : 24) : s.tag + 2 },
        ...(b ? [{ text: b, tone: "muted" as const, size: tickSize(s) }] : []),
      ];
    },
    tail = s.words ? Math.max(...rows.map((r) => s.size(lines(r)).w)) + 14 : 6,
    p = listed(s, g, rows, { tail, head: top + lim, high: s.phone ? 44 : 54 }),
    x = scale(0, 100, p.left + 2, p.right - 2),
    out: Mark[] = [];
  for (const r of p.rows) {
    const m = r.is[0]!,
      pct = share(g, m)!,
      n = !g.r.set?.pct && m.of && m.of <= DASHES ? m.of : DASHES,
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
  noteBy(
    s,
    g,
    all,
    (m) => {
      const r = p.rows.find((q) => q.is.includes(m));
      return r ? { x: x(share(g, m)! / 2), y: r.y + 14 } : null;
    },
    p,
  );
  tallEnough(s);
  return out;
}

/** Several wholes, each a row of a hundred fine lines cut into its parts, with every part's name and share at it. */
export function wholes(s: Scene, g: Graph): Mark[] {
  const all = marksOf(g),
    rows = rowsOf(g, all),
    parts = steps(g),
    dark = darkSteps(g),
    light = parts.map((_, k) => k).filter((k) => !dark.includes(k)),
    tone = (k: number): Shade => (dark.includes(k) ? "strong" : light.indexOf(k) % 2 ? "quiet" : "soft"),
    top = measureNamed(s, g),
    p = listed(s, g, rows, { tail: 4, head: top, high: s.phone ? 84 : 92, up: s.phone ? 52 : 58 }),
    out: Mark[] = [];
  for (const r of p.rows) {
    const total = r.is.reduce((a, m) => a + (m.v ?? 0), 0),
      gaps = 7 * (parts.length - 1),
      w = p.right - p.left - 4 - gaps,
      half = s.tall ? ((p.foot - p.top) / p.rows.length) * 0.32 : s.phone ? 11 : 14;
    let from = p.left + 2;
    const tags: { k: number; at: number; w: number; h: number; x: number; both: Line[] }[] = [];
    for (const [k, name] of parts.entries()) {
      const m = r.is.find((q) => q.at === k);
      if (!m || !m.v) continue;
      const pct = (100 * m.v) / total,
        long = (w * pct) / 100,
        n = Math.max(1, Math.round(pct)),
        d = Array.from({ length: n }, (_, i) => `M${r1(from + ((i + 0.5) * long) / n)} ${r1(r.y - half)}V${r1(r.y + half)}`).join("");
      fine(s, dark.includes(k) ? "finding" : "groups", tone(k), d, Math.min(3, (w / 100) * 0.55));
      s.room.hold({ x: from, y: r.y - half, w: long, h: half * 2 }, "mark");
      const val: Line = { text: unitOf(g) === "%" ? said(g, m) : `${number(pct)}%`, weight: dark.includes(k) ? "b" : "r" },
        both: Line[] = [{ text: name, size: tickSize(s), ...(dark.includes(k) ? { weight: "b" as const } : {}), row: true }, val],
        size = s.size(both);
      tags.push({ k, at: from, w: size.w, h: size.h, x: from + long / 2, both });
      out.push({ x: from + long / 2, y: r.y, k: m.k, shade: tone(k) });
      from += long + 7;
    }
    if (!s.words) continue;
    // A name starts where its part starts, or a little before it where the names after it need the room.
    let next = s.w + 6;
    for (const t of [...tags].reverse()) {
      t.at = Math.min(t.at, next - t.w - 10);
      next = t.at;
    }
    for (const t of tags) {
      if (next >= p.left) s.write(dark.includes(t.k) ? "finding" : "groups", t.both, t.at, r.y - half - t.h - 3, "start");
      else s.asides.push(`${[r.name, ...t.both.map((l) => l.text)].filter(Boolean).join(", ")}.`);
    }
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
