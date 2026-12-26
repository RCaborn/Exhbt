/** What a small raised figure says beside its word: the power of "cm³", the star of "0.05*". Used on the pages of a PDF and on the tables of a Word file. */
const HIGH: Record<string, string> = { "-": "\u207b", "\u2212": "\u207b", "\u2013": "\u207b", "+": "\u207a" };
"0123456789".split("").forEach((d, i) => (HIGH[d] = "\u2070\u00b9\u00b2\u00b3\u2074\u2075\u2076\u2077\u2078\u2079"[i]!));
export const RING = /^[o\u00b0\u00ba\u25e6\u2218]$/;
/** A small raised piece after a word: a power, a star, or the letter of a note under the table. Null when it is a note's number, which would read as a digit more. */
export function raised(base: string, s: string): string | null {
  if (/^[*\u2020\u2021\u00a7]+$/.test(s)) return s;
  if (RING.test(s)) return "\u00b0";
  if (/^(?:[-+\u2212\u2013]?\d*|\d{1,2}[-+\u2212\u2013])$/.test(s)) {
    if (/\d$/.test(base) && !/(?:^|[^\d.])10$/.test(base) && !(/[A-Za-z)\]]\d{1,2}$/.test(base) && /[-+\u2212\u2013]$/.test(s))) return null;
    return [...s].map((c) => HIGH[c] ?? c).join("");
  }
  if (/^(?:st|nd|rd|th|TM|\u00ae|\u2122)$/.test(s)) return s;
  return /[\d)]$/.test(base) ? ` ${s}` : s.length > 2 ? ` ${s}` : /^[a-z]$/i.test(s) ? ` ${s}` : s;
}
