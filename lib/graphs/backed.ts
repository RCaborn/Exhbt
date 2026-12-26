import { sameWord, wordsOf, type Word } from "./alike";
import { LONG_UNIT } from "@/components/graphs/draw/scene";
import { isUnit, normaliseUnit, squash, unitFactor } from "./num";
import { written, type Written } from "./written";

/**
 * Where a write-up says a number that a graph's words give. The same digits are no proof of it: "Ten people lasted longer" doesn't bear out "10 seconds", nor "every
 * 20 s" a temperature of 20 °C. The unit has to be there too: on the number, at the end of its list ("0, 20, 35 and 70%"), on another number of its sentence
 * ("1,887 ppm, and never past 907") or at the head of its table. Of several such places the one whose sentence is closest to the graph's own words is the proof, and
 * that sentence is what the student is shown.
 */

/** "14 minutes" and a scale in "min" are one unit. */
const unitKey = (u: string): string => {
  const n = normaliseUnit(u),
    l = n.toLowerCase().replace(/s$/, "");
  return Object.keys(LONG_UNIT).find((k) => LONG_UNIT[k]!.replace(/s$/, "") === l) ?? n;
};
export const unitsAgree = (said?: string, own?: string): boolean => {
  if (!said) return own !== "%";
  if (!own) return said !== "%" && !/^[£$€]/.test(said);
  // "840 degrees" of a column in °C.
  if (normaliseUnit(said) === "\u00b0" && /^\u00b0/.test(normaliseUnit(own))) return true;
  return unitKey(said) === unitKey(own) || unitFactor(said, own) === 1 /* "61.6 minutes" of a column in min */;
};
/** The same, of a unit read in words: "per cent", "T / C". */
const isIn = (u: string, read: string): boolean =>
  !!read && (unitsAgree(u, /^per ?cent(?:age)?$/i.test(read) ? "%" : read) || (read === "C" && normaliseUnit(u) === "\u00b0C"));

/** The most letters of a write-up that are kept on either side of a number. */
const ROUND = 110;
/** The sentence a number stands in, or the row of its table. */
function round(text: string, at: number, end: number): [number, number] {
  const line = text.lastIndexOf("\n", at - 1) + 1,
    next = text.indexOf("\n", end),
    stop = next < 0 ? text.length : next,
    // "2.5 m." ends a sentence before a capital, and "approx. 3" doesn't.
    ends = [...text.slice(line, stop).matchAll(/[.!?][\u201d\u2019"')\]]*\s+(?=[\p{Lu}\u201c\u2018"'(])/gu)].map((m) => line + m.index + m[0].length);
  return [Math.max(line, ...ends.filter((k) => k <= at)), Math.min(stop, ...ends.filter((k) => k >= end))];
}
/** What the write-up says round a number, for the student to know it by. A long sentence is cut between two words, and says so with an ellipsis. */
export function quoted(text: string, at: number, end: number): string {
  let [a, b] = round(text, at, end);
  const early = at - a > ROUND,
    late = b - end > ROUND;
  if (early) a = text.slice(0, at).search(new RegExp(`(?<=\\s)\\S[^\\n]{0,${ROUND}}$`)) >>> 0;
  if (late) b = end + (/^[^\n]*(?=\s)/.exec(text.slice(end, end + ROUND))?.[0].length ?? 0);
  return `${early ? "\u2026 " : ""}${squash(text.slice(a, b))}${late ? " \u2026" : ""}`;
}

/** The write-up's numbers, read once for all the words of a graph. */
let last: { text: string; all: Written[] } = { text: "", all: [] };
const numbersOf = (text: string): Written[] => (last.text === text ? last : (last = { text, all: written(text) })).all;

/** The unit right after a number, however it is written: "ten seconds", "40.1 C", "7 percentage points", "20 square metre plots". */
const after = (text: string, q: Written): string =>
  (
    /^[\s\u00a0-]?(per ?cent(?:age)?\b|(?:square|cubic) \p{L}+|[\p{L}\u00b0\u00b5\u03bc]+(?:\/[\p{L}\d]+)?)/iu.exec(
      text.slice(q.end, q.end + 30),
    )?.[1] ?? ""
  ).replace(
    /^(square|cubic) (kilo|centi|milli)?met(?:re|er)s?$/i,
    (_, by: string, k?: string) => `${k?.[0]!.toLowerCase() ?? ""}m${/^s/i.test(by) ? 2 : 3}`,
  );
/** What joins the numbers of a list, a range or a comparison. */
const JOINED = /^\s*(?:[,;/&\u2013\u2014-]|,?\s*(?:and|or|to|then|against|versus|vs\.?|compared (?:with|to)))\s*$/i;
/** Whether the number's own list says the unit once for all of it. */
function inList(text: string, all: readonly Written[], i: number, u: string): boolean {
  for (const way of [1, -1])
    for (let k = i; ; k += way) {
      const [a, b] = way > 0 ? [all[k], all[k + 1]] : [all[k - 1], all[k]],
        q = all[k + way];
      if (!a || !b || !q || !JOINED.test(text.slice(a.end, b.at))) break;
      const word = after(text, q);
      if (q.unit || isUnit(word) || isIn(u, word)) {
        if (isIn(u, q.unit ?? word)) return true;
        break;
      }
    }
  return false;
}
/** A number that something else follows counts it ("9 on a stretcher", "six March weddings", "7 of 613"), and one after a name is its number ("n = 12", "Figure 1"). */
const ENDS = /^\s*(?:$|[.,;:)\]]|(?:and|but|or|while|than|when|after|before|until|which|with)\b)/i,
  NAMED = /(?:(?<!\p{L})(?:n|p|r|t|f|df|no|number|figure|fig|table|section|site|day|week|year|group|trial|part|question|step|stage)\.?|[=(])\s*$/iu;
function inSentence(text: string, all: readonly Written[], q: Written, u: string): boolean {
  if (u === "%" || !/\d/.test(q.text) || !ENDS.test(text.slice(q.end)) || NAMED.test(text.slice(Math.max(0, q.at - 24), q.at))) return false;
  const [a, b] = round(text, q.at, q.end);
  return all.some((x) => x !== q && x.at >= a && x.end <= b && !!x.unit && unitsAgree(u, x.unit));
}
/** Whether the number is a cell of a table whose head, or whose caption, says the unit. */
function underHead(text: string, q: Written, u: string): boolean {
  const from = text.lastIndexOf("\n", q.at - 1) + 1,
    next = text.indexOf("\n", q.end),
    line = text.slice(from, next < 0 ? text.length : next),
    cells = /[|\t]/.test(line) || (line.match(/\d+(?:[.,]\d+)*/g)?.length ?? 0) > (/\p{L}/u.test(line) ? 1 : 0);
  if (!cells || (line.match(/\p{L}/gu)?.length ?? 0) > 60) return false;
  let top = from;
  for (let k = 0; k < 90 && top > 0; k++) {
    const up = text.lastIndexOf("\n", top - 2) + 1;
    if (!text.slice(up, top).trim()) break;
    top = up;
  }
  const above = text.slice(0, top).trimEnd(),
    caption = above.slice(above.lastIndexOf("\n") + 1);
  return (
    `${caption.length < 300 ? caption : ""}\n${text.slice(top, from)}`.match(
      /[£$€%]|per ?cent(?:age)?\b|[\p{L}\u00b0\u00b5\u03bc]+(?:\/[\p{L}\d]+)?/giu,
    ) ?? []
  ).some((t) => isIn(u, t) || (u === "%" && /^(?:share|proportion)$/i.test(t)));
}

/** What stands before a number that is no share: a chance, a correlation, a spread. */
const NO_SHARE =
  /(?<!\p{L})(?:p|r|r2|r\u00b2|rho|\u03c1|alpha|\u03b1|kappa|\u03ba|d|g|f|t|z|sd|se|correlation|coefficient|significance|probability)(?:[- ]?values?)?\s*(?:=|<|>|\u2264|\u2265|:|of|is|was|at)?\s*[-\u2212]?$/iu;
/** "78%" is the write-up's 77.9% said shorter, and "17%" its 17.4%. Under ten a rounding that moves it by more than two parts in a hundred is another number. */
const shorter = (q: Written, w: Written): boolean =>
  q.dp > w.dp &&
  Math.abs(Number(Math.abs(q.v).toFixed(w.dp)) - Math.abs(w.v)) < 1e-9 &&
  Math.abs(Math.abs(q.v) - Math.abs(w.v)) <= (Math.abs(w.v) >= 10 ? 0.05 : 0.02) * Math.abs(q.v);
/** "84% of planned work" is the write-up's "SPI = 0.84". A chance of 0.84 is no share of anything, and neither is a bare 0.800 among the cells of a table: a word has to stand before it. */
const inHundredths = (q: Written, w: Written, text: string): boolean =>
  w.unit === "%" &&
  !q.unit &&
  q.dp > 1 &&
  Math.abs(q.v) < 2 &&
  Math.abs(100 * Math.abs(q.v) - Math.abs(w.v)) <= 0.5 * 10 ** -w.dp + 1e-9 &&
  /\p{L}[^\d\n]{0,14}$/u.test(text.slice(Math.max(0, q.at - 40), q.at)) &&
  !NO_SHARE.test(text.slice(0, q.at));

/**
 * Whether a sentence gives this number, as `backed` reads one: as it stands, said shorter ("43%" of its 43.2%) or in hundredths ("84%" of its 0.84). Its unit isn't
 * asked for, because a table's is in the head and the sentence is one row. Whoever checks a stored graph asks this, so that no proof found here is refused there.
 */
export const bears = (sentence: string, w: Written): boolean =>
  written(sentence).some(
    (q) => Math.abs(Math.abs(q.v) - Math.abs(w.v)) <= 1e-9 * Math.max(1, Math.abs(w.v)) || shorter(q, w) || inHundredths(q, w, sentence),
  );

const content = (s: string): Word[] => wordsOf(s).filter((w) => !w.small && w.n === undefined);

/** Where the write-up gives the number `w` of `words`, or undefined where it doesn't. `only` narrows the places that will do. */
export function backed(w: Written, words: string, text: string, only: (q: Written) => boolean = () => true): Written | undefined {
  const all = numbersOf(text),
    u = w.unit,
    mine = content(words);
  let best: { q: Written; score: number } | undefined;
  for (const [i, q] of all.entries()) {
    const exact = Math.abs(Math.abs(q.v) - Math.abs(w.v)) < 1e-9;
    if (!(exact || shorter(q, w) || inHundredths(q, w, text)) || !only(q)) continue;
    const word = after(text, q),
      own = q.unit ?? (isUnit(word) || (u && isIn(u, word)) ? word : undefined),
      sure = !u
        ? own === "%" || (!exact && own)
          ? 0
          : own || !/\d/.test(q.text)
            ? 1
            : 2
        : own
          ? isIn(u, own)
            ? 2
            : 0
          : inHundredths(q, w, text) || inList(text, all, i, u) || inSentence(text, all, q, u) || underHead(text, q, u)
            ? 1
            : 0;
    if (!sure) continue;
    const [a, b] = round(text, q.at, q.end),
      near = content(text.slice(Math.max(a, q.at - ROUND), Math.min(b, q.end + ROUND))),
      score = mine.filter((x) => near.some((y) => x.w === y.w || sameWord(x, y) >= 0.8)).length + sure + (exact ? 0.5 : 0);
    if (!best || score > best.score) best = { q, score };
  }
  // "Over-55s" are people of 55, and no 55 seconds.
  if (!best && u === "s" && /\ds$/.test(words.slice(w.at, w.end))) return backed({ ...w, unit: undefined }, words, text, only);
  return best?.q;
}
