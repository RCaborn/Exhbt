/** A picture as plain RGBA pixels, and the few looks at it that everything else is built on. No canvas and no node: a browser's worker and a test run the same code. */
export type Pixels = { width: number; height: number; data: Uint8Array | Uint8ClampedArray };
export type Rgb = [number, number, number];
export type Box = { l: number; t: number; r: number; b: number };

export const median = (v: number[]): number => {
  if (!v.length) return NaN;
  const s = [...v].sort((a, b) => a - b),
    k = s.length >> 1;
  return s.length % 2 ? s[k]! : (s[k - 1]! + s[k]!) / 2;
};
export const far = (a: Rgb, b: Rgb): number => {
  const [r, g, u] = [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  return Math.sqrt(r * r + g * g + u * u);
};
export const light = (c: Rgb): number => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
/** How much colour there is in a colour: 0 for any grey. */
export const chroma = (c: Rgb): number => Math.max(...c) - Math.min(...c);
export const hue = (c: Rgb): number => {
  const m = Math.max(...c),
    d = chroma(c);
  if (!d) return 0;
  const h = m === c[0] ? (c[1] - c[2]) / d : m === c[1] ? 2 + (c[2] - c[0]) / d : 4 + (c[0] - c[1]) / d;
  return (h * 60 + 360) % 360;
};

export class Picture {
  readonly w: number;
  readonly h: number;
  /** Three numbers a pixel, laid over white where the picture is see-through. */
  readonly c: Uint8Array;
  constructor(p: Pixels | { w: number; h: number; c: Uint8Array }) {
    if ("c" in p) {
      this.w = p.w;
      this.h = p.h;
      this.c = p.c;
      return;
    }
    this.w = p.width;
    this.h = p.height;
    this.c = new Uint8Array(this.w * this.h * 3);
    for (let i = 0, j = 0; j < this.c.length; i += 4, j += 3) {
      const a = p.data[i + 3]! / 255;
      for (let k = 0; k < 3; k++) this.c[j + k] = Math.round(p.data[i + k]! * a + 255 * (1 - a));
    }
  }
  at(x: number, y: number): Rgb {
    const i = (Math.min(this.h - 1, Math.max(0, y)) * this.w + Math.min(this.w - 1, Math.max(0, x))) * 3;
    return [this.c[i]!, this.c[i + 1]!, this.c[i + 2]!];
  }
  /** The picture with its two directions swapped, so that everything written for a standing bar or a bottom axis serves the other way too. */
  turned(): Picture {
    const c = new Uint8Array(this.c.length);
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const i = (y * this.w + x) * 3,
          j = (x * this.h + y) * 3;
        c[j] = this.c[i]!;
        c[j + 1] = this.c[i + 1]!;
        c[j + 2] = this.c[i + 2]!;
      }
    return new Picture({ w: this.h, h: this.w, c });
  }
  /** The commonest colour in a box, and how much of the box is within a few steps of it. */
  commonest(b: Box): { colour: Rgb; share: number } {
    const [l, t, r, d] = [
        Math.max(0, Math.floor(b.l)),
        Math.max(0, Math.floor(b.t)),
        Math.min(this.w, Math.ceil(b.r)),
        Math.min(this.h, Math.ceil(b.b)),
      ],
      n = new Map<number, number>(),
      step = Math.max(1, Math.floor(Math.sqrt(((r - l) * (d - t)) / 60000)));
    let all = 0;
    for (let y = t; y < d; y += step)
      for (let x = l; x < r; x += step) {
        const c = this.at(x, y),
          k = ((c[0] >> 3) << 10) | ((c[1] >> 3) << 5) | (c[2] >> 3);
        n.set(k, (n.get(k) ?? 0) + 1);
        all++;
      }
    if (!all) return { colour: [255, 255, 255], share: 0 };
    const top = [...n.entries()].sort((a, b) => b[1] - a[1])[0]![0],
      near: Rgb = [((top >> 10) & 31) * 8 + 4, ((top >> 5) & 31) * 8 + 4, (top & 31) * 8 + 4],
      sum = [0, 0, 0];
    let m = 0;
    for (let y = t; y < d; y += step)
      for (let x = l; x < r; x += step) {
        const c = this.at(x, y);
        if (far(c, near) > 16) continue;
        for (let k = 0; k < 3; k++) sum[k]! += c[k]!;
        m++;
      }
    return { colour: [sum[0]! / m, sum[1]! / m, sum[2]! / m], share: m / all };
  }
}

/**
 * How many of its pixels go to one pixel the graph was drawn with: 1 for a saved picture or a screenshot, 4 for a small one that somebody made
 * four times larger. A picture made bigger is no finer than it was. Two ways to tell: columns that only repeat the one before them, in even
 * steps, and strong edges that take many pixels to go from one colour to the other where print and strokes need one or two.
 */
export function grainOf(p: Picture): number {
  const runs: number[] = [],
    step = Math.max(1, Math.floor(p.h / 300));
  let change = 0;
  const moves = new Uint32Array(p.w);
  for (let y = 0; y < p.h; y += step) {
    let from = 0,
      way = 0;
    for (let x = 1; x < p.w; x++) {
      const d = light(p.at(x, y)) - light(p.at(x - 1, y));
      if (Math.abs(d) > 6) {
        moves[x]!++;
        change++;
      }
      const w = Math.abs(d) < 1.5 ? 0 : Math.sign(d);
      if (w === way) continue;
      if (way && Math.abs(light(p.at(x - 1, y)) - light(p.at(from, y))) > 110) runs.push(x - 1 - from);
      [from, way] = [x - 1, w];
    }
  }
  for (let k = 12; k >= 2; k--) {
    const sums = new Array<number>(k).fill(0);
    moves.forEach((n, x) => (sums[x % k]! += n));
    if (change > 200 && Math.max(...sums) > change * 0.97) return k;
  }
  if (runs.length < 40) return 1;
  // Print is all edges. Its sharpest quarter says how sharp the picture is: a plain picture's takes one pixel or two, and a JPEG's hardly more.
  const sharp = runs.sort((a, b) => a - b)[Math.floor(runs.length * 0.25)]!;
  return sharp <= 2 ? 1 : sharp / 1.6;
}

export type Blob = { l: number; t: number; r: number; b: number; n: number; x: number; y: number; at: number[] };
/** The pieces of a mask that hang together (corners count), each with its box, its size and its middle. `weight` is how full of ink a pixel is. */
export function blobs(mask: Uint8Array, w: number, h: number, weight?: Float32Array): Blob[] {
  const seen = new Uint8Array(mask.length),
    out: Blob[] = [];
  for (let s = 0; s < mask.length; s++) {
    if (!mask[s] || seen[s]) continue;
    const at = [s];
    seen[s] = 1;
    const q: Blob = { l: w, t: h, r: 0, b: 0, n: 0, x: 0, y: 0, at };
    let sum = 0;
    for (let k = 0; k < at.length; k++) {
      const i = at[k]!,
        x = i % w,
        y = (i - x) / w,
        v = weight ? weight[i]! : 1;
      q.l = Math.min(q.l, x);
      q.r = Math.max(q.r, x + 1);
      q.t = Math.min(q.t, y);
      q.b = Math.max(q.b, y + 1);
      q.x += (x + 0.5) * v;
      q.y += (y + 0.5) * v;
      sum += v;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const X = x + dx,
            Y = y + dy;
          if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
          const j = Y * w + X;
          if (mask[j] && !seen[j]) {
            seen[j] = 1;
            at.push(j);
          }
        }
    }
    q.n = at.length;
    q.x /= sum || 1;
    q.y /= sum || 1;
    out.push(q);
  }
  return out;
}
