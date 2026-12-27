/**
 * Lines that cross can't be followed by eye when they look the same: after a crossing either could be the other. Both the drawing, which then gives them looks of
 * their own, and the check on it (shape.ts) ask here, each about the places it has itself.
 */
export type Spot = { x: number; y: number };
/** Nearer than this share of the plot's height two lines are one to the eye. */
const TOUCH = 0.012;

/** How high a line stands at a place, where it runs there. `runs` are its stretches, each from left to right. */
function heights(runs: readonly (readonly Spot[])[]): (x: number) => number | null {
  const parts = runs.filter((r) => r.length > 1).map((r) => [...r].sort((a, b) => a.x - b.x));
  return (x) => {
    for (const r of parts) {
      if (x < r[0]!.x - 1e-9 || x > r.at(-1)!.x + 1e-9) continue;
      let a = 0,
        b = r.length - 1;
      while (b - a > 1) {
        const m = (a + b) >> 1;
        if (r[m]!.x <= x) a = m;
        else b = m;
      }
      const [p, q] = [r[a]!, r[b]!];
      return p.y + ((q.y - p.y) * (x - p.x)) / (q.x - p.x || 1);
    }
    return null;
  };
}
/** Whether two lines cross, or run into each other and part again. Lines that only start or end together can be told apart. */
export function tangled(a: readonly (readonly Spot[])[], b: readonly (readonly Spot[])[]): boolean {
  const [ya, yb] = [heights(a), heights(b)],
    xs = [...new Set([...a, ...b].filter((r) => r.length > 1).flatMap((r) => r.map((p) => p.x)))].sort((p, q) => p - q);
  let last = 0,
    touched = false;
  for (const x of xs) {
    const [p, q] = [ya(x), yb(x)];
    if (p === null || q === null) continue;
    const gap = p - q;
    if (Math.abs(gap) < TOUCH) {
      if (last) touched = true;
      continue;
    }
    if (last && (Math.sign(gap) !== last || touched)) return true;
    last = Math.sign(gap);
    touched = false;
  }
  return false;
}
/** An error bar: the place it stands at and its two ends. */
export type Bar = { x: number; from: number; to: number };
/** Whether an error bar of one line runs into one of the other's at the same place. In one look nobody could say which end is whose. */
const overlaid = (a: readonly Bar[] = [], b: readonly Bar[] = []): boolean =>
  a.some((p) =>
    b.some(
      (q) =>
        Math.abs(p.x - q.x) < 0.004 &&
        Math.min(Math.max(p.from, p.to), Math.max(q.from, q.to)) - Math.max(Math.min(p.from, p.to), Math.min(q.from, q.to)) > TOUCH,
    ),
  );
/** Which of several lines are in such a tangle with another, by their place in the list. */
export function tangles(lines: readonly (readonly (readonly Spot[])[])[], bars: readonly (readonly Bar[] | undefined)[] = []): [number, number][] {
  return lines.flatMap((a, i) =>
    lines.slice(i + 1).flatMap((b, j): [number, number][] => (tangled(a, b) || overlaid(bars[i], bars[i + 1 + j]) ? [[i, i + 1 + j]] : [])),
  );
}
/** Nearer than this share of the plot's height, two lines take some looking to tell apart. */
const NEAR = 0.05;
/** Whether two lines run beside each other, that near, for half of the way they share or more. */
export function together(a: readonly (readonly Spot[])[], b: readonly (readonly Spot[])[]): boolean {
  const [ya, yb] = [heights(a), heights(b)],
    ends = (l: readonly (readonly Spot[])[]): number[] => l.flat().map((p) => p.x),
    from = Math.max(Math.min(...ends(a)), Math.min(...ends(b))),
    to = Math.min(Math.max(...ends(a)), Math.max(...ends(b))),
    gaps = Array.from({ length: 41 }, (_, i) => from + ((to - from) * i) / 40).flatMap((x) => {
      const [p, q] = [ya(x), yb(x)];
      return p === null || q === null ? [] : [Math.abs(p - q)];
    });
  return to > from && gaps.length > 0 && gaps.filter((d) => d < NEAR).length * 2 >= gaps.length;
}
/** A line's stretches: a new one wherever it breaks. */
export function runsFrom<A extends Spot>(pts: readonly A[], on: (p: A, i: number) => boolean): A[][] {
  const out: A[][] = [];
  pts.forEach((p, i) => (i && on(p, i) ? out.at(-1)!.push(p) : out.push([p])));
  return out;
}
