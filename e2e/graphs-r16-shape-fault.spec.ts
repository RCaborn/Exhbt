import { test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { asTheirs } from "../lib/graphs/as-theirs";
import { layout } from "../components/graphs/draw";
import { formOf, read } from "../lib/graphs/forms/all";
import { readFile } from "../lib/graphs/read";
import { seenIn } from "../lib/graphs/seen";
import { keepsShape } from "../lib/graphs/shape";
import { drawn, material } from "./fixtures/graphs/cases/r13-b-kit";
import { is } from "./graphs";
import { SHAPED } from "./fixtures/graphs/cases/where";

/**
 * The eleventh safeguard, and the fault it was made for. Six volunteers' readings were drawn in the student's report on plain axes, where they rise to a peak and
 * curve down. Our first redraw stood the same readings on a scale that halves, where they are nearly straight lines, and asked "Is this your graph?".
 */
test("the eleventh safeguard, and the fault it was made for", async () => {
  test.setTimeout(120_000);
  const file = await readFile({ name: "report.pdf", bytes: new Uint8Array(readFileSync(join(SHAPED, "521-report.pdf"))) }),
    theirs = file.tables.find((t) => t.theirs)!;
  is("the reader says how the graph was drawn", !!theirs.theirs);
  is(
    "plain axes, six lines, joined all the way",
    theirs.theirs!.along.scale === "numbers" &&
      theirs.theirs!.up.scale === "numbers" &&
      theirs.theirs!.sets.length === 6 &&
      theirs.theirs!.joins.length === 57,
    theirs.theirs!.joins.length,
  );

  /* The first redraw: the same readings on a scale where each grid line is half the one above. */
  const m = await material(
      "plasma.csv",
      [["Volunteer", "Time (h)", "Plasma ibuprofen (mg/L)"], ...theirs.rows.map((r) => [r[2]!, Number(r[0]), Number(r[1])])],
      "Six volunteers took one tablet. The half-life came from the last four points of each line. The mean half-life was 2.1 h, from 1.6 h to 2.4 h.",
    ),
    form = formOf("family")!,
    t = m.tables.find((q) => form.offers(q, m).some((o) => o.set?.kind === "halving"))!,
    offer = t && form.offers(t, m).find((o) => o.set?.kind === "halving");
  is("the halving scale is still one of our pictures", !!offer);
  const first = offer
    ? drawn(
        "family",
        m,
        { title: "Ibuprofen\u2019s half-life in six volunteers was close to two hours" },
        m.tables.flatMap((q) => form.offers(q, m)).findIndex((o) => o.set?.kind === "halving"),
      )
    : null;
  is("and it draws these readings", !!first);
  if (first) {
    const says = keepsShape(theirs, layout(first, 720));
    is("the first redraw is refused", says.length > 0, ...says);
    is(
      "and it says where a reading went",
      says.some((q) => /no longer stand where they stood: V\d at [\d.]+ is \d+% of the height away/.test(q)),
      ...says,
    );
  }

  /* The same graph in the student's own shape. */
  const ours = asTheirs(theirs, {
    title: "V5\u2019s ibuprofen halved about every hour and a half",
    strong: ["V5"],
    text: "V5 halved about every hour and a half.",
  });
  is("it can be redrawn", "g" in ours, "cant" in ours ? ours.cant : "");
  if ("g" in ours) {
    for (const w of [720, 520, 340])
      is(`it keeps its shape at ${w}`, keepsShape(theirs, layout(ours.g, w)).length === 0, ...keepsShape(theirs, layout(ours.g, w)));
    is(
      "and in a tile",
      keepsShape(theirs, layout(ours.g, 340, { height: 220 })).length === 0,
      ...keepsShape(theirs, layout(ours.g, 340, { height: 220 })),
    );
    // Six lines that rise together and cross leave no room for a pointer that keeps clear of the others' marks. Then the names stand in a column, in the lines' own
    // order where they are furthest apart, each with its line's look beside it, and the words under the title say which place that is.
    const words = formOf("asked")!.count(read(ours.g), true) ?? "",
      hour = Number(/as the lines stand at ([\d.]+) h$/.exec(words)?.[1]),
      { scene, svg } = layout(ours.g, 720),
      named = [...seenIn(scene.shown!, svg).named].sort((a, b) => a.y - b.y).map((n) => scene.shown!.sets[n.set]!.name),
      high = theirs.rows.filter((r) => Number(r[0]) === hour).sort((a, b) => Number(b[1]) - Number(a[1]));
    is("the words say where the names' order comes from", hour > 0, words);
    is("and the six names go down in that order", named.length === 6 && named.join() === high.map((r) => r[2]).join(), ...named);
  }
});
