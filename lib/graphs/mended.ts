import type { Checked } from "@/components/graphs/draw";
import type { Graph } from "@/components/graphs/draw/scene";
import { number, unit as withUnit } from "@/components/graphs/draw/text";
import { read } from "./forms";

/**
 * Rows that are worked out from the others: the totals at either end of a list of steps, and a rate that is one column over the next. Where a cell the person changed
 * went into one that was the sum before, it is worked out again and they are told. Where it wasn't the sum, or they typed over the total itself, it is left as they
 * have it, and the form's own `means` says that it no longer adds up.
 */
export type Mended = { g: Checked; told: string[] };
type Cell = { part: string; row: number; to: number };
const at = (g: Graph, c: string, i: number): number | null => (i < 0 ? null : (g.val(c)[i] ?? null)),
  off = (g: Graph, c: string, n: number) => 0.5 * 10 ** -(g.col(c)?.dp ?? 0) * (n + 1) + 1e-9,
  said = (g: Graph, c: string, v: number, u?: string) => {
    const t = number(v, g.col(c)?.dp ?? 0),
      un = u ?? g.col(c)?.unit;
    return un ? withUnit(t, un) : t;
  };
const total = (g: Graph, i: number): string | null => {
    const c = g.col("total"),
      k = c?.v?.[i];
    return k === null || k === undefined ? null : (c?.levels?.[k] ?? null);
  },
  rows = (g: Graph) => Array.from({ length: g.n }, (_, i) => i);

function steps(was: Graph, now: Graph): { cells: Cell[]; told: string[] } {
  const cells: Cell[] = [],
    told: string[] = [];
  if (now.col("before")) {
    // Two states: each line before and after, and the totals of both on the last row.
    const a = rows(was).findIndex((i) => total(was, i) !== null),
      b = rows(now).findIndex((i) => total(now, i) !== null);
    if (a < 0 || b < 0) return { cells, told };
    for (const [c, name] of [
      ["before", "from"],
      ["after", "to"],
    ] as const) {
      const sum = (g: Graph, but: number) => rows(g).reduce((n, i) => n + (i === but ? 0 : (at(g, "way", i) ?? 1) * (at(g, c, i) ?? 0)), 0),
        old = at(was, c, a),
        had = at(now, c, b),
        to = sum(now, b);
      if (old === null || had !== old || Math.abs(sum(was, a) - old) > off(was, c, was.n) || Math.abs(sum(was, a) - to) < 1e-9) continue;
      cells.push({ part: c, row: b, to });
      told.push(
        `${String(now.r.set?.[name] ?? "The total")} was the sum of the lines above it, so it has been worked out again: ${said(now, c, old)} is now ${said(now, c, to)}.`,
      );
    }
    return { cells, told };
  }
  if (!now.col("v")) return { cells, told };
  const walk = (g: Graph) => {
      let n = 0,
        seen = false;
      return rows(g).map((i) => {
        const v = at(g, "v", i) ?? 0;
        if (total(g, i) === null) return void (n += v);
        if (!seen) {
          seen = true;
          n = v;
          return undefined;
        }
        return { i, name: total(g, i)!, v, sum: n };
      });
    },
    level = now.r.set?.level as string | undefined,
    A = walk(was).filter((x) => x !== undefined),
    B = walk(now).filter((x) => x !== undefined);
  for (const b of B) {
    const a = A.find((q) => q.name === b.name);
    if (!a || a.v !== b.v || Math.abs(a.sum - a.v) > off(was, "v", was.n) || Math.abs(a.sum - b.sum) < 1e-9) continue;
    // What rounding left between the sum and the total stays there.
    const to = b.v + b.sum - a.sum;
    cells.push({ part: "v", row: b.i, to });
    told.push(
      `${b.name} was what the steps came to, so it has been worked out again: ${said(now, "v", b.v, level)} is now ${said(now, "v", to, level)}.`,
    );
  }
  return { cells, told };
}
/** A rate that was one column for every so many of the next: "missed bins for every 1,000 people". */
function rate(was: Graph, now: Graph): { cells: Cell[]; told: string[] } {
  const per = Number(now.r.set?.per ?? 0),
    cells: Cell[] = [];
  if (!per || !now.col("n") || !now.col("people") || !now.col("v")) return { cells, told: [] };
  for (const i of rows(now)) {
    const [n0, p0, v0] = ["n", "people", "v"].map((c) => at(was, c, i)),
      [n1, p1, v1] = ["n", "people", "v"].map((c) => at(now, c, i));
    if (n0 == null || !p0 || v0 == null || n1 == null || !p1 || v1 !== v0 || (n0 === n1 && p0 === p1)) continue;
    if (Math.abs((per * n0) / p0 - v0) <= off(was, "v", 0)) cells.push({ part: "v", row: i, to: (per * n1) / p1 });
  }
  return { cells, told: cells.length ? ["The rate is one number over the other, so it has been worked out again."] : [] };
}
/** A p value came out of the test that gave the numbers beside it, and nothing here can run that test again. */
function tested(was: Graph, now: Graph): { cells: Cell[]; told: string[] } {
  const P = now.col("p");
  if (!P || was.n !== now.n) return { cells: [], told: [] };
  const n = rows(now).filter(
    (i) => P.v?.[i] != null && was.col("p")?.v?.[i] === P.v[i] && ["est", "low", "high"].some((c) => now.col(c) && at(was, c, i) !== at(now, c, i)),
  );
  return {
    cells: [],
    told: n.length ? ["The p value in that row came from the numbers before you changed them. Change it too, or empty its cell."] : [],
  };
}
const FORMS: Record<string, (was: Graph, now: Graph) => { cells: Cell[]; told: string[] }> = {
  build: steps,
  places: rate,
  ranges: tested,
  path: tested,
};

export function mended(was: Checked, now: Checked): Mended {
  const f = FORMS[now.recipe.form];
  if (!f || !was.data || !now.data) return { g: now, told: [] };
  const { cells, told } = f(read(was), read(now));
  if (!cells.length) return { g: now, told };
  return {
    told,
    g: {
      ...now,
      data: {
        ...now.data,
        cols: now.data.cols.map((c) => {
          const mine = cells.filter((q) => q.part === c.name);
          return mine.length
            ? {
                ...c,
                v: c.v!.map((v, i) => {
                  const q = mine.find((x) => x.row === i);
                  return q ? Math.round(q.to * 10 ** (c.dp ?? 0)) : v;
                }),
              }
            : c;
        }),
      },
    },
  };
}
