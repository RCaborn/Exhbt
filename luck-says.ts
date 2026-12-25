import type { Checked } from "./draw";
import { forEach, plural } from "./draw/text";
import { inside } from "./laid";
import { amount, dealt, dot, handOf, rare, type Dealt, type Hand, type Luck } from "./luck";
import type { Test } from "./luck-tests";

/**
 * Every word of "Could it be luck?", all from the graph's own names and rows. No sentence says that a finding is right: only how often luck does as
 * well. None has "p", "significant" or "proves" in it, but the ones for the student, who may have typed a p-value themselves.
 */
export type Says = {
  /** The idea in one or two sentences, at most 45 words. */ ask: string;
  /** What came of it, with the count. */ found: string;
  /** What the pile lies along. */ scale: string;
  /** Which way the pile's two sides lie: "Cache on lower", "Cache on higher". Left out for a link. */ sides?: [string, string];
  /** What really happened, as the marked line's name: "\u2212780 ms". */ real: string;
  /** What pressing dot `k` says, from 0: "Deal 417: 4 mm". */ press: (k: number) => string;
  /** For a page that makes that sentence itself, with `dot` of luck.ts. */ dp: number;
  unit: string;
  /** How many of the graph's own units make one of `unit`: 60 for a time kept in minutes and said in seconds. */ times: number;
};

/** A name inside a sentence: "cache on" and "one-page flow", and "January", "Outlet A" and "Leeds" as they are. */
const within = (t: string, r: Checked["recipe"]): string =>
    /^\S+\s.*\b[A-Z]/.test(t) ? t : inside(t, /\s|-/.test(t) ? t.toLowerCase() : `${r.title} ${r.note ?? ""} ${Object.values(r.names).join(" ")}`),
  low = (s: string): string => (/^[A-Z][a-z]/.test(s) || /^A /.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s),
  /** A measure's name without what hangs on it: "Operation span total, out of 30". */
  bare = (s: string): string =>
    s
      .replace(/\s*\([^()]*\)\s*$/, "")
      .split(/[,;:]\s/)[0]!
      .trim(),
  words = (s: string): number => s.split(/\s+/).filter(Boolean).length,
  /** "Burned" and "open" are headings and no names of a thing. */
  DONE = /^(?:\w+ed|open|shut|sold|won|lost|run|slept|spent|read|drunk|eaten|grown|seen|heard|made|held|kept)$/i,
  short = (s: string, most: number, other: string): string => (s && words(bare(s)) <= most && !DONE.test(bare(s)) ? bare(s) : other);
/** Words for a row that say nothing of what it is. */
const VAGUE = /^(?:rows?|readings?|cases?|records?|entr(?:y|ies)|items?|things?|values?|responses?|)$/i;
type Names = { one: string; many: string };
function rowOf(g: Checked, way: Luck["way"]): Names {
  const n = g.recipe.names,
    one = low(n.row ?? "");
  if (way === "shares") {
    // "Stories framed as threat", "Succeeded, % of claims": where the row has no name of its own, its scale does.
    const of1 = /\b(?:share|%|per cent) of (?:the |all )?([a-z]+s)\b/i.exec(n.scale ?? "")?.[1]?.toLowerCase();
    return VAGUE.test(one) || (g.recipe.y.length === 2 && one === low(n[g.recipe.x ?? ""] ?? ""))
      ? { one: "case", many: of1 && !/^(?:cases|parts)$/.test(of1) ? of1 : "cases" }
      : { one, many: n.rows && n.rows !== n.row ? low(n.rows) : plural(one, 2) };
  }
  return VAGUE.test(one) ? { one: "reading", many: "readings" } : { one, many: n.rows && n.rows !== n.row ? low(n.rows) : plural(one, 2) };
}
/** The unit a column's gap is said in, and how many of them make one of its own. A time kept in minutes is said in seconds. */
function unitOf(g: Checked, l: Luck): { unit: string; times: number; dp: number } {
  if (l.way === "shares") return { unit: "points", times: 1, dp: 1 };
  const data = g.data ?? (g.recipe.data && "in" in g.recipe.data ? g.recipe.data.in : undefined),
    c = data?.cols.find((q) => q.name === (l.by ? l.y?.[0] : l.b)),
    clock = c?.say?.some((t) => /^\s*\d+:[0-5]\d(?:\.\d+)?\s*$/.test(t)) ?? false;
  if (clock)
    return /\bhours?\b/i.test(`${g.recipe.names.scale ?? ""} ${g.recipe.names[l.b] ?? ""}`)
      ? { unit: "min", times: 60, dp: 0 }
      : { unit: "s", times: 60, dp: 1 };
  return { unit: c?.unit ?? "", times: 1, dp: c?.dp ?? 0 };
}
const measureOf = (g: Checked, l: Luck): string => {
    const n = g.recipe.names;
    return l.by ? (n[l.y![0]!] ?? l.y![0]!) : (n.scale ?? n.what ?? n.measure ?? "");
  },
  nameOf = (g: Checked, l: Luck, s: string) => (l.by ? s : (g.recipe.names[s] ?? s)).replace(/, [^,]*\((?:average|median) [^()]*\)$/, "");

const count = (n: number): string => n.toLocaleString("en-GB");
/** How often the deals did as well, in one sentence. */
export function found(d: Pick<Dealt, "as" | "dealt" | "every">, way: Luck["way"], as?: Luck["as"]): string {
  const n = d.dealt.length,
    what = way === "signs" ? "change" : "gap",
    many = !rare(d),
    end = many ? ", so luck alone could do this" : "",
    link = way === "partners",
    big = link ? (as === "slope" || !as ? "as steep a line as this one" : "as strong a link as this one") : `a ${what} as big as this one`;
  if (d.every) {
    const all = way === "signs" ? "ways the coins can fall" : "ways to deal them";
    return `${count(d.as)} of the ${count(n)} ${all} ${d.as === 1 ? "gives" : "give"} ${big}, counting the way it really happened${end}.`;
  }
  if (!d.as) return `None of ${count(n)} deals made ${big}.`;
  return link
    ? `In ${count(d.as)} of ${count(n)} deals there was ${big}${end}.`
    : `In ${count(d.as)} of ${count(n)} deals the ${what} was as big as this one${end}.`;
}

/** Both of them in small letters, or both as they stand. */
const inPair = (l: string[], r: Checked["recipe"]): string[] => {
  const low1 = l.map((n) => within(n, r));
  return low1.every((n, i) => n !== l[i] || !/^[A-Z]/.test(n)) ? low1 : l;
};
/** "Cat or dog" and "neither" go in quotation marks beside another "or". */
const apart = (l: string[]): [string, string] =>
  (l.some((n) => /,\s|\s(?:and|or)\s/.test(n)) ? l.map((n) => `\u201c${n}\u201d`) : l) as [string, string];
/** What the counted ones have in common, in the graph's own word for it: "counted as \u201cwon\u201d". */
function countedAs(g: Checked, l: Luck): string {
  const y = l.y?.[0] ?? "",
    name = bare(g.recipe.names[y] ?? y),
    word = l.y?.length === 1 && l.yes && !/^(?:yes|y|true|1|x)$/i.test(l.yes) ? l.yes : name;
  return word && words(word) <= 4 ? `counted as \u201c${low(word)}\u201d` : "counted here";
}
function asks(g: Checked, l: Luck, d: Dealt, h: Hand): string {
  const { one, many } = rowOf(g, l.way),
    [a, b] = apart(inPair([nameOf(g, l, l.a), nameOf(g, l, l.b)], g.recipe)),
    often = d.every ? `in all ${count(d.dealt.length)} ways` : "1,000 times",
    fits = (l1: string[]): string => l1.find((s) => words(s) <= 45) ?? l1.at(-1)!;
  if (l.way === "shares" && h.way === "shares") {
    const yes = h.a[0] + h.b[0],
      all = h.a[1] + h.b[1],
      as = countedAs(g, l),
      rest = `So hand those ${count(yes)} out again among all ${count(all)}, compare the two shares again, and do that ${often}.`;
    return fits([
      `If ${a} and ${b} were really no different, the ${count(yes)} ${many} ${as} could as well have fallen in either group. ${rest}`,
      `If the two groups were really no different, the ${count(yes)} ${many} ${as} could as well have fallen in either. ${rest}`,
    ]);
  }
  if (l.way === "partners") {
    const x = low(short(g.recipe.names[l.a] ?? l.a, 6, "the first measure")),
      y = low(short(g.recipe.names[l.b] ?? l.b, 6, "the second measure")),
      again = l.as === "slope" ? "draw the line again" : "see how strong the link is",
      hand = (what: string) =>
        `So deal the ${what} out again${one === "reading" ? " at random" : ` among the ${many}`}, ${again}, and do that ${often}.`;
    return fits([
      one === "reading"
        ? `If ${x} had nothing to do with ${y}, any one ${y} could as well have gone with any other ${x}. ${hand(`${y} readings`)}`
        : `If ${x} had nothing to do with ${y}, any ${one}\u2019s ${y} could as well have been another\u2019s. ${hand(`${y} readings`)}`,
      `If ${x} had nothing to do with ${y}, any reading of one could have gone with any of the other. ${hand(`${y} readings`)}`,
      `If ${x} had nothing to do with ${y}, any reading of one could have gone with any of the other. ${hand("second")}`,
      `If the two measures had nothing to do with each other, any reading of one could have gone with any of the other. ${hand("second")}`,
    ]);
  }
  if (l.way === "signs") {
    const rest = `could as well have been swapped. So toss a coin for each ${one}, swap the two if it lands heads, find the ${l.as === "mean" ? "average" : "middle"} change again, and do that ${often}.`;
    return fits([
      `If it were all the same, ${a} or ${b}, each ${one}\u2019s two readings ${rest}`,
      `If it were all the same which was which, each ${one}\u2019s two readings ${rest}`,
    ]);
  }
  const what = low(short(measureOf(g, l), 5, "reading")),
    by = low(short(g.recipe.names[l.by ?? ""] ?? "", 3, "group")),
    mids = l.as === "mean" ? "averages" : "middles",
    rest = `So deal the ${h.way === "labels" ? count(h.a.length + h.b.length) : ""} ${many} out again into two groups of the same sizes, measure the gap between their ${mids}, and do that ${often}.`,
    // Where the rows were copied out group by group, the groups' column has the rows' own name.
    who = /^(?:group|condition|name)$/.test(by) || by === one ? "the group" : `the ${by}`;
  return fits([
    `If ${who} made no difference, any ${one}\u2019s ${what} could as well have come from either group, ${a} or ${b}. ${rest}`,
    `If ${who} made no difference, any ${one}\u2019s ${what} could as well have come from either group. ${rest}`,
    `If ${a} or ${b} made no difference, any ${one} could as well have been in either group. ${rest}`,
    `If ${who} made no difference, any ${one} could as well have been in either. ${rest}`,
    `If the group made no difference, any reading could as well have come from either. ${rest}`,
  ]);
}
/** All of the words, from the graph and its deals. Null where the rows no longer hold the question. */
export function saysOf(g: Checked, l: Luck | undefined = g.recipe.luck, d?: Dealt): Says | null {
  const data = g.data ?? (g.recipe.data && "in" in g.recipe.data ? g.recipe.data.in : undefined),
    h = l && data ? handOf(l, data) : null;
  if (!l || !h) return null;
  const pile = d ?? dealt(h),
    { unit, times, dp: own } = unitOf(g, l),
    [a, b] = [nameOf(g, l, l.a), nameOf(g, l, l.b)],
    link = l.way === "partners",
    named1 = link && l.as !== "slope",
    // As many places as tell the deals apart, and no more than one past the file's own.
    dp =
      l.way === "shares"
        ? 1
        : named1
          ? 2
          : link
            ? places3(pile.real)
            : times > 1
              ? own
              : own + (Math.abs(pile.real * 10 ** own - Math.round(pile.real * 10 ** own)) > 1e-6 ? 1 : 0),
    u = named1 ? "" : link ? "" : unit,
    inUnit = u ? `, ${u === "points" ? "percentage points" : u}` : "",
    x = g.recipe.names[l.a] ?? l.a,
    y = g.recipe.names[l.b] ?? l.b,
    [xu, yu] = [l.a, l.b].map((n) => data!.cols.find((c) => c.name === n)?.unit ?? ""),
    scale = link
      ? named1
        ? "Strength of the link, from \u22121 to 1"
        : `Slope of the line: ${low(bare(y))}${yu ? `, ${yu}` : ""}, ${slopeOf(x, xu)}`
      : l.way === "signs"
        ? `${l.as === "mean" ? "Average" : "Middle"} change from ${a} to ${b}${inUnit}`
        : l.way === "shares"
          ? "Gap between the two shares, percentage points"
          : `Gap between the two groups\u2019 ${l.as === "mean" ? "averages" : "middles"}${inUnit}`;
  return {
    ask: asks(g, l, pile, h),
    found: found(pile, l.way, l.as),
    scale,
    ...(link ? {} : { sides: [`${b} lower`, `${b} higher`] as [string, string] }),
    real: amount(pile.real * times, dp, u),
    press: (k) => dot(k, pile.dealt[k]! * times, dp, u),
    dp,
    unit: u,
    times,
  };
}
/** "for each 1% of private rent", "for each minute of phone in bed" would need the grammar of any heading, so where the unit isn't its own the measure is named. */
const slopeOf = (x: string, u?: string): string => {
  const each = forEach(1, u, false, bare(x));
  return each === "for each 1 more" ? `for each 1 more of ${low(bare(x))}` : u ? `${each} more of ${low(bare(x))}` : each;
};
/** Two figures that count, for a slope. */
const places3 = (v: number): number => (v ? Math.max(0, Math.min(6, 1 - Math.floor(Math.log10(Math.abs(v))))) : 2);

/* ---------------- for the student ---------------- */

const NOT = "so readers aren\u2019t offered \u201cCould it be luck?\u201d";
export const tooSmall = (way: Luck["way"], n: number, least: number): string =>
  way === "signs"
    ? `There are ${n} pairs of readings here and luck can only be judged from ${least} or more, ${NOT}.`
    : way === "partners"
      ? `There are ${n} points here and luck can only be judged from ${least} or more, ${NOT}.`
      : `One of the two groups has only ${n} ${way === "shares" ? "in it" : "readings"} and luck can only be judged from ${least} or more, ${NOT}.`;
export const tooMany = (most: number): string =>
  `There are more than ${count(most)} readings here, too many to deal out on a reader\u2019s phone, ${NOT}.`;
/** The student's test and the deals don't say the same. */
export const disagree = (t: Test, d: Pick<Dealt, "as" | "dealt" | "every">): string =>
  `Your write-up gives ${t.said}, and when the readings are dealt out again at random ${d.as ? count(d.as) : "none"} of ${count(d.dealt.length)} deals ${d.as === 1 ? "does" : "do"} as well, which doesn\u2019t fit it, ${NOT}.`;
