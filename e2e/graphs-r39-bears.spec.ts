import { test } from "@playwright/test";
import { figure } from "../components/graphs/draw/figure";
import { bears } from "../lib/graphs/backed";
import { stagesOf } from "../lib/graphs/stages";
import { written } from "../lib/graphs/written";
import { is } from "./graphs";
import { ask, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

/**
 * Round 39: one question for the engine and for whoever checks a stored graph again, whether a sentence gives a title's number; and the words of the second stage where a
 * scale is called by a plural. Every project here is made up.
 */
test("r39-bears", async () => {
  const says = (sentence: string, typed: string): boolean => bears(sentence, written(typed)[0]!);
  for (const [sentence, typed] of [
    ["People kept their hand in for 9.9 seconds longer when they swore.", "10 seconds"],
    ["A copper base ran at 40.1 °C.", "40 °C"],
    ["The index came to 0.84 by March.", "84%"],
    ["43.2% of the replies were angry.", "43%"],
    ["Ten people swore.", "10 people"],
    ["| Instant oats | 12 | 2.7 | 158 |", "2.7 mmol/L"],
    ["Takings fell by £1,964.63.", "£1,964.63"],
    ["Rents fell by 7%.", "-7%"],
  ] as const)
    is(`"${typed}" stands on "${sentence}"`, says(sentence, typed), "no");
  for (const [sentence, typed] of [
    ["People kept their hand in for 9.4 seconds longer when they swore.", "10 seconds"],
    ["People kept their hand in for 9.9 seconds longer when they swore.", "9.8 seconds"],
    ["43.6% of the replies were angry.", "43%"],
    ["The correlation was 0.84.", "8.4%"],
    ["Nobody counted them.", "10 people"],
    ["We finished 84% of the work.", "0.84 metres"],
  ] as const)
    is(`"${typed}" doesn't stand on "${sentence}"`, !says(sentence, typed), "yes");

  /* The second stage. "At each days after opening" is no English, and code can't make a plural it was given into one thing. */
  {
    const rows = [1, 2, 3, 4, 5, 6].flatMap((d) => [
      ["Lid on", d, 98 - 3 * d],
      ["Lid off", d, 98 - 9 * d],
    ]);
    const m = await withFile(
      "yoghurt.csv",
      [["pot", "days after opening", "score"], ...rows],
      "# Yoghurt with and without a lid\n\nI scored the taste of one pot with its lid on and one without, once a day for six days.\n",
    );
    const { g, cant } = ask(m, {
      kind: "lines",
      title: "Without its lid the yoghurt lost its taste sooner",
      measure: "Taste, out of 100",
      acrossName: "Days after opening",
      strong: ["Lid off"],
      file: { table: "T1", y: ["score"], x: "days after opening", by: "pot" },
    });
    is("the pots are drawn", !!g, cant);
    const said = g
      ? stagesOf(g)
          .map((s) => s.says)
          .join(" ")
      : "";
    is("the days are counted, first one and then more", /from 89 at 1 day after opening to 44 at 6\./i.test(said), said);
    is("no stage says 'at each days'", !/at each/i.test(said), said);
    is("the page says no such thing either", !!g && !/at each days/i.test(figure(g, [340]).html), "it does");
  }
  {
    const m = await wrote("# One kettle\n\n| Minute | Temperature, °C |\n|---|---|\n| 1 | 31 |\n| 2 | 48 |\n| 3 | 66 |\n| 4 | 83 |\n| 5 | 97 |\n");
    const { g, cant } = ask(m, {
      kind: "lines",
      title: "The kettle warmed at an even pace",
      measure: "Temperature, °C",
      across: ["1", "2", "3", "4", "5"],
      acrossName: "Minute",
      rows: [["Kettle", "31", "48", "66", "83", "97"]],
    });
    is("the kettle is drawn", !!g, cant);
    const said = g
      ? stagesOf(g)
          .map((s) => s.says)
          .join(" ")
      : "";
    is("one line joins its own readings in order", /in order of minute\./i.test(said), said);
  }
  /* Shares a file keeps as 0.73 are drawn as 73%, and what they are called stays whole. */
  for (const [measure, want] of [
    ["Bed cover, the fraction of the bed covered (0 to 1), model output by year", "Bed cover, the share of the bed covered, model output by year, %"],
    ["Bed cover, as a fraction", "Bed cover, %"],
    ["Bed cover (fraction, 0 to 1)", "Bed cover, %"],
    ["Bed cover, 0 to 1", "Bed cover, %"],
  ] as const) {
    const m = await withFile(
      "bed.csv",
      [["year", "cover"], ...[0.3, 0.42, 0.55, 0.68, 0.73].map((v, i) => [i, v])],
      "# A bed that grew back\n\nCover went from 30% to 73% in four years.\n",
    );
    const { g, cant } = ask(m, {
      kind: "lines",
      title: "Cover grew back from 30% to 73%",
      measure,
      acrossName: "Year",
      file: { table: "T1", y: ["cover"], x: "year" },
    });
    is(`"${measure}" becomes "${want}"`, g?.recipe.set?.measure === want, String(g?.recipe.set?.measure ?? cant));
  }
  /* What a scale is called stands before its number, unless the name says what is counted. */
  for (const [name, want] of [
    ["Months from the start", /at 8 months from the start/i],
    ["Stock codes", /at 8 stock codes/i],
    ["Passes over the field", /at 8 passes|at passes over the field 8/i],
    ["Week", /at week 8/i],
    ["Distance from the window", /at distance from the window 8/i],
    ["Radius", /at radius 8/i],
    ["Moisture loss", /at moisture loss 8/i],
  ] as const) {
    const m = await withFile(
      "made-up.csv",
      [[name, "score"], ...[1, 2, 4, 8, 9, 11].map((x) => [x, x === 8 ? 61 : 20 + x])],
      "# One thing measured\n\nThe score peaked at 61.\n",
    );
    const { g, cant } = ask(m, {
      kind: "lines",
      title: "The score peaked at 61",
      measure: "Score",
      acrossName: name,
      file: { table: "T1", y: ["score"], x: name },
    });
    const said = g
      ? stagesOf(g)
          .map((s) => s.says)
          .join(" ")
      : (cant ?? "");
    is(`${name} is said as people say it`, want.test(said), said);
  }
});
