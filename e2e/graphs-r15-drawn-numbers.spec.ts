import { test } from "@playwright/test";
import { drawnPdf, graphsOf, num, truth } from "./fixtures/graphs/cases/drawn-kit";
import { is } from "./graphs";

/** Every number of a graph drawn in a PDF comes back in the table, under the right name; a graph that can't be read gives none. */
test("every number of a graph drawn in a PDF comes back in the table, under the right name; a graph that can't be read gives none", async () => {
  let numbers = 0,
    worst: [string, number] = ["", 0];
  for (const t of truth) {
    const r = await drawnPdf(t.id),
      got = graphsOf(r),
      say = `${t.id}, ${t.note}`;
    if (t.want !== "read") {
      if (t.want === "refuse") is(`${say}: no table`, got.length === 0, `${got.length} tables`);
      continue;
    }
    is(
      `${say}: ${t.graphs.length} table${t.graphs.length > 1 ? "s" : ""}`,
      got.length === t.graphs.length,
      `${got.length} tables`,
      r.problems.join(" "),
    );
    const left = [...got];
    for (const [k, g] of t.graphs.entries()) {
      const sets = g.series.filter((s) => !s.opt && !(g.series.length > 1 && /limit/i.test(s.name ?? ""))),
        rowsOf = sets.flatMap((s): { set: string | null; at: string | number; up: number[] }[] =>
          s.boxes
            ? s.boxes.map(([at, ...up]) => ({ set: s.name, at, up }))
            : s.bins
              ? s.bins.filter((b) => b[2]).map((b) => ({ set: s.name, at: b[0], up: [b[2]] }))
              : (s.points ?? s.bars ?? s.cat ?? []).map(([at, v], i) => ({
                  set: s.name,
                  at,
                  up: [num(v), ...(s.err?.[i] ? [(s.err[i]![1] - s.err[i]![0]) / 2] : [])],
                })),
        );
      const all = rowsOf.flatMap((q) => q.up),
        wide = Math.max(...all) - Math.min(0, ...all),
        ats = rowsOf.map((q) => (typeof q.at === "number" || /^\d{4}-/.test(q.at) ? num(q.at) : 0)),
        across = Math.max(...ats) - Math.min(...ats) || 1,
        logX = g.x === "log",
        logY = g.y === "log";
      // A table fits when every number of the graph has its own row in it.
      const fits = (table: (typeof got)[number]): string => {
        const boxes = !!sets[0]!.boxes,
          bins = !!sets[0]!.bins,
          many = sets.length > 1,
          setAt = many ? (boxes ? 1 : table.head.length - 1) : -1,
          first = boxes && many ? 2 : 1,
          free = new Set(table.rows.keys());
        // Readings off the edge of the graph can't be read, and the table says how many.
        let gone = Number(/At least (\d+) readings run off/.exec(table.notes?.join(" ") ?? "")?.[1] ?? 0);
        if (table.rows.length !== rowsOf.length - gone) return `${table.rows.length} rows for ${rowsOf.length}`;
        for (const q of rowsOf) {
          const near = (cell: string) => {
            const name = String(q.at).trim().toLowerCase();
            if (cell.trim().toLowerCase() === name) return true;
            const a = bins ? num(cell.split(" to ")[0]!) : num(cell),
              b = num(q.at);
            return logX ? Math.abs(a / b - 1) < 0.01 : Math.abs(a - b) <= 0.004 * across;
          };
          const hit = [...free].find((i) => {
            const row = table.rows[i]!;
            return (
              (!many || q.set === null || row[setAt]!.toLowerCase() === q.set.toLowerCase()) &&
              near(row[0]!) &&
              q.up.every((v, c) => (logY ? Math.abs(num(row[first + c]!) / v - 1) < 0.01 : Math.abs(num(row[first + c]!) - v) <= 0.004 * wide))
            );
          });
          if (hit === undefined && gone-- > 0) continue;
          if (hit === undefined) return `nothing for ${q.set ?? ""} ${q.at}: ${q.up.join(", ")}`;
          free.delete(hit);
          numbers += q.up.length;
          const fine = (g.y === "category" ? table.rings!.fine.x : table.rings!.fine.y) ?? 0;
          q.up.forEach((v, c) => {
            const err = Math.abs(num(table.rows[hit]![first + c]!) - v) / (logY ? Math.abs(v) : 1);
            if (err > worst[1] * fine) worst = [t.id, err / fine];
          });
        }
        return "";
      };
      const said = left.map(fits),
        i = said.indexOf("");
      is(`${say}: graph ${k + 1} is right`, i >= 0, said.join(" / ").slice(0, 200));
      if (i >= 0) left.splice(i, 1);
    }
  }

  is("hundreds of numbers were met", numbers > 1200, numbers);
});
