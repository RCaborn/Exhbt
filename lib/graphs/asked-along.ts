import { bare } from "./asked-plan";
import { placesOf } from "./asked-rows";
import { has } from "./col";
import { mean, median } from "@/components/graphs/draw/scale";
import { monthOf, plainName, squash } from "./num";
import { personLike } from "./person";
import type { Col, Table } from "./table";
import { written } from "./written";

/** Files that keep several numbers in one row: a column for each step of time, for each question about one thing, or for each go. */

type Steps = { v: number[]; dp: number; date?: boolean; steps?: string[]; said?: string[]; clockAt?: "min"; called: string };
const TIMED = /\b(?:time|hours?|minutes?|mins?|seconds?|secs?|days?)\b/i;
const heading = (c: Col): string => squash((c.say ?? c.name).replace(/_+/g, " ").replace(/\s*[([][^)\]]*[)\]]\s*$/, ""));
/**
 * "5 min", "10 min" and "60 min", or "Position 1" to "Position 15": each step along the bottom has a column of its own, and every row of the file runs along them. Null
 * where the headings are no steps, such as "Trust" beside "Price", or the six questions of a survey.
 */
export function stepsAcross(Y: readonly Col[], name: string, text: string): Steps | null {
  if (Y.length < 3 || Y.some((c) => !c.num || c.type === "date")) return null;
  const heads = Y.map(heading),
    months = heads.map((h) => (/^[a-z]{3,9}\.?$/i.test(h) ? monthOf(h) : -1));
  if (months.every((m) => m >= 0) && new Set(months).size === months.length) return { v: Y.map((_, k) => k), dp: 0, steps: heads, called: "Month" };
  // Question 1 to question 6 are six things that were asked, and nothing runs from one to the next.
  if (heads.every((h) => /^(?:q|question|item|statement)\s?\d/i.test(h)) && !/\bquarter/i.test(`${name} ${text}`)) return null;
  const { steps, ...at } = placesOf(heads, name, text);
  if (steps) return null;
  // "Sprint1" to "Sprint6" are 1 to 6 beside the word itself, and "5 min" stays as it is.
  if (/^\p{L}{2,}\s?\d/u.test(heads[0]!)) delete at.said;
  // "t6h" is 6 h, and "t15" under "Time, minutes" is 15. "T1" to "T4" with no word of time may be four treatments.
  const clock = heads.map((h) => /^t ?(\d+(?:\.\d+)?) ?(h|hrs?|mins?|s|secs?|d|days?)?$/i.exec(h));
  if (clock.every((q) => q && q[2] === clock[0]![2]) && (clock[0]![2] || TIMED.test(name)))
    return { ...at, said: clock.sort((a, b) => Number(a![1]) - Number(b![1])).map((q) => [q![1], q![2]].filter(Boolean).join(" ")), called: "Time" };
  const m = /^(\D*?)[-\u2212]?\d[\d.,]*(\D*)$/.exec(heads[0]!),
    word = squash(m?.[1] ?? "") || squash(m?.[2] ?? "");
  return { ...at, called: word.charAt(0).toUpperCase() + word.slice(1) };
}

/** One number for each row out of its several columns. What somebody left blank isn't counted, as long as they gave one of them. */
export function rowsOwn(Y: readonly Col[], rows: readonly number[], how: string, gone: (c: Col, i: number) => boolean): { col: Col; partly: number } {
  const n = Y[0]!.num!.length,
    num = new Float64Array(n).fill(NaN);
  let partly = 0;
  for (const i of rows) {
    const l = Y.flatMap((c) => (has(c, i) && !gone(c, i) ? [c.num![i]!] : []));
    if (l.length) num[i] = how === "median" ? median(l) : mean(l);
    if (l.length && l.length < Y.length) partly++;
  }
  const { levels: _levels, lv: _lv, say: _say, ...one } = Y[0]!;
  return {
    col: {
      ...one,
      name: Y.map((c) => c.name).join(" "),
      type: "number",
      dp: Math.min(6, Math.max(...Y.map((c) => c.dp)) + 2),
      num,
      raw: Array.from(num, (v) => (Number.isNaN(v) ? "" : String(v))),
    } as Col,
    partly,
  };
}

/** What one of the people in a column is called: "student", or "person" where the heading says no more than "ID". */
export function nounIn(c: Col): string {
  const word = plainName(c.name)
    .replace(/_/g, " ")
    .replace(/[\s.]*(?:id|no|num\w*|code|ref|initials|#)\.?$/i, "")
    .trim()
    .toLowerCase()
    .replace(/(?<=[^s])s$/, "");
  return /^[a-z]{4,}$/.test(word) && !/^(?:part|subj|resp\w*|name|user|people|person|subject|participant)$/.test(word) ? word : "person";
}
/**
 * Response times of 22 people, eight tries each at every angle. Many write-ups take each person's own average first, and the numbers they print say whether they did:
 * null unless those give back more of them than all the tries taken together.
 */
export function personFirst(
  t: Table,
  cells: readonly { is: readonly { i: number }[] }[],
  value: (k: number, i: number) => number | null,
  how: "average" | "median",
  said: string,
  used: readonly Col[],
): { noun: string; own: number[][] } | null {
  const W = written(said).filter((w) => w.text.replace(/\D/g, "").replace(/^0+/, "").length >= 2),
    hits = (l: readonly (number | null)[]): number =>
      l.filter((v) => v !== null && W.some((w) => Math.abs(Math.abs(w.v) - Math.abs(v)) <= 0.5001 * 10 ** -w.dp)).length,
    mid = (l: readonly number[]): number => (how === "median" ? median([...l]) : mean([...l])),
    all = cells.map((c, k) => c.is.flatMap((e) => value(k, e.i) ?? [])),
    pooled = hits(all.map((l) => (l.length ? mid(l) : null)));
  for (const c of t.cols) {
    if (c.made || used.some((u) => u.name === c.name) || !personLike(c.name)) continue;
    const by = cells.map((q, k) => {
      const one = new Map<string, number[]>();
      for (const { i } of q.is) {
        const v = value(k, i),
          who = bare(c.raw[i] ?? "");
        if (v === null) continue;
        if (!who) return null;
        one.set(who, [...(one.get(who) ?? []), v]);
      }
      return one;
    });
    if (by.some((m) => !m || m.size < 2)) continue;
    const people = by.reduce((a, m) => a + m!.size, 0),
      tries = all.reduce((a, l) => a + l.length, 0),
      own = by.map((m) => [...m!.values()].map(mid));
    if (tries < 1.5 * people) continue;
    const mine = hits(own.map((l) => mean(l)));
    if (mine >= 2 && mine > pooled) return { noun: nounIn(c), own };
  }
  return null;
}
