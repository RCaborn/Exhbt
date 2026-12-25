/**
 * Titles that are true of any numbers at all: what was done ("We measured four sails"), or only that things differ ("The rooms had different numbers of visitors").
 * A reader learns nothing from them, so the picture takes the title code can write from its marks. A title that goes on to say what came of it is left alone.
 */
const DONE =
    /^(?:we|i|our (?:class|group|team|project|study)|this (?:project|study|survey|graph|chart)|the (?:study|survey|project|graph|chart)) (?:have |has |had )?(?:measured|counted|tested|recorded|surveyed|weighed|timed|compared|studied|looked at|collected|sampled|interviewed|asked|logged|tracked|monitored|analy[sz]ed|investigated|examined|shows?|compares?|looks at|measures?)\b/i,
  DIFFER =
    /^(?:[^,;:]+ )?(?:(?:differs?|differed|var(?:y|ies|ied)|fluctuated)(?: (?:from|between|across|by|among|over|with|in|a lot|greatly|widely|slightly)\b[^,;:]*)?|(?:had|have|has|got|gave|took|used|made|showed|show|were|was|are|is) (?:all |very |quite |some )?(?:different|various|varied|varying|a range of|a variety of)\b[^,;:]*)$/i,
  /* What came of it, in the same sentence: a comparison, a change, a result or a second half. */ FOUND =
    /[,;:]|\b(?:and|but|while|yet|because|so|than|most|least|more|less|fewer|only|never|always|twice|half|doubled|tripled|\w+fold|no|not|none|every|found|that|who|which|when|until|after|before|beyond|below|above|over \d|under \d)\b|\b(?:rose|fell|grew|dropped|beat|won|lost|peaked|\w{3,}er than|\w{4,}est)\b|\d\s?%/i;
export function noFinding(title: string): string | null {
  const t = title
    .replace(/[.!]+$/, "")
    .replace(/\s+/g, " ")
    .trim();
  if (DONE.test(t) && !FOUND.test(t.replace(DONE, ""))) return "it says what was done and not what came of it";
  if (DIFFER.test(t) && !FOUND.test(t)) return "it says only that they differ, which any numbers do";
  return null;
}
