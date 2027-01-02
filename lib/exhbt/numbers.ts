import type { DraftNumber } from "@/lib/ai/exhbt-draft";
import type { ExhbtDoc } from "./blocks";
import { asChart, chartTexts, chartValues, fmtMeasure, isReading, valueFormatter, type Chart } from "./charts";
import { unmarked } from "./emphasis";
import { docTexts, misquoted, normaliseNumber, numbersIn, numbersInDoc, numberPaths, numberSpans, TIME, unverifiedNumbers } from "./verify";

/** What a person still has to check on an AI draft (decision 0048). The list is the doc's `unverified`; these are the rules over it. */

/** Every number the AI wrote waits for the person (decision 0048). False: only those not found, as before it. */
export const EVERY_NUMBER_WAITS = true;
/** What a publish is refused with when the numbers are checked and the draft hasn't been read, or its "we" looked at. Both editors look for it. */
export const READ_FIRST = "Read this draft through first.";
/** On the end of an editor's address, it opens the list of what is left to check. */
export const CHECK_HASH = "#check";
/** The most numbers a project's list may hold. */
export const MAX_LISTED_NUMBERS = 400;

/** Where a number came from: the sentence of the person's own files that holds it. Kept with the AI's version, never in the doc. */
export interface NumberSource {
  value: string;
  quote: string;
}
/** `read`: nothing was listed, so they still have to say they have read it. `we`: some steps were marked, so the words need a look. */
export interface Left {
  numbers: number;
  read: boolean;
  we: boolean;
}
/** One row of the list to check. `path` is where "Show me" jumps to, or null. `drawn`: they stand on the graph we drew from the person's files, and `shown` is how it prints them. */
export interface CheckRow {
  kind: "missing" | "found" | "unknown" | "read" | "we";
  numbers: string[];
  path: string | null;
  quotes: string[];
  drawn?: true;
  shown?: string[];
}

/** A number by its value, so "14,200" and "14200" are one. An entry that isn't a number is itself. */
const key = (n: string) => normaliseNumber(n) ?? n;
const onceEach = (list: string[]): string[] => {
  const seen = new Set<string>();
  return list.filter((n) => n !== "" && !seen.has(key(n)) && Boolean(seen.add(key(n))));
};

/**
 * The numbers still waiting. On a draft with `checks` a number that is no longer in the project is left out, so one the
 * person types over leaves the list. On any other project, the list as it stands.
 */
export function leftToCheck(doc: ExhbtDoc): string[] {
  const list = doc.unverified ?? [];
  if (!doc.checks || !list.length) return list;
  const here = new Set(numbersInDoc(doc).map(key));
  return list.filter((n) => normaliseNumber(n) === null || here.has(key(n)));
}

/**
 * The times a draft's numbers belong to: "1:03" is a 1 and a 03 that nobody checks apart. Each number still waits by itself;
 * this is how they are counted and shown. Only a number that stands nowhere outside a time is in it. A time whose numbers
 * other times have already goes with the last of them, so every time is shown. Empty without `checks`: that list stays as it was.
 */
function timesIn(doc: ExhbtDoc): Map<string, string[]> {
  const out = new Map<string, string[]>();
  if (!doc.checks) return out;
  const texts = docTexts(doc);
  const alone = new Set(texts.flatMap((t) => numbersIn(t.replace(TIME, "x"))).map(key));
  for (const time of new Set(texts.flatMap((t) => t.match(TIME) ?? []))) {
    const parts = numbersIn(time).map(key).filter((k) => !alone.has(k));
    const free = parts.filter((k) => !out.has(k));
    for (const k of free) out.set(k, [time]);
    if (!free.length && parts.length) out.get(parts.at(-1)!)!.push(time);
  }
  return out;
}

/** What is left before it can be published. The store, the publish action, the editors and the tiles all ask this one function. */
export function thingsLeft(doc: ExhbtDoc): Left {
  const left = leftToCheck(doc);
  const times = left.length ? timesIn(doc) : new Map<string, string[]>();
  return { numbers: times.size ? new Set(left.flatMap((n) => times.get(key(n)) ?? [n])).size : left.length, read: doc.checks?.read === true, we: doc.checks?.we === true };
}

/** The doc with these numbers checked: taken off the list, by value. */
export function tickNumbers(doc: ExhbtDoc, numbers: string[]): ExhbtDoc {
  const done = new Set(numbers.map(key));
  return { ...doc, unverified: (doc.unverified ?? []).filter((n) => !done.has(key(n))) };
}

/** "I've read it", and "Done" on the words of group work: that one question is answered. */
export function answerCheck(doc: ExhbtDoc, which: "read" | "we"): ExhbtDoc {
  if (!doc.checks) return doc;
  const checks = { ...doc.checks };
  delete checks[which];
  return { ...doc, checks };
}

/** The person's words without the lines that name each file ("File: report-5.pdf"), so a file's name never makes a number found. */
export const withoutFileNames = (material: string): string => material.replace(/^File: .*$/gm, "");

/** What a draft's numbers are looked for in. A project without `checks` keeps the rule it was made under, file names and all. */
export const checkedAgainst = (doc: ExhbtDoc, material: string): string => (doc.checks ? withoutFileNames(material) : material);

/** The most of a person's files one row shows for one number. */
export const QUOTE_CHARS = 160;
/** Fewer words than this show the number and not what it is about, so a longer place is looked for first. */
const QUOTE_WORDS = 3;

/** A quote cut to QUOTE_CHARS round the number, at the spaces. */
function cutRound(quote: string, value: string): string {
  if (quote.length <= QUOTE_CHARS) return quote;
  const span = numberSpans(quote).find((s) => normaliseNumber(s.raw) === value);
  const middle = span ? span.at + Math.floor(span.raw.length / 2) : 0;
  // Two characters are kept for the marks that say it was cut.
  const room = QUOTE_CHARS - 2;
  let from = Math.max(0, Math.min(quote.length - room, middle - Math.floor(room / 2)));
  let to = Math.min(quote.length, from + room);
  const [first, last] = span ? [span.at, span.at + span.raw.length] : [to, from];
  const space = quote.indexOf(" ", from);
  if (from > 0 && space >= 0 && space < first) from = space + 1;
  const end = quote.lastIndexOf(" ", to);
  if (to < quote.length && end >= last) to = end;
  return `${from > 0 ? "…" : ""}${quote.slice(from, to).trim()}${to < quote.length ? "…" : ""}`;
}

/**
 * Where these numbers came from, for the ones the words hold: the AI's own quote when it is in the words and holds the
 * number, else the first sentence that does. `words` is the material without its file names.
 */
export function sourcesOf(numbers: string[], listed: readonly DraftNumber[], words: string): NumberSource[] {
  const squash = (t: string) => t.replace(/\s+/g, " ").trim();
  const long = (t: string) => t.split(" ").length >= QUOTE_WORDS;
  const first = new Map<string, string>();
  const better = (quote: string) => {
    for (const n of numbersIn(quote)) {
      const v = normaliseNumber(n);
      if (v !== null && (!first.has(v) || (!long(first.get(v)!) && long(quote)))) first.set(v, quote);
    }
  };
  // The AI's quotes first, each for its own number and then for any other in it. The files' lines fill in for the rest.
  const quotes = listed.flatMap((n) => {
    const quote = squash(unmarked(n.sourceQuote, words));
    return long(quote) && !misquoted([n], words).length ? [{ own: normaliseNumber(unmarked(n.value, words)), quote }] : [];
  });
  for (const { own, quote } of quotes) if (own !== null && !first.has(own) && numbersIn(quote).some((n) => normaliseNumber(n) === own)) first.set(own, quote);
  for (const { quote } of quotes) better(quote);
  const lines = words.split("\n").map(squash);
  // The sentence it is in, or the whole line when the sentence says too little.
  for (const line of lines) for (const sentence of line.split(/(?<=[.!?])\s+/)) better(sentence);
  for (const line of lines) better(line);
  return onceEach(numbers).flatMap((n) => {
    const v = normaliseNumber(n);
    const quote = v === null ? undefined : first.get(v);
    return v === null || quote === undefined ? [] : [{ value: n, quote: cutRound(quote, v) }];
  });
}

/**
 * A new draft's numbers. `notFound`: those that aren't in the person's material, and any the AI listed with a quote that
 * isn't there. `toCheck`: what waits for the person, the ones not found first. `sources`: where the others came from.
 *
 * On a draft with `checks`, every number in it waits. On any other, the ones not found, as before decision 0048, and no
 * source is kept.
 */
export function aiNumbers(doc: ExhbtDoc, listed: DraftNumber[], source: string): { toCheck: string[]; notFound: string[]; sources: NumberSource[] } {
  const words = checkedAgainst(doc, source);
  const notFound = onceEach([...unverifiedNumbers(doc, words), ...misquoted(listed, words)]);
  if (!doc.checks || !EVERY_NUMBER_WAITS) return { toCheck: notFound, notFound, sources: [] };
  const missing = new Set(notFound.map(key));
  const toCheck = onceEach([...notFound, ...numbersInDoc(doc)]);
  return { toCheck, notFound, sources: sourcesOf(toCheck.filter((n) => !missing.has(key(n))), listed, words) };
}

/** The sources kept with the AI's version, after more of its words: `notFound` lose theirs. Undefined, for a version that keeps none, stays so. */
export function withSources(kept: NumberSource[] | undefined, more: NumberSource[], notFound: string[]): NumberSource[] | undefined {
  if (!kept) return undefined;
  const changed = new Set([...more.map((s) => s.value), ...notFound].map(key));
  return [...kept.filter((s) => !changed.has(key(s.value))), ...more];
}

/** A list the person hadn't finished, emptied by us and not by them: the project then waits to be read, so its tick is still theirs to earn. */
export function readIfEmptied(before: ExhbtDoc, after: ExhbtDoc): ExhbtDoc {
  if (!after.checks || !leftToCheck(before).length || leftToCheck(after).length) return after;
  return { ...after, checks: { ...after.checks, read: true } };
}

/**
 * The doc after the AI's words changed (a rewrite, "Back to the AI version", a caption, a graph put back), with its list
 * brought up to date. What was waiting still waits while it is in the project, and the numbers not found join it. On a
 * project with `checks` so does any number that wasn't in it before. A number the person has ticked stays ticked.
 */
export function withNewNumbers(before: ExhbtDoc, after: ExhbtDoc, notFound: string[]): ExhbtDoc {
  const numbers = numbersInDoc(after);
  const here = new Set(numbers.map(key));
  const waiting = before.unverified ?? [];
  if (!before.checks) return { ...after, unverified: onceEach([...waiting.filter((n) => here.has(key(n))), ...notFound]) };
  const there = new Set(numbersInDoc(before).map(key));
  const fresh = EVERY_NUMBER_WAITS ? numbers.filter((n) => !there.has(key(n))) : [];
  const kept = waiting.filter((n) => normaliseNumber(n) === null || here.has(key(n)));
  return readIfEmptied(before, { ...after, unverified: onceEach([...kept, ...notFound, ...fresh]) });
}

/**
 * Whether a number's place on the page is the graph we drew from the person's files. Code read it there or worked it out from them ("702" from
 * 40 rows), so there may be no line of theirs to quote, and "we couldn't find it" would be untrue.
 */
function onOurGraph(doc: ExhbtDoc, path: string | null | undefined): boolean {
  const at = /^sections\.(\d+)\.chart$/.exec(path ?? "")?.[1], s = at === undefined ? undefined : doc.sections[Number(at)];
  return s?.kind === "graph" && !!s.recipe;
}

/**
 * The waiting numbers we couldn't find in the person's files: all that wait on a project without `checks`, and those with
 * no source on one with, but for those on a graph of ours. When the sources can't be read (`null`) we don't know, so none is claimed.
 */
export function notFoundLeft(doc: ExhbtDoc, sources: NumberSource[] | null): string[] {
  const left = leftToCheck(doc);
  if (!doc.checks) return left;
  if (!sources) return [];
  const found = new Set(sources.map((s) => key(s.value)));
  const paths = left.length ? numberPaths(doc) : new Map<string, string>();
  return left.filter((n) => !found.has(key(n)) && !onOurGraph(doc, paths.get(key(n))));
}

/** Each value on a graph as the graph prints it: "14,200", "7.9%", "4 min". */
function printed(raw: Chart): string[] {
  const c = asChart(raw);
  if (c.kind === "numbers") return c.tiles.flatMap((t) => [t.value, ...(t.from === undefined ? [] : [t.from])].map((v) => fmtMeasure(v, t.unit)));
  if (c.kind === "scatter") return c.points.flatMap((p) => [fmtMeasure(p.x, c.xUnit), fmtMeasure(p.y, c.unit)]);
  return chartValues(c).map(valueFormatter(c, fmtMeasure));
}

/** Every number a graph of ours shows, each as it prints it: "1:03" and "44 of 396 (11%)" whole, and the ones in its title and names. */
function shownOn(raw: Chart): string[] {
  const c = asChart(raw);
  return [...new Set([...chartTexts(c).flatMap((t) => (isReading(t) ? [t.trim()] : numbersIn(t))), ...printed(c)])];
}

/**
 * How the project writes a number, for the person to read: its words' own form ("14,200", "7.9%", the year 2024 beside a
 * price of £2,024), else its graph's. The list itself may hold a bare "14200", since a graph keeps values. The dash of a
 * range ("3–24") isn't part of the number.
 */
export function numbersAsWritten(doc: ExhbtDoc): (n: string) => string {
  const out = new Map<string, string>();
  const undashed = (d: ExhbtDoc) => numbersInDoc(d).filter((n) => !/^[-−–]/.test(n));
  const formed = (list: string[]) => list.filter((n) => !/^[\d.]+$/.test(n));
  const wordy = { ...doc, sections: doc.sections.filter((s) => s.kind !== "graph") };
  // "3 weeks" says how a 3 is written, not the "03" of a time beside it.
  const words = [...docTexts(wordy).flatMap((t) => numbersIn(t.replace(TIME, "x"))).filter((n) => !/^[-−–]/.test(n)), ...undashed(wordy)];
  const graphs = doc.sections.flatMap((s) => (s.kind === "graph" ? printed(s.chart) : []));
  for (const form of [...formed(words), ...words, ...formed(undashed(doc)), ...graphs]) {
    // A unit can hold a figure of its own ("per 100"): the value is the first number. One the graph rounds isn't this number.
    const k = key(numbersIn(form)[0] ?? "");
    if (k && !out.has(k)) out.set(k, form);
  }
  return (n) => out.get(key(n)) ?? n.replace(/^–\s?/, "");
}

/** What a row shows, once each: its graph's own figures, its times whole, and each other number as the project writes it. A draft without `checks` keeps its list to the letter. */
export function rowWords(doc: ExhbtDoc, row: CheckRow): string[] {
  if (row.shown) return row.shown;
  if (!doc.checks) return row.numbers;
  const times = timesIn(doc), written = numbersAsWritten(doc);
  return [...new Set(row.numbers.flatMap((n) => times.get(key(n)) ?? [written(n)]))];
}

/** The most quotes one row shows. */
const MAX_QUOTES = 3;

/** The part of the page a number is in: a whole graph, one finding, one box of the flowchart, all the skills. */
const partOf = (path: string | null): string => {
  const [head = "", at] = (path ?? "").split(".");
  return head === "flow" ? `flow.${at}` : head === "skills" ? head : (path ?? "");
};

/**
 * What is left to check, as the rows a person sees (components/editor/CheckRows.tsx): the numbers not found, one each;
 * the found ones, one row for each part of the page; then "read" and "we".
 * `sources` is null when the AI version is there and couldn't be read, or keeps none: nothing is then said of where a number came from.
 */
export function checkRows(doc: ExhbtDoc, sources: NumberSource[] | null): CheckRow[] {
  const left = leftToCheck(doc);
  const paths = left.length ? numberPaths(doc) : new Map<string, string>();
  const times = left.length ? timesIn(doc) : new Map<string, string[]>();
  // The first waiting number of the time this one is in, or itself: they share a row.
  const firstOf = new Map<string, string>();
  const together = new Map(left.map((n) => {
    const time = times.get(key(n))?.[0];
    if (time && !firstOf.has(time)) firstOf.set(time, n);
    return [n, time ? firstOf.get(time)! : n];
  }));
  const one = (kind: "missing" | "unknown", list: string[]): CheckRow[] =>
    [...new Set(list.map((n) => together.get(n)!))].map((n) => ({ kind, numbers: list.filter((m) => together.get(m) === n), path: paths.get(key(n)) ?? null, quotes: [] }));
  if (!doc.checks) return one("missing", left);
  const { read, we } = thingsLeft(doc);
  const rest: CheckRow[] = [...(read ? (["read"] as const) : []), ...(we ? (["we"] as const) : [])].map((kind) => ({ kind, numbers: [], path: null, quotes: [] }));
  if (!sources) return [...one("unknown", left), ...rest];

  const quoteOf = new Map(sources.map((s) => [key(s.value), s.quote]));
  // A time with one of its numbers not found is not found.
  const lost = new Set(left.filter((n) => !quoteOf.has(key(n)) && !onOurGraph(doc, paths.get(key(n)))).map((n) => together.get(n)));
  const missing = left.filter((n) => lost.has(together.get(n)));
  const parts = new Map<string, CheckRow>();
  const prints = doc.sections.map((s) => (s.kind === "graph" && s.recipe ? shownOn(s.chart).map((form) => ({ form, holds: new Set(numbersIn(form).map(key)) })) : []));
  for (const n of left) {
    if (lost.has(together.get(n))) continue;
    const mates = left.filter((m) => together.get(m) === together.get(n)).map((m) => quoteOf.get(key(m)));
    let quote = mates.find((q) => times.get(key(n))?.some((t) => q?.includes(t))) ?? quoteOf.get(key(n));
    const path = paths.get(key(together.get(n)!)) ?? null;
    const drawn = onOurGraph(doc, path);
    const row = parts.get(partOf(path)) ?? { kind: "found" as const, numbers: [], path, quotes: [], ...(drawn ? { drawn, shown: [] } : {}) };
    parts.set(partOf(path), row);
    row.numbers.push(n);
    if (drawn) {
      const forms = prints[Number(path!.split(".")[1])]!.filter((p) => p.holds.has(key(n))).map((p) => p.form);
      row.shown = [...new Set([...row.shown!, ...forms])];
      // "Between January 2019 and December 2024" says nothing of a price of £2,024.
      if (quote && !numberSpans(quote).some(({ at }) => forms.some((t) => quote!.startsWith(t, at)))) quote = undefined;
    }
    // A line that shows two of them is shown once.
    if (quote && row.quotes.length < MAX_QUOTES && !row.quotes.some((q) => numbersIn(q).some((m) => key(m) === key(n)))) row.quotes.push(quote);
  }
  return [...one("missing", missing), ...parts.values(), ...rest];
}
