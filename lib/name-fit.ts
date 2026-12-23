import type { NewThemeId } from "./portfolio-themes-new-types";
import { LETTERS, LETTER_WIDTHS } from "./name-widths";

/*
 * Fits a person's name to a page in a new theme (decision 0047), from the real widths of the heading face's letters
 * (lib/name-widths.ts). It runs where the page is made, so the name arrives at its size: no script fits it afterwards
 * and nothing moves. What it returns are lengths in ems, and the page's own CSS turns them into a size for the width it
 * has (components/portfolio/themes/home-css.ts). Pure.
 */

const WIDTH: Partial<Record<NewThemeId, Map<string, number>>> = {};
const widths = (look: NewThemeId) =>
  (WIDTH[look] ??= new Map([...LETTERS].map((c, i) => [c, parseInt(LETTER_WIDTHS[look].slice(i * 2, i * 2 + 2), 36) / 100])));

/** A letter the heading face doesn't hold is drawn in the reader's own font, so its width is a safe guess. */
function guess(c: string): number {
  // \p{Co}: an accent the link's picture has placed by hand (lib/og/card.tsx).
  if (/[\p{M}\p{Co}\u200d]/u.test(c)) return 0;
  if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]|\p{Extended_Pictographic}/u.test(c)) return 1.02;
  return /\p{Lu}/u.test(c) ? 0.82 : 0.68;
}

/** How long some words run in a theme's heading face, in ems. `tracking` is the theme's letter spacing, in ems. */
export function runs(look: NewThemeId, words: string, tracking = 0): number {
  const w = widths(look);
  let sum = 0;
  let n = 0;
  // An accent sits on its letter and adds nothing; Ø, Ł and the like are as wide as the letter they look like.
  for (const c of words.normalize("NFD").replace(/[ØøŁłĐđðÞþßÆæŒœı]/g, (x) => LOOKALIKE[x] ?? x)) {
    const own = w.get(c) ?? guess(c);
    sum += own;
    if (own) n++;
  }
  return sum + n * tracking;
}
const LOOKALIKE: Record<string, string> = { Ø: "O", ø: "o", Ł: "L", ł: "l", Đ: "D", đ: "d", ð: "o", Þ: "P", þ: "p", ß: "n", Æ: "AE", æ: "ae", Œ: "OE", œ: "oe", ı: "i" };

/** Whether every letter is one the heading faces hold (Latin, with its accents). Other scripts need more line and no tracking. */
export const isLatin = (name: string) => !/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}\p{Co}]/u.test(name);

const wordsOf = (name: string) => name.trim().split(/\s+/).filter(Boolean);

const SHY = "\u00AD";
/** Past this many ems a word would print as small as the line under it, on a phone. */
const LONG = 10.5;
const VOWEL = /[aeiouyàâäáåæèéêëìíîïòóôöøùúûü]/i;

/**
 * A name with a soft hyphen in any word too long for one line at a name's size: near the middle, where one syllable
 * ends on a consonant and the next begins on one. The hyphen shows only where the page does break the word.
 */
export function hyphenated(look: NewThemeId, name: string, tracking: number): string {
  const cut = (word: string): string => {
    if (!isLatin(word) || runs(look, word, tracking) <= LONG) return word;
    const c = [...word];
    const places = c.flatMap((_, i) => (i > 2 && i < c.length - 2 && !VOWEL.test(c[i - 1]!) && !VOWEL.test(c[i]!) && VOWEL.test(c[i + 1]!) ? [i] : []));
    const middle = c.length / 2;
    const at = places.sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle))[0] ?? Math.round(middle);
    return cut(c.slice(0, at).join("")) + SHY + cut(c.slice(at).join(""));
  };
  return name.split(/(?<=[\s-])/).map(cut).join("");
}

/**
 * Seven of the eight: the name keeps its size, and comes down until it fits. How long it is on one line (`all`), the
 * longest line of its best break into two, or three for a name too long for two (`two`), and its longest word (`longest`).
 */
export function nameRun(look: NewThemeId, name: string, tracking: number): { all: number; two: number; longest: number } {
  const words = wordsOf(name).join(" ");
  // A line that ends inside a word ends with the hyphen.
  const run = (s: string) => Math.max(0.3, runs(look, s.trim().replace(/\u00AD$/, "-").replaceAll(SHY, ""), tracking));
  const all = run(words);
  const breaks = [...words.matchAll(/[ \u00AD]|-(?=\S)/g)].map((m) => m.index + 1);
  const best = (from: number, lines: number): number =>
    Math.min(run(words.slice(from)), ...(lines > 1 ? breaks.filter((at) => at > from).map((at) => Math.max(run(words.slice(from, at)), best(at, lines - 1))) : []));
  const two = best(0, 2);
  return { all, longest: Math.max(...words.split(/ |(?<=[-\u00AD])/).map(run)), two: two > 9 ? best(0, 3) : two };
}

export type WallName = {
  /** The words on each line. */
  lines: string[];
  /** The longest line and the shortest, in ems. */
  longest: number;
  shortest: number;
  /** Which line is the shortest, from 0: the round picture takes the space it leaves. */
  short: number;
  /** The line height, and the room under the last line for the tails of g, j, p, q and y. */
  leading: number;
  tail: number;
  /** The largest it may be, in px. */
  cap: number;
  /** Whether the round picture fits beside the shortest line; above the name if not. */
  beside: boolean;
};

/** Gallery's wall, at the two widths it is planned for: the text's width, the largest letters, how tall the name may stand, the least room a picture needs and the most it takes. */
const WALL = {
  phone: { width: 350, cap: 200, tall: 330, gap: 14, picture: 72, largest: 132 },
  wide: { width: 1120, cap: 300, tall: 400, gap: 34, picture: 110, largest: 250 },
} as const;
const TIGHT = 0.78;
/** Hangs below its line: a tail, a comma, or a mark under the letter (ọ, ş, ę). */
const hangs = (s: string) => /[gjpqyQ,]|[\u0323-\u0331]/.test(s.normalize("NFD"));
/** Whether a line has an accented capital in it (É), which stands above the line's own box. */
export const hatted = (line: string) => /\p{Lu}[\u0316-\u0331]*[\u0300-\u0315]/u.test(line.normalize("NFD"));
/** Stands above a capital's height: that, a ring (å), or two accents on one letter (ễ). */
const stands = (s: string) => hatted(s) || /\u030a|[\u0300-\u0315]{2}/.test(s.normalize("NFD"));

/** Gallery: every way of breaking the name into one, two or three lines, keeping the one that prints largest and leaves the picture its space. */
export function wallName(look: NewThemeId, name: string, tracking: number, at: keyof typeof WALL): WallName {
  const W = WALL[at];
  const words = wordsOf(name).length ? wordsOf(name) : ["?"];
  const latin = isLatin(name);
  let best: WallName | null = null;
  let top = 0;
  // One bit for each gap between words: a new line there or not. Past eight words the rest stay on the last line.
  const gaps = Math.min(7, words.length - 1);
  for (let mask = 0; mask < 1 << gaps; mask++) {
    const lines = [words[0]!];
    for (let i = 1; i < words.length; i++) {
      if ((mask >> (i - 1)) & 1) lines.push(words[i]!);
      else lines[lines.length - 1] += ` ${words[i]}`;
    }
    // An initial stays with the word beside it.
    if (lines.length > 3 || (lines.length > 1 && lines.some((l) => [...l.replace(".", "")].length === 1))) continue;
    const length = lines.map((l) => Math.max(0.3, runs(look, l, tracking)));
    const longest = Math.max(...length);
    const shortest = Math.min(...length);
    const leading = leadingOf(lines, latin);
    const cap = Math.min(W.cap, W.tall / (lines.length * TIGHT));
    const size = Math.min((W.width * 0.985) / longest, cap);
    const free = W.width - shortest * size - W.gap;
    const short = length.indexOf(shortest);
    const beside = Math.min(free, size * leading) >= W.picture && !(short > 0 && tailOver(look, lines[short - 1]!, tracking, size, W.width - Math.min(free, size * leading, W.largest)));
    const score = size * Math.sqrt(lines.length) * (beside ? 1.25 : 1);
    if (best && score <= top) continue;
    top = score;
    const last = lines.at(-1)!;
    best = { lines, longest, shortest, short, leading, tail: hangs(last) ? (leading > TIGHT ? 0.1 : 0.17) : 0, cap: Math.round(cap), beside };
  }
  return best!;
}

/** Whether a tail on the line above (the g of "cummings") would hang over a picture that starts at `from`. */
function tailOver(look: NewThemeId, above: string, tracking: number, size: number, from: number): boolean {
  return [...above].some((c, i) => hangs(c) && runs(look, above.slice(0, i + 1), tracking) * size > from);
}

/** Lines sit close, and open up where a tail or an accent would meet the line beside it. */
export function leadingOf(lines: string[], latin: boolean): number {
  if (!latin) return 1.15;
  if (lines.length === 1) return TIGHT;
  const tails = lines.slice(0, -1).some(hangs);
  const hats = lines.slice(1).some(stands);
  return tails && hats ? 1.2 : hats ? 1 : tails ? 0.93 : TIGHT;
}

/** Whether two lines of a name could meet, wherever it breaks: a word that hangs, then one that stands. */
export const crowded = (name: string) => wordsOf(name).some((word, i, all) => hangs(word) && all.slice(i + 1).some(stands));
