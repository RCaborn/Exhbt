import { fitRows, near, titleOf } from "../../forms/kit";
import { footAxis, leftAxis, leftRoom, nameRoom } from "../plane";
import { r1 } from "../marks";
import { dateTicks, decades, decadeTicks, nice, ownEnds, scale, ticks, type Scale, type Tick } from "../scale";
import type { Graph, Line, Scene } from "../scene";
import { dateShow, unit as withUnit } from "../text";
import type { Mark } from "../../forms/types";
import { cutSaid, footNames, logSaid } from "./foot";
import {
  along,
  darkRows,
  faint,
  isLog,
  limitOf,
  marksOf,
  names,
  noteAt,
  noted,
  place,
  plain,
  pooled,
  said,
  stepValues,
  type One,
  yearSaid,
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
    lo = Math.min(...all, ...(lim?.on === "across" ? [lim.low] : [])),
    hi = Math.max(...all, ...(lim?.on === "across" ? [lim.high] : [])),
    c = g.col("at"),
    log = isLog(g, true) && lo > 0,
    x = scale(lo, hi === lo ? lo + 1 : hi, a, b, log),
    own = all.map((v) => ({ v, text: place(g, v) }));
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
    return { lo: a, hi: b, ticks: T.filter((_, i) => i % by === 0).map((t) => ({ v: t.v, text: t.v < 0.001 ? plain(t.v, 0, true) : t.text })) };
  }
  const own = ownEnds(g.name("v"), has);
  return own ? { lo: own[0], hi: own[1], ticks: ticks(own[0], own[1], n) } : roomy(lo > 0 && lo < hi * 0.4 ? 0 : lo, hi, n);
}
/** Out to round numbers, but with no empty band over the marks: a scale of readings up to 101 prints 100 last and doesn't run on to 125. */
export function roomy(lo: number, hi: number, n: number): { lo: number; hi: number; ticks: Tick[] } {
  const [a, b] = nice(lo, hi, n),
    T = ticks(a, b, n),
    step = T.length > 1 ? T[1]!.v - T[0]!.v : b - a,
    from = lo - a > step * 0.55 ? lo - (hi - lo) * 0.04 : a,
    to = b - hi > step * 0.55 ? hi + (hi - lo) * 0.04 : b;
  return { lo: from, hi: to, ticks: T.filter((t) => t.v >= from - 1e-9 && t.v <= to + 1e-9) };
}
/** Words that tell of something going from one state to another, so that a reader looks for where it started. */
export const CHANGED =
  /\b(?:r[io]se[sn]?|rising|fell|fall(?:s|en|ing)?|dropp?(?:ed|s|ing)?|gr[eo]w(?:s|n|ing|th)?|gain(?:ed|s)?|lost|los(?:es|ing)|increas\w+|decreas\w+|improv\w+|declin\w+|climb\w*|doubl\w+|halv\w+|tripl\w+|chang\w+|cut|caught up|up|down|from|went|got|became|shrank|recover\w+)\b/i;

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
    tags = list.flatMap((name, r) => {
      const m = last[r];
      if (!m) return [];
      const b = dark.includes(r),
        text: Line[] = [
          ...(list.length > 1 ? fitRows(s, name, most, b ? "b" : "r", 3).map((t): Line => ({ text: t, weight: b ? "b" : "r", row: true })) : []),
          { text: said(g, m), weight: b ? "f" : "r", ...(b ? { size: s.phone ? 21 : 24 } : { tone: "muted" as const }) },
        ];
      return [{ r, m, text, size: s.size(text) }];
    }),
    ends = tags.map((t) => t.m.v!),
    // Three lines or more that all end at one height can't be told apart there: each has its name where it stands highest.
    level = tags.length > 2 && Math.max(...ends) - Math.min(...ends) < (side.hi - side.lo) * 0.01,
    margin = s.words && !level ? Math.max(0, ...tags.map((t) => t.size.w)) + 14 : 6,
    right = s.w - margin;

  const title = g.name("v"),
    top = nameRoom(s, title) + s.head,
    tall = s.tall
      ? s.tall - top - (s.words ? 40 : 8)
      : Math.max(
          s.phone ? 250 : 330,
          tags.reduce((a, t) => a + t.size.h + 6, 0),
        ),
    foot = top + tall,
    y = scale(side.lo, side.hi, foot, top, isLog(g) && side.lo > 0),
    { x, ticks: T } = footScale(g, left + (s.words ? 12 : 4), right - 6, s.phone);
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
  const lim = limitOf(g);
  if (lim) {
    if (lim.on === "values" && lim.low !== lim.high) hatch(s, left, right, y(lim.high), y(lim.low));
    const at = lim.on === "values" ? [y(lim.low), y(lim.high)] : [x(lim.low), x(lim.high)];
    for (const p of new Set(at)) {
      s.line("guides", lim.on === "values" ? `M${r1(left)} ${r1(p)}H${r1(right)}` : `M${r1(p)} ${r1(top)}V${r1(foot)}`, "gx-guide");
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
  const pts: At[] = [];
  for (const k of [...list.keys()].sort((a, b) => Number(dark.includes(a)) - Number(dark.includes(b)))) {
    const own = along(g, all, k),
      tone = dark.includes(k) ? "strong" : "soft",
      layer = tone === "strong" ? "finding" : "groups",
      at = own.map((m) => (m.v === null ? null : ({ m, x: x(m.at!), y: y(m.v) } as At))),
      d = at.map((p, i) => (p ? `${at[i - 1] ? "L" : "M"}${r1(p.x)} ${r1(p.y)}` : "")).join(""),
      real = at.filter((p): p is At => !!p);
    s.add(layer, `<path class="gx-l gx-fine gx-s-${tone}" style="--w:${tone === "strong" ? 2.6 : 2}px;stroke-linecap:round" d="${d}"/>`);
    real.forEach((p, i) => {
      if (i && at[at.indexOf(p) - 1]) s.room.line([real[i - 1]!.x, real[i - 1]!.y], [p.x, p.y], 2);
    });
    // Each reading is seen while they stand apart. After that the line is enough, with a dot where it ends.
    const each = real.length <= 1 || (right - left) / real.length > (s.phone ? 12 : 16),
      dots = real.filter((p, i) => each || i === real.length - 1 || (!at[at.indexOf(p) - 1] && !at[at.indexOf(p) + 1]));
    s.marks(
      layer,
      tone,
      dots.map((p): [number, number] => [p.x, p.y]),
      s.phone ? 3 : 3.4,
      { halo: true },
    );
    for (const p of dots) s.room.dot(p.x, p.y);
    pts.push(...real);
  }

  /* Each name stands at the height its line ends, moved only as far as the next name needs. */
  const spots = tags.map((t) => ({ ...t, y: y(t.m.v!) })).sort((a, b) => a.y - b.y);
  spread(spots, top - 6, foot + 8);
  if (s.words && !level)
    for (const t of spots) {
      const end: [number, number] = [x(t.m.at!), y(t.m.v!)],
        layer = dark.includes(t.r) ? "finding" : "groups";
      if (Math.abs(t.y - end[1]) > 9 || end[0] < right - 30)
        s.line(layer, `M${r1(end[0] + 6)} ${r1(end[1])}L${r1(right + 6)} ${r1(t.y)}`, "gx-lead gx-faded");
      s.write(layer, t.text, right + 11, t.y - t.size.h / 2, "start", { halo: true });
    }

  /* What the line starts at, for the dark ones, where there is a clear place for it. */
  const box = { x: left + 2, y: top - 4, w: right - left - 4, h: foot - top + 2 };
  if (level)
    for (const t of tags) {
      const p = pts.filter((q) => q.m.row === t.r).sort((a, b) => a.y - b.y)[0]!,
        b = dark.includes(t.r),
        put = (text: string, max: number) => near(s, b ? "finding" : "groups", text, { ...p, r: 4 }, box, { bold: b, far: 90, max, prefer: [0, -1] });
      // Where there is no room for both, the number goes and the name stays.
      if (s.words && !put(`${list[t.r]}, ${said(g, p.m)}`, 110) && !put(list[t.r]!, 70)) s.asides.push(`${list[t.r]}: ${said(g, p.m)} at most.`);
    }
  /* And the places along the bottom that the finding is about: October's peak and December's low. */
  const // A title about a peak has its number at the top of each dark line.
    tops = /\bpeak(?:s|ed|ing)?\b/i.test(titleOf(g)) ? dark.map((k) => pts.filter((p) => p.m.row === k).sort((a, b) => a.y - b.y)[0]) : [];
  for (const p of level ? [] : pts)
    if (dark.includes(p.m.row) && (told.includes(place(g, p.m.at)) || tops.includes(p)) && last[p.m.row]?.at !== p.m.at) {
      const by = pts.filter((q) => q.m.row === p.m.row && Math.abs(q.x - p.x) > 0.1).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
      near(s, "finding", said(g, p.m), { ...p, r: 4 }, box, { bold: true, far: 14, prefer: [0, by && by.y < p.y ? 1 : -1] });
    }
  for (const k of level || told.length || tops.length || !CHANGED.test(titleOf(g)) ? [] : dark.length ? dark : list.length === 1 ? [0] : []) {
    const own = pts.filter((p) => p.m.row === k);
    if (own.length < 2) continue;
    const up = own[1]!.y < own[0]!.y;
    near(s, "finding", said(g, own[0]!.m), { ...own[0]!, r: 4 }, box, { bold: true, far: 14, prefer: [0, up ? 1 : -1] });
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
  return pts.map((p) => ({ x: p.x, y: p.y, k: p.m.k, shade: dark.includes(p.m.row) ? "strong" : "soft" }));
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
  // A day has no number to print beside its name.
  if (l.on === "across" && (g.col("at")?.type === "date" || (l.low === l.high && stepValues(g).includes(l.low)))) return l.name.trim();
  const dp = Math.max(...[l.low, l.high].map((v) => (String(v).split(".")[1] ?? "").length)),
    num = (v: number, bare = false) => {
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
