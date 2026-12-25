/*
 * Where the words of a line graph stand (ThemedChart.tsx): the values by their points and the names under them. The page is
 * drawn on the server, so the room is known only as a few widths, and each word is given a place for every one of them.
 * Pure: numbers in, numbers out, in px. Letters are measured on the wide side, so what fits here fits in every theme.
 */

/** The five rooms a graph is drawn in, the plot's height and the least its whole width can be: a phone, a wider column, a laptop, a laptop's project page, and paper. */
export const ROOMS = [
  { id: "s", wide: 262, tall: 208 },
  { id: "m", wide: 448, tall: 208 },
  { id: "l", wide: 576, tall: 208 },
  { id: "t", wide: 576, tall: 352 },
  { id: "p", wide: 430, tall: 113 },
] as const;
export type RoomId = (typeof ROOMS)[number]["id"];
export type Room = (typeof ROOMS)[number];

/** How wide a printed value is, and a name along the foot. Figures all take one width; a stop and a comma take less, and a % more. */
const wide = (s: string, figure: number, other: number) => [...s].reduce((w, c) => w + (/\d/.test(c) ? figure : /[.,]/.test(c) ? figure * 0.6 : c === "%" ? figure * 1.35 : /\p{Lu}/u.test(c) ? other * 1.15 : other), 0);
export const valueWide = (s: string) => wide(s, 9, 7.9);
export const nameWide = (s: string) => wide(s, 8.3, 7);
/** A phone's names along the foot are set a size smaller. */
export const SMALL = 12 / 13;
/** How far a value beside its point stands from the middle of the mark. */
export const BESIDE = 12;
/** A line of values, the height of their figures, and a line of names. */
const LINE = 15, HIGH = 12, ROW = 16;

/* ---------------- The names along the foot ---------------- */

export type Names = { /** One name in each place, or none where it had no room. */ show: boolean[]; /** The row it stands on. */ row: (0 | 1)[]; /** The widest a name may be, where it takes more lines. */ wrap?: number; lines: number };

/** How many lines some words take in a width, or 0 where a word is wider than it. */
function linesIn(words: string, wide: number): number {
  let lines = 1, x = 0;
  for (const w of words.split(" ")) {
    const own = nameWide(w);
    if (own > wide) return 0;
    if (x && x + nameWide(" ") + own > wide) {
      lines += 1;
      x = own;
    } else x += (x ? nameWide(" ") : 0) + own;
  }
  return lines;
}

/**
 * Names under their own points, all of them where there is any way to: on one line, on two or three where they have words
 * to break at, or on two rows. Only then are some left out, never the first or the last. `beside` is the room
 * past the first point and past the last.
 */
export function layNames(names: readonly string[], xs: readonly number[], beside: readonly [number, number] = [Infinity, Infinity], size = 1): Names {
  const n = names.length, half = names.map((s) => (nameWide(s) * size) / 2), all = names.map((_, j) => j), level = all.map(() => 0 as const);
  const inside = half[0]! <= beside[0] + 1 && half[n - 1]! <= beside[1] + 1;
  const clear = (on: readonly number[]) => on.every((j, i) => !i || xs[j]! - half[j]! - (xs[on[i - 1]!]! + half[on[i - 1]!]!) >= 5);
  if (inside && clear(all)) return { show: all.map(() => true), row: level, lines: 1 };
  const gap = Math.min(...all.slice(1).map((j) => xs[j]! - xs[j - 1]!), beside[0] * 2 + 5, beside[1] * 2 + 5) - 5, lines = names.map((s) => linesIn(s, gap / size));
  if (names.some((s) => s.includes(" ")) && lines.every((l) => l > 0 && l < 4)) return { show: all.map(() => true), row: level, wrap: Math.floor(gap), lines: Math.max(...lines) };
  // On the row below goes only a name that would touch the one before it.
  const rows: [number[], number[]] = [[], []];
  if (all.every((j) => rows.some((r) => clear([...r.slice(-1), j]) && r.push(j)))) return { show: all.map(() => true), row: all.map((j) => (rows[1].includes(j) ? 1 : 0)), lines: 2 };
  const even = xs.every((x, j) => j < 2 || Math.abs(x - 2 * xs[j - 1]! + xs[j - 2]!) < 0.5);
  let on = [0, n - 1];
  if (even) {
    for (let k = 2; k < n; k++) {
      const some = [...all.filter((j) => j % k === 0 && n - 1 - j >= k), n - 1];
      if (clear(some)) {
        on = some;
        break;
      }
    }
  } else for (const j of all.slice(1, -1)) if (clear([...on, j].sort((a, b) => a - b))) on = [...on, j].sort((a, b) => a - b);
  return { show: all.map((j) => on.includes(j)), row: level, lines: 1 };
}
/** How tall the foot is, for the names and the ticks over them. */
export const footOf = (n: Names) => 12 + n.lines * ROW;

/* ---------------- The values by their points ---------------- */

/** Values in a column beside the points they belong to, each as near its own as the others let it: how far each is moved, down the page. None stands higher than `roof`. */
export function spread(ys: readonly number[], tall: number, roof = -6, line = LINE): number[] {
  const order = ys.map((_, k) => k).sort((a, b) => ys[a]! - ys[b]! || a - b);
  // Values that would touch stand together, about the middle of their points.
  let groups = order.map((k) => ({ ks: [k], mid: ys[k]! }));
  const topOf = (g: (typeof groups)[number]) => Math.min(Math.max(g.mid - ((g.ks.length - 1) * line) / 2, roof), tall - HIGH / 2 - 1 - (g.ks.length - 1) * line);
  for (let i = 1; i < groups.length; ) {
    const a = groups[i - 1]!, b = groups[i]!;
    if (topOf(b) - (topOf(a) + (a.ks.length - 1) * line) >= line - 0.01) i++;
    else {
      const ks = [...a.ks, ...b.ks];
      groups = [...groups.slice(0, i - 1), { ks, mid: ks.reduce((s, k) => s + ys[k]!, 0) / ks.length }, ...groups.slice(i + 1)];
      i = Math.max(1, i - 1);
    }
  }
  const out = ys.map(() => 0);
  for (const g of groups) g.ks.forEach((k, i) => (out[k] = Math.round(topOf(g) + i * line - ys[k]!)));
  return out;
}

type Box = { x0: number; x1: number; y0: number; y1: number };
const meet = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
/** Whether the line from one point to the next passes through a box. */
function through(b: Box, x1: number, y1: number, x2: number, y2: number): boolean {
  if (x2 <= b.x0 || x1 >= b.x1) return false;
  const at = (x: number) => (x2 === x1 ? y1 : y1 + ((y2 - y1) * (x - x1)) / (x2 - x1));
  const p = at(Math.max(b.x0, x1)), q = at(Math.min(b.x1, x2));
  return Math.max(p, q) > b.y0 && Math.min(p, q) < b.y1;
}

/** The nearest and the furthest a value stands over or under its point, from the point to the edge of the words. */
const NEAR = 9, FAR = 30;
export type Value = { line: number; point: number; wide: number; /** It is printed whatever is in its way, where it is least in the way. */ must?: boolean };

/**
 * Values over or under their points, in the order given, so that no line runs through one, none covers another or a mark, and
 * no other line's point lies between a value and its own. `ys` holds each line's heights from the top. A value that finds
 * no such place is left out. How far the middle of each is from its point, down the page, or null.
 */
export function placeValues(values: readonly Value[], xs: readonly number[], ys: readonly (readonly number[])[], tall: number, taken: readonly Box[] = []): (number | null)[] {
  const boxes = [...taken];
  return values.map(({ line, point, wide, must }) => {
    const x = xs[point]!, y = ys[line]![point]!, others = ys.filter((_, k) => k !== line).map((l) => l[point]!);
    // A line with another just over it has its values underneath, and so has the foot of a dip.
    const near = Math.min(...others.filter((o) => o <= y).map((o) => y - o), Infinity), under = Math.min(...others.filter((o) => o > y).map((o) => o - y), Infinity);
    const below = near < Math.min(40, under);
    const tries = Array.from({ length: (FAR - NEAR) / 3 + 1 }, (_, i) => NEAR + i * 3).flatMap((away) => [{ way: -1, away, cost: away + (below ? 9 : 0) }, { way: 1, away, cost: away + (below ? 0 : 9) }]);
    const judged = tries.map(({ way, away, cost }) => {
      const mid = way * (away + HIGH / 2), b = { x0: x - wide / 2, x1: x + wide / 2, y0: y + mid - HIGH / 2, y1: y + mid + HIGH / 2 }, wider = { x0: b.x0 - 2, x1: b.x1 + 2, y0: b.y0 - 2, y1: b.y1 + 2 };
      let hits = 0;
      if (b.y0 < -20 || b.y1 > tall - 3) hits += 9;
      if (others.some((o) => (way < 0 ? o < y && o > b.y0 : o > y && o < b.y1))) hits += 5;
      for (const l of ys) for (let j = 0; j < l.length; j++) {
        if (l !== ys[line] || j !== point) hits += meet(wider, { x0: xs[j]! - 5, x1: xs[j]! + 5, y0: l[j]! - 5, y1: l[j]! + 5 }) ? 2 : 0;
        if (j && through(wider, xs[j - 1]!, l[j - 1]!, xs[j]!, l[j]!)) hits += 1;
      }
      for (const t of boxes) if (meet(wider, t)) hits += 4;
      return { mid, b, hits, cost };
    });
    const best = judged.sort((p, q) => p.hits - q.hits || p.cost - q.cost)[0]!;
    if (best.hits && !must) return null;
    boxes.push(best.b);
    return Math.round(best.mid);
  });
}

/* ---------------- What the foot says about a scale ---------------- */

/** A scale that doesn't start at nothing says so, as the new graphs do: a small change looks a large one on it. `from` is the figure printed at its start, where there is one. */
export function cutNote(lo: number, hi: number, from?: string, which = "The scale"): string | null {
  if (lo > 0) return from ? `${which} starts at ${from}, not zero.` : `${which} starts above zero.`;
  return hi < 0 ? `${which} stops below zero.` : null;
}
