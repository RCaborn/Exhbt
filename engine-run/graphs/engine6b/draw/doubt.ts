/**
 * A doubt is said once. "Maybe by chance" over the graph, "Could be chance" on it and "The gap could be chance" under it
 * are one thing said three times. The title says it first, then the line about the test, and the picture only where
 * neither of them does. A sentence that says more than the doubt stays as it was typed: the test, how many there were,
 * how likely it is.
 */
const LUCK = "(?:chance|luck|a fluke|(?:a )?coincidence|noise|random(?= *(?:[.,;:!?]|$)))(?: alone)?",
  LEAN = "(?:just|only|by|pure|mere|simple|sheer|random|down to|due to|a matter of|no more than|nothing but)",
  ADVERB = "(?:just|still|well|also|all|only|even|equally|simply|(?!hard|scarce|bare)\\w+ly)",
  CANT = "(?:can(?:no|['\u2019])t|could(?: not|n['\u2019]t)|cannot)";
const LUCKY = `(?:(?:could|may|might) (?:${ADVERB} )*(?:be|have been|have come|have happened|come|happen|arise) (?:(?:${ADVERB}|${LEAN}|from) )*${LUCK}|(?:maybe|perhaps|possibly|probably) (?:(?:it|that|this|all) (?:is|was|were) )?(?:${LEAN} )*${LUCK}|${LUCK} (?:could|may|might) (?:${ADVERB} )*(?:explain|account for|be behind) (?:all of |most of |much of )?(?:it|this|that|(?:the|this|that) (?:gap|difference|change|result|effect|rise|fall|drop|gain|lead))|${CANT} (?:be )?rul(?:e|ed) out (?:${LEAN} )*${LUCK}|${LUCK} ${CANT} be ruled out)`;
/** The title says in so many words that chance may be all there is in it. One that holds back in other words, "no clear rise", leaves the line about the test its say. */
export const saysChance = (title: string): boolean => new RegExp(`\\b${LUCKY}\\b`, "i").test(title);

/** What a picture says of a gap that could be chance, where its title, its note and the line about the test don't. */
export const CAUTION = "A gap this size could be chance";

/** How a test that settled nothing is put. */
const UNSURE =
  /\b(?:could|may|might) (?:just |still |well |easily )?be (?:down to |due to |from )?(?:chance|luck)\b|\bnot (?:statistically )?significant\b|can(?:'|\u2019)t rule out (?:chance|luck)/i;

/** The words for a gap that say nothing of whose it is, and those that say which way it went. */
const ANY = "(?:gap|difference|change|result|effect|finding)s?",
  WAY = "(?:rise|fall|drop|gain|lead|increase|decrease|improvement|loss|jump|shift|link|dip|saving|advantage)s?";
const ONLY = (gap: string) =>
  new RegExp(
    `^(?:(?:so|and|but|though|although|yet) )?(?:(?:(?:(?:the|this|that|these|those|a|any|our|its|their|my|both|all) )?((?:[\\w'\u2019%-]+ ){0,4}?)${gap}( (?!could|may|might|can)[\\w'\u2019 -]+?)?|it|this|that|these|they|(?:it|this|that) all|all of (?:it|this|that)|we|i) )?${LUCKY}$`,
    "i",
  );
/** Small words that say nothing of which gap is meant. */
const SMALL = new Set(
  "the a an in of on at to for from by with between and or is was were are seen found we i our size this that so big small here them they their it its each other both two groups averages".split(
    " ",
  ),
);
/** Whether a word is the title's own, or the scale's. */
const isTheirs = (w: string, low: string): boolean =>
    SMALL.has(w) || new RegExp(`(?<![\\p{L}\\d])${w.slice(0, Math.max(4, w.length - 3)).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "u").test(low),
  wordsIn = (t: string): string[] => t.toLowerCase().match(/[\p{L}\d][\p{L}\d.%'\u2019-]*/gu) ?? [];
/** "The watering gap could be chance", under a title about light: a doubt about another gap. How large it is, or that it is an average, says nothing of whose it is. */
const WHOSE = new RegExp(
    `\\b(?:the|this|that|these|those|its|their|our|any|a) ((?:[\\w'\u2019%.-]+ ){1,3}?)(?:${ANY}|${WAY})\\b|\\b(?:${ANY}|${WAY}) (?:in|of|for) ((?:(?!could|may|might|can|is|was)[\\w'\u2019-]+ ?){1,3})`,
    "i",
  ),
  SIZES =
    /^(?:[\d.,%]+|averages?|means?|medians?|overall|observed|measured|apparent|main|whole|total|final|slight|little|tiny|same|last|first|clear|real)$/;
const another = (s: string, low: string): boolean => {
  const m = WHOSE.exec(s);
  return !!m && !wordsIn(m[1] ?? m[2] ?? "").every((w) => SIZES.test(w) || isTheirs(w, low));
};
/** The plain ways of saying that there may be nothing in a gap, besides that it could be chance. "Better than chance", "no clear plan", "zero-waste shelves", "a scatter cushion" and "too small to cover" say no such thing. */
const NOTHING = new RegExp(
  [
    `\\bno (?:better|more|bigger|larger|higher|greater|different) (?:than|from) (?:(?:${LEAN}|by) )*${LUCK}\\b`,
    `(?<!\\b(?:not|never|hardly|unlikely|than|nor)\\b[^,;]{0,24}|n['\u2019]t\\b[^,;]{0,24}|\\w)(?:just|only|likely|mostly|down to|due to|by) (?:(?:${LEAN}|to be|by) )*${LUCK}\\b(?! (?:of|to|for)\\b)`,
    `\\b(?:within|inside|lost in|smaller than|no (?:more|bigger|larger) than) (?:(?:the|their|its|our|normal|usual|ordinary|natural|day-to-day|random) )+(?:scatter|noise|margins? of error)\\b(?! cushion)`,
    `\\bno (?:real|clear|significant|reliable|measurable) (?:[\\w'\u2019-]+ ){0,2}?(?:${ANY}|${WAY}|signs?|evidence|trends?|patterns?|winners?|benefits?|boosts?)\\b`,
    "(?:\\bnot|n['\u2019]t) (?:\\w+ly )?(?:a |an )?(?:real|clear(?:ly)?|significant(?:ly)?|distinguishable)\\b(?!(?: \\w+)?,? (?:why|how|which|what|if|whether|who|that|from|where|when)\\b)",
    "\\b(?:can(?:no|['\u2019])t|cannot|hard to|impossible to) (?:be )?(?:tell|told)\\b",
    "\\btoo (?:small|close|few)\\b(?: \\w+){0,2}? to (?:tell|call|say|know|judge|be sure)\\b",
    "\\b(?:intervals?|error bars?|ranges?)\\b[^,;]{0,30}\\b(?:includes?|cross(?:es)?|spans?|contains?|covers?|straddles?|overlap(?:s|ped)?)\\b",
  ].join("|"),
  "i",
);
/** Where a title's second half begins, and what may stand before a doubt that is still about the gap: "but the gap was", "with". */
const HALF = /[;:,.]\s+|\s+(?=(?:but|while|yet|whereas|although|though|(?:with|and|but) no) )/i,
  LINK =
    /^(?:but|yet|though|although|while|whereas|with|has|have|had|been|be|made|makes?|came|comes|out|looks?|looked|seems?|seemed|shows?|showed|gave|gives|still|really|there|overall|lies|falls|fell)$/,
  WHICH = /\b(?:who|whose|which|that|when|where)\b/i;
/**
 * Whether a title, or the note beside a mark, has said already that there may be nothing in the title's own gap. "Basil grew taller, but the leaves showed no clear change" says it of the leaves,
 * and "this dip could be chance" under a title about a rise says it of the dip, so there the picture still says it of the gap.
 */
export function saidAlready(title: string, note = "", scale = ""): boolean {
  if (saysChance(title)) return true;
  const halves = title.split(HALF).filter(Boolean),
    gap = new RegExp(`^(?:${ANY}|${WAY})$`),
    any = new RegExp(`^${ANY}$`);
  const own1 = (s: string, at: number, rest: string, of: RegExp) =>
    !another(s, rest) && !WHICH.test(s.slice(0, at)) && wordsIn(s.slice(0, at)).every((w) => LINK.test(w) || of.test(w) || isTheirs(w, rest));
  if (
    halves.some((h, i) => {
      const m = NOTHING.exec(h);
      return (
        !!m &&
        (halves.length === 1
          ? !WHICH.test(h.slice(0, m.index))
          : own1(
              h,
              m.index,
              halves
                .filter((_, k) => k !== i)
                .join(" ")
                .toLowerCase(),
              gap,
            ))
      );
    })
  )
    return true;
  return note.split(HALF).some((h) => {
    const m = NOTHING.exec(h) ?? new RegExp(`\\b${LUCKY}\\b`, "i").exec(h);
    return !!m && own1(h, m.index, `${title} ${scale}`.toLowerCase(), any);
  });
}
/** The part of the line about the test that says the gap could be chance, wherever in it that stands, or "". With `title` and what the scale is called, only one about the title's own gap. */
export const doubtIn = (tested = "", title = "", scale = ""): string =>
  tested
    .replace(/^(?:We|I) tested /, "")
    .split(/[;.]\s+/)
    .find((s) => (UNSURE.test(s) || saysChance(s)) && !(title && another(s, `${title} ${scale}`.toLowerCase()))) ?? "";
/** Whether a sentence says the title's own doubt again and nothing more. Beside a mark, "this dip" is another matter than a title about a rise. `scale` is what the one scale measures and what it is measured of: "the difference in height" is the same difference. */
export function onlyDoubt(typed: string, title: string, beside = false, scale = ""): boolean {
  const s = typed
      .trim()
      .replace(/[.!]+$/, "")
      .replace(/\s+/g, " "),
    m = ONLY(beside ? ANY : `(?:${ANY}|${WAY})`).exec(s);
  if (!m) return false;
  const low = `${title} ${scale}`.toLowerCase();
  return wordsIn(`${m[1] ?? ""}${m[2] ?? ""}`).every((w) => isTheirs(w, low));
}
/** The name of a test, or its number: with no verdict beside it, it says nothing to most people. */
const TEST = /\btests?\b|\bp\s?[=<>\u2264\u2265]|\b(?:anova|chi|interval|significan\w*|regression|correlation|permutation|bootstrap\w*)\b/i,
  COUNTED = /\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dozen|each|every|both|all)\b/i;
/** The line about the test without the parts that only say the title's doubt again, and those parts: "24 pots, 12 a lamp" stays, and "the gap could be chance" waits. Where the line names its test, the doubt is what the test found, and the line stays whole. */
export function once(tested: string, title: string, scale = ""): { line: string; again: string } {
  const whole = { line: tested, again: "" };
  if (!saysChance(title)) return whole;
  const all = tested.split(/((?<=[.!])\s+|;\s+)/),
    gone: string[] = [];
  let line = "",
    last = -2;
  for (let i = 0; i < all.length; i += 2) {
    const t = all[i]!;
    if (onlyDoubt(t, title, false, scale)) {
      gone.push(t.replace(/[.\s]+$/, ""));
      continue;
    }
    line += (last < 0 ? "" : last === i - 2 ? all[i - 1]! : /[.!]$/.test(line) ? " " : /[.!]$/.test(all[i - 2]!) ? ". " : "; ") + t;
    last = i;
  }
  return !gone.length || (line && (TEST.test(line) || (!COUNTED.test(line) && line.split(/\s+/).length < 3)))
    ? whole
    : { line, again: gone.join(". ") };
}
