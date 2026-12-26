import { many, n } from "./say";

/** HOW LONG A SPLIT TEST TAKES (decision 0061). The slider is worked in the browser, so this file brings nothing else with it. */

/** Visits each of two pages needs before one that starts `lift` more of them shows: two proportions, 80% power, 5% either way. */
export function visitsNeeded(base: number, lift = 0.5): number | null {
  const better = base * (1 + lift);
  if (base <= 0 || better >= 1) return null;
  const mid = (base + better) / 2;
  return Math.ceil((1.959964 * Math.sqrt(2 * mid * (1 - mid)) + 0.841621 * Math.sqrt(base * (1 - base) + better * (1 - better))) ** 2 / (better - base) ** 2);
}

/** The slider's sentence. `week` is the visits a week shared between the two pages. */
export function weeksSaid(week: number, needed: number): string {
  const weeks = Math.ceil((2 * needed) / Math.max(1, week));
  const time = weeks === 1 ? "A week or less" : weeks > 104 ? "More than two years" : `About ${n(weeks)} weeks`;
  return `${time} until a page that’s half as good again would show. Each page needs about ${many(twoFigures(needed), "visit", "visits")}.`;
}
/** Two figures are all such an estimate can stand on. */
export const twoFigures = (v: number): number => {
  const size = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, v))) - 1);
  return Math.round(v / size) * size;
};

export type Weeks = { needed: number; week: number; max: number };
