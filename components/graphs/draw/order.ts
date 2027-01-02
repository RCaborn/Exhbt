import type { Graph } from "./scene";
import { book } from "./text";
/**
 * The order rows stand in. Names that are steps of one scale keep it: 0%, 1%, 2%; 20 s, 40 s, 60 s; p50 to p99;
 * Monday, Tuesday; low, medium, high. A name that only holds a number ("Room 12", "P07", "36 Villages") is a
 * thing's own name, and things are sorted by what the finding compares.
 */

/** Words that stand in an order of their own. The rows' own order is kept for these: a school year starts in September. */
const RANKS: readonly RegExp[] = [
  /^(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?s?$/i,
  /^(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|spring|summer|autumn|winter)(?:,? (?:term|\d{4}))?$/i,
  /^(?:never|(?:very )?rarely|seldom|sometimes|occasionally|often|very often|usually|mostly|always|daily|weekly|monthly|less often)$/i,
  /^(?:none|no|nothing|little|a little|some|half|most|a lot|lots|all|everything|full)$/i,
  /^(?:very |extra |quite )?(?:low|lower|medium|moderate|middle|mid|high|higher|small|smaller|large|larger|big|bigger|tiny|huge|short|long|light|heavy|dim|normal|bright|dark|cold|cool|warm|hot|slow|fast|thin|thick|weak|strong|narrow|wide|shallow|deep|mild|severe|easy|hard|soft|quiet|loud)$/i,
  /^(?:very |quite |fairly )?(?:poor|bad|fair|average|ok|okay|good|excellent)$/i,
  /^(?:strongly |slightly |somewhat )?(?:disagree|agree)(?: strongly| slightly)?$|^(?:neither|neutral|not sure|don['\u2019]t know)(?: agree nor disagree)?$/i,
  /^(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|last|final)$/i,
  /^(?:before|during|after|baseline|start|middle|end|follow-up)$/i,
  /^(?:early |late )?(?:dawn|morning|midday|noon|afternoon|evening|night|midnight|dusk)$/i,
  /^(?:beginner|novice|intermediate|advanced|expert)s?$/i,
];
/** A number after one of these is a place in a run: Day 3, Year 9, Fold 2. After any other word it is part of a name: Room 12. */
const RUNS =
  /^(?:day|week|month|year|yr|y|quarter|q|term|semester|half|hour|minute|second|run|trial|visit|session|round|stage|phase|step|wave|attempt|go|lap|sprint|rep|set|test|fold|block|cycle|generation|draft|version|v|lesson|chapters?|ch|weeks|days|years|months|ages?|aged|grade|level|ph|size|dose|depth|height|distance|floor|layer|band|quintile|quartile|decile|percentile|fy|temp|temperature)$/i;
/** Units and small words between numbers, which say nothing about which thing it is. */
const JOIN =
  /\b(?:or more|or less|or over|or under|or fewer|and over|and under|and above|and below|up to|at least|at most|less than|more than|fewer than|per cent|percent|under|over|below|above|between|through|about|around|plus|than|from|only|and|to|or)\b/gi;
const TIME: Record<string, number> = book({
  second: 1 / 60,
  sec: 1 / 60,
  s: 1 / 60,
  min: 1,
  minute: 1,
  hour: 60,
  hr: 60,
  h: 60,
  day: 1440,
  week: 10080,
  month: 43800,
  year: 525600,
});
const PERCENTILES = new Set([1, 5, 10, 20, 25, 50, 75, 80, 90, 95, 97.5, 99, 99.9]);

/** Units that are the same measure in larger or smaller steps: 500 Hz stands below 1 kHz. */
const KIN: readonly Record<string, number>[] = [
  { hz: 1, khz: 1e3, mhz: 1e6, ghz: 1e9 },
  { nm: 1e-6, "\u00b5m": 1e-3, um: 1e-3, mm: 1, cm: 10, m: 1e3, km: 1e6 },
  { "\u00b5g": 1e-3, ug: 1e-3, mcg: 1e-3, mg: 1, g: 1e3, kg: 1e6 },
  { "\u00b5l": 1e-3, ml: 1, cl: 10, l: 1e3, litre: 1e3, litres: 1e3 },
  { mv: 1, v: 1e3, kv: 1e6 },
  { ma: 1, a: 1e3 },
  { mw: 1e-3, w: 1, kw: 1e3 },
  { pa: 1, kpa: 1e3, mpa: 1e6, gpa: 1e9 },
  { kb: 1, mb: 1e3, gb: 1e6, tb: 1e9 },
  { nmol: 1e-3, "\u00b5mol": 1, umol: 1, mmol: 1e3, mol: 1e6 },
];
/** Names that are nothing but amounts, in two or more units of one family. */
function onOne(names: readonly string[]): number[] | null {
  const l = names.map((n) => /^(\d[\d,]*(?:\.\d+)?)\s*([a-z\u00b5]{1,6})$/i.exec(n.replace(/\u03bc/g, "\u00b5")));
  if (!l.every(Boolean)) return null;
  const units = l.map((m) => m![2]!.toLowerCase());
  if (new Set(units).size < 2) return null;
  const k = KIN.find((q) => units.every((u) => Object.hasOwn(q, u)));
  if (!k) return null;
  const at = l.map((m, i) => Number(m![1]!.replace(/,/g, "")) * k[units[i]!]!);
  return new Set(at).size === at.length ? at : null;
}

/** Where each name stands on the scale they share, or null when they are things and not steps. */
export function stepsOf(names: readonly string[]): number[] | null {
  if (names.length < 2) return null;
  // "Inland (Chapters 8 to 17)": what is in the brackets may be the order, when every name has some.
  const inside = names.map((n) => /\(([^()]+)\)\s*$/.exec(n)?.[1] ?? "");
  if (inside.every((t) => /\d/.test(t)) && names.every((n) => !/^\(/.test(n))) {
    const at = stepsOf(inside);
    if (at) return at;
  }
  const clean = names.map((n) =>
    n
      .replace(/\s*\([^)]*\)\s*$/, "")
      .replace(/\u2212/g, "-")
      .trim(),
  );
  for (const r of RANKS) if (clean.every((n) => r.test(n))) return names.map((_, i) => i);
  // "Bright light", "Dim light": the word they share is left out before looking.
  const words = clean.map((n) => n.toLowerCase().split(/\s+/)),
    last = words[0]!.at(-1)!,
    first = words[0]![0]!;
  for (const [cut, ok] of [
    [(w: string[]) => w.slice(0, -1), words.every((w) => w.length > 1 && w.at(-1) === last)],
    [(w: string[]) => w.slice(1), words.every((w) => w.length > 1 && w[0] === first)],
  ] as const)
    if (ok) {
      const rest = words.map((w) => cut(w).join(" "));
      for (const r of RANKS) if (rest.every((n) => r.test(n))) return names.map((_, i) => i);
    }

  const one = onOne(clean);
  if (one) return one;
  const read = clean.map((n) => {
    const nums = [...n.matchAll(/(?<![\w.])-?\d[\d,]*(?:\.\d+)?|(?<=[a-z\u00a3$€<>~\u2264\u2265])\d[\d,]*(?:\.\d+)?/gi)].map((m) => ({
      v: Number(m[0].replace(/,/g, "")),
      at: m.index,
    }));
    const unit = (
      /\d\s*(seconds?|secs?|s|min(?:ute)?s?|hours?|hrs?|h|days?|weeks?|months?|years?)\b/i.exec(n)?.[1] ??
      /(seconds?|secs?|min(?:ute)?s?|hours?|hrs?)\b/i.exec(n)?.[1] ??
      ""
    )
      .toLowerCase()
      .replace(/s$/, "");
    const rest = n
      .toLowerCase()
      .replace(/(?<=\d),(?=\d{3})/g, "")
      .replace(/-?\d+(?:\.\d+)?/g, " # ")
      .replace(JOIN, " ")
      .replace(/[-+<>~\u2264\u2265\u2013,/\u00a3$€%]/g, " ")
      .replace(/\s+/g, " ")
      .replace(/# (?=#)/g, "")
      .trim();
    return { nums, unit, rest };
  });
  // "None" and "No salt" are the bottom of a scale whose other steps have numbers.
  const bare = (i: number) =>
    !read[i]!.nums.length && /^(?:none|no\b.*|zero|control|without\b.*|before\b.*|baseline|unlit|untreated|nothing)$/i.test(clean[i]!);
  const with1 = read.flatMap((q, i) => (q.nums.length ? [i] : []));
  if (with1.length < 2 || !read.every((q, i) => q.nums.length || bare(i))) return null;
  const times = with1.every((i) => TIME[read[i]!.unit] !== undefined),
    word = (t: string) =>
      t
        .replace(/#/g, " ")
        .replace(times ? /\b(?:seconds?|secs?|s|min(?:ute)?s?|hours?|hrs?|h|days?|weeks?|months?|years?)\b/g : /$^/, " ")
        .replace(/\s+/g, " ")
        .trim();
  const left = with1.map((i) => word(read[i]!.rest)),
    same = (a: string, b: string) => a === b || a.replace(/s\b/g, "") === b.replace(/s\b/g, "");
  if (!left.every((t) => same(t, left[0]!))) return null;
  // p50, p95, p99: a percentile has one of a few numbers. P01 and P07 are people.
  if (/^p$/i.test(left[0]!)) {
    if (!with1.every((i) => PERCENTILES.has(read[i]!.nums[0]!.v)) || !/^p\s?\d/i.test(clean[with1[0]!]!) || clean.some((n) => /^p\s?0\d/i.test(n)))
      return null;
  }
  // The word stands before its number in a name, "Site 4", and after it in a measure, "4 mm gap".
  else {
    const lead = /^[^\d#]*/
      .exec(clean[with1[0]!]!)![0]
      .replace(JOIN, " ")
      .replace(/[-+<>~\u2264\u2265£$€\s]+/g, " ")
      .trim();
    if (lead && !RUNS.test(lead.split(" ").at(-1)!)) return null;
  }
  const at = read.map((q, i) => {
    if (!q.nums.length) return -1e12;
    const k = times ? TIME[q.unit]! : 1,
      t = clean[i]!,
      mixed = times ? (firstUnit(t) ?? k) : k,
      v = q.nums[0]!.v * mixed;
    return (
      v +
      (/^(?:under|below|less than|up to|fewer than|<|\u2264)/i.test(t)
        ? -1e-6 * (Math.abs(v) + 1) - (q.nums.length === 1 ? 1e-7 : 0)
        : /^(?:over|above|more than|at least|>|\u2265)/i.test(t)
          ? 1e-6 * (Math.abs(v) + 1)
          : 0)
    );
  });
  return new Set(at).size === at.length ? at : null;
}
/** "30 min to 1 hour" starts in minutes. */
const firstUnit = (t: string) => {
  const u = /^[^\d]*\d[\d,.]*\s*(seconds?|secs?|s|min(?:ute)?s?|hours?|hrs?|h|days?|weeks?|months?|years?)\b/i
    .exec(t)?.[1]
    ?.toLowerCase()
    .replace(/s$/, "");
  return u ? TIME[u || "s"] : undefined;
};

/** A check done again: "Re-audit" comes after the audit, or after the baseline. */
const AGAIN = "re-?(?:audit|test|check|count|measure(?:ment)?|survey|assessment|inspection|visit|sit|run|scan|weigh|examination)(?:ed|ing|s)?";
export const REDONE = new RegExp(
  `^(?:the |first )?${AGAIN}\\b|\\b(?:second|repeat|final) (?:audit|check|count|survey|assessment|inspection|measurement)\\b`,
  "i",
);
const EARLY = /^pre\b|\b(?:before|pre[- ]?test|baseline|at the start)\b/i,
  LATE = /^post\b|\b(?:after|post[- ]?test|follow[- ]?up|at the end)\b/i;
/** "Before the offer" is 0 and "After the offer" is 1, when every name says which it is and both are there. */
export function whenOf(names: readonly string[]): number[] | null {
  const later = (n: string) => LATE.test(n) || REDONE.test(n),
    once = names.some((n) => REDONE.test(n)),
    early = (n: string) =>
      EARLY.test(n) ||
      (once &&
        /^(?:the )?(?:first |initial |original )?(?:audit|test|check|count|survey|assessment|inspection|visit|run|scan|measurement)$/i.test(
          n.trim(),
        )),
    at = names.map((n) => (early(n) === later(n) ? -1 : later(n) ? 1 : 0));
  return at.includes(-1) || !at.includes(0) || !at.includes(1) ? null : at;
}
const STEP = "(\\d[\\d,.]*\\s?[\\p{L}%\\u00b0\\u00b5][^,()\\d]{0,14}?)",
  STEP1 = new RegExp(`^${STEP}(?:, | [-\\u2013/] | (?=\\())([^,]+)$`, "u"),
  STEP2 = new RegExp(`^([^,]*\\p{L}[^,]*?)(?:, | [-\\u2013/] )${STEP}$`, "u");
/** The step and what is left, whichever is said first and however they are parted: "250 Hz, spot 1", "250 Hz (spot 1)", "Spot 1 - 250 Hz". */
function cutStep(n: string): [string, string, string] | null {
  const a = STEP1.exec(n);
  if (a) return [a[0], a[1]!, a[2]!.replace(/^\((.*)\)$/, "$1")];
  const b = STEP2.exec(n);
  return b && [b[0], b[2]!, b[1]!];
}
/** "250 Hz, spot 1", "250 Hz, spot 2", "500 Hz, spot 1": rows that are readings at the steps of one measure stand in its order, and in their own within a step. A name with a number, "Site 4, week 2", is no measure. */
function twoSteps(names: readonly string[]): number[] | null {
  const cut = names.map((n) => cutStep(n.trim())),
    head = [...new Set(cut.map((c) => c?.[1] ?? ""))];
  if (cut.some((c) => !c) || head.length < 3 || names.length < head.length * 2 || /^\d+(?:st|nd|rd|th)\b/i.test(head[0]!)) return null;
  const at = stepsOf(head);
  if (!at) return null;
  const rank = [...at].sort((a, b) => a - b),
    tails = [...new Set(cut.map((c) => c![2]!))],
    t = stepsOf(tails) ?? tails.map((_, i) => i),
    order = [...t].sort((a, b) => a - b);
  return cut.map((c) => rank.indexOf(at[head.indexOf(c![1]!)]!) * tails.length + order.indexOf(t[tails.indexOf(c![2]!)]!));
}
/** "8 kHz" for "8 kHz, spot 3", where all the rows are readings at the steps of one measure. */
export const lastStep = (names: readonly string[], k: number): string | null =>
  twoSteps(names) ? (cutStep(names[k]?.trim() ?? "")?.[1]?.trim() ?? null) : null;
/** The rows in the order they are drawn. What came before is read before what came after, whichever is larger. Steps of a scale that the source has in order, either way, stay as they are; shuffled, they go from the lowest. */
export function inOrder(names: readonly string[], rank: (i: number) => number): number[] {
  const all = names.map((_, i) => i),
    when = whenOf(names);
  if (when) return names.length === 2 ? [when.indexOf(0), when.indexOf(1)] : all;
  const at = stepsOf(names) ?? twoSteps(names);
  if (!at) return all.sort((a, b) => rank(b) - rank(a) || a - b);
  if (at.every((v, i) => !i || v > at[i - 1]!) || at.every((v, i) => !i || v < at[i - 1]!)) return all;
  return all.sort((a, b) => at[a]! - at[b]!);
}

/**
 * Who is dark where the plan names nobody and no number is marked: the one or two the title calls by a word of their own. Standing last
 * is no reason. Where the title calls none of them by name, or all of them, nobody is picked out.
 */
export function inTitle(g: Graph, names: readonly string[]): number[] {
  const all = [...names],
    t = g.words(g.r.title).toLowerCase(),
    // "Cracked tiles leaked" is about the cracked ones. A group called "No cracked tiles" has those words in its name and is what they are held against.
    without = (n: string) => {
      const q = /^(?:no|without|none|not|non|never)\b/i.test(n.trim());
      return q && all.length === 2 && !t.includes(n.trim().toLowerCase());
    },
    at = all.flatMap((n, k) => (!without(n) && g.names(n, all) ? [k] : []));
  return at.length < 3 && at.length < all.length ? at : [];
}

const RETAKE = /^(?:the )?re-?(audit|test|visit|check|survey|count|measur|trial|sit|run)\w*$/i,
  FIRST =
    /^(?:the )?(?:(?:old|then|start)\b|first(?: (?:half|try|go|test|attempt|visit|week|month|term|lesson|session|run|round|draft|time|reading|day|year))?$)/i,
  SECOND =
    /^(?:the )?(?:(?:new|now|end)\b|(?:second|last)(?: (?:half|try|go|test|attempt|visit|week|month|term|lesson|session|run|round|draft|time|reading|day|year))?$)/i;
const MONTH =
  "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
/** A place in time: "2019", "2019/20", "March 2024", "3 May", "week 8". "10 min" is a length of time and "Year 7" a class of children. */
const MOMENT = new RegExp(
  `^(?:(?:early|mid|late|spring|summer|autumn|winter|${MONTH}|\\d{1,2}(?:st|nd|rd|th)?|fy)[ -]?){0,2}(?:${MONTH}|(?:19|20)\\d\\d(?:\\s?[/\u2013-]\\s?\\d{2,4})?)$|^(?:days?|weeks?|months?|terms?|semesters?|visits?|sessions?|rounds?|attempts?|trials?|lessons?|drafts?|versions?) \\d+(?:\\s?(?:to|\u2013|-)\\s?\\d+)?$`,
  "i",
);
/** Which of two names comes first in time, "before the move" or "2019" or "old form", and which after. Null where the names don't say: chalk and no chalk, low and high, or beginner and expert are two sorts, and neither turns into the other. */
export function turnOf(names: readonly string[]): [number, number] | null {
  if (names.length !== 2) return null;
  const [a, b] = names.map((n) => n.trim()) as [string, string],
    w = whenOf(names) ?? (MOMENT.test(a) && MOMENT.test(b) ? (stepsOf(names) ?? [0, 1]) : null);
  if (w && w[0] !== w[1]) return w[0]! < w[1]! ? [0, 1] : [1, 0];
  // "Baseline" and "Re-audit", "Test" and "Retest": the second is the first done again.
  const again = (x: string, y: string): boolean => {
    const m = RETAKE.exec(y);
    return (
      !!m &&
      !RETAKE.test(x) &&
      (EARLY.test(x) ||
        FIRST.test(x) ||
        /^(?:the )?(?:initial|original)\b/i.test(x) ||
        x
          .toLowerCase()
          .replace(/^(?:the|first|initial) /, "")
          .startsWith(m[1]!.toLowerCase().slice(0, 5)))
    );
  };
  if (again(a, b)) return [0, 1];
  if (again(b, a)) return [1, 0];
  return FIRST.test(a) && SECOND.test(b) ? [0, 1] : FIRST.test(b) && SECOND.test(a) ? [1, 0] : null;
}
/** Groups that go together: "Leith, before", "Leith, after", "Crail, before", "Crail, after" are two towns, each at the same two times. */
export type Folded = {
  /** The groups in the order they are drawn, each by its place in what was given. */ at: number[];
  things: string[];
  parts: string[];
  /** The two parts are an earlier and a later one. */ turn: boolean;
};
/** Null where the names aren't two or more things with the same two or more parts. The order given is kept, but what came before stands before what came after. */
export function folded(names: readonly string[]): Folded | null {
  const cut = names.map((n) => /^(.*\S),\s+([^,]+)$/.exec(n.trim()));
  if (names.length < 4 || cut.some((m) => !m)) return null;
  let A = cut.map((m) => m![1]!),
    B = cut.map((m) => m![2]!);
  const own = (l: string[]) => [...new Set(l)];
  if (own(A).length === 2 && turnOf(own(A)) && !turnOf(own(B))) [A, B] = [B, A];
  const things = own(A),
    given = own(B),
    w = turnOf(given),
    parts = w ? w.map((k) => given[k]!) : given;
  if (things.length < 2 || parts.length < 2 || things.length * parts.length !== names.length) return null;
  const at = things.flatMap((t) => parts.map((p) => A.findIndex((a, i) => a === t && B[i] === p)));
  return at.includes(-1) ? null : { at, things, parts, turn: !!w };
}
