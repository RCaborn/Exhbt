import { cap, low, squash } from "./kit";
import type { Col } from "../table";

/**
 * Estimates for each step before and after something happened, as an event study gives them: the steps run through zero, and what the title says "at first" is the
 * first step from zero on, never the first of the file. The estimates of a sum on logs are drawn as the percentages the write-up gives them as, and a heading only a
 * statistics program would print ("coef", "ci_low") is said in words.
 */
export type Event = {
  /** The row of the first step from zero on, and of the last, by their place in `rows`. */ first: number;
  last: number;
  /** The steps are one apart, so each is a month or a week of its own. Checks at 0, 1, 3 and 24 hours are moments. */ even: boolean;
  /** What stands at zero: "start". */ at: string;
  step: string;
};
const CODED = /^(?:coef(?:f|ficient)?s?|betas?|b|est(?:imates?)?|estimated? (?:coef(?:ficient)?|effect)|effect|att|te|point estimate|theta|value)$/i,
  CI = /\b(?:ci|conf(?:idence)?|cl|lcl|ucl|lci|uci|interval|lower|upper|low|high|lwr|upr)\b/i,
  WHEN = /\b(?:from|since|relative|event|after|before|around|until|lags?|leads?|rel)\b/i,
  STEP = /\b(year|month|week|day|night|hour|quarter|season|round|term|minute|second)s?\b/i,
  /** The words a study of an event has for its steps where they aren't a length of time. A height "relative to the tide mark" runs through zero and nothing happened there. */ LAG =
    /\b(?:event|lags?|leads?|treatment|period)\b/i;
const words = (c: Col) => squash(c.name.replace(/\([^)]*\)/g, " ").replace(/_/g, " "));
export const isCoded = (c: Col): boolean => CODED.test(words(c));
export function eventOf(x: Col, X: readonly number[]): Event | null {
  const n = words(x);
  if (
    x.type === "date" ||
    !WHEN.test(n) ||
    !(STEP.test(n) || LAG.test(n)) ||
    !X.includes(0) ||
    X.filter((v) => v < 0).length < 2 ||
    X.filter((v) => v > 0).length < 3 ||
    X.some((v) => v % 1)
  )
    return null;
  const at = /\b(?:from|since|to|after|before|around|until|relative to)\s+(?:the\s+)?([a-z]{3,}(?: [a-z]{3,})?)$/i.exec(n)?.[1];
  const V = [...X].sort((a, b) => a - b);
  return {
    even: V.every((v, i) => !i || v - V[i - 1]! <= 1),
    first: X.indexOf(0),
    last: X.length - 1,
    at: at && !STEP.test(at) ? low(at) : "start",
    step: STEP.exec(n)?.[1]!.toLowerCase() ?? "step",
  };
}
const pct = (v: number) => 100 * (Math.exp(v) - 1);
/** The write-up says the sum was done on logs and gives the estimates as percentages: at least two of them, one of them the first step's own, come out of the logs to its decimal. */
export function asPercent(text: string, mids: readonly number[], ends: readonly number[], first: number): number | null {
  if (!/\blog(?:s|ged|arithms?)?\b/i.test(text) || [...mids, ...ends].some((v) => Math.abs(v) > 1.2)) return null;
  const P = [...text.replace(/\u2212/g, "-").matchAll(/(?<![\d.,])(\d+(?:\.(\d+))?)\s?%/g)]
      .map((q) => ({ v: Number(q[1]), dp: q[2]?.length ?? 0 }))
      .filter((q) => q.dp),
    back = (v: number) => P.find((p) => Math.abs(p.v - Math.abs(pct(v))) <= 0.5 * 10 ** -p.dp + 1e-9);
  const own = back(mids[first]!);
  if (!own || Math.abs(Math.abs(mids[first]! * 100) - own.v) <= 0.5 * 10 ** -own.dp) return null;
  return new Set([...mids, ...ends].flatMap((v) => (Math.abs(v) > 1e-6 && back(v) ? [back(v)!.v] : []))).size > 1 ? own.dp : null;
}
export const percentOf = pct;
/** What the estimates are of: "log footfall on street effects" is a change in footfall. */
export function measureOf(text: string, given: string | undefined, percent: boolean): string {
  if (given && !CODED.test(squash(given)) && !/\b(?:log|coef\w*)\b/i.test(given)) return cap(given.replace(/,\s*[^,]{1,12}$/, ""));
  const of =
    /\blog(?:ged)?(?:[- ]?transformed)? (?:of )?(?:the )?([a-z]{4,}(?: (?:rate|price|sales|wages?|count|use|income|score|traffic)s?)?)\b/i.exec(
      text,
    )?.[1];
  return of && !/^(?:scale|points?|odds|likelihood|terms?|file|book)/i.test(of)
    ? `${percent ? "Change" : "Estimated change"} in ${low(of)}`
    : "Estimated change";
}
/** "95% range", with the share the write-up gives. null when the two columns aren't the ends of an interval. */
export function rangeOf(lo: Col | undefined, hi: Col | undefined, text: string): string | null {
  if (!lo || !hi || !CI.test(words(lo)) || !CI.test(words(hi))) return null;
  if (!/\b(?:ci|conf|cl|lcl|ucl|lci|uci|interval)/i.test(`${words(lo)} ${words(hi)}`) && !/\bconfidence|intervals?\b/i.test(text)) return null;
  const n =
    /\b(8\d|9\d(?:\.\d)?)\s?%\s?(?:ci\b|confidence|intervals?|range)|\b(?:intervals?|ranges?|cis?)\b[^.]{0,20}?\b(8\d|9\d(?:\.\d)?)\s?%/i.exec(text);
  return `${(n?.[1] ?? n?.[2]) ? `${n![1] ?? n![2]}% range` : "likely range"}`;
}
