import { many } from "./reader";
import { round } from "./num";
import { has, type Col, type Table } from "./table";
import type { Said, Sentence } from "./text";
import { whenOf } from "./when";
import { nounOf } from "./reader";
import { plainName } from "./num";
import { keyOf, SMALL } from "./small";

/** Columns that are the same thing at two or more times: "Before" and "After", "2023" and "2024", "First design" and "Final design", in one unit. In their own order. */
export function timed(t: Table): Col[] {
  const sets = new Map<string, { c: Col; at: number }[]>();
  for (const [i, c] of t.cols.entries()) {
    if (!c.num || c.made || !(c.type === "number" || c.type === "group")) continue;
    const w = whenOf(c.name);
    if (!w) continue;
    const k = `${w.kind}|${w.rest.toLowerCase()}|${c.unit ?? ""}`;
    (sets.get(k) ?? sets.set(k, []).get(k)!).push({ c, at: w.round ? i : w.at });
  }
  const q = [...sets.values()].filter((s) => s.length > 1 && new Set(s.map((z) => z.at)).size === s.length).sort((a, b) => b.length - a.length)[0];
  return q ? q.sort((a, b) => a.at - b.at).map((z) => z.c) : [];
}
const about = (s: Sentence, level: string) => level.length > 1 && s.low.includes(level.toLowerCase());
/**
 * Several rows a place, each with a before and an after: four rooms in three bands. A line for every row
 * would hide the places, so each place gets one: in the band the write-up quotes, or the average when it
 * quotes that or neither. The quiet line under the title says which.
 */
export function folded(t: Table, id: string, said: Said[]): Table | null {
  if (t.made || t.turned || t.turnedInto || t.n < 6 || t.n > 400) return null;
  const ms = timed(t);
  if (ms.length < 2) return null;
  const all = Array.from({ length: t.n }, (_, i) => i).filter((i) => t.keep[i]),
    keys = t.cols.filter((c) => !c.made && !ms.includes(c) && (c.type === "group" || c.type === "label") && all.every((i) => has(c, i)));
  const setsOf = (c: Col) => {
    const m = new Map<string, number[]>();
    for (const i of all) {
      const k = keyOf(c, i);
      (m.get(k) ?? m.set(k, []).get(k)!).push(i);
    }
    return m;
  };
  const places = keys
    .map((c) => ({ c, m: setsOf(c) }))
    .filter((q) => q.m.size >= SMALL.min.pair && q.m.size <= SMALL.lines && [...q.m.values()].every((r) => r.length > 1));
  if (!places.length || keys.some((c) => setsOf(c).size === all.length)) return null;
  // The places are the ones the write-up speaks of. Where it speaks of both, they are the column the file gives first.
  const spoken = (q: (typeof places)[number]) =>
    [...q.m.keys()].filter((l) => said.some((s) => s.where.some((w) => w.under !== "table" && about(w, l)))).length;
  const told = (rows: { of: string; v: number[] }[], and?: string) =>
    said.reduce(
      (a, s) =>
        a +
        (s.role === "value" &&
        rows.some(
          (r) =>
            r.v.some((v) => Math.abs(round(v, s.dp) - s.value) < 1e-9) &&
            s.where.some((w) => w.under !== "table" && (about(w, r.of) || (!!and && about(w, and)))),
        )
          ? s.weight
          : 0),
      0,
    );
  let best: { p: (typeof places)[number]; band?: { c: Col; l: string }; rows: number[][]; score: number } | null = null;
  for (const [k, p] of places.entries()) {
    const ps = [...p.m.entries()],
      put = (rows: number[][], band?: { c: Col; l: string }) => {
        const v = ps.map(([l], i) => ({ of: l, v: ms.map((m) => mean(m, rows[i]!)) })),
          score = told(v, band?.l) + spoken(p) * 0.05 - k * 0.01 - (band ? 0.001 : 0);
        if (!best || score > best.score) best = { p, ...(band ? { band } : {}), rows, score };
      };
    put(ps.map(([, r]) => r));
    for (const b of keys)
      if (b !== p.c)
        for (const l of setsOf(b).keys()) {
          const rows = ps.map(([, r]) => r.filter((i) => keyOf(b, i) === l));
          if (rows.every((r) => r.length === 1)) put(rows, { c: b, l });
        }
  }
  if (!best) return null;
  const { p, band, rows } = best as { p: (typeof places)[number]; band?: { c: Col; l: string }; rows: number[][] };
  const names = [...p.m.keys()],
    one = nounOf(plainName(p.c.name).toLowerCase()),
    sizes = [...new Set(rows.map((r) => r.length))],
    b2 = band ? null : keys.find((c) => c !== p.c && setsOf(c).size === sizes[0] && sizes.length === 1),
    what = b2 ? many(plainName(b2.name).toLowerCase()) : "readings";
  const cols: Col[] = [
    { ...p.c, type: "label", raw: names, num: undefined, lv: undefined, levels: undefined, gaps: 0 },
    ...ms.map((m): Col => {
      const v = rows.map((r) => mean(m, r)),
        dp =
          band ||
          ms.every((q) =>
            rows.every((r) => {
              const a = mean(q, r);
              return Number.isNaN(a) || Math.abs(round(a, q.dp) - a) < 1e-9;
            }),
          )
            ? m.dp
            : Math.min(m.dp + 1, 6);
      return {
        ...m,
        type: "number",
        lv: undefined,
        levels: undefined,
        ordered: undefined,
        dp,
        raw: v.map((x) => (Number.isNaN(x) ? "" : String(round(x, dp)))),
        num: Float64Array.from(v, (x) => (Number.isNaN(x) ? x : round(x, dp))),
        gaps: v.filter(Number.isNaN).length,
      };
    }),
  ];
  const word = band
    ? /^[a-z]/.test(band.l)
      ? `in the ${band.l} ${plainName(band.c.name).toLowerCase()}`
      : `for ${band.l}`
    : `averaged over ${sizes.length === 1 ? `${sizes[0]} ` : "their "}${what}`;
  t.foldedInto = id;
  return {
    id,
    from: t.from,
    ...(t.caption ? { caption: t.caption } : {}),
    n: names.length,
    cols,
    left: [],
    keep: new Uint8Array(names.length).fill(1),
    notes: [
      ...t.notes,
      band
        ? `One line for each ${one}, worked out from the rows where ${plainName(band.c.name).toLowerCase()} is ${band.l}. The other rows aren't drawn.`
        : `One line for each ${one}, the average of its ${sizes.length === 1 ? `${sizes[0]} ` : ""}${what}.`,
    ],
    rowName: one,
    made: true,
    few: true,
    only: word,
  };
}
const mean = (m: Col, r: number[]) => {
  const v = r.filter((i) => has(m, i)).map((i) => m.num![i]!);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN;
};
