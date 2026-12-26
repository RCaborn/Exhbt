import type { Shape } from "@/lib/graphs/limits";

export const r1 = (v: number) => {
  const s = (Math.round(v * 10) / 10).toString();
  return s === "-0" ? "0" : s;
};

/** Numbers one after another in as few letters as a path allows: ".8.8-.8.8" for "0.8 0.8 -0.8 0.8". */
const few = (...v: number[]) =>
  v.map((n) => r1(n).replace(/^(-?)0\./, "$1.")).reduce((a, n) => a + (n[0] === "-" || (n[0] === "." && /\.\d*$/.test(a)) ? "" : " ") + n);

/** One path for a whole shade. `r` is the mark's radius in pixels; lines are centred on the point. */
export function shapePath(shape: Shape, pts: readonly (readonly [number, number])[], r: number): string {
  const out: string[] = [],
    k = r * 0.78,
    t = r * 1.15;
  for (const [x, y] of pts) {
    if (shape === "disc" || shape === "ring" || shape === "square") out.push(`M${r1(x)} ${r1(y)}h.01`);
    else if (shape === "cross") out.push(`M${r1(x - t)} ${r1(y)}h${r1(2 * t)}M${r1(x)} ${r1(y - t)}v${r1(2 * t)}`);
    else if (shape === "saltire") out.push(`M${r1(x - k)} ${r1(y - k)}l${few(2 * k, 2 * k)}M${r1(x + k)} ${r1(y - k)}l${few(-2 * k, 2 * k)}`);
    else if (shape === "stroke") out.push(`M${r1(x)} ${r1(y - t)}v${r1(2 * t)}`);
    else if (shape === "slash") out.push(`M${r1(x - k * 0.7)} ${r1(y + t)}l${few(1.4 * k, -2 * t)}`);
    else if (shape === "diamond") out.push(`M${r1(x)} ${r1(y - t)}l${few(t, t, -t, t, -t, -t)}z`);
    else {
      const s = shape === "tri" ? 1 : -1;
      out.push(`M${r1(x)} ${r1(y - s * t)}l${few(t, s * 1.8 * t)}h${few(-2 * t)}z`);
    }
  }
  return out.join("");
}
/** How a shape is painted: a stroke as wide as the mark, a thin stroke, or a fill. */
export const paintOf = (s: Shape): "dot" | "ring" | "block" | "line" | "fill" =>
  s === "disc" ? "dot" : s === "ring" ? "ring" : s === "square" ? "block" : s === "diamond" || s === "tri" || s === "tridown" ? "fill" : "line";

/** How tall a mark stands, in its own radii, with the weight of its line. */
export const tallOf = (s: Shape): number => (paintOf(s) === "line" ? 2.92 : paintOf(s) === "fill" ? 2.1 : 2);
/** How much larger a light mark is drawn, at the most, where a dark one lies on it, so that both show. A stroke only grows longer. */
export const behindOf = (s: Shape): number => (paintOf(s) === "line" ? 1.35 : 1.7);

/**
 * Piles marks that would sit on top of each other. A mark never moves along its own scale: only
 * across it, by the least that clears its neighbours. Past `room` the pile is squeezed, never cut.
 * `up` piles one way from a base line; otherwise it grows evenly both ways.
 */
export function pile(at: readonly number[], d: number, room: number, up = false): number[] {
  const order = at.map((_, i) => i).sort((a, b) => at[a] - at[b]),
    off = new Array<number>(at.length).fill(0);
  if (at.length <= 900) {
    const live: number[] = [];
    let most = 0;
    for (const i of order) {
      while (live.length && at[i] - at[live[0]] >= d - 0.01) live.shift();
      const near = live.map((j) => ({ o: off[j], h: Math.sqrt(Math.max(0, d * d - (at[i] - at[j]) ** 2)) }));
      const spots = [0, ...near.flatMap((q) => [q.o + q.h, q.o - q.h])].filter((o) => !up || o >= -0.01).sort((a, b) => Math.abs(a) - Math.abs(b));
      off[i] = spots.find((o) => near.every((q) => Math.abs(o - q.o) >= q.h - 0.02)) ?? 0;
      most = Math.max(most, Math.abs(off[i]));
      live.push(i);
    }
    if (most > room) for (const i of order) off[i] *= room / most;
    return off;
  }
  // Thousands of rows: columns one mark wide, each piled to its own count.
  const bins = new Map<number, number[]>();
  for (const i of order) {
    const b = Math.floor(at[i] / d);
    (bins.get(b) ?? bins.set(b, []).get(b)!).push(i);
  }
  let most = 1;
  for (const b of bins.values()) most = Math.max(most, b.length);
  const s = Math.min(d, ((up ? 1 : 2) * room) / most);
  for (const b of bins.values())
    b.forEach((i, k) => {
      off[i] = up ? k * s : (k % 2 ? 1 : -1) * Math.ceil(k / 2) * s;
    });
  return off;
}

/**
 * Readings beside each other in a column of their own. Thirty of them within a few pixels would be piled into a wide arch, and it was
 * read as a shape the numbers have. There they lie in a short clump instead, no wider than it is tall or six marks, each still at its own
 * height, spread by a fixed rule that draws no shape: the golden ratio's, which never sets two neighbours side by side. Readings with
 * clear space between them are apart: another line's, or one slow run far above the rest.
 */
export function clump(at: readonly number[], d: number, room: number): number[] {
  const off = pile(at, d, room),
    by = at.map((_, i) => i).sort((a, b) => at[a]! - at[b]!);
  let from = 0;
  for (let k = 1; k <= by.length; k++) {
    if (k < by.length && at[by[k]!]! - at[by[k - 1]!]! <= 1.6 * d) continue;
    const run = by.slice(from, k),
      half = Math.max(3 * d, 0.8 * (at[run.at(-1)!]! - at[run[0]!]!)),
      most = Math.max(...run.map((i) => Math.abs(off[i]!)));
    from = k;
    // Wider than that, or pressed against the room there is, where a pile would be the same arch, only smaller.
    if (most > half || (run.length > 6 && most > room * 0.9))
      run.forEach((i, j) => {
        off[i] = ((((j + 0.5) * 0.6180339887) % 1) * 2 - 1) * Math.min(half, room);
      });
  }
  return off;
}

/** The most marks in a cloud that a reader can still count, and so the most in which two at one place are set apart. */
const COUNTABLE = 150;
/**
 * How far each mark of a cloud steps along so that two pupils with the same two numbers are two marks: side by side round their own place, four to a line.
 * They stand closer where another place is near, so that no mark is taken for one of its neighbour's. A mark alone at its place stays on it.
 */
export function apart(at: readonly (readonly [number, number])[], d: number): [number, number][] {
  const off = at.map((): [number, number] => [0, 0]);
  if (at.length > COUNTABLE) return off;
  const places = new Map<string, number[]>();
  at.forEach(([a, b], i) => {
    const k = `${r1(a)},${r1(b)}`;
    (places.get(k) ?? places.set(k, []).get(k)!).push(i);
  });
  for (const is of places.values()) {
    if (is.length < 2) continue;
    const [a, b] = at[is[0]!]!,
      wide = Math.min(4, is.length),
      lines = Math.ceil(is.length / 4),
      free = Math.min(
        ...[...places.values()]
          .filter((q) => q !== is && Math.abs(at[q[0]!]![1] - b) < d * lines)
          .map((q) => Math.abs(at[q[0]!]![0] - a))
          .filter((q) => q > 0.05),
      ),
      step = Math.max(d * 0.45, Math.min(d, free / wide));
    is.forEach((i, k) => {
      const line = Math.floor(k / 4),
        here = Math.min(4, is.length - 4 * line);
      off[i] = [((k % 4) - (here - 1) / 2) * step, (line - (lines - 1) / 2) * d];
    });
  }
  return off;
}

/** The most readings at one place that a reader counts one by one. None of so few is hidden under the bar of their average. */
export const FEW = 14;

/** Radius by how many marks there are: a few rows are easy to see and touch, thousands stay fine. */
export function radius(n: number, dot: number, phone: boolean): number {
  const k = n <= 14 ? 3.6 : n <= 40 ? 3 : n <= 110 ? 2.5 : n <= 240 ? 2.1 : n <= 700 ? 1.6 : n <= 2200 ? 1.2 : 1;
  return (dot / 2) * k * (phone && n > 110 ? 0.85 : 1);
}
