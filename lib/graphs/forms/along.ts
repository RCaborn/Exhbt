import type { Box } from "@/components/graphs/draw/place";
import { hit } from "@/components/graphs/draw/place";
import { fitRows, squash } from "./kit";
import type { Layer, Line, Scene } from "@/components/graphs/draw/scene";

/** What `stay` and `spans` share: how a stretch of time is said, and words set down beside lines that are drawn already. */

/** The words for a stretch of time, shortest first, and how many days each has. */
export const LONG: Record<string, number> = {
  second: 1 / 86400,
  minute: 1 / 1440,
  hour: 1 / 24,
  day: 1,
  week: 7,
  month: 30.4375,
  term: 0,
  year: 365.25,
};
const UNIT = /\b(second|sec|minute|min|hour|hr|day|week|wk|month|mth|term|year|yr)s?\b/i,
  FULL: Record<string, string> = { sec: "second", min: "minute", hr: "hour", wk: "week", mth: "month", yr: "year", s: "second", h: "hour", d: "day" };
/** "weeks_followed", "Time (days)" and "h" say what a time is counted in: "week", "day", "hour". */
export const clockOf = (words: string, unit?: string): string | undefined => {
  for (const t of [unit, words]) {
    const s = squash((t ?? "").replace(/_/g, " ")),
      m = UNIT.exec(s)?.[1]?.toLowerCase() ?? (s.length < 4 ? s.toLowerCase() : ""),
      w = FULL[m] ?? m;
    if (w in LONG) return w;
  }
  return undefined;
};
const SMALL = ["zero", "a", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
/** Every moment that words name on a clock that counts in `unit`: "at 26 weeks", "by week 38", "after a year". */
export function momentsIn(words: string, unit: string): number[] {
  const out: number[] = [],
    put = (n: number, u: string) => {
      const w = clockOf(u);
      if (w === unit) out.push(n);
      else if (w === "year" && unit === "month") out.push(n * 12);
      else if (w === "year" && unit === "week") out.push(n * 52);
      else if (w === "year" && unit === "day") out.push(n * 365);
    };
  const U = "(seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|wks?|months?|terms?|years?)";
  for (const m of words.matchAll(
    new RegExp(
      `\\b${U}\\s(\\d+(?:\\.\\d+)?(?![\\d%])|(?:one|${SMALL.slice(2).join("|")})\\b)|\\b(\\d+(?:\\.\\d+)?|a|one|${SMALL.slice(2).join("|")})[\\s-]${U}\\b`,
      "gi",
    ),
  )) {
    if (m[1]) {
      // "By month four" is a moment. "For months two shops" isn't.
      const w = m[2]!.toLowerCase(),
        k = w === "one" ? 1 : SMALL.indexOf(w);
      if (k < 1) put(Number(w), m[1]);
      else if (!/s$/i.test(m[1])) put(k, m[1]);
    } else {
      const t = m[3]!.toLowerCase(),
        n = t === "one" ? 1 : SMALL.indexOf(t);
      put(n > 0 ? n : Number(t), m[4]!);
    }
  }
  return out.filter((n) => Number.isFinite(n));
}
/** The numbers printed along a clock that starts at nothing: quarters of a year in weeks, sevens in days, and never a crowd of them. */
export function clockTicks(max: number, unit: string | undefined, n: number): { v: number; text: string }[] {
  const by =
    unit === "week" && max >= 39
      ? [13, 26, 52, 104, 260]
      : unit === "day"
        ? [1, 2, 7, 14, 28, 30, 60, 90, 180, 365, 730, 1825, 3650]
        : unit === "month"
          ? [1, 2, 3, 6, 12, 24, 60, 120]
          : unit === "hour"
            ? [1, 2, 4, 6, 12, 24, 48, 72, 168]
            : unit === "minute" || unit === "second"
              ? [1, 2, 5, 10, 15, 30, 60, 120, 300, 600]
              : [];
  const s =
    by.find((k) => max / k <= n) ??
    (() => {
      const raw = max / n,
        p = 10 ** Math.floor(Math.log10(raw)),
        k = raw / p;
      return Math.max(unit ? 1 : 0, (k <= 1 ? 1 : k <= 2 ? 2 : k <= 5 ? 5 : 10) * p);
    })();
  return Array.from({ length: Math.floor(max / s + 1e-9) + 1 }, (_, i) => ({ v: i * s, text: String(Math.round(i * s * 100) / 100) }));
}

/** Words set beside a drawing whose every line is known: the first of the places given where they touch no line, no mark and no other words. */
export class Clear {
  readonly bars: Box[] = [];
  constructor(
    private readonly s: Scene,
    private readonly within: Box,
  ) {}
  bar(x0: number, y0: number, x1: number, y1: number, pad = 2): void {
    this.bars.push({ x: Math.min(x0, x1) - pad, y: Math.min(y0, y1) - pad, w: Math.abs(x1 - x0) + 2 * pad, h: Math.abs(y1 - y0) + 2 * pad });
  }
  fits(b: Box, gap = 3): boolean {
    const W = this.within;
    return (
      b.x >= W.x - 0.5 &&
      b.y >= W.y - 0.5 &&
      b.x + b.w <= W.x + W.w + 0.5 &&
      b.y + b.h <= W.y + W.h + 0.5 &&
      !this.bars.some((q) => hit(b, q, gap)) &&
      this.s.room.free(b, gap)
    );
  }
  /** Writes the words at the first clear place, each given by the corner or the middle of a side that stays put. */
  put(layer: Layer, lines: Line[], places: readonly { x: number; y: number; ax?: 0 | 0.5 | 1; ay?: 0 | 0.5 | 1 }[], gap = 3): Box | null {
    if (!this.s.words) return null;
    const z = this.s.size(lines);
    for (const p of places) {
      const b = { x: p.x - z.w * (p.ax ?? 0), y: p.y - z.h * (p.ay ?? 0), w: z.w, h: z.h };
      if (this.fits(b, gap)) return this.s.write(layer, lines, b.x, b.y, "start", { halo: true });
    }
    return null;
  }
}
/** A name in as few rows as fit, for a column of names. */
export const nameLines = (s: Scene, t: string, max: number, on: boolean, n = 2, row = false): Line[] =>
  fitRows(s, t, max, on ? "b" : "r", n).map((text) => ({
    text,
    weight: on ? ("b" as const) : ("r" as const),
    ...(on ? {} : { tone: "muted" as const }),
    ...(row ? { row } : {}),
  }));
/** From one number to the next of a list, in words a person would use: people are "who", things are "that". */
export const whoOf = (noun: string): string =>
  /(?:^|\s)(?:people|person|members?|readers?|borrowers?|patients?|customers?|students?|participants?|users?|tenants?|children|child|pupils?|women|woman|men|man|workers?|employees?|staff|starters?|volunteers?|subscribers?|learners?|players?|clients?|donors?|babies|baby|recruits?|teachers?|nurses?|apprentices?|graduates?|runners?|residents?|smokers?|mothers?|fathers?|adults?|viewers?|joiners?|leavers?|hires?|guests?|prisoners?|offenders?|carers?|visitors?)$/i.test(
    noun.trim(),
  )
    ? "who"
    : "that";
