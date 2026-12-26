import type { Settled } from "./card";
import { visible, type View } from "./choose";
import { creditOf, type F } from "./facts";
import { plainName, squash } from "./num";
import { PLOT_LIMITS } from "./recipe";
import type { Said, Sentence } from "./text";

/**
 * Two or three bare numbers. Both halves of a comparison are drawn, each under its own name, and a
 * percentage that only says how far apart they are stays in the title. Where a table holds the rows the
 * numbers come from, the rows are drawn instead.
 */
const told = (s: Said): Sentence[] => s.where.filter((w) => !w.wary && w.under !== "table");
const seat = (s: Said, w: Sentence) => {
  const q = new RegExp(`(?<![\\d.,])${s.text.replace(/^\u2212/, "").replace(/[.*+?^${}()|\\]/g, "\\$&")}(?!\\d|[.,]\\d)`).exec(w.text);
  return q ? q.index : -1;
};
const alike = (a: Said, b: Said) => (a.unit ?? "") === (b.unit ?? "") && !a.of === !b.of;
/** The two numbers this one is the difference between: "20 N … 15 N, which is 25% less". */
function halvesOf(m: Settled, s: Said): [Said, Said] | null {
  if (s.of !== undefined) return null;
  const v = Math.abs(s.value);
  for (const w of told(s)) {
    const l = m.said
      .filter((q) => q !== s && q.role === "value" && q.of === undefined && q.where.includes(w) && seat(q, w) >= 0)
      .sort((a, b) => seat(a, w) - seat(b, w));
    for (let i = 0; i < l.length; i++)
      for (let k = i + 1; k < l.length; k++) {
        const a = l[i]!,
          b = l[k]!;
        if (!alike(a, b) || a.value === b.value) continue;
        const gap = Math.abs(a.value - b.value);
        if (s.unit === "%" && [a.value, b.value].some((x) => x && Math.abs((100 * gap) / Math.abs(x) - v) <= Math.max(0.6, v * 0.03))) return [a, b];
        if ((s.unit === a.unit || (s.unit === "points" && a.unit === "%")) && Math.abs(gap - v) <= Math.max(1e-9, v * 0.01)) return [a, b];
      }
  }
  return null;
}
export type Bare = { set: Said[]; mark?: Said; /** Taken from the sentence, not from the answer's own list. */ found: boolean };
/** The numbers to draw for an answer that asked for these. */
export function bareSet(m: Settled, asked: Said[], mark?: Said): Bare {
  let set = [...new Set(asked)],
    found = false;
  for (const s of [...set, ...(mark ? [mark] : [])]) {
    const h = halvesOf(m, s),
      others = set.filter((q) => q !== s);
    if (h && others.every((q) => h.includes(q) || !alike(q, s)) && (others.length < 2 || others.some((q) => h.includes(q)))) {
      found ||= !h.every((q) => set.includes(q));
      set = found ? h : set.filter((q) => h.includes(q));
      break;
    }
  }
  // One number on its own is half a comparison when its sentence holds exactly one other like it.
  if (set.length === 1) {
    const s = set[0]!,
      more =
        mark && mark !== s && alike(mark, s)
          ? [mark]
          : (told(s)
              .map((w) =>
                m.said.filter(
                  (q) =>
                    q !== s && q.role === "value" && alike(q, s) && (q.of === undefined || q.of === s.of) && q.where.includes(w) && seat(q, w) >= 0,
                ),
              )
              .find((l) => l.length === 1) ?? []);
    if (more.length) {
      const w = told(s).find((q) => q === told(more[0]!).find((k) => k === q));
      set = [s, more[0]!].sort((a, b) => (w ? seat(a, w) - seat(b, w) : 0));
      found = true;
    }
  }
  return { set, found, ...(mark && set.includes(mark) ? { mark } : {}) };
}
const words = (n: string) =>
  squash(n.replace(/,(?!\d).*$/, "").toLowerCase())
    .split(/[^a-z\d]+/)
    .filter((w) => w.length > 2 && !/^(?:the|and|for|with|without|from|per|all|its|was|are)$/.test(w));
const root = (w: string) => w.replace(/(?:ed|ing|es|s)$/, "").slice(0, 6);
/** One name for each number in order, and the one left over for what is measured. Names given the other way round to the sentence are turned. */
export function shareNames(m: Settled, set: Said[], names: string[]): { each: string[]; scale?: string } | null {
  const n = names.map(squash).filter(Boolean);
  if (n.length < set.length || !set.length) return null;
  let each = n.slice(0, set.length);
  const rest = n[set.length],
    w = told(set[0]!).find((q) => set.every((s) => s.where.includes(q)));
  if (set.length === 2 && w) {
    const [a, b] = each.map((q) => words(q).map(root)) as [string[], string[]],
      low = w.text.toLowerCase(),
      at = (l: string[], other: string[]) =>
        Math.min(
          ...l
            .filter((x) => !other.includes(x))
            .map((x) => low.search(new RegExp(`\\b${x}`)))
            .map((i) => (i < 0 ? Infinity : i)),
        ),
      p = at(a, b),
      q = at(b, a);
    // Each name stands before its own number in most sentences, so the order of the names is the order of the numbers.
    if (p < Infinity && q < Infinity && p !== q && p < q !== seat(set[0]!, w) < seat(set[1]!, w)) each = [each[1]!, each[0]!];
  }
  return { each: each.map((q) => squash(q.replace(/,(?!\d)[^,]*$/, "")) || q), ...(rest ? { scale: rest } : {}) };
}
/** Which of the numbers the title is about: the one it holds, or the only one whose name it uses. */
export function aboutWhich(m: Settled, set: Said[], names: string[], title: string): number {
  const ids = [...title.matchAll(/\{(S\d+)\}/g)].map((q) => q[1]!),
    held = set.flatMap((s, i) => (ids.includes(m.ids(s)) ? [i] : []));
  if (held.length) return held.at(-1)!;
  const digits = title.replace(/\{[^}]*\}/g, " "),
    typed = set.flatMap((s, i) => (new RegExp(`(?<![\\d.,])${s.text.replace(/[.*+?^${}()|\\%]/g, "\\$&")}(?!\\d|[.,]\\d)`).test(digits) ? [i] : []));
  if (typed.length) return typed.at(-1)!;
  const t = title
      .toLowerCase()
      .split(/[^a-z\d]+/)
      .filter((w) => w.length > 2)
      .map(root),
    all = names.map((n) => words(n).map(root)),
    whole = all.flatMap((l, i) =>
      l.length && l.every((w) => t.some((x) => x === w || (x.length > 2 && w.startsWith(x)) || (w.length > 2 && x.startsWith(w)))) ? [i] : [],
    ),
    hit =
      whole.length === 1
        ? whole
        : all.flatMap((l, i) =>
            l.some(
              (w) =>
                !all.some((o, k) => k !== i && o.includes(w)) &&
                t.some((x) => x === w || (x.length > 2 && w.startsWith(x)) || (w.length > 2 && x.startsWith(w))),
            )
              ? [i]
              : [],
          );
  return hit.length === 1 ? hit[0]! : -1;
}
/** The view whose rows give back every one of these numbers, and the fact that holds them together. */
export function rowsBehind(m: Settled, set: Said[], mark?: Said): { v: View; f: F } | null {
  if (set.length < 2) return null;
  for (const v of m.views.slice(0, 16)) {
    const vis = visible(m, v),
      per = set.map((s) => vis.filter((f) => !f.parts && f.meets.some((h) => h.s === s && h.q >= 0.3)).sort((a, b) => creditOf(b) - creditOf(a)));
    if (per.some((l) => !l.length) || new Set(per.map((l) => l[0])).size < set.length) continue;
    const gap = vis.find((f) => f.kind === "diff" && f.parts?.every((p) => per.some((l) => l.includes(p)))),
      one = mark && per[set.indexOf(mark)]?.[0];
    return { v, f: gap ?? one ?? per[0]![0]! };
  }
  return null;
}
/** The words of the sentence a number stands in, cut to six: what is said just before it, or just after. */
export function sentenceWords(s: Said): string {
  const w = told(s)[0] ?? s.where[0];
  if (!w) return s.name ? plainName(s.name) : "";
  const i = seat(s, w),
    before = (i < 0 ? w.text : w.text.slice(0, i)).split(/[,;:.(](?:\s|$)|\s(?:and|but|while|whereas|against|than)\s/).pop()!,
    after =
      i < 0
        ? ""
        : w.text
            .slice(i + s.text.length)
            .replace(/^\s?(?:%|[^\s\w]?[a-zA-Z\u00b5\u00b0/%\u00b2\u00b3]{1,5}(?=[\s,.;]))?/, "")
            .split(/[,;:.(](?:\s|$)|\s(?:and|but|while|whereas|against|than)\s/)[0]!;
  const tidy = (t: string) => {
    let q = squash(t)
      .replace(/^(?:and|but|so|then|the|a|an|there (?:was|were|is|are))\s+/i, "")
      .replace(/^(?:the|a|an)\s+/i, "")
      .replace(/^(?:at|on) (?:the|my|our|its) /i, "");
    for (let k = 0; k < 5; k++)
      q = q
        .replace(/\s*\bof \d\S*(?: [a-z]+)?$/i, "")
        .replace(
          /\s*\b(?:was|were|is|are|at|of|from|to|about|by|around|just|only|nearly|almost|over|under|on|(?<=\bon )average|took|take|takes|needed|needs|had|has|have|gave|stood|came|went|fell|rose|reached|scored|held|gives?|makes?|made|comes|would|be|works? out|worked out|it|an?|the|for|with|in|it|that)$/i,
          "",
        );
    return q;
  };
  const cut = (t: string) => {
    const q = t.split(" ").filter(Boolean).slice(0, 6).join(" ").slice(0, PLOT_LIMITS.nameChars).trim();
    return q && q.charAt(0).toUpperCase() + q.slice(1);
  };
  const a = tidy(before),
    b = tidy(after);
  return cut(/[a-z]{3}/i.test(a) && !/^(?:it|they|this|that)$/i.test(a) ? a : /[a-z]{3}/i.test(b) ? b : tidy(w.text));
}
