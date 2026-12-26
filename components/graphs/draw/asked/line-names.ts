import { meet } from "../place";

/**
 * Where the names of several lines go. At their ends, as long as the ends stand apart. Where they come together, at the place where the lines stand furthest from
 * one another: each line's own peak or lowest reading, where they start, or a step between. Where no place works, in a small key in the order the lines stand in.
 */
export type At = { x: number; y: number; /** Which of the marks it is. */ i: number; /** Its step along the bottom. */ step: number };
export type Way = {
  way: "ends" | "peak" | "low" | "start" | "step" | "order";
  at: At[];
  /** The step, where every line is named at the same one. */ step?: number;
};

/** A name stands within this much of its own height. */
const ROW = 19;
/** A plot of the usual size, so that a phone and a laptop name the lines at the same places. */
const WIDE = 600,
  TALL = 330;

/** Moves names that would touch apart, as little as it takes: the least that keeps their order. Heights are middles. */
export function spaced(y: readonly number[], high: readonly number[], top: number, foot: number): number[] {
  const by = y.map((_, i) => i).sort((a, b) => y[a]! - y[b]! || a - b),
    at = by.map((i) => y[i]!),
    h = by.map((i) => high[i]!),
    out: number[] = [];
  for (let go = 0; go < 200; go++) {
    let moved = false;
    for (let i = 1; i < at.length; i++) {
      const over = at[i - 1]! + (h[i - 1]! + h[i]!) / 2 - at[i]!;
      if (over > 0.2) {
        at[i - 1] = at[i - 1]! - over / 2;
        at[i] = at[i]! + over / 2;
        moved = true;
      }
    }
    if (at.length && at[0]! - h[0]! / 2 < top - 0.2) {
      at[0] = top + h[0]! / 2;
      moved = true;
    }
    if (at.length && at.at(-1)! + h.at(-1)! / 2 > foot + 0.2) {
      at[at.length - 1] = foot - h.at(-1)! / 2;
      moved = true;
    }
    if (!moved) break;
  }
  by.forEach((i, k) => (out[i] = at[k]!));
  return out;
}

/**
 * `lines` holds each line's marks from left to right, as fractions of the plot, with y down. `rows` is how many rows each name takes. `strict` lets no line to a name
 * pass a mark of another line, for a drawing where every line can have a look of its own and be named in a key.
 */
export function waysOf(lines: readonly At[][], rows: readonly number[], strict = false): Way {
  const px = lines.map((l) => l.map((p) => ({ ...p, x: p.x * WIDE, y: p.y * TALL }))),
    high = rows.map((n) => n * ROW),
    /** Whether names in a column at the right, each level with its mark, would all stand where they point. */
    good = (at: (At | undefined)[]): boolean => {
      if (at.some((p) => !p)) return false;
      // Two names that point at one height point at both lines.
      const by = [...at].sort((a, b) => a!.y - b!.y);
      if (by.some((p, i) => i && p!.y - by[i - 1]!.y < 4)) return false;
      const y = spaced(
        at.map((p) => p!.y),
        high,
        -14,
        TALL + 10,
      );
      return at.every((p, k) => Math.abs(y[k]! - p!.y) <= ROW && clear(px, k, p!, strict));
    },
    back = (at: (At | undefined)[]): At[] => at.map((p) => ({ ...p!, x: p!.x / WIDE, y: p!.y / TALL })),
    of = (pick: (l: At[]) => At | undefined) => px.map((l) => (l.length ? pick(l) : undefined)),
    ends = of((l) => l.at(-1));
  if (good(ends)) return { way: "ends", at: back(ends) };
  const top = of((l) => l.reduce((a, p) => (p.y < a.y ? p : a))),
    low = of((l) => l.reduce((a, p) => (p.y > a.y ? p : a)));
  // A line that only falls has its peak at its start, and that is what it is then called.
  const first = of((l) => l[0]),
    same = (a: (At | undefined)[], b: (At | undefined)[]) => a.every((p, i) => p && b[i] && p.i === b[i]!.i);
  for (const [way, at] of [
    ["peak", top],
    ["low", low],
    ["start", first],
  ] as const)
    if (good(at)) return { way: way !== "start" && same(at, first) ? "start" : way, at: back(at) };
  const there = px.map((l) => new Map([...l].reverse().map((p) => [p.step, p])));
  const steps = [...new Set(px.flatMap((l) => l.map((p) => p.step)))].flatMap((step) => {
    const at = there.map((l) => l.get(step));
    if (at.some((p) => !p)) return [];
    const y = at.map((p) => p!.y).sort((a, b) => a - b);
    return [{ step, at, apart: Math.min(...y.slice(1).map((v, i) => v - y[i]!)) }];
  });
  steps.sort((a, b) => b.apart - a.apart);
  // Past the best fifty the lines are no further apart than where the names have already failed.
  const best = steps.slice(0, 50).find((s) => good(s.at));
  if (best) return { way: "step", at: back(best.at), step: best.step };
  // No line of names works. The key follows the order at the step where it is easiest to see, or at the ends.
  return steps[0] && steps[0].apart > 3 ? { way: "order", at: back(steps[0].at), step: steps[0].step } : { way: "order", at: back(ends) };
}

/** Whether a level line from a mark to the right edge passes behind the marks of one step at most, and runs along no line for more than a crossing. */
function clear(lines: readonly At[][], k: number, p: At, strict: boolean): boolean {
  const to = WIDE + 6;
  // Marks at one step are one crossing, however many lines meet there.
  const met = new Set<number>();
  for (const [j, l] of lines.entries()) {
    for (const [i, q] of l.entries()) {
      if (j === k && q.i === p.i) continue;
      if (strict && j !== k && q.x > p.x + 5 && Math.abs(q.y - p.y) < 7) return false;
      if (l.length <= 40 && q.x > p.x + 5 && Math.abs(q.y - p.y) < 5 && met.add(q.step).size > 1) return false;
      const b = l[i + 1];
      if (!b) continue;
      const lo = Math.max(p.x + 4, Math.min(q.x, b.x)),
        hi = Math.min(to, Math.max(q.x, b.x));
      if (hi <= lo) continue;
      // How far along the bottom the other line stays within a hair of this one.
      const slope = (b.y - q.y) / (b.x - q.x || 1e-6),
        near = Math.abs(slope) < 1e-6 ? (Math.abs(q.y - p.y) < 3 ? hi - lo : 0) : span(q, slope, p.y, lo, hi);
      if (near > 16 && (j !== k || q.i !== p.i)) return false;
    }
  }
  return !lines.some(
    (l, j) => j !== k && l.filter((q, i) => l[i + 1] && meet([p.x + 4, p.y, to, p.y], [q.x, q.y, l[i + 1]!.x, l[i + 1]!.y])).length > 3,
  );
}
const span = (q: At, slope: number, y: number, lo: number, hi: number): number => {
  const a = q.x + (y - 3 - q.y) / slope,
    b = q.x + (y + 3 - q.y) / slope;
  return Math.max(0, Math.min(hi, Math.max(a, b)) - Math.max(lo, Math.min(a, b)));
};
