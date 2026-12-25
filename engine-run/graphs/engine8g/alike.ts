import { book, monthOf, squash } from "./num";

/**
 * Whether two names mean the same thing. The model is asked to make names plainer ("Random forest" for
 * "forest", "Under 30 min" for "Less than 30 minutes"), so a name is compared word by word, the words
 * that tell the names of one table apart counting for most, and numbers in a name having to be the same.
 */
export type Word = {
  w: string;
  n?: number;
  /** The number of a code: 10 in "H10". */ code?: boolean;
  /** "first" is 1. */ nth?: number;
  /** It is said in hundredths: "5%". */ pc?: boolean;
  /** A unit, a filler, or words in brackets: they seldom tell two names apart. */ small?: boolean;
};

const SAME: string[][] = [
  ["under", "below", "less", "fewer", "lt", "<"],
  ["over", "above", "more", "greater", "plus", "gt", ">", "+"],
  ["none", "no", "zero", "without", "nil", "never", "off"],
  ["male", "men", "man", "boy", "m"],
  ["female", "women", "woman", "girl", "f"],
  ["before", "pre", "baseline", "previous", "old", "first", "original", "start"],
  ["after", "post", "since", "following", "new", "final", "end", "last", "follow"],
  ["mean", "average", "avg", "typical"],
  ["total", "overall", "all", "sum", "both"],
  ["all", "every", "each"],
  ["percent", "%", "pct", "percentage", "share", "rate"],
  ["maximum", "max", "highest", "most", "largest"],
  ["minimum", "min", "lowest", "least", "smallest"],
  ["number", "no", "count", "num", "nr"],
  ["day", "d"],
  ["hour", "h", "hr"],
  ["minute", "min"],
  ["second", "sec", "s"],
  ["week", "wk", "w"],
  ["month", "mth", "mo"],
  ["year", "yr", "y"],
  ["quarter", "q", "qtr"],
  ["metre", "m", "meter"],
  ["autumn", "fall", "aut"],
  ["summer", "sum"],
  ["spring", "spr"],
  ["winter", "wtr"],
  ["control", "ctrl", "untreated"],
  ["yes", "y", "with"],
  ["found", "succeeded"],
  ["temperature", "temp"],
  ["experiment", "expt", "exp"],
  ["question", "q"],
  ["group", "grp"],
  ["monday", "mon"],
  ["tuesday", "tue", "tues", "tu"],
  ["wednesday", "wed", "weds", "we"],
  ["thursday", "thu", "thur", "thurs", "th"],
  ["friday", "fri", "fr"],
  ["saturday", "sat", "sa"],
  ["sunday", "sun", "su"],
  ["versus", "vs", "against"],
  ["big", "large"],
  ["small", "little", "tiny"],
  ["fast", "quick", "rapid"],
  ["warm", "hot"],
  ["cold", "cool", "chilled"],
  ["child", "children", "kid"],
  ["pupil", "student"],
  ["phone", "mobile", "smartphone"],
  ["bike", "bicycle", "cycle"],
  ["fridge", "refrigerator"],
  ["grey", "gray"],
  ["colour", "color"],
  ["soya", "soy"],
  ["film", "movie"],
  ["shop", "store"],
  ["rubbish", "waste", "trash"],
  ["tv", "television", "telly"],
  ["noon", "midday"],
  ["morning", "am"],
  ["afternoon", "pm"],
];
const OPPOSITE: [string, string][] = [
  ["before", "after"],
  ["pre", "post"],
  ["male", "female"],
  ["men", "women"],
  ["yes", "no"],
  ["old", "new"],
  ["with", "without"],
  ["left", "right"],
  ["north", "south"],
  ["east", "west"],
  ["on", "off"],
  ["upper", "lower"],
  ["higher", "lower"],
  ["high", "low"],
  ["maximum", "minimum"],
  ["under", "over"],
  ["inside", "outside"],
  ["indoor", "outdoor"],
  ["wet", "dry"],
  ["hot", "cold"],
  ["fast", "slow"],
  ["major", "minor"],
  ["first", "final"],
  ["first", "last"],
  ["start", "end"],
];
const STOP = new Set([
  "the",
  "a",
  "an",
  "of",
  "in",
  "on",
  "at",
  "to",
  "for",
  "from",
  "by",
  "and",
  "or",
  "per",
  "out",
  "each",
  "its",
  "their",
  "is",
  "was",
  "were",
  "are",
  "who",
  "that",
  "this",
  "as",
  "than",
  "it",
  "into",
  "only",
  "very",
  "my",
  "our",
  "them",
  "they",
  "he",
  "she",
  "him",
  "his",
  "her",
  "you",
  "these",
  "those",
  "there",
  "be",
  "been",
  "being",
  "has",
  "have",
  "had",
  "do",
  "did",
  "does",
  "so",
]);
const UNITS = new Set([
  "ms",
  "sec",
  "secs",
  "second",
  "minute",
  "mins",
  "hr",
  "hrs",
  "mm",
  "cm",
  "km",
  "kg",
  "mg",
  "kn",
  "mpa",
  "ml",
  "hz",
  "khz",
  "kwh",
  "mph",
  "bpm",
  "gbp",
  "n",
  "%",
  "£",
  "deg",
  "degree",
  "percent",
  "pct",
  "unit",
]);

const NTH: Record<string, number> = book({
    first: 1,
    second: 2,
    third: 3,
    fourth: 4,
    fifth: 5,
    sixth: 6,
    seventh: 7,
    eighth: 8,
    ninth: 9,
    tenth: 10,
  }),
  COUNT: Record<string, number> = book({
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    eleven: 11,
    twelve: 12,
  });
const stem = (w: string): string =>
  w.length > 4 && /ies$/.test(w)
    ? `${w.slice(0, -3)}y`
    : w.length > 4 && /(?:ss|sh|ch|x)es$/.test(w)
      ? w.slice(0, -2)
      : w.length > 3 && /[^su]s$/.test(w)
        ? w.slice(0, -1)
        : w;
const root = (w: string): string =>
  w.length > 6 ? w.replace(/(?:ing|ed|er|ly|ment|ness|al)$/, "") : w.length > 5 ? w.replace(/(?:ing|ed)$/, "") : w;
const words = new Map<string, Word[]>();
/** The words of a name: lower case, marks gone, codes and their numbers apart ("P05" is p and 5), and a thousands comma taken out. */
export function wordsOf(s: string): Word[] {
  const had = words.get(s);
  if (had) return had;
  const t = squash(s)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/(\d),(?=\d{3}(?!\d))/g, "$1")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/[’'`]/g, "")
    .replace(/&/g, " and ")
    .replace(/\bno\.\s*(?=[a-z])/g, "number ")
    .replace(/([<>+%£])/g, " $1 ")
    .replace(/\b((?:19|20)\d\d)\/(\d\d)(?!\d)/g, (m, a: string, b: string) => ((Number(a) + 1) % 100 === Number(b) ? `${a} ${Number(a) + 1}` : m))
    .replace(/\bfy\s?(\d\d)(?!\d)/g, "fy 20$1")
    .replace(/\b(?:left|taken|leaving|taking) out\b|\bexclud(?:ed|ing|es)\b|\bexcept(?: for)?\b|\bomitted\b/g, "without")
    .replace(/\bper cent\b/g, "percent")
    .replace(/(\d)\s*[-\u2013]\s*(?=\d)/g, "$1 ")
    .replace(/_/g, " ");
  const out: Word[] = [];
  let depth = 0;
  for (const m of t.matchAll(/\d+(?:\.\d+)?(?:st|nd|rd|th)?|\.\d+|[a-z\u00b5\u0370-\u03ff]+|[%£<>+()]/g)) {
    const w = m[0];
    if ((w === "%" || w === "percent" || w === "pct") && out.at(-1)?.n !== undefined) out.at(-1)!.pc = true;
    if (w === "(") {
      depth++;
      continue;
    }
    if (w === ")") {
      depth = Math.max(0, depth - 1);
      continue;
    }
    const aside = depth > 0 && out.some((q) => !q.small) ? { small: true } : {};
    if (/^\d+(?:st|nd|rd|th)$/.test(w)) {
      const n = parseInt(w);
      out.push({ w, nth: n, ...aside });
      continue;
    }
    if (/^[\d.]/.test(w)) {
      const joined = m.index > 0 && /[a-z]/.test(t[m.index - 1]!);
      out.push({ w: String(Number(w)), n: Number(w), ...(joined ? { code: true } : {}), ...aside });
      continue;
    }
    if (COUNT[w] !== undefined) {
      out.push({ w: String(COUNT[w]), n: COUNT[w]!, ...aside });
      continue;
    }
    const st = stem(w);
    out.push({
      w: st,
      ...(NTH[w] ? { nth: NTH[w]! } : {}),
      ...(STOP.has(w) || (UNITS.has(w) && !NTH[w]) || (UNITS.has(st) && !NTH[w]) ? { small: true } : aside),
    });
  }
  if (words.size > 20_000) words.clear();
  words.set(s, out);
  return out;
}
const groups = new Map<string, number[]>();
SAME.forEach((g, i) => g.forEach((w) => groups.set(w, [...(groups.get(w) ?? []), i])));
/** The letters of a short form, in order inside the long one: "ctrl" in "control", "log" in "logistic". */
function shortFor(a: string, b: string): boolean {
  if (a.length < 2 || b.length <= a.length || a[0] !== b[0]) return false;
  if (a.length >= 3 && b.startsWith(a)) return true;
  if (a.length > 5 || (a.match(/[aeiou]/g) ?? []).length > 1 || b.length < 4) return false;
  let i = 0;
  for (const c of b) if (c === a[i]) i++;
  return i === a.length && /[^aeiou]{2}/.test(a);
}
const NO = new Set(["no", "not", "without", "non", "none", "never", "off"]),
  USUAL = new Set(["standard", "plain", "normal", "usual", "ordinary", "regular", "basic", "default", "control", "ctrl", "untreated"]);
const NOTHING = new Set(["none", "no", "zero", "without", "nil", "nought", "nothing", "control", "ctrl", "untreated", "start", "baseline"]);
/** One letter out, or two that changed places, in a word of six letters or more: "lavander", "recieved". */
function slip(a: string, b: string): boolean {
  if (Math.min(a.length, b.length) < 6 || Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  let j = 0;
  while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  const x = a.slice(i, a.length - j),
    y = b.slice(i, b.length - j);
  return (x.length <= 1 && y.length <= 1) || (x.length === 2 && y.length === 2 && x[0] === y[1] && x[1] === y[0]);
}
/** "Mar" and "March", and never "Marsh" or "Market". */
export const isMonth = (w: string): boolean =>
  /^(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)$/.test(
    w,
  );
const pairs = new Map<string, number>();
/** How far two words are the same: 1, nearly 1 for another word for it, less for a short form. */
export function sameWord(a: Word, b: Word): number {
  // "No layers" is the 0 in the file.
  if ((a.n === 0 && NOTHING.has(b.w)) || (b.n === 0 && NOTHING.has(a.w))) return 0.9;
  if (a.n !== undefined || b.n !== undefined)
    return a.n !== undefined && b.n !== undefined
      ? Math.abs(a.n - b.n) < 1e-9
        ? 1
        : 0
      : (a.nth ?? a.n) === (b.nth ?? b.n) && !((a.pc && b.nth) || (b.pc && a.nth))
        ? 0.95
        : 0;
  if (a.nth && b.nth) return a.nth === b.nth ? 1 : 0;
  if (a.w === b.w) return 1;
  const k = a.w < b.w ? `${a.w} ${b.w}` : `${b.w} ${a.w}`,
    had = pairs.get(k);
  if (had !== undefined) return had;
  const v = compare(a.w, b.w);
  if (pairs.size > 50_000) pairs.clear();
  pairs.set(k, v);
  return v;
}
function compare(a: string, b: string): number {
  const x = root(a),
    y = root(b);
  if (x.length > 3 && x === y) return 0.95;
  if (isMonth(a) && isMonth(b)) return monthOf(a) === monthOf(b) ? 1 : 0;
  const g = groups.get(a),
    h = groups.get(b);
  if (g && h && g.some((k) => h.includes(k))) return 0.9;
  if (a.length > 2 && b.length > 2 && (shortFor(a, b) || shortFor(b, a))) return 0.8;
  if (slip(a, b)) return 0.85;
  if (x.length > 4 && y.length > 4 && x.startsWith(y.slice(0, 5)) && Math.abs(x.length - y.length) < 4) return 0.6;
  return (a.length <= 2 || b.length <= 2) && (shortFor(a, b) || shortFor(b, a)) ? 0.6 : 0;
}
/** What a name says no to: brightness in "no brightness changes", the cache in "cache off", the heatwave in "heatwave days left out". */
function denies(l: Word[]): Word | undefined {
  const k = l.findIndex((w) => NO.has(w.w));
  if (k < 0) return undefined;
  const own = (w?: Word) => (w && !w.small && w.n === undefined ? w : undefined);
  return (
    own(l[k]!.w === "without" ? l.slice(k + 1).find((w) => !w.small) : l[k + 1]) ??
    (k === l.length - 1 ? own(l.slice(0, k).find((w) => !w.small)) : undefined)
  );
}
/** One says "no brightness changes", and the other says brightness and no "no". */
const unsays = (a: Word[], b: Word[]): boolean => {
  const no = denies(b);
  return !!no && !a.some((w) => NO.has(w.w) || NOTHING.has(w.w) || USUAL.has(w.w) || w.n === 0) && a.some((w) => !w.small && sameWord(w, no) >= 0.9);
};
/** "25+" and "more than 24": where a band starts or ends, in whole numbers. */
function edge(l: Word[]): number | null {
  const n = l.filter((w) => w.n !== undefined && !w.code);
  if (n.length !== 1) return null;
  const at = l.indexOf(n[0]!),
    v = n[0]!.n!,
    next = l[at + 1]?.w,
    last = l[at - 1]?.w === "than" ? l[at - 2]?.w : l[at - 1]?.w;
  if (!Number.isInteger(v)) return null;
  const tail = l
      .slice(at + 1)
      .filter((w) => !w.small)
      .map((w) => w.w),
    up = next === "+" || (tail.some((w) => ["more", "over", "above"].includes(w)) && l.some((w) => w.w === "or" || w.w === "and")),
    down = tail.some((w) => ["less", "fewer", "under", "below"].includes(w)) && l.some((w) => w.w === "or" || w.w === "and");
  return up
    ? v
    : down
      ? -v - 1
      : /^(?:more|over|above|greater|gt|>)$/.test(last ?? "")
        ? v + 1
        : /^(?:under|below|less|fewer|lt|<)$/.test(last ?? "")
          ? -v
          : null;
}
/** One says before and the other after, one says without, or their numbers differ. A code in brackets counts: "Slowest 5% (p95)". */
export function clash(a: Word[], b: Word[]): boolean {
  if (unsays(a, b) || unsays(b, a)) return true;
  const has = (l: Word[], w: string) => l.some((q) => q.w === w);
  // "With card, no heatwave" and "without the heatwave": with one thing and without another aren't opposites.
  const apart = (x: Word[], y: Word[]) => {
    const k = x.findIndex((w) => w.w === "with"),
      of = k < 0 ? undefined : x.slice(k + 1).find((w) => !w.small),
      no = denies(y);
    return !!of && !!no && sameWord(of, no) < 0.9;
  };
  if (
    OPPOSITE.some(
      ([p, q]) =>
        ((has(a, p) && !has(a, q) && has(b, q) && !has(b, p)) || (has(a, q) && !has(a, p) && has(b, p) && !has(b, q))) &&
        !(p === "with" && (apart(a, b) || apart(b, a))),
    )
  )
    return true;
  const nums = (l: Word[]) => {
      const n = l.filter((w) => w.n !== undefined),
        own = n.filter((w) => !w.small || w.code);
      return own.length ? own : n.length < l.length && n.every((w) => w.small) ? [] : n;
    },
    n = nums(a),
    m = nums(b);
  if (!n.length || !m.length || n.some((x) => m.some((y) => sameWord(x, y)))) return false;
  const e = edge(a);
  return e === null || e !== edge(b);
}
/** The first letters of a name's words: "Court of Appeal" is CA and COA. */
const initials = (s: string): string[] => {
  const w = squash(s)
    .split(/[\s-]+/)
    .filter((x) => /^[A-Za-z]/.test(x));
  return w.length < 2
    ? []
    : [
        w
          .map((x) => x[0]!)
          .join("")
          .toLowerCase(),
        w
          .filter((x) => !STOP.has(x.toLowerCase()))
          .map((x) => x[0]!)
          .join("")
          .toLowerCase(),
      ].filter((x) => x.length > 1);
};

/** How much each word tells the names of a set apart: one that stands in them all tells nothing. */
function weights(sets: Word[][]): (w: Word) => number {
  const seen = new Map<string, number>();
  for (const s of sets) for (const w of new Set(s.map((q) => q.w))) seen.set(w, (seen.get(w) ?? 0) + 1);
  return (w) => (w.small ? 0.15 : 1) / (sets.length > 1 ? (seen.get(w.w) ?? 1) : 1);
}
/** In a list of names the usual way is the one with nothing done: "standard" beside "no extra brightness". In a sentence "no" and "ordinary" may stand for anything. */
const asName = (a: Word, b: Word): number => {
  const u = USUAL.has(a.w),
    v = USUAL.has(b.w);
  return u && v ? 0.9 : (u && NO.has(b.w)) || (v && NO.has(a.w)) ? 0.7 : 0;
};
const cover = (a: Word[], b: Word[], weigh: (w: Word) => number, label = false): number => {
  let got = 0,
    all = 0;
  for (const w of a) {
    const k = weigh(w);
    all += k;
    let m = 0;
    for (const q of b) {
      const v = label ? Math.max(sameWord(w, q), asName(w, q)) : sameWord(w, q);
      if (v > m) m = v;
    }
    got += k * m;
  }
  return all ? got / all : 0;
};

/** The words in brackets after each name, where they tell the names apart: "20 s" in "Shortest rest (20 s)". A count of people doesn't. */
export function asides(names: string[]): (string | undefined)[] {
  const l = names.map((n) => {
      const x = /^.{2,}?\s*\(([^()]{2,40})\)$/.exec(squash(n))?.[1];
      return x && !/^(?:n\s*=\s*)?[\d,.]+$/i.test(x) ? x : undefined;
    }),
    own = l.filter((x): x is string => !!x);
  return own.length > 1 && new Set(own.map((x) => x.toLowerCase())).size === own.length ? l : l.map(() => undefined);
}
/** A list of names, and how well each of them fits the labels a number stands under. */
export class Names {
  private readonly w: Word[][];
  private readonly weigh: (w: Word) => number;
  private readonly labels: (w: Word) => number;
  private readonly short: string[][];
  private readonly seen = new Map<string, number[]>();
  private readonly aside?: Names;
  /** `all` is every label there is to tell apart; `also` gives what a key says a code means. */
  constructor(
    readonly names: string[],
    all: string[],
    private readonly also: Map<string, string[]> = new Map(),
  ) {
    this.w = names.map(wordsOf);
    this.weigh = weights(this.w);
    this.labels = weights([...new Set(all)].map(wordsOf));
    this.short = names.map(initials);
    const b = asides(names);
    if (b.some(Boolean))
      this.aside = new Names(
        b.map((x) => x ?? ""),
        all,
        also,
      );
  }
  /** From 0 to 1 for each name. A name may take a word from each label. */
  of(labels: string[]): number[] {
    const key = labels.join("\u0001"),
      had = this.seen.get(key);
    if (had) return had;
    const list = [...new Set(labels.flatMap((l) => [l, ...(this.also.get(squash(l).toLowerCase()) ?? [])]))]
      .map((s) => ({ s, w: wordsOf(s), low: squash(s).toLowerCase(), short: initials(s) }))
      .filter((l) => l.w.length);
    const out = this.names.map((name, i) => {
      const n = this.w[i]!;
      if (!n.length || !list.length) return 0;
      const low = squash(name).toLowerCase();
      if (list.some((l) => l.low === low)) return 1;
      const good = list.filter((l) => !clash(n, l.w));
      if (!good.length) return 0;
      const a = cover(
          n,
          good.flatMap((l) => l.w),
          this.weigh,
          true,
        ),
        b = Math.max(...good.map((l) => cover(l.w, n, this.labels, true))),
        s = 0.6 * Math.max(a, b) + 0.4 * Math.min(a, b);
      // "H10" isn't told by a bare 10, which may be a count.
      if (n.some((q) => q.code) && !good.some((l) => l.w.some((q) => q.n === undefined && !q.small))) return s * 0.6;
      const letters =
        this.short[i]!.some((q) => good.some((l) => l.w[0]!.w === q && !l.w[0]!.small)) || good.some((l) => l.short.some((q) => n[0]!.w === q));
      return Math.min(1, Math.max(s, letters ? 0.8 : 0));
    });
    if (this.aside)
      this.aside.of(labels).forEach((f, i) => {
        if (f * 0.95 > out[i]!) out[i] = f * 0.95;
      });
    this.seen.set(key, out);
    return out;
  }
  /** Whether a label says nothing but one of these names. */
  whole(label: string): boolean {
    const l = wordsOf(label);
    return l.some((w) => !w.small) && this.w.some((n) => !clash(n, l) && cover(l, n, this.labels, true) >= 0.9);
  }
}
/** The same for one pair of names on their own. */
export const alike = (a: string, b: string): number => new Names([a], [b]).of([b])[0]!;
/** How much of a name a stretch of words speaks of, the words it shares with the other names counting for less. */
export function speaksOf(text: string, name: string, others: string[] = []): number {
  const t = wordsOf(text),
    n = wordsOf(name);
  return cover(n, t, weights([n, ...others.map(wordsOf)]));
}
