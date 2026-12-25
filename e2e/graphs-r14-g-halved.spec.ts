import { test } from "@playwright/test";
import { halvings, tooSoon } from "../lib/graphs/halved";
import { askAgain } from "../lib/graphs/graph5";
import { go } from "./fixtures/graphs/cases/r14-g-kit";
import { is } from "./graphs";

/** The time to halve, to double or of one time constant is not the time it was over. */
test("the time to halve, to double or of one time constant is not the time it was over", async () => {
  const SOON: [string, string][] = [
    ["Nitrate cleared the pond in five hours", "The half-life of nitrate was 5.2 h in our four ponds."],
    ["The tracer was gone from the soil in nine days", "Its half-life in the clay was 9 days."],
    ["Yeast filled the flask in 90 minutes", "The doubling time was 92 min at 30 \u00b0C."],
    ["The capacitor discharged in 4.7 seconds", "The time constant was 4.7 s."],
    ["The froth had disappeared after two minutes", "It took 118 seconds to fall to half its first height."],
    ["The tank was full in three hours", "The time constant of the filling curve is 3.0 h."],
  ];
  for (const [t, say] of SOON) is(`too soon: ${t}`, tooSoon(t, say) !== null);
  const FINE: [string, string][] = [
    ["Nitrate halved in the pond in five hours", "The half-life of nitrate was 5.2 h."],
    ["Half the nitrate had left the pond in five hours", "The half-life of nitrate was 5.2 h."],
    ["Nitrate cleared the pond in 26 hours", "The half-life of nitrate was 5.2 h."],
    ["The last swimmer left the pool in 40 minutes", "Each length took about 40 seconds."],
    ["The froth had disappeared after two minutes", "It fell to half in 20 seconds. The froth had vanished within 2 minutes."],
    ["Most of the dye had cleared in ten minutes", "The half-life was 10 minutes."],
    ["Yeast doubled every 90 minutes", "The doubling time was 92 min."],
    ["Runners finished the lap in two minutes", "The fastest split was halved by training, from 2 minutes to 1 minute."],
  ];
  for (const [t, say] of FINE) is(`left alone: ${t}`, tooSoon(t, say) === null, tooSoon(t, say)?.why);

  // The question goes back, whatever kind of answer it was, and the picture takes a title that is true.
  const { paper, a, d, g } = await go(
    {
      title: "The dye cleared the tank in six minutes",
      kind: "lines",
      measure: "Dye left, mg/L",
      across: ["0", "6", "12", "18", "24"],
      acrossName: "Time, min",
      rows: [["Dye", 80, 40, 20, 10, 5]],
      rowIs: "tank",
    },
    {
      say: "The half-life of the dye was 6 min.",
      csv: [
        ["Time (min)", "Dye left (mg/L)"],
        [0, 80],
        [6, 40],
        [12, 20],
        [18, 10],
        [24, 5],
      ],
    },
  );
  is("asked again with the reason", /fall by half/.test(askAgain(a, paper) ?? ""), askAgain(a, paper));
  is("no false title is drawn", g?.recipe.origin !== "ai", d.show, g?.recipe.title);
  is("the student is asked", d.questions.length > 0);
  is("a column of half-lives counts", halvings(paper.m).length === 0);
});
