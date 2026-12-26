import type { PictureAnswer } from "./ask";
import { labelNumber } from "./axes";
import { far, median, type Box, type Picture, type Rgb } from "./pixels";

/**
 * The code can't read, but it can see how long a word is. "Fertilised plots" can't be the short word in the key, and "250" can't be two
 * figures wide. That is the only look anything here gets at what Haiku says is written, so two names given to each other are caught whenever
 * one is clearly longer than the other. Names of about one length can't be told apart this way.
 */
const NARROW = /[iljI.,:;'’!|]/,
  SLIM = /[frt()\-[\]/ ]/,
  BROAD = /[mMW%@—]/;
/** About how long a word is in an ordinary printed face, against the size of its letters. */
export function long(s: string): number {
  let n = 0;
  for (const c of s)
    n += NARROW.test(c)
      ? 0.25
      : SLIM.test(c)
        ? 0.31
        : BROAD.test(c)
          ? 0.85
          : /[A-Z&]/.test(c)
            ? 0.67
            : c === "w"
              ? 0.72
              : /[ckszJ]/.test(c)
                ? 0.5
                : 0.556;
  return n;
}
export type Seen = { wide: number; tall: number } | null;

/** Whether words given out another way would fit what was measured far better than the way they were given. */
export function mixed(names: string[], seen: Seen[]): boolean {
  if (names.length < 2 || seen.some((v) => !v || v.wide < 3) || names.some((n) => !n.trim())) return false;
  const e = names.map((n) => Math.log(long(n))),
    w = seen.map((v) => Math.log(v!.wide)),
    spread = (d: number[]) => {
      const m = d.reduce((s, v) => s + v, 0) / d.length;
      return Math.sqrt(d.reduce((s, v) => s + (v - m) ** 2, 0) / d.length);
    },
    [E, W] = [[...e].sort((x, y) => x - y), [...w].sort((x, y) => x - y)],
    given = spread(e.map((v, k) => w[k]! - v)),
    best = spread(E.map((v, k) => W[k]! - v));
  return given > 0.1 && best < given * 0.45 && best < 0.1;
}

/** How far from the page's colour a pixel has to be to count as print: less where the print is grey, or soft because the picture was made bigger. */
function print(p: Picture, b: Box, page: Rgb): number {
  let most = 0;
  for (let y = Math.max(0, Math.floor(b.t)); y < Math.min(p.h, b.b); y++)
    for (let x = Math.max(0, Math.floor(b.l)); x < Math.min(p.w, b.r); x++) most = Math.max(most, far(p.at(x, y), page));
  return Math.max(40, Math.min(80, most * 0.4));
}

/** One line of print along a row of pixels: from `x` on, to the right or to the left, until a gap wider than any between two words. */
export function wordAt(
  p: Picture,
  x: number,
  y: number,
  way: 1 | -1,
  far0: number,
  up: number,
  page: Rgb,
  least = 80,
  skip?: (x: number, y: number) => boolean,
): (Seen & { from: number }) | null {
  let from = -1,
    last = -1,
    t = Infinity,
    b = -1;
  for (let X = x; X >= 0 && X < p.w; X += way) {
    let on = false,
      lit = 0;
    const [T, B] = [Math.max(0, Math.round(y - up)), Math.min(p.h - 1, Math.floor(y + up))];
    // A stroke from the top of the look to the bottom is the key's own frame, or a grid line. No letter is that tall.
    if (from >= 0 && up >= 5) for (let Y = T; Y <= B; Y++) if (far(p.at(X, Y), page) > least * 0.5) lit++;
    if (lit && lit === B - T + 1 && Math.abs(X - last) > 2) break;
    for (let Y = T; Y <= B; Y++) {
      if (far(p.at(X, Y), page) <= least || skip?.(X, Y)) continue;
      on = true;
      t = Math.min(t, Y);
      b = Math.max(b, Y);
    }
    if (on) {
      if (from < 0) from = X;
      last = X;
    } else if (from < 0 ? Math.abs(X - x) > far0 : Math.abs(X - last) > Math.max(5, 0.75 * (b - t + 1))) break;
  }
  return from < 0 ? null : { wide: Math.abs(last - from) + 1, tall: b - t + 1, from };
}

/** The labels up the left side: past the ticks, each to the left of its own place. */
function left(p: Picture, at: number[], edge: number, page: Rgb): Seen[] {
  const s = [...at].sort((x, y) => x - y),
    gap = median(s.slice(1).map((v, k) => v - s[k]!)),
    up = Math.max(4, Math.min(gap * 0.42, 14 + p.w / 200)),
    stroke = Math.max(2, Math.round(p.w / 330)),
    least = print(p, { l: edge - 30 - p.w / 60, r: edge - 8, t: s[0]! - up, b: s[s.length - 1]! + up }, page);
  return at.map((y) => {
    let x = Math.round(edge) - 1;
    // The tick's own stroke, and the axis it stands on.
    const ink = (X: number) => {
      let n = 0;
      for (let Y = Math.max(0, Math.round(y - up)); Y <= Math.min(p.h - 1, y + up); Y++) if (far(p.at(X, Y), page) > least) n++;
      return n;
    };
    const tick = (X: number) => {
      for (let Y = Math.max(0, Math.round(y - up)); Y <= Math.min(p.h - 1, y + up); Y++)
        if (Math.abs(Y + 0.5 - y) > stroke && far(p.at(X, Y), page) > least) return false;
      return true;
    };
    // The graph's edge as measured is where its ticks end, and small print may begin right there.
    for (let k = 0; k < 10 && !tick(x); k++) x++;
    const from = x;
    while (x > 0 && from - x < 5 && !ink(x)) x--;
    if (ink(x) && from - x < 5) {
      const back = x;
      while (x > 0 && ink(x) && (tick(x) || ink(x) > up * 1.7) && back - x < 16) x--;
      // Print that begins where a tick would: there was no tick.
      if (ink(x)) x = back;
    }
    return wordAt(p, x, y, -1, 24 + p.w / 60, up, page, least);
  });
}

/** The labels under the bottom axis: the first line of print below it, cut at the middle between two neighbours. */
function under(p: Picture, at: number[], edge: number, page: Rgb): Seen[] | null {
  const s = [...at].sort((x, y) => x - y),
    gap = median(s.slice(1).map((v, k) => v - s[k]!)),
    l = Math.max(0, Math.floor(s[0]! - gap / 2)),
    r = Math.min(p.w, Math.ceil(s[s.length - 1]! + gap / 2)),
    least = print(p, { l, r, t: edge + 8, b: edge + 30 + p.h / 40 }, page),
    bands: { t: number; b: number }[] = [];
  let from = -1;
  for (let y = Math.max(0, Math.round(edge) + 1); y <= Math.min(p.h - 1, edge + 40 + p.h * 0.12); y++) {
    let run = 0,
      most = 0,
      n = 0;
    for (let x = l; x < r; x++) {
      if (far(p.at(x, y), page) > least) [run, n] = [run + 1, n + 1];
      else run = 0;
      most = Math.max(most, run);
    }
    const on = n > 0 && most < gap;
    if (on && from < 0) from = y;
    if (!on && from >= 0) {
      bands.push({ t: from, b: y });
      from = -1;
    }
  }
  const row = (q: { t: number; b: number }) =>
    at.map((x) => {
      let a = Infinity,
        b = -1;
      for (let X = Math.max(0, Math.ceil(x - gap / 2)); X < Math.min(p.w, x + gap / 2); X++)
        for (let y = q.t; y < q.b; y++)
          if (far(p.at(X, y), page) > least) {
            a = Math.min(a, X);
            b = Math.max(b, X);
          }
      return b < 0 ? null : { wide: b - a + 1, tall: q.b - q.t, a, b, x };
    });
  const k = bands.findIndex((q) => q.b - q.t >= 5 && row(q).some((v) => v && v.wide > 6));
  if (k < 0) return null;
  const got = row(bands[k]!),
    next = bands[k + 1],
    tall = bands[k]!.b - bands[k]!.t;
  // A name written on two lines, or one that runs into its neighbour, is as long as it is for another reason.
  if (next && next.t - bands[k]!.b < tall * 0.6) return null;
  if (got.some((v) => v && (v.a <= v.x - gap / 2 + 2 || v.b >= v.x + gap / 2 - 2))) return null;
  // Print that stands under its own place stands about its middle.
  if (got.some((v) => v && Math.abs((v.a + v.b + 1) / 2 - v.x) > Math.max(5, v.wide * 0.2))) return null;
  return got;
}

/** What is wrong with the words on an axis, going by how long each one is on the picture: names given to each other, or numbers with a figure too many or too few. */
export function wordsOn(p: Picture, axis: PictureAnswer["bottom"], where: "left" | "under", box: Box, page: Rgb): "mixed" | "size" | null {
  const says = axis.ticks.map((t) => t.says.trim()),
    at = axis.ticks.map((t) => t.at);
  if (says.length < 2) return null;
  const seen = where === "left" ? left(p, at, box.l, page) : under(p, at, box.b, page);
  if (!seen || seen.some((v) => !v)) return null;
  if (!says.every((s) => /^[-−+]?[\d.,]+$/.test(s) && labelNumber(s) !== null)) return mixed(says, seen) ? "mixed" : null;
  // Going by the labels of two figures or more. Every printed face has figures between about 0.75 and 1 as wide as they are high.
  const tall = Math.min(...seen.map((v) => v!.tall)),
    size = says.map((s, k) => seen[k]!.wide / tall / long(s)),
    own = says.map((_, k) => k).filter((k) => says[k] !== "1" && seen[k]!.tall <= tall * 1.12 + 1),
    many = own.filter((k) => long(says[k]!) > 0.6).map((k) => size[k]!),
    few = own.filter((k) => long(says[k]!) <= 0.6).map((k) => size[k]!),
    mid = median(many);
  if (tall < 6 || many.length < 2 || many.some((v) => v < mid / 1.2 || v > mid * 1.2)) return null;
  // Against the labels of one figure on the same axis, which are as high: a "0" as wide as the "10" beside it.
  if (few.length && (median(few) > mid * 1.35 || mid > median(few) * 1.6)) return "size";
  // Print standing on its side is narrower still, and says nothing here.
  return (mid > 0.78 && mid < 0.95) || mid > 1.8 ? "size" : null;
}
