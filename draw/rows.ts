import { codedPeople } from "../person";
import type { Fact } from "../recipe";
import { PLOT_LIMITS } from "../limits";
import {
  BIG,
  cap,
  EDGE,
  ends,
  fitRows,
  flag,
  GAP,
  keyed,
  level,
  lighter,
  listed,
  missing,
  noteWords,
  R,
  rowsOf,
  short,
  topRow,
  under,
  upright,
  type Pt,
} from "./kit";
import { behindOf, tallOf, r1 } from "./marks";
import type { Box } from "./place";
import { subjectOf } from "../gates";
import { inOrder, inTitle, lastStep, stepsOf, turnOf, whenOf } from "./order";
import { footAxis, tickSize } from "./plane";
import { endTicks, mean, nice, ownEnds, shareEnds, scale, startsAt, ticks, type Scale, type Tick } from "./scale";
import { LEAD, type Graph, type Scene, type Shade } from "./scene";
import { match } from "./slice";
import type { Both } from "./tells";
import { bared, brief, lettered, own, saysNumber, unit, unsigned, wrap, type Weight } from "./text";
import { reachOf, shows, whiskers, withSpread } from "./whisker";

/**
 * Tables where each row is a thing with a name: one number a row ("names"), or two joined by a line ("pair").
 *
 * The rows are laid out from the top down. Each takes the height its own words need, and the scale is as wide as it can be
 * with every number still inside the picture, so nothing can sit on anything else at any width. A number always stands
 * outside its dot. The note opens a strip under its own row and stands beneath its own dot.
 */
type Label = {
  text: string;
  size: number;
  weight: Weight;
  quiet?: boolean;
  /** What it stands for, smaller, after it: "9 of 45" after "20%". */ tail?: string;
  /** What the title makes of it, small, under it: "21% less". */ foot?: string;
};
type Dot = {
  v: number;
  /** Where its spread starts and ends: a thin line through it, which its number stands clear of. */ span?: [number, number];
  /** Which side of it its number stands. */ side: 1 | -1;
  label: Label;
};
export type Row = {
  /** One of a run of rows whose names wait for the press: it stands close to the next with its marks alone, and the first of them says how many there are. */ tight?: number;
  /** Where the rows stand in the order of a measure, how far that run goes: "8,000 Hz". */ far?: string | null;
  name: string;
  strong: boolean;
  dots: Dot[];
  /** Said in place of a dot where the cell is blank. */ blank?: string;
  note?: { text: string; v: number };
};
type Sheet = {
  x: Scale;
  /** The numbers of a scale that leaves nothing out, from where it starts. */ ts: Tick[];
  /** The scale leaves nothing out of the picture. */ cut: boolean;
  /** Whether the names stand beside their rows, and not over them. */ side: boolean;
  left: number;
  right: number;
  mid: number[];
  top: number;
  foot: number;
  limits: number[];
  /** Half the width of a mark, and how much larger a light one is under a dark one. */ rad: number;
  behind: number;
};
type Plan = {
  axis: string;
  /** What the two dots are, over the rows. */ key?: [Shade, string][];
  tail?: string;
  limits: number[];
  limit: string;
  /** How near the smallest must come to the largest before the scale is cut. */ loose: number;
  small?: boolean;
  /** The scale's own ends, where it isn't the rows that settle them: 0 to 100%. */ span?: [number, number];
  /** Half the width of the words at its far end. */ reach?: number;
  over?: boolean;
  bare?: boolean;
  /** The counts stand under the names, where beside the dots they would run past the end of the scale. */ below?: boolean;
  /** No line under a number. */ plain?: boolean;
  /** The word every name starts with, said once over them. */ first?: string;
  /** The numbers are minutes and seconds, 7:30. */ clock?: boolean;
};

/** How large the marks of a row without a name are, beside one with a name. */
const CLOSE1 = 0.62;
/** A list at least this long, on a page with more words than it may have, names the rows its title needs and as many of the rest as there is room for. */
const LONG = 8;
const wordsIn = (t: string) => t.split(/\s+/).filter((w) => /[a-z]/i.test(w) && !/^[A-Z]{1,2}\d{1,3}$/.test(w)).length;
/** What a long list says of its rows on a page with too many words. A word every name starts with, "Participant 6", is said once over them. Where that isn't enough, the names of some wait for the press, and `tight` holds how many stand together there: that number at the first of them, 0 at the rest. */
function thinned(
  s: Scene,
  g: Graph,
  names: readonly string[],
  /** The rows the finding needs, and after them the few that went the other way. */ need: readonly number[],
): { names: string[]; first?: string; tight: Map<number, number> } {
  const none = { names: [...names], tight: new Map<number, number>() };
  if (!g.over || names.length < LONG || s.tall) return none;
  const one = names[0]!.split(" ")[0]!,
    same = /^[A-Z][a-z]+$/.test(one) && names.every((t) => t === "Average" || (/^\S+ [A-Z]?\d+[a-z]?$/.test(t) && t.startsWith(`${one} `))),
    out = same ? names.map((t) => (t === "Average" ? t : t.slice(one.length + 1))) : [...names],
    said1 = { names: out, ...(same ? { first: one } : {}), tight: none.tight };
  if (names.length <= PLOT_LIMITS.namedRows) return said1;
  // "8 more" is a word itself.
  const all = out.map(wordsIn);
  let lose = g.over - (same ? names.length - 2 : 0) + 1;
  if (lose < 2) return said1;
  // "19 more, to 8,000 Hz" has words of its own.
  if (lastStep(names, 0)) lose += 2;
  const gone: number[] = [];
  for (const k of [...new Set([...need, 0, ...names.map((_, k) => k)])].reverse()) {
    if ((lose <= 0 && gone.length > 2) || need.slice(0, 2).includes(k)) break;
    gone.push(k);
    lose -= all[k]!;
  }
  if (gone.length < 3) return said1;
  const tight = new Map<number, number>();
  gone.sort((a, b) => a - b);
  for (let a = 0; a < gone.length; ) {
    let b = a;
    while (b + 1 < gone.length && gone[b + 1] === gone[b]! + 1) b++;
    for (let k = a; k <= b; k++) tight.set(gone[k]!, k === a ? b - a + 1 : 0);
    a = b + 1;
  }
  s.asides.push(`The rows without a name are, from the top, ${listed(gone.map((k) => names[k]!))}`);
  return { ...said1, tight };
}

/** Lays the rows out and writes every word: the scale's name, the limit's, the rows' own, their numbers and the note. */
export function sheet(s: Scene, rows0: Row[], o: Plan): Sheet {
  // On a low tile the heading over it has said what was found, and the note has no height to stand in.
  const rows = s.tall && s.phone && s.tall < s.w ? rows0.map(({ note, ...r }): Row => (void note, r)) : rows0,
    n = rows.filter((r) => r.tight === undefined).length || rows.length,
    phone = s.phone,
    close = s.tall ? Math.max(17, (s.tall - 56) / n) : phone ? (n <= 8 ? 38 : n <= 14 ? 33 : 28) : n <= 8 ? 42 : n <= 14 ? 36 : n <= 22 ? 31 : 27;
  // No mark reaches into the next row: a cross or a slanted stroke is half as tall again as a dot. The light one of a pair is drawn larger where the dark one lies on it, as far as the row lets it.
  const rad = Math.min(R(s), (close - 2.5) / Math.max(tallOf(s.look.soft), tallOf(s.look.strong))),
    behind = Math.max(1.15, Math.min(behindOf(s.look.soft), (close - 1) / (tallOf(s.look.soft) * rad)));
  const tag = s.tag,
    z = tickSize(s),
    all = [...rows.flatMap((r) => r.dots.flatMap((d) => [d.v, ...(d.span ?? [])])), ...o.limits],
    bold = (r: Row): Weight => (r.strong ? "b" : "r");
  // Names stand beside their rows, on two lines where one is long. On a phone long names stand over their rows, so the scale keeps the whole width.
  const /* A tile that is wider than it is tall has no height for a name over each row, so there they stand beside, cut to a line where the rows are close. */ low =
      !!s.tall && phone && s.tall < s.w && n > 2,
    room = s.w * (low ? 0.4 : phone ? 0.32 : 0.36),
    most = s.words ? Math.max(...rows.map((r) => s.m(r.name, tag, bold(r)))) : 0,
    side = !s.words || !phone || low || (most <= room && !o.over);
  const count = rows.map((r) => (s.words && side && o.below ? r.dots.flatMap((d) => (d.label.tail ? [d.label.tail] : [])).join(", ") : ""));
  const names = rows.map((r) =>
      !s.words || !r.name ? [] : most <= room ? [r.name] : fitRows(s, r.name, side ? room : s.w - EDGE, bold(r), s.tall && close < tag * 2.7 ? 1 : 2),
    ),
    edge =
      side && s.words
        ? Math.ceil(Math.max(...names.flatMap((l, i) => l.map((t) => s.m(t, tag, bold(rows[i]!)))), ...count.map((t) => s.m(t, tag, "r")))) +
          (phone ? 14 : 22)
        : 0;

  let lo = Math.min(...all),
    hi = Math.max(...all),
    ts: Tick[] = [],
    cut = !o.span && lo < hi && (lo > 0 ? lo > hi * o.loose : hi < 0 && hi < lo * o.loose);
  if (o.span) [lo, hi] = o.span;
  else if (cut) {
    if (hi < 0) hi += (hi - lo) * 0.18;
    else {
      lo -= (hi - lo) * 0.18;
      ts = cutTicks(lo, hi, o.clock);
      lo = Math.max(0, ts[0]!.v);
    }
  }
  if (!o.span && (!cut || !lo)) {
    /* A step below the least of them can be nought itself, and then nothing is cut. */ cut = false;
    lo = Math.min(0, lo);
    hi = Math.max(0, hi);
    if (lo === hi) hi = lo + 1;
  }
  // As wide as it can be with every number still inside the picture.
  const size = (l: Label) => (o.small ? Math.min(l.size, tag) : l.size),
    heavy = (l: Label): Weight => (o.small && l.weight === "f" ? "b" : l.weight),
    after = (l: Label) => (l.tail && !o.bare && !o.below ? 7 + s.m(l.tail, tag, "r") : 0),
    foot = (l: Label) => (s.words && l.foot && !o.plain ? s.m(l.foot, tag, "r") + 1 : 0),
    long = (l: Label) => Math.max(s.m(l.text, size(l), heavy(l)) + after(l), foot(l)),
    tails = s.words
      ? rows.flatMap((r) =>
          r.dots.flatMap((d) => [
            { p: (d.v - lo) / (hi - lo), side: d.side, w: rad + GAP + 1 + long(d.label) },
            ...(d.span ? [{ p: (d.span[d.side > 0 ? 1 : 0] - lo) / (hi - lo), side: d.side, w: GAP + 2 + long(d.label) }] : []),
          ]),
        )
      : [];
  let left = edge + rad + 1,
    right = s.w - EDGE - Math.max(rad, o.reach ?? 0);
  for (let go = 0; go < 16; go++)
    for (const t of tails)
      if (t.side < 0) {
        if (t.p < 0.98) left = Math.max(left, (edge + 2 + t.w - right * t.p) / (1 - t.p));
      } else if (t.p > 0.02) right = Math.min(right, left + (s.w - EDGE - t.w - left) / t.p);
  // Too little left for the dots: the names go over the rows, then the counts are left to the press, then the numbers picked out are printed at the size of the rest.
  if (s.words && phone && side && o.span && right - left < 150 && !o.over) return sheet(s, rows, { ...o, over: true });
  if (right - left < 110 && rows.some((r) => r.dots.some((d) => foot(d.label) > s.m(d.label.text, size(d.label), heavy(d.label)) + after(d.label))))
    return sheet(s, rows, { ...o, plain: true });
  if (s.words && !o.bare && right - left < 110 && rows.some((r) => r.dots.some((d) => d.label.tail))) return sheet(s, rows, { ...o, bare: true });
  if (s.words && right - left < 84 && !o.small) return sheet(s, rows, { ...o, small: true });
  const x = scale(lo, hi, left, right),
    /* Where a dot's number begins: clear of the dot, and of the line through it. */ out = (d: Dot) =>
      d.span
        ? d.side * Math.max(d.side * (x(d.v) + d.side * (rad + GAP)), d.side * (x(d.span[d.side > 0 ? 1 : 0]) + d.side * (GAP + 1)))
        : x(d.v) + d.side * (rad + GAP);
  if (
    s.words &&
    phone &&
    side &&
    o.span &&
    !o.bare &&
    !o.below &&
    rows.some((r) => r.dots.some((d) => d.label.tail && d.side > 0 && out(d) + long(d.label) > right + 2))
  )
    return sheet(s, rows, { ...o, below: true });

  let y = s.head;
  const axis = s.words && o.axis ? wrap(o.axis, s.w - EDGE, z, "r", s.m) : [],
    axisH = axis.length ? axis.length * z * LEAD + 10 : 0;
  /* A list that only just misses its tile closes up to 15 a row before any row is left out. */ const line0 = tag * LEAD,
    snug = !!s.tall && s.words && side && n * (line0 - 1) + 8 > s.tall - s.head - axisH && n * 15 + s.head + axisH - 7 <= s.tall + 0.5;
  if (axis.length) {
    s.write(
      "ground",
      axis.map((text) => ({ text, size: z, tone: "muted" as const })),
      0,
      y,
    );
    y += axis.length * z * LEAD + (snug ? 3 : 10);
  }
  if (o.key && s.words) y = keyed(s, o.key, o.tail, y, rad) + 12;
  if (o.first && s.words) {
    const at = y;
    y = Math.max(y, s.write("ground", [{ text: o.first, size: z, tone: "muted" }], 0, at).y + z * LEAD + 5);
  }
  const sign = o.limits.length && o.limit && s.words ? flag(s, o.limit, x(o.limits.at(-1)!)) : null;
  let head = y;
  if (sign) {
    s.write("guides", sign.lines, sign.x, y, sign.anchor);
    head = sign.over ? y + sign.h + 2 : y + 2;
    y += sign.h + 8;
  }

  // A number keeps off the limit: beside its dot, else a little further along, else over its dot on the dot's own side of the line. Only when none of these is clear does the line break for it.
  const upon = o.limits.map((v) => x(v)),
    spots = rows
      .map((r, i) =>
        r.dots.map((d) => {
          const w = s.words ? long(d.label) + 1 : 0,
            c = x(d.v),
            from = out(d),
            at = (a: number): [number, number] => (d.side > 0 ? [a, a + w] : [a - w, a]),
            clear = ([a, b]: [number, number]) => !upon.some((q) => q > a - 4 && q < b + 4),
            plain: {
              x: number;
              over: boolean;
              /** The row's own name is over it, so it takes a line between the two. */ under?: boolean;
              w: number;
            } = { x: from, over: false, w },
            /* The line stands between the dot and its number. */ past =
              !d.span && upon.some((q) => Math.abs(q - c) >= 1.5 && (q - c) * d.side > 0 && (q - c) * d.side < rad + GAP + 4);
          if (!s.words || (!past && clear(at(from)))) return plain;
          const near = upon.filter((q) => q > at(from)[0] - 4 && q < at(from)[1] + 4),
            on = d.side > 0 ? Math.max(...near) + 5 : Math.min(...near) - 5,
            far = at(on);
          if (
            Math.abs(on - from) <= 12 &&
            near.every((q) => Math.abs(q - c) < 1.5 || (q - c) * d.side < 0) &&
            clear(far) &&
            far[0] >= edge + 2 &&
            far[1] <= s.w - EDGE
          )
            return { x: on, over: false, w };
          let a = c - w / 2;
          for (const q of upon) if (q > a - 5 && q < a + w + 5) a = q >= c ? q - 5 - w : q + 5;
          const top: [number, number] = [a, a + w],
            over = clear(top) && top[0] >= edge + 2 && top[1] <= s.w - EDGE && c >= a - 2 && c <= a + w + 2,
            under = !side && a < Math.max(0, ...names[i]!.map((t) => s.m(t, tag, bold(r)))) + 12;
          return over ? { x: a, over: true, under, w } : plain;
        }),
      )
      .map((q, i) => {
        if (q.length !== 2 || !(q[0]!.over || q[1]!.over)) return q;
        const beside = (k: (typeof q)[number]) => ({ ...k, over: false, x: NaN });
        if (q[0]!.over && q[1]!.over) return q[0]!.x < q[1]!.x + q[1]!.w + 6 && q[1]!.x < q[0]!.x + q[0]!.w + 6 ? q.map(beside) : q;
        // One over its dot, the other beside its own: where they would touch, the one over moves along, or both go beside.
        const n = q[0]!.over ? 0 : 1,
          a = q[n]!,
          b = q[1 - n]!,
          side1 = rows[i]!.dots[1 - n]!.side,
          c = x(rows[i]!.dots[n]!.v),
          from = side1 > 0 ? b.x : b.x - b.w,
          to = from + b.w;
        /* One line up from the other, it may begin a little before that one ends. */ if (a.x > to - 6 || a.x + a.w < from + 6) return q;
        const move = [to + 5, from - 5 - a.w].find(
          (v) => c >= v - 2 && c <= v + a.w + 2 && v >= edge + 2 && v + a.w <= s.w - EDGE && !upon.some((l) => l > v - 4 && l < v + a.w + 4),
        );
        return q.map((k, j) => (j !== n ? k : move === undefined ? beside(k) : { ...k, x: move }));
      });

  const mid: number[] = [],
    pitch = s.tall
      ? Math.max(15, (s.tall - y - (s.words && (o.span || cut) ? 8 + z * LEAD + 10 : 8)) / n)
      : phone
        ? n <= 8
          ? 38
          : n <= 14
            ? 33
            : 28
        : n <= 8
          ? 42
          : n <= 14
            ? 36
            : n <= 22
              ? 31
              : 27,
    air =
      n <= 8
        ? 15
        : n <= 14
          ? 12
          : 9; /** What a row keeps clear over and under its name. In a tile, which gives a height, rows may stand as close as lines of type, and a name on two lines a little apart from the next. */
  const clear = (k: number) => (snug ? (15 - line0) / 2 : s.tall ? (k > 1 ? 2 : -0.5) : 5);
  let pad = 0;
  rows.forEach((r, i) => {
    // A run of rows without names: a word at its start says how many, beside them or over them.
    if (r.tight !== undefined) {
      const step = 2 * rad * CLOSE1 + (phone ? 3.4 : 3),
        line = tag * LEAD;
      if (r.tight && s.words) {
        pad = side ? Math.max(0, line - r.tight * step) / 2 + 5 : 0;
        // Beside them the word has a line to itself and so has how far they go, or the way along the measure can't be read off them.
        const two = !!r.far && side && r.tight * step > 2 * line && s.m(`to ${r.far}`, tag, "r") < edge - 8;
        s.write(
          "marks",
          two
            ? [
                { text: `${r.tight} more,`, tone: "muted" },
                { text: `to ${r.far}`, tone: "muted" },
              ]
            : [{ text: `${r.tight} more${r.far && !side ? `, to ${r.far}` : ""}`, tone: "muted" }],
          0,
          side ? y + pad + (r.tight * step) / 2 - tag * 0.62 - (two ? line / 2 : 0) : y,
        );
        y += side ? pad : line + 2;
      }
      const c = y + step / 2,
        xs = r.dots.map((d) => x(d.v));
      mid.push(c);
      if (xs.length)
        s.room.hold({ x: Math.min(...xs) - rad, y: c - rad * CLOSE1, w: Math.max(...xs) - Math.min(...xs) + 2 * rad, h: 2 * rad * CLOSE1 }, "mark");
      y += step + (rows[i + 1]?.tight === 0 ? 0 : side ? pad : air);
      return;
    }
    const tall = (names[i]!.length + (count[i] ? 1 : 0)) * tag * LEAD,
      big = s.words ? Math.max(0, ...r.dots.map((d) => size(d.label) * LEAD)) : 0,
      high = s.words ? Math.max(0, ...r.dots.map((d, j) => (spots[i]![j]!.over ? rad + 6 + size(d.label) * 0.97 : 0))) : 0,
      /* A line under a number, but not under one that stands over its dot: there it would lie on the dot. */ foots = r.dots.map((d, j) =>
        foot(d.label) && !spots[i]![j]!.over ? size(d.label) * 0.36 + 2 + tag * LEAD : 0,
      ),
      low = Math.max(0, ...foots),
      up = side
        ? Math.max(pitch / 2, tall / 2 + clear(names[i]!.length), big / 2 + (big > tag * LEAD ? 2 : Math.min(2, clear(1))), high)
        : tall + 3 + Math.max(big / 2, rad + 3, r.dots.some((_, j) => spots[i]![j]!.under) ? high : 0),
      c = y + up;
    mid.push(c);
    if (s.words)
      s.write(
        "marks",
        [
          ...names[i]!.map((text) => ({ text, weight: bold(r), row: n <= PLOT_LIMITS.namedRows })),
          ...(count[i] ? [{ text: count[i]!, tone: "muted" as const }] : []),
        ],
        0,
        side ? c - tall / 2 : y,
      );
    if (s.words && r.blank) s.write("marks", [{ text: r.blank, tone: "muted" }], edge, c - tag * 0.62);
    y =
      c +
      (side
        ? Math.max(pitch / 2, tall / 2 + clear(names[i]!.length), big / 2 + (big > tag * LEAD ? 2 : Math.min(2, clear(1))), low + 3)
        : Math.max(big / 2, rad + 2, low) + air);
    const under1: Box[] = [];
    if (!s.words) return;
    r.dots.forEach((d, j) => {
      const h = size(d.label),
        w = heavy(d.label),
        at = spots[i]![j]!,
        own = at.over ? at.x : Number.isNaN(at.x) ? out(d) : at.x;
      s.write(
        w === "r" ? "marks" : "finding>marks",
        [{ text: d.label.text, size: h, weight: w, ...(d.label.quiet ? { tone: "muted" as const } : {}) }],
        own,
        at.over ? c - rad - 5 - h * 0.97 : c - h * 0.62,
        at.over || d.side > 0 ? "start" : "end",
        { halo: true },
      );
      if (after(d.label)) {
        const on = (at.over ? c - rad - 5 - h * 0.97 : c - h * 0.62) + h * 0.97 - tag * 0.97,
          past = s.m(d.label.text, h, w) + 7;
        s.write(
          "marks",
          [{ text: d.label.tail!, tone: "muted" }],
          at.over || d.side > 0 ? own + past : own - past,
          on,
          at.over || d.side > 0 ? "start" : "end",
          { halo: true },
        );
      }
      if (foots[j]) {
        under1.push(
          s.write("finding", [{ text: d.label.foot!, tone: "muted" }], own, c + h * 0.36 + 2, d.side > 0 ? "start" : "end", { halo: true }),
        );
        s.sums.push(d.label.foot!);
      }
    });
    if (r.dots.length) {
      const xs = r.dots.flatMap((d) => [x(d.v) - rad, x(d.v) + rad, ...(d.span ?? []).map((v) => x(v))]);
      s.room.hold({ x: Math.min(...xs), y: c - rad, w: Math.max(...xs) - Math.min(...xs), h: 2 * rad }, "mark");
    }
    if (r.note)
      y = Math.max(
        y,
        stand(
          s,
          r.note.text,
          [x(r.note.v), c],
          { x: edge, w: s.w - EDGE - edge },
          big,
          rad,
          side && lo < 0 && hi > 0 ? [...upon, x(0)] : upon,
          c,
          under1,
        ) + (side ? pitch * 0.32 : air),
      );
  });
  return { x, cut, ts, side, left, right, mid, top: head, foot: y - (snug ? 3.5 : 0), limits: o.limits.map((v) => x(v)), rad, behind };
}
/** The note beneath its own dot, joined to it by a short upright line, and on the dot's own side of a limit where that fits. Returns where it ends. */
export function stand(
  s: Scene,
  text: string,
  at: Pt,
  room: { x: number; w: number },
  big: number,
  rad: number,
  limits: number[],
  low = at[1],
  /** Lines that stand there already: it goes well under any it would touch, or the two would read as one sentence. */ held: readonly Box[] = [],
): number {
  let top = low + Math.max(rad + 15, big / 2 + 3);
  const end = room.x + room.w,
    lay = (max: number, from: number, to: number) => {
      const lines = wrap(text, Math.min(max, to - from - 1), s.tag, "r", s.m),
        w = Math.max(...lines.map((t) => s.m(t, s.tag, "r"))) + 1;
      if (w > to - from + 0.5) return null;
      // Its words start at the line where they fit to the right of it, end at it where they fit to the left, and otherwise go as near as the edges let them.
      const right = at[0] - 1 + w <= to,
        back = !right && at[0] + 1 - w >= from;
      return { lines, w, x: right ? at[0] - 1 : back ? at[0] + 1 : Math.max(from, to - w), back };
    };
  const max = s.phone ? 230 : 270,
    lo = Math.max(room.x, ...limits.filter((q) => q < at[0] - 1).map((q) => q + 6)),
    hi = Math.min(end, ...limits.filter((q) => q > at[0] + 1).map((q) => q - 6)),
    whole = lay(max, room.x, end) ?? lay(s.w, 0, end),
    own = lo > room.x || hi < end ? lay(max, lo, hi) : null,
    put = own && (!whole || own.lines.length <= whole.lines.length + 1) ? own : whole;
  // A word wider than the whole picture is left to the press.
  if (!put) {
    s.asides.push(text);
    return low;
  }
  const from = put.back ? put.x - put.w : put.x;
  for (const b of held) if (from < b.x + b.w + 8 && from + put.w > b.x - 8) top = Math.max(top, b.y + b.h + s.air);
  s.write(
    "finding",
    put.lines.map((t) => ({ text: t })),
    put.x,
    top,
    put.back ? "end" : "start",
  );
  s.line("finding", `M${r1(at[0])} ${r1(at[1] + rad + 3)}V${r1(top + 1)}`, "gx-lead");
  return top + put.lines.length * s.tag * LEAD;
}
/** The numbers of the measure's own scale along the foot, and a fine line on each row to its end. */
function whole(s: Scene, F: Sheet, span: [number, number], ys: number[]) {
  for (const y of ys) level(s, "ground", y, F.x(span[0]), F.x(span[1]), "gx-grid");
  return footAxis(s, F.x, endTicks(span), F.foot + 2, F.left, F.right, "", { gap: 0 }) + 4;
}
/** Every number of these columns was typed as minutes and seconds. */
const typedClock = (g: Graph, cols: readonly string[]): boolean =>
  cols.every((n) => {
    const c = g.col(n);
    return !!c?.say?.length && c.v!.every((v, i) => v === null || /^\d{1,3}:[0-5]\d(?:\.\d+)?$/.test(c.say![i] ?? ""));
  });
/** A title that says there was next to nothing in it is drawn on the whole scale, so the picture says the same. */
const LEVEL =
  /\b(?:slightly|barely|hardly|no (?:clear |real |sign\b|difference|change|effect|link|evidence)|about the same|much the same|did ?n[o'\u2019]t (?:clearly |really )?(?:change|differ|matter|fall|rise)|(?:made|makes) (?:little|no)|little (?:difference|change)|similar|unchanged|did ?n(?:[o'\u2019]t| not)|did not|was ?n(?:[o'\u2019]t| not)|was not|were ?n(?:[o'\u2019]t| not)|were not|does ?n(?:[o'\u2019]t| not)|does not|neither|no (?:better|worse|more|less|faster|slower|higher|lower|gain|loss|harm)|the same|as (?:well|good|fast|high|low|much|many|long|often) as)\b/i;
/** A title that says two things came out alike: neither is picked out over the other. */
const SAME =
  /\bno (?:clear |real |significant |big |measurable )?(?:difference|change|effect)\b|\b(?:about|much|nearly|almost) the same\b|\b(?:alike|similar)\b|\bn(?:ot|['\u2019]t) (?:\S+ ){0,6}(?:more|less|better|worse|higher|lower|faster|slower|longer|shorter|bigger|smaller|differ\w*|change|matter|affect|help|improve)\b|\bmade (?:little|no)\b/i;
/** The numbers of a scale that leaves nothing out, the first of them where it starts: three at the least, and minutes and seconds as they were typed. */
function cutTicks(lo: number, hi: number, clock = false): Tick[] {
  const step = clock ? ([1 / 12, 1 / 6, 0.25, 0.5, 1, 2, 5, 10, 20, 60].find((q) => (hi - lo) / q <= 5) ?? 120) : 0,
    from = (n: number) => {
      const t = ticks(lo, hi, n),
        d = t.length > 1 ? t[1]!.v - t[0]!.v : 0;
      return d ? ticks(t[0]!.v - d, hi, (hi - t[0]!.v + d) / d) : t;
    };
  if (step)
    return Array.from({ length: Math.floor(hi / step + 1e-6) - Math.floor(lo / step + 1e-6) + 1 }, (_, i) => {
      const v = (Math.floor(lo / step + 1e-6) + i) * step,
        m = Math.round(v * 60);
      return { v, text: `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}` };
    });
  let ts = from(4);
  for (let n = 5; ts.length < 3 && n < 12; n++) ts = from(n);
  return ts;
}
/**
 * A scale that leaves nothing out says where it starts, and prints its own numbers along the foot, so that nobody takes a dot near its start for next to nothing.
 * In a tile the rows need the height, and there the numbers are left to them.
 */
function cutFoot(s: Scene, F: Sheet, u?: string): number {
  if (!F.cut || !s.words) return 0;
  const ts = F.x.hi < 0 ? ticks(F.x.lo, F.x.hi, 4) : F.ts;
  s.said.push(
    F.x.hi < 0
      ? "The scale stops below zero"
      : s.tall
        ? "The scale starts above zero"
        : startsAt(F.x.lo, ts, (t) => (/:/.test(t) || lettered(u) ? t : unit(t, u))),
  );
  if (s.tall) return 0;
  for (const t of ts) upright(s, "ground", F.x(t.v), F.top, F.foot + 2, "gx-grid");
  return footAxis(s, F.x, ts, F.foot + 2, F.left, F.right, "", { gap: 0 }) + 4;
}
/** The picked-out marks first, then every row from the top, so the arrow keys land on the finding and then read the rest. */
export const walk = (n: number, hot: (j: number) => boolean) => {
  const all = Array.from({ length: n }, (_, j) => j);
  return [...all.filter(hot), ...all.filter((j) => !hot(j))];
};

/**
 * What each row is called, in the order drawn. Steps that carry their own unit (0%, 1%, 2%; 10 °C, 20 °C) don't each need the name
 * of what they measure: the title or the scale gives it, or else the first row does. "Site 1" and "Site 2" keep theirs.
 */
function titled(g: Graph, levels: string[], by: string): string[] {
  const all = levels.map((l) => g.called(l, by)),
    what = `${g
      .name(by)
      .replace(/,(?!\d).*$/, "")
      .trim()} `.toLowerCase(),
    cut = all.map((t, i) =>
      t !== levels[i]!.trim() && t.toLowerCase().startsWith(what) && /^[-\u2212]?\d[\d.,]*\s?(?:%|[^\d\s.,]\S*)$/.test(t.slice(what.length))
        ? t.slice(what.length)
        : "",
    );
  if (cut.filter(Boolean).length < 2) return all;
  const page = [g.words(g.r.title), ...g.r.y.map((n) => g.name(n)), g.r.names.scale ?? ""].join(" ").toLowerCase(),
    known = what.split(/[^a-z]+/).some((w) => w.length > 3 && page.includes(w.replace(/s$/, "")));
  return all.map((t, i) => (cut[i] && (known || i > 0) ? cut[i]! : t));
}

export function names(s: Scene, g: Graph) {
  const r = g.r,
    yn = r.y[0]!,
    c = g.col(yn)!,
    sign = g.drops ? -1 : 1,
    raw = g.val(yn),
    V = raw.map((v) => (v === null ? null : v * sign)),
    by = g.col(r.by)!,
    f = g.fact(r.mark),
    called = (i: number) => g.called(by.levels![by.v![i]!]!, by.name);
  // Most comes first, and for falls that is the biggest fall.
  const under0 = V.every((v) => v === null || v <= 0) && V.some((v) => v !== null && v < 0),
    here = Array.from({ length: g.n }, (_, i) => i).filter((i) => by.v![i] !== null),
    rows0 = inOrder(
      here.map((i) => by.levels![by.v![i]!]!),
      (k) => {
        const v = V[here[k]!]!;
        return v === null ? -Infinity : r.flip || under0 ? -v : v;
      },
    ).map((k) => here[k]!),
    rows = V.some((v, i) => v === null && by.v![i] !== null) ? rows0 : foundFirst(rows0, g.leads(), (i) => by.v![i]!, called);

  // Rows in groups that have a number of their own: six schools with the scheme and six without, each group's average a line through its own.
  const sets = grouped(
    g,
    r.by!,
    rows.map((i) => by.v![i]!),
  );
  if (sets && rows.every((i) => V[i] !== null)) {
    const unitless = lettered(c.unit) && !!unsigned(g.title(yn), c.unit),
      at = [...rows.map((i) => raw[i]!), ...sets.flatMap((q) => (q.sum ? [] : [q.at]))],
      least = Math.min(...at),
      most = Math.max(...at),
      given = ownEnds(g.title(yn), at),
      ends2 = given ?? (least >= 0 ? nice(least > most * 0.75 && least < most ? least : 0, most || 1, 4) : nice(least, Math.max(0, most), 4));
    if (ends2[0] > 0 && !given && s.words) s.said.push("The scale starts above zero");
    blocks(
      s,
      sets,
      rows.map((i) => ({ name: called(i), v: raw[i]!, text: g.print(yn, i, unitless) })),
      { axis: unsigned(g.title(yn, true), c.unit), span: ends2, marks: given ? endTicks(given) : ticks(ends2[0], ends2[1], 4) },
    );
    under(s, r.note ? noteWords(g) : (g.note()?.chance ?? ""));
    return;
  }
  // Each average's own spread, where the table gives it. A tile has no line under its title to say what it is, so there it waits.
  const reach0 = s.words && !s.tall ? reachOf(g, yn, sign) : null,
    spans = reach0 ? rows.filter((i) => V[i] !== null).map(reach0) : [],
    most0 = Math.max(...spans.flat()),
    least0 = Math.min(...spans.flat()),
    wide0 = reach0 && spans.length ? (least0 > 0 && least0 > most0 * 0.75 ? most0 - least0 : Math.max(0, most0) - Math.min(0, least0)) : 1,
    reach = reach0 && shows(s, g, yn, spans, wide0 * 0.012) ? reach0 : null;
  // Whom the recipe draws strong, or else whom the marked number is about.
  const told = g.leads(),
    one = topRow(g, f, raw),
    two =
      !told && ends(f)
        ? rowsOf(g, f)
            .map((q) => q[0])
            .filter((i): i is number => i !== undefined)
        : [],
    picked = !told && f && !["mean", "median"].includes(f.kind) ? g.picked() : null;
  const hot = new Set(
      told ? rows.filter((i) => told.includes(by.v![i]!)) : two.length === 2 ? two : one >= 0 ? [one] : picked ? rows.filter((i) => picked[i]) : [],
    ),
    main = told ? (hot.has(one) ? one : hot.size === 1 ? [...hot][0]! : -1) : two.length === 2 ? two[1]! : one,
    large = new Set(told ? hot : main >= 0 ? [main] : []);
  for (const i of [...hot])
    if (V[i] !== null && !g.names(called(i), rows.map(called)))
      for (const k of rows)
        if (!hot.has(k) && V[k] === V[i]) {
          hot.add(k);
          if (large.has(i)) large.add(k);
        }
  // "Falls fell from 9.2 to 5.5" and nobody is picked out: the rows whose numbers the title gives are the ones to find.
  if (!hot.size) {
    const t = g.words(r.title),
      given = rows.filter((i) => V[i] !== null && /\d.*\d/.test(g.print(yn, i, true)) && saysNumber(t, raw[i]!, g.print(yn, i, true)));
    if (given.length && given.length < 4 && (given.length < rows.length || rows.length < 3))
      for (const i of given) {
        hot.add(i);
        large.add(i);
      }
  }
  // Before and after, and nothing else picked out: what came after is the finding, as it is where the two share a row.
  if (!hot.size && rows.length === 2 && V[rows[1]!] !== null && whenOf(rows.map(called))) {
    hot.add(rows[1]!);
    large.add(rows[1]!);
  }
  // "The heavier clipboard did not make the issue seem more important": 5.09 no larger than 4.97.
  if (rows.length === 2 && rows.every((i) => V[i] !== null) && SAME.test(g.words(r.title)))
    for (const i of rows) {
      hot.add(i);
      large.add(i);
    }
  const mids = r.facts.filter((q) => ["mean", "median"].includes(q.kind) && !q.where && q.cols[0] === yn && q.id === r.mark),
    limits = g.lines().map((v) => (sign < 0 ? Math.abs(v) : v)),
    axis = unsigned(g.title(yn), c.unit),
    bare = lettered(c.unit) && !!axis;
  const line = limits.length ? g.limit() : mids[0] ? `${mids[0].kind === "mean" ? "Average" : "Middle one"} ${mids[0].text}` : "",
    words = noteWords(g),
    on = r.noteOn ? (g.noted()?.rows.find((i) => V[i] !== null) ?? -1) : main;
  // "45% less than the old one" beside two rows, or beside the one picked out of many: the title's own number stands under the one it is told of.
  const textOf = (i: number) => g.print(yn, i, bare && !(large.has(i) && !s.mute && brief(c.unit))),
    full = rows.filter((i) => V[i] !== null),
    held = full.filter((i) => hot.has(i)),
    both =
      full.length === 2 ? [full] : held.length === 2 ? [held] : held.length === 1 ? full.filter((i) => i !== held[0]).map((i) => [i, held[0]!]) : [],
    whens = full.length === 2 ? whenOf(full.map(called)) : null;
  const sums = g.worked(
      yn,
      both.map(
        ([a, b]): Both => ({
          a: V[a!]!,
          b: V[b!]!,
          ta: textOf(a!),
          tb: textOf(b!),
          ...(whens || (full.length > 2 && held.length === 1) ? {} : { either: true }),
          ...(hot.has(a!) === hot.has(b!) ? {} : { hot: hot.has(b!) ? ("b" as const) : ("a" as const) }),
          ...(full.length > 2 ? { which: true } : {}),
        }),
      ),
      line ? [line] : [],
    ),
    foot = (i: number) => {
      const q = sums.find((q) => both[q.pair]![q.at === "a" ? 0 : 1] === i);
      return q ? { foot: q.text } : {};
    };
  const T = thinned(
      s,
      g,
      titled(
        g,
        rows.map((i) => by.levels![by.v![i]!]!),
        by.name,
      ),
      [...rows.flatMap((i, k) => (hot.has(i) || i === on ? [k] : [])), ...rows.flatMap((i, k) => (V[i] === null ? [k] : []))],
    ),
    shown = T.names,
    on0 = [...V.filter((v): v is number => v !== null), ...limits, ...mids.map((q) => q.value)],
    own = sign > 0 ? (ownEnds(axis, on0) ?? shareEnds(axis, c.unit, on0)) : null,
    F = sheet(
      s,
      rows.map((i, at): Row => {
        if (T.tight.has(at))
          return {
            tight: T.tight.get(at)!,
            far: lastStep(shown, at + T.tight.get(at)! - 1),
            name: "",
            strong: false,
            dots: V[i] === null ? [] : [{ v: V[i]!, side: 1, label: { text: "", size: s.tag, weight: "r" } }],
          };
        if (V[i] === null) return { name: shown[at]!, strong: hot.has(i), dots: [], blank: `No ${missing(c.unit, axis)}` };
        const big = large.has(i);
        return {
          name: shown[at]!,
          strong: hot.has(i),
          dots: [
            {
              v: V[i]!,
              ...(reach ? { span: reach(i) } : {}),
              side: V[i]! < 0 ? -1 : 1,
              label: { text: textOf(i), size: big ? BIG(s) : s.tag, weight: big ? "f" : hot.has(i) ? "b" : "r", ...foot(i) },
            },
          ],
          ...(i === on && words ? { note: { text: lighter(words, g.print(yn, i, true)), v: V[i]! } } : {}),
        };
      }),
      {
        axis,
        limits: limits.length ? limits : mids.map((q) => q.value * sign),
        limit: line,
        /* One thing beside its limit: how far past is only seen from nothing. Degrees, decibels and pH have no nothing to start at. */ loose:
          /^(?:number|share|total|count)\b/i.test(yn) ||
          LEVEL.test(g.words(r.title)) ||
          (rows.length === 1 && !!limits.length && !/^(?:\u00b0|pH$|dB)/i.test(c.unit ?? "") && !/\bpH\b/.test(yn))
            ? 1
            : 0.75,
        ...(T.first ? { first: T.first } : {}),
        ...(typedClock(g, r.y) ? { clock: true } : {}),
        ...(own ? { span: own, reach: 4 } : {}),
      },
    );

  // A ratio's nothing is 1: its hair goes from the line of no difference, to the right for more and to the left for less.
  const even = r.guide?.kind === "level" && /^no difference\b/i.test(r.guide.name ?? "") && limits.length === 1 ? limits[0]! : null;
  /* A spread is only seen where it comes out past its dot, so the dots give way to the shortest of them that can still be drawn. */ const {
      x,
      mid,
    } = F,
    spans1 = reach
      ? rows.flatMap((i) => {
          const [a, b] = V[i] === null ? [0, 0] : reach(i);
          return x(b) - x(a) > 9 ? [(x(b) - x(a)) / 2] : [];
        })
      : [],
    rad = reach ? Math.min(F.rad * 0.82, Math.max(F.rad * 0.5, Math.min(...spans1) / 1.12 - 4)) : F.rad,
    zero = F.cut || own?.[0] ? undefined : x(even ?? 0),
    seen = rows.flatMap((i, k) => (V[i] === null ? [] : [{ i, k }])),
    pts = seen.map((q): Pt => [x(V[q.i]!), mid[q.k]!]),
    of = (i?: number) => pts[seen.findIndex((q) => q.i === i)];
  // A hair from nothing says how much. Where the scale starts above nothing there is only a rule, so no length is there to be read.
  const stem = (want: boolean) =>
    seen
      .map((q, j) =>
        hot.has(q.i) === want && Math.abs(pts[j]![0] - zero!) > rad
          ? `M${r1(zero!)} ${r1(pts[j]![1])}H${r1(pts[j]![0] - (pts[j]![0] >= zero! ? rad : -rad))}`
          : "",
      )
      .join("");
  const under1 = own ? whole(s, F, own, mid) : cutFoot(s, F, c.unit);
  /* The one line in a row's shade is its spread: a rule in the page's own grey says how far it is from nothing. */ if (reach && zero !== undefined) {
    if (!own) s.line("ground", seen.map((_, j) => `M${r1(Math.min(zero, F.left))} ${r1(pts[j]![1])}H${r1(F.right)}`).join(""), "gx-grid");
  } else if (zero === undefined && !own) for (const y of mid) level(s, "ground", y, F.left - rad, F.right + rad, "gx-grid");
  else if (zero !== undefined) {
    const soft = stem(false),
      strong = stem(true);
    if (soft) s.line("marks", soft, "gx-hair gx-s-soft");
    if (strong) s.line("finding", strong, "gx-hair gx-s-strong");
  }
  // The two rows a difference is between: down from one to the other's row, then along to it.
  const a = of(two[0]),
    b = of(two[1]);
  if (two.length === 2 && a && b) {
    upright(s, "guides", a[0], Math.min(a[1], b[1]) + (a[1] < b[1] ? rad + 2 : 0), Math.max(a[1], b[1]) - (a[1] < b[1] ? 0 : rad + 2), "gx-gap");
    s.line("finding>finding", `M${r1(a[0])} ${r1(b[1])}H${r1(b[0])}`, "gx-run gx-s-strong gx-span");
  }
  if (reach)
    for (const want of [false, true])
      for (const near of [false, true])
        whiskers(
          s,
          want ? "finding" : "marks",
          want ? "strong" : "soft",
          seen.flatMap((q, j) => {
            const [a, b] = reach(q.i);
            return hot.has(q.i) === want && T.tight.has(q.k) === near ? [{ at: pts[j]![1], a: x(a), b: x(b) }] : [];
          }),
          "along",
          Math.min(5.5, F.rad) * (near ? CLOSE1 : 1),
        );
  const p = of(main),
    past = g.value(f?.against)?.value ?? g.lines().at(-1);
  if (f?.kind === "past" && p && past !== undefined)
    s.line("finding>finding", `M${r1(x(sign < 0 ? Math.abs(past) : past))} ${r1(p[1])}H${r1(p[0])}`, "gx-run gx-s-strong gx-span");
  s.marks(
    "marks",
    "soft",
    pts.filter((_, j) => !hot.has(seen[j]!.i) && !T.tight.has(seen[j]!.k)),
    rad,
  );
  if (T.tight.size)
    s.marks(
      "marks",
      "soft",
      pts.filter((_, j) => T.tight.has(seen[j]!.k)),
      rad * CLOSE1,
    );
  s.marks(
    "finding",
    "strong",
    pts.filter((_, j) => hot.has(seen[j]!.i)),
    rad * 1.12,
    { halo: true },
  );
  // Where the names stand over their rows, a line down through them would be in pieces: each row has its own short mark at nothing.
  if (even !== null && F.side) {
    /* The line of no difference is there already. */
  } else if (zero !== undefined && F.side) upright(s, "ground", zero, F.top, F.foot, "gx-axis");
  else if (zero !== undefined) s.line("ground", pts.map((p) => `M${r1(zero)} ${r1(p[1] - 7)}V${r1(p[1] + 7)}`).join(""), "gx-axis");
  for (const v of F.limits) upright(s, "guides", v, F.top, F.foot, limits.length ? "gx-guide" : "gx-mean", true);
  s.h = Math.max(s.h, F.foot + 4, under1);
  if (words && !(on >= 0 && rows.includes(on))) under(s, words);
  s.list = { rows, dark: (i) => hot.has(i) };
  s.hits = {
    x: pts.map((q) => q[0]),
    y: pts.map((q) => q[1]),
    shade: seen.map((q) => (hot.has(q.i) ? "strong" : "soft")),
    steps: walk(seen.length, (j) => hot.has(seen[j]!.i)),
    read: (j) => ({ title: withSpread(g, yn, seen[j]!.i), rows: [{ text: called(seen[j]!.i) }] }),
  };
}

/** "Kept 64% of its heat", "halved", "twice as long": a title that gives one number as a share of the other is only seen on a scale that starts at nothing. */
function shareSaid(title: string, l: [number, number][]): boolean {
  const near = (k: number, by: number) => l.some(([a, b]) => a > 0 && b > 0 && (Math.abs(b / a - k) <= by || Math.abs(a / b - k) <= by));
  if (
    [...title.matchAll(/(\d+(?:\.\d+)?)\s?%/g)].some((m) => {
      const k = Number(m[1]) / 100;
      return k > 0.02 && k < 1 && (near(k, 0.012) || near(1 - k, 0.012));
    })
  )
    return true;
  return (
    (/\b(?:half|halved|halves|halving|twice|doubled?|doubling)\b/i.test(title) && near(0.5, 0.07)) ||
    (/\b(?:a third|three times|trebled|tripled)\b/i.test(title) && near(1 / 3, 0.05)) ||
    (/\b(?:a quarter|four times|quadrupled)\b/i.test(title) && near(0.25, 0.04))
  );
}
/** The one row the finding is about doesn't stand last, where a reader comes to it after everything else: the order is turned round. Steps of a scale, and before and after, keep theirs. */
function foundFirst(rows: number[], told: readonly number[] | null, level: (i: number) => number, name: (i: number) => string): number[] {
  if (told?.length !== 1 || rows.length < 3 || level(rows.at(-1)!) !== told[0]) return rows;
  const l = rows.map(name);
  return stepsOf(l) || whenOf(l) ? rows : [...rows].reverse();
}
/** Whether the title is about which rows pass the limit, and not about how far each one moved: the rows then stand by where they ended. */
function aboutLimit(g: Graph): boolean {
  const v = g.r.guide?.kind === "level" ? g.value(g.r.guide.at) : undefined,
    t = g.words(g.r.title);
  if (!v) return false;
  // "Reads as plain English" is about the line called "Plain English mark".
  const own =
      (g.r.guide?.name ?? "")
        .toLowerCase()
        .match(/[a-z]{4,}/g)
        ?.filter((w) => !/^(?:mark|limit|level|line|target|score|standard|threshold|least|most|minimum|maximum)$/.test(w)) ?? [],
    low = t.toLowerCase();
  if (own.length > 1 && own.every((w) => low.includes(w))) return true;
  return (
    new RegExp(`(?<![\\d.])${String(Math.abs(v.value)).replace(".", "\\.")}(?![\\d]|\\.\\d)`).test(t.replace(/,(?=\d{3})/g, "")) ||
    (/\b(?:limit|target|aim|brief|standard|threshold|pass(?:ed|es)?|met|meets?|miss(?:ed|es)?|clear(?:ed|s)?|reach(?:ed|es)?|over|under|above|below)\b/i.test(
      t,
    ) &&
      !/\b(?:rose|fell|risen|fallen|gain\w*|improv\w*|increas\w*|decreas\w*|dropp?\w*|lower\w*|faster|slower|quicker|longer|shorter|chang\w*|grew|grown|less|more|up|down|cut)\b/i.test(
        t,
      ))
  );
}

/** Colour belongs to what the title names. Where it names some of the rows, the others stand in two greys; where it names none of them, or all, every row keeps its colour. */
export const greys = (g: Graph, hot: ReadonlySet<number>, rows: readonly number[], way?: (i: number) => number): boolean =>
  hot.size > 0 && rows.some((i) => !hot.has(i)) && !allNamed(g, hot, rows, way);
const COUNT = " one two three four five six seven eight nine ten eleven twelve".split(" "),
  RISES = /\b(?:rose|grew|gained|up|higher|increased?|climbed|more)\b/i,
  FALLS = /\b(?:fell|dropped|shrank|lost|down|lower|decreased?|cut|less|fewer)\b/i;
/** "In all four rooms", "every street", or "fell on scheme streets but rose next door" where the rows picked out went one way and the others the other: such a title is about every row. */
function allNamed(g: Graph, hot: ReadonlySet<number>, rows: readonly number[], way?: (i: number) => number): boolean {
  const t = g.words(g.r.title),
    one = g.r.names.row,
    many = g.r.names.rows,
    n = rows.length,
    noun = [one, many].filter((w): w is string => !!w && /^[a-z][a-z -]*$/i.test(w)).map((w) => w.toLowerCase());
  const m = /\b(?:all|both)(?: of)?(?: the)?((?: [\w-]+){1,3})/i.exec(t)?.[1]!.trim().toLowerCase().split(" ");
  if (m && (m[0] === String(n) || m[0] === COUNT[n] || (!/^\d/.test(m[0]!) && !COUNT.includes(m[0]!) && noun.some((w) => m.join(" ").startsWith(w)))))
    return true;
  if (one && new RegExp(`\\b(?:every|each) ${one.replace(/[^\w -]/g, "")}\\b`, "i").test(t)) return true;
  const two = t.split(/\b(?:but|while|whereas)\b/i);
  if (!way || two.length !== 2 || !((RISES.test(two[0]!) && FALLS.test(two[1]!)) || (FALLS.test(two[0]!) && RISES.test(two[1]!)))) return false;
  const on = Math.sign(way([...hot][0]!));
  return on !== 0 && rows.every((i) => Math.sign(way(i)) === (hot.has(i) ? on : -on));
}

export function pair(s: Scene, g: Graph) {
  const r = g.r,
    [an, bn] = r.y as [string, string],
    ca = g.col(an)!,
    cb = g.col(bn)!,
    sign = g.drops ? -1 : 1,
    signed = (V: (number | null)[]) => V.map((v) => (v === null ? null : v * sign)),
    rawA = g.val(an),
    rawB = g.val(bn),
    A = signed(rawA),
    B = signed(rawB),
    by = g.col(r.by)!,
    f = g.fact(r.mark);
  const here = Array.from({ length: g.n }, (_, i) => i).filter((i) => by.v![i] !== null),
    both = here.filter((i) => A[i] !== null && B[i] !== null),
    limits = g.lines().map((v) => (sign < 0 ? Math.abs(v) : v));
  // The rows go by what the finding compares: how far each moved, the commonest way first, or where each ended when the title is about a limit.
  const down = both.length > 0 && mean(both.map((i) => B[i]! - A[i]!)) < 0,
    ended = limits.length > 0 && aboutLimit(g),
    /* Which of the two numbers the limit divides the rows by: "only one of twelve reads as plain English" is about the whole contract, where one is over 60, and not the clause, where none is. */ parts =
      (V: (number | null)[]) => {
        const n = here.filter((i) => V[i] !== null && V[i]! >= limits[0]!).length;
        return n > 0 && n < here.length;
      },
    first = ended && !parts(B) && parts(A),
    told = g.leads(),
    rows0 = inOrder(
      here.map((i) => by.levels![by.v![i]!]!),
      (k) => {
        const i = here[k]!,
          a = A[i]!,
          b = B[i]!,
          by1 = first ? a : b;
        return ended ? (by1 === null ? -Infinity : r.flip ? -by1 : by1) : a === null || b === null ? -Infinity : down ? a - b : b - a;
      },
    ).map((k) => here[k]!),
    rows =
      both.length < here.length
        ? rows0
        : foundFirst(
            rows0,
            told,
            (i) => by.v![i]!,
            (i) => g.called(by.levels![by.v![i]!]!, by.name),
          );

  // The change may be held as either column less the other: "old minus new" is the same row as "new minus old".
  const gapOf = (way: 1 | -1) => rawB.map((b, i) => (b === null || rawA[i] === null ? null : way * (b - rawA[i]!)));
  const top1 = topRow(g, f, f && f.cols[0] === an ? rawA : f && f.cols[0] === bn ? rawB : topRow(g, f, gapOf(1)) >= 0 ? gapOf(1) : gapOf(-1)),
    picked = !told && f && ["count", "share"].includes(f.kind) ? g.picked() : null,
    isMean = f?.kind === "mean" || (ends(f) && g.fact(f!.parts![0])?.kind === "mean");
  const hot = new Set(told ? rows.filter((i) => told.includes(by.v![i]!)) : !isMean && top1 >= 0 ? [top1] : []),
    back = (i: number) => i >= 0 && ((!!picked && !picked[i]) || (!picked && greyed && !hot.has(i))),
    greyed = greys(g, hot, rows, (i) => (A[i] === null || B[i] === null ? 0 : B[i]! - A[i]!));
  // "From 8.1 to 3.3": two readings of one column, each printed large where it stands.
  const cells = new Set(
    !told && ends(f) && f!.parts!.every((p) => g.fact(p)?.kind === "value")
      ? f!.parts!.flatMap((p) => {
          const q = g.fact(p)!;
          return (rowsOf(g, q)[0] ?? []).slice(0, 1).map((i) => `${i}|${q.cols[0]}`);
        })
      : [],
  );
  // The average, where it is the result, has a row of its own under the rest.
  const ma = r.facts.find((q) => q.kind === "mean" && q.cols[0] === an && !q.where),
    mb = r.facts.find((q) => q.kind === "mean" && q.cols[0] === bn && !q.where),
    avg = isMean && ma && mb ? ([ma, mb] as const) : null,
    AVG = -1,
    list = avg ? [...rows, AVG] : rows,
    as = (q: Fact) => (ca.unit && !q.text.includes(ca.unit) ? unit(q.text, ca.unit) : q.text);
  const av = (i: number) => (i < 0 ? avg![0].value * sign : A[i]!),
    bv = (i: number) => (i < 0 ? avg![1].value * sign : B[i]!),
    /* A person's code is nobody's name: the row stands without one, and a press says that it is one person. */ codes = codedPeople(
      rows.map((i) => by.levels![by.v![i]!]!),
      r.names.row,
    ),
    called = (i: number) => (i < 0 ? "Average" : codes ? `One ${r.names.row}` : g.called(by.levels![by.v![i]!]!, by.name));

  // The scale's name carries the unit. With none, a unit in letters is said once beside the names of the two dots, where there are rows enough to print it a dozen times.
  const u = ca.unit ?? "",
    axis1 = r.names.scale && u === (cb.unit ?? "") ? unsigned(g.headed(r.names.scale, u), u) : (r.names.scale ?? ""),
    said1 = (t: string) =>
      t
        .toLowerCase()
        .match(/[a-z]{3,}/g)
        ?.filter((w) => !/^(?:and|the|for)$/.test(w)) ?? [],
    /* "Share of children and share of yard, %" under the names "Share of children" and "Share of yard". */ axis =
      !lettered(u) && u && said1(axis1).length > 1 && said1(axis1).every((w) => said1(`${g.name(an)} ${g.name(bn)}`).includes(w)) ? "" : axis1,
    once = !axis && ((rows.length > 5 && /^[a-z]{2,}$/i.test(u)) || /^[a-z]{3,}$/i.test(u)) && u === cb.unit,
    bare = once || (!!axis && lettered(u) && axis.includes(u));
  const [wa, wb] = tidy(short(g.name(an)), short(g.name(bn))),
    words = noteWords(g),
    spot = r.noteOn ? g.noted() : null,
    on = r.noteOn ? spot?.rows.find((i) => A[i] !== null || B[i] !== null) : [...hot][0],
    noteAt = on === undefined ? null : spot?.col === an && A[on] !== null ? A[on]! : (B[on] ?? A[on]!);
  const own = sign > 0 ? ownEnds(axis, [...list.flatMap((i) => [av(i), bv(i)]).filter((v): v is number => v !== null), ...limits]) : null,
    against = rows.filter((i) => A[i] !== null && B[i] !== null && (down ? B[i]! > A[i]! : B[i]! < A[i]!)),
    T = codes
      ? { names: [...rows.map(() => ""), ...(avg ? ["Average"] : [])], tight: new Map<number, number>(), first: undefined }
      : thinned(
          s,
          g,
          [
            ...titled(
              g,
              rows.map((i) => by.levels![by.v![i]!]!),
              by.name,
            ),
            ...(avg ? ["Average"] : []),
          ],
          [
            ...(avg ? [rows.length] : []),
            ...rows.flatMap((i, k) => (hot.has(i) || i === on ? [k] : [])),
            ...(against.length < 4 ? against.map((i) => rows.indexOf(i)) : []),
          ],
        ),
    shown = T.names;
  const label = (i: number, col: string, big: boolean): Label => ({
      text:
        i < 0
          ? bare && !(big && !s.mute && brief(u))
            ? bared(as(avg![col === an ? 0 : 1]), u)
            : as(avg![col === an ? 0 : 1])
          : g.print(col, i, bare && !(big && !s.mute && brief(u))),
      size: big ? BIG(s) : s.tag,
      weight: big ? "f" : "r",
      ...(back(i) ? { quiet: true } : {}),
    }),
    onA = (i: number) => first && !!told && hot.has(i),
    bigA = (i: number) => onA(i) || cells.has(`${i}|${an}`),
    bigB = (i: number) => i === AVG || (hot.has(i) && !cells.size && !onA(i)) || cells.has(`${i}|${bn}`);
  // "Kept 64% of its heat": the title's own number stands under the second of the two readings it comes from. In a table of many rows it is about the row picked out, and where another would do as well nobody can tell.
  const full = list.filter((i) => av(i) !== null && bv(i) !== null),
    mine = full.filter((i) => hot.has(i) || i === AVG || bigA(i) || bigB(i)),
    whens = whenOf([wa, wb]),
    sums = g.worked(
      bn,
      full.map(
        (i): Both => ({
          a: av(i)!,
          b: bv(i)!,
          ta: label(i, an, bigA(i)).text,
          tb: label(i, bn, bigB(i)).text,
          ...(whens ? {} : { either: true }),
          ...(bigA(i) === bigB(i) ? {} : { hot: bigB(i) ? ("b" as const) : ("a" as const) }),
          ...((mine.length ? mine.includes(i) : full.length < 3) ? {} : { aside: true }),
        }),
      ),
      limits.length ? [] : [axis],
    ),
    foot = (i: number, at: "a" | "b") => {
      const q = sums.find((q) => full[q.pair] === i && q.at === at);
      return q ? { foot: q.text } : {};
    };
  const F = sheet(
    s,
    list.map((i, at): Row => {
      if (T.tight.has(at))
        return {
          tight: T.tight.get(at)!,
          far: lastStep(shown, at + T.tight.get(at)! - 1),
          name: "",
          strong: false,
          dots: [av(i), bv(i)].flatMap((v): Dot[] => (v === null ? [] : [{ v, side: 1, label: { text: "", size: s.tag, weight: "r" } }])),
        };
      const a = av(i),
        b = bv(i),
        name = i < 0 ? "Average" : shown[at]!,
        strong = hot.has(i) || i === AVG,
        la1 = () => ({ ...label(i, an, bigA(i)), ...foot(i, "a") }),
        lb = () => ({ ...label(i, bn, bigB(i)), ...foot(i, "b") });
      if (a === null && b === null) return { name, strong, dots: [], blank: `No ${missing(u, axis)}s` };
      const dots: Dot[] =
        a === null
          ? [{ v: b, side: 1, label: lb() }]
          : b === null
            ? [{ v: a, side: 1, label: la1() }]
            : [
                { v: a, side: b >= a ? -1 : 1, label: la1() },
                { v: b, side: b >= a ? 1 : -1, label: lb() },
              ];
      // The same number twice is printed once, and both dots are there to be seen.
      if (dots.length === 2 && a === b) {
        dots[0]!.v = dots[1]!.v;
        dots[0]!.label = { ...dots[0]!.label, text: "" };
        dots[1]!.label = { ...dots[1]!.label, tail: "both" };
      }
      return {
        name,
        strong,
        dots,
        ...(i === on && noteAt !== null && words
          ? { note: { text: lighter(words, g.print(noteAt === A[i] && spot?.col === an ? an : B[i] === null ? an : bn, i, true)), v: noteAt } }
          : {}),
      };
    }),
    {
      axis,
      key: [
        ["soft", wa],
        ["strong", wb],
      ],
      ...(once ? { tail: s.m(`${wa}${wb}Both in ${u}`, s.tag, "b") + 90 < s.w ? `Both in ${u}` : u } : {}),
      limits,
      limit: limits.length ? g.limit() : "",
      loose:
        (both.length < 4 ? LEVEL : SAME).test(g.words(r.title)) ||
        shareSaid(
          g.words(r.title),
          both.map((i) => [A[i]!, B[i]!]),
        )
          ? 1
          : 0.3,
      ...(T.first ? { first: T.first } : {}),
      ...(typedClock(g, r.y) ? { clock: true } : {}),
      ...(own ? { span: own, reach: 4 } : {}),
    },
  );

  const { x, mid } = F,
    rad = F.rad * 0.94,
    P = list.flatMap((i, k) => {
      const a = av(i),
        b = bv(i);
      return a === null && b === null
        ? []
        : [{ i, t: T.tight.has(k), a: a === null ? null : ([x(a), mid[k]!] as Pt), b: b === null ? null : ([x(b), mid[k]!] as Pt) }];
    });
  for (const [col, V, W, name] of [
    [an, A, B, wa],
    [bn, B, A, wb],
  ] as const) {
    const gone = rows.filter((i) => V[i] === null && W[i] !== null);
    void col;
    if (gone.length && s.words) s.said.push(`No ${name} ${missing(u, axis)} for ${listed(gone.map(called))}`);
  }
  const under1 = own ? whole(s, F, own, mid) : cutFoot(s, F, u);
  if (!own) for (const y of mid) level(s, "ground", y, F.left - rad, F.right + rad, "gx-grid");
  // From the edge of one dot to the edge of the other, so neither has a line across it.
  const bar = (want: (i: number) => boolean) =>
      P.filter((p) => p.a && p.b && want(p.i) && Math.abs(p.a[0] - p.b[0]) > 2 * rad)
        .map((p) => {
          const own = p.t ? rad * CLOSE1 : rad,
            k = p.b![0] > p.a![0] ? own : -own;
          return `M${r1(p.a![0] + k)} ${r1(p.a![1])}H${r1(p.b![0] - k)}`;
        })
        .join(""),
    strong = (i: number) => hot.has(i) || i === AVG;
  for (const [d, cls, layer] of [
    [bar((i) => !back(i) && !strong(i)), "gx-run gx-s-soft", "marks"],
    [bar(back), "gx-run gx-s-pale", "marks"],
    [bar((i) => strong(i) && !back(i)), "gx-run gx-s-strong gx-span", "finding"],
  ] as const)
    if (d) s.line(layer, d, cls);
  // Each end keeps its shade in every row, or nobody can tell which way it went.
  const upon = (p: (typeof P)[number]) => !!p.a && !!p.b && Math.abs(p.a[0] - p.b[0]) < rad * 0.6;
  for (const t of [true, false])
    for (const grey of [true, false]) {
      const mine = P.filter((p) => p.t === t && back(p.i) === grey),
        rad = F.rad * 0.94 * (t ? CLOSE1 : 1),
        o = grey ? { grey } : {};
      s.marks(
        "marks",
        "soft",
        mine.flatMap((p) => (p.a && upon(p) ? [p.a] : [])),
        rad * F.behind,
        o,
      );
      s.marks(
        "marks",
        "soft",
        mine.flatMap((p) => (p.a && !upon(p) ? [p.a] : [])),
        rad,
        o,
      );
      s.marks(
        "groups>marks",
        "strong",
        mine.flatMap((p) => (p.b ? [p.b] : [])),
        rad * (grey ? 1 : 1.06),
        { halo: true, ...o },
      );
    }
  if (F.x.lo < 0 && F.x.hi > 0) upright(s, "ground", x(0), F.top, F.foot, "gx-axis");
  for (const v of F.limits) upright(s, "guides", v, F.top, F.foot, "gx-guide", true);
  s.h = Math.max(s.h, F.foot + 4, under1);
  if (words && (on === undefined || noteAt === null || !rows.includes(on))) under(s, words);
  const H = P.flatMap((p) => [
    ...(p.a ? [{ i: p.i, p: p.a, t: p.i < 0 ? as(avg![0]) : g.typed(an, p.i), w: wa, sh: (back(p.i) ? "quiet" : "soft") as Shade }] : []),
    ...(p.b ? [{ i: p.i, p: p.b, t: p.i < 0 ? as(avg![1]) : g.typed(bn, p.i), w: wb, sh: (back(p.i) ? "quiet" : "strong") as Shade }] : []),
  ]);
  s.list = { rows: list.filter((i) => i >= 0), dark: strong };
  s.hits = {
    x: H.map((h) => h.p[0]),
    y: H.map((h) => h.p[1]),
    shade: H.map((h) => h.sh),
    steps: walk(H.length, (j) => strong(H[j]!.i)),
    read: (j) => ({ title: H[j]!.t, rows: [{ shade: H[j]!.sh, text: `${called(H[j]!.i)}, ${H[j]!.w.charAt(0).toLowerCase()}${H[j]!.w.slice(1)}` }] }),
  };
}
/**
 * Two things measured side by side in each row: two fine lines from nothing, one close above the other, each to its own dot and its
 * number. Neither turned into the other, so no line joins them. The one the title is about is dark and stands on top in every row.
 */
export function sides(s: Scene, g: Graph) {
  const r = g.r,
    [an, bn] = r.y as [string, string],
    ca = g.col(an)!,
    cb = g.col(bn)!,
    A = g.val(an),
    B = g.val(bn),
    by = g.col(r.by)!,
    f = g.fact(r.mark),
    z = tickSize(s),
    phone = s.phone,
    title = g.words(r.title),
    limits = g.lines(),
    named = [short(g.name(an)), short(g.name(bn))],
    [wa, wb] = tidy(named[0]!, named[1]!);
  const here = Array.from({ length: g.n }, (_, i) => i).filter((i) => by.v![i] !== null),
    both = here.filter((i) => A[i] !== null && B[i] !== null),
    told = g.leads(),
    called = (i: number) => (i < 0 ? "Average" : g.called(by.levels![by.v![i]!]!, by.name));
  // Which of the two the title is about: the one it names, else the one whose number it says, or says first, else the one the finding was read from.
  const inIt = inTitle(g, named),
    about2 = subjectOf(title, named),
    says = (col: string, V: (number | null)[]) => here.some((i) => V[i] !== null && saysNumber(title, V[i]!, g.print(col, i, false))),
    sa = says(an, A),
    sb = says(bn, B),
    said0 = (told ? here.filter((i) => told.includes(by.v![i]!)) : [])
      .flatMap((i) =>
        [
          [an, A, 0],
          [bn, B, 1],
        ].flatMap(([n, V, k]) => {
          const v = (V as (number | null)[])[i],
            p = v === null || v === undefined ? -1 : title.indexOf(g.print(n as string, i, false));
          return p < 0 ? [] : [{ p, k: k as number }];
        }),
      )
      .sort((a, b) => a.p - b.p)[0]?.k,
    at =
      inIt.length === 1
        ? inIt[0]!
        : about2 !== null
          ? about2
          : sa !== sb
            ? sa
              ? 0
              : 1
            : said0 !== undefined
              ? said0
              : f?.cols[0] === an && f.kind !== "mean"
                ? 0
                : 1,
    one = at ? { n: bn, V: B, w: wb } : { n: an, V: A, w: wa },
    two = at ? { n: an, V: A, w: wa } : { n: bn, V: B, w: wb };
  // The rows go by how far apart the two are, the commonest way first, so that the ones that went against the rest stand together at the foot.
  const down = both.length > 0 && mean(both.map((i) => one.V[i]! - two.V[i]!)) < 0,
    rows0 = inOrder(
      here.map((i) => by.levels![by.v![i]!]!),
      (k) => {
        const a = one.V[here[k]!],
          b = two.V[here[k]!];
        return a === null || b === null || a === undefined || b === undefined ? -Infinity : down ? b - a : a - b;
      },
    ).map((k) => here[k]!),
    rows = both.length < here.length ? rows0 : foundFirst(rows0, told, (i) => by.v![i]!, called),
    hot = new Set(told ? rows.filter((i) => told.includes(by.v![i]!)) : []);
  const m1 = r.facts.find((q) => q.kind === "mean" && q.cols[0] === one.n && !q.where),
    m2 = r.facts.find((q) => q.kind === "mean" && q.cols[0] === two.n && !q.where),
    avg = !told && f?.kind === "mean" && m1 && m2 ? ([m1, m2] as const) : null,
    list = avg ? [...rows, -1] : rows,
    strong = (i: number) => i < 0 || hot.has(i),
    greyed = greys(g, hot, rows),
    grey = (i: number) => i >= 0 && greyed && !hot.has(i);
  const u = ca.unit ?? "",
    said1 = (t: string) =>
      t
        .toLowerCase()
        .match(/[a-z]{3,}/g)
        ?.filter((w) => !/^(?:and|the|for|with)$/.test(w)) ?? [],
    axis1 = r.names.scale ? (u === (cb.unit ?? "") ? unsigned(g.headed(r.names.scale, u), u) : r.names.scale) : "",
    axis = said1(axis1).length > 1 && said1(axis1).every((w) => said1(`${named.join(" ")} ${u}`).includes(w)) ? "" : axis1,
    bare = !!axis && lettered(u) && axis.includes(u);
  const val = (q: typeof one, i: number): number | null => (i < 0 ? avg![q === one ? 0 : 1].value : (q.V[i] ?? null)),
    text = (q: typeof one, i: number, big: boolean) => {
      if (i >= 0) return g.print(q.n, i, bare && !(big && !s.mute && brief(u)));
      const t = avg![q === one ? 0 : 1].text,
        full = ca.unit && !t.includes(ca.unit) ? unit(t, ca.unit) : t;
      return bare && !(big && brief(u)) ? bared(full, u) : full;
    };
  // In a row picked out, the number the title says is the large one, or both where it says both. Where it says neither, the dark one is.
  const large = (q: typeof one, i: number) => {
    if (!strong(i) || s.mute) return false;
    const on = (p: typeof one) => i >= 0 && p.V[i] !== null && saysNumber(title, p.V[i]!, g.print(p.n, i, false)),
      a = on(one),
      b = on(two);
    return a || b ? (q === one ? a : b) : q === one;
  };
  const full = list.filter((i) => val(one, i) !== null && val(two, i) !== null),
    sums = g.worked(
      one.n,
      full.map(
        (i): Both => ({
          a: val(two, i)!,
          b: val(one, i)!,
          ta: text(two, i, large(two, i)),
          tb: text(one, i, large(one, i)),
          either: true,
          ...(strong(i) || (!hot.size && full.length < 3) ? {} : { aside: true }),
        }),
      ),
      limits.length ? [] : [axis],
    ),
    foot = (i: number, q: typeof one) => {
      const w = sums.find((k) => full[k.pair] === i && (k.at === "b") === (q === one));
      return w?.text ?? "";
    };

  // Each average's own spread, where the table gives one for every number of both. A tile has no line under its title to say what it is.
  const reachA = s.words && !s.tall ? reachOf(g, one.n) : null,
    reachB = reachA ? reachOf(g, two.n) : null,
    spans = reachA && reachB ? here.flatMap((i) => [...(one.V[i] === null ? [] : [reachA(i)]), ...(two.V[i] === null ? [] : [reachB(i)])]) : [],
    thin = spans.length > 0 && shows(s, g, one.n, spans, Math.max(...spans.flat(), 0) * 0.012),
    reach = (q: typeof one, i: number): [number, number] | null => (!thin || i < 0 || q.V[i] === null ? null : (q === one ? reachA! : reachB!)(i)),
    end = (q: typeof one, i: number, v: number): number => {
      const w = reach(q, i);
      return w ? w[v < 0 ? 0 : 1] : v;
    };
  const against = both.filter((i) => (down ? one.V[i]! > two.V[i]! : one.V[i]! < two.V[i]!)),
    words = noteWords(g),
    spot = r.noteOn ? g.noted() : null,
    on = r.noteOn ? spot?.rows[0] : [...hot][0];
  const T = thinned(
      s,
      g,
      [
        ...titled(
          g,
          rows.map((i) => by.levels![by.v![i]!]!),
          by.name,
        ),
        ...(avg ? ["Average"] : []),
      ],
      [
        ...(avg ? [rows.length] : []),
        ...rows.flatMap((i, k) => (hot.has(i) || i === on ? [k] : [])),
        ...(against.length < 4 ? against.map((i) => rows.indexOf(i)) : []),
      ],
    ),
    shown = T.names;
  type Put = {
    v: number;
    /** Where its spread ends, and so where its number starts. */ e: number;
    q: typeof one;
    text: string;
    size: number;
    big: boolean;
    tail: string;
    w: number;
  };
  const n = list.length - T.tight.size,
    tag = s.tag,
    tight = !!s.tall && (s.tall - 50) / n < 34,
    /* Before stands over after. */ rowOf = turnOf([wa, wb])?.[1] === at ? [two, one] : [one, two],
    puts = list.map((i, k) =>
      rowOf.flatMap((q): Put[] => {
        const v = val(q, i);
        if (v === null) return [];
        const big = large(q, i) && !tight,
          size = big ? BIG(s) : tag,
          t = s.words && !T.tight.has(k) && !(tight && (q === two || (s.tall! / n < 26 && !strong(i)))) ? text(q, i, big) : "",
          tail = t && !tight ? foot(i, q) : "";
        return [
          {
            v,
            e: end(q, i, v),
            q,
            text: t,
            size,
            big,
            tail,
            w: t ? s.m(t, size, big ? "f" : strong(i) && q === one ? "b" : "r") + 1 + (tail ? 7 + s.m(tail, tag, "r") : 0) : 0,
          },
        ];
      }),
    );
  const nameOf = (k: number) => (T.tight.has(k) ? "" : shown[k]!),
    room = s.w * (s.tall && phone ? 0.42 : phone ? 0.32 : 0.36),
    heavy = (k: number): Weight => (strong(list[k]!) ? "b" : "r"),
    most = s.words ? Math.max(...list.map((_, k) => s.m(nameOf(k), tag, heavy(k)))) : 0,
    beside = !s.words || !!s.tall || !phone || most <= room,
    lines = list.map((_, k) =>
      !s.words || !nameOf(k)
        ? []
        : beside && most <= room
          ? [nameOf(k)]
          : fitRows(s, nameOf(k), beside ? room : s.w - EDGE, heavy(k), s.tall && (s.tall - 50) / n < tag * 2.7 ? 1 : 2),
    );
  const all = [...puts.flatMap((l) => l.map((q) => q.v)), ...(thin ? spans.flat() : []), ...limits],
    /* A rating from 1 to 10 has no nought: its lines start at 1, and the scale stands under them. */ rated = ownEnds(axis || g.title(an), all),
    own = rated && rated[0] > 0 ? rated : null,
    lo = own?.[0] ?? Math.min(0, ...all),
    hi = own?.[1] ?? (Math.max(0, ...all) || (lo < 0 ? 0 : 1)),
    base = Math.min(R(s) * 0.86, s.tall ? (s.tall - 40) / n / 5 : 9),
    left0 = beside && s.words ? Math.ceil(Math.max(...lines.flatMap((l, k) => l.map((t) => s.m(t, tag, heavy(k)))))) + (phone ? 14 : 22) : 0;
  // A number that would lie on the line the rows are judged by stands past it, and the line runs whole.
  const lies = (q: Put): number | null => {
      if (!q.w || q.v < 0) return null;
      const from = x1(q.e) + base + GAP;
      return limits.find((v) => v >= q.e && x1(v) > from - 7 && x1(v) < from + q.w + 4) ?? null;
    },
    x1 = (v: number) => left + ((v - lo) / (hi - lo)) * (right - left),
    clear = () => {
      for (let go = 0; go < 12; go++)
        for (const q of puts.flat()) {
          const v = lies(q);
          if (v === null) continue;
          const p = (v - lo) / (hi - lo);
          if (p > 0.02) right = Math.min(right, left + (s.w - EDGE - q.w - 8 - left) / p);
        }
    };
  const start = left0 + (all.some((v) => v - lo < (hi - lo) * 0.02) ? base + 1 : 1);
  let left = start,
    right = s.w - EDGE - base;
  for (let go = 0; go < 12; go++)
    for (const q of puts.flat()) {
      const p = (q.e - lo) / (hi - lo),
        need = q.w + (q.w ? base + GAP : 0);
      if (q.v < 0) {
        if (p < 0.98) left = Math.max(left, (left0 + need - right * p) / (1 - p));
      } else if (p > 0.02) right = Math.min(right, left + (s.w - EDGE - need - left) / p);
    }
  if (right - left < 90 && puts.some((l) => l.some((q) => q.tail))) {
    for (const q of puts.flat())
      if (q.tail) {
        q.w -= 7 + s.m(q.tail, tag, "r");
        q.tail = "";
      }
    left = start;
    right = s.w - EDGE - base;
    for (let go = 0; go < 12; go++)
      for (const q of puts.flat()) {
        const p = (q.e - lo) / (hi - lo),
          need = q.w + (q.w ? base + GAP : 0);
        if (q.v < 0) {
          if (p < 0.98) left = Math.max(left, (left0 + need - right * p) / (1 - p));
        } else if (p > 0.02) right = Math.min(right, left + (s.w - EDGE - need - left) / p);
      }
  }
  clear();
  const x = scale(lo, hi, left, right);

  // On a tile the scale's name gives way where the rows would run out of the box.
  let y = s.head;
  const l = s.words && axis ? wrap(axis, s.w - EDGE, z, "r", s.m) : [];
  if (l.length && !(s.tall && (s.tall - y - (l.length + 1) * z * LEAD - 20) / n < tag * 1.15)) {
    s.write(
      "ground",
      l.map((text) => ({ text, size: z, tone: "muted" as const })),
      0,
      y,
    );
    y += l.length * z * LEAD + 10;
  }
  if (s.words)
    y =
      keyed(
        s,
        rowOf.map((q) => [q === one ? "strong" : "soft", q.w] as [Shade, string]),
        undefined,
        y,
        base,
      ) + (s.tall ? 8 : 14);
  const sign = limits.length && s.words && !s.tall ? flag(s, g.limit(), x(limits.at(-1)!)) : null;
  if (sign) {
    s.write("guides", sign.lines, sign.x, y, sign.anchor);
    y += sign.h + 6;
  }
  const top = sign?.over === false ? y - sign.h - 4 : y;
  if (T.first && s.words) {
    s.write("ground", [{ text: T.first, size: z, tone: "muted" }], 0, y - 6);
    y += z * LEAD;
  }
  const pitch = s.tall ? Math.max(s.words ? tag * 1.15 : 4, (s.tall - y - 2) / n) : 0,
    spotsAt: { i: number; q: Put; p: Pt }[] = [],
    zero = x(Math.max(0, lo)),
    fine: typeof spotsAt = [];
  let done = false,
    pad = 0;
  list.forEach((i, k) => {
    // A run of rows without names stands close, each still two lines from nothing, and a word beside it or over it says how many.
    const run1 = T.tight.get(k);
    if (run1 !== undefined) {
      const l = puts[k]!,
        apart = 2 * base * CLOSE1 + 1,
        step = 2 * apart + (phone ? 4 : 3.4),
        line = tag * LEAD;
      if (run1 && s.words) {
        pad = beside ? Math.max(0, line - run1 * step) / 2 + 3 : 0;
        s.write("marks", [{ text: `${run1} more`, tone: "muted" }], 0, beside ? y + pad + (run1 * step) / 2 - tag * 0.62 : y);
        y += beside ? pad : line + 2;
      }
      l.forEach((q, j) => {
        const c = y + apart * (j + 0.5) + 1.7,
          px = x(q.v),
          dark = q.q === one;
        fine.push({ i, q, p: [px, c] });
        if (Math.abs(px - zero) > base * CLOSE1)
          s.line(
            thin ? "ground" : dark ? "groups>marks" : "marks",
            `M${r1(zero)} ${r1(c)}H${r1(px - (q.v < 0 ? -1 : 1) * base * CLOSE1)}`,
            thin ? "gx-grid" : `gx-run gx-s-${grey(i) ? (dark ? "quiet" : "pale") : dark ? "strong" : "soft"}`,
          );
      });
      y += step + (T.tight.get(k + 1) === 0 ? 0 : pad + (beside ? 12 : 13));
      return;
    }
    const l = puts[k]!,
      h = (q?: Put) => (q ? q.size * (s.words ? (q.big ? 1.02 : 1.16) : 1) : 0),
      apart = s.tall ? Math.min(pitch * 0.42, tag * 1.25) : Math.max(tag * 1.22, (h(l[0]) + h(l[1])) / 2),
      nameH = lines[k]!.length * tag * LEAD,
      tall = Math.max(h(l[0]) / 2 + apart * (l.length - 1) + h(l.at(-1)) / 2, beside ? nameH : 0, tag),
      from = beside ? y : y + nameH + 3,
      y1 =
        l.length > 1
          ? s.tall
            ? from + pitch / 2 - apart / 2
            : from + (tall - (h(l[0]) / 2 + apart + h(l[1]) / 2)) / 2 + h(l[0]) / 2
          : from + tall / 2;
    if (s.words)
      s.write(
        "marks",
        lines[k]!.map((text) => ({ text, weight: heavy(k), row: lines.length <= PLOT_LIMITS.namedRows })),
        0,
        beside ? (s.tall ? from + (pitch - nameH) / 2 : from + (tall - nameH) / 2) : y,
      );
    if (!l.length && s.words) s.write("marks", [{ text: `No ${missing(u, axis)}s`, tone: "muted" }], left0, from + tall / 2 - tag * 0.62);
    l.forEach((q, j) => {
      const c = y1 + j * apart,
        px = x(q.v),
        dark = q.q === one,
        side = q.v < 0 ? -1 : 1;
      spotsAt.push({ i, q, p: [px, c] });
      if (Math.abs(px - zero) > base)
        s.line(
          thin ? "ground" : dark ? "groups>marks" : "marks",
          `M${r1(zero)} ${r1(c)}H${r1(px - side * base)}`,
          thin ? "gx-grid" : `gx-run gx-s-${grey(i) ? (dark ? "quiet" : "pale") : dark ? "strong" : "soft"}`,
        );
      if (!q.text) return;
      const past = lies(q),
        from1 = past === null ? x(q.e) + side * (base + GAP) : x(past) + 8;
      s.write(
        dark && strong(i) ? "finding>marks" : "marks",
        [{ text: q.text, size: q.size, weight: q.big ? "f" : strong(i) && dark ? "b" : "r", ...(grey(i) ? { tone: "muted" as const } : {}) }],
        from1,
        c - q.size * 0.62,
        side > 0 ? "start" : "end",
        { halo: true },
      );
      if (q.tail) {
        s.write(
          "marks",
          [{ text: q.tail, tone: "muted" }],
          from1 + side * (q.w - 1 - s.m(q.tail, tag, "r")),
          c - tag * 0.62 + (q.big ? 1.5 : 0),
          side > 0 ? "start" : "end",
        );
        s.sums.push(q.tail);
      }
    });
    y = s.tall ? y + pitch : from + tall + (beside ? (phone ? 15 : n <= 8 ? 19 : 14) : 13);
    // The note stands under its own row, at the start of the lines.
    if (words && i === on && s.words && !s.tall) {
      const w = s.w - EDGE - left0,
        t = wrap(words, Math.min(w - 9, phone ? 230 : 300), tag, "r", s.m);
      y -= beside ? (phone ? 7 : 9) : 11;
      s.write(
        "finding",
        t.map((text) => ({ text, tone: "muted" as const })),
        left + 9,
        y,
      );
      y += t.length * tag * LEAD + (phone ? 15 : 18);
      done = true;
    }
  });
  const foot1 = y - (s.tall ? 0 : 8);
  if (own && s.words && !s.tall) y = footAxis(s, x, endTicks(own), y - 4, left, x(hi), "", { gap: 0 }) + 6;
  s.line(
    "ground",
    beside
      ? `M${r1(zero)} ${r1(top)}V${r1(foot1)}`
      : spotsAt
          .filter((q, k) => spotsAt.findIndex((p) => p.i === q.i) === k)
          .map((q) => {
            const l = spotsAt.filter((p) => p.i === q.i);
            return `M${r1(zero)} ${r1(l[0]!.p[1] - 7)}V${r1(l.at(-1)!.p[1] + 7)}`;
          })
          .join(""),
    "gx-axis",
  );
  for (const v of limits) upright(s, "guides", x(v), top, foot1, "gx-guide", true);
  for (const [all, base1] of [
    [fine, base * CLOSE1],
    [spotsAt, base],
  ] as const)
    for (const g1 of [true, false]) {
      const mine = all.filter((q) => grey(q.i) === g1),
        o = g1 ? { grey: g1 } : {};
      s.marks(
        "marks",
        "soft",
        mine.flatMap((q) => (q.q.q === two ? [q.p] : [])),
        base1,
        o,
      );
      s.marks(
        "groups>marks",
        "strong",
        mine.flatMap((q) => (q.q.q === one ? [q.p] : [])),
        base1 * (g1 ? 1 : 1.06),
        o,
      );
    }
  if (thin)
    for (const [all, k] of [
      [fine, CLOSE1],
      [spotsAt, 1],
    ] as const)
      for (const g1 of [true, false])
        for (const q1 of [two, one])
          whiskers(
            s,
            q1 === one && !g1 ? "finding" : "marks",
            g1 ? (q1 === one ? "quiet" : "pale") : q1 === one ? "strong" : "soft",
            all.flatMap((q) => {
              const w = q.q.q === q1 && grey(q.i) === g1 ? reach(q1, q.i) : null;
              return w ? [{ at: q.p[1], a: x(w[0]), b: x(w[1]) }] : [];
            }),
            "along",
            Math.min(5, base) * k,
          );
  spotsAt.push(...fine);
  spotsAt.sort((a, b) => a.p[1] - b.p[1]);
  for (const q of [one, two]) {
    const gone = rows.filter((i) => val(q, i) === null && val(q === one ? two : one, i) !== null);
    if (gone.length && s.words) s.said.push(`No ${q.w} ${missing(u, axis)} for ${listed(gone.map(called))}`);
  }
  s.h = s.tall ? Math.max(s.tall, y) : Math.max(s.h, y - 6);
  if (words && !done && !s.tall) under(s, words);
  s.list = { rows: list.filter((i) => i >= 0), dark: strong };
  s.hits = {
    x: spotsAt.map((q) => q.p[0]),
    y: spotsAt.map((q) => q.p[1]),
    shade: spotsAt.map((q) => (grey(q.i) ? "quiet" : q.q.q === one ? "strong" : "soft")),
    steps: walk(spotsAt.length, (j) => strong(spotsAt[j]!.i)),
    read: (j) => {
      const q = spotsAt[j]!,
        w = q.q.q.w;
      return {
        title: q.i < 0 ? text(q.q.q, q.i, true) : withSpread(g, q.q.q.n, q.i),
        rows: [{ shade: grey(q.i) ? "quiet" : q.q.q === one ? "strong" : "soft", text: `${called(q.i)}, ${w.charAt(0).toLowerCase()}${w.slice(1)}` }],
      };
    },
  };
}
/** "Wait before" and "Wait after" become "Before" and "After" beside their dots: the shared words are in the title or the scale. */
function tidy(a: string, b: string): [string, string] {
  const p = a.split(" "),
    q = b.split(" ");
  let i = 0,
    j = 0;
  while (i < p.length - 1 && i < q.length - 1 && p[i]!.toLowerCase() === q[i]!.toLowerCase()) i++;
  while (j < p.length - i - 1 && j < q.length - i - 1 && p[p.length - 1 - j]!.toLowerCase() === q[q.length - 1 - j]!.toLowerCase()) j++;
  const cut = (v: string[]) => cap(v.slice(i, v.length - j).join(" ")),
    A = cut(p),
    B = cut(q);
  return i && /^(before|after|first|last|start|end|now|then|\d)/i.test(A) && !(/^\d{1,2}$/.test(B) && /^\d{1,2}$/.test(A))
    ? [`${p.slice(0, i).join(" ")} ${A.toLowerCase()}`, B]
    : [a, b];
}

/* ---------------- rows that stand in groups ---------------- */

/** The most rows drawn one under the other in their groups. */
export const GROUPED = 30;
/** Rows that stand together, and the number they come to between them. */
export type Block = {
  /** The fact that gives its number. */ id: string;
  name: string;
  at: number;
  text: string;
  /** What the number is, where it isn't the group's own share. */ word: string;
  /** A total has no place on the scale of its rows, so it has no line through them. */ sum: boolean;
  dark: boolean;
  /** Where its rows are among all of them. */ rows: number[];
  from: number;
};
/**
 * The groups of rows the finding compares, where the recipe gives each a number of its own and every row is in one of them: twelve months in two halves.
 * Of two the later is dark, unless the finding is about the first. Of more, only one the plan, the mark or the title names. Null where the rows make no such groups.
 */
export function grouped(g: Graph, col: string, at: readonly number[]): Block[] | null {
  const r = g.r,
    V = g.val(col),
    fs = (r.steps ?? []).flatMap((id) => g.fact(id) ?? []);
  if (fs.length < 2 || fs.length > 4 || at.length > GROUPED || new Set(at).size < at.length) return null;
  const sets = fs.map((f) => {
    const m = f.where ? match(g.data, f.where) : null,
      own = new Set(m?.flatMap((ok, i) => (ok && V[i] !== null ? [V[i]!] : [])) ?? []);
    return at.flatMap((v, k) => (own.has(v) ? [k] : []));
  });
  if (sets.some((q) => q.length < 2) || sets.reduce((n, q) => n + q.length, 0) !== at.length || new Set(sets.flat()).size !== at.length) return null;
  const say = (k: number) => {
      const c = g.col(col),
        v = at[k]!;
      return c?.levels ? g.called(c.levels[v]!, col) : `${v}`;
    },
    names = fs.map((f, k) => own(r.names, f.id) ?? `${say(sets[k]![0]!)} to ${say(sets[k]!.at(-1)!)}`);
  const one = fs.findIndex((f) => f.id === r.mark || (!!r.strong && own(r.names, f.id) === r.strong)),
    named = one >= 0 ? [one] : fs.length === 2 ? [1] : inTitle(g, names);
  return fs
    .map((f, k) => ({
      id: f.id,
      name: names[k]!,
      at: f.value,
      text: f.say ?? f.text,
      word: f.kind === "mean" ? "average" : f.kind === "median" ? "middle one" : f.kind === "sum" ? "in all" : "",
      sum: f.kind === "sum",
      dark: named.includes(k),
      rows: sets[k]!,
      from: Math.min(...sets[k]!.map((i) => at[i]!)),
    }))
    .sort((a, b) => a.from - b.from);
}
/**
 * Every row with its own number, in its group. The group's name stands over its rows and its number at the head of an upright line that runs through them and no others,
 * so that the finding and what it is made of are one picture. The rows' own numbers have a column to themselves, clear of the lines.
 */
export function blocks(
  s: Scene,
  list: Block[],
  rows: { name: string; v: number; text: string; more?: string }[],
  o: { axis: string; span: [number, number]; marks: { v: number; text: string }[] },
): void {
  const tag = s.tag,
    z = tickSize(s),
    phone = s.phone,
    rad = R(s) * 0.92,
    big = BIG(s),
    n = rows.length,
    w = (t: string, size = tag, weight: Weight = "r") => (s.words ? s.m(t, size, weight) : 0);
  const names = rows.map((r) => (s.words ? fitRows(s, r.name, s.w * 0.34, "r") : [])),
    nameW = Math.ceil(Math.max(0, ...names.flat().map((t) => w(t)))),
    numW = Math.ceil(Math.max(0, ...rows.map((r) => w(r.text)))),
    numX = nameW + (phone ? 12 : 20) + numW,
    left = s.words ? numX + (phone ? 12 : 18) + rad : rad + 1;
  const right = s.w - EDGE - Math.max(rad, w(o.marks.at(-1)?.text ?? "", z) / 2),
    x = scale(o.span[0], o.span[1], left, right),
    pitch = s.tall ? Math.max(9, (s.tall - 40) / (n + list.length)) : n <= 14 ? (phone ? 25 : 27) : phone ? 21 : 22;
  let y = s.head;
  const axis = s.words && o.axis ? wrap(o.axis, s.w - EDGE, z, "r", s.m) : [];
  if (axis.length) {
    s.write(
      "ground",
      axis.map((text) => ({ text, size: z, tone: "muted" as const })),
      0,
      y,
    );
    y += axis.length * z * LEAD + 8;
  }
  const mid: number[] = [],
    headW = Math.ceil(Math.max(...list.map((b) => w(b.name, tag, "b")))),
    ends1: { from: number; to: number }[] = [];
  list.forEach((b, k) => {
    if (k) {
      y += phone ? 9 : 11;
      s.line("ground", `M0 ${r1(y)}H${r1(s.w - EDGE)}`, "gx-grid");
      y += phone ? 9 : 11;
    }
    if (s.words) {
      // The name and the number on one line, the number over its own upright line; on two where they would touch.
      const px = x(b.at),
        own = w(b.text, big, "f") + 1,
        wide = own + (b.word ? 6 + w(b.word) : 0),
        past = headW + 14 + wide <= s.w - EDGE ? headW + 14 : 0,
        nx = b.sum ? past : Math.max(0, Math.min(s.w - EDGE - wide, px - own / 2)),
        one = w(b.name, tag, "b") + 14 <= nx,
        said = one ? [b.name] : wrap(b.name, s.w - EDGE, tag, "b", s.m),
        base = one ? y + big * 0.97 : y + said.length * tag * LEAD + big * 0.97;
      s.write(
        "groups",
        said.map((text) => ({ text, weight: "b" as const })),
        0,
        one ? base - tag * 0.97 : y,
      );
      s.write("finding", [{ text: b.text, size: big, weight: "f" }], nx, base - big * 0.97, "start", { halo: true });
      if (b.word) s.write("groups>finding", [{ text: b.word, tone: "muted" }], nx + own + 5, base - tag * 0.97, "start", { halo: true });
      y = base + big * 0.26;
    } else y += pitch * 0.4;
    const from = y;
    for (const i of b.rows) {
      const tall = Math.max(pitch, names[i]!.length * tag * LEAD + (!s.tall ? 3 : names[i]!.length > 1 ? 2 : -1));
      mid[i] = y + tall / 2;
      if (s.words) {
        s.write(
          "marks",
          names[i]!.map((text) => ({ text })),
          0,
          mid[i]! - (names[i]!.length * tag * LEAD) / 2,
        );
        s.write("marks", [{ text: rows[i]!.text }], numX, mid[i]! - (tag * LEAD) / 2, "end");
      }
      y += tall;
    }
    ends1.push({ from, to: y });
  });
  const pts = rows.map((r, i): Pt => [x(r.v), mid[i]!]),
    dark = new Set(list.flatMap((b) => (b.dark ? b.rows : []))),
    zero = o.span[0] <= 0 && o.span[1] >= 0 ? x(0) : undefined;
  for (const v of o.marks) for (const e of ends1) upright(s, "ground", x(v.v), e.from, e.to, v.v === 0 ? "gx-axis" : "gx-grid");
  for (const want of [false, true]) {
    const d =
      zero === undefined
        ? ""
        : pts
            .map((p, i) =>
              dark.has(i) === want && Math.abs(p[0] - zero) > rad ? `M${r1(zero)} ${r1(p[1])}H${r1(p[0] + (p[0] > zero ? -rad : rad))}` : "",
            )
            .join("");
    if (d) s.line(want ? "groups>marks" : "marks", d, `gx-hair gx-s-${want ? "strong" : "soft"}`);
  }
  s.marks(
    "marks",
    "soft",
    pts.filter((_, i) => !dark.has(i)),
    rad,
  );
  s.marks(
    "groups>marks",
    "strong",
    pts.filter((_, i) => dark.has(i)),
    rad * 1.06,
    { halo: true },
  );
  list.forEach((b, k) => !b.sum && s.behind("finding", `M${r1(x(b.at))} ${r1(ends1[k]!.from)}V${r1(ends1[k]!.to)}`, "gx-mean"));
  s.h = Math.max(s.h, footAxis(s, x, o.marks, y + 2, left, right, "", { gap: 0 }) + 4);
  const order1 = list.flatMap((b) => b.rows),
    of = (i: number) => list.find((b) => b.rows.includes(i))!;
  s.hits = {
    x: order1.map((i) => pts[i]![0]),
    y: order1.map((i) => pts[i]![1]),
    shade: order1.map((i) => (dark.has(i) ? "strong" : "soft")),
    steps: walk(n, (j) => dark.has(order1[j]!)),
    read: (j) => {
      const i = order1[j]!,
        r = rows[i]!,
        b = of(i);
      return {
        title: r.more ? `${r.text}, ${r.more}` : r.text,
        rows: [{ shade: b.dark ? "strong" : "soft", text: r.name }, { text: `${b.name}: ${b.text}${b.sum ? ` ${b.word}` : ""}` }],
      };
    },
  };
}
