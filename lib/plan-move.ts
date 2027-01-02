/**
 * MOVING FROM PREMIUM TO MAX: the sum (decision 0068). What is left of the year of Premium somebody paid for comes off the price
 * of Max, and a new year starts that day. The words are lib/plan-facts.ts's, and asking Stripe is lib/plan-move-server.ts's.
 *
 * Plain code: no server, no request. e2e/plan-move-rules.spec.ts tests it by itself.
 */
import { londonDay } from "./plan-facts";

/** What comes off, and what it was worked out from: pence `left`, for `days` days `of` the year they `paid` for. */
export type Left = { left: number; days: number; of: number; paid: number };
/** The same, with Stripe's id for the plan that Max takes the place of. */
export type Move = Left & { replaces: string };

const daysFrom = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

/**
 * What they paid for the running year × the days left ÷ the days in it. Whole days as London counts them, with today one of the days
 * left, so on the day they bought it all of it is left. Rounded up to a whole penny, and never more than they paid.
 */
export function whatIsLeft({ paid, from, to, now }: { paid: number; from: string; to: string; now: number }): Left {
  const end = londonDay(to), of = Math.max(1, daysFrom(londonDay(from), end));
  const days = Math.min(of, Math.max(0, daysFrom(londonDay(now), end)));
  return { left: Math.min(paid, Math.ceil((paid * days) / of)), days, of, paid };
}

/** A move as Stripe keeps it beside the order, and read back: null for an order that isn't one. */
export const moveNote = ({ replaces, left, days, of, paid }: Move): Record<string, string> => ({ replaces, left: `${left}`, days: `${days}`, of: `${of}`, paid: `${paid}` });
export function readMove(note: Record<string, string | undefined> | null | undefined): Move | null {
  const [left, days, of, paid] = [note?.left, note?.days, note?.of, note?.paid].map(Number) as [number, number, number, number];
  return note?.replaces && [left, days, of, paid].every(Number.isInteger) ? { replaces: note.replaces, left, days, of, paid } : null;
}
