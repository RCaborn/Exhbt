import { round, stats } from "./num";
import { has } from "./col";
import type { Col, Table } from "./table";
import type { Said, Sentence } from "./text";

/**
 * Which average the write-up uses, told by its own numbers. Ten waits with a mean of 8.4 and a median of 6 are drawn at 8.4 when the
 * write-up says "8.4". Null where it gives neither, or as much of the one as of the other, and then the words "mean" and "median" decide.
 */
export function centreSaid(t: Table, y: Col, along: (Col | undefined)[], said: Said[], all: readonly Sentence[]): "mean" | "median" | null {
  const mine = HAD.get(y) ?? HAD.set(y, new Map()).get(y)!,
    key = `${said.length}|${along.map((c) => c?.name ?? "").join("|")}`;
  if (!mine.has(key)) mine.set(key, weigh(t, y, along, said, all));
  return mine.get(key)!;
}
const HAD = new WeakMap<Col, Map<string, "mean" | "median" | null>>();
function weigh(t: Table, y: Col, along: (Col | undefined)[], said: Said[], all: readonly Sentence[]): "mean" | "median" | null {
  if (!y.num || t.n > 20_000) return null;
  if (y.work) return y.work.centre;
  const nums = said.filter((s) => s.role !== "place" && s.figs >= 2 && !(s.unit && y.unit && s.unit !== y.unit && s.unit !== "%"));
  if (!nums.length) return null;
  const by = along.filter((c): c is Col => !!c && c !== y && (!!c.lv || !!c.num)),
    keyOf = (c: Col, i: number): string => (c.lv ? (c.lv[i]! < 0 ? "" : c.levels![c.lv[i]!]!) : has(c, i) ? String(c.num![i]) : ""),
    sets = new Map<string, { v: number[]; step: string[] }>(),
    put = (k: string, step: string[], v: number) => {
      const q = sets.get(k) ?? { v: [], step };
      q.v.push(v);
      sets.set(k, q);
    };
  for (let i = 0; i < t.n; i++) {
    if (!t.keep[i] || !has(y, i)) continue;
    const v = y.num[i]!,
      k = by.map((c) => keyOf(c, i));
    if (!by.length) put("", [], v);
    k.forEach((q, j) => {
      if (q) put(`${j}|${q}`, [q], v);
    });
    if (k.length > 1 && k.every(Boolean)) put(k.join("|"), k, v);
    if (sets.size > 600) return null;
  }
  // A number in a sentence that names its step ("at step 4", "by week 6") counts for more than one that only agrees by chance.
  const n = { mean: 0, median: 0 },
    names = (s: Said, step: string[]) =>
      step.some((q) => {
        const l = q.toLowerCase(),
          re = /^[\d.-]+$/.test(l) ? new RegExp(`(?<![\\d.])${l.replace(/\./g, "\\.")}(?!\\d|\\.\\d)`) : null;
        return s.where.some((w) => (re ? re.test(w.low) : w.low.includes(l.slice(0, 6))));
      });
  for (const q of sets.values()) {
    if (q.v.length < 3) continue;
    const z = stats(q.v)!;
    for (const s of nums) {
      const a = Math.abs(round(z.mean, s.dp) - s.value) < 1e-9,
        b = Math.abs(round(z.median, s.dp) - s.value) < 1e-9;
      if (a === b) continue;
      const w = (s.figs >= 3 ? 1 : 0.5) * (!q.step.length || names(s, q.step) ? 1 : 0.25);
      n[a ? "mean" : "median"] += w;
    }
  }
  const words = all
      .filter((s) => s.under !== "table")
      .map((s) => s.text)
      .join(" "),
    m1 = /\bmeans?\b|\baverages?\b|\bmean \w+/i.test(
      words.replace(/\b(?:which|this|that|it) means?\b|\bby means of\b|\bmeans (?:that|the|we|i|people)\b/gi, " "),
    ),
    m2 = /\bmedians?\b/i.test(words);
  if (Math.max(n.mean, n.median) >= 0.7 && n.mean !== n.median) return n.mean > n.median ? "mean" : "median";
  return m1 === m2 ? null : m2 ? "median" : null;
}
