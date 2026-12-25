import { EACH, ONLY, SMALL, type Rows } from "./planets";

/**
 * "Could it be luck?" (decision 0060). If neither filter were better, chance would say which of them got a star's extra
 * planets. So a coin is tossed for every star, the extra planets are counted again, and that is done a thousand times.
 * Planets round one star share its noise, so they go together. The seed is fixed: everybody sees the same thousand tries,
 * and the words on the page are true of them.
 */
export const TRIES = 1000;
const SEED = 2026;
/** How many tries are shown one at a time, with the side each star fell on. */
export const SLOWLY = 3;

/** How many small planets only the per-star filter found round each star. */
export function extrasOf({ size, found }: Rows): Uint8Array {
  const each = new Uint8Array(size.length / EACH);
  found.forEach((f, i) => f === ONLY && size[i]! < SMALL && each[(i / EACH) | 0]!++);
  return each;
}

export type Tries = { /** What the per-star filter came out ahead by, in each try. */ ahead: Int16Array; /** 1 where a star went to the per-star filter and -1 where it went to the usual one, for the first few tries. */ sides: Int8Array[] };

export function toss(extras: Uint8Array): Tries {
  // Mulberry32: the same tosses in every browser, which Math.random isn't.
  let s = SEED;
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };
  const ahead = new Int16Array(TRIES), sides: Int8Array[] = [];
  for (let k = 0; k < TRIES; k++) {
    const side = new Int8Array(extras.length);
    for (let i = 0; i < extras.length; i++) {
      side[i] = next() < 2 ** 31 ? -1 : 1;
      ahead[k]! += side[i]! * extras[i]!;
    }
    if (k < SLOWLY) sides.push(side);
  }
  return { ahead, sides };
}

/** The strip the tries pile up on: from and to, in extra planets, and how wide a pile is. Every try is an even number, so a pile of an odd width would take two of them in one place and three in the next. */
export const STRIP = { from: -116, to: 580, pile: 6 } as const;
/** How far along the strip a number is, in per cent. */
export const along = (v: number) => ((v - STRIP.from) / (STRIP.to - STRIP.from)) * 100;
/** Which pile a try goes on: the number in the middle of it. */
export const pileOf = (v: number) => Math.round(v / STRIP.pile) * STRIP.pile;

/** The most the per-star filter got from luck in any of them, for the server, which tosses nothing. */
export const BEST = 70;
/** What is said under the graph while the first few tries are on it, and at no other time. */
export const RINGS = "A small planet turns into a ring when its star’s coin goes to the usual filter.";
/** What is said of a try as it falls. */
export const tryWords = (k: number, ahead: number) => `Try ${k + 1}: ${ahead === 0 ? "both filters get the same." : `${Math.abs(ahead)} more for the ${ahead > 0 ? "per-star" : "usual"} filter.`}`;
export const lastWords = (best: number, real: number) => `In ${TRIES.toLocaleString("en-GB")} tries, luck never gave the per-star filter more than ${best} extra planets. The real search gave it ${real}.`;
