/**
 * A number and its unit stay on one line: "3.58 m", "24 h", "5 °C". A heading that ended a line at "3.58" and began the next with
 * "m" read as two things. A short word such as "of" or "to" is no unit, so a line may end before it.
 */
const SIZE = /(\d) (?=(?:[b-df-hj-np-tv-xz]{1,3}[²³]?|min|am|pm|°[cf])(?![\p{L}\p{N}]))/giu;

/** The words with that space made one a line can't end at. */
export const tied = (words: string): string => words.replace(SIZE, "$1\u00a0");
/** The same words as they were. */
export const loose = (words: string): string => words.replaceAll("\u00a0", " ");
