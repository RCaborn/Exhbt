import { fine, fitRows, near, titleOf, under } from "@/lib/graphs/forms/kit";
import type { Mark } from "@/lib/graphs/forms/types";
import { runsFrom, tangles } from "@/lib/graphs/tangled";
import { footAxis, nameRoom, nameRows, tickSize } from "../plane";
import { r1 } from "../marks";
import type { Box } from "../place";
import { scale, ticks, type Scale, type Tick } from "../scale";
import { LEAD, type Graph, type Line, type Scene } from "../scene";
import { wrap } from "../text";
import { cutSaid } from "./foot";
import { besideLines } from "./line-inside";
import { axisKind, CHANGED, hatch, limitSaid, sideScale, spanOf, withNamed } from "./lines";
import {
  along,
  clockOf,
  crowd,
  crowded,
  crowdKey,
  darkRows,
  faint,
  frameOf,
  isLog,
  limitOf,
  marksOf,
  midBeside,
  midSaid,
  midsOf,
  names,
  noteAt,
  noted,
  place,
  pooled,
  quietRows,
  said,
  setting,
  shapeOf,
  stepValues,
  type One,
} from "./marks";
import { placesSaid, SIDES, toldOf } from "./pointed";

/**
 * A line down a core or up a mast (asked-down.ts), drawn the way it is read there: the surface at the top and the depths under it, or the ground at the foot and the heights over it, with the numbers
 * along the bottom. All that a line has (lines.ts) it has here too. Lines that can each be named beside themselves share one plot. Where they run through one another each has a strip of its own,
 * side by side on one scale, as a pollen diagram has them, and its name stands at the head of its strip.
 */
type At = { m: One; x: number; y: number };
type Strip = { rows: number[]; x: Scale; left: number; right: number; top: number; foot: number; y: Scale };

/** Which way the scale goes, or null where the line runs along the bottom as any other does. Beside the student's own graph it stands as theirs does. */
export const downOf = (g: Graph): "down" | "up" | null =>
  shapeOf(g) === "lines" && !frameOf(g) && !isLog(g, true) ? setting<"down" | "up" | "">(g, "down", "") || null : null;

/** From the surface or the ground on, where the first reading is near enough to it for that to leave no empty half. */
function reachOf(g: Graph): { lo: number; hi: number; cut: boolean } {
  const all = stepValues(g),
    [lo, hi] = [Math.min(...all), Math.max(...all)];
  if (g.col("at")?.levels) return { lo, hi: hi === lo ? lo + 1 : hi, cut: false };
  if (hi <= 0) return { lo, hi: lo > hi * 2 ? lo - 1 : 0, cut: false };
  return lo >= 0 && lo <= hi * 0.5
    ? { lo: 0, hi, cut: false }
    : { lo, hi: hi === lo ? lo + 1 : hi, cut: lo > 0 && setting<string>(g, "down", "") === "down" };
}
/** The depths that are printed, none on another: those the title names first, then the two ends. */
function depthTicks(g: Graph, y: Scale, high: number): Tick[] {
  const all = stepValues(g),
    names1 = !!g.col("at")?.levels,
    title = titleOf(g),
    told = new Set(names1 ? placesSaid(g, title).map((p) => p.at) : []),
    own = all.map(
      (v): Tick => ({
        v,
        text: place(g, v),
        ...(told.has(v) && told.size < 4 ? { named: true as const } : {}),
      }),
    ),
    room = Math.max(2, Math.floor(Math.abs(y(y.hi) - y(y.lo)) / (high * 2.4))),
    T = names1
      ? own
      : withNamed(
          g,
          all.length <= Math.min(13, room * 1.5)
            ? [...(y.lo === 0 && all[0] !== 0 ? [{ v: 0, text: place(g, 0) }] : []), ...own]
            : ticks(y.lo, y.hi, Math.min(8, room)),
        ),
    kept: Tick[] = [];
  for (const t of [...T].sort((a, b) => rank(b) - rank(a) || a.v - b.v)) if (kept.every((k) => Math.abs(y(k.v) - y(t.v)) >= high)) kept.push(t);
  return kept.sort((a, b) => a.v - b.v);
  function rank(t: Tick): number {
    return t.named ? 2 : t === T[0] || t === T.at(-1) ? 1 : 0;
  }
}

/** Whether two lines of one shade cross, so that after it either could be the other. */
function mixed(g: Graph, all: readonly One[], rows: readonly number[]): boolean {
  const v = all.flatMap((m) => (m.v === null ? [] : [m.v])),
    a = stepValues(g),
    y = scale(Math.min(...v), Math.max(...v), 0, 1, isLog(g) && Math.min(...v) > 0),
    x = scale(a[0]!, a.at(-1)!, 0, 1),
    dark = darkRows(g);
  return tangles(
    rows.map((r) => {
      const own = along(g, all, r);
      return runsFrom(
        own.map((m) => ({ x: x(m.at!), y: m.v === null ? NaN : y(m.v) })),
        (p, i) => !Number.isNaN(p.y) && own[i - 1]!.v !== null,
      ).filter((run) => !Number.isNaN(run[0]!.y));
    }),
  ).some(([p, q]) => dark.includes(rows[p]!) === dark.includes(rows[q]!));
}

export function down(s: Scene, g: Graph): Mark[] {
  const all = marksOf(g),
    list = names(g),
    span = spanOf(g),
    quiet = quietRows(g),
    dark = list.length === 1 ? [0] : span ? [span.mid] : darkRows(g),
    rows = list.map((_, r) => r).filter((r) => r !== span?.low && r !== span?.high && !quiet.has(r) && all.some((m) => m.row === r && m.v !== null)),
    readings = pooled(g) ? g.val("v").flatMap((v, i) => (v === null || g.val("at")[i] === null ? [] : [{ i, v }])) : [],
    of = g.col("name")?.v ?? [],
    X = g.val("at"),
    mids = midsOf(g),
    tells = mids.length ? null : toldOf(g),
    title = titleOf(g),
    turned = CHANGED.test(title) || /\d\S*\s+(?:\p{L}+\s+)?to\s+[\u00a3$\u20ac\u2212-]?\d/u.test(title),
    bare =
      !!tells &&
      (/\bfrom\b[^,;:]*\bto\b/i.test(title) || CHANGED.test(title.replace(/\b(?:from|up|down)\b/gi, " "))) &&
      ![tells.marks.length, tells.crossed.length, tells.limit, tells.side, tells.gaps, tells.moves, tells.other].some(Boolean),
    first = new Set(tells?.marks.filter((q) => rows.includes(q.m.row)).map((q) => q.m.k) ?? []),
    tied = new Set(tells?.marks.filter((q) => q.own).map((q) => q.m.k) ?? []),
    // The one number of a line that is large: of a change what it came to, as the title tells it, and otherwise what the title says first. Which of the two lies deeper is a detail.
    focus = new Map(
      dark.flatMap((r): [number, number][] => {
        const own = tells?.marks.filter((q) => q.m.row === r) ?? [];
        if (!own.length || tells?.gaps || tells?.moves || (tells?.limit && own.every((q) => !tied.has(q.m.k)))) return [];
        return [[r, own.reduce((a, q) => ((turned ? q.at > a.at : q.at < a.at) ? q : a)).m.k]];
      }),
    ),
    lim = limitOf(g),
    those = tells?.side && lim ? all.filter((m) => m.v !== null && SIDES[tells.side!](m.v, lim)) : [],
    few = those.length && those.length < all.filter((m) => m.v !== null).length ? new Set(those.map((m) => m.k)) : null,
    values = [...all.flatMap((m) => (m.v === null ? [] : [m.v])), ...readings.map((q) => q.v)],
    z = tickSize(s),
    up = setting<string>(g, "down", "") === "up",
    reach = reachOf(g),
    level = !!g.col("at")?.levels;

  /* The plot, or one for each line. */
  const title1 = g.name("at"),
    head0 = nameRoom(s, title1) + s.head,
    depthScale = (top: number, foot: number): Scale => {
      const pad = level ? 9 : 6,
        [a, b] = [top + (level || reach.lo !== 0 || up ? pad : 0), foot - (up && reach.lo === 0 && !level ? 0 : pad)];
      return up ? scale(reach.lo, reach.hi, b, a) : scale(reach.lo, reach.hi, a, b);
    },
    longest = (t: readonly Tick[]) => (s.words ? Math.ceil(Math.max(0, ...t.map((q) => s.m(q.text, z, q.named ? "b" : "r")))) + 12 : 4),
    left = Math.max(...[1.35, 2.7, 5.4].map((k) => longest(depthTicks(g, depthScale(0, 400), z * k)))),
    foot1 = z * LEAD + 14,
    /** What a tile keeps under its plot: the numbers and the measure. */
    under1 = s.words ? Math.ceil(14 + z * 1.4 + wrap(g.name("v"), s.w, z, "r", s.m).length * z * 1.24) : 8,
    pane = (): Strip[] => {
      const top = head0,
        foot = top + (s.tall ? s.tall - top - under1 : s.phone ? 330 : 380),
        side = sideScale(g, values, s.phone ? 4 : 6),
        right = s.w - Math.max(6, s.words ? s.m(side.ticks.at(-1)?.text ?? "", z, "r") / 2 + 2 : 0);
      return [{ rows, left, right, top, foot, y: depthScale(top, foot), x: scale(side.lo, side.hi, left + 6, right - 6, isLog(g) && side.lo > 0) }];
    },
    line = (S: Strip, r: number): (At | null)[] => along(g, all, r).map((m) => (m.v === null ? null : { m, x: S.x(m.v), y: S.y(m.at!) })),
    runsOf = (S: Strip, r: number): [number, number][][] =>
      runsFrom(
        line(S, r).map((p) => ({ x: p?.x ?? NaN, y: p?.y ?? NaN })),
        (p, i) => !Number.isNaN(p.x) && line(S, r)[i - 1] !== null,
      )
        .filter((run) => !Number.isNaN(run[0]!.x))
        .map((run) => run.map((p): [number, number] => [p.x, p.y])),
    weight = (r: number) => (dark.includes(r) ? ("b" as const) : ("r" as const)),
    limitLines = (S: Strip): [[number, number], [number, number]][] =>
      [...new Set(lim ? [lim.low, lim.high] : [])].map((v) =>
        lim!.on === "values"
          ? [
              [S.x(v), S.top],
              [S.x(v), S.foot],
            ]
          : [
              [S.left, S.y(v)],
              [S.right, S.y(v)],
            ],
      );
  type Tag = { r: number; text: Line[]; x: number; y: number };
  /** Where each name stands beside its own line, or null where one of them has no such place. A picture without words is parted as the one with them is. */
  const inside = (S: Strip): Tag[] | null => {
    if (list.length < 2) return [];
    const tags = rows.map((r) => {
        const text = fitRows(s, list[r]!, s.phone ? 120 : 190, weight(r), 2).map((t): Line => ({ text: t, weight: weight(r), row: true }));
        return { r, text, ...s.size(text) };
      }),
      at = (m: One): [number, number] => [S.x(m.v!), S.y(m.at!)],
      spots = besideLines(
        tags.map((t) => ({ runs: runsOf(S, t.r), w: t.w, h: t.h, dark: dark.includes(t.r) })),
        { x: S.left + 4, y: S.top + 2, w: S.right - S.left - 6, h: S.foot - S.top - 6 },
        {
          behind: readings.map((q): [number, number] => [S.x(q.v), S.y(X[q.i]!)]),
          keep: [
            ...all.filter((m) => first.has(m.k)).map(at),
            ...mids.filter((q) => dark.includes(q.row)).map((q): [number, number] => [S.x(q.v), (S.y(q.from) + S.y(q.to)) / 2]),
            ...(tells?.gaps ?? []).map(({ a, b }): [number, number] => [(at(a)[0] + at(b)[0]) / 2, at(a)[1]]),
          ],
          guides: [
            ...limitLines(S),
            ...mids.map((q): [[number, number], [number, number]] => [
              [S.x(q.v), S.y(q.from)],
              [S.x(q.v), S.y(q.to)],
            ]),
            ...(tells?.gaps ?? []).map(({ a, b }): [[number, number], [number, number]] => [at(a), at(b)]),
          ],
        },
      );
    return spots && (s.words ? tags : []).map((t, i) => ({ r: t.r, text: t.text, ...spots[i]! }));
  };
  // A gap between two lines can only be seen where both are on one plot.
  const whole = pane(),
    apart = rows.length > 1 && !tells?.gaps && mixed(g, all, rows),
    tags0 = apart ? null : inside(whole[0]!),
    tags: Tag[] = tags0 ?? [];
  let strips = whole,
    side = sideScale(g, values, s.phone ? 4 : 6);
  const inStrips = !tags0;
  if (inStrips) {
    const wide = s.w - left - 4,
      word = Math.max(...rows.flatMap((r) => list[r]!.split(/\s+/).map((w) => s.m(w, s.tag, weight(r))))),
      least = Math.max(s.phone ? 84 : 116, Math.min(word + 6, wide / 2)),
      most = Math.max(1, Math.min(rows.length, Math.floor((wide + 14) / (least + 14)))),
      deep = s.tall ? 1 : Math.ceil(rows.length / most),
      cols = Math.ceil(rows.length / deep),
      { ticks: T } = (side = sideScale(g, values, wide / cols > 220 ? 4 : wide / cols > 130 ? 3 : 2)),
      gap = !s.words ? 10 : Math.max(14, (s.m(T[0]?.text ?? "", z, "r") + s.m(T.at(-1)?.text ?? "", z, "r")) / 2 + 4),
      w = (wide - gap * (cols - 1)) / cols,
      text = rows.map((r) => fitRows(s, list[r]!, w, weight(r), 3).map((t): Line => ({ text: t, weight: weight(r), row: true }))),
      high = deep > 1 ? (s.phone ? 230 : 260) : s.phone ? 330 : 380;
    let top = head0;
    strips = [];
    for (let k = 0; k < deep; k++) {
      const own = rows.slice(k * cols, (k + 1) * cols),
        head = s.words ? Math.max(...own.map((_, i) => s.size(text[k * cols + i]!).h)) + 8 : 0,
        foot = s.tall ? s.tall - under1 : top + head + high;
      own.forEach((r, i) => {
        const x0 = left + i * (w + gap),
          t = text[k * cols + i]!;
        // A tile has no room for some names, and half a name says nothing.
        if (s.words && !(s.tall && t.some((l) => l.text.endsWith("\u2026")))) tags.push({ r, text: t, x: x0, y: top + head - 8 - s.size(t).h });
        strips.push({
          rows: [r],
          left: x0,
          right: x0 + w,
          top: top + head,
          foot,
          y: depthScale(top + head, foot),
          x: scale(side.lo, side.hi, x0 + 5, x0 + w - 5, isLog(g) && side.lo > 0),
        });
      });
      top = foot + foot1 + 10;
    }
  }
  // With each line in its own strip there is no step to draw between two of them, and their two numbers say it.
  if (inStrips) for (const { a, b } of tells?.gaps ?? []) first.add(a.k).add(b.k);
  const stripOf = (r: number): Strip => strips.find((S) => S.rows.includes(r)) ?? strips[0]!,
    last = strips.at(-1)!;

  /* The scales: the depths down the side, once for each row of strips, and the numbers under every strip. */
  if (s.words && title1)
    s.write(
      "ground",
      nameRows(s, title1).map((text) => ({ text, size: z, tone: "muted" as const })),
      0,
      0,
    );
  for (const S of strips) {
    const T = depthTicks(g, S.y, z * 1.35);
    if (S.left === left)
      for (const t of T) {
        const at = S.y(t.v);
        s.line("ground", `M${r1(left - 5)} ${r1(at)}H${r1(left)}`, "gx-tick");
        if (s.words)
          s.write(
            "ground",
            [{ text: t.text, size: z, tick: true, ...(t.named ? { weight: "b" as const } : { tone: "muted" as const }) }],
            left - 9,
            at - z * 0.62,
            "end",
          );
      }
    if (inStrips)
      for (const t of T) {
        s.line("ground", `M${r1(S.left)} ${r1(S.y(t.v))}H${r1(S.right)}`, "gx-grid");
        s.room.grids.push([S.left, S.right, S.y(t.v)]);
      }
    // The surface, or the ground.
    if (!level && reach.lo === 0) s.line("ground", `M${r1(S.left)} ${r1(S.y(0))}H${r1(S.right)}`, "gx-axis");
    const own = side.ticks.filter((t) => t.v >= S.x.lo - 1e-9 && t.v <= S.x.hi + 1e-9);
    s.h = footAxis(s, S.x, own, S.foot, S.left, S.right, "", { grid: S.top });
    if (!s.words) s.h = s.tall ?? S.foot + 8;
  }
  if (s.words) {
    const right = Math.max(...strips.map((S) => S.right)),
      text = wrap(g.name("v"), right, z, "r", s.m);
    s.write(
      "ground",
      text.map((t) => ({ text: t, size: z, tone: "muted" as const })),
      right,
      last.foot + 13 + z * 1.4,
      "end",
    );
    s.h = last.foot + 13 + z * 1.4 + text.length * z * 1.24;
    if (isLog(g) && !s.tall && !/\blog/i.test(g.name("v"))) under(s, "The scale along the bottom goes up in multiples (a log scale).");
    if (!isLog(g)) cutSaid(s, g, side, side.ticks, clockOf(g) ? "The scale" : "The scale along the bottom", undefined);
    if (reach.cut && !s.tall) under(s, `The depths start at ${place(g, reach.lo)}, not at the surface.`);
  }
  if (span) under(s, `Each bar behind the line runs from the ${soft(list[span.low]!)} to the ${soft(list[span.high]!)}.`);

  /* The limit first, so that the lines lie over it. */
  const guides: [number, number][][] = [];
  for (const S of lim ? strips : []) {
    if (lim!.low !== lim!.high) {
      if (lim!.on === "values") hatch(s, S.x(lim!.low), S.x(lim!.high), S.top, S.foot);
      else hatch(s, S.left, S.right, Math.min(S.y(lim!.low), S.y(lim!.high)), Math.max(S.y(lim!.low), S.y(lim!.high)));
    }
    for (const [a, b] of limitLines(S)) {
      s.line("guides", `M${r1(a[0])} ${r1(a[1])}L${r1(b[0])} ${r1(b[1])}`, "gx-guide");
      s.room.line(a, b, 1, true);
      guides.push([a, b]);
    }
  }

  /* The readings behind an average, small and faint. */
  const r0 = s.phone ? 1.6 : 1.9,
    pile = readings.length ? crowd(g) : null,
    tall1 = (whole[0]!.foot - whole[0]!.top) / Math.max(1, stepValues(g).length),
    rm = Math.min(s.phone ? 4 : 5, (tall1 * 0.42) / Math.max(1, strips[0]!.rows.length)),
    heavy = !!pile && rm > 1.6,
    beside1 = (k: number): number => (heavy && !inStrips ? (k - (list.length - 1) / 2) * (rm * 2 + 0.6) : 0),
    toneOf = (r: number) => (dark.includes(r) ? ("strong" as const) : ("soft" as const));
  for (const r of readings.length ? rows : []) {
    const S = stripOf(r);
    if (heavy)
      crowded(
        s,
        toneOf(r),
        all.flatMap((m) =>
          m.row !== r || m.at === null
            ? []
            : [...new Set(m.from.flatMap((i) => (g.val("v")[i] === null ? [] : [g.val("v")[i]!])))].map((v) => ({
                x: S.x(v),
                y: S.y(m.at!) + beside1(r),
                n: pile!.n.get(crowdKey(r, m.at, v)) ?? 1,
              })),
        ),
        pile!.most,
        rm,
        r0,
      );
    else
      faint(
        s,
        toneOf(r),
        readings.filter((q) => (of[q.i] ?? 0) === r).map((q): [number, number] => [S.x(q.v), S.y(X[q.i]!)]),
        r0,
      );
  }

  /* The lines, the dark ones last. */
  const pts: At[] = [],
    pale: At[] = [],
    most1 = Math.max(...rows.map((r) => along(g, all, r).filter((m) => m.v !== null).length)),
    plain = new Set<number>(),
    path = (own: readonly (At | null)[]) => own.map((p, i) => (p ? `${own[i - 1] ? "L" : "M"}${r1(p.x)} ${r1(p.y)}` : "")).join("");
  if (span)
    for (const { at, lo, hi } of span.bars) {
      const S = strips[0]!,
        [a, b, c] = [S.y(at), S.x(lo.v!), S.x(hi.v!)],
        w = Math.max(2, Math.min(s.phone ? 5 : 8, ((S.foot - S.top) / span.bars.length) * 0.42));
      s.add("groups", `<path class="gx-l gx-fine gx-s-soft gx-faded" style="--w:${r1(w)}px" d="M${r1(b)} ${r1(a)}H${r1(c)}"/>`);
      s.room.line([b, a], [c, a], w);
    }
  for (const S of strips)
    for (const k of quiet) {
      const own = line(S, k);
      s.add("groups", `<path class="gx-l gx-fine gx-s-soft gx-faded" style="--w:1.3px;stroke-linecap:round" d="${path(own)}"/>`);
      const alone = own.flatMap((p, i): [number, number][] => (p && !own[i - 1] && !own[i + 1] ? [[p.x, p.y]] : []));
      if (alone.length) faint(s, "soft", alone, 1.8);
      own.forEach((p, i) => p && own[i - 1] && s.room.line([own[i - 1]!.x, own[i - 1]!.y], [p.x, p.y], 1, true));
      if (S === strips[0]) pale.push(...own.filter((p): p is At => !!p));
    }
  for (const k of [...rows].sort((a, b) => Number(dark.includes(a)) - Number(dark.includes(b)))) {
    const S = stripOf(k),
      at = line(S, k),
      real = at.filter((p): p is At => !!p),
      tone = dark.includes(k) && !few ? "strong" : "soft",
      layer = tone === "strong" ? "finding" : "groups",
      each = real.length <= 1 || (S.foot - S.top) / most1 > (s.phone ? 10 : 12),
      dots = real.filter((p, i) => each || i === real.length - 1 || (!at[at.indexOf(p) - 1] && !at[at.indexOf(p) + 1])),
      spots = (l: readonly At[]) => l.map((p): [number, number] => [p.x, p.y]),
      R = s.phone ? 3 : 3.4;
    s.add(
      layer,
      `<path class="gx-l gx-fine gx-s-${tone}" style="--w:${mids.length ? 1.3 : tone === "strong" ? 2.6 : 2}px;stroke-linecap:round" d="${path(at)}"/>`,
    );
    at.forEach((p, i) => p && at[i - 1] && s.room.line([at[i - 1]!.x, at[i - 1]!.y], [p.x, p.y], 2));
    if (few)
      for (const on of [false, true])
        s.marks(on ? "finding" : layer, on ? "strong" : "soft", spots(dots.filter((p) => few.has(p.m.k) === on)), R + 0.7, { halo: true });
    else s.marks(layer, tone, spots(dots), R, { halo: true });
    if (!each) plain.add(k);
    for (const p of dots) s.room.dot(p.x, p.y);
    pts.push(...real);
  }

  /* The averages stand upright over the readings they are averages of. */
  for (const q of mids) {
    const S = stripOf(q.row),
      h = S.x(q.v),
      [a, b] = [S.y(q.from), S.y(q.to)].sort((c, d) => c - d) as [number, number],
      [c, d] = [Math.max(S.top, a - 5), Math.min(S.foot, b + 5)];
    fine(s, "finding", toneOf(q.row), `M${r1(h)} ${r1(c)}V${r1(d)}`, s.phone || s.tall ? 3 : 3.8);
    s.room.line([h, c], [h, d], 4);
  }
  // At the head of a strip a name stands over the picture, and in one plot beside its own line.
  for (const t of tags) s.write(dark.includes(t.r) ? "finding" : "groups", t.text, t.x, t.y, "start", inStrips ? {} : { halo: true });

  const sheet: Box = { x: left + 2, y: strips[0]!.top - 10, w: s.w - left - 2, h: last.foot - strips[0]!.top + 8 },
    boxOf = (r: number): Box => {
      const S = stripOf(r);
      return inStrips ? { x: S.left + 1, y: S.top - 2, w: S.right - S.left + 4, h: S.foot - S.top } : sheet;
    },
    /** In the line's own strip, and only then over its neighbour's. */
    put = (r: number, text: string, to: { x: number; y: number; r: number }, o: NonNullable<Parameters<typeof near>[5]>): boolean =>
      s.words && (near(s, "finding", text, to, boxOf(r), o) || (inStrips && near(s, "finding", text, to, sheet, o))),
    towards = (p: At): [number, number] => {
      const by = pts.filter((q) => q.m.row === p.m.row && Math.abs(q.y - p.y) > 0.1).sort((a, b) => Math.abs(a.y - p.y) - Math.abs(b.y - p.y))[0];
      return [by && by.x > p.x ? -1 : 1, 0];
    },
    of1 = (m: One) => pts.find((p) => p.m.k === m.k),
    done = new Set<number>();
  for (const q of [...mids].sort((a, b) => Number(dark.includes(b.row)) - Number(dark.includes(a.row)))) {
    const S = stripOf(q.row),
      big = dark.includes(q.row) || mids.length < 3,
      [a, b] = [S.y(q.from), S.y(q.to)],
      right = !mids.some((o) => o !== q && stripOf(o.row) === S && o.from < q.to && o.to > q.from && o.v > q.v),
      at = (k: number) => ({ x: S.x(q.v), y: a + (b - a) * k, r: 3 }),
      num = midSaid(g, q),
      say = dark.includes(q.row) && mids.length < 3 && !inStrips ? midBeside(g) : "",
      spots = [0.5, 0.28, 0.72, 0.1, 0.9],
      try1 = (loud: boolean, far: number) =>
        spots.some((k) => put(q.row, loud ? say : num, at(k), { ...(loud ? { big: num } : { bold: true }), far, prefer: [right ? 1 : -1, 0] }));
    if (!(big && try1(true, 34)) && !try1(false, 34)) try1(false, 90);
  }
  // Where a line crosses the limit, and how deep that is.
  for (const c of s.words ? (tells?.crossed ?? []) : []) {
    const S = stripOf(c.row),
      [a, b] = [S.x(c.v), S.y(c.at)];
    s.line("finding", `M${r1(S.left)} ${r1(b)}H${r1(a - 5)}`, "gx-guide");
    s.ring("finding", a, b, s.phone ? 4.6 : 5.2);
    s.room.dot(a, b);
    s.room.line([S.left, b], [a, b], 1, true);
    if (!put(c.row, "", { x: a, y: b, r: 7 }, { far: 70, prefer: [1, 1], big: c.text }))
      put(c.row, c.text, { x: a, y: b, r: 7 }, { far: 40, prefer: [1, 1], bold: true });
  }
  // How far a line moved between two of its readings: straight down from the one, and across to the other with its number.
  for (const { a, b, text, say } of s.words ? (tells?.moves ?? []) : []) {
    const [p, q] = [of1(a), of1(b)];
    if (!p || !q) continue;
    s.line("finding", `M${r1(p.x)} ${r1(p.y + (q.y > p.y ? 5 : -5))}V${r1(q.y)}H${r1(q.x + (q.x > p.x ? -5 : 5))}`, "gx-guide");
    s.room.line([p.x, p.y], [p.x, q.y], 1, true);
    s.room.line([p.x, q.y], [q.x, q.y], 1, true);
    const at = (t: number) => ({ x: p.x + (q.x - p.x) * t, y: q.y, r: 3 });
    if (![0.5, 0.3, 0.7].some((t) => put(b.row, say, at(t), { far: 90, prefer: [0, q.y > p.y ? 1 : -1], big: text })))
      put(b.row, `${text} ${say}`.trim(), at(0.5), { far: 90, bold: true });
    for (const m of [p, q]) if (put(m.m.row, said(g, m.m), { ...m, r: 4 }, { far: 20, prefer: towards(m) })) done.add(m.m.k);
  }
  // How far apart two lines are at one depth, on the level between them.
  for (const [k, gap] of (s.words && !inStrips ? (tells?.gaps ?? []) : []).entries()) {
    const [p, q] = [of1(gap.a), of1(gap.b)].sort((a, b) => (a?.x ?? 0) - (b?.x ?? 0));
    if (!p || !q) continue;
    s.line("finding", `M${r1(p.x + 5)} ${r1(p.y)}H${r1(q.x - 5)}`, "gx-guide");
    s.room.line([p.x, p.y], [q.x, p.y], 1, true);
    const at = (t: number) => ({ x: p.x + (q.x - p.x) * t, y: p.y, r: 3 }),
      try1 = (loud: boolean) =>
        [0.5, 0.3, 0.7].some((t) =>
          near(s, "finding", loud ? "" : gap.text, at(t), sheet, {
            far: loud ? 90 : 60,
            prefer: [0, -1],
            ...(loud ? { big: gap.text } : { bold: true }),
          }),
        );
    if ((k || !try1(true)) && !try1(false)) near(s, "finding", gap.text, at(0.5), sheet, { far: 150, bold: true });
    for (const [m, x1] of [
      [p, -1],
      [q, 1],
    ] as const)
      if (near(s, "finding", said(g, m.m), { ...m, r: 4 }, sheet, { far: 26, prefer: [x1, 0] })) done.add(m.m.k);
  }
  // What the title speaks of stands at its own mark, and the one to see first is large.
  for (const p of [...pts].sort((a, b) => Number(focus.get(b.m.row) === b.m.k) - Number(focus.get(a.m.row) === a.m.k))) {
    if (!first.has(p.m.k) || done.has(p.m.k)) continue;
    const o = { far: 26, prefer: towards(p) },
      to = { ...p, r: 4 };
    if (
      (focus.get(p.m.row) === p.m.k && put(p.m.row, "", to, { ...o, big: said(g, p.m) })) ||
      put(p.m.row, said(g, p.m), to, { ...o, bold: true }) ||
      (tied.has(p.m.k) && put(p.m.row, said(g, p.m), to, { ...o, far: 90, bold: true }))
    )
      done.add(p.m.k);
  }
  // Where the title tells of a change and gives no number of it, a dark line says what it starts at and what it ends at. The other places the finding is about have theirs too.
  const told = setting<string[]>(g, "darkAt", []);
  for (const p of mids.length ? [] : pts) {
    if (done.has(p.m.k) || !dark.includes(p.m.row)) continue;
    const own = pts.filter((q) => q.m.row === p.m.row),
      end = own[0] === p || own.at(-1) === p;
    if (told.includes(place(g, p.m.at)) || (bare && end && !told.length))
      put(p.m.row, said(g, p.m), { ...p, r: 4 }, { bold: true, far: 14, prefer: towards(p) });
  }
  if (lim && s.words) {
    const text = limitSaid(g),
      on = strips.some((S) => (lim.on === "values" ? upright(s, text, S, S.x(lim.low), S.x(lim.high)) : false));
    if (lim.on === "values" && !on) under(s, `The upright line${lim.low === lim.high ? "" : "s"}${inStrips ? " in each" : ""}: ${text}.`);
    if (lim.on === "across") {
      const S = strips[0]!,
        y = S.y(lim.high);
      s.lineName(
        text,
        Array.from({ length: 33 }, (_, i): [number, number] => [S.left + 4 + ((S.right - S.left - 8) * i) / 32, y]),
        inStrips ? sheet : { x: S.left + 2, y: S.top - 2, w: S.right - S.left, h: S.foot - S.top },
      );
    }
  }
  const n = noted(g, all);
  if (n && s.words) {
    const S = stripOf(n.m.row),
      at =
        n.reading !== undefined ? { x: S.x(g.val("v")[n.reading]!), y: S.y(X[n.reading]!) + beside1(n.m.row) } : { x: S.x(n.m.v!), y: S.y(n.m.at!) };
    // In a gap the pointer ends where nothing else runs, so that it is no pointer at another line.
    if (all.find((m) => m.k === n.m.k)?.v === null) {
      const free = (h: number): boolean => {
        const b = { x: h - 12, y: at.y - 6, w: 24, h: 12 };
        return h > S.left + 8 && h < S.right - 8 && s.room.free(b, 2) && s.room.clear(b);
      };
      at.x = Array.from({ length: 48 }, (_, i) => at.x + Math.ceil(i / 2) * (i % 2 ? 5 : -5)).find(free) ?? at.x;
    }
    noteAt(s, g, { ...at, r: 5 }, sheet, 110, s.phone ? 120 : 170);
  }
  pts.push(...pale);
  const at1 = new Map(pts.map((p, i) => [p.m.k, i])),
    box = strips[0]!;
  s.shown = {
    frame: [box.left, box.top, Math.max(...strips.map((S) => S.right)), last.foot],
    sheet: !s.phone && !s.tall,
    words: !!s.words,
    lying: true,
    along: axisKind(g),
    up: isLog(g) && side.lo > 0 ? "tens" : "numbers",
    ends: { up: [box.x.lo, box.x.hi], ...(level ? {} : { along: [box.y.back(box.foot), box.y.back(box.top)] }) },
    places: (g.col("at")?.levels ?? []).map((name, k) => ({ name, at: box.y(k), written: false })),
    sets: list.map((name, r) => ({ name, drawn: plain.has(r) || quiet.has(r) ? "line" : "line with marks" })),
    marks: pts.map((p) => ({ set: p.m.row, at: level ? place(g, p.m.at) : p.m.at!, part: "v", x: p.x, y: p.y })),
    joins: list.flatMap((_, r) => {
      const own = along(g, all, r);
      return own.flatMap((m, i): [number, number][] => {
        const [a, b] = [at1.get(own[i - 1]?.k ?? -1), at1.get(m.k)];
        return a !== undefined && b !== undefined ? [[a, b]] : [];
      });
    }),
    bars: [],
    guides,
    ...(s.words ? { titles: { along: title1, up: g.name("v") } } : {}),
  };
  return [
    ...pts.map((p): Mark => ({ x: p.x, y: p.y, k: p.m.k, shade: (few ? few.has(p.m.k) : dark.includes(p.m.row)) ? "strong" : "soft" })),
    ...mids.map((q, i): Mark => {
      const S = stripOf(q.row);
      return { x: S.x(q.v), y: (S.y(q.from) + S.y(q.to)) / 2, k: all.length + i, shade: toneOf(q.row) };
    }),
  ];
}
/** "Lower limit" in the middle of a sentence, and "GDP low" as it is. */
const soft = (t: string): string => t.replace(/^\p{Lu}(?=\p{Ll})/u, (c) => c.toLowerCase());

/** The name of an upright limit beside its own line, wherever down it nothing else stands. */
function upright(s: Scene, text: string, S: Strip, a: number, b: number): boolean {
  const forms = [190, 120, 80]
    .map((m) => fitRows(s, text, m, "r", 4).map((t): Line => ({ text: t })))
    .filter((f) => !f.some((l) => l.text.endsWith("\u2026")));
  for (const f of forms) {
    const { w, h } = s.size(f);
    for (let y = S.top + 6; y + h < S.foot - 2; y += 8)
      for (const [x, over] of [
        [b + 7, false],
        [a - 7 - w, true],
      ] as const) {
        const at = { x, y, w, h };
        if (x < S.left + 2 || x + w > S.right + 4 || !s.room.free(at, 4) || !s.room.clear(at)) continue;
        s.write("guides", f, over ? x + w : x, y, over ? "end" : "start", { halo: true });
        return true;
      }
  }
  return false;
}
