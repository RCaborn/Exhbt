import { book, dayNumber, monthOf, MONTH, normaliseUnit, squash, unitFactor } from "./num";
import type { Stat } from "./plan";

/**
 * What a copied name means in a file. The write-up says "Under 30 min", the file "Less than 30 minutes";
 * it says "Women", the file "F"; "20 s rest" is the level 20, and "26 or more" is a stretch of a column.
 * Every answer here is about words alone. Whether the numbers agree is found out in behind.ts.
 */

/* ---------------- words ---------------- */

const LONG = book({
  wk: "week",
  wks: "week",
  yr: "year",
  yrs: "year",
  hr: "hour",
  hrs: "hour",
  h: "hour",
  min: "minute",
  mins: "minute",
  s: "second",
  sec: "second",
  secs: "second",
  d: "day",
  temp: "temperature",
  avg: "average",
  pct: "%",
  percent: "%",
  percentage: "%",
  no: "no",
  women: "female",
  woman: "female",
  girls: "female",
  girl: "female",
  f: "female",
  females: "female",
  men: "male",
  man: "male",
  boys: "male",
  boy: "male",
  m: "male",
  males: "male",
  pre: "before",
  baseline: "before",
  prior: "before",
  until: "before",
  post: "after",
  since: "after",
  from: "after",
  following: "after",
  under: "less",
  below: "less",
  fewer: "less",
  over: "more",
  above: "more",
  greater: "more",
  plus: "more",
  upwards: "more",
  older: "more",
  younger: "less",
  y: "yes",
  true: "yes",
  n: "no",
  false: "no",
  none: "no",
  without: "no",
  not: "no",
  non: "no",
  neither: "no",
  first: "1",
  second: "2",
  third: "3",
  fourth: "4",
  fifth: "5",
  sixth: "6",
  one: "1",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
  ten: "10",
  eleven: "11",
  twelve: "12",
});
/** Words that say little about which one is meant. */
const SMALL = new Set([
  "the",
  "a",
  "an",
  "of",
  "in",
  "on",
  "at",
  "to",
  "for",
  "and",
  "or",
  "by",
  "per",
  "each",
  "than",
  "is",
  "was",
  "were",
  "with",
  "as",
  "it",
  "all",
  "our",
  "my",
  "their",
]);
export const small = (w: string) => SMALL.has(w);
export type Words = {
  words: string[];
  nums: number[];
  /** Its only numbers are stuck to letters: "TC4", "V1". They are codes, and count for less. */ coded?: boolean;
};
const kept = new Map<string, Words>();
export function wordsOf(s: string): Words {
  const old = kept.get(s);
  if (old) return old;
  const words: string[] = [],
    nums: number[] = [],
    codes: number[] = [],
    t = s
      .normalize("NFKC")
      .replace(/[\u2212\u2013\u2014]/g, "-")
      .replace(/\bper cent\b/gi, "%")
      .replace(/\b(per|a|each|every) second\b/gi, "$1 sec")
      .replace(/(\d),(?=\d{3}\b)/g, "$1");
  for (const m of t.matchAll(/\d+(?:\.\d+)?|\.\d+|[A-Za-z\u00b5\u03bc\u0394]+(?:'[a-z]+)?|[%£+<>]/g)) {
    let w = m[0];
    if (/^[\d.]/.test(w)) {
      (/[A-Za-z]/.test(t[m.index - 1] ?? "") ? codes : nums).push(Number(w));
      continue;
    }
    // A capital on its own is a name ("Model A"); a small "a" is only a word.
    const capital = /^[A-Z]$/.test(w) && !/^[FMYN]$/.test(w);
    w = w.toLowerCase();
    if (w === "+" || w === ">") w = "more";
    else if (w === "<") w = "less";
    const l = capital ? w : (LONG[w] ?? w);
    if (/^\d+$/.test(l)) nums.push(Number(l));
    else words.push(capital ? `=${l}` : l);
  }
  const out: Words = nums.length || !codes.length ? { words, nums } : { words, nums: codes, coded: true };
  if (kept.size > 4000) kept.clear();
  kept.set(s, out);
  return out;
}
/** How alike two words are: the same, one cut short from the other ("excl", "excluding"), or two forms of one word. */
export function kin(a: string, b: string): number {
  if (a === b) return 1;
  if (a.startsWith("=") || b.startsWith("=")) return a.replace("=", "") === b.replace("=", "") ? 1 : 0;
  const [p, q] = a.length <= b.length ? [a, b] : [b, a];
  if (p.length < 3) return 0;
  if (q.startsWith(p)) return p.length === 3 && q.length < 6 && q !== `${p}s` ? 0.5 : 0.9;
  let n = 0;
  while (n < p.length && p[n] === q[n]) n++;
  return n >= 5 || (n >= 4 && n >= p.length - 1) ? 0.8 : 0;
}
/** "Q3. Hours of sleep" and "3) Hours of sleep" without the question's number. */
export const unnumbered = (heading: string): string => heading.replace(/^\s*(?:Q\s?)?\d{1,3}(?:[._]\d{1,2})?[.):]\s+(?=.*[A-Za-z]{2})/i, "");
/** "Members (n = 23)" without its count. "List n = 16" beside "List n = 64" needs its own: the caller sees to that. */
export const uncounted = (name: string): string => name.replace(/\s*[([]?\s*\bn\s*=\s*\d[\d,]*\s*[)\]]?\s*$/i, "").trim() || name;
/** How much each word tells one name from the rest: nothing when they all say it. */
function telling(all: Words[]): (w: string) => number {
  const n = new Map<string, number>();
  for (const q of all) for (const w of new Set(q.words)) n.set(w, (n.get(w) ?? 0) + 1);
  return (w) => (all.length < 2 ? 1 : (all.length - (n.get(w) ?? 1)) / (all.length - 1)) * (SMALL.has(w) ? 0.15 : 1);
}
const part = (from: Words, into: Words, tell: (w: string) => number): [number, number] => {
  let got = 0,
    all = 0;
  for (const w of from.words) {
    const k = tell(w);
    if (k <= 0) continue;
    all += k;
    got += k * into.words.reduce((m, q) => Math.max(m, kin(w, q)), 0);
  }
  return [got, all];
};
const numsAlike = (a: number[], b: number[]) => {
  const A = new Set(a),
    B = new Set(b);
  let n = 0;
  for (const v of A) if (B.has(v)) n++;
  return n / (A.size + B.size - n);
};

/** How well each name says each level, 0 to 1. Only what tells the names apart, and the levels apart, is counted. */
export function table(names: string[], levels: string[]): number[][] {
  const N = names.map(wordsOf),
    L = levels.map(wordsOf),
    tn = telling(N),
    tl = telling(L);
  const common = (all: Words[]) => (all.length < 2 ? [] : (all[0]?.nums ?? []).filter((v) => all.every((q) => q.nums.includes(v)))),
    cn = common(N),
    cl = common(L);
  return N.map((n) =>
    L.map((l) => {
      const a = n.nums.filter((v) => !cn.includes(v)),
        b = l.nums.filter((v) => !cl.includes(v)),
        [g1, w1] = part(n, l, tn),
        [g2, w2] = part(l, n, tl);
      let num = 0,
        has = 0;
      if (a.length && b.length) {
        num = numsAlike(a, b) * (!!n.coded === !!l.coded ? 1 : 0.6);
        if (!num) return 0;
        has = 1.5;
      }
      const f = (g: number, w: number) => (w + has ? (g + num * has) / (w + has) : 0),
        x = f(g1, w1),
        y = f(g2, w2);
      // Numbers on one side only: the words have to carry it.
      return (0.6 * Math.max(x, y) + 0.4 * Math.min(x, y)) * (!!a.length !== !!b.length && !has ? 0.8 : 1);
    }),
  );
}
const NOT = /\b(?:no|not|non|without|other|others|never|none|neither|rest|remaining|un\w+|out|off)\b/i;
const YES = /^(?:yes|y|true|1)$/i,
  NO = /^(?:no|n|false|0)$/i;
export type Named = { at: number[]; score: number };
/** Which level each name means, when its words say so: each name a level of its own, or null. */
export function named(names: string[], levels: string[], col = ""): Named | null {
  const k = names.length,
    L = levels.length;
  if (k > L || !k) return null;
  // "Rise areas" and "Other areas" are Yes and No under a heading that says "rise_area".
  if (k === 2 && L === 2 && levels.some((l) => YES.test(l)) && levels.some((l) => NO.test(l))) {
    const h = wordsOf(col),
      s = names.map((n) => {
        const [g, w] = part(wordsOf(n), h, telling(names.map(wordsOf)));
        return w ? g / w : 0;
      }),
      no = names.map((n) => NOT.test(n)),
      yes = levels.findIndex((l) => YES.test(l));
    const i = no[0] !== no[1] && Math.max(...s) > 0.3 ? (no[0] ? 1 : 0) : Math.abs(s[0]! - s[1]!) > 0.4 ? (s[0]! > s[1]! ? 0 : 1) : -1;
    if (i >= 0) return { at: [0, 1].map((j) => (j === i ? yes : 1 - yes)), score: 0.8 };
  }
  const T = table(names, levels),
    at = new Array<number>(k).fill(-1),
    used = new Set<number>(),
    pairs = T.flatMap((r, i) => r.map((s, l) => ({ i, l, s })))
      .filter((q) => q.s >= 0.45)
      .sort((a, b) => b.s - a.s || Math.abs(a.i - a.l) - Math.abs(b.i - b.l));
  let sum = 0,
    got = 0;
  for (const q of pairs)
    if (at[q.i]! < 0 && !used.has(q.l)) {
      at[q.i] = q.l;
      used.add(q.l);
      sum += q.s;
      got++;
    }
  // Two names, two levels and one of them plain: the other is the other.
  if (got === k - 1 && k === L && k <= 3 && sum / got >= 0.6) {
    const i = at.indexOf(-1);
    at[i] = levels.findIndex((_, l) => !used.has(l));
    return { at, score: (sum + 0.3) / k };
  }
  if (got === k) return { at, score: sum / k };
  // Codes of a letter or two that begin each name: M, W, I for Madder, Weld, Indigo.
  if (levels.every((l) => /^[A-Za-z]{1,2}$/.test(l.trim()))) {
    const c = names.map((n) => levels.findIndex((l) => n.toLowerCase().startsWith(l.trim().toLowerCase())));
    if (c.every((v) => v >= 0) && new Set(c).size === k && k >= 2) return { at: c, score: 0.6 };
  }
  return null;
}
/** How far a heading is what the measure speaks of: the words they share, either way round. "RT" is "reaction time". */
export function about(said: string, heading: string): number {
  const a = wordsOf(said),
    b = wordsOf(heading);
  if (!b.words.length) return 0;
  const tell = (w: string) =>
      SMALL.has(w) || /^(?:mean|average|median|total|number|%)$/.test(w) ? 0 : /^(?:second|minute|hour|day|week|year|£)$/.test(w) ? 0.4 : 1,
    [g1, w1] = part(b, a, tell),
    [g2, w2] = part(a, b, tell);
  let x = w1 ? g1 / w1 : 0;
  const y = w2 ? g2 / w2 : 0;
  const first = a.words
    .filter((w) => tell(w) > 0)
    .map((w) => w.replace("=", "")[0])
    .join("");
  for (const w of b.words) if (w.length >= 2 && w.length <= 4 && first.includes(w) && !a.words.includes(w)) x = Math.max(x, 0.7);
  // One long word that holds another: "ospan_total" and "operation span".
  if (x < 0.5) for (const w of b.words) if (w.length >= 5) for (const q of a.words) if (q.length >= 4 && w.endsWith(q)) x = Math.max(x, 0.7);
  return Math.min(1, 0.7 * x + 0.3 * y);
}

/* ---------------- statistics ---------------- */

const STAT_WORDS: [Stat, RegExp][] = [
  ["median", /\bmedian\b|\bp ?50\b|\b50th\b|\bmiddle (?:one|value|time)\b/i],
  ["p75", /\bp ?75\b|\b75th\b|\bupper quartile\b/i],
  ["p90", /\bp ?90\b|\b90th\b/i],
  ["p95", /\bp ?95\b|\b95th\b|\b95 in (?:every )?100\b|\b19 in (?:every )?20\b|\bslowest 5%/i],
  ["p99", /\bp ?99\b|\b99th\b|\b99 in (?:every )?100\b|\bslowest 1%/i],
  ["mean", /\b(?:mean|average|averaged|avg)\b/i],
  ["total", /\b(?:total|sum|altogether|added (?:together|up)|combined|in all)\b/i],
  ["highest", /\b(?:highest|max(?:imum)?|peak|largest|longest|slowest|greatest|biggest|hottest|most|top|best)\b/i],
  ["lowest", /\b(?:lowest|min(?:imum)?|smallest|shortest|fastest|quickest|least|coldest|worst)\b/i],
  ["first", /\b(?:first|start(?:ing)?|initial|opening)\b/i],
  ["last", /\b(?:last|end(?:ing)?|final|closing)\b/i],
  ["count", /\b(?:number of|count(?:s|ed)?|how many)\b/i],
  ["share", /%|\bper ?cent|\bshare\b|\bproportion\b|\baccuracy\b/i],
  ["rate", /\bper [\d,]+\b|\bper (?:hundred|thousand|million)\b|\bin every\b|\bfor every\b/i],
];
/** The statistic some words name first, in the order that tells most. */
export const statSaid = (s: string): Stat | null => STAT_WORDS.find(([, re]) => re.test(s))?.[0] ?? null;
/** Every name a statistic of the same readings: "p50 (median)", "p95"; or null. */
export function statsOf(names: string[]): Stat[] | null {
  if (names.length < 2) return null;
  const out = names.map((n) => {
    const s = statSaid(n);
    return s && !["count", "share", "rate", "first", "last"].includes(s) ? s : null;
  });
  return out.every((s): s is Stat => !!s) && new Set(out).size === names.length && out.some((s) => /^p\d|^me/.test(s!)) ? out : null;
}

/* ---------------- stretches ---------------- */

export type Stretch = { lo: number; hi: number; /** The end itself isn't in it: "over 26". */ openLo?: boolean; openHi?: boolean };
const NUM = "[-\u2212]?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?",
  val = (s: string) => Number(s.replace(/,/g, "").replace("\u2212", "-"));
const BOTH = new RegExp(`(?<![\\d.])(${NUM})\\s*[^\\d\\s,;()-]{0,12}\\s*(?:to|-|\u2013|\u2014|until|through|and)\\s*[£$€]?(${NUM})`, "i");
const UP = new RegExp(`(?:\\b(?:over|more than|above|greater than|after|older than|longer than|later than|beyond)|>)\\s*[£$€]?(${NUM})`, "i"),
  FROM = new RegExp(
    `(?:\\b(?:at least|from|since)|\u2265|>=)\\s*[£$€]?(${NUM})|(?<![\\d.])(${NUM})\\s*[^\\d,;()]{0,14}?\\s*(?:\\+|\\bor (?:more|over|above|older|later|longer|higher|greater)|\\band (?:over|above|older|up|upwards|more|after)|\\bupwards|\\bonwards)`,
    "i",
  );
const DOWN = new RegExp(`(?:\\b(?:under|less than|below|fewer than|before|younger than|shorter than|earlier than)|<)\\s*[£$€]?(${NUM})`, "i"),
  UPTO = new RegExp(
    `(?:\\b(?:up to|at most|no more than|until)|\u2264|<=)\\s*[£$€]?(${NUM})|(?<![\\d.])(${NUM})\\s*[^\\d,;()]{0,14}?\\s*(?:\\bor (?:less|fewer|under|below|younger|earlier|shorter|lower)|\\band (?:under|below|younger|less))`,
    "i",
  );
export function stretch(name: string): Stretch | null {
  const s = squash(name.replace(/(\d)\s*[\u2013\u2014]\s*(\d)/g, "$1-$2"));
  let m = BOTH.exec(s);
  if (m) {
    const lo = val(m[1]!),
      hi = Math.abs(val(m[2]!)) === val(m[2]!) || /to|and/.test(m[0]) ? val(m[2]!) : -val(m[2]!);
    return hi > lo ? { lo, hi } : null;
  }
  if ((m = FROM.exec(s))) return { lo: val(m[1] ?? m[2]!), hi: Infinity };
  if ((m = UPTO.exec(s))) return { lo: -Infinity, hi: val(m[1] ?? m[2]!) };
  if ((m = UP.exec(s))) return { lo: val(m[1]!), hi: Infinity, openLo: true };
  if ((m = DOWN.exec(s))) return { lo: -Infinity, hi: val(m[1]!), openHi: true };
  return null;
}
/** Every name a stretch of one scale, none over another; or null. `apart` says two of them share an end. */
export function stretches(names: string[]): { at: Stretch[]; apart: boolean } | null {
  if (names.length < 2) return null;
  const at = names.map(stretch);
  if (!at.every((q): q is Stretch => !!q)) return null;
  const o = [...at].sort((a, b) => a.lo - b.lo || a.hi - b.hi);
  let apart = false;
  for (let i = 1; i < o.length; i++) {
    const a = o[i - 1]!,
      b = o[i]!;
    if (a.hi > b.lo) return null;
    if (a.hi === b.lo && !a.openHi && !b.openLo) apart = true;
  }
  return { at, apart };
}
/** Names that are months, quarters, years or stretches of days, as days since 1970 within the days a column holds. */
export function days(names: string[], lo: number, hi: number): Stretch[] | null {
  const year = (d: number) => new Date(d * 864e5).getUTCFullYear(),
    y0 = year(lo),
    y1 = year(hi),
    D = (y: number, m: number, d: number) => dayNumber(y, m, d)!;
  const out: Stretch[] = [];
  let last = -Infinity;
  for (const n of names) {
    const s = squash(n.replace(/[\u2013\u2014\u2212]/g, "-")),
      y = /\b((?:19|20)\d{2})\b/.exec(s)?.[1];
    let a: Stretch | null = null,
      m: RegExpExecArray | null;
    const span = (y2: number, mo: number, k: number): Stretch => ({
      lo: D(y2, mo, 1),
      hi: D(y2 + Math.floor((mo + k) / 12), (mo + k) % 12, 1) - 1 / 86400,
    });
    if ((m = /\b((?:19|20)\d{2})\s*(?:-|to)\s*((?:19|20)?\d{2})\b/.exec(s))) {
      const e = m[2]!.length === 2 ? Number(m[1]!.slice(0, 2) + m[2]) : Number(m[2]);
      a = { lo: D(Number(m[1]), 0, 1), hi: D(e + 1, 0, 1) - 1 / 86400 };
    } else if ((m = /\bQ([1-4])\b/i.exec(s)) && y) a = span(Number(y), (Number(m[1]) - 1) * 3, 3);
    else if (
      (m = new RegExp(`\\b(${MONTH})\\b`, "i").exec(s)) &&
      !/\d{1,2}(?:st|nd|rd|th)?\s*$/.test(s.slice(0, m.index)) &&
      !/^\s*\d{1,2}\b(?!\d)/.test(s.slice(m.index + m[0].length))
    ) {
      const mo = monthOf(m[1]!),
        ys = y ? [Number(y)] : Array.from({ length: y1 - y0 + 1 }, (_, i) => y0 + i),
        at = ys.map((q) => span(q, mo, 1)).filter((q) => q.hi >= lo && q.lo <= hi);
      a = at.find((q) => q.lo > last) ?? at[0] ?? null;
    } else if (y && s.replace(/\D/g, "").length === 4) a = span(Number(y), 0, 12);
    if (!a || a.hi < lo || a.lo > hi || out.some((q) => q.lo <= a!.hi && q.hi >= a!.lo)) return null;
    out.push(a);
    last = a.lo;
  }
  return out;
}

/* ---------------- units ---------------- */

/** What one unit is in another: 1000 for seconds in ms, 0 when they measure two different things, null when one isn't known. */
export function inUnit(from: string | undefined, to: string | undefined): number | null {
  if (!from || !to) return null;
  const a = normaliseUnit(from),
    b = normaliseUnit(to);
  if (a === b || (a === "points" && b === "%") || (a === "%" && b === "points")) return 1;
  return unitFactor(a, b) ?? 0;
}
