import { book } from "./num";
import type { Grid } from "./read";

/**
 * Days, months and points of the compass typed as one letter, spelled out so that a name can be told from them:
 * "M, Tu, W, Th, F" down the side, "J F M A M J" along the top. One letter on its own says nothing, so a run of
 * them is needed that fits one place in the week or the year, or most of the compass.
 */
const YEAR = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const isMonth = (s: string, k: number) => s === YEAR[k]![0]!.toLowerCase(),
  isDay = (s: string, k: number) => {
    const d = WEEK[k]!.toLowerCase();
    return s === d[0] || s === d.slice(0, 2);
  };
const COMPASS: Record<string, string> = book({
  n: "North",
  ne: "North-east",
  e: "East",
  se: "South-east",
  s: "South",
  sw: "South-west",
  w: "West",
  nw: "North-west",
});

/** The names a run of short cells stands for, or nothing when it could be two things. */
function run(cells: string[]): string[] | null {
  const l = cells.map((c) => c.trim().toLowerCase().replace(/\.$/, ""));
  if (l.length < 3 || l.some((s) => !s || s.length > 2)) return null;
  const fits = (names: string[], is: (s: string, k: number) => boolean, least: number) => {
    if (l.length < least || l.length > names.length * 3) return null;
    const at = names.map((_, k) => k).filter((k) => l.every((s, i) => is(s, (k + i) % names.length)));
    return at.length === 1 ? l.map((_, i) => names[(at[0]! + i) % names.length]!) : null;
  };
  const days = fits(WEEK, isDay, 4) ?? (l.length === 5 && l.every((s, i) => isDay(s, i)) ? WEEK.slice(0, 5) : null);
  if (days) return days;
  const months = fits(YEAR, isMonth, 4);
  if (months) return months;
  const known =
    l.every((s) => COMPASS[s]) && new Set(l).size === l.length && ((l.includes("n") && l.includes("s")) || (l.includes("e") && l.includes("w")));
  return known ? l.map((s) => COMPASS[s]!) : null;
}
/** The table with those cells spelled out, or the very same one when there are none. */
export function spelled(g: Grid): Grid {
  const R = g.cells.length,
    C = Math.max(0, ...g.cells.map((r) => r.length));
  let out: string[][] | null = null;
  const at = (r: number, c: number) => g.cells[r]?.[c] ?? "",
    short = (s: string) => /^\s*[A-Za-z]{1,2}\.?\s*$/.test(s);
  const look = (n: number, cell: (k: number) => string, put: (k: number, s: string) => void) => {
    for (let a = 0; a < n; a++) {
      if (!short(cell(a))) continue;
      let b = a;
      while (b + 1 < n && short(cell(b + 1))) b++;
      const names = run(Array.from({ length: b - a + 1 }, (_, k) => cell(a + k)));
      names?.forEach((s, k) => put(a + k, s));
      a = b;
    }
  };
  const put = (r: number, c: number, s: string) => {
    out ??= g.cells.map((x) => [...x]);
    out[r]![c] = s;
  };
  for (let r = 0; r < Math.min(R, 8); r++)
    look(
      C,
      (c) => at(r, c),
      (c, s) => put(r, c, s),
    );
  for (let c = 0; c < Math.min(C, 3); c++)
    look(
      R,
      (r) => at(r, c),
      (r, s) => put(r, c, s),
    );
  return out ? { ...g, cells: out } : g;
}
