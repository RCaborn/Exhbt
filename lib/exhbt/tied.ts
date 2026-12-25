/**
 * A number and its unit stay on one line: "3.58 m", "24 h", "5 °C". A heading that ended a line at "3.58" and began the next with
 * "m" read as two things. A short word such as "of" or "to" is no unit, so a line may end before it. So do the two ends of a
 * range, "1600-43": a browser ends a line after its hyphen, and a sign that takes no room (U+2060) forbids it.
 */
const SIZE = /(\d) (?=(?:[b-df-hj-np-tv-xz]{1,3}[²³]?|min|am|pm|°[cf])(?![\p{L}\p{N}]))/giu;
const RANGE = /(?<=\d)[-\u2013](?=\d)/g;

/** The words with those places made ones a line can't end at. */
export const tied = (words: string): string => words.replace(SIZE, "$1\u00a0").replace(RANGE, "$&\u2060");
/** A sentence, kept whole in the same places, with "rs = -0.99" and "p about 0.1" in one piece too. */
export const tiedWords = (words: string): string =>
  tied(words)
    .replace(/ ([=<>\u2248\u2264\u2265]) (?=[-\u2212]?[.\d])/g, "\u00a0$1\u00a0")
    .replace(/\b(p) (?=(?:about|around|under|below|over|above|just|less|more)\b)/gi, "$1\u00a0");
/** The same for words with bold or a link in them. */
export const tiedRuns = <R extends { t: string }>(runs: readonly R[]): R[] => runs.map((r) => ({ ...r, t: tiedWords(r.t) }));
/** The same words as they were. */
export const loose = (words: string): string => words.replaceAll("\u00a0", " ").replaceAll("\u2060", "");
