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
export function besideLines(lines: Lines, box: Box, o: Around = {}): Spot[] | null {
  for (const way of WAYS) {
    const spots = tried(lines, box, o, way);
    if (spots) return spots;
  }
  return null;
}
function tried(lines: Lines, box: Box, o: Around, way: (typeof WAYS)[number]): Spot[] | null {
  const parts = lines.map((l) =>
      l.runs.flatMap((r) => (r.length > 1 ? r.slice(1).map((b, i) => [r[i]!, b] as const) : r.map((p) => [p, p] as const))),
    ),
    options = lines.map((l, k) => {
      const out: { x: number; y: number; cost: number }[] = [];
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
            const own = Math.min(...parts[k]!.map((s) => apartFrom(at, s)));
            if (own < 3.5) continue;
            const from = parts.map((p, j) => (j === k ? Infinity : Math.min(Infinity, ...p.map((s) => apartFrom(at, s))))),
              others = Math.min(Infinity, ...from.filter((_, j) => !way.twins || !!lines[j]!.dark === !!l.dark));
            if (from.some((d) => d < 3.5) || (way.twins === "nearest" && from.some((d) => d < own))) continue;
            if (others < Math.max(way.least, own * way.times, own + way.more)) continue;
            if ((o.behind ?? []).some((p) => apartFrom(at, [p, p]) < 3) || (o.guides ?? []).some((p) => apartFrom(at, p) < 4)) continue;
            const crowded = (o.keep ?? []).some((p) => apartFrom(at, [p, p]) < KEEP) ? 40 : 0;
            // Over or under a line that runs level reads better than beside a steep one, and towards the right than at the start.
            out.push({
              x: at.x,
              y: at.y,
              cost: own * 2 - Math.min(others, 70) - Math.min(...from, 40) + crowded + (fy ? 0 : 9) + (1 - (at.x + at.w / 2 - box.x) / box.w) * 12,
            });
          }
        }
      }
      return out.sort((p, q) => p.cost - q.cost);
    }),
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
/** How far a straight stretch passes from a box of words: 0 where it touches it. */
function apartFrom(b: Box, [p, q]: readonly [Pt, Pt]): number {
  const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 3));
  let least = Infinity;
  for (let i = 0; i <= n; i++) {
    const x = p[0] + ((q[0] - p[0]) * i) / n,
      y = p[1] + ((q[1] - p[1]) * i) / n,
      dx = Math.max(b.x - x, 0, x - b.x - b.w),
      dy = Math.max(b.y - y, 0, y - b.y - b.h);
    least = Math.min(least, Math.hypot(dx, dy));
    if (!least) return 0;
  }
  return least;
}
