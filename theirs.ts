import type { Part, Theirs } from "./rings";
import type { RawTable } from "./read";

/**
 * What the readers handed over about the student's own graph, row by row: what each mark is called, where it stands along the axis, its number and its place.
 * Both the redraw (as-theirs.ts) and the check on it (shape.ts) start from here.
 */
export type Reading = {
  row: number;
  /** Which of their sets it is in, and which of that set's marks. */ set: number;
  /** The words of its cell: "Steel A", "2.5", "10 to 20". */ says: string;
  /** Its place along the axis in the axis's own numbers; for a name, which of their names it is. A histogram's bar starts at one and ends at the other. */ at: number;
  to?: number;
  v: number;
  /** The two ends of its error bar. */ lo?: number;
  hi?: number;
  /** A box's five numbers, from the lowest up. */ five?: number[];
};

/** A day or a moment as days since 1 January 1970, as the table writes it. */
export const dayOf = (s: string): number => {
  const t = s.trim();
  return /^\d{4}(?:-\d\d)?(?:-\d\d)?(?:[T ]\d\d:\d\d(?::\d\d)?)?$/.test(t)
    ? Date.parse(t.length <= 4 ? `${t}-01-01` : t.length === 7 ? `${t}-01` : /[T ]/.test(t) ? `${t.replace(" ", "T")}Z` : t) / 864e5
    : NaN;
};
export const num = (s: string | undefined): number =>
  s === undefined || !s.trim() ? NaN : Number(s.replace(/,(?=\d{3}(?:\D|$))/g, "").replace(/[\u2212\u2013]/g, "-"));

/** Every reading of their graph, or null when the table and what is said of it don't go together. */
export function readingsOf(t: RawTable): Reading[] | null {
  const T = t.theirs;
  if (!T || T.cols.length !== t.head.length) return null;
  const // An error bar drawn upwards alone has one end on their page, and one in ours.
    upper = T.places.some((p) => p.part === "hi") && !T.places.some((p) => p.part === "lo"),
    lower = T.places.some((p) => p.part === "lo") && !T.places.some((p) => p.part === "hi"),
    col = (c: Theirs["cols"][number]) => T.cols.indexOf(c),
    out: Reading[] = [];
  for (const [set, s] of T.sets.entries())
    for (const row of s.rows) {
      const cells = t.rows[row];
      if (!cells) return null;
      const says = cells[col("at")] ?? "",
        get = (c: Theirs["cols"][number]) => (col(c) < 0 ? NaN : num(cells[col(c)])),
        range = s.drawn === "bins" ? /^(\S+) to (\S+)$/.exec(says) : null,
        place = (q: string) => (T.along.scale === "dates" ? dayOf(q) : num(q)),
        at = T.along.scale === "names" ? (T.along.names ?? []).findIndex((n) => n.name === says) : place(range ? range[1]! : says),
        five = s.drawn === "boxes" ? (["b0", "b1", "b2", "b3", "b4"] as const).map(get) : undefined,
        v = five ? five[2]! : get("v"),
        err = get("err"),
        lo = col("low") >= 0 ? get("low") : v - (col("err") >= 0 ? err : get("down")),
        hi = col("high") >= 0 ? get("high") : v + (col("err") >= 0 ? err : get("up"));
      out.push({
        row,
        set,
        says,
        at,
        ...(range ? { to: place(range[2]!) } : {}),
        v,
        ...(Number.isFinite(lo) && !upper ? { lo } : {}),
        ...(Number.isFinite(hi) && !lower ? { hi } : {}),
        ...(five ? { five } : {}),
      });
    }
  return out;
}
/** Their places by row and part. */
export function placesOf(T: Theirs): (row: number, part: Part) => { x: number; y: number } | undefined {
  const by = new Map(T.places.map((p) => [`${p.row}|${p.part}`, p]));
  return (row, part) => by.get(`${row}|${part}`);
}

/**
 * Their scale made to start at nought, for bars whose own started above it: its two ends, and where a place on their plot then stands. Null where the bars start at
 * nought already.
 */
export function fromNought(T: Theirs): { ends: [number, number]; at: (place: number) => number } | null {
  const [lo, hi] = T.up.ends,
    size = hi - lo,
    // Read to the pixel, a scale from 0 can come out as from 0.0001.
    near = Math.min(Math.abs(lo), Math.abs(hi)) <= 0.01 * Math.abs(size);
  if (T.up.scale === "tens" || lo > 0 !== hi > 0 || near) return null;
  const ends: [number, number] = Math.abs(lo) < Math.abs(hi) ? [0, hi] : [lo, 0],
    turn = (p: number) => (T.lying ? p : 1 - p);
  return { ends, at: (place) => turn((lo + turn(place) * size - ends[0]) / (ends[1] - ends[0])) };
}
