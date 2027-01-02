import { number, unit as withUnit } from "@/components/graphs/draw/text";
import { normaliseUnit, squash, unitFactor } from "@/lib/graphs/num";
import type { PlotData } from "@/lib/graphs/recipe";
import { cellNumbers, clocked } from "@/lib/graphs/written";

/*
 * A column keeps its numbers as whole numbers, and beside them the text of any cell that prints another way (`say`):
 * "26:10", "£1.2m" beside "£640k", "<0.1", "4" in a column of tenths. Here such a text is read as its number again, the
 * way the rest of its column was: for the check, which holds the text to the number, and for the editor, where a person
 * types a cell the way the others are typed.
 */
type PlotColumn = PlotData["cols"][number];
/** One of the column's numbers is `k` of `unit`: 1 for minutes typed as minutes, 1,000 for pounds kept in thousands. `clock` when the cells are times. */
export type Scale = { unit?: string; k: number; clock?: true };

const TIME = /^\d{1,3}:[0-5]\d(?::[0-5]\d)?(?:\.\d+)?$/;
/** What a typed cell comes to, in its own unit, and half of the last place it is written to. */
function worth(t: string): { v: number; half: number; unit?: string; clock?: true } | null {
  const s = squash(t), time = clocked(s, "min");
  if (time) return { v: time.v, half: 10 ** -(/\.(\d+)/.exec(s)?.[1]!.length ?? 0) / 120, unit: "min", clock: true };
  const w = cellNumbers(s)[0];
  return w ? { v: w.v, half: 0.5 * 10 ** -w.dp, ...(w.unit ? { unit: normaliseUnit(w.unit) } : {}) } : null;
}
const times = (unit: string | undefined, to: string | undefined): number | null => (unit === to || !unit ? 1 : unitFactor(unit, to));

/** How the column's typed cells were read, `but` one of them. Null when there are none, or when they weren't all read the same way. */
export function scaleOf(c: PlotColumn, but = -1): Scale | null {
  let s: Scale | null = null;
  for (const [i, t] of (c.say ?? []).entries()) {
    const v = c.v?.[i];
    if (i === but || !t.trim() || v === null || v === undefined) continue;
    const w = worth(t), is = v / 10 ** (c.dp ?? 0), f: number | null = w && times(w.unit, s ? s.unit : w.unit);
    if (!w || f === null || (s && !s.clock !== !w.clock)) return null;
    const said: number = w.v * f, near = w.half * f * 1.02 + 1e-9 * Math.abs(said);
    if (!is || !said) {
      if (Math.abs(said) > near || Math.abs(is) > near) return null;
      s ??= { ...(w.unit ? { unit: w.unit } : {}), k: 1, ...(w.clock ? { clock: true as const } : {}) };
      continue;
    }
    s ??= { ...(w.unit ? { unit: w.unit } : {}), k: said / is, ...(w.clock ? { clock: true as const } : {}) };
    if (Math.abs(said - is * s.k) > near) return null;
  }
  return s;
}

/** A length of time as a clock says it: 24.8333 is "24:50". */
function clockText(v: number): string {
  const s = Math.round(Math.abs(v) * 60);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
/** A number typed into one cell of the column, read the way the others were, with its text where the column would print it another way. Null when it isn't one. */
export function readCell(c: PlotColumn, i: number, typed: string, plain: number | null): { n: number; say?: string } | null {
  const t = squash(typed), s = scaleOf(c, i) ?? scaleOf(c), dp = c.dp ?? 0;
  if (!s) return plain === null ? null : { n: plain };
  // A time beside times. "24.5" beside "25:02" is half past twenty-four.
  if (s.clock) return TIME.test(t) ? { n: worth(t)!.v / s.k, say: t.replace(/^0(?=\d:)/, "") } : plain === null || plain < 0 ? null : { n: plain, say: clockText(plain) };
  const to = /\.(\d+)/.exec(t)?.[1]!.length ?? 0;
  // Beside cells that each say their unit, a number without one is in the column's own.
  if (plain !== null && s.unit && !/[A-Za-z£$€%]/.test(t)) return { n: plain, say: withUnit(number(plain, to), s.unit) };
  if (plain !== null && !s.unit) return { n: plain, ...(to < dp ? { say: number(plain, to) } : {}) };
  const w = worth(t), f = w && times(w.unit, s.unit);
  return !w || w.clock || f === null ? null : { n: (w.v * f!) / s.k, say: t };
}
/** What to type where that wasn't a number the column takes. */
export const wantsCell = (c: PlotColumn): string => (scaleOf(c)?.clock ? "Type a time as 25:02." : "Type a number.");
