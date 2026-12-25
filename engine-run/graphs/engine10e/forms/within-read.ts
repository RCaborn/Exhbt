import { kept, low, plural, squash } from "./kit";
import { inWords, stepOrder, UNSAID } from "./step-order";
import type { Col } from "../table";
import type { Material, Table } from "./types";

/**
 * Finds answers in steps from people in groups: how often each of 366 students felt lonely, by where they live. A row for each person, a column that says the group and
 * one that says the step. The write-up has to give the shares of the groups that took some of the steps from one end ("50% ... some of the time or more"), and they have
 * to come out of the rows: which steps those are is what the picture picks out.
 */
export type Parted = {
  by: Col;
  step: Col;
  /** Levels of the step, from the end that is picked out. */ order: number[];
  /** How many of them are picked out. */ take: number;
  rows: number[];
  groups: { k: number; n: number }[];
  /** Everybody who gave an answer that is no step ("don't know"), and what it was. */ unsaid: { n: number; as: string } | null;
  thing: string;
  hits: number;
};
const STEPS =
    /\b(?:agree|disagree|never|hardly ever|rarely|seldom|sometimes|some of|often|always|usually|satisfied|dissatisfied|likely|unlikely|important|confident|poor|fair|good|excellent|low|medium|high|none|mild|moderate|severe|easy|difficult|hard|less|more|most|least|under|over|daily|weekly|monthly)\b/i,
  WHO =
    /\b(\d[\d,]*) (?:\w+ )?(students?|pupils?|people|patients?|adults?|children|customers?|members?|staff|workers?|residents?|visitors?|runners?|players?|households?|women|men|volunteers?|respondents?|participants?|employees?|teachers?|nurses?|drivers?|cyclists?)\b/gi;
/** The steps of a column from one end to the other, without the "don't know" that is no step; null where its words have no order. */
export function stepsIn(c: Col): number[] | null {
  if (!c.levels || c.made) return null;
  const at = c.levels.flatMap((l, k) => (UNSAID.test(squash(l)) ? [] : [k])),
    L = at.map((k) => c.levels![k]!);
  if (L.length < 3 || L.length > 7) return null;
  if (c.ordered) return at;
  if (L.filter((l) => STEPS.test(l)).length < L.length - 1 && !inWords(L)) return null;
  return stepOrder(L)?.map((k) => at[k]!) ?? null;
}
const FOLK =
  /\b(?:students?|pupils?|patients?|customers?|members?|residents?|visitors?|runners?|players?|households?|volunteers?|employees?|teachers?|nurses?|drivers?|cyclists?)\b/gi;
/** The write-up's shares, in whole percents or with a decimal. */
const said = (text: string): { v: number; dp: number; at: number }[] =>
  [...text.matchAll(/(?<![\d.,])(\d{1,3}(?:\.(\d))?)\s?(?:%|per ?cent\b)/g)].map((q) => ({ v: Number(q[1]), dp: q[2] ? 1 : 0, at: q.index }));
export function sharesOf(
  rows: readonly number[],
  by: Col,
  step: Col,
  order: readonly number[],
  take: number,
): Map<number, { n: number; on: number }> {
  const at = new Set(order.slice(0, take)),
    out = new Map<number, { n: number; on: number }>();
  for (const i of rows) {
    const g = by.lv![i]!,
      s = step.lv![i]!;
    if (g < 0 || s < 0) continue;
    const q = out.get(g) ?? { n: 0, on: 0 };
    q.n++;
    if (at.has(s)) q.on++;
    out.set(g, q);
  }
  return out;
}
function unsaidIn(step: Col, rows: readonly number[]): Parted["unsaid"] {
  const L = step.levels!.flatMap((l, k) => (UNSAID.test(squash(l)) ? [{ l: squash(l), n: rows.filter((i) => step.lv![i] === k).length }] : [])),
    n = L.reduce((a, q) => a + q.n, 0);
  return n ? { n, as: L.map((q) => `\u201c${q.l}\u201d`).join(" or ") } : null;
}
function thingOf(t: Table, text: string, n: number): string {
  // "388 people replied" in a study of students are students: the word the write-up keeps coming back to.
  const count = new Map<string, number>();
  for (const q of text.matchAll(FOLK))
    count.set(q[0].toLowerCase().replace(/s?$/, "s"), (count.get(q[0].toLowerCase().replace(/s?$/, "s")) ?? 0) + 1);
  const often = [...count].sort((a, b) => b[1] - a[1])[0];
  if (often && often[1] > 2) return often[0];
  const m = [...text.matchAll(WHO)].find((q) => Math.abs(Number(q[1]!.replace(/,/g, "")) - n) <= n * 0.12) ?? [...text.matchAll(WHO)][0];
  const w = m?.[2]?.toLowerCase() ?? "";
  if (/^(?:people|children|men|women|staff)$/.test(w)) return w;
  if (w) return w.replace(/s?$/, "s");
  return /^(?:row|name|id|no|number)$/i.test(t.rowName) || !/^[a-z]{3,}$/i.test(t.rowName) ? "answers" : plural(low(t.rowName), 2);
}
const sentenceAt = (text: string, at: number): string => {
    const a = Math.max(text.lastIndexOf(". ", at), text.lastIndexOf("\n", at)),
      b = /[.!?](?=\s|$)|\n/.exec(text.slice(at));
    return text.slice(a + 1, b ? at + b.index : undefined);
  },
  namesIn = (s: string, group: string): boolean =>
    (group.toLowerCase().match(/[a-z]{4,}/g) ?? [group.toLowerCase()]).some((w) => s.toLowerCase().includes(w));
export function findShares(t: Table, m: Material, want: readonly number[] = []): Parted | null {
  if (t.n < 24 || t.n > 3000 || t.made || t.recast) return null;
  const text = m.wrote ?? m.text,
    P = said(text),
    rows = kept(t),
    groups = t.cols.filter((c) => c.levels && c.lv && !c.made && c.levels.length > 1 && c.levels.length < 9);
  if (P.length < 2 && want.length < 2) return null;
  let best: (Parted & { score: number }) | null = null;
  for (const { step, run } of groups.flatMap((c) => {
    const at = stepsIn(c);
    return at ? [{ step: c, run: at }] : [];
  }))
    for (const by of groups) {
      if (by === step || (stepsIn(by)?.length ?? 0) >= run.length) continue;
      const K = run.length,
        steps = new Set(run),
        said1 = rows.filter((i) => steps.has(step.lv![i]!));
      for (const end of [0, 1])
        for (let take = 1; take < K; take++) {
          const order = end ? [...run].reverse() : run,
            S = sharesOf(said1, by, step, order, take),
            big = [...S].filter(([, q]) => q.n >= 15);
          if (big.length < 2) continue;
          const hit = big.map(([, q]) => P.find((p) => Math.abs(p.v - (100 * q.on) / q.n) <= 0.5 * 10 ** -p.dp + 1e-9)),
            hits = hit.filter(Boolean).length,
            told = want.length ? want.every((v) => big.some(([, q]) => Math.abs(v - (100 * q.on) / q.n) <= 0.5 + 1e-9)) : false;
          // Two shares of three groups or more hold where each stands in a sentence that names its group: a write-up often leaves the smaller ones out.
          const own = big.filter(([k], j) => hit[j] && namesIn(sentenceAt(text, hit[j]!.at), by.levels![k]!)).length;
          if (want.length ? !told : hits < 2 || (hits < Math.min(big.length, 3) && own < 2)) continue;
          // Said first in the write-up is what it is about; the same shares counted from the other end are the other side of it.
          const first = Math.min(...hit.map((h) => h?.at ?? 1e9)),
            score = hits * 1000 - first / 1000;
          if (!best || score > best.score)
            best = {
              unsaid: unsaidIn(step, rows),
              by,
              step,
              order,
              take,
              rows: said1.filter((i) => by.lv![i]! >= 0),
              groups: [...S].map(([k, q]) => ({ k, n: q.n })).sort((a, b) => b.n - a.n),
              thing: thingOf(
                t,
                text,
                [...S.values()].reduce((a, q) => a + q.n, 0),
              ),
              hits,
              score,
            };
        }
    }
  return best;
}
export const plainLevel = (l: string): string => squash(l.replace(/\s*\([^)]*\)/g, " ")) || l;
