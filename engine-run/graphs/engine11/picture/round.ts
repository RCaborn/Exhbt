/** How a measured number is written: to what the pixels can carry, and on whole steps when every one of them stands on one. */

const NICE = [5, 2.5, 2, 1];
/**
 * Numbers that all stand on one round step (every whole number, every five) are put exactly on it. It has to be more than luck: each is within
 * `px` pixels of a step, the steps are well apart, and so many of them falling so close by chance is less likely than one in ten thousand. Steps
 * that stand closer together are tried with less slack, down to a fifth of a pixel: a number is never moved further than that slack.
 */
export function evenly(v: number[], pixel: number, px = 0.8): { values: number[]; step: number | null } {
  const one = [...new Set(v.map((x) => Math.round(x / (pixel || 1))))].length;
  if (!(pixel > 0) || one < 3) return { values: v, step: null };
  const top = Math.floor(Math.log10(Math.max(...v.map(Math.abs), pixel))),
    off = (step: number) => Math.max(...v.map((x) => Math.abs(x - Math.round(x / step) * step)));
  for (let e = top; e >= top - 7; e--)
    for (const k of NICE) {
      const step = k * 10 ** e;
      if (step < pixel * 1.2) return { values: v, step: null };
      const worst = off(step);
      for (const part of [1, 0.6, 0.4, 0.25]) {
        const slack = pixel * px * part;
        if (worst > slack || step < slack * 4 || ((2 * slack) / step) ** one > 1e-4) continue;
        return { values: v.map((x) => Number((Math.round(x / step) * step).toPrecision(12))), step };
      }
    }
  return { values: v, step: null };
}

/** Writes numbers with the places their reading can carry. `part` is how fine a reading is as a share of itself, for a scale of tens. */
export function printer(fine: number, step: number | null, part?: number): (x: number) => string {
  if (part !== undefined) {
    const n = Math.max(2, Math.ceil(-Math.log10(part)));
    return (x) => String(Number(x.toPrecision(n)));
  }
  if (step) {
    const d = (String(Number(step.toPrecision(6))).split(".")[1] ?? "").length;
    return (x) => x.toFixed(d);
  }
  const d = Math.max(0, Math.min(8, -Math.floor(Math.log10(2.4 * fine))));
  return (x) => {
    const s = x.toFixed(d);
    return /^-0(?:\.0+)?$/.test(s) ? s.slice(1) : s;
  };
}
