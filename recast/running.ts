import { written } from "../written";
import type { Reading } from "../recast";
import type { Col, Table } from "../table";
import type { Material } from "../read-all";
import { at, own, text, wordsIn } from "./shared";

/**
 * A list with an amount for each, where the finding is that a few of them hold most of it: "49 lines make up 80% of the picks". The list is ranked, the most first,
 * and each is given the share that it and all before it come to. It is made only where a number in the write-up is one of its steps: that many, and that share.
 */
const RUNS =
  /\b(?:cumulative\w*|running (?:total|share)|pareto|80\/20|abc|make(?:s)? up|made up|account(?:s|ed)? for|hold(?:s)?|between them|long tail)\b/i;
/** How many and what share, wherever the write-up sets the two together: in a sentence, or down a table of classes, each added to those above it. */
function pairs(m: Material, n: number): { k: number; p: number; dp: number }[] {
  const out: { k: number; p: number; dp: number }[] = [];
  for (const s of m.sentences) {
    const w = written(s.text),
      ks = w.filter((q) => !q.unit && q.dp === 0 && q.v >= 2 && q.v < n),
      ps = w.filter((q) => q.unit === "%" && q.v >= 25 && q.v < 100);
    for (const k of ks) for (const p of ps) out.push({ k: k.v, p: p.v, dp: p.dp });
  }
  for (const t of m.tables.filter((q) => q.from.kind === "doc-table" && q.n >= 2 && q.n <= 8)) {
    const c = t.cols.filter((q) => !q.made && !!q.num),
      run = (q: Col) => {
        let a = 0;
        return Array.from({ length: t.n }, (_, i) => (a += at(t, q, i) ?? NaN));
      };
    for (const a of c)
      for (const b of c) {
        if (a === b || !/%|per ?cent|share/i.test(`${b.name} ${b.unit ?? ""}`) || /%/.test(`${a.name} ${a.unit ?? ""}`)) continue;
        const A = run(a),
          B = run(b);
        if (Math.abs(A.at(-1)! - n) > n * 0.02 || Math.abs(B.at(-1)! - 100) > 1.5) continue;
        A.slice(0, -1).forEach((k, i) => out.push({ k, p: B[i]!, dp: b.dp }));
      }
  }
  return out;
}
/** "Song" inside a sentence is "song"; "SKU" keeps its capitals. */
const low1 = (w: string): string => w.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());
export const running: Reading = (m) => {
  const T = text(m);
  if (!RUNS.test(T)) return [];
  return own(m).flatMap((t: Table) => {
    if (t.from.kind === "doc-table" || t.n < 12 || t.n > 2000) return [];
    const id = t.cols.find((c) => !c.made && (c.type === "label" || c.type === "other" || c.type === "group") && new Set(c.raw).size >= t.n * 0.98);
    if (!id) return [];
    for (const c of t.cols.filter((q) => !q.made && !!q.num && q.type === "number" && q.unit !== "%")) {
      const L = Array.from({ length: t.n }, (_, i) => ({ i, v: at(t, c, i) }))
          .filter((q): q is { i: number; v: number } => q.v !== null && q.v >= 0)
          .sort((a, b) => b.v - a.v),
        all = L.reduce((a, q) => a + q.v, 0);
      if (L.length < 12 || all <= 0) continue;
      let a = 0;
      const run = L.map((q) => (100 * (a += q.v)) / all);
      const cuts = [
        ...new Map(
          pairs(m, L.length)
            .filter((q) => Math.abs(run[q.k - 1]! - q.p) <= 0.55 * 10 ** -q.dp && run[q.k - 1]! > (100 * q.k) / L.length + 15)
            .map((q) => [q.k, q]),
        ).values(),
      ]
        .sort((p, q) => p.k - q.k)
        .slice(0, 2);
      if (!cuts.length) continue;
      const what = wordsIn(c.name.replace(/\([^)]*\)/g, "")).toLowerCase(),
        one = wordsIn(id.name.replace(/\([^)]*\)/g, "")),
        many = /[A-Z]$/.test(one) ? `${one}s` : /s$/.test(one) ? one : `${one.replace(/y$/, "ie")}s`,
        x = `${many.charAt(0).toUpperCase()}${many.slice(1)}, the most first`,
        y = `Share of ${what} (%)`;
      // "15 of the 49 are in the Far zone": some of those before the first cut, told apart by another column, as many as the write-up counts.
      const k0 = cuts[0]!.k,
        lit = t.cols
          .filter((q) => !q.made && q !== id && q !== c && q.type === "group")
          .flatMap((q) => [...new Set(q.raw)].filter((v) => v.length > 1).map((v) => ({ q, v, l: L.slice(0, k0).filter((r) => q.raw[r.i] === v) })))
          .find(
            ({ v, l }) =>
              l.length > 1 &&
              l.length < k0 &&
              m.sentences.some(
                (s) => new RegExp(`\\b${l.length}\\b[^.]{0,20}\\b${k0}\\b`).test(s.text) && s.text.toLowerCase().includes(v.toLowerCase()),
              ),
          ),
        litOn = new Set(lit?.l.map((r) => r.i));
      return [
        {
          from: t,
          head: [one, x, y, ...(lit ? ["Marked"] : [])],
          rows: L.map((q, k) => [
            id.raw[q.i]!,
            k + 1,
            Math.round(run[k]! * 100) / 100,
            ...(lit ? [litOn.has(q.i) ? `${lit.v} ${wordsIn(lit.q.name).toLowerCase()}` : ""] : []),
          ]),
          rowName: low1(one),
          notes: [`Each share is ${what} added up from the most down, out of ${all.toLocaleString("en-GB")}.`],
          offers: [
            {
              form: "curve",
              parts: { x, y, ...(lit ? { lit: "Marked" } : {}) },
              set: {
                kind: "line",
                cuts: cuts.map((q) => String(q.k)),
                dots: `one ${low1(one)}`,
                of: what,
                many: many.replace(/^[A-Z](?=[a-z])/, (w) => w.toLowerCase()),
              },
              says: `how much of all ${what} the biggest few hold, added up from the most down`,
            },
          ],
        },
      ];
    }
    return [];
  });
};
