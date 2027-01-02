import { fine, fitRows, near, titleOf } from "@/lib/graphs/forms/kit";
import type { Mark } from "@/lib/graphs/forms/types";
import { fitLine } from "@/lib/graphs/num";
import { r1 } from "../marks";
import { cutSaid, logSaid } from "./foot";
import { under as below } from "@/lib/graphs/forms/kit";
import { footAxis, leftAxis, leftRoom, nameRoom } from "../plane";
import { decades, decadeTicks, scale, type Tick } from "../scale";
import type { Graph, Line, Scene, Shade } from "../scene";
import { date, dateShow } from "../text";
import { darkRows, downLine, frameOf, isLog, limitOf, marksOf, names, noteAt, noted, shade, ticksOn, yearSaid } from "./marks";
import { axisKind, limitSaid, roomy, spread } from "./lines";
import { linksSaid } from "./linked";
import { shadesNamed } from "./rows";

/** Two measures for each thing, every one a dot, both scales named. The straight line is there only where the write-up fits one, and is fitted to the dots on show. */
export function cloud(s: Scene, g: Graph): Mark[] {
  const all = marksOf(g).filter((m) => m.v !== null && m.at !== null),
    lim = limitOf(g),
    X = all.map((m) => m.at!),
    Y = all.map((m) => m.v!),
    theirs = frameOf(g),
    ends = (
      V: number[],
      extra: number[],
      n: number,
      log: boolean,
      own?: readonly number[],
      across = false,
    ): { lo: number; hi: number; ticks: Tick[] } => {
      const has = [...V, ...extra],
        lo = Math.min(...has),
        hi = Math.max(...has);
      if (log && lo > 0) {
        const [a, b] = decades(lo, hi);
        return { lo: a, hi: b, ticks: decadeTicks(a, b) };
      }
      if (own) {
        const [a, b] = [Math.min(...own, lo), Math.max(...own, hi)];
        return { lo: a, hi: b, ticks: ticksOn(g, a, b, n, across) };
      }
      return roomy(lo > 0 && lo < hi * 0.3 ? 0 : lo, hi === lo ? lo + 1 : hi, n, g, across);
    },
    // One line through every dot is no line of any one group's, and on a log scale it would bend.
    L = g.r.set?.fit && !isLog(g) && !isLog(g, true) && (names(g).length < 2 || names(g).length === all.length) ? fitLine(X, Y) : null,
    // The scale holds the whole of the fitted line too.
    fitted = L ? [Math.min(...X), Math.max(...X)].map((v) => L.start + L.slope * v) : [],
    ey = ends([...Y, ...fitted], lim?.on === "values" ? [lim.low, lim.high] : [], s.phone ? 4 : 5, isLog(g), theirs?.up),
    ex = ends(X, lim?.on === "across" ? [lim.low, lim.high] : [], s.phone ? 4 : 7, isLog(g, true), theirs?.along, true),
    left = leftRoom(s, ey.ticks),
    sheet = !s.phone && !s.tall,
    // Beside the student's own graph the plot has the proportions theirs has.
    right = theirs && sheet ? Math.min(s.w - 14, left + 18 + 470 * theirs.wide) : s.w - 14,
    title = g.name("v"),
    list = names(g),
    dark = darkRows(g),
    each = list.length === all.length,
    // Several dots for each name are groups: three of them have a shade each, and past that the finding's own stands out from the rest. Every shade is named.
    groups =
      !each && list.length > 1
        ? [...list.keys()].sort(
            (a, b) => (dark.includes(b) ? 1 : 0) - (dark.includes(a) ? 1 : 0) || (dark.includes(a) ? dark.indexOf(a) - dark.indexOf(b) : a - b),
          )
        : [],
    tone = (row: number): Exclude<Shade, "ink"> =>
      groups.length
        ? groups.length > 3
          ? ((["strong", dark.length > 1 ? "soft" : "strong"] as const)[dark.indexOf(row)] ?? (dark.length > 1 ? "quiet" : "soft"))
          : (["strong", "soft", "quiet"] as const)[groups.indexOf(row)]!
        : list.length > 1 && dark.length
          ? shade(g, row)
          : "strong",
    told = groups.length > 3 ? Math.max(1, Math.min(2, dark.length)) : groups.length,
    keys = groups.slice(0, told + 1),
    under = nameRoom(s, title) + s.head,
    top = groups.length
      ? shadesNamed(
          s,
          keys.map((row, i) => ({ shade: tone(row), name: i === told ? `The other ${groups.length - told}` : list[row]! })),
          under,
        ) + 4
      : under,
    foot = top + (s.tall ? s.tall - top - (s.words ? 40 : 8) : theirs && sheet ? (right - left - 18) / theirs.wide + 6 : s.phone ? 270 : 360),
    x = scale(ex.lo, ex.hi, left + 10, right - 8, isLog(g, true) && ex.lo > 0),
    // Less is more on some scales: a star's magnitude, a finishing place. The better end is at the top there, as the trade draws it.
    y = g.r.flip ? scale(ey.lo, ey.hi, top, foot - 6, isLog(g) && ey.lo > 0) : scale(ey.lo, ey.hi, foot - 6, top, isLog(g) && ey.lo > 0),
    box = { x: left + 2, y: top - 4, w: right - left, h: foot - top + 2 };
  leftAxis(s, y, ey.ticks, left, right, title, 0, { grid: true });
  s.h = s.words
    ? footAxis(
        s,
        x,
        ex.ticks.map((t) => ({ ...t, text: yearSaid(g, t.v) ?? t.text })),
        foot,
        left,
        right,
        g.name("at"),
        {},
      )
    : (s.tall ?? foot + 8);
  logSaid(s, g);
  if (g.r.flip && s.words && !s.tall) below(s, "The upright scale runs downwards: the smallest number is at the top.");
  else if (!isLog(g)) cutSaid(s, g, ey, ey.ticks, "The upright scale");
  if (!isLog(g, true) && g.col("at")?.type !== "date") cutSaid(s, g, ex, ex.ticks, "The scale along the bottom", "");
  if (ey.lo < 0 && ey.hi > 0) s.line("ground", `M${r1(left)} ${r1(y(0))}H${r1(right)}`, "gx-axis");
  if (ex.lo < 0 && ex.hi > 0) s.line("ground", `M${r1(x(0))} ${r1(top)}V${r1(foot)}`, "gx-axis");
  if (lim) {
    for (const v of new Set([lim.low, lim.high])) if (lim.on === "values") s.line("guides", `M${r1(left)} ${r1(y(v))}H${r1(right)}`, "gx-guide");
  }
  const rad = all.length > 300 ? 1.9 : all.length > 80 ? 2.6 : s.phone ? 3.6 : 4.4,
    pts = all.map((m) => ({ m, x: x(m.at!), y: y(m.v!), on: 0 }));
  // Dots at one place would be seen as one. They are set side by side wherever they stay clear of all the others and near their own place on the scale: seven singers with 3
  // rehearsals mustn't look like singers with 2.3 to 3.7. Otherwise the dot says how many it is.
  const heaps = new Map<string, typeof pts>();
  for (const p of theirs || all.length > 300 ? [] : pts) heaps.set(`${r1(p.x)} ${r1(p.y)}`, [...(heaps.get(`${r1(p.x)} ${r1(p.y)}`) ?? []), p]);
  const several = [...heaps.values()].filter((h) => h.length > 1),
    half = (p: (typeof pts)[number]) => ((heaps.get(`${r1(p.x)} ${r1(p.y)}`)?.length ?? 1) - 1) * (rad + 0.5),
    beside = (p: (typeof pts)[number]) => Math.min(...pts.map((q) => Math.abs(q.x - p.x)).filter((d) => d > 1)),
    fit = several.every(
      (h) =>
        (h.length < 4 || half(h[0]!) <= beside(h[0]!) / 4) &&
        pts.every((q) => h.includes(q) || Math.abs(q.y - h[0]!.y) >= 2 * rad || Math.abs(q.x - h[0]!.x) >= half(h[0]!) + half(q) + 2 * rad + 1),
    );
  if (fit) for (const h of several) for (const [i, p] of h.entries()) p.on = (i - (h.length - 1) / 2) * (2 * rad + 1);
  if (several.length && s.words)
    below(
      s,
      fit
        ? "Dots that share one place are set side by side."
        : several.length < 7
          ? "Where dots share one place, \u00d7 and a number say how many."
          : "Some dots lie on one another, as they share one place.",
      true,
    );
  for (const t of ["quiet", "soft", "strong"] as const) {
    const own = pts.filter((p) => tone(p.m.row) === t);
    s.marks(
      t === "strong" ? "finding" : "marks",
      t,
      own.map((p): [number, number] => [p.x + p.on, p.y]),
      rad,
      { halo: all.length <= 80 },
    );
  }
  for (const p of pts) s.room.dot(p.x + p.on, p.y);
  if (!fit && several.length < 7 && s.words)
    for (const h of several) near(s, "groups", `\u00d7${h.length}`, { x: h[0]!.x, y: h[0]!.y, r: rad + 1 }, box, { far: 14, prefer: [0, -1] });
  if (L) {
    const [a, b] = [Math.min(...X), Math.max(...X)].map((v, i) => [x(v), y(fitted[i]!)] as const);
    fine(s, "finding", "ink", `M${r1(a![0])} ${r1(a![1])}L${r1(b![0])} ${r1(b![1])}`, 1.7);
    s.room.line(a!, b!, 2, true);
  }
  if (lim && s.words)
    near(s, "guides", limitSaid(g), lim.on === "values" ? { x: right - 40, y: y(lim.high), r: 2 } : { x: x(lim.high), y: top + 10, r: 2 }, box, {
      far: 60,
    });
  // How the two go together, in the title's own number, beside the line or in the clearest corner.
  for (const q of s.words ? linksSaid(g, titleOf(g)).slice(0, 1) : []) {
    const big = s.phone ? 21 : 25;
    if (L) {
      const [a, b] = [Math.min(...X), Math.max(...X)],
        spots = [0.62, 0.38, 0.8, 0.2].map((t) => a + (b - a) * t),
        prefer: [number, number] = L.slope < 0 ? [0.7, -1] : [-0.7, -1];
      if (spots.some((v) => near(s, "finding", q.text, { x: x(v), y: y(L.start + L.slope * v), r: 3 }, box, { big: q.big, far: 170, prefer })))
        continue;
    }
    const lines: Line[] = [{ text: q.big, weight: "f", size: big }, { text: q.text }],
      corners: [number, number][] = [
        [box.x + 10, box.y + 6],
        [box.x + box.w - 10, box.y + 6],
        [box.x + box.w - 10, box.y + box.h - 14],
        [box.x + 10, box.y + box.h - 14],
      ],
      order = (L ? L.slope : 1) < 0 ? [1, 3, 0, 2] : [0, 2, 1, 3];
    if (!order.some((k) => s.callout("finding", [lines], { x: corners[k]![0], y: corners[k]![1], r: 1 }, box, { line: false, only: true, far: 40 })))
      below(s, `${q.text.replace(/^./, (c) => c.toUpperCase())}: ${q.big}.`);
  }
  const n = noted(
      g,
      pts.map((p) => p.m),
    ),
    at = n && pts.find((p) => p.m === n.m);
  if (s.words) {
    // Names: every one where each dot is a thing by itself and they are few, and otherwise those the finding is about.
    const show = pts.filter((p) => each && list[p.m.row] && (dark.includes(p.m.row) || list.length <= (s.phone ? 9 : 14)));
    for (const p of show.sort((a, b) => Number(dark.includes(b.m.row)) - Number(dark.includes(a.m.row))))
      near(s, dark.includes(p.m.row) ? "finding" : "groups", list[p.m.row]!, { x: p.x + p.on, y: p.y, r: rad + 1 }, box, {
        bold: dark.includes(p.m.row),
        far: 34,
        max: s.phone ? 110 : 160,
        others: pts.filter((q) => q !== p).map((q) => [q.x + q.on, q.y] as const),
      });
    if (at) noteAt(s, g, { x: at.x + at.on, y: at.y, r: rad + 1 }, box, 100, s.phone ? 120 : 180);
  }
  if (lim?.on === "across") for (const v of new Set([lim.low, lim.high])) downLine(s, "guides", x(v), top, foot, "gx-guide");
  s.shown = {
    frame: [left + 10, top, right - 8, foot - 6],
    sheet,
    words: !!s.words,
    lying: false,
    along: axisKind(g),
    up: isLog(g) && ey.lo > 0 ? "tens" : "numbers",
    ends: { along: [ex.lo, ex.hi], up: [ey.lo, ey.hi] },
    places: [],
    // Dots that are each a thing by themselves are one set.
    sets: groups.length ? list.map((name) => ({ name, drawn: "dots" })) : [{ name: "", drawn: "dots" }],
    marks: pts.map((p) => ({ set: groups.length ? p.m.row : 0, at: p.m.at!, part: "v", x: p.x, y: p.y })),
    joins: [],
    bars: [],
    ...(s.words ? { titles: { along: g.name("at"), up: title } } : {}),
    guides: L
      ? [
          [
            [x(Math.min(...X)), y(fitted[0]!)],
            [x(Math.max(...X)), y(fitted[1]!)],
          ],
        ]
      : [],
  };
  return pts.map((p) => ({ x: p.x + p.on, y: p.y, k: p.m.k, shade: tone(p.m.row) }));
}

/** Dated events, each at its own height down one line of time, the earliest at the top, with the day and what happened beside it. */
export function dates(s: Scene, g: Graph): Mark[] {
  const all = marksOf(g)
      .filter((m) => m.at !== null)
      .sort((a, b) => a.at! - b.at!),
    list = names(g),
    dark = darkRows(g),
    show = dateShow(g.col("at")?.v ?? []),
    when = all.map((m) => date(m.at!, show)),
    axis = (s.words ? Math.max(...when.map((t) => s.m(t, s.tag, "b"))) : 0) + 22,
    text = all.map((m) =>
      fitRows(s, list[m.row]!, s.w - axis - 26, dark.includes(m.row) ? "b" : "r", 3).map(
        (t): Line => ({ text: t, weight: dark.includes(m.row) ? "b" : "r", row: true }),
      ),
    ),
    size = text.map((t) => s.size(t)),
    need = size.reduce((a, q) => a + q.h + 12, 0),
    top = 8 + s.head,
    tall = s.tall ? s.tall - 16 : Math.max(need, all.length * (s.phone ? 40 : 38)),
    a = all[0]!.at!,
    b = all.at(-1)!.at!,
    y = scale(a, b === a ? a + 1 : b, top + 10, top + tall - 10),
    spots = all.map((m, i) => ({ m, i, y: y(m.at!), size: size[i]! }));
  if (s.words) spread(spots, top - 4, top + tall + 6, 10);
  // Events on one day, or a day or two apart, stand side by side: under one dot there would seem to be one of them.
  const rad = s.phone ? 4.6 : 5.2,
    put: { x: number; y: number }[] = [];
  for (const q of spots) {
    const at = y(q.m.at!),
      free = [axis, axis + 2 * rad + 1].find((x) => put.every((o) => Math.hypot(o.x - x, o.y - at) > 2 * rad));
    put.push({ x: free ?? axis, y: at });
  }
  s.line("ground", `M${r1(axis)} ${r1(y(a))}V${r1(y(b))}`, "gx-axis");
  for (const [k, q] of spots.entries()) {
    const on = dark.includes(q.m.row),
      at = y(q.m.at!),
      layer = on ? "finding" : "groups";
    s.marks(layer, on ? "strong" : "soft", [[put[k]!.x, at]], rad, { halo: true });
    if (!s.words) continue;
    if (Math.abs(q.y - at) > 3)
      s.line(
        layer,
        `M${r1(Math.min(put[k]!.x + 8, axis + 18))} ${r1(at)}L${r1(axis + 18)} ${r1(q.y)}M${r1(axis - 8)} ${r1(at)}L${r1(axis - 14)} ${r1(q.y)}`,
        "gx-lead gx-faded",
      );
    s.write(layer, [{ text: when[q.i]!, weight: on ? "b" : "r", tone: on ? "ink" : "muted" }], axis - 17, q.y - s.tag * 0.62, "end");
    s.write(layer, text[q.i]!, axis + 22, q.y - q.size.h / 2, "start");
  }
  s.h = s.tall ?? top + tall + 8;
  return spots.map((q, k) => ({ x: put[k]!.x, y: y(q.m.at!), k: q.m.k, shade: dark.includes(q.m.row) ? "strong" : "soft" }));
}
