/**
 * THE BOARD'S RANGES (decision 0061): which rows each reads and how its sentences say the time. Days are London's, since
 * "today" is what the clock on the founders' wall says, and a day there can be 23 or 25 hours long.
 */
export const BOARD_RANGES = ["today", "7d", "30d", "90d", "all"] as const;
export type BoardRange = (typeof BOARD_RANGES)[number];
export const BOARD_RANGE_LABEL: Record<BoardRange, string> = { today: "Today", "7d": "7 days", "30d": "30 days", "90d": "90 days", all: "All" };
export const DEFAULT_RANGE: BoardRange = "7d";
export const parseBoardRange = (v: unknown): BoardRange => ((BOARD_RANGES as readonly unknown[]).includes(v) ? (v as BoardRange) : DEFAULT_RANGE);

const DAY = 86_400_000;
const ZONE = "Europe/London";
const clock = new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
/** What London's clock says at a moment, written as if it were UTC. */
const londonClock = (t: number): number => {
  const p = Object.fromEntries(clock.formatToParts(t).map((x) => [x.type, Number(x.value)])) as Record<string, number>;
  return Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!);
};

/** The moment London's day began, `back` days before the one `now` is in. */
export function londonMidnight(now: number, back = 0): number {
  const midnight = Math.floor(londonClock(now) / DAY) * DAY - back * DAY;
  // London is on UTC or an hour ahead, and it never changes at midnight, so one of the two reads as 00:00 there.
  return londonClock(midnight - 3_600_000) === midnight ? midnight - 3_600_000 : midnight;
}

const DAYS: Record<Exclude<BoardRange, "all">, number> = { today: 1, "7d": 7, "30d": 30, "90d": 90 };
/** The first moment of a range (ISO), today included, or null for all of it. */
export const sinceOf = (range: BoardRange, now: number): string | null => (range === "all" ? null : new Date(londonMidnight(now, DAYS[range] - 1)).toISOString());

const dayWords = new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, day: "numeric", month: "long" });
/** "26 December" */
export const dayOfMonth = (iso: string): string => dayWords.format(new Date(iso));

const clockWords = new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, hour: "2-digit", minute: "2-digit" });
/** "14:05", in London. */
export const clockTime = (iso: string): string => clockWords.format(new Date(iso));

/** How a sentence says the range: "12 started this week." */
const SAID: Record<BoardRange, string> = { today: "today", "7d": "this week", "30d": "in the last 30 days", "90d": "in the last 90 days", all: "so far" };
/**
 * The time a count of pages covers. `began` is set when the range holds views from before the counting began: then it is
 * said by its day, since "this week" would claim days nobody was counted.
 */
export type Period = { range: BoardRange; since: string | null; began: string | null };
export const saidAs = (p: Pick<Period, "range" | "began">): string => (p.began ? `since ${dayOfMonth(p.began)}` : SAID[p.range]);

/** How many days of it have gone by, for a rate: a part of the first day counts as a day. */
export function daysCovered(p: Period, first: string | null, now: number): number {
  const from = p.began ?? p.since ?? first;
  return from ? Math.max(1, (now - Date.parse(from)) / DAY) : 1;
}
