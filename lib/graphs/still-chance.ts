import type { Checked } from "@/components/graphs/draw";
import type { PlotData } from "./recipe";

/**
 * Whether a gap could be chance is worked out from every number behind it, and nothing here can run that test again. So the line that says it, "p = 0.31: a gap this
 * size could be chance", stands only over the numbers it was worked out from. It goes when one of them is changed, and the person is told. A row called something else,
 * and an empty row on its way to being typed in, change none of them.
 */
const P = /\bp[\s-]?(?:values?\s*)?(?:of\s*)?[=<>\u2264\u2265]?\s*(?:0?\.\d+|<\s*0?\.\d+)/i;
/** The numbers of the rows as they stand, with who is in a group with whom and not what the groups are called. */
function behind(d: PlotData): string {
  const cols = d.cols.filter((c) => c.v),
    code = cols.map((c) => {
      const seen = new Map<number, number>();
      return c.levels ? c.v!.map((v) => (v === null ? null : (seen.get(v) ?? (seen.set(v, seen.size), seen.size - 1)))) : c.v!;
    });
  return JSON.stringify(
    Array.from({ length: d.rows }, (_, i) =>
      cols.map((c, k) =>
        c.levels || c.type === "date" || code[k]![i] == null ? code[k]![i] : Number((code[k]![i]! / 10 ** (c.dp ?? 0)).toPrecision(12)),
      ),
    ).filter((r) => r.some((v, k) => v !== null && v !== undefined && !cols[k]!.levels)),
  );
}
/** Somebody's own words at the end of a sentence of ours, with the full stop it needs when theirs have none. */
export const quoted = (t: string) => `\u201c${t}\u201d${/[.!?\u2026]$/.test(t.trim()) ? "" : "."}`;
export function stillChance(was: Checked, now: Checked): { g: Checked; told: string[] } {
  const r = now.recipe,
    p = r.tested ? P.exec(r.tested)?.[0].trim() : undefined;
  if ((!r.chance && !p) || !was.data || !now.data || behind(was.data) === behind(now.data)) return { g: now, told: [] };
  const { chance, unclear, ...rest } = r;
  void unclear;
  return {
    g: chance ? { ...now, recipe: rest } : now,
    told: [
      ...(chance
        ? [
            `The line under the title came from the numbers before you changed them, so it has been taken off: ${quoted(chance)} If you test the new numbers, write what you find under Words.`,
          ]
        : []),
      ...(p ? [`The line under the graph gives \u201c${p}\u201d, which came from the numbers before you changed them. Check it.`] : []),
    ],
  };
}
