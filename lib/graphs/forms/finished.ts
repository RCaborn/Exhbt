import type { Copied } from "../plan";
import { parseDay, squash } from "../num";
import { stepsOf } from "@/components/graphs/draw/order";
import { Graph } from "@/components/graphs/draw/scene";
import type { Form, Made, Paper, Table, Told } from "./types";

const ordered = (names: string[]): boolean => !!stepsOf(names) || names.every((n) => /\d/.test(n) || !!parseDay(n));
/**
 * An answer that copied numbers out of a table the write-up already had finished: the form draws the whole of that table, where every number that was copied is in
 * the row or the column of the name it was given, or is one the finished picture vouches for by that name. One that isn't, and nothing is drawn here.
 */
export function finished(f: Form, p: Copied, paper: Paper, o: { across?: number; title?: boolean } = {}): Made | null {
  if (p.kind === "cloud" || p.kind === "dates" || p.across.length < (o.across ?? 1)) return null;
  const cells = p.rows.flatMap((r) => r.cells.flatMap((c, j) => (c ? [{ names: [r.name, p.across[j]?.name ?? ""], v: c.v, dp: c.dp }] : [])));
  if (cells.length < 3) return null;
  const told: Told = {
      title: p.title,
      strong: p.strong,
      measure: p.measure,
      rowIs: p.rowIs,
      rowsAre: p.rowsAre,
      ...(p.note ? { note: p.note } : {}),
      ...(p.tested ? { tested: p.tested } : {}),
    },
    low = (s: string) => squash(s).toLowerCase(),
    near = (a: number, c: { v: number; dp: number }) => Math.abs(a - c.v) <= 0.5 * 10 ** -c.dp + 1e-9;
  for (const t of paper.m.tables) {
    if (t.from.kind !== "doc-table") continue;
    const at = (t as Table).cols,
      head = (c: Table["cols"][number]) => low(c.say ?? c.name),
      held = (n: string, c: { v: number; dp: number }): boolean => {
        const k = low(n);
        return (
          !!k &&
          at.some((x) =>
            x.num
              ? low(x.name) === k || head(x) === k
                ? x.num.some((v) => near(v, c))
                : false
              : x.raw.some((r, i) => low(r ?? "") === k && at.some((y) => y.num && near(y.num[i]!, c))),
          )
        );
      };
    if (
      o.title &&
      p.kind === "lines" &&
      ordered(p.across.map((x) => x.name)) &&
      at.filter((x) => x.num).length <= p.across.filter((_, j) => p.rows.some((r) => r.cells[j])).length
    )
      continue; // every step of a run was copied: it is a run
    for (const offer of f.offers(t, paper.m)) {
      const made = f.fromFile(offer, told, paper.m);
      if (!("g" in made)) continue;
      const g = new Graph(made.g.recipe, made.g.data!);
      let V: { value: number; says: string }[] | null = null;
      if (o.title && told.title && made.g.recipe.origin === "code") continue; // The plainer picture may bear out a title that this one can't.
      if (
        cells.every(
          (c) => c.names.some((n) => held(n, c)) || (V ??= f.facts(g)).some((v) => near(v.value, c) && low(v.says).includes(low(c.names[0]!))),
        )
      )
        return made;
    }
  }
  return null;
}
