/** WHAT LUCK ALONE COULD DO (decision 0061). The board names a page or a step as the most only when luck can't account for it. */

/** 95% of the time, the true share is in here (Wilson's range, which holds for few views and for none who started). */
export function wilson(k: number, of: number): { lo: number; hi: number } {
  if (of <= 0) return { lo: 0, hi: 1 };
  const z = 1.959964,
    p = k / of,
    d = 1 + (z * z) / of,
    mid = (p + (z * z) / (2 * of)) / d,
    half = (z * Math.sqrt((p * (1 - p)) / of + (z * z) / (4 * of * of))) / d;
  return { lo: k === 0 ? 0 : Math.max(0, mid - half), hi: k === of ? 1 : Math.min(1, mid + half) };
}

/** The one whose range lies clear above every other's, or null: when luck could account for it, or there is nothing beside it. */
export function clearlyMost<T extends { lo: number; hi: number }>(of: readonly T[]): T | null {
  const [best, ...others] = [...of].sort((a, b) => b.lo - a.lo);
  return best && others.length && others.every((o) => o.hi < best.lo) ? best : null;
}
