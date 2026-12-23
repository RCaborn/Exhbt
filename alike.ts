import { monthOf, squash } from "./num";

/**
 * Whether two names mean the same thing. The model is asked to make names plainer ("Random forest" for
 * "forest", "Under 30 min" for "Less than 30 minutes"), so a name is compared word by word, the words
 * that tell the names of one table apart counting for most, and numbers in a name having to be the same.
 */
export type Word = { w: string; n?: number; /** A unit or a filler: it never tells two names apart. */ small?: boolean };

const SAME: string[][] = [
  ["under", "below", "less", "fewer", "lt", "<"], ["over", "above", "more", "greater", "plus", "gt", ">", "+"], ["none", "no", "zero", "without", "nil", "never", "off"], ["male", "men", "man", "boy", "m"], ["female", "women", "woman", "girl", "f"],
  ["before", "pre", "baseline", "previous"], ["after", "post", "since", "following"], ["mean", "average", "avg", "typical"], ["total", "overall", "all", "sum", "both"], ["percent", "%", "pct", "percentage", "share", "rate"], ["maximum", "max", "highest", "most", "largest"], ["minimum", "min", "lowest", "least", "smallest"],
  ["number", "no", "count", "num", "nr"], ["day", "d"], ["hour", "h", "hr"], ["minute", "min"], ["second", "sec", "s"], ["week", "wk", "w"], ["month", "mth", "mo"], ["year", "yr", "y"], ["quarter", "q", "qtr"], ["metre", "m", "meter"], ["autumn", "fall"], ["control", "ctrl", "untreated"], ["yes", "y", "with"], ["found", "succeeded"], ["temperature", "temp"], ["experiment", "expt", "exp"], ["question", "q"], ["group", "grp"], ["versus", "vs", "against"],
  ["new", "after"], ["old", "before"],
];
const OPPOSITE: [string, string][] = [["before", "after"], ["pre", "post"], ["male", "female"], ["men", "women"], ["yes", "no"], ["old", "new"], ["with", "without"], ["left", "right"], ["north", "south"], ["east", "west"], ["on", "off"], ["upper", "lower"], ["higher", "lower"], ["high", "low"], ["maximum", "minimum"], ["under", "over"], ["inside", "outside"], ["indoor", "outdoor"], ["wet", "dry"], ["hot", "cold"], ["fast", "slow"], ["major", "minor"]];
const STOP = new Set(["the", "a", "an", "of", "in", "on", "at", "to", "for", "from", "by", "and", "or", "per", "out", "each", "its", "their", "is", "was", "were", "are", "who", "that", "this", "as", "than", "it", "into", "only", "very", "my", "our"]);
const UNITS = new Set(["ms", "sec", "secs", "second", "minute", "mins", "hr", "hrs", "mm", "cm", "km", "kg", "mg", "kn", "mpa", "ml", "hz", "khz", "kwh", "mph", "bpm", "gbp", "n", "%", "£", "deg", "degree", "percent", "pct", "unit"]);

const stem = (w: string): string => (w.length > 4 && /ies$/.test(w) ? `${w.slice(0, -3)}y` : w.length > 4 && /(?:ss|sh|ch|x)es$/.test(w) ? w.slice(0, -2) : w.length > 3 && /[^su]s$/.test(w) ? w.slice(0, -1) : w);
const root = (w: string): string => (w.length > 6 ? w.replace(/(?:ing|ed|er|ly|ment|ness|al)$/, "") : w.length > 5 ? w.replace(/(?:ing|ed)$/, "") : w);
/** The words of a name: lower case, marks gone, codes and their numbers apart ("P05" is p and 5), and a thousands comma taken out. */
export function wordsOf(s: string): Word[] {
  const t = squash(s).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/(\d),(?=\d{3}(?!\d))/g, "$1").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/[’'`]/g, "").replace(/&/g, " and ").replace(/([<>+%£])/g, " $1 ").replace(/(\d)\s*[-\u2013]\s*(?=\d)/g, "$1 ").replace(/_/g, " ");
  const out: Word[] = [];
  for (const m of t.matchAll(/\d+(?:\.\d+)?|\.\d+|[a-z\u00b5\u0370-\u03ff]+|[%£<>+]/g)) {
    const w = m[0]; if (/^[\d.]/.test(w)) { out.push({ w: String(Number(w)), n: Number(w) }); continue; }
    const st = stem(w); out.push({ w: st, ...(STOP.has(w) || UNITS.has(w) || UNITS.has(st) ? { small: true } : {}) });
  }
  return out;
}
const groups = new Map<string, number[]>(); SAME.forEach((g, i) => g.forEach((w) => groups.set(w, [...(groups.get(w) ?? []), i])));
/** The letters of a short form, in order inside the long one: "ctrl" in "control", "log" in "logistic". */
function shortFor(a: string, b: string): boolean {
  if (a.length < 2 || b.length <= a.length || a[0] !== b[0]) return false; if (a.length >= 3 && b.startsWith(a)) return true;
  if (a.length > 5 || (a.match(/[aeiou]/g) ?? []).length > 1 || b.length < 4) return false; let i = 0; for (const c of b) if (c === a[i]) i++; return i === a.length && /[^aeiou]{2}/.test(a);
}
/** How far two words are the same: 1, nearly 1 for another word for it, less for a short form. */
export function sameWord(a: Word, b: Word): number {
  if (a.n !== undefined || b.n !== undefined) return a.n !== undefined && b.n !== undefined && Math.abs(a.n - b.n) < 1e-9 ? 1 : 0;
  if (a.w === b.w) return 1; const x = root(a.w), y = root(b.w); if (x.length > 3 && x === y) return 0.95;
  const p = monthOf(a.w), q = monthOf(b.w); if (p >= 0 && p === q && a.w.length >= 3 && b.w.length >= 3) return 1;
  const g = groups.get(a.w), h = groups.get(b.w); if (g && h && g.some((k) => h.includes(k))) return 0.9;
  if (a.w.length > 2 && b.w.length > 2 && (shortFor(a.w, b.w) || shortFor(b.w, a.w))) return 0.8;
  if (x.length > 4 && y.length > 4 && (x.startsWith(y.slice(0, 5)) && Math.abs(x.length - y.length) < 4)) return 0.6;
  return a.w.length <= 2 || b.w.length <= 2 ? (shortFor(a.w, b.w) || shortFor(b.w, a.w) ? 0.6 : 0) : 0;
}
const clash = (a: Word[], b: Word[]): boolean => {
  const has = (l: Word[], w: string) => l.some((q) => q.w === w);
  if (OPPOSITE.some(([p, q]) => has(a, p) && !has(a, q) && has(b, q) && !has(b, p) || has(a, q) && !has(a, p) && has(b, p) && !has(b, q))) return true;
  const n = a.filter((w) => w.n !== undefined), m = b.filter((w) => w.n !== undefined); return n.length > 0 && m.length > 0 && !n.some((x) => m.some((y) => sameWord(x, y)));
};
/** The first letters of a name's words: "Court of Appeal" is CA and COA. */
const initials = (s: string): string[] => { const w = squash(s).split(/[\s-]+/).filter((x) => /^[A-Za-z]/.test(x)); return w.length < 2 ? [] : [w.map((x) => x[0]!).join("").toLowerCase(), w.filter((x) => !STOP.has(x.toLowerCase())).map((x) => x[0]!).join("").toLowerCase()].filter((x) => x.length > 1); };

/** How much each word tells the names of a set apart: one that stands in them all tells nothing. */
function weights(sets: Word[][]): (w: Word) => number {
  const seen = new Map<string, number>(); for (const s of sets) for (const w of new Set(s.map((q) => q.w))) seen.set(w, (seen.get(w) ?? 0) + 1);
  return (w) => (w.small ? 0.15 : 1) / (seen.get(w.w) ?? 1) ** (sets.length > 1 ? 1 : 0);
}
const cover = (a: Word[], b: Word[], weigh: (w: Word) => number): number => { let got = 0, all = 0; for (const w of a) { const k = weigh(w); all += k; got += k * b.reduce((m, q) => Math.max(m, sameWord(w, q)), 0); } return all ? got / all : 0; };

/**
 * How well each of `names` fits each of `lines`, from 0 to 1. A line may have several labels (its own
 * name, the block it stands in, what a key says its code means); a name may take a word from each.
 */
export function fits(names: string[], lines: string[][]): number[][] {
  const N = names.map(wordsOf), L = lines.map((l) => l.map(wordsOf)), wn = weights(N), wl = weights(L.map((l) => l.flat())), short = names.map(initials);
  return N.map((n, i) => L.map((l, j) => {
    if (!n.length || !l.length) return 0; if (l.some((q, k) => squash(lines[j]![k]!).toLowerCase() === squash(names[i]!).toLowerCase() && q.length)) return 1;
    const bag = l.flat(); if (clash(n, bag)) return 0;
    const a = cover(n, bag, wn), b = Math.max(...l.map((q) => (q.length ? cover(q, n, wl) : 0))), s = 0.6 * Math.max(a, b) + 0.4 * Math.min(a, b);
    const letters = short[i]!.some((q) => l.some((x) => x.length && x[0]!.w === q)) || l.some((_, k) => initials(lines[j]![k]!).some((q) => n[0]!.w === q)); return Math.min(1, Math.max(s, letters ? 0.8 : 0));
  }));
}
/** The same for one pair of names on their own. */
export const alike = (a: string, b: string): number => fits([a], [[b]])[0]![0]!;
/** How much of a name a stretch of words speaks of. */
export function speaksOf(text: string, name: string, others: string[] = []): number { const t = wordsOf(text), n = wordsOf(name); return cover(n, t, weights([n, ...others.map(wordsOf)])); }
