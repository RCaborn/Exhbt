import type { Checked } from "@/components/graphs/draw";
import { forEach, plural } from "@/components/graphs/draw/text";
import { inside } from "./laid";
import { TIMES } from "./luck-time";
import { amount, dealt, dot, handOf, rare, type Dealt, type Hand, type Luck } from "./luck";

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
  /** For the student alone, beside the switch: what the code can't see from a file, and only they know. */ check: string;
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
  /** "Miles (thousand)", "Rent (\u00a3000)": the number is a thousand times what the first word says, so the whole heading stays. */
  SCALED = /\b(?:tens|hundreds?|thousands?|millions?|billions?|lakhs?)\b|(?<![\d,.])['\u2019]?000s?\b|\((?:[^()]*[^a-z()])?(?:k|m|bn|mn)\)/i,
  full = (s: string): string => (SCALED.test(s) ? s.trim() : bare(s)),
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
  // A graph drawn as it was asked for keeps its unit beside its columns.
  return { unit: c?.unit ?? (g.recipe.form === "asked" ? String(g.recipe.set?.unit ?? "") : ""), times: 1, dp: c?.dp ?? 0 };
}
const measureOf = (g: Checked, l: Luck): string => {
    const n = g.recipe.names;
    return l.by ? (n[l.y![0]!] ?? l.y![0]!) : (n.scale ?? n.what ?? n.measure ?? "");
  },
  nameOf = (g: Checked, l: Luck, s: string) => (l.by ? s : (g.recipe.names[s] ?? s)).replace(/, [^,]*\((?:average|median) [^()]*\)$/, "");

const count = (n: number): string => n.toLocaleString("en-GB"),
  /** Before and after are the one pair a coin can't be fair to: whatever else changed in between went the same way for everybody. */
  PASSED = "This asks only about luck. Time passed between the two as well, and that can change things by itself.",
  /** Both readings are somebody's, and nothing says who had which one first. */
  PRACTICE = "This asks only about luck. Practice or tiredness can change things from one go to the next as well.";
/** How often the deals did as well, in one sentence. */
export function found(d: Pick<Dealt, "as" | "dealt" | "every">, way: Luck["way"], as?: Luck["as"]): string {
  const n = d.dealt.length,
    what = way === "signs" ? "change" : "gap",
    many = !rare(d),
    end = many ? ", so luck alone could do this" : "",
    link = way === "partners",
    big = link ? (as === "slope" || !as ? "as steep a line as this one" : "as strong a link as this one") : `a ${what} as big as this one`;
  if (d.every) {
    const all = way === "signs" ? "ways the coins can fall" : "ways to shuffle them";
    return `${count(d.as)} of the ${count(n)} ${all} ${d.as === 1 ? "gives" : "give"} ${big}, counting the way it really happened${end}.`;
  }
  if (!d.as) return `None of ${count(n)} tries made ${big}.`;
  return link
    ? `In ${count(d.as)} of ${count(n)} tries there was ${big}${end}.`
    : `In ${count(d.as)} of ${count(n)} tries the ${what} was as big as this one${end}.`;
}

/** Both of them in small letters, or both as they stand. */
const inPair = (l: string[], r: Checked["recipe"]): string[] => {
  const low1 = l.map((n) => within(n, r));
  return low1.every((n, i) => n !== l[i] || !/^[A-Z]/.test(n)) ? low1 : l;
};
/** "Cat or dog" and "neither" go in quotation marks beside another "or". */
const apart = (l: string[]): [string, string] =>
  (l.some((n) => /,\s|\s(?:and|or)\s/.test(n)) ? l.map((n) => `\u201c${n}\u201d`) : l) as [string, string];
/** "By phone" and "one-page flow" go in quotation marks where the sentence would run into them. */
const quoted = (l: string[]): string[] =>
  l.some(
    (n) => !n.startsWith("\u201c") && (/^(?:by|in|on|at|with|without|no|not|under|over|after|before|from|for|the|a|an)\s/i.test(n) || words(n) > 2),
  )
    ? l.map((n) => (n.startsWith("\u201c") ? n : `\u201c${n}\u201d`))
    : l;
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
      hand = (what: string) => `So shuffle the ${what}${one === "reading" ? " at random" : ` among the ${many}`}, ${again}, and do that ${often}.`;
    return fits([
      one === "reading"
        ? `If ${x} had nothing to do with ${y}, any one ${y} could as well have gone with any other ${x}. ${hand(`${y} readings`)}`
        : `If ${x} had nothing to do with ${y}, any ${one}\u2019s ${y} could as well have been another\u2019s. ${hand(`${y} readings`)}`,
      `If ${x} had nothing to do with ${y}, any reading of one could have gone with any of the other. ${hand(`${y} readings`)}`,
      `If ${x} had nothing to do with ${y}, any reading of one could have gone with any of the other. ${hand("second")}`,
      `If the two measures had nothing to do with each other, any reading of one could have gone with any of the other. ${hand("second")}`,
    ]);
  }
  const same = `If ${quoted([a, b]).join(" and ")} were really no different,`;
  if (l.way === "signs") {
    const rest = `each ${one}\u2019s two readings could as well have been swapped. To try it, toss a coin for each ${one}, swap the two on heads and find the ${l.as === "mean" ? "average" : "middle"} change. Do that ${often}.`;
    return fits([`${same} ${rest}`, `${same.replace("were really no", "were no")} ${rest}`, `If the two were really no different, ${rest}`]);
  }
  const what = low(short(measureOf(g, l), 5, "reading")),
    mids = l.as === "mean" ? "averages" : "middles",
    rest = `So shuffle the ${h.way === "labels" ? count(h.a.length + h.b.length) : ""} ${many} into two groups of the same sizes, measure the gap between their ${mids}, and do that ${often}.`;
  return fits([
    `${same} any ${one}\u2019s ${what} could as well have come from either group. ${rest}`,
    `${same} any ${one} could as well have been in either group. ${rest}`,
    `If the two groups were really no different, any ${one} could as well have been in either. ${rest}`,
    `If the groups were really no different, any reading could as well have come from either. ${rest}`,
  ]);
}
/** A write-up seldom says that two rows are one person's, so the student is asked. */
function checkOf(g: Checked, l: Luck): string {
  const { one, many } = rowOf(g, l.way);
  return `This takes every ${one} as separate from the rest. Switch it off if one person, place or batch is behind more than one of the ${many}${l.way === "labels" || l.way === "shares" ? ", or if one group was done all together" : ""}, or if you picked this result out of several.`;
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
    // What the pile is of: its unit, or the measure's own name first where it has none.
    named =
      !inUnit || SCALED.test(measureOf(g, l)) ? short(measureOf(g, l), 6, "") || (SCALED.test(measureOf(g, l)) ? full(measureOf(g, l)) : "") : "",
    head = (s: string) =>
      named ? `${SCALED.test(measureOf(g, l)) ? full(measureOf(g, l)) : named}: ${s.charAt(0).toLowerCase()}${s.slice(1)}` : `${s}${inUnit}`,
    scale = link
      ? named1
        ? "Strength of the link, from \u22121 to 1"
        : `Slope of the line: ${low(full(y))}${yu ? `, ${yu}` : ""}, ${slopeOf(x, xu)}`
      : l.way === "signs"
        ? head(`${l.as === "mean" ? "Average" : "Middle"} change from ${a} to ${b}`)
        : l.way === "shares"
          ? "Gap between the two shares, percentage points"
          : head(`Gap between the two groups\u2019 ${l.as === "mean" ? "averages" : "middles"}`);
  return {
    ask: asks(g, l, pile, h),
    check: checkOf(g, l),
    found: `${found(pile, l.way, l.as)}${l.way === "signs" && (TIMES.test(a) || TIMES.test(b)) ? ` ${PASSED}` : l.practice ? ` ${PRACTICE}` : ""}`,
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
  if (SCALED.test(x)) return `for each 1 more of ${low(x)}`;
  const each = forEach(1, u, false, bare(x));
  return each === "for each 1 more" ? `for each 1 more of ${low(bare(x))}` : u ? `${each} more of ${low(bare(x))}` : each;
};
/** Two figures that count, for a slope. */
const places3 = (v: number): number => (v ? Math.max(0, Math.min(6, 1 - Math.floor(Math.log10(Math.abs(v))))) : 2);
