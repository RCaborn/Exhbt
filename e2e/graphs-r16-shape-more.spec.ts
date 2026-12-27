import { test } from "@playwright/test";
import { offShape, redrawn } from "../lib/graphs/first";
import { is } from "./graphs";
import { MORE, broken, everyGraph, everyShaped } from "./fixtures/graphs/cases/r16-shape-kit";
import "../lib/graphs/forms/all";

/**
 * Every fault somebody found by going over the eleventh safeguard, on every graph our readers can read here and on the reports made for those faults. Each right
 * redraw passes at every size it is shown at, down to the narrowest phone; each redraw with one thing changed is refused.
 */
test("every fault somebody found by going over the eleventh safeguard, on every graph our readers can read here and on the reports made for those faults", async () => {
  const made = await everyShaped(),
    all = [...(await everyGraph()), ...made],
    right = all.filter((o) => {
      const q = redrawn(o.table),
        off = "cant" in q ? ((q as { off?: string[] }).off ?? []) : [];
      if (off.length) is(`${o.id} keeps its shape at every size`, false, ...off);
      return !("cant" in q);
    });
  is("nearly all of what is read is drawn", right.length >= 0.85 * all.length, right.length, all.length);
  is(
    "of the reports made for a fault, the one whose sets have no names is the one that stays a picture",
    made
      .filter((o) => !right.includes(o))
      .map((o) => o.id)
      .join() === "b02-err-nolegend#0",
    ...made.filter((o) => !right.includes(o)).map((o) => o.id),
  );
  const told: string[] = [];
  for (const how of Object.keys(MORE)) {
    let of = 0;
    const missed: string[] = [];
    for (const o of right) {
      const g = broken(o, how);
      if (!g) continue;
      of++;
      if (!offShape(o.table, g).length) missed.push(o.id);
    }
    told.push(`${how}: ${of - missed.length} of ${of}${missed.length ? `, missed ${missed.join(" ")}` : ""}`);
    is(`${how} is caught on every graph it was tried on`, of > 0 && !missed.length, `${of - missed.length} of ${of}`, ...missed);
  }
});
