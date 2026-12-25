/**
 * Titles that are true of any numbers at all: what was done ("We measured four sails"), or only that things differ ("The rooms had different numbers of visitors").
 * A reader learns nothing from them, so the picture takes the title code can write from its marks. A title that goes on to say what came of it is left alone.
 */
const DONE =
    /^(?:we|i|our (?:class|group|team|project|study)|this (?:project|study|survey|graph|chart)|the (?:study|survey|project|graph|chart)) (?:have |has |had )?(?:measured|counted|tested|recorded|surveyed|weighed|timed|compared|studied|looked at|collected|sampled|interviewed|asked|logged|tracked|monitored|analy[sz]ed|investigated|examined|compares?|looks at|measures?)\b/i,
  /* "The survey shows support for a tram" has a finding in it, and "The survey shows support by age" is only what is on the page. */ SHOWS =
    /^(?:this|our|the) (?:project|study|survey|graph|chart|data|results?) (?:shows?|showed) (?!(?:a|an|clear|strong|weak|little|no|more|less|most) )(?:(?:the )?(?:results?|data|numbers?|levels?|values?|readings?|figures?|how|what)\b|[^,;:]*\b(?:by|per|for (?:each|every)|across|over time|at (?:each|every))\b)/i,
  MEASURE =
    "(?:numbers?|amounts?|levels?|values?|results?|scores?|rates?|sizes?|heights?|weights?|lengths?|widths?|times?|yields?|strengths?|temperatures?|speeds?|prices?|costs?|averages?|totals?|shares?|counts?|readings?|figures?|outcomes?)",
  /* Which way it went is what a reader wants to know. */ WAY =
    /^there (?:was|were|is|are) (?:an? |some |clear |big |large |small |significant )*differences? (?:between|in|among|across)\b[^,;:]*$|^(?:the )?(?:effects?|impact|influence|comparison|results?|analysis|relationship) (?:of|between)\b[^,;:]*$/i,
  DIFFER = new RegExp(
    `^(?:[^,;:]+ )?(?:(?:differs?|differed|var(?:y|ies|ied)|fluctuated)(?: (?:from|between|across|by|among|over|with|in|a lot|greatly|widely|slightly)\\b[^,;:]*)?|(?:were|was|are|is) (?:all |very |quite )?(?:different|various|varied)\\b[^,;:]*|(?:had|have|has|got|gave|took|used|made|showed|show) (?:an? |all |very |quite |some )*(?:different|various|varied|varying|range of|variety of) ${MEASURE}\\b[^,;:]*)$`,
    "i",
  ),
  /* What came of it, in the same sentence: a comparison, a change, a result or a second half. */ FOUND =
    /[,;:]|\b(?:and|but|while|yet|because|so|than|most|least|more|less|fewer|only|never|always|twice|half|doubled|tripled|\w+fold|no|not|none|every|found|that|who|which|when|until|after|before|beyond|below|above|over \d|under \d)\b|\b(?:rose|fell|grew|dropped|beat|won|lost|peaked|\w{3,}er than|\w{4,}est)\b|\d\s?%|\b(?:a |the )?factor of\b|[£$€]\s?\d|\bfrom -?\d[^,;:]* to -?\d|\b(?:rising|falling|growing|shrinking|widening|narrowing|declining|warming|cooling|thinning)\b/i,
  /** A verb of its own: a heading has none. */ VERB =
    /\b(?:was|were|is|are|had|has|have|did|does|came|went|made|led|kept|held|lay|stood|ran|took|gave|got|hit|cut|met|set|\w{3,}ed)\b/i;
export function noFinding(title: string): string | null {
  const t = title
    .replace(/[.!]+$/, "")
    .replace(/\s+/g, " ")
    .trim();
  if (SHOWS.test(t) && !FOUND.test(t.replace(SHOWS, ""))) return "it says what is on the graph and not what came of it";
  if (/^there/i.test(t) ? WAY.test(t) && !FOUND.test(t) : WAY.test(t) && !FOUND.test(t) && !VERB.test(t))
    return "it names what was compared and not which way it went";
  if (DONE.test(t) && !FOUND.test(t.replace(DONE, ""))) return "it says what was done and not what came of it";
  if (DIFFER.test(t) && !FOUND.test(t)) return "it says only that they differ, which any numbers do";
  return null;
}
