import { KEPT_DAYS } from "./visit";

/**
 * EVERY WORD ABOUT A JOB LINK BEING OPENED (decision 0059), and the days as they are drawn. Tested without a page
 * (e2e/opened-rules.spec.ts). Times are said in UK time, whoever is reading. It says "copied", never "sent": we know the one.
 */

/** What is known of one link. Times are ISO; `opened` is visits, oldest first (visitsOf). */
export type Opened = {
  opened: string[];
  /** The days "Copy link" was pressed, oldest first. */
  copied: string[];
  made: string;
  /** Whether anyone who has the address can open it. */
  on: boolean;
  /** Requests for the page by what looked like a browser, before and since times were kept (JobLink's viewCount). None means nobody has opened it. */
  asked: number;
  /** When we began to keep times for this person. */
  began: string;
};

/* ---------------- Days ---------------- */

const PARTS = /* @__PURE__ */ new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "long", day: "numeric", weekday: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** A moment as a clock and a calendar in the UK have it. `n` counts days, so two midnights are always one apart, whatever the clocks did. */
function uk(at: string | Date) {
  const p = Object.fromEntries(PARTS.formatToParts(new Date(at)).map((x) => [x.type, x.value]));
  return { n: Date.UTC(Number(p.year), MONTHS.indexOf(p.month!), Number(p.day)) / 86_400_000, date: `${p.day} ${p.month}`, year: p.year!, weekday: p.weekday!, time: `${p.hour}:${p.minute}` };
}
export const ukDay = (at: string | Date): number => uk(at).n;

/** The day alone: "today", "Thursday", "12 December", "12 December 2025". `on`: a weekday or a date has "on" before it. */
function day(at: string, now: Date, on = "on "): string {
  const [a, b] = [uk(at), uk(now)];
  const ago = b.n - a.n;
  if (ago === 0) return "today";
  if (ago === 1) return "yesterday";
  return on + (ago > 1 && ago < 7 ? a.weekday : a.year === b.year ? a.date : `${a.date} ${a.year}`);
}
const dayAndTime = (at: string, now: Date) => `${day(at, now)} at ${uk(at).time}`;

/* ---------------- One link ---------------- */

/**
 * The day from which "not opened" can be said of this link, or null when it can be said of the whole of its life. An older
 * link may have been opened before we kept times, and a time goes after a year. Nobody's browser ever asked for the page: then it is null too.
 */
function onlySince(l: Opened, now: Date): string | "year" | null {
  if (l.asked === 0) return null;
  const year = new Date(now.getTime() - KEPT_DAYS * 86_400_000).toISOString();
  if (l.began < year) return l.made < year ? "year" : null;
  return l.made < l.began ? l.began : null;
}

/** "since Thursday", and on the first day of all "today". */
const sinceDay = (at: string, now: Date) => (ukDay(at) === ukDay(now) ? "today" : `since ${day(at, now, "")}`);

/** "Not opened yet", or as much of it as is known. */
function unopened(l: Opened, now: Date): string {
  const since = onlySince(l, now);
  if (since === "year") return "Not opened in the last year";
  if (since === null) return "Not opened yet";
  return `Not opened ${sinceDay(since, now)}`;
}

/** The whole sentence, for the page of links and a link's own page. */
export function said(l: Opened, now = new Date()): string {
  const [first, last] = [l.opened[0], l.opened.at(-1)];
  if (!first || !last) {
    const since = onlySince(l, now);
    const start = `${unopened(l, now)}${since && since !== "year" ? ", when we started keeping times" : ""}.`;
    const copied = l.copied.at(-1);
    const how = copied ? `You copied it ${day(copied, now)}` : `You made it ${day(l.made, now)}`;
    return `${start} ${how}${l.on ? "" : ". It’s off, so nobody can open it"}`;
  }
  if (l.opened.length > 2) return `Opened ${l.opened.length.toLocaleString("en-GB")} times, last ${dayAndTime(last, now)}`;
  if (l.opened.length === 1) return `Opened ${dayAndTime(first, now)}`;
  return `Opened ${dayAndTime(first, now)}, and again ${ukDay(first) === ukDay(last) ? `at ${uk(last).time}` : dayAndTime(last, now)}`;
}

/** The short one, for a row of the rail, its sheet and the menu. */
export function saidShort(l: Opened, now = new Date()): string {
  const last = l.opened.at(-1);
  if (!last) return unopened(l, now);
  if (l.opened.length === 1) return `Opened ${day(last, now, "")}, ${uk(last).time}`;
  return `Opened ${l.opened.length === 2 ? "twice" : `${l.opened.length.toLocaleString("en-GB")} times`}, last ${day(last, now)}`;
}

/* ---------------- All of them ---------------- */

const lastAt = (l: Opened) => [l.opened.at(-1), l.copied.at(-1)].filter((t) => t !== undefined).sort().at(-1);

/** Newest activity first, then the links nobody has copied or opened, newest first. */
export function inOrder<T extends Opened>(links: readonly T[]): T[] {
  return [...links].sort((a, b) => {
    const [x, y] = [lastAt(a), lastAt(b)];
    if (x && y) return y.localeCompare(x);
    return x ? -1 : y ? 1 : b.made.localeCompare(a.made);
  });
}

/** The page's heading. It counts the links that have been copied or opened. */
export function heading(links: readonly Opened[], now = new Date()): string {
  const out = links.filter((l) => lastAt(l));
  const [n, open] = [out.length, out.filter((l) => l.opened.length).length];
  if (n === 0) return "Copy a link, and see here when it’s opened";
  const every = n === links.length;
  const [theirs, copied] = every ? ["your", ""] : ["the", " you copied"];
  if (open === 0) {
    // One that may have been opened before we could know keeps the heading from saying more than its own sentence does.
    const from = out.map((l) => onlySince(l, now)).find((s) => s !== null);
    const tail = !from ? "yet" : from === "year" ? "in the last year" : sinceDay(from, now);
    if (n === 1) return `${every ? "Your link" : "The link you copied"} hasn’t been opened ${tail}`;
    return `${n === 2 ? "Neither" : "None"} of ${theirs} links${copied} has been opened ${tail}`;
  }
  if (n === 1) return every ? "Your link was opened" : "One of your links was opened";
  if (open === n) return `${n === 2 ? "Both" : `All ${numberWord(n)}`} of ${theirs} links${copied} were opened`;
  return `${capital(numberWord(open))} of ${theirs} ${numberWord(n)} links${copied} ${open === 1 ? "was" : "were"} opened`;
}
const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const numberWord = (n: number) => WORDS[n] ?? n.toLocaleString("en-GB");
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The way to the page, in the rail, its sheet and the menu. By itself, so the editor downloads this and none of the rest. */
export const SEE_OPENED = "See when each was opened";

export const W = {
  copied: "Copied",
  opened: "Opened",
  how: "Each job gets its own link to your page, so you know which one was opened. We can’t tell you who opened it.",
  small: "Opening it yourself counts unless you’re logged in. A few browsers ask not to be counted, so we leave them out.",
  none: "You have no job links yet",
  make: "New job link",
  back: "Job links",
  all: "See all your job links",
} as const;

/** What the employer reads at the foot of a page that is counted. */
export const toldEmployer = (firstName: string) => `${firstName} can see when this page is opened, but not who opened it.`;

/* ---------------- The fourteen days ---------------- */

export const DAYS = 14;
export type Day = { letter: string; copied: boolean; opened: boolean };

/** The last fourteen days, today last, and the day the line starts from: the first copy, or the first day when that was before it. Null when nothing has happened. */
export function fortnight(l: Opened, now = new Date()): { days: Day[]; from: number } | null {
  const today = ukDay(now);
  const first = [l.copied[0], l.opened[0]].filter((t) => t !== undefined).sort()[0];
  if (!first) return null;
  const on = (times: string[]) => new Set(times.map((t) => ukDay(t) - today + DAYS - 1));
  const [copied, opened] = [on(l.copied), on(l.opened)];
  // 1 January 1970 was a Thursday.
  const days = Array.from({ length: DAYS }, (_, i) => ({ letter: "TFSSMTW"[(((today - DAYS + 1 + i) % 7) + 7) % 7]!, copied: copied.has(i), opened: opened.has(i) }));
  return { days, from: Math.max(0, ukDay(first) - today + DAYS - 1) };
}
