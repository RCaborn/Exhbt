/** The year a step starts in: 1750 for "1750-54", "1750 to 1754", "1750s" and "Spring 1750". */
const startOf = (name: string): number | null => {
  const m = /(?<!\d)(1[0-9]\d\d|20\d\d)(?!\d)/.exec(name);
  return m ? Number(m[1]) : null;
};
/**
 * The steps that come after the time a title gives: "after the 1740s" is 1750 and on, "after 1743" is every step that starts later than 1743. A step that starts inside
 * the time itself isn't one of them. Null where the title gives no year after its "after", or the steps have none.
 */
export function afterwards(steps: readonly string[], rest: string): number[] | null {
  const m = /\bafter\s+(?:the\s+)?(?:(?:early|mid|late|end of|end of the)[\s-]+)?(1[0-9]\d\d|20\d\d)(s?)(?!\d)/i.exec(rest);
  if (!m) return null;
  const y = Number(m[1]),
    end = !m[2] ? y : y % 100 === 0 ? y + 99 : y + 9,
    at = steps.map(startOf);
  if (at.some((s) => s === null)) return null;
  return steps.map((_, k) => k).filter((k) => at[k]! > end);
}
/** "The 1840s", where a step on the foot stands in them: the title gives a time the graph has, though nobody typed 1840. */
export const decadeHeld = (steps: readonly string[], title: string, w: { v: number; at: number; text: string }): boolean =>
  w.v % 10 === 0 &&
  /^s\b/.test(title.slice(w.at + w.text.length)) &&
  steps.some((n) => {
    const y = startOf(n);
    return y !== null && y >= w.v && y <= w.v + (w.v % 100 === 0 ? 99 : 9);
  });
