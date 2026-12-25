/** n readings with this average and about this spread, to so many places, always the same for the same seed. */
export function readings(n: number, mean: number, sd: number, dp: number, seed = 1): number[] {
  let s = seed * 7919 + 13;
  const rnd = () => {
      s = (s * 1103515245 + 12345) % 2147483648;
      return s / 2147483648;
    },
    g = () => {
      let t = 0;
      for (let i = 0; i < 6; i++) t += rnd();
      return (t - 3) * 1.41;
    };
  const f = 10 ** dp,
    v = Array.from({ length: n }, () => Math.round((mean + g() * sd) * f));
  let off = Math.round(mean * f * n) - v.reduce((a, b) => a + b, 0);
  for (let i = 0; off !== 0; i = (i + 1) % n) {
    const d = Math.sign(off);
    v[i] += d;
    off -= d;
  }
  return v.map((x) => x / f);
}
export const csv = (head: string, rows: (string | number)[][]) => [head, ...rows.map((r) => r.join(","))].join("\n") + "\n";
