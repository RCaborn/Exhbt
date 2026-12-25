import { squash } from "./num";
import type { Cell } from "./plan";
import type { Table } from "./table";
import type { Written } from "./written";

/**
 * "The roof finished 42 days late" stands in no cell: the table has the planned date and the real one. Where one pair of
 * columns gives back every number that was copied, each on its own row, those numbers are the table's, and so is the
 * one the answer left out.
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

/**
 * "Channel A gave 58% of its time to politics", worked out from a file of items with their lengths. Where the file's own
 * shares give back every number that was copied, the one the answer left out is the file's too. The numbers are per cent.
 */
export function sharesOf(
  rows: readonly string[],
  across: readonly string[],
  values: readonly (readonly (Written | null)[])[],
  tables: readonly Table[],
): (Cell | null)[][] | null {
  const low = (s: string) => squash(s).toLowerCase(),
    given = values.flat().filter((v): v is Written => !!v);
  if (given.length < 4 || across.length < 2 || rows.length < 2 || given.some((v) => v.v < 0 || v.v > 100)) return null;
  const words = (s: string) =>
      low(s)
        .split(/[^a-z0-9]+/)
        .filter((w) => w && !/^(?:and|the|of|or|news|other)$/.test(w)),
    found: (Cell | null)[][][] = [];
  for (const t of tables) {
    if (t.made || t.turnedInto || t.n < 2 * rows.length) continue;
    const sets = t.cols.filter((c) => !c.made && c.levels && c.lv);
    for (const who of sets) {
      const at = rows.map((r) => who.levels!.findIndex((l) => low(l) === low(r)));
      if (at.some((k) => k < 0)) continue;
      for (const what of sets) {
        if (what === who) continue;
        const parts = across.map((a) => {
          const one = what.levels!.findIndex((l) => low(l) === low(a));
          return one >= 0
            ? [one]
            : what.levels!.flatMap((l, k) => {
                const w = words(l);
                return w.length && w.every((x) => words(a).includes(x)) ? [k] : [];
              });
        });
        // Every word of the name belongs to one of the kinds it is made of, and no kind is in two of them.
        if (
          parts.some((p, j) => !p.length || !words(across[j]!).every((w) => p.some((k) => low(what.levels![k]!).includes(w)))) ||
          new Set(parts.flat()).size !== parts.flat().length
        )
          continue;
        for (const num of [null, ...t.cols.filter((c) => c.type === "number" && c.num && !c.made)]) {
          const whole = rows.map(() => 0),
            part = rows.map(() => across.map(() => 0));
          for (let i = 0; i < t.n; i++) {
            const r = at.indexOf(who.lv![i]!);
            if (r < 0) continue;
            const v = num ? num.num![i]! : 1;
            if (Number.isNaN(v)) continue;
            whole[r]! += v;
            const j = parts.findIndex((p) => p.includes(what.lv![i]!));
            if (j >= 0) part[r]![j]! += v;
          }
          const v = part.map((p, r) => p.map((x) => (100 * x) / whole[r]!));
          if (!values.every((r, i) => r.every((w, j) => !w || Math.abs(v[i]![j]! - w.v) <= 0.5 * 10 ** -w.dp + 1e-9))) continue;
          const dp = Math.max(...given.map((w) => w.dp));
          found.push(
            v.map((r, i) =>
              r.map((x, j) =>
                values[i]![j] || !Number.isFinite(x)
                  ? null
                  : {
                      v: Number(x.toFixed(dp)),
                      dp,
                      text: `${x.toFixed(dp)}%`,
                      place: {
                        file: t.from.file,
                        ...(t.from.part ? { part: t.from.part } : {}),
                        quote: `${across[j]}, share of ${num ? num.name : "the rows"} for ${rows[i]}`,
                      },
                    },
              ),
            ),
          );
        }
      }
    }
  }
  const one = found[0];
  return one && found.every((f) => f.every((r, i) => r.every((c, j) => c?.v === one[i]![j]?.v))) ? one : null;
}
