import { wordsOf } from "./alike";
import { cap } from "./laid";
import { squash } from "./num";
import type { Copied } from "./plan";

/**
 * The words round a graph, before anything is drawn: is each of them worth its place? A note has to change how the graph is read, and to be about the mark
 * it hangs from. An average says what it is the average of. And a title says "from" of a cause only where the write-up had something to compare with.
 */
const stems = (s: string): string[] =>
  wordsOf(s)
    .filter((w) => !w.small && w.n === undefined && w.w.length > 3)
    .map((w) => w.w.slice(0, 5));
/** Somebody left a question out. The counts beside the mark say so already: 21 of 24, and 25 elsewhere. */
const BLANK =
  /\bleft (?:it|this|that|them|one|(?:the|this|that|one) (?:question|answer|box|line)) (?:blank|out|empty)\b|\b(?:did(?:n['\u2019]t| not)) (?:answer|reply|respond|fill (?:it|this|that) in)\b|\bskipped (?:it|this|that|the question)\b|\b(?:no|one) (?:answer|reply) missing\b/i;
/** One reading among several. Beside their average it points at the wrong number. */
const ONE_OF =
    /^(?:only )?(?:one|a single|an odd|another|two) (?:\w+ )?(?:reading|result|measurement|value|repeat|sample|trial|run|test|answer|score|outlier)s?\b|\boutliers?\b/i,
  MIDDLE = /\b(?:mean|median|average)s?\b/i;
const COUNT = "(\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dozen)",
  counted = (s: string): string[] =>
    [...s.toLowerCase().matchAll(new RegExp(`\\b${COUNT} (?:\\w+ )?([a-z]{4,})`, "g"))].flatMap((m) =>
      m[0]
        .split(" ")
        .slice(1)
        .map((w) => `${m[1]} ${w.replace(/(?:es|s)$/, "")}`),
    );
/** Whether one line has been said by another: most of its words, or, where it says how the thing was measured, the count it turns on: "three tides". */
const HOW = /^(?:only |just )?(?:counted|measured|tested|timed|watched|asked|taken|recorded|surveyed|sampled|weighed|based|from|over)\b|\bonly\b/i;
const saidBy = (s: string, by: string, least = 1): boolean => {
  const a = [...new Set(stems(s))],
    b = new Set(stems(by));
  return (
    (a.length >= least && a.filter((w) => b.has(w)).length >= Math.max(1, a.length * 0.7)) ||
    (HOW.test(s) && counted(s).some((c) => counted(by).includes(c)))
  );
};
function noteOf(p: Copied): { drop?: string; aside?: string } {
  const t = p.note?.text;
  if (!t) return {};
  if (BLANK.test(t)) return { drop: "who left an answer out is in the counts already" };
  if (ONE_OF.test(t) && MIDDLE.test(p.measure))
    return {
      drop: "it is about one reading, and the mark is an average of several",
      aside: `${p.note!.on}${p.note!.at ? `, ${p.note!.at}` : ""}: ${t.charAt(0).toLowerCase()}${t.slice(1)}`,
    };
  if (p.tested && saidBy(t, p.tested)) return { drop: "the line about the test says it" };
  if (saidBy(t, p.title, 2) && !/\d/.test(t)) return { drop: "the title says it" };
  return {};
}

const YEAR = "((?:(?:week|day|month|year|term|round|session|fy|q) ?)?\\d{1,4}(?:[-\\u2013/]\\d{2})?)",
  SPAN = new RegExp(
    `\\b(?:from|between|in|over|for|of)?\\s*(?:the )?(?:(?:years?|weeks?|days?|months?|seasons?) )?${YEAR}\\s*(?:to|and|-|\\u2013|until)\\s*${YEAR}\\b`,
    "gi",
  ),
  escaped = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** "Average rain" across a run of twenty years that is the average of the first ten: it says which. */
function spanned(p: Copied, text: string): Copied {
  const l = p.limit;
  if (!l || l.on !== "values" || p.kind !== "lines" || !/\b(?:mean|median|average|usual|normal|typical)\b/i.test(l.name) || /\d/.test(l.name))
    return p;
  const names = p.across.map((a) => a.name.trim().toLowerCase()),
    n = l.text.replace(/[^\d.]/g, "");
  if (names.length < 4 || !n) return p;
  for (const s of squash(text).split(/(?<=[.!?])\s+(?=[A-Z])/)) {
    if (!new RegExp(`(?<![\\d.])${escaped(n)}(?![\\d]|\\.\\d)`).test(s)) continue;
    for (const m of s.matchAll(SPAN)) {
      const [a, b] = [names.indexOf(m[1]!.toLowerCase()), names.indexOf(m[2]!.toLowerCase())];
      if (a >= 0 && b > a && !(a === 0 && b === names.length - 1))
        return { ...p, limit: { ...l, name: `${l.name}, ${p.across[a]!.name} to ${p.across[b]!.name}` } };
    }
  }
  return p;
}

/** The write-up says that it had nothing to compare with, or that what it saw might have come anyway. */
const ALONE =
  /\b(?:no|without (?:a|any)|did(?:n['\u2019]t| not) have (?:a|any)|had no|there (?:was|were) no) (?:\w+ )?(?:comparison|control)s?(?: \w+)?\b|\bwould (?:probably |likely |perhaps |possibly )?have (?:happened|come|risen|improved|gone up|changed) anyway\b|\b(?:can(?:no|['\u2019])t|cannot|could(?:n['\u2019]t| not)) (?:say|show|prove|tell|be sure) (?:that |whether |if )?(?:it|this|the \w+) (?:was |is )?(?:caused|the cause|because)\b/i;
/** "Gained most from the new feed", where nothing says the feed did it: "after" is all that was seen. */
export function noCause(title: string, text: string): string {
  if (!ALONE.test(text)) return title;
  return title
    .replace(/\b((?:gain|improv)(?:ed|es|s)?(?: (?:the )?(?:most|more|least|a lot|slightly|a little))?) from (?=[a-z])(?!\w+ to\b)/i, "$1 after ")
    .replace(/ (?:thanks to|because of|due to|as a result of) (?=[a-z])/i, " after ");
}

const NUMBER = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"],
  SAMPLED =
    /\b(?:each|every|per|a (?:day|week|month|year|night)|readings?|measure\w*|count\w*|weigh\w*|timed|tested|asked|sampl\w*|average\w*|mean|median|chance|people|n\s?=)\b/i;
/** "Eleven weeks of takings from two stalls", under two lines of eleven weeks: the picture has shown it. */
function shownAlready(p: Copied): boolean {
  if (p.kind !== "lines" || !p.tested || SAMPLED.test(p.tested)) return false;
  const n = [...p.tested.toLowerCase().matchAll(/\d[\d,.]*|[a-z]+/g)].flatMap(([w]) =>
    /^\d/.test(w) ? [Number(w.replace(/,/g, ""))] : NUMBER.includes(w) ? [NUMBER.indexOf(w)] : [],
  );
  return n.includes(p.across.length) && n.every((v) => v === 1 || v === p.across.length || v === p.rows.length);
}

/** The plan with only the words that earn their place. `why` is for the log. */
export function worthy(p: Copied, text: string): { p: Copied; why: string[] } {
  const why: string[] = [],
    n = noteOf(p);
  let q = p;
  if (n.drop) {
    why.push(`note: "${p.note!.text}" isn't printed: ${n.drop}`);
    const { note: _n, ...rest } = q;
    q = { ...rest, ...(n.aside ? { leftOut: [...q.leftOut, cap(n.aside)] } : {}) };
  }
  // "36 seeds in loam and 35 in clay" under rows that end in "27 of 36" and "14 of 35": only what the test found is new.
  if (q.kind === "shares" && q.rows.length < 4 && q.tested) {
    const [head, ...rest] = q.tested.split(/;\s+/),
      n = head!.match(/\d[\d,]*/g)?.map((x) => Number(x.replace(/,/g, ""))) ?? [],
      of = q.rows.map((r) => r.cells[1]?.v);
    if (rest.length && n.length > 1 && n.every((v) => of.includes(v))) {
      why.push(`tested: "${head}" is printed beside each share`);
      q = { ...q, tested: cap(rest.join("; ")) };
    }
  }
  if (shownAlready(q)) {
    why.push(`tested: "${q.tested}" only counts what is drawn`);
    q = { ...q, tested: "" };
  }
  const t = noCause(q.title, text);
  if (t !== q.title) {
    why.push(`title: the write-up had nothing to compare with, so it says "after"`);
    q = { ...q, title: t };
  }
  return { p: spanned(q, text), why };
}

/* ---------------- what a scale is called ---------------- */

const FOLK =
  /^(?:people|persons?|men|women|adults?|children|students?|pupils?|graduates?|parents?|patients?|staff|workers?|nurses?|teachers?|members?|users?|customers?|visitors?|residents?|voters?|tenants?|drivers?|players?|participants?|respondents?|households?|families|shoppers?|learners?|carers?|guests?|callers?)\b/i;
/** A part's name that only points at the row: "Said so", "Agreed", "Yes". */
const POINTS = /^(?:said (?:so|yes|it)|yes|agree[ds]?|did(?: so)?|true|so|chose (?:it|this)|ticked(?: it)?|picked (?:it|this))$/i,
  REPLIED = /^(?:answered|replied|responded|voted|took part|taking part|turned up|attended|asked|surveyed)\b/i;
/** The scale of a graph of shares. The answer's own words for the measure, where they name both the part and its whole: "Sailings that left late". "Said so, % of those answered" is no English: "% of tenants who answered". */
export function shareScale(p: Copied): string | undefined {
  if (p.kind !== "shares" || p.across.length < 2) return undefined;
  const [part, whole] = p.across.map((a) => squash(a.name)) as [string, string],
    m = squash(p.measure)
      .replace(/,?\s*(?:%|per ?cent|out of\b.*|as an? (?:%|share|percentage)\b.*|share of\b.*)$/i, "")
      .replace(/[,\s]+$/, "");
  if (REPLIED.test(whole)) {
    const n = p.rows.flatMap((r) => (r.cells[1] ? [r.cells[1].v] : [])),
      lo = Math.min(...n),
      hi = Math.max(...n),
      folk = FOLK.exec(m)?.[0].toLowerCase(),
      /* 40 answered one of the questions and 41 the rest. */ many =
        folk && hi - lo <= Math.max(1, hi * 0.05) ? `the ${lo === hi ? "" : `${lo}${hi - lo === 1 ? " or " : " to "}`}${hi} ` : "",
      who = folk ? `${many}${folk}` : "those",
      did = /^(?:asked|surveyed)/i.test(whole) ? whole.toLowerCase() : `who ${whole.toLowerCase()}`;
    if (who) return `${POINTS.test(part) ? "" : `${cap(part)}, `}% of ${who} ${did}`;
  }
  // "Sprouted, % of seeds" is English as it stands.
  if (
    /^(?:not |never )?(?:[a-z]{3,}(?<!e)ed|won|lost|sent|sold|seen|given|shown|taken|grown|made|done|bought|kept|left|built|found|paid|met|got|had|did|went|came|ran|broke|fell|rose)\b/i.test(
      part,
    )
  )
    return undefined;
  // "Tune, % of songs" isn't, and the measure tells how the one belongs to the other: "Songs that borrowed a tune". "Under 7 hours, % of sleepers" reads well.
  if (/^(?:\d|(?:under|over|above|below|at|in|with|without|no|not|more|less|up)\b)/i.test(part)) return undefined;
  const of = stems(whole)[0],
    told = /^([a-z]+)(?: [a-z]+)?? (?:that|who|which|with|[a-z]+ed|[a-z]+ing|shown|given|sent|made|told|seen) (.+)$/i.exec(m),
    a = stems(told?.[2] ?? "");
  return told && of && stems(told[1]!)[0] === of && m.length <= 60 && stems(part).some((w) => a.includes(w)) ? cap(m) : undefined; // Every number on the scale has its own %.
}
/** "Pain score, 0 to 10" over a scale that stops at 6: the limits people were given aren't the scale's. */
export function noRange(name: string, most: number): string {
  const m = /^(.*?[a-z)%]),?\s+\(?(?:from )?(\d+)\s*(?:to|-|\u2013)\s*(\d+)\)?$/i.exec(name);
  return m && Number(m[3]) > most * 1.25 && m[1]!.length > 3 ? m[1]!.replace(/[,\s]+$/, "") : name;
}
