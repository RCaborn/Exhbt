import { cap, colOf, low, squash } from "../kit";
import { agrees, mean, saysOf } from "./shared";
import type { Table } from "../../table";
import type { Material, Offer, Told } from "../types";

/** Places on a curve that have a name in the file or in the write-up: the site that is the park, the reading a bus spoiled, the frequency a filter cuts off at. */
export type Spot = { kind: string; at: number; axis: "x" | "y"; dp: number; of: number; words: string };
const mid = (v: readonly number[]): number => {
  const s = [...v].sort((a, b) => a - b),
    k = s.length >> 1;
  return s.length % 2 ? s[k]! : (s[k - 1]! + s[k]!) / 2;
};
const steps = (
  X: readonly number[],
  Y: readonly number[],
  who: readonly string[] | null,
): { x: number; y: number[]; rows: number[]; w: string }[] => {
  const by = new Map<string, { x: number; y: number[]; rows: number[]; w: string }>();
  X.forEach((x, i) => {
    const w = who?.[i] ?? "",
      k = `${w}|${x}`,
      q = by.get(k) ?? by.set(k, { x, y: [], rows: [], w }).get(k)!;
    q.y.push(Y[i]!);
    q.rows.push(i);
  });
  return [...by.values()];
};

/** Which middle the write-up went by where each place was read a few times: its own numbers say so, 20.6 at a stop where the average is 21.1. */
export function middleSaid(X: readonly number[], Y: readonly number[], who: readonly string[] | null, m: Material): "median" | "" {
  if (!/\bmedians?\b/i.test(m.wrote ?? m.text)) return "";
  const S = steps(X, Y, who).filter((q) => q.y.length > 2),
    W = saysOf(m).filter((w) => w.dp > 0),
    hits = (f: (v: readonly number[]) => number) => S.filter((q) => W.some((w) => agrees(f(q.y), w))).length,
    a = hits(mid),
    b = hits(mean);
  return a > 1 && a >= b ? "median" : "";
}

/** A name that only one place along the bottom has, where the title, the note or the student's strong words speak of it: "the park". */
export function namedPlaces(t: Table, o: Offer, told: Told, rows: readonly number[], X: readonly number[], dp: number): Spot[] {
  const c = colOf(t, o.parts.where);
  if (!c) return [];
  const said = [told.title, told.note?.on ?? "", told.note?.text ?? "", ...told.strong].join(" ; ").toLowerCase(),
    by = new Map<string, Set<number>>();
  rows.forEach((i, k) => {
    const w = squash(c.raw[i] ?? "");
    if (w) (by.get(w) ?? by.set(w, new Set()).get(w)!).add(X[k]!);
  });
  return [...by]
    .filter(([w, xs]) => xs.size === 1 && new RegExp(`\\b${low(w).replace(/[^\w ]/g, "\\$&")}\\b`).test(said))
    .slice(0, 2)
    .map(([w, xs]) => ({ kind: "at", at: [...xs][0]!, axis: "y" as const, dp, of: 0, words: `the ${low(w)}` }));
}

/** One reading far from the others taken at the same place, which the write-up explains in brackets: "one reading jumped (a bus was idling next to us)". */
export function spoiled(X: readonly number[], Y: readonly number[], who: readonly string[] | null, m: Material, dp: number): Spot[] {
  const S = steps(X, Y, who).filter((q) => q.y.length > 3),
    off = S.flatMap((q) => q.y.map((v, k) => ({ i: q.rows[k]!, d: Math.abs(v - mid(q.y)) }))).sort((a, b) => b.d - a.d);
  if (off.length < 12) return [];
  const usual = off[Math.floor(off.length / 2)]!.d,
    far = off[0]!;
  if (!(far.d > 6 * usual && far.d > 1.5 * off[1]!.d)) return [];
  for (const q of m.sentences) {
    const w = /\b(?:jumped|spiked?|spikes|outlier|odd|stray|glitch\w*|too (?:high|low)|threw|spoil\w*)\b[^()]{0,40}\(([^()]{4,60})\)/i.exec(q.text);
    if (w) {
      const why = low(w[1]!.replace(/\s+(?:next to|near|beside|behind|past|by) (?:us|me)$/i, "").trim());
      if (why.split(/\s+/).length <= 7) return [{ kind: "row", at: far.i, axis: "y", dp, of: 0, words: why }];
    }
  }
  return [];
}

/** Where a filter's output has fallen three decibels below what it lets through, between two readings, as near as the write-up worked it out. */
export function cutOff(X: readonly number[], Y: readonly number[], unit: string | undefined, m: Material): Spot[] {
  if (unit !== "dB" || X.length < 8 || X.some((x) => x <= 0)) return [];
  const o = X.map((_, i) => i).sort((a, b) => X[a]! - X[b]!),
    pass = [Y[o[0]!]!, 0, Math.max(...Y), Y[o.at(-1)!]!],
    W = saysOf(m).filter((w) => (w.unit === "Hz" || w.unit === "kHz") && /\bcut[- ]?off|corner|-?\s?3 ?dB|bandwidth/i.test(w.s));
  for (const p of pass)
    for (let k = 1; k < o.length; k++) {
      const a = o[k - 1]!,
        b = o[k]!,
        L = p - 3;
      if ((Y[a]! - L) * (Y[b]! - L) > 0 || Y[a] === Y[b]) continue;
      const f = (L - Y[a]!) / (Y[b]! - Y[a]!),
        x = X[a]! * (X[b]! / X[a]!) ** f,
        w = W.find((q) => Math.abs(q.v * (q.unit === "kHz" ? 1000 : 1) - x) <= Math.max(0.5, x * 0.004));
      if (w) return [{ kind: "level", at: Math.round(L * 1000) / 1000, axis: "x", dp: 0, of: 0, words: "the cut-off, measured" }];
    }
  return [];
}
/** What a person wrote of the measure, where the file's heading has no words for it: "Blood glucose, mmol/L". */
export const measured = (told: Told): { name: string; unit?: string } | null => {
  const s = squash(told.measure ?? ""),
    q = /^(.+?),\s*([^\s,]{1,12})$/.exec(s);
  return s ? (q ? { name: cap(q[1]!), unit: q[2]! } : { name: cap(s) }) : null;
};
/** Two averages each for two sets are given one place finer where a reader who takes them away from each other, as printed, would not come to how much more one moved than the other. */
export const enoughDp = (a: [number, number], b: [number, number], dp: number): number => {
  const r = (v: number) => Number(v.toFixed(dp)),
    more = (p: number, q: number, s: number, t: number) => Number(Math.abs(q - p - (t - s)).toFixed(dp));
  return more(r(a[0]), r(a[1]), r(b[0]), r(b[1])) !== more(a[0], a[1], b[0], b[1]) ? dp + 1 : dp;
};
