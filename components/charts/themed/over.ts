/** A mark's half height, and the least and the most that a value stands over its point, in px. */
const DOT = 5, NEAR = 9, FAR = 30;

/**
 * How far over its point a value stands, in px, so that a line coming down to the point, or going up from it, passes under the
 * words and not through them. `ys` are the points from the top of the plot, `gap` lies between two of them, and `left` and
 * `right` are how far the words reach on either side.
 */
export function liftOver(ys: readonly number[], j: number, gap: number, { left, right }: { left: number; right: number }): number {
  const rise = (k: number) => Math.max(0, ys[j]! - ys[k]!);
  let over = 0;
  for (const [way, reach] of [[-1, left], [1, right]] as const)
    for (let n = 1; ys[j + way * n] !== undefined && (n - 1) * gap < reach; n++) {
      const here = rise(j + way * n), before = n === 1 ? 0 : rise(j + way * (n - 1));
      // A mark under the words, or the line on its way to one that isn't.
      if (n * gap - DOT <= reach) over = Math.max(over, here && here + DOT);
      else over = Math.max(over, before + (here - before) * Math.min(1, (reach - (n - 1) * gap) / gap));
    }
  return Math.round(Math.min(FAR, Math.max(NEAR, over + 3)));
}
