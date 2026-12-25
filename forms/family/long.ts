import { plainName } from "../../num";
import { written } from "../../written";
import { has, kept } from "../kit";
import { cap, straight, writtenAs, type P } from "./shared";
import type { Material, Table } from "../types";
import type { Col } from "../../table";

/** Readings along a measure that runs on, a line for each of several things: from a column that says whose each row is, or from a column for each thing. */
export type Long = { names: string[]; rows: { k: number; x: number; y: number }[]; x: Col; y?: Col; by?: Col; cols: Col[]; blank: number };
export const amounts = (t: Table): Col[] =>
  t.cols.filter(
    (c) =>
      !c.made &&
      !!c.num &&
      (c.type === "number" || (c.type === "order" && !c.levels) || (c.type === "group" && !c.raw.some((r) => /[a-z]/i.test(r)))),
  );
/** A column that says how sure another is, and is no reading of its own. */
export const isDoubt = (c: Col): boolean =>
  /^(?:\W|the )*(?:\w+ )?(?:errors?|err|uncertaint(?:y|ies)|unc|sd|se|sem|st ?dev|std|sigma|\u00b1)\b/i.test(plainName(c.name).trim());
/** A table of one line: what runs on, and one reading beside it. */
export function lone(t: Table): Long | null {
  const on = kept(t),
    nums = amounts(t),
    x = nums.find((c) => c.gaps === 0 && on.every((i, k) => !k || c.num![i]! > c.num![on[k - 1]!]!)),
    ys = nums.filter((c) => c !== x && !isDoubt(c)),
    y = ys[0];
  if (!x || !y || ys.length !== 1 || on.length < 8) return null;
  return { names: [""], rows: on.flatMap((i) => (has(y, i) ? [{ k: 0, x: x.num![i]!, y: y.num![i]! }] : [])), x, y, cols: [y], blank: 0 };
}
/** Every way a table is several lines by a column of names, or by a column for each: the one with names first. */
export function longs(t: Table, m: Material, most = 12): Long[] {
  const on = kept(t),
    nums = amounts(t),
    out: Long[] = [];
  for (const by of t.cols.filter((c) => !c.made && (c.type === "group" || c.type === "label") && c.gaps === 0)) {
    const keys = [...new Set(on.map((i) => by.raw[i]!.trim()))];
    if (keys.length < 2 || keys.length > most || on.length / keys.length < 4) continue;
    const names = keys.map((n) => writtenAs(n, m.wrote ?? m.text));
    for (const x of nums)
      for (const y of nums)
        if (x !== y && x !== by && y !== by)
          out.push({
            names,
            rows: on.flatMap((i) => (has(x, i) && has(y, i) ? [{ k: keys.indexOf(by.raw[i]!.trim()), x: x.num![i]!, y: y.num![i]! }] : [])),
            x,
            y,
            by,
            cols: [y],
            blank: 0,
          });
  }
  const x = nums.find((c) => c.gaps === 0 && on.every((i, k) => !k || c.num![i]! > c.num![on[k - 1]!]!)),
    ys = nums.filter((c) => c !== x && /[a-z]/i.test(c.name));
  if (x && ys.length >= 2 && ys.length <= most && on.length >= 4 && new Set(ys.flatMap((c) => (c.unit ? [c.unit] : []))).size <= 1)
    out.push({
      names: ys.map((c) => plainName(c.name)),
      rows: ys.flatMap((c, k) => on.flatMap((i) => (has(c, i) ? [{ k, x: x.num![i]!, y: c.num![i]! }] : []))),
      x,
      cols: ys,
      blank: ys.reduce((n, c) => n + on.filter((i) => /^\s*(?:<|\u2264|bdl|blq|loq|lod|nd\b)/i.test(c.raw[i] ?? "")).length, 0),
    });
  return out;
}
export const lineAt = (l: Long, k: number): P[] =>
  l.rows
    .filter((r) => r.k === k)
    .map((r): P => [r.x, r.y])
    .sort((a, b) => a[0] - b[0]);

/** The stretch of readings whose straight line comes to a number the write-up gives, the longest there is. `to` makes the number from the slope. `ends` are places its own sentence names. */
export function stretch(
  p: readonly P[],
  want: { v: number; dp: number },
  to: (slope: number) => number,
  o: { least?: number; last?: boolean; ends?: readonly number[] } = {},
): [number, number] | null {
  let best: [number, number] | null = null,
    top = 0;
  const n = p.length,
    least = o.least ?? 4;
  if (n > 400) return null;
  for (let a = 0; a + least <= n; a++)
    for (let b = o.last ? n : a + least; b <= n; b++) {
      const s = straight(p.slice(a, b));
      if (!s || Math.abs(to(s.b) - want.v) > 0.5 * 10 ** -want.dp + 1e-9 || s.r2 < 0.5) continue;
      const near = (q: P) => (o.ends ?? []).some((e) => Math.abs(q[0] - e) < 1e-9),
        score = b - a + (near(p[a]!) ? n : 0) + (near(p[b - 1]!) ? n : 0);
      if (score > top) {
        top = score;
        best = [a, b];
      }
    }
  return best;
}

/* ---------------- names ---------------- */

/** Short forms everybody writes in a heading. */
const WHOLE: Record<string, string> = {
  dist: "distance",
  temp: "temperature",
  conc: "concentration",
  abs: "absolute",
  vel: "velocity",
  elev: "elevation",
  ht: "height",
  wt: "weight",
  len: "length",
  pos: "position",
  freq: "frequency",
  avg: "average",
};
/** A heading in code, in the write-up's own words: "abs_error" is its "absolute error", each word of the one beginning with a word of the other. */
export function spelt(c: Col, m: Material): string {
  const own = c.say ?? plainName(c.name).replace(/[a-z]+/gi, (w) => WHOLE[w.toLowerCase()] ?? w),
    parts = plainName(c.name)
      .toLowerCase()
      .split(/[\s_]+/)
      .filter(Boolean);
  if (c.say || !parts.length || parts.some((p) => !/^[a-z]{3,}$/.test(p))) return cap(own);
  const re = new RegExp(`\\b${parts.map((p) => `${p}[a-z]*`).join(" ")}\\b`, "gi"),
    hit = [...(m.wrote ?? m.text).matchAll(re)].map((h) => h[0]).sort((a, b) => a.length - b.length)[0];
  return cap(hit ? hit.toLowerCase() : own);
}
/** What a one-letter column stands for: "error against step size", where the column is h and the write-up fits log(error) against log(h). */
export function lettered(x: Col, y: Col, m: Material): string {
  const own = plainName(x.name).trim();
  if (own.length > 2) return spelt(x, m);
  const last = plainName(y.name)
    .toLowerCase()
    .split(/[\s_]+/)
    .at(-1)!;
  for (const q of m.sentences) {
    const h = new RegExp(`\\b${last}s?\\s(?:against|versus|vs\\.?|with)\\s(?:the\\s)?([a-z]{3,}(?: [a-z]{3,})?)\\b`, "i").exec(q.text)?.[1];
    if (h && !/^log$/i.test(h)) return `${cap(h.toLowerCase())}, ${own}`;
  }
  return own;
}
const PREFIX: Record<string, number> = { m: 1e-3, "\u00b5": 1e-6, u: 1e-6, n: 1e-9, k: 1e3, "": 1 };
/** What a heading that is a symbol and its unit measures: "V_volts" is a voltage in V, and "I_amps" a current in A. */
export const PHYS: [RegExp, string, string][] = [
  [/^(?:v|voltage|bias|pd|potential)?[ _(]*(?:volts?|v)\)?$/i, "Voltage", "V"],
  [/^(?:i|current)?[ _(]*(?:amps?|amperes?|a)\)?$/i, "Current", "A"],
  [/^(?:i|current)?[ _(]*(?:milli-?amps?|ma)\)?$/i, "Current", "mA"],
  [/^(?:f|force|load)?[ _(]*(?:newtons?|n)\)?$/i, "Force", "N"],
  [/^(?:p|power)?[ _(]*(?:watts?|w)\)?$/i, "Power", "W"],
  [/^(?:t|temp|temperature)[ _(]*(?:deg ?c|celsius|c|\u00b0c)\)?$/i, "Temperature", "\u00b0C"],
];
export function measured(c: Col, m: Material): { name: string; unit?: string } {
  const raw = c.name.trim(),
    p = PHYS.find(([re]) => re.test(raw) || re.test(plainName(raw)));
  if (p) return { name: p[1], unit: c.unit ?? p[2] };
  return { name: spelt(c, m), ...(c.unit ? { unit: c.unit } : {}) };
}
/** Readings in amps that the write-up tells in milliamps: how many times more, and the unit it uses, where at least three of its numbers come back. */
export function toldIn(vals: readonly number[], unit: string | undefined, m: Material): { by: number; unit?: string; dp: number; hits: number } {
  const text = written(m.text),
    cells = m.tables.flatMap((t) =>
      t.from.kind === "doc-table"
        ? t.cols.filter((c) => c.num && !c.made).flatMap((c) => [...c.num!].map((v) => ({ v, dp: c.dp, unit: c.unit })))
        : [],
    ),
    all = [...text, ...cells].filter((q) => Number.isFinite(q.v)),
    base = unit?.replace(/^[m\u00b5unk](?=[A-Z])/, "") ?? "";
  let best = { by: 1, unit, dp: 0, hits: 0 };
  for (const [p, size] of Object.entries(PREFIX)) {
    const u = unit ? p + base : undefined;
    if (!unit && p) continue;
    const by = unit ? (unit === base ? 1 : (PREFIX[unit[0]!] ?? 1)) / size : 1,
      on = all.filter((q) => !unit || q.unit === u);
    if (!on.length) continue;
    const hit = vals
      .map((v) => on.find((q) => q.v !== 0 && Math.abs(Math.abs(v * by) - Math.abs(q.v)) <= 0.5 * 10 ** -q.dp + 1e-9))
      .filter((q) => !!q);
    if (hit.length > best.hits) best = { by, unit: u, dp: Math.max(...hit.map((q) => q!.dp)), hits: hit.length };
  }
  return best;
}
/** What a table's own line over it says was measured, with the unit: "Plasma iron (mg/L) after one tablet". */
export function overName(t: Table): { name: string; unit: string } | null {
  for (const l of [...(t.over ?? []), t.above ?? "", t.caption ?? ""]) {
    const h = /^\W*([A-Za-z][A-Za-z -]{2,40}?)\s?\(([A-Za-z\u00b5\u00b0%][\w\u00b5\u00b0%/. ]{0,11})\)/.exec(l);
    if (h) return { name: cap(h[1]!.toLowerCase()), unit: h[2]! };
  }
  return null;
}
