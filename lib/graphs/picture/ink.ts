import type { PictureAnswer } from "./ask";
import { mixed, wordAt } from "./words";
import { blobs, chroma, far, hue, light, type Blob, type Box, type Picture, type Rgb } from "./pixels";

/** Which ink is whose. The colours are found in the picture itself; what Haiku called them, where it saw them and the legend's own samples decide which set each belongs to. */
export type Ink = { colour: Rgb; n: number };

/** The colours drawn in a box, each at its fullest: a pixel counts only when its neighbours are no further from the background than it is. */
export function inksIn(p: Picture, b: Box, ground: Rgb, solid = false): Ink[] {
  const bins = new Map<number, { n: number; s: Rgb }>(),
    [l, t, r, d] = [Math.max(1, Math.floor(b.l)), Math.max(1, Math.floor(b.t)), Math.min(p.w - 1, Math.ceil(b.r)), Math.min(p.h - 1, Math.ceil(b.b))],
    off = (x: number, y: number) => far(p.at(x, y), ground);
  for (let y = t; y < d; y++)
    for (let x = l; x < r; x++) {
      const o = off(x, y);
      // Bars may be filled in a very pale grey. A grid line may be as pale, but it is never this many pixels deep both ways.
      if (o < (solid ? 30 : 45) || (o < 45 && [-2, 2].some((v) => Math.abs(off(x + v, y) - o) > 6 || Math.abs(off(x, y + v) - o) > 6))) continue;
      if (off(x - 1, y) > o + 8 || off(x + 1, y) > o + 8 || off(x, y - 1) > o + 8 || off(x, y + 1) > o + 8) continue;
      const c = p.at(x, y),
        k = ((c[0] >> 4) << 8) | ((c[1] >> 4) << 4) | (c[2] >> 4),
        q = bins.get(k) ?? { n: 0, s: [0, 0, 0] as Rgb };
      q.n++;
      for (let i = 0; i < 3; i++) q.s[i]! += c[i]!;
      bins.set(k, q);
    }
  const left = [...bins.values()].map((q) => ({ n: q.n, colour: q.s.map((v) => v / q.n) as Rgb })).sort((x, y) => y.n - x.n),
    out: Ink[] = [];
  for (const q of left) {
    const near = out.find((o) => far(o.colour, q.colour) < 34);
    if (near) near.n += q.n;
    else out.push({ ...q });
  }
  // The thin parts of a line are a fainter shade of its own ink, and aren't a second ink.
  const shade = (q: Ink) =>
    !solid &&
    out.some(
      (o) =>
        o.n > q.n * 6 &&
        chroma(o.colour) > 45 &&
        Math.abs(((hue(o.colour) - hue(q.colour) + 540) % 360) - 180) < 25 &&
        far(o.colour, ground) > far(q.colour, ground) &&
        alike(o.colour, q.colour, ground, false),
    );
  return out.filter((q) => q.n >= (far(q.colour, ground) < 45 ? 200 : 12) && !shade(q)).slice(0, 16);
}

const HUES: Record<string, number> = {
  red: 0,
  crimson: 350,
  maroon: 0,
  salmon: 8,
  coral: 12,
  brown: 24,
  orange: 28,
  tan: 34,
  beige: 40,
  gold: 46,
  mustard: 46,
  yellow: 54,
  olive: 62,
  lime: 90,
  green: 125,
  mint: 155,
  teal: 176,
  turquoise: 178,
  aqua: 185,
  cyan: 187,
  blue: 214,
  navy: 226,
  indigo: 250,
  purple: 274,
  violet: 274,
  lilac: 275,
  lavender: 260,
  magenta: 308,
  pink: 335,
};
/** How well a colour answers to a word, from 0 to 1. */
export function answersTo(c: Rgb, words: string): number {
  const w = words.toLowerCase(),
    l = light(c),
    shade = /\b(?:light|pale)/.test(w) ? (l > 150 ? 0 : -0.25) : /\bdark|navy|deep/.test(w) ? (l < 120 ? 0 : -0.25) : 0;
  if (/black/.test(w)) return chroma(c) < 45 && l < 90 ? 1 : 0;
  if (/white/.test(w)) return chroma(c) < 20 && l > 235 ? 1 : 0;
  if (/gr[ea]y|silver/.test(w)) return chroma(c) < 30 && l > 50 && l < 238 ? 1 + shade : 0;
  const own = Object.keys(HUES).filter((k) => new RegExp(`\\b${k}`).test(w));
  // Nearly black with a tinge of blue is the edge of a black outline, not a blue.
  // A pale fill has little colour in it, and "light" or "pale" says as much.
  const least = l < 90 ? 45 : l > 200 && /\b(?:light|pale)/.test(w) ? 12 : 24;
  if (!own.length || chroma(c) < least) return 0;
  const d = Math.min(...own.map((k) => Math.abs(((hue(c) - HUES[k]! + 540) % 360) - 180)));
  return Math.max(0, Math.min(1, 1.5 - d / 40)) * (1 + shade);
}

const NEAR = 14;
/** For each ink, how much it is the one at a place: how near it comes (up to NEAR pixels), and its share of the ink there. From 0 to 1. */
function there(p: Picture, inks: Ink[], x: number, y: number, ground: Rgb): number[] {
  const out = inks.map(() => Infinity),
    n = inks.map(() => 0);
  for (let dy = -NEAR; dy <= NEAR; dy++)
    for (let dx = -NEAR; dx <= NEAR; dx++) {
      const X = Math.round(x) + dx,
        Y = Math.round(y) + dy,
        d = Math.hypot(dx, dy);
      if (d > NEAR || X < 0 || Y < 0 || X >= p.w || Y >= p.h) continue;
      const c = p.at(X, Y);
      if (far(c, ground) < 40) continue;
      let best = -1,
        q = 38;
      inks.forEach((k, i) => {
        const f = far(k.colour, c);
        if (f < q) [best, q] = [i, f];
      });
      if (best >= 0 && d < out[best]!) out[best] = d;
      if (best >= 0) n[best]! += 1 - d / (NEAR * 1.4);
    }
  const all = n.reduce((q, v) => q + v, 0) || 1;
  return out.map((d, k) => (d === Infinity ? 0 : 0.5 * (1 - d / (NEAR * 1.6)) + (0.5 * n[k]!) / all));
}

/**
 * Gives every set its ink. Three things speak for an ink: the colour Haiku named, what stands at the set's sample in the legend, and what
 * stands at the set's marks. Two of them have to agree (or the only one there is has to be plain), so that one slip is put right and two are refused.
 */
export function whose(p: Picture, a: PictureAnswer, inks: Ink[], ground: Rgb): { inks: (Ink | null)[]; doubt: number[] } {
  const own = a.sets.map((s, i) => ({ s, i })).filter((q) => q.s.drawn !== "fitted line"),
    speak = own.map(({ s, i }) => {
      const name = inks.map((k) => answersTo(k.colour, s.colour)),
        close = (x: number, y: number) => there(p, inks, x, y, ground),
        key = s.keyX !== null && s.keyY !== null ? close(s.keyX, s.keyY) : null,
        // A piece of a stacked bar is told by its end, where the next piece starts, so it is looked at a little way in.
        into = a.kind === "stacked bars" ? 5 : 0,
        at = a.marks.filter((m) => m.set === i + 1).map((m) => close(m.x, m.y + into)),
        marks = at.length ? inks.map((_, k) => at.reduce((n, q) => n + q[k]!, 0) / at.length) : null;
      return { name, key, marks, sum: inks.map((_, k) => name[k]! + 1.1 * (key?.[k] ?? 0) + 1.3 * (marks?.[k] ?? 0)) };
    });
  // The best sharing out over all the sets at once: no two sets take one ink.
  let best: { sum: number; pick: number[] } = { sum: -1, pick: [] };
  const go = (n: number, used: number, sum: number, pick: number[]) => {
    if (n === own.length) {
      if (sum > best.sum) best = { sum, pick: [...pick] };
      return;
    }
    const order = inks
      .map((_, k) => k)
      .filter((k) => !(used & (1 << k)))
      .sort((x, y) => speak[n]!.sum[y]! - speak[n]!.sum[x]!)
      .slice(0, 4);
    for (const k of order) go(n + 1, used | (1 << k), sum + speak[n]!.sum[k]!, [...pick, k]);
  };
  go(0, 0, 0, []);
  const out: (Ink | null)[] = a.sets.map(() => null),
    doubt: number[] = [];
  own.forEach(({ i }, n) => {
    const k = best.pick[n];
    if (k === undefined) return void doubt.push(i);
    out[i] = inks[k]!;
    const q = speak[n]!,
      // A bar's end may wear a thick black outline. That black is no rival to a fill that was called another colour.
      rival = inks.map(
        (v) => !(a.kind.includes("bars") && v !== inks[k] && chroma(v.colour) < 45 && light(v.colour) < 60 && !/black/i.test(a.sets[i]!.colour)),
      ),
      top = (v: number[] | null) => (v ? v[k]! >= Math.max(...v.filter((_, j) => rival[j])) - 0.12 && v[k]! > 0.3 : null),
      says = [q.name[k]! > 0.45, top(q.key), top(q.marks)],
      yes = says.filter((v) => v === true).length,
      no = says.filter((v) => v === false).length;
    if (yes < 2 && !(yes === 1 && no === 0)) doubt.push(i);
  });
  a.sets.forEach((s, i) => {
    if (s.drawn !== "fitted line") return;
    const k = inks.map((q) => answersTo(q.colour, s.colour)),
      m = Math.max(...k);
    out[i] = m > 0.45 ? inks[k.indexOf(m)]! : null;
  });
  return { inks: out, doubt };
}

/** Two inks that can't be told apart where they are thin: one is only a fainter shade of the other, or they are nearly one colour. */
export function alike(a: Rgb, b: Rgb, ground: Rgb, solid: boolean): boolean {
  if (far(a, b) < (solid ? 40 : 45)) return true;
  if (solid) return false;
  const u = a.map((v, i) => v - ground[i]!),
    v = b.map((q, i) => q - ground[i]!),
    long = (q: number[]) => Math.hypot(...q),
    dot = u.reduce((s, q, i) => s + q * v[i]!, 0),
    [big, small] = long(u) > long(v) ? [u, v] : [v, u],
    along = dot / long(big) ** 2;
  return Math.hypot(...small.map((q, i) => q - along * big[i]!)) < 32;
}

/** Every pixel of the graph given to a set (from 1), to dark ink such as an axis or an outline (DARK), or to nobody (0), and how full of that ink it is. */
export const DARK = 99;
export type Layers = {
  w: number;
  h: number;
  who: Uint8Array;
  full: Float32Array;
  /** The same, past full: see-through ink over more of itself is darker than one coat. */ coats?: Float32Array;
  ground: Rgb;
};
export function layers(p: Picture, b: Box, inks: (Rgb | null)[], ground: Rgb, solid = false): Layers {
  const who = new Uint8Array(p.w * p.h),
    full = new Float32Array(p.w * p.h),
    coats = new Float32Array(p.w * p.h),
    all: { k: number; c: Rgb; u: Rgb; n: number }[] = [],
    add = (k: number, c: Rgb) => {
      const u = c.map((v, i) => v - ground[i]!) as Rgb;
      all.push({ k, c, u, n: u[0] ** 2 + u[1] ** 2 + u[2] ** 2 });
    };
  inks.forEach((c, i) => c && add(i + 1, c));
  if (!all.some((q) => chroma(q.c) < 40 && light(q.c) < 90)) add(DARK, [20, 20, 20]);
  for (let y = Math.max(0, Math.floor(b.t)); y < Math.min(p.h, b.b); y++)
    for (let x = Math.max(0, Math.floor(b.l)); x < Math.min(p.w, b.r); x++) {
      const c = p.at(x, y),
        d: Rgb = [c[0] - ground[0], c[1] - ground[1], c[2] - ground[2]];
      if (Math.hypot(...d) < 20) continue;
      let k = 0,
        f = 0,
        off = 68,
        coat = 1;
      // Filled shapes are mostly their own plain colour, so there a pale grey is a pale grey and no thin black.
      if (solid) {
        let near = 26;
        for (const q of all) {
          const o = far(c, q.c);
          if (o < near) [k, f, near] = [q.k, 1, o];
        }
      }
      if (!k)
        for (const q of all) {
          const s = (d[0] * q.u[0] + d[1] * q.u[1] + d[2] * q.u[2]) / q.n,
            // Ink may be darker than the sample its colour was taken from (see-through dots, one over another).
            m = Math.max(0, Math.min(1.7, s)),
            o = Math.hypot(d[0] - m * q.u[0], d[1] - m * q.u[1], d[2] - m * q.u[2]);
          const cost = o + 14 * Math.max(0, s - 1);
          if (cost < off && m > 0.12) [k, f, off, coat] = [q.k, Math.min(1, m), cost, s];
        }
      if (k) {
        who[y * p.w + x] = k;
        full[y * p.w + x] = f;
        coats[y * p.w + x] = coat;
      }
    }
  return { w: p.w, h: p.h, who, full, coats, ground };
}

export const maskOf = (q: Layers, k: number, least = 0.45): Uint8Array => {
  const m = new Uint8Array(q.who.length);
  for (let i = 0; i < m.length; i++) if (q.who[i] === k && q.full[i]! >= least) m[i] = 1;
  return m;
};

/**
 * The legend's block: the samples found in the ink, one of each set's colour in a level row or an upright column near where Haiku saw them,
 * and the words beside them. null when there is none where it was said to be.
 */
export type Key = Box & {
  /** The words beside the samples are clearly as long as other names than the ones we were given for them. */ mixed: boolean;
};
export function legendIn(p: Picture, q: Layers, a: PictureAnswer): Key | null {
  const own = a.sets.map((s, i) => ({ s, k: i + 1 })).filter((o) => o.s.keyX !== null && o.s.keyY !== null && o.s.drawn !== "fitted line");
  if (!own.length) return null;
  const near = own.map(({ s, k }) =>
      blobs(maskOf(q, k, 0.4), q.w, q.h)
        .filter((b) => b.n >= 5)
        .map((b) => ({
          b,
          d:
            Math.max(0, b.l - s.keyX!, s.keyX! - b.r) +
            Math.max(0, b.t - s.keyY!, s.keyY! - b.b) +
            0.3 * Math.hypot((b.l + b.r) / 2 - s.keyX!, (b.t + b.b) / 2 - s.keyY!),
        }))
        .filter((o) => o.d < 45 && o.b.r - o.b.l < q.w * 0.2 && o.b.b - o.b.t < q.h * 0.14)
        .sort((x, y) => x.d - y.d)
        .slice(0, 8),
    ),
    mid = (b: Blob) => [(b.l + b.r) / 2, (b.t + b.b) / 2] as const,
    words = (b: Blob) => {
      // Dark letters begin within a sample's width or two to the right, on the sample's own line.
      const from = b.r + 1,
        to = Math.min(q.w, b.r + Math.max(40, (b.r - b.l) * 2)),
        page = p.at(Math.min(q.w - 1, b.r + 2), Math.round(mid(b)[1]));
      let n = 0;
      for (let y = Math.max(0, b.t - 3); y < Math.min(q.h, b.b + 3); y++) for (let x = from; x < to; x++) if (far(p.at(x, y), page) > 90) n++;
      return n >= 10;
    };
  if (near.some((n) => !n.length)) return null;
  let best: { sum: number; keys: Blob[] } | null = null;
  for (const f of near[0]!) {
    if (!words(f.b)) continue;
    for (const way of [0, 1] as const) {
      const keys = [f.b];
      let sum = f.d;
      for (const n of near.slice(1)) {
        const g = n.filter((o) => Math.abs(mid(o.b)[way] - mid(f.b)[way]) <= 3 && words(o.b))[0];
        if (!g) break;
        keys.push(g.b);
        sum += g.d;
      }
      if (keys.length === near.length && (!best || sum < best.sum)) best = { sum, keys };
    }
  }
  if (!best) return null;
  // Its words are dark, or in no set's colour: a line that runs past the key isn't part of it.
  const lettering = (x: number, y: number) => {
    const k = q.who[y * q.w + x]!;
    return !k || k === DARK || chroma(p.at(x, y)) < 40;
  };
  const box = { l: q.w, t: q.h, r: 0, b: 0 };
  for (const b of best.keys) {
    const tall = Math.max(10, b.b - b.t),
      t = Math.max(0, Math.floor(mid(b)[1] - tall * 0.8)),
      d = Math.min(q.h, Math.ceil(mid(b)[1] + tall * 0.8)),
      page = p.at(Math.min(q.w - 1, b.r + 2), Math.round(mid(b)[1]));
    let r = b.r,
      gap = 0;
    // A stroke that runs on for longer than any letter is a grid line or the key's own frame.
    const long = new Uint8Array((d - t) * q.w);
    for (let y = t; y < d; y++) {
      let s = -1;
      for (let x = b.r + 1; x <= q.w; x++) {
        const on = x < q.w && far(p.at(x, y), page) > 60;
        if (on && s < 0) s = x;
        if (!on && s >= 0) {
          if (x - s > tall * 2.5) long.fill(1, (y - t) * q.w + s, (y - t) * q.w + x);
          s = -1;
        }
      }
    }
    for (let x = b.r + 1; x < q.w && gap <= 24; x++) {
      let on = false;
      for (let y = t; y < d && !on; y++) on = !long[(y - t) * q.w + x] && far(p.at(x, y), page) > 90 && lettering(x, y);
      if (on) [r, gap] = [x + 1, 0];
      else gap++;
    }
    box.l = Math.min(box.l, b.l - 3);
    box.t = Math.min(box.t, t - 2);
    box.b = Math.max(box.b, d + 2);
    box.r = Math.max(box.r, r + 2);
  }
  // The words stand to the right of every sample, or (gnuplot) to the left of every one.
  const beside = ([1, -1] as const).map((way) =>
      best!.keys.map((b) => {
        const y = mid(b)[1],
          x = way === 1 ? b.r + 2 : b.l - 3,
          up = Math.max(9, q.w * 0.009),
          page = p.at(x, Math.round(y)),
          other = (X: number, Y: number) => !lettering(X, Y);
        return wordAt(p, x, y, way, 30 + q.w / 80, up, page, 80, other);
      }),
    ),
    sides = beside.filter((v) => v.every((o) => o && o.wide >= 6 && o.wide < q.w * 0.5));
  return {
    ...box,
    mixed:
      sides.length > 0 &&
      sides.every((v) =>
        mixed(
          own.map((o) => o.s.name),
          v,
        ),
      ),
  };
}
export function wipe(q: Layers, b: Box): void {
  for (let y = Math.max(0, Math.floor(b.t)); y < Math.min(q.h, b.b); y++)
    q.who.fill(0, y * q.w + Math.max(0, Math.floor(b.l)), y * q.w + Math.min(q.w, Math.ceil(b.r)));
  // The key's own frame goes with it: a thin box a little way outside it, all the way round.
  const m = new Uint8Array(q.who.length);
  for (let i = 0; i < m.length; i++) m[i] = q.who[i] && q.full[i]! > 0.3 ? 1 : 0;
  for (const f of blobs(m, q.w, q.h)) {
    const out = [b.l - f.l, f.r - b.r, b.t - f.t, f.b - b.b];
    if (out.every((v) => v > -3 && v < 40) && f.n < 3.2 * 2 * (f.r - f.l + f.b - f.t)) for (const i of f.at) q.who[i] = 0;
  }
}
