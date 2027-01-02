import { bare, type AskedPlan } from "./asked-plan";
import { squash } from "./num";
import type { Paper } from "./paper";
import { meanings } from "./traced";
import { cellNumbers, type Written } from "./written";

/**
 * "13 disagreed" of a statement that 6 strongly disagreed with and 7 disagreed: no source prints 13, and the same two neighbouring cells add up to the plan's
 * number in every one of its rows. So a number that a plan worked out from a tally is proven, column by column, and the reader is told what was added up.
 */
export type Added = { said: string } | { /** Every row but this one is that sum. */ slip: string };
export function addedUp(p: AskedPlan, values: readonly (readonly (Written | null)[])[], j: number, paper: Paper): Added | null {
  const want = p.rows.flatMap((r, i) => (values[i]![j] ? [{ name: r.name, v: values[i]![j]!.v, text: values[i]![j]!.text }] : []));
  let slip: Added | null = null;
  if (want.length < 2) return null;
  for (const g of paper.grids) {
    const at = want.map((w) => rowOf(g.cells, w.name));
    if (at.includes(-1) || new Set(at).size < at.length) continue;
    const top = headOver(g.cells, Math.min(...at)),
      L = at.map((k) => g.cells[k]!.map((c) => alone(c))),
      wide = Math.max(...L.map((l) => l.length));
    // The fewest cells that do it, and never one: that one would be the source's own number.
    for (let size = 2; size < wide; size++)
      for (let a = 1; a + size <= wide; a++) {
        const heads = (top < 0 ? [] : g.cells[top]!.slice(a, a + size)).map(squash);
        if (heads.length < size || heads.some((h) => !h) || oneOfThem(p.across[j] ?? "", heads)) continue;
        const is = L.map((l) => sum(l.slice(a, a + size))),
          off = is.flatMap((v, k) => (Math.abs(v - want[k]!.v) < 1e-9 ? [] : [k])),
          called = named(p.across[j] ?? "", heads, paper);
        if (!off.length) return { said: called };
        if (off.length === 1 && want.length > 2 && Number.isFinite(is[off[0]!]))
          slip ??= {
            slip: `${want[off[0]!]!.text}, given for ${[want[off[0]!]!.name, p.across[j]].filter(Boolean).join(", ")}, should be ${is[off[0]!]}: in every other row ${called.replace(/^\u201c.*?\u201d is|^Each number is/, "it is").replace(/\.$/, "")}.`,
          };
      }
  }
  return slip;
}
const sum = (l: readonly (number | null | undefined)[]): number =>
  l.length && l.every((v) => typeof v === "number") ? (l as number[]).reduce((a, b) => a + b, 0) : NaN;
/** A cell that is one number and nothing else. */
const alone = (c: string): number | null => (/^\s*\d[\d,]*(?:\.\d+)?\s*%?\s*$/.test(c) ? (cellNumbers(c)[0]?.v ?? null) : null);
/** "Bats in the north chamber" is no name for the bats of the north and the south chambers added up: it has the word that is one heading's own, and not the other's. */
function oneOfThem(name: string, heads: readonly string[]): boolean {
  const H = heads.map(wordsOf),
    own = H.map((l, k) => l.filter((w) => !H.some((q, i) => i !== k && q.includes(w)))),
    mine = wordsOf(name),
    said = own.map((l) => l.some((w) => mine.includes(w)));
  return said.some(Boolean) && own.some((l, k) => l.length > 0 && !said[k]);
}
const wordsOf = (s: string): string[] => (bare(s).match(/\p{L}{4,}/gu) ?? []).map((w) => w.slice(0, 6));
/** The one row whose own words hold most of a name's: "Grounds suitable for teaching" is "S6. The school grounds are suitable for teaching." */
function rowOf(cells: readonly (readonly string[])[], name: string): number {
  const mine = [...new Set(wordsOf(name))],
    is = cells.map((r) => {
      const side = r.find((c) => /\p{L}{2}/u.test(c)) ?? "",
        own = new Set(wordsOf(side));
      return bare(side) === bare(name) ? Infinity : r.filter((c) => alone(c) !== null).length > 1 ? mine.filter((w) => own.has(w)).length : 0;
    }),
    most = Math.max(0, ...is);
  return most && (most === Infinity || most * 2 > mine.length) && is.filter((n) => n === most).length === 1 ? is.indexOf(most) : -1;
}
/** The headings over a row: the last row above it with words over most of its numbers. */
function headOver(cells: readonly (readonly string[])[], row: number): number {
  const at = cells[row]!.flatMap((c, k) => (k && alone(c) !== null ? [k] : []));
  for (let i = row - 1; i >= 0; i--) if (at.filter((k) => /\p{L}/u.test(cells[i]![k] ?? "")).length * 2 > at.length) return i;
  return -1;
}
function named(what: string, heads: readonly string[], paper: Paper): string {
  const to = meanings(paper.grids, paper.text),
    said = heads.map((h) => {
      const own = to.get(h.toLowerCase());
      return own?.length === 1 ? own[0]!.toLowerCase() : h;
    }),
    list = said.map((s) => `\u201c${s}\u201d`);
  return `${what ? `\u201c${squash(what)}\u201d is` : "Each number is"} ${list.slice(0, -1).join(", ")} and ${list.at(-1)} added up.`;
}
