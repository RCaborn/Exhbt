import { limitOf, marksOf, names, shapeOf, steps, unitOf } from "@/components/graphs/draw/asked/marks";
import { SIDES } from "@/components/graphs/draw/asked/pointed";
import type { Graph } from "@/components/graphs/draw/scene";
import { number } from "@/components/graphs/draw/text";
import { namesIn } from "./forms/kit";
import { wordNumber } from "./written";

/**
 * How many of a picture's rows a title says did something, "three of four", "all six checks", "every question", "most towns", held against what the rows do. Among the
 * readings of a picture there is always one near two or near three, so a count is never looked for there: code counts the rows itself.
 */
type Count = { /** How many of the rows, or more than half of them. */ n: number | "most"; at: number; end: number; text: string };
const NUMBER = "\\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|none|half|most",
  THE = "(?:(?:the|its|all|these|those|our|my|of)\\s+)*";
const valueOf = (s: string, rows: number): number | "most" | null =>
  s === "none" ? 0 : s === "half" ? rows / 2 : s === "most" ? "most" : /^\d+$/.test(s) ? Number(s) : wordNumber(s);
/** The counts of the rows in a title, the longest words first: "all but one of the six" holds no "one of the six". */
export function countsIn(title: string, rows: number, noun: string): Count[] {
  const out: Count[] = [],
    t = title.replace(/\u00a0/g, " ").toLowerCase(),
    add = (m: RegExpMatchArray, n: number | "most" | null): void => {
      const at = m.index ?? 0,
        end = at + m[0].length;
      if (n !== null && !out.some((q) => q.at < end && at < q.end)) out.push({ n, at, end, text: title.slice(at, end) });
    },
    word = noun.toLowerCase().trim().split(/\s+/).at(-1) ?? "",
    // "Check", "checks"; "country", "countries"; and "people" for a person.
    own = /^\p{L}{3,}$/u.test(word) ? (word === "person" ? "(?:person|people)" : `${word.replace(/y$/, "")}(?:y|ies|s|es)?`) : "";
  for (const m of t.matchAll(new RegExp(`\\ball but (${NUMBER})(?:\\s+of\\s+${THE}(${NUMBER}))?\\b`, "g"))) {
    const not = valueOf(m[1]!, rows);
    if (typeof not === "number" && (!m[2] || valueOf(m[2], rows) === rows)) add(m, rows - not);
  }
  for (const m of t.matchAll(new RegExp(`(?<![\\d.,/-])\\b(${NUMBER})\\s+(?:out\\s+)?of\\s+${THE}(${NUMBER})\\b(?![.,]?\\d|\\s*%)`, "g")))
    if (valueOf(m[2]!, rows) === rows) add(m, valueOf(m[1]!, rows));
  for (const m of t.matchAll(new RegExp(`\\ball\\s+${THE}(${NUMBER})\\b(?![.,]?\\d|\\s*%)`, "g"))) if (valueOf(m[1]!, rows) === rows) add(m, rows);
  if (own) {
    const near = `${THE}(?:\\p{L}+\\s+)?${own}(?!\\p{L})`;
    for (const m of t.matchAll(new RegExp(`(?<!\\bnot\\s)\\b(every|each|all|both|most|no)\\s+${near}`, "gu"))) {
      if (m[1] === "both" && rows !== 2) continue;
      add(m, m[1] === "most" ? "most" : m[1] === "no" ? 0 : rows);
    }
  }
  return out;
}

type Way = "less" | "more";
const LESS =
    "less|lower(?:ed)?|fewer|smaller|down|fell|falls?|drop(?:s|ped)?|cuts?|declin\\p{L}+|decreas\\p{L}+|reduc\\p{L}+|shrank|shorter|shorten\\p{L}*|cheaper|lighter|weaker|thinner|narrower|quieter|cooler|colder",
  MORE =
    "more|higher|greater|larger|bigger|up|rose|rises?|risen|grew|grows?|increas\\p{L}+|climb\\p{L}+|gain\\p{L}*|longer|dearer|heavier|stronger|thicker|wider|louder|warmer|hotter|taller",
  QUICK = "quicker|faster|sooner|sped up|speeded up",
  SLOW = "slower|slowed|later",
  LIMIT =
    /\b(?:above|below|over|under|within|past|met|meets?|meeting|reach\p{L}*|miss\p{L}*|short of|beyond|inside|outside|target|standard|limit|guideline|threshold|pass\p{L}*|fail\p{L}*|exceed\p{L}*)\b/iu;
/** "Lowered it more", "fell further", "dropped less": how big a fall was. The bigger fall is the lower number, and the higher one where falls are what is measured. */
const FELL =
    /(?<!\p{L})(?:lowered|reduced|cut|fell|dropped|declined|decreased|shrank|shortened)(?!\p{L})[^,;:]*?(?<!\p{L})(more|further|less)(?!\p{L})(?!\s+than\s+(?:half|\d))/iu,
  FALLS = /\b(?:falls?|drops?|declines?|decreases?|reductions?|loss(?:es)?|cuts?|savings?)\b/i;
/** Which way the words nearest a count go, in its own part of the title or, where that has none, in all of it. "Quicker" is less of a time and more of a speed. */
function wayAt(title: string, c: Count, time: boolean | null, measure: string): { way: Way; at: number } | null {
  const [from, to] = partOf(title, c),
    fell = FELL.exec(title.slice(from, to));
  if (fell)
    return {
      way: (fell[1]!.toLowerCase() !== "less") !== FALLS.test(measure) ? "less" : "more",
      at: from + fell.index + fell[0].length - fell[1]!.length,
    };
  const all = [...title.matchAll(new RegExp(`(?<!\\p{L})(?:(${LESS})|(${MORE})|(${QUICK})|(${SLOW}))(?!\\p{L})`, "giu"))].flatMap(
      (m): { way: Way; at: number }[] => {
        // "Up to 5" and "more than half" say how much, and which way of nothing.
        if (/^(?:up|down)$/i.test(m[0]) && /^\s+to\s/i.test(title.slice(m.index + m[0].length))) return [];
        if (/^(?:more|less|fewer)$/i.test(m[0]) && /^\s+than\s+(?:half|\d)/i.test(title.slice(m.index + m[0].length))) return [];
        if (m[1]) return [{ way: "less", at: m.index }];
        if (m[2]) return [{ way: "more", at: m.index }];
        return time === null ? [] : [{ way: !!m[3] === time ? "less" : "more", at: m.index }];
      },
    ),
    near = (l: typeof all) => [...l].sort((a, b) => Math.abs(a.at - c.at) - Math.abs(b.at - c.at))[0] ?? null,
    own = near(all.filter((q) => q.at >= from && q.at < to));
  return own ?? (new Set(all.map((q) => q.way)).size === 1 ? near(all) : null);
}
/** Whether what is measured is a time, in which "quicker" is less, or a speed, in which it is more. Null where it is neither. */
function timed(g: Graph): boolean | null {
  const name = g.name("v");
  if (/\b(?:speed|pace|rate|velocity|per (?:second|minute|hour)|mph)\b|\/\s?(?:s|min|h)\b/i.test(name)) return false;
  return /^(?:ms|s|secs?|seconds?|min|mins|minutes?|h|hrs?|hours?|days?|weeks?)$/i.test(unitOf(g) ?? "") ||
    /\b(?:times?|seconds?|minutes?|hours?|duration|delay|latency|wait(?:ing)?|taken)\b/i.test(name)
    ? true
    : null;
}

/** "Three of four agreed with the label": how near is near enough is for whoever looks at the picture, and nothing that code can count. */
const SAME =
  /\b(?:agree\p{L}*|match\p{L}*|same|equal\p{L}*|alike|similar\p{L}*|unchanged|steady|no (?:change|difference|gap)|close to|level with|in line with|did(?:n.t| not) (?:change|move|differ))\b/iu;
/** The part of a title, between its commas and its "and"s, that a count stands in. */
function partOf(title: string, c: Count): [from: number, to: number] {
  const cuts = [...title.matchAll(/[;:]|,(?!\d)|\b(?:and|but|while|whereas|though|although)\b/gi)].map((m) => m.index);
  return [Math.max(0, ...cuts.filter((k) => k < c.at).map((k) => k + 1)), Math.min(title.length, ...cuts.filter((k) => k >= c.end))];
}

/** Why a count in a title isn't the picture's own, or null. Only where each row has two numbers to go from and to, or a limit to be on one side of. */
export function countDenied(g: Graph, title: string): string | null {
  const shape = shapeOf(g),
    rows = names(g).length;
  if (rows < 2 || !["pairs", "sides", "dots"].includes(shape)) return null;
  const said = countsIn(title, rows, g.name("row"));
  if (!said.length) return null;
  const all = marksOf(g).filter((m) => m.v !== null),
    sides = steps(g),
    lim = limitOf(g),
    two = shape !== "dots" && sides.length === 2,
    ends = two
      ? names(g).flatMap((_, r) => {
          const [a, b] = [0, 1].map((k) => all.find((m) => m.row === r && m.at === k)?.v);
          return typeof a === "number" && typeof b === "number" ? [[a, b] as const] : [];
        })
      : [],
    beyond = /\b(?:above|over|past|beyond|exceed\p{L}*)\b/iu.test(title),
    beneath = /\b(?:below|under|within|short of)\b/iu.test(title),
    // How many rows are past the limit, short of it or at it, with each of their numbers: on the side the title says, where it says one.
    ways = Object.entries(SIDES).flatMap(([key, is]) =>
      (lim?.low === lim?.high ? /^(?:in|out)$/ : /:at$/).test(key) || (beyond !== beneath && !(beyond ? /^(?:past|out)/ : /^(?:short|in)/).test(key))
        ? []
        : [is],
    ),
    passed =
      lim?.on === "values" && LIMIT.test(title)
        ? (shape === "dots" ? [null] : sides.map((_, k) => k)).flatMap((k) =>
            ways.map((is) => all.filter((m) => (k === null || m.at === k) && is(m.v!, lim)).length),
          )
        : [];
  if (two ? ends.length < rows : !passed.length) return null;
  const up = ends.filter(([a, b]) => b > a).length,
    down = ends.filter(([a, b]) => b < a).length,
    time = timed(g);
  for (const c of said) {
    if (SAME.test(title.slice(...partOf(title, c)))) continue;
    let good = two ? [up, down] : [];
    if (passed.length) good = [...good, ...passed];
    else {
      const go = wayAt(title, c, time, g.name("v"));
      if (go) {
        // "The old leaflet was quicker on three of four" is said of the first of the two sides, and "than the old one" of the other.
        const before = title.slice(0, go.at),
          of = (words: string): number[] => namesIn(sides, words).map((n) => sides.indexOf(n)),
          subject = of(before),
          than = of(/\bthan\b(.*)$/i.exec(title.slice(go.at))?.[1] ?? ""),
          first = subject.length === 1 ? subject[0] === 0 : !subject.length && than.length === 1 && than[0] === 1;
        good = [(go.way === "more") !== first ? up : down];
      }
    }
    if (c.n === "most" ? good.some((k) => k > rows / 2) : good.includes(c.n)) continue;
    if (!two) return `The title says \u201c${c.text}\u201d, and the picture has no such count of its ${number(rows)} rows on one side of the limit`;
    const are = (k: number): string => `${k ? number(k) : "none"} ${k === 1 ? "is" : "are"}`;
    return `The title says \u201c${c.text}\u201d, and of the picture\u2019s ${number(rows)} rows ${are(down)} lower for \u201c${sides[1]}\u201d than for \u201c${sides[0]}\u201d and ${are(up)} higher`;
  }
  return null;
}
