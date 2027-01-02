import type { Box } from "../place";

/**
 * Lines whose ends stand too close together for names there: each name then stands beside its own line, inside the plot, where that line has the most room round it. Null
 * unless every one of them has such a place, clear of every line and every reading and much nearer to its own line than to any other.
 */
type Pt = readonly [number, number];
const GAPS = [6, 10, 15, 21],
  /** Clear of a large number that comes later. */ KEEP = 54;
/** How near another line may be to a name: well off it, and where two lines run close together only further than its own, so that the two names stand on either side of them. */
const WAYS = [
  { least: 17, times: 2.2, more: 0, twins: false },
  { least: 11, times: 1.3, more: 5, twins: false },
  // Two that all but cover one another are told apart by their shades, a dark line with its bold name and a light one.
  { least: 11, times: 1.3, more: 5, twins: "nearest" },
  { least: 11, times: 1.3, more: 5, twins: true },
] as const;

type Lines = readonly { /** Its stretches, each without a break. */ runs: readonly (readonly Pt[])[]; w: number; h: number; dark?: boolean }[];
type Around = {
  /** Readings drawn behind the lines. */ behind?: readonly Pt[];
  /** Marks that will have a number of their own. */ keep?: readonly Pt[];
  /** Lines that are nobody's: a limit, or the step between two readings. */ guides?: readonly (readonly [Pt, Pt])[];
};
type Spot = { x: number; y: number };
/**
 * A graph asks for the same names some forty times while it settles how much room its words take, often with the whole plot a little lower. So a plot is looked at from its own corner, and the last few
 * answers are kept. The answer hangs on the plot alone, never on what was drawn before it.
 */
const KEPT = 12,
  kept = new Map<string, Spot[] | null>();
export function besideLines(lines: Lines, box: Box, o: Around = {}): Spot[] | null {
  const fine = (v: number): number => Math.round(v * 1000) / 1000,
    at = ([x, y]: Pt): Pt => [fine(x - box.x), fine(y - box.y)],
    from = lines.map((l) => ({ ...l, runs: l.runs.map((r) => r.map(at)) })),
    plot: Box = { x: 0, y: 0, w: fine(box.w), h: fine(box.h) },
    around: Around = {
      behind: (o.behind ?? []).map(at),
      keep: (o.keep ?? []).map(at),
      guides: (o.guides ?? []).map(([p, q]) => [at(p), at(q)] as const),
    },
    key = JSON.stringify([from, plot, around]);
  if (!kept.has(key)) {
    const all = placesFor(from, plot, around);
    let spots: Spot[] | null = null;
    for (const way of WAYS) if ((spots = tried(from, plot, all, way))) break;
    kept.set(key, spots);
    if (kept.size > KEPT) kept.delete(kept.keys().next().value!);
  }
  return kept.get(key)?.map((s) => ({ x: s.x + box.x, y: s.y + box.y })) ?? null;
}

/** A place for a name, how far its own line passes from it, and how far each of the others does (Infinity from FAR on). */
type Place = { x: number; y: number; own: number; from: readonly number[]; crowded: number; level: boolean };
/** Every place beside each line that is free of all lines, readings and guides, whichever way is tried afterwards. */
function placesFor(lines: Lines, box: Box, o: Around): Place[][] {
  const parts = lines.map((l) =>
      l.runs.flatMap((r) => (r.length > 1 ? r.slice(1).map((b, i) => [r[i]!, b] as const) : r.map((p) => [p, p] as const))),
    ),
    drawn = squares(
      parts.flatMap((p, k) => p.flatMap((s) => alongIt(s).map(([x, y]) => [x, y, k] as const))),
      box,
    ),
    behind = squares(
      (o.behind ?? []).map(([x, y]) => [x, y, 0] as const),
      box,
    ),
    guides = squares(
      (o.guides ?? []).flatMap((s) => alongIt(s).map(([x, y]) => [x, y, 0] as const)),
      box,
    ),
    keep = o.keep ?? [];
  return lines.map((l, k) => {
    const out: Place[] = [];
    for (const [a, b] of parts[k]!) {
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9));
      for (let i = 0; i <= n; i++) {
        const x = a[0] + ((b[0] - a[0]) * i) / n,
          y = a[1] + ((b[1] - a[1]) * i) / n;
        for (const [fx, fy, GAP] of SIDES) {
          const at: Box = {
            x: fy ? x - l.w * fx : fx ? x - l.w - GAP : x + GAP,
            y: fy < 0 ? y - GAP - l.h : fy > 0 ? y + GAP : y - l.h / 2,
            w: l.w,
            h: l.h,
          };
          if (at.x < box.x || at.y < box.y || at.x + at.w > box.x + box.w || at.y + at.h > box.y + box.h) continue;
          if (touched(drawn, at, 3.5) || touched(behind, at, 3) || touched(guides, at, 4)) continue;
          const from = passing(drawn, at, lines.length),
            own = from[k]!;
          from[k] = Infinity;
          out.push({ x: at.x, y: at.y, own, from, crowded: keep.some((p) => apartFrom(at, p) < KEEP) ? 40 : 0, level: !!fy });
        }
      }
    }
    return out;
  });
}
function tried(lines: Lines, box: Box, all: readonly (readonly Place[])[], way: (typeof WAYS)[number]): Spot[] | null {
  const options = lines.map((l, k) =>
      all[k]!.flatMap((p) => {
        const others = Math.min(Infinity, ...p.from.filter((_, j) => !way.twins || !!lines[j]!.dark === !!l.dark));
        if (way.twins === "nearest" && p.from.some((d) => d < p.own)) return [];
        if (others < Math.max(way.least, p.own * way.times, p.own + way.more)) return [];
        // Over or under a line that runs level reads better than beside a steep one, and towards the right than at the start.
        const cost =
          p.own * 2 - Math.min(others, 70) - Math.min(...p.from, 40) + p.crowded + (p.level ? 0 : 9) + (1 - (p.x + l.w / 2 - box.x) / box.w) * 12;
        return [{ x: p.x, y: p.y, cost }];
      }).sort((p, q) => p.cost - q.cost),
    ),
    spots: ({ x: number; y: number } | undefined)[] = lines.map(() => undefined),
    order = lines.map((_, k) => k).sort((a, b) => options[a]!.length - options[b]!.length);
  for (const k of order) {
    const { w, h } = lines[k]!,
      found = options[k]!.find((p) =>
        spots.every((q, j) => !q || p.x > q.x + lines[j]!.w + 8 || q.x > p.x + w + 8 || p.y > q.y + lines[j]!.h + 3 || q.y > p.y + h + 3),
      );
    if (!found) return null;
    spots[k] = { x: found.x, y: found.y };
  }
  return spots as { x: number; y: number }[];
}

/** Over the line, under it, or beside it, and how far off. */
const SIDES = GAPS.flatMap((gap) =>
  (
    [
      [0.5, -1],
      [0.5, 1],
      [0, -1],
      [1, -1],
      [0, 1],
      [1, 1],
      [0, 0],
      [1, 0],
    ] as const
  ).map(([x, y]) => [x, y, gap] as const),
);
/** How far a point is from a box of words: 0 where it is in it. */
const apartFrom = (b: Box, [x, y]: Pt): number => Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h));
/** A straight stretch as points, 3 px apart at most. */
function alongIt([p, q]: readonly [Pt, Pt]): Pt[] {
  const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 3));
  return Array.from({ length: n + 1 }, (_, i): Pt => [p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n]);
}

/**
 * Five lines of thirty steps each have some forty thousand places for a name, and three thousand points to keep off. So the points are kept by the square of the plot they stand in, and only the squares
 * round a name are looked at: first those it would lie on, which most places fail by. Nothing further off than FAR changes which place is taken.
 */
const SQUARE = 24,
  FAR = 72;
type Squares = { x: number; y: number; wide: number; high: number; /** x, y and whose, one after another. */ in: readonly (readonly number[])[] };
function squares(points: readonly (readonly [x: number, y: number, of: number])[], round: Box): Squares {
  const x = round.x - FAR,
    y = round.y - FAR,
    wide = Math.ceil((round.w + 2 * FAR) / SQUARE) + 1,
    high = Math.ceil((round.h + 2 * FAR) / SQUARE) + 1,
    all: number[][] = Array.from({ length: points.length ? wide * high : 0 }, () => []);
  for (const p of points) {
    const i = Math.floor((p[0] - x) / SQUARE),
      j = Math.floor((p[1] - y) / SQUARE);
    if (i >= 0 && j >= 0 && i < wide && j < high) all[j * wide + i]!.push(p[0], p[1], p[2]);
  }
  return { x, y, wide, high, in: all };
}
/** Calls `f` with every point in the squares within `reach` of a box, and how far it is from it, until `f` says that it is enough. */
function around(all: Squares, b: Box, reach: number, f: (d: number, of: number) => boolean): boolean {
  if (!all.in.length) return false;
  const to = (v: number, most: number): number => Math.max(0, Math.min(most - 1, Math.floor(v / SQUARE))),
    i0 = to(b.x - reach - all.x, all.wide),
    i1 = to(b.x + b.w + reach - all.x, all.wide),
    j1 = to(b.y + b.h + reach - all.y, all.high);
  for (let j = to(b.y - reach - all.y, all.high); j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      const here = all.in[j * all.wide + i]!;
      for (let q = 0; q < here.length; q += 3) {
        const x = here[q]!,
          y = here[q + 1]!,
          dx = x < b.x ? b.x - x : x > b.x + b.w ? x - b.x - b.w : 0,
          dy = y < b.y ? b.y - y : y > b.y + b.h ? y - b.y - b.h : 0;
        if (f(Math.sqrt(dx * dx + dy * dy), here[q + 2]!)) return true;
      }
    }
  return false;
}
/** Whether a point comes nearer to a box than this. */
const touched = (all: Squares, b: Box, least: number): boolean => around(all, b, least, (d) => d < least);
/** How far each of `of` lines passes from a box, looked for as far as FAR. */
function passing(all: Squares, b: Box, of: number): number[] {
  const out = Array.from({ length: of }, () => Infinity);
  around(all, b, FAR, (d, k) => {
    if (d < out[k]!) out[k] = d;
    return false;
  });
  return out;
}
