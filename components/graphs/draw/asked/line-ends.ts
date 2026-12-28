import { listed } from "../kit";
import { plural } from "../text";
import { spaced } from "./line-names";

/**
 * Lines that end together, under one name: "Runs 4 to 8, 73%". Names that can't each stand level with their own line would need a pointer to every one of them, and nobody
 * follows eight pointers across a plot.
 */

/** Heights are of a plot of the usual size, and a name's rows as in line-names. */
const TALL = 330,
  ROW = 19,
  /** Ends this near are one place to the eye, and a little further apart where the two lines are a pair by their names, "River, beaker a" and "River, beaker b". */ ONE = 8,
  PAIR = 14,
  /** Ends further apart than this are never put under one name. */ FAR = 24,
  /** Nor are lines whose lowest and highest ends lie this far apart. */ WIDE = 40,
  /** How far a name may stand from the height it is for. */ OFF = 22;

/** `ends` are the lines' last readings as fractions of the plot, y down. Null where they don't fall into two groups at least that have room, one of them of several lines. */
export function endGroups(
  ends: readonly { row: number; y: number }[],
  dark: readonly number[],
  pair: (a: number, b: number) => boolean = () => false,
): number[][] | null {
  const by = [...ends].sort((a, b) => a.y - b.y || a.row - b.row).map((e) => ({ ...e, y: e.y * TALL }));
  let groups = by.map((e) => [e]);
  const gap = (i: number): number => groups[i + 1]![0]!.y - groups[i]!.at(-1)!.y,
    span = (i: number): number => groups[i + 1]!.at(-1)!.y - groups[i]![0]!.y,
    join = (i: number): void => void (groups = [...groups.slice(0, i), [...groups[i]!, ...groups[i + 1]!], ...groups.slice(i + 2)]),
    nearest = (): number => groups.slice(1).reduce((a, _, i) => (gap(i) < gap(a) ? i : a), 0);
  for (let i = 0; i < groups.length - 1; )
    if (
      gap(i) < ONE ||
      (gap(i) < PAIR && span(i) < PAIR && [...groups[i]!, ...groups[i + 1]!].every((e) => e === groups[i]![0] || pair(groups[i]![0]!.row, e.row)))
    )
      join(i);
    else i++;
  for (;;) {
    if (groups.length < 2) return null;
    const mid = groups.map((l) => (l[0]!.y + l.at(-1)!.y) / 2),
      // Dark names and light ones stand on rows of their own.
      high = groups.map((l) => (new Set(l.map((e) => dark.includes(e.row))).size + 1) * ROW),
      at = spaced(mid, high, -14, TALL + 10);
    if (at.every((y, i) => Math.abs(y - mid[i]!) <= OFF)) break;
    const i = nearest();
    if (gap(i) > FAR || span(i) > WIDE) return null;
    join(i);
  }
  return groups.some((l) => l.length > 1) && groups.every((l) => l.at(-1)!.y - l[0]!.y <= WIDE)
    ? groups.map((l) => l.map((e) => e.row).sort((a, b) => a - b))
    : null;
}

/** Words that count things and take a number or a letter behind them. */
const COUNTED =
  /^(?:run|beaker|sample|tank|plot|site|group|volunteer|participant|trial|batch|year|class|school|room|jar|pot|team|test|subject|patient|house|station|bed|week|day|month|hour|tray|tube|well|bottle|box|line|series|replicate|repeat|specimen|section|zone|lane|street|bridge|block|cell|cycle|round|session|lesson|visit|shift|route|version|model|machine|motor|coil|core|layer|stage|step|phase|chapter|book|volume|part|person|player|child|household|farm|field|pond|stream|well|tree|leaf|seed|plant)$/i;
const NEXT = (a: string, b: string): boolean =>
  /^\d+$/.test(a) && /^\d+$/.test(b) ? Number(b) - Number(a) === 1 : a.length === 1 && b.length === 1 && b.charCodeAt(0) - a.charCodeAt(0) === 1;

const TAIL = /^(.*\S)\s+(\d{1,3}|[A-Za-z])$/;
/** Two names that differ by their last number or letter alone. */
export const paired = (a: string, b: string): boolean => {
  const stem = TAIL.exec(a.trim())?.[1];
  return !!stem && stem === TAIL.exec(b.trim())?.[1];
};
/** Several names as one: "Runs 4 to 8", "Peaty, beakers a and b", "Brand and Generic A". Null where they would make a sentence of their own. */
export function together(names: readonly string[], one = ""): string | null {
  if (names.length === 1) return names[0]!;
  const cut = names.map((n) => TAIL.exec(n.trim())),
    stem = cut[0]?.[1];
  // "Under 5" and "Under 18" aren't "Under 5 and 18".
  if (stem && !/\b(?:under|over|below|above|than|to)$/i.test(stem) && cut.every((m) => m?.[1] === stem)) {
    const tails = cut.map((m) => m![2]!).sort((a, b) => (/^\d+$/.test(a) && /^\d+$/.test(b) ? Number(a) - Number(b) : a < b ? -1 : a > b ? 1 : 0)),
      runs: string[][] = [];
    for (const t of tails)
      if (runs.length && NEXT(runs.at(-1)!.at(-1)!, t)) runs.at(-1)!.push(t);
      else runs.push([t]);
    const word = /[^\s,]+$/.exec(stem)![0],
      counted = COUNTED.test(word) || word.toLowerCase() === one.trim().toLowerCase();
    return `${counted ? stem.slice(0, -word.length) + plural(word, 2) : stem}\u00a0${listed(runs.flatMap((r) => (r.length > 2 ? [`${r[0]} to ${r.at(-1)}`] : r)))}`;
  }
  return names.length <= 3 ? listed(names) : null;
}
