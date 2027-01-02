import { normaliseUnit } from "@/lib/graphs/num";
import { wordNumber } from "@/lib/graphs/written";
import { LONG_UNIT } from "./scene";

/**
 * Where along the bottom scale a title stands: "surged in 1597", "rose to 180 degrees". Only words and the drawn numbers are read, so an edited cell or an
 * edited title moves it.
 */

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  /** What a line started from, or a limit it stayed under, is no place the title stands at. */ FROM =
    /\b(?:from|since|before|until|between|than|past|beyond|above|below|over|under|by|every|each|per|another|extra|further) (?:(?:a|an|the|my|our|about|around|nearly|almost|some) )*$/i,
  /** "20 minutes longer" is a size, and so is "20 minutes of". */ SIZE =
    /^\s+(?:(?:more|less|fewer|longer|shorter|earlier|later|faster|slower|quicker|higher|lower|cooler|warmer|hotter|apart|difference|gap|extra|behind|ahead|each|per|a)\b|of (?!age\b|rotation\b))/i;
/** A year that names a thing which went on afterwards, "the 1990 act", or whose money or people are meant, "in 2015 prices", is no place on the scale. */
const LABEL =
    /^\s(?:(?!(?:as|when|after|while|and|but|once|because|with|the|a|an|before|since|under|by|on|in|to|for)\b)\p{L}+ ){0,2}?(?:acts?|laws?|bans?|bills?|rules?|reforms?|tax(?:es)?|treat(?:y|ies)|agreements?|schemes?|plans?|polic(?:y|ies)|orders?|opening|closure|merger|launch|change|prices|money|pounds|terms|levels?|figures|cohort|class|intake|edition|model|census|survey)\b/iu,
  /** What comes after a year or starts at it is a stretch: "since the 2016 opening". */ ONWARD =
    /(?:\b(?:from|since|after|before|until|between|than) (?:the )?|\d\s?[-\u2013]\s?)$/i;
/** The words a unit goes by: "180 degrees", "180°". */
function saidAs(u: string): string {
  const n = normaliseUnit(u.trim()),
    long = n === "\u00b0" ? "degrees" : LONG_UNIT[n],
    // "A 5-day soak" is five days: a unit that is a word goes singular after a hyphen.
    all = [
      ...(/^\p{L}{3,}s$/u.test(n) ? [`(?<=-)${n.slice(0, -1)}`] : []),
      u.trim(),
      n,
      ...(long ? [long.replace(/s$/, "") + "s?"] : []),
      ...(n === "%" ? ["per ?cent"] : []),
    ];
  return [...new Set(all.filter(Boolean).map((w) => (/[?]/.test(w) ? w : esc(w))))].join("|");
}
/**
 * The steps a title names by a year, or by a number with the unit the scale is in. `axis` is the scale's title with its unit last, as the page prints it;
 * `measured` is the unit up the side, since "20%" of a scale of per cent up the side is no place along the bottom.
 */
export function stepsBy(title: string, steps: readonly string[], axis: string, measured = ""): number[] {
  const unit = /,\s*([^,]+)$/.exec(axis)?.[1] ?? "",
    // 1220 on a scale of °C is no year.
    years = steps.length > 2 && !normaliseUnit(unit) && steps.every((s) => /^(?:1\d|20)\d\d$/.test(s.trim())),
    said = !years && unit && normaliseUnit(unit) !== normaliseUnit(measured) ? saidAs(unit) : "";
  if (!years && !said) return [];
  // "Five days" is 5 days. "One day" is any day.
  const told = years
    ? title
    : title.replace(/\b[a-z]{3,9}\b/gi, (w) => ((wordNumber(w.toLowerCase()) ?? 0) > 1 ? String(wordNumber(w.toLowerCase())) : w));
  return steps.flatMap((s, j) => {
    const n = s.trim().replace(/,(?=\d{3})/g, ""),
      re = years
        ? new RegExp(`(?<![\\d.,])${n}(?!\\s?(?:-|\\u2013|to)\\s?\\d)(?![\\d%])`, "g")
        : /^\d+(?:\.\d+)?$/.test(n)
          ? new RegExp(`(?<![\\d.,\\u00a3$\\u20ac-])${esc(n).replace(/^(\d{1,3})(\d{3})(?=$|\\)/, "$1,?$2")}(?:\\s|-)?(?:${said})(?![a-z])`, "gi")
          : null;
    return re &&
      [...told.matchAll(re)].some(
        (m) =>
          !(years ? ONWARD : FROM).test(told.slice(0, m.index)) &&
          !SIZE.test(told.slice(m.index + m[0].length)) &&
          !(years && LABEL.test(told.slice(m.index + m[0].length))),
      )
      ? [j]
      : [];
  });
}

/** Whether a title stands at a step, "in 1597", or only tells how far something went, "up to gate 11", where the way there and what came after are part of the finding. */
export const momentAt = (title: string, step: string): boolean =>
  [...title.matchAll(new RegExp(`(?<![\\p{L}\\d.,])${esc(step)}(?![\\p{L}\\d])`, "giu"))].some(
    (m) => !/\b(?:up to|to|by|within|until|till|from|since|after|before|beyond|past|through) (?:[\p{L}]+ ){0,2}$/iu.test(title.slice(0, m.index)),
  );

/** Whether a title says that something held from a step on, "slowest from 256": that runs to the end of the line, whatever else the title names. */
export const onward = (title: string, steps: readonly string[]): boolean =>
  steps.some((s) => new RegExp(`\\b(?:from|since|after|beyond|past) ${esc(s)}(?![\\p{L}\\d]|[.,]\\d)`, "iu").test(title));

/** Words that rank, and which end of the scale they mean by themselves. */
const HIGH = /\b(?:highest|peak(?:s|ed)?|most|maximum|max|greatest|largest|biggest|strongest|top)\b/i,
  LOW = /\b(?:lowest|fewest|least|minimum|min|smallest|weakest)\b/i,
  RANK =
    /\b(?:highest|lowest|peak(?:s|ed)?|the most|the least|maximum|minimum|greatest|largest|biggest|smallest|strongest|weakest|best|worst|optimum|optimal|fastest|slowest|quickest)\b/gi;
/**
 * Of the drawn numbers, the one that a "best" means: the finding's sentence says it, by naming the place beside a word that ranks ("was highest at 30 minutes"). The
 * place has to be the top or the foot by our own numbers, or the words are about something else and this is null. Where none is said after the word, "At 30 minutes it was
 * highest", it is the last one said before it.
 */
export function bestStep(finding: string, steps: readonly string[], v: readonly number[]): number | null {
  const top = v.indexOf(Math.max(...v)),
    foot = v.indexOf(Math.min(...v)),
    twice = (k: number) => v.filter((x) => x === v[k]).length > 1,
    at = (t: string): number[] =>
      steps
        .flatMap((s, j) => {
          const n = esc(s.replace(/,(?=\d{3})/g, "")).replace(/^(-?\d{1,3})(\d{3})(?=$|\\)/, "$1,?$2"),
            re = /^-?[\d.,]+$/.test(s)
              ? new RegExp(
                  `\\b(?:at|in|on|with|for|near|around|of|was|after|by|to|came|the|week|day|hour|minute|month|year|stage|step)\\s(?:about\\s|the\\s)?${n}(?![\\d]|[.,]\\d)`,
                  "i",
                )
              : new RegExp(`(?<![\\p{L}\\d])${esc(s)}(?![\\p{L}\\d])`, "iu"),
            m = re.exec(t);
          return m ? [{ j, at: m.index }] : [];
        })
        .sort((a, b) => a.at - b.at)
        .map((q) => q.j);
  for (const part of finding.split(/(?<=[a-z)%])[.;]\s/i))
    for (const m of part.matchAll(RANK)) {
      if (/\b(?:not|second|third|next|nearly|almost)\s(?:the\s)?$/i.test(part.slice(0, m.index))) continue;
      // "Highest gloss, 78.7 GU, against 76.9 at 1,220 °C": the place after the word is what it is held against, when another stands before it.
      const after = part.slice(m.index),
        yard = /\b(?:against|above|over|than|compared|versus|vs|while|but)\b/i.exec(after)?.index ?? after.length,
        k = at(after.slice(0, yard))[0] ?? at(part.slice(0, m.index)).at(-1);
      if (k === undefined || twice(k)) continue;
      if (k === top && !LOW.test(m[0])) return k;
      if (k === foot && !HIGH.test(m[0])) return k;
    }
  return null;
}
