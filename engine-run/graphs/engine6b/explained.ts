/** The write-up's own few words for a term of its trade, said once on the graph beside the line that is called by it. */

const LETTERS = /\s*\(([A-Z][A-Za-z]{0,5})\)\s*$/,
  OPENS = /^(?:the|a|an|how|what|when|where|which is|that is|i\.e\.,?|money|time|people|everyone|anything|everything)\b/i,
  esc = (q: string) => q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  words = (q: string): string[] => q.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** A few words with a verb or a noun of their own, and no number, no address and no second thought. */
const fits = (q: string): string | null => {
  const t = q
      .trim()
      .replace(/^(?:which is|that is|i\.e\.,?)\s+/i, "")
      .replace(/\s+/g, " "),
    n = words(t).length;
  return OPENS.test(q.trim()) &&
    n >= 3 &&
    n <= 12 &&
    // "Orders (the shop was shut in May)" is a remark on them, and "(when the port was closed)" a date. What a thing is has no past tense.
    !/\b(?:was|were|had|did|has|have|been)\b/i.test(t) &&
    (!/^(?:people|everyone|anything|everything)\b/i.test(t) || /^\p{L}+ (?:who|that|in|on|of)\b/iu.test(t)) &&
    !/[\d;:"{}<>|=]|https?|\b(?:see|figure|table|appendix|section|above|below|shown|column|I|we|my|our)\b/.test(t)
    ? t
    : null;
};

/**
 * What the text says a name means: "yield strength (the pull at which it stays bent)", "gross margin (GM, what is left after paying for the goods)" or "Dwell
 * time is how long a bus stands at a stop." Null where it says nothing, and where what it says is only the name again.
 */
export function explains(text: string, name: string): string | null {
  const own = name.replace(LETTERS, "").trim(),
    short = LETTERS.exec(name)?.[1];
  // "Group B" and "Year 7" are labels. A term is a word or two of a trade, or stands with its letters.
  if (own.length < 4 || /\d/.test(own) || /^(?:group|class|team|site|batch|sample|day|week|year)\b/i.test(own) || words(own).length > 5) return null;
  const T = text.replace(/[*_`]/g, "").replace(/\s+/g, " "),
    at = `(?<![\\p{L}\\p{N}])${esc(own).replace(/ /g, "[ -]")}`,
    abbr = short ? `(?:${esc(short)}(?:,|:|;| is| means)? )?` : "(?:[A-Z][A-Za-z]{1,5}(?:,|:|;) )?",
    tries = [
      new RegExp(`${at} \\(${abbr}([^()]{8,90})\\)`, "giu"),
      new RegExp(
        `${at}(?: \\([^()]{1,8}\\))?,? (?:is|means|which is|which means) (?=(?:the|how|what|when|where)\\b)([^.;,()]{8,90})(?=[.;,])`,
        "giu",
      ),
    ];
  for (const re of tries)
    for (const m of T.matchAll(re)) {
      const t = fits(m[1]!);
      if (t && !(re === tries[0] && /^(?:when|where)\b/i.test(t)) && !words(t).every((w) => w.length < 4 || words(own).includes(w))) return t;
    }
  return null;
}
/** "Net sales are what is left": a name in the plural has a verb to match. */
const VERB = (own: string) => (/(?<![suica]|ie)s$/i.test(own) && !/(?:ics|less|news)$/i.test(own) ? "are" : "is");
/** "Earned value is the budgeted cost of the work done." */
export const explained = (name: string, means: string): string => {
  const own = name.replace(LETTERS, "").trim();
  return `${own.charAt(0).toUpperCase()}${own.slice(1)} ${VERB(own)} ${means}.`;
};
