import { kept, low, squash } from "./kit";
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
  thing: string;
  hits: number;
};
const STEPS =
    /\b(?:agree|disagree|never|hardly ever|rarely|seldom|sometimes|some of|often|always|usually|satisfied|dissatisfied|likely|unlikely|important|confident|poor|fair|good|excellent|low|medium|high|none|mild|moderate|severe|easy|difficult|hard|less|more|most|least|under|over|daily|weekly|monthly)\b/i,
  WHO =
    /\b(\d[\d,]*) (?:\w+ )?(students?|pupils?|people|patients?|adults?|children|customers?|members?|staff|workers?|residents?|visitors?|runners?|players?|households?|women|men|volunteers?|respondents?|participants?|employees?|teachers?|nurses?|drivers?|cyclists?)\b/gi;
export const isOrdered = (c: Col): boolean =>
  !!c.levels && c.levels.length >= 3 && c.levels.length <= 7 && (!!c.ordered || c.levels.filter((l) => STEPS.test(l)).length >= c.levels.length - 1);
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
  return /^(?:row|name|id|no|number)$/i.test(t.rowName) || !/^[a-z]{3,}$/i.test(t.rowName) ? "answers" : `${low(t.rowName)}s`;
}
export function findShares(t: Table, m: Material, want: readonly number[] = []): Parted | null {
  if (t.n < 24 || t.n > 3000 || t.made || t.recast) return null;
  const text = m.wrote ?? m.text,
    P = said(text),
    rows = kept(t),
    groups = t.cols.filter((c) => c.levels && c.lv && !c.made && c.levels.length > 1 && c.levels.length < 9);
  if (P.length < 2 && want.length < 2) return null;
  let best: (Parted & { score: number }) | null = null;
  for (const step of groups.filter(isOrdered))
    for (const by of groups) {
      if (by === step || (isOrdered(by) && by.levels!.length >= step.levels!.length)) continue;
      const K = step.levels!.length;
      for (const end of [0, 1])
        for (let take = 1; take < K; take++) {
          const order = Array.from({ length: K }, (_, k) => (end ? K - 1 - k : k)),
            S = sharesOf(rows, by, step, order, take),
            big = [...S].filter(([, q]) => q.n >= 15);
          if (big.length < 2) continue;
          const hit = big.map(([, q]) => P.find((p) => Math.abs(p.v - (100 * q.on) / q.n) <= 0.5 * 10 ** -p.dp + 1e-9)),
            hits = hit.filter(Boolean).length,
            told = want.length ? want.every((v) => big.some(([, q]) => Math.abs(v - (100 * q.on) / q.n) <= 0.5 + 1e-9)) : false;
          if (want.length ? !told : hits < Math.min(big.length, 3) || hits < 2) continue;
          // Said first in the write-up is what it is about; the same shares counted from the other end are the other side of it.
          const first = Math.min(...hit.map((h) => h?.at ?? 1e9)),
            score = hits * 1000 - first / 1000;
          if (!best || score > best.score)
            best = {
              by,
              step,
              order,
              take,
              rows: rows.filter((i) => by.lv![i]! >= 0 && step.lv![i]! >= 0),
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
