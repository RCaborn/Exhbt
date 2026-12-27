import { parseDay } from "../num";
import type { Col, Table } from "../table";
import { has, kept, squash } from "./kit";

/**
 * A survival study written as two days for each thing: when it began, and when it failed, with nothing where it hadn't. Its headings can be anything ("on" and "lifted"), so
 * the shape has to say it, and the write-up what an empty cell means. Other tables of two dates look like it: orders sent and paid, loans taken out and brought back. Those are
 * waits, and nobody writes of what was still stuck, alive or running in them.
 */
const MONTH = "jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec",
  /** What an empty cell stands for, in the write-up's words. */ BLANK =
    /\b(?:blanks?|empty|no date|nothing)\b[^.]{0,60}\b(?:still|not (?:yet )?(?:failed|died|broken|left|gone|come off)|surviv\w*|alive|censored)\b/i,
  /** Words that belong to nothing but a study of how long things last. "Still standing by the yard" is about a mill, so the words go on to when the study stopped. */ LASTS =
    /\b(?:kaplan|censored|survival (?:curve|analysis|time)|median (?:life(?:time)?|survival|time to)|still [a-z]+ (?:at the end|by the end|when (?:i|we|the (?:study|trial|test)) (?:stopped|ended|finished|looked last|came down)|(?:on|after) (?:day )?\d+|at \d+ (?:hours?|days?|weeks?|months?|years?)))\b/i,
  /** An empty cell that only says that nobody wrote it down. */ UNKNOWN =
    /\b(?:missing|blanks?|empty|no date|gaps?)\b[^.]{0,80}\b(?:forg[eo]t\w*|(?:not|never|n.t) (?:been )?(?:recorded|written|kept|noted|known|logged|entered)|unknown|lost the)\b/i,
  /** A thing taken out of the study before it failed. */ TAKEN =
    /\bnot (?:a |an |counted as (?:a )?)?(?:fail\w*|deaths?|dead|died|loss|event|broken?|gone|snapped|cracked)\b|\b(?:censored|withdrawn|withdrew|alive|intact|unharmed)\b|\bstill (?:sound|whole|working|going|holding|growing|good)\b|\blost to follow[\s-]?up\b|\b(?:left|taken out of|removed from|out of) the (?:study|trial|test|experiment)\b/i;

/** The write-up without what was "still playing at the end" and is none of the things in the table: its words name them, or say how many rows of them there are ("40 bulbs"), or leave them out ("four were still lit"). */
export function aboutThem(text: string, t: Table): string {
  const words = (s: string) => (s.toLowerCase().match(/\p{L}{3,}/gu) ?? []).map((w) => w.replace(/(?:es|s)$/, "").slice(0, 6)),
    many = kept(t).length,
    theirs = new Set([
      ...words("file" in t.from ? t.from.file : ""),
      ...t.cols.flatMap((c) => [...words(c.name), ...(c.levels ?? []).flatMap(words)]),
      ...words([...text.matchAll(new RegExp(`\\b${many}((?: [a-z]+){1,3})`, "gi"))].map((m) => m[1]).join(" ")),
    ]),
    plain =
      /^(?:the|and|but|that|those|these|they|them|one|ones|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|some|most|none|any|all|every|each|many|few|half|other|others|only|just|were|was|are|had|have|with|for|which|who|what|how|not|nothing|when|where|while|because|mean|means|meaning|blank|empty|cell|date|under|here|there|also|per|cent|percent|counted|marked|written|if|it)$/;
  return text.replace(/[^.!?;\n]*?\bstill (?=[a-z]+ (?:at the end|by the end|when |on |after |at \d))/gi, (s) => {
    const last = s.split(/,|\b(?:and|but|if|where|because|means?|while)\b/i).at(-1)!,
      nouns = (last.replace(/\bstill $/i, "").match(/\p{L}{3,}/gu) ?? []).filter((w) => !plain.test(w.toLowerCase()));
    return !nouns.length || nouns.some((w) => theirs.has(words(w)[0] ?? "")) ? s : s.replace(/still $/i, "");
  });
}
/** A column as days. "15 Jun" has the year that every whole date of the two columns has, and none where they have several. */
export function asDays(c: Col, beside: Col, t: Table): Col | null {
  if (c.type === "date") return c;
  const rows = kept(t).filter((i) => squash(c.raw[i] ?? "")),
    year = (d: number) => new Date(Math.floor(d) * 864e5).getUTCFullYear(),
    whole = rows.map((i) => parseDay(c.raw[i]!)),
    years = new Set([...whole.flatMap((q) => (q ? [year(q.d)] : [])), ...kept(t).flatMap((i) => (has(beside, i) ? [year(beside.num![i]!)] : []))]),
    short = new RegExp(`^\\d{1,2}(?:st|nd|rd|th)?[ -](?:${MONTH})[a-z]*$`, "i"),
    days = rows.map(
      (i, k) => whole[k] ?? (years.size === 1 && short.test(c.raw[i]!.trim()) ? parseDay(`${c.raw[i]!.trim()} ${[...years][0]}`) : null),
    );
  if (rows.length < 3 || days.some((q) => !q || q.grain !== "day")) return null;
  const num = new Array<number>(t.n).fill(NaN);
  rows.forEach((i, k) => (num[i] = days[k]!.d));
  return { ...c, type: "date", grain: "day", num: num as unknown as NonNullable<Col["num"]>, gaps: t.n - rows.length };
}
/** The two columns, where headings alone don't tell. */
export function twoDays(t: Table, text: string): { from: Col; to: Col } | null {
  if (t.n < 8 || !(BLANK.test(text) || (LASTS.test(text) && !UNKNOWN.test(text)))) return null;
  const days = t.cols.filter((c) => !c.made && c.type === "date" && c.grain !== "year"),
    pairs = days
      .filter((c) => c.gaps === 0)
      .flatMap((from) =>
        t.cols
          .filter((c) => !c.made && c !== from && !c.num === (c.type !== "date"))
          .flatMap((c) => {
            const to = asDays(c, from, t);
            return to && to.gaps > 0 && kept(t).every((i) => !has(to, i) || to.num![i]! >= from.num![i]!) ? [{ from, to }] : [];
          }),
      );
  // A third date would leave it open which of them is the end.
  return pairs.length === 1 ? pairs[0]! : null;
}
/** The rows that stopped being watched on the day given and hadn't failed: "knocked off when the rack moved, not a fail", "sold alive". "No longer alive" and "died, taken out of the trial" had. */
export const takenOut = (t: Table, to: Col): Set<number> =>
  new Set(
    kept(t).filter(
      (i) =>
        has(to, i) &&
        t.cols.some((c) => {
          const said = c.name === to.name || c.made ? "" : (c.raw[i] ?? "").replace(/\b(?:not|no longer|n.t) (?:alive|intact|unharmed)\b/gi, "");
          return TAKEN.test(said) && !/^\W*(?:it )?(?:died|dead|failed|broke|broken|snapped|cracked)\b/i.test(said);
        }),
    ),
  );
/** The last day of a study in which everything began together: "came down on 30 September, after 170 days", where the calendar agrees. */
export function lastDay(text: string, from: Col, t: Table): number | null {
  const first = new Set(kept(t).flatMap((i) => (has(from, i) ? [Math.floor(from.num![i]!)] : [])));
  if (first.size !== 1) return null;
  const day0 = [...first][0]!,
    year = new Date(day0 * 864e5).getUTCFullYear();
  for (const s of text.split(/(?<=[.!?])\s+/)) {
    const n = [...s.matchAll(/\b(\d{1,4}) days?\b/gi)].map((m) => Number(m[1])),
      on = [...s.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)? ((?:${MONTH})[a-z]*)(?: (\\d{4}))?\\b`, "gi"))].flatMap((m) =>
        (m[3] ? [Number(m[3])] : [year, year + 1]).flatMap((y) => parseDay(`${m[1]} ${m[2]!.slice(0, 3)} ${y}`)?.d ?? []),
      );
    const hit = on.find((d) => n.includes(d - day0));
    if (hit !== undefined) return hit;
  }
  return null;
}

/**
 * Which answer of a column under any heading says that a thing was gone: "ev is 1 if it cracked, 0 if it was still sound". The other answer has to be one of still being there, or
 * the column only sorts one kind from another: "1 if it was cracked and 0 if it was sound".
 */
export function toldEnd(c: Col, a: string, b: string, text: string): { gone: string; still: string; did: string } | null {
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    head = esc(c.name.trim()),
    says = (v: string) =>
      new RegExp(
        `(?<![\\w.])${esc(v)}["'\u201d\u2019]?\\s*(?:=|:|is|was|means|meaning|if|for|when|where)\\s*([^,;.()]{2,60}?)(?=\\s+(?:and|or)\\s+["'\u201c\u2018]?${esc(v === a ? b : a)}|[,;.()]|$)`,
        "i",
      ),
    STAYS = /\b(?:still|censored|alive|not (?:yet|a fail\w*)|surviv\w+|(?:had|was|were|did)(?: not|n.t)\b|never)\b/i;
  for (const q of text.split(/(?<=[.!?])\s+|\n+/)) {
    // The sentence names the column, or it has nothing else it could be about.
    if (!new RegExp(`(?<![\\w])${head}(?![\\w])`, "i").test(q)) continue;
    const A = says(a).exec(q)?.[1],
      B = says(b).exec(q)?.[1];
    if (!A || !B || STAYS.test(A) === STAYS.test(B)) continue;
    const gone = STAYS.test(A) ? b : a,
      w = STAYS.test(A) ? B : A,
      did = /\b(?:dea(?:d|th)|died|dies)\b/i.test(w)
        ? "died"
        : (/\b([a-z]{3,}ed|broke|left|quit|split|came off|came down|fell(?: off| down)?)\b/i.exec(w)?.[1]?.toLowerCase() ?? "");
    if (did) return { gone, still: gone === a ? b : a, did };
  }
  // "blown", with y and n under it, in a write-up that speaks of those still lit at the end.
  const h = /(?:^|[ _])([a-z]{2,}ed|blown|broken?|worn|split|burst|gone|torn|sunk|fallen|snapped)$/i.exec(c.name.trim())?.[1]?.toLowerCase(),
    y = [a, b].find((v) => /^(?:y|yes|1|true)$/i.test(v)),
    n = [a, b].find((v) => /^(?:n|no|0|false)$/i.test(v));
  return h && y && n && /\bstill [a-z]+ (?:at the end|when (?:i|we|the \w+) (?:stopped|ended|finished))\b|\bcensored\b/i.test(text)
    ? { gone: y, still: n, did: h === "broken" ? "broke" : h === "blown" ? "blew" : h }
    : null;
}
/** The one column of a length of time in a study of how long things last: "day_out", "wks_on". Somebody's age is a time too, and no time in the study. */
export function onlyTime(nums: readonly Col[], text: string): Col | undefined {
  if (!LASTS.test(text) && !BLANK.test(text)) return undefined;
  const T = nums.filter((c) => {
    const h = c.name.replace(/_/g, " ");
    return /\b(?:days?|weeks?|wks?|months?|mths?|years?|yrs?|hours?|hrs?)\b/i.test(h) && !/\b(?:age|aged|old|per|of|a|since|birth)\b/i.test(h);
  });
  return T.length === 1 ? T[0] : undefined;
}
