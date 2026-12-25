import { squash } from "./num";
import type { Cell } from "./plan";
import type { Table } from "./table";
import type { Written } from "./written";

/**
 * "The roof finished 42 days late" stands in no cell: the table has the planned date and the real one. Where one pair of
 * columns gives back every number that was copied, each on its own row, those numbers are the table's.
 */
export function between(rows: readonly string[], lane: readonly (Written | null)[], tables: readonly Table[]): (Cell | null)[] | null {
  const low = (s: string) =>
      squash(s)
        .toLowerCase()
        .replace(/^the\s+/, ""),
    given = lane.filter(Boolean).length;
  if (given < 3 || new Set(lane.map((v) => v?.v)).size < 3) return null;
  const found: { cells: (Cell | null)[] }[] = [];
  for (const t of tables) {
    if (t.n > 400 || t.made || t.turnedInto) continue;
    for (const by of t.cols.filter((c) => !c.made && (c.type === "label" || (c.type === "group" && !c.num)))) {
      const at = rows.map((n) => {
        const l = by.raw.flatMap((x, i) => (low(x) === low(n) ? [i] : []));
        return l.length === 1 ? l[0]! : -1;
      });
      if (lane.some((v, i) => v && at[i]! < 0)) continue;
      const nums = t.cols.filter(
        (c) => c.num && !c.made && (c.type === "date" ? c.grain !== "time" && c.grain !== "year" && c.grain !== "month" : c.type === "number"),
      );
      for (const a of nums)
        for (const b of nums) {
          if (a === b || a.type !== b.type || (a.unit ?? "") !== (b.unit ?? "")) continue;
          const v = at.map((i) => (i < 0 ? NaN : b.num![i]! - a.num![i]!));
          if (!lane.every((w, k) => !w || (Number.isFinite(v[k]!) && Math.abs(v[k]! - w.v) < 0.5 * 10 ** -w.dp + 1e-9))) continue;
          const dp = Math.max(0, ...lane.map((w) => w?.dp ?? 0));
          found.push({
            cells: v.map((x, k) =>
              Number.isFinite(x)
                ? {
                    v: lane[k]?.v ?? Number(x.toFixed(dp)),
                    dp: lane[k]?.dp ?? dp,
                    text: lane[k]?.text || x.toFixed(dp),
                    place: { file: t.from.file, ...(t.from.part ? { part: t.from.part } : {}), quote: `${b.name} less ${a.name}` },
                  }
                : null,
            ),
          });
        }
    }
  }
  // Two pairs of columns that both give them back say the same of the rest, or neither is taken.
  const one = found[0];
  return one && found.every((f) => f.cells.every((c, k) => c?.v === one.cells[k]?.v)) ? one.cells : null;
}
