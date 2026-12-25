import { number } from "@/components/graphs/draw/text";
import { wordNumber } from "./written";

const FIRST = /[-\u2212]?\d[\d,]*(?:\.\d+)?/,
  SMALL = ["nought", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
/** Decimals a number was written with. */
export const places = (t: string): number => /\.(\d+)/.exec(t)?.[1]!.length ?? 0;
/** A year has no comma, where it was written without one. The years are those `commas` leaves alone, so a title says the same wherever it stands. */
export const asWritten = (old: string, now: string): string => {
  const v = Number(now.replace(/,/g, ""));
  return /\d{4}/.test(old) && v >= 1400 && v <= 2100 ? now.replace(/,/g, "") : now;
};
/** A number said again with another value, the way it was said before: as many decimals, its minus only if it had one, and in words if it was in words. */
export function again(text: string, now: number, was?: number): string {
  // "£42,000" over a column in £k goes on in pounds.
  const n = wordNumber(text),
    had = Number((FIRST.exec(text)?.[0] ?? "").replace(/,/g, "").replace("\u2212", "-")),
    k = n === null && was && had ? Math.log10(Math.abs(had / was)) : 0,
    value = now * 10 ** ([3, 6, -3, -6].find((z) => Math.abs(k - z) < 0.02) ?? 0);
  if (n === null) return text.replace(FIRST, (old) => asWritten(old, number(/[-\u2212]\d/.test(text) ? value : Math.abs(value), places(text))));
  const w = SMALL[Math.round(Math.abs(value))],
    t = w && Math.abs(value) % 1 === 0 ? w : number(Math.abs(value), Math.abs(value) % 1 ? 1 : 0);
  return /^[A-Z]/.test(text) ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}
