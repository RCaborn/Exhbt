import { mend } from "./mend";
import { isOffer } from "./offers";
import { turnsIn } from "./forms/curve/turns";
import type { Material } from "./read-all";
import type { Paper } from "./paper";

/**
 * An answer that names a picture code never offered, with no rows of its own, says only that the file should be drawn. Where the files offered nothing and one of them is a
 * numbered run with one reading a turn, that run is drawn in its order, and the answer keeps its title.
 */
export function runView(answer: unknown, paper: Paper, m: Material): unknown {
  if (answer === undefined || answer === null || paper?.offers?.length) return answer;
  let a: ReturnType<typeof mend> = null;
  try {
    a = mend(answer);
  } catch {
    return answer;
  }
  if (!a?.file || a.kind === "none" || a.rows.length || !isOffer(a.file.form)) return answer;
  const runs = m.tables.flatMap((t) => {
    const r = turnsIn(t, m);
    return r ? [{ t, r }] : [];
  });
  if (runs.length !== 1) return answer;
  const { t, r } = runs[0]!;
  return { ...a, file: { table: t.id, form: "time", x: r.x.name, y: [r.y.name], by: "" } };
}
