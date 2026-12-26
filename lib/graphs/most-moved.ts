import type { Field } from "./said";

/**
 * "Beans grew the most": which of them moved furthest, from the first step to the last. A line that began lowest and
 * climbed furthest is that one, though it never stood highest, so the heights can't refuse it. How far is the amount
 * or the share of where it began: nobody can tell which was meant, so either will do.
 */
const UPS = /\b(?:rose|risen|grew|grown|climbed|increased|gained|improved|jumped|lengthened|warmed|recovered)\b/i,
  DOWNS = /\b(?:fell|fallen|dropped|shrank|declined|decreased|lost|slipped|sank|shortened|cooled|faded)\b/i,
  EITHER = /\b(?:changed|moved|varied|shifted|swung)\b/i;

/** Whether the superlative at `at` is about how far one line went, and the lines bear it. Null when it isn't about that. */
export function movedMost(f: Field, rows: number[], s: string, at: number): boolean | null {
  const i = rows[0],
    x = /^(most|least)\b/i.exec(s.slice(at));
  if (f.shape !== "lines" || rows.length !== 1 || i === undefined || f.V.length < 2 || !x) return null;
  const by = s.slice(0, at),
    verb = /(\S+)(?:\s+(?:by|far|and|away|\w+ly))*\s+(?:the\s+)?$/i.exec(by)?.[1] ?? "",
    way = UPS.test(verb) ? 1 : DOWNS.test(verb) ? -1 : EITHER.test(verb) ? 0 : null;
  if (way === null) return null;
  // "Gained the most members" is the same claim. "Fell the most in March" is about one step, and that is read elsewhere.
  if (/^\s+(?:in|on|at|between|during|after|before|from)\b/i.test(s.slice(at + x[0].length))) return null;
  const ends = f.V.map((r) => r.filter((v): v is number => v !== null)).map((r) => (r.length < 2 ? null : ([r[0]!, r.at(-1)!] as const)));
  if (ends.some((e) => !e)) return null;
  const far = (e: readonly [number, number]) => (way ? way * (e[1] - e[0]) : Math.abs(e[1] - e[0])),
    share = (e: readonly [number, number]) => (e[0] > 0 ? far(e) / e[0] : NaN),
    least = /^least$/i.test(x[1]!),
    mine = ends[i]!;
  if (way && far(mine) <= 0) return false;
  return [far, share].some((q) => {
    const a = q(mine);
    return !Number.isNaN(a) && ends.every((e, k) => k === i || (least ? a < q(e!) : a > q(e!)));
  });
}
