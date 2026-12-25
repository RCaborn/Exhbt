import { type AskedPlan, type Cant, listed } from "./asked-plan";
import type { Numbers } from "./asked-numbers";
import { measured } from "./measure";
import type { Paper } from "./paper";
import { number } from "./draw/text";
import { squash } from "./num";
import { meanings, Tracer } from "./traced";
import { cellNumbers, type Written, written } from "./written";

/**
 * The numbers Haiku copied into `rows`. Each is looked for in the source, under its own row's name and its own heading. One that is nowhere, or that stands under
 * other names in a table, stops the graph, and the line says which.
 */
export function fromRows(p: AskedPlan, paper: Paper): Numbers | Cant {
  const across = p.kind === "dots" || p.kind === "dates" ? [] : p.across,
    wide = Math.max(1, across.length);
  if (across.length < 2 && ["pairs", "sides", "whole", "cloud"].includes(p.kind))
    return { cant: `"across" names ${across.length || "none"} of the two or more numbers each row has.` };
  const odd = p.rows.find((r) => r.values.length !== wide && !(p.kind === "shares" && r.values.length === 1));
  if (odd && p.kind !== "dots") return { cant: `The row "${odd.name}" has ${odd.values.length} values, and "across" has ${across.length}.` };
  const values = p.rows.map((r) => Array.from({ length: wide }, (_, j) => numberOf(r.values[j] ?? ""))),
    all = values.flat(),
    blank = p.rows.flatMap((r, i) => values[i]!.flatMap((v, j) => (v ? [] : [across[j] ? `${r.name}, ${across[j]}` : r.name])));
  if (blank.length === all.length) return { cant: `The rows have names and no numbers: ${listed(p.rows.map((r) => r.name))}.` };
  // The whole of a share may be left out where the share is a percentage.
  const bad = p.kind === "shares" ? values.flatMap((r, i) => (r[0] && (r[1] || r[0].unit === "%" || isShare(p)) ? [] : [p.rows[i]!.name])) : blank;
  if (p.kind === "lines" ? blank.length * 4 > all.length : bad.length)
    return {
      cant: `There is no number for ${listed(p.kind === "shares" ? bad : blank)}. Copy each one, or, where the source prints none, say in "file" which column to work them out from.`,
    };

  const wrong = lost(p, values, paper);
  if (wrong) return { cant: wrong };
  const at = p.kind === "lines" ? placesOf(across) : across.length ? { v: across.map((_, j) => j), dp: 0, steps: across.map(squash) } : undefined,
    shares = p.kind === "shares",
    cells = values.flatMap((r, i) => (shares ? [{ i, j: 0, w: r[0] }] : r.map((w, j) => ({ i, j, w })))),
    units = new Set(cells.flatMap((c) => (c.w ? [c.w.unit ?? ""] : [])));
  return {
    names: p.rows.map((r) => squash(r.name)),
    inOrder: false,
    row: cells.map((c) => c.i),
    ...(at && !shares ? { at: { ...at, v: cells.map((c) => at.v[c.j]!) } } : {}),
    v: cells.map((c) => c.w?.v ?? null),
    ...(shares ? { of: values.map((r) => r[1]?.v ?? null), pct: values.some((r) => r[0]?.unit === "%") || isShare(p) } : {}),
    said: cells.map((c) => (c.w && /\d/.test(c.w.text) ? number(c.w.v, c.w.dp) : "")),
    ...(units.size === 1 && [...units][0] ? { unit: [...units][0] } : {}),
    dp: Math.max(...cells.map((c) => c.w?.dp ?? 0)),
    from: paper.grids.find(
      (g) => !g.inText && values.flat().every((v) => !v || g.cells.some((r) => r.some((c) => cellNumbers(c).some((w) => same(w, v))))),
    )?.from ?? { kind: "typed", file: "" },
    notes: [],
  };
}
const isShare = (p: AskedPlan): boolean => measured(p.measure).unit === "%" && !p.rows.some((r) => Number(r.values[0]) > 100) && !countsOf(p);
/** "9" of "40": a count and its whole. A percentage beside its whole is nearly always written with its sign. */
const countsOf = (p: AskedPlan): boolean => p.rows.every((r) => /^\d+$/.test(r.values[0] ?? "") && /^\d+$/.test(r.values[1] ?? ""));

const numberOf = (raw: string): Written | null => (squash(raw) ? (cellNumbers(raw)[0] ?? written(raw)[0] ?? null) : null);
const same = (a: Written, b: Written): boolean => Math.abs(Math.abs(a.v) - Math.abs(b.v)) <= 1e-9 * Math.max(1, Math.abs(a.v));

/** The first copied number that isn't where it should be, in words. */
function lost(p: AskedPlan, values: (Written | null)[][], paper: Paper): string | null {
  const T = new Tracer(
      {
        rows: p.rows.map((r, i) => ({ name: r.name, values: values[i]! })),
        across: p.across,
        measure: p.measure,
        shares: p.kind === "shares",
        mixed: p.kind === "cloud",
      },
      paper.grids,
      paper.text,
      paper.facts,
      meanings(paper.grids, paper.text),
    ),
    found = T.all(),
    told = written(paper.text);
  for (const [i, r] of found.entries())
    for (const [j, t] of r.entries()) {
      const v = values[i]![j];
      if (!v || told.some((w) => same(w, v)) || (t.is !== "nowhere" && t.is !== "swap")) continue;
      const who = [p.rows[i]!.name, p.across[j]].filter(Boolean).join(", "),
        there = t.own?.w[0]?.text ?? t.there?.text;
      if (t.is === "nowhere") return `${v.text}, given for ${who}, is nowhere in the source${there ? `, which has ${there} there` : ""}.`;
      if (there) return `${v.text}, given for ${who}, stands under another name in the source, which has ${there} there.`;
    }
  return null;
}

/** Steps along the bottom as numbers where every one of them holds one and they are alike but for it, "2.5 m" and "3.5 m", "Week 1" and "Week 2". Other names stand evenly, in the order given. */
export function placesOf(across: readonly string[]): { v: number[]; dp: number; steps?: string[]; said?: string[] } {
  const split = across.map((a) => /^(\D*?)([-\u2212]?\d[\d,]*(?:\.\d+)?)(\D*)$/.exec(squash(a))),
    v = split.map((m) => (m ? Number(m[2]!.replace(/,/g, "").replace("\u2212", "-")) : NaN)),
    rest = new Set(split.map((m) => (m ? `${m[1]}|${m[3]}` : ""))),
    dp = Math.max(0, ...split.map((m) => (m?.[2]?.split(".")[1] ?? "").length));
  if (v.some(Number.isNaN) || rest.size > 1 || new Set(v).size < v.length) return { v: across.map((_, j) => j), dp: 0, steps: across.map(squash) };
  const said = v.map((n, i) => ({ n, t: squash(across[i]!) })).sort((a, b) => a.n - b.n);
  return { v, dp, ...(said.length <= 24 ? { said: said.map((q) => q.t) } : {}) };
}
