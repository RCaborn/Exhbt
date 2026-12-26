import type { Numbers } from "./asked-numbers";
import { bare } from "./asked-plan";
import { number } from "@/components/graphs/draw/text";
import { squash } from "./num";
import type { Paper } from "./paper";
import { cellNumbers } from "./written";

const words = (s: string): string[] => bare(s.replace(/_/g, " ")).split(" ").filter(Boolean);
const within = (a: readonly string[], b: readonly string[]): boolean => a.length > 0 && a.every((w) => b.includes(w));
/** Which heading of a table each name is: "No previous" for "No previous convictions". Null unless every name has one of its own. */
function headsOf(names: readonly string[], heads: readonly string[]): number[] | null {
  const H = heads.map(words),
    at = names.map((n) => {
      const w = words(n),
        same = H.flatMap((h, k) => (h.join(" ") === w.join(" ") && h.length ? [k] : [])),
        near = same.length ? same : H.flatMap((h, k) => (within(h, w) || within(w, h) ? [k] : []));
      return near.length === 1 ? near[0]! : -1;
    });
  return at.every((k) => k >= 0) && new Set(at).size === at.length ? at : null;
}
/** What the picture prints in each of its places: the middle of the readings there, or the one number. */
function middles(n: Numbers): (number | null)[][] | null {
  const steps = n.at?.steps;
  if (!steps) return null;
  const out: (number | null)[][] = n.names.map(() => steps.map(() => null));
  for (const [r, row] of out.entries())
    for (let s = 0; s < steps.length; s++) {
      const l = n.v.filter((v, i): v is number => v !== null && n.row[i] === r && n.at!.v[i] === s).sort((a, b) => a - b);
      if (!l.length) continue;
      if (l.length > 1 && !n.how) return null;
      const half = l.length >> 1;
      row[s] = n.how === "median" ? (l.length % 2 ? l[half]! : (l[half - 1]! + l[half]!) / 2) : l.reduce((a, v) => a + v, 0) / l.length;
    }
  return out;
}

/**
 * A second look at what was worked out from a file. Where the write-up has a table of the same two sets of names, every number stands at its own place in it, or names and
 * numbers have gone together wrongly: 14.4 at "Unemployed, no previous convictions" when the table has it at "Employed, two previous convictions". It speaks up only where
 * the table's own numbers are all in the picture and at least two of them in another place, so that a table of something else, or of fewer rows, stops nothing.
 */
export function misplaced(n: Numbers, paper: Paper): string | null {
  const steps = n.at?.steps ?? [],
    own = n.names.length > 1 && steps.length > 1 ? middles(n) : null;
  if (!own) return null;
  for (const g of paper.grids) {
    const top = g.cells.findIndex((r) => r.filter(squash).length * 2 > (g.cells[1]?.length ?? 0)),
      head = g.cells[top] ?? [],
      under = g.cells.slice(top + 1),
      side = under.map((r) => r[0] ?? "");
    for (const lying of [false, true]) {
      const across = headsOf(lying ? n.names : steps, head.slice(1)),
        down = headsOf(lying ? steps : n.names, side);
      if (!across || !down) continue;
      let right = 0,
        blank = 0;
      const wrong: string[] = [];
      own.forEach((cells, r) =>
        cells.forEach((v, s) => {
          const there = cellNumbers(under[lying ? down[s]! : down[r]!]?.[1 + (lying ? across[r]! : across[s]!)] ?? "", false),
            is = (q: number | null) => q !== null && there.some((w) => Math.abs(w.v - q) <= 0.5 * 10 ** -w.dp + 1e-9);
          if (v === null || !there.length) blank++;
          else if (is(v)) right++;
          else if (own.some((l, a) => l.some((q, b) => (a !== r || b !== s) && is(q))))
            wrong.push(
              `${there[0]!.text} for ${n.names[r]}, ${steps[s]}, and the names and codes of this plan put ${number(Number(v.toFixed(there[0]!.dp)), there[0]!.dp)} there`,
            );
          else blank = Infinity;
        }),
      );
      if (wrong.length > 1 && blank === 0 && right <= wrong.length + 1)
        return `The write-up's own table has ${wrong[0]}. Say in "called" which code of which column each name stands for.`;
    }
  }
  return null;
}
