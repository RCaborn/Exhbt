import { test } from "@playwright/test";
import { asTheirs } from "../lib/graphs/as-theirs";
import { layout } from "../components/graphs/draw";
import { keepsShape } from "../lib/graphs/shape";
import { is } from "./graphs";
import { BREAKS, broken, everyGraph, type Own, withFewerDays, withGap } from "./fixtures/graphs/cases/r16-shape-kit";
import "../lib/graphs/forms/all";

/**
 * The eleventh safeguard on every graph our readers can read here. A right redraw passes at each size it is shown at, and the same redraw with one thing changed on
 * purpose is refused.
 */
test("the eleventh safeguard on every graph our readers can read here", async () => {
  test.setTimeout(240_000);
  const all = await everyGraph(),
    drawn: Own[] = [],
    kinds = new Map<string, number>();
  let cant = 0;
  for (const o of all) {
    const q = asTheirs(o.table);
    if ("cant" in q) {
      cant++;
      is(`${o.id} says why it stays a picture`, /stays as your own picture\.$/.test(q.cant), q.cant);
      continue;
    }
    drawn.push(o);
    const kind = o.table.theirs!.sets[0]!.drawn + (o.table.theirs!.lying ? " lying" : "");
    kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
    const wrong = [720, 520, 340].flatMap((w) => keepsShape(o.table, layout(q.g, w))).concat(keepsShape(o.table, layout(q.g, 340, { height: 210 })));
    is(`${o.id} keeps its shape at every size`, wrong.length === 0, ...wrong);
  }
  is("most of what is read can be drawn", drawn.length >= 0.85 * all.length, drawn.length, all.length);
  for (const kind of ["line", "line with marks", "dots", "bars", "bars lying", "pieces", "bins", "boxes"])
    is(`there are ${kind} among them`, (kinds.get(kind) ?? 0) > 0);

  const gaps = drawn.flatMap((o) => {
    const table = withGap(o.table);
    return table ? [{ ...o, id: `${o.id} with a gap`, table }] : [];
  });
  const days = drawn.flatMap((o) => {
    const table = withFewerDays(o.table);
    return table ? [{ ...o, id: `${o.id} with fewer days`, table }] : [];
  });
  for (const o of [...gaps, ...days]) {
    const q = asTheirs(o.table),
      wrong = "g" in q ? keepsShape(o.table, layout(q.g, 720)) : [q.cant];
    is(`${o.id} keeps its shape`, wrong.length === 0, ...wrong);
  }

  const told: string[] = [];
  for (const how of Object.keys(BREAKS)) {
    let of = 0,
      caught = 0;
    const missed: string[] = [];
    for (const o of how === "a gap joined" ? gaps : how === "dates at even steps" ? days : drawn) {
      const g = broken(o, how);
      if (!g) continue;
      of++;
      const says = keepsShape(o.table, layout(g, 720));
      if (says.length) caught++;
      else missed.push(o.id);
    }
    told.push(`${how}: ${caught} of ${of}${missed.length ? `, missed ${missed.join(" ")}` : ""}`);
    is(`${how} is caught on every graph it was tried on`, of > 0 && !missed.length, `${caught} of ${of}`, ...missed);
  }
});
