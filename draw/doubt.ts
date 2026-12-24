/**
 * A doubt is said once. "Maybe by chance" over the graph, "Could be chance" on it and "The gap could be chance" under it
 * are one thing said three times. The title says it first, then the line about the test, and the picture only where
 * neither of them does. A sentence that says more than the doubt stays as it was typed: the test, how many there were,
 * how likely it is.
 */
const LUCK = "(?:chance|luck|a fluke|(?:a )?coincidence|noise|random(?= *(?:[.,;:!?]|$)))(?: alone)?", LEAN = "(?:just|only|by|pure|mere|simple|sheer|random|down to|due to|a matter of|no more than|nothing but)", ADVERB = "(?:just|still|well|also|all|only|even|equally|simply|(?!hard|scarce|bare)\\w+ly)", CANT = "(?:can(?:no|['\u2019])t|could(?: not|n['\u2019]t)|cannot)";
const LUCKY = `(?:(?:could|may|might) (?:${ADVERB} )*(?:be|have been|have come|have happened|come|happen|arise) (?:(?:${ADVERB}|${LEAN}|from) )*${LUCK}|(?:maybe|perhaps|possibly|probably) (?:(?:it|that|this|all) (?:is|was|were) )?(?:${LEAN} )*${LUCK}|${LUCK} (?:could|may|might) (?:${ADVERB} )*(?:explain|account for|be behind) (?:all of |most of |much of )?(?:it|this|that|(?:the|this|that) (?:gap|difference|change|result|effect|rise|fall|drop|gain|lead))|${CANT} (?:be )?rul(?:e|ed) out (?:${LEAN} )*${LUCK}|${LUCK} ${CANT} be ruled out)`;
/** The title says in so many words that chance may be all there is in it. One that holds back in other words, "no clear rise", leaves the line about the test its say. */
export const saysChance = (title: string): boolean => new RegExp(`\\b${LUCKY}\\b`, "i").test(title);

/** How a test that settled nothing is put. */
const UNSURE = /\b(?:could|may|might) (?:just |still |well |easily )?be (?:down to |due to |from )?(?:chance|luck)\b|\bnot (?:statistically )?significant\b|can(?:'|\u2019)t rule out (?:chance|luck)/i;
/** The words at the end of the line about the test that say the gap could be chance, or "". */
export const doubtIn = (tested = ""): string => { const end = tested.replace(/^(?:We|I) tested /, "").split(/[;.]\s+/).at(-1)!; return UNSURE.test(end) ? end : ""; };

/** The words for a gap that say nothing of whose it is, and those that say which way it went. */
const ANY = "(?:gap|difference|change|result|effect|finding)s?", WAY = "(?:rise|fall|drop|gain|lead|increase|decrease|improvement|loss|jump|shift|link|dip|saving|advantage)s?";
const ONLY = (gap: string) => new RegExp(`^(?:(?:so|and|but|though|although|yet) )?(?:(?:(?:(?:the|this|that|these|those|a|any|our|its|their|my|both|all) )?((?:[\\w'\u2019%-]+ ){0,4}?)${gap}( (?!could|may|might|can)[\\w'\u2019 -]+?)?|it|this|that|these|they|(?:it|this|that) all|all of (?:it|this|that)|we|i) )?${LUCKY}$`, "i");
/** Small words that say nothing of which gap is meant. */
const SMALL = new Set("the a an in of on at to for from by with between and or is was were are seen found we i our size this that so big small here them they their it its each other both two groups averages".split(" "));
/** Whether a sentence says the title's own doubt again and nothing more. Beside a mark, "this dip" is another matter than a title about a rise. `scale` is what the one scale measures and what it is measured of: "the difference in height" is the same difference. */
export function onlyDoubt(typed: string, title: string, beside = false, scale = ""): boolean {
  const s = typed.trim().replace(/[.!]+$/, "").replace(/\s+/g, " "), m = ONLY(beside ? ANY : `(?:${ANY}|${WAY})`).exec(s); if (!m) return false;
  const low = `${title} ${scale}`.toLowerCase(), more = `${m[1] ?? ""}${m[2] ?? ""}`.toLowerCase().match(/[\p{L}\d][\p{L}\d.%'\u2019-]*/gu) ?? []; return more.every((w) => SMALL.has(w) || new RegExp(`(?<![\\p{L}\\d])${w.slice(0, Math.max(4, w.length - 3)).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "u").test(low));
}
/** The name of a test, or its number: with no verdict beside it, it says nothing to most people. */
const TEST = /\btests?\b|\bp\s?[=<>\u2264\u2265]|\b(?:anova|chi|interval|significan\w*|regression|correlation|permutation|bootstrap\w*)\b/i, COUNTED = /\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dozen|each|every|both|all)\b/i;
/** The line about the test without the parts that only say the title's doubt again, and those parts: "24 pots, 12 a lamp" stays, and "the gap could be chance" waits. Where the line names its test, the doubt is what the test found, and the line stays whole. */
export function once(tested: string, title: string, scale = ""): { line: string; again: string } {
  const whole = { line: tested, again: "" }; if (!saysChance(title)) return whole; const all = tested.split(/((?<=[.!])\s+|;\s+)/), gone: string[] = []; let line = "", last = -2;
  for (let i = 0; i < all.length; i += 2) { const t = all[i]!; if (onlyDoubt(t, title, false, scale)) { gone.push(t.replace(/[.\s]+$/, "")); continue; } line += (last < 0 ? "" : last === i - 2 ? all[i - 1]! : /[.!]$/.test(line) ? " " : /[.!]$/.test(all[i - 2]!) ? ". " : "; ") + t; last = i; }
  return !gone.length || line && (TEST.test(line) || !COUNTED.test(line) && line.split(/\s+/).length < 3) ? whole : { line, again: gone.join(". ") };
}
