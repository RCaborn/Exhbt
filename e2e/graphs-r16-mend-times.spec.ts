import { test } from "@playwright/test";
import { fill } from "../components/graphs/draw/text";
import { ask, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";
import { is } from "./graphs";

test("r16-mend-times", async () => {
  /** Times with a colon, a thing called by its number, a moment at its own day, and which numbers and which side come first. */
  const table = (head: string) => `| Swimmer | ${head} before | ${head} after |
|---|---|---|
| 1 | 1:39 | 1:12 |
| 2 | 2:05 | 1:58 |
| 3 | 0:58 | 1:01 |
| Mean | 1:34 | 1:24 |`;
  const pairs = {
    kind: "pairs" as const,
    title: "Two of three swimmers were quicker after the course",
    across: ["Before", "After"],
    rows: [
      ["Swimmer 1", "1:39", "1:12"],
      ["Swimmer 2", "2:05", "1:58"],
      ["Swimmer 3", "0:58", "1:01"],
    ] as [string, ...string[]][],
  };
  const said = await wrote(`# Swimming\n\nEach swam 50 m twice.\n\n${table("Time (min:sec)")}`),
    timed = ask(said, { ...pairs, measure: "Time for 50 m" });
  is("minutes and seconds are numbers", timed.v[0] === 1.65 && timed.v[1] === 1.2, timed.cant || timed.v.join());
  is("and are printed as they were typed", / 1:39 /.test(timed.words) && / 2:05 /.test(timed.words) && !/1\.65/.test(timed.words));
  is("the scale says how they are written", /min:sec/.test(timed.words));
  const mute = ask(await wrote(`# Swimming\n\nEach swam twice.\n\n${table("Result")}`), { ...pairs, measure: "Result over the length" });
  is("where nothing says which, the plan goes back with that reason", /may be minutes and seconds or hours and minutes/.test(mute.cant), mute.cant);
  const slept = ask(await wrote("# Sleep\n\n| Night | Sleep (h:mm) |\n|---|---|\n| Mon | 7:45 |\n| Tue | 6:30 |\n| Wed | 8:05 |"), {
    title: "The longest night was Wednesday",
    measure: "Sleep",
    rows: [
      ["Mon", "7:45"],
      ["Tue", "6:30"],
      ["Wed", "8:05"],
    ],
  });
  is("hours and minutes likewise", slept.v[0] === 7.75 && / 8:05 /.test(slept.words), slept.cant || slept.v.join());
  const wrongTime = ask(said, { ...pairs, measure: "Time for 50 m", title: "The quickest swimmer took 1:07" });
  is("a time in the title that nobody measured stops it", /1:07/.test(wrongTime.cant), wrongTime.cant);
  const runs = await withFile(
      "runs.csv",
      [
        ["runner", "week", "time (min:sec)"],
        ...[1, 2, 3, 4].flatMap((w) => [
          ["Ann", w, `${6 - (w > 2 ? 1 : 0)}:${10 + w}`],
          ["Bo", w, `7:${20 + w}`],
        ]),
      ],
      "# Runs\n\nBoth ran a mile a week.",
    ),
    file = ask(runs, {
      kind: "lines",
      title: "Ann got quicker and Bo did not",
      measure: "Time for a mile",
      acrossName: "Week",
      strong: ["Ann"],
      file: { table: "runs.csv", y: "time (min:sec)", x: "week", by: "runner", how: "each" },
    });
  is("times in a file too", / 5:14 /.test(file.words) && / 7:24 /.test(file.words), file.cant || file.words.slice(0, 300));

  const third = ask(said, { ...pairs, measure: "Time (min:sec)", rows: [["Swimmer 3", "1:34", "1:24"]] });
  is("the mean of them all never answers for a swimmer", !!third.cant && /1:34/.test(third.cant), third.cant);
  is(
    "one row by itself is not called one of anything",
    !/Each (?:line|row|dot) is one/.test(
      ask(said, { ...pairs, measure: "Time (min:sec)", oneIs: "swimmer", rows: [["Swimmer 1", "1:39", "1:12"]] }).words,
    ),
  );

  const path = await wrote(
      "# Paths\n\n| Site | On path (cm) | Off path (cm) |\n|---|---|---|\n| A | 4.1 | 1.2 |\n| B | 5.6 | 1.9 |\n| C | 3.8 | 2.2 |",
    ),
    worn = (title: string) =>
      ask(path, {
        kind: "pairs",
        title,
        measure: "Depth of the soil lost (cm)",
        across: ["On path", "Off path"],
        rows: [
          ["Site A", "4.1", "1.2"],
          ["Site B", "5.6", "1.9"],
          ["Site C", "3.8", "2.2"],
        ],
        strong: ["On path", "Off path"],
      }).g?.recipe.set?.darkAt;
  is(
    "the side the title names is dark",
    String(worn("Soil on the path wore away at every site")) === "On path",
    String(worn("Soil on the path wore away at every site")),
  );
  is(
    "and so is the other where that is the one",
    String(worn("Off the path every site kept its soil")) === "Off path",
    String(worn("Off the path every site kept its soil")),
  );

  const years = (text: string, at = "2021", acrossName = "Calendar year") =>
    ask(await0[text]!, {
      kind: "lines",
      title: "Rents rose after the bridge",
      measure: "Rent, £ a week",
      across: ["2019", "2020", "2021", "2022", "2023"],
      acrossName,
      rows: [["Rent", "90", "92", "95", "104", "110"]],
      limit: { low: at, high: at, name: "Bridge opens", on: "across" },
    });
  const T = "\n\n| Year | 2019 | 2020 | 2021 | 2022 | 2023 |\n|---|---|---|---|---|---|\n| Rent | 90 | 92 | 95 | 104 | 110 |",
    given = `# Rents\n\nThe council met on 3 March 2021. The bridge opened on 12 December 2021.${T}`,
    bare = `# Rents\n\nThe bridge opened in 2021.${T}`,
    await0: Record<string, Awaited<ReturnType<typeof wrote>>> = { [given]: await wrote(given), [bare]: await wrote(bare) };
  const day = years(given),
    low = Number(day.g?.recipe.set?.low);
  is("a moment stands where its day falls between two years", low > 2021.4 && low < 2021.5, day.cant || String(low));
  is(
    "with its date beside it, and how it was placed behind the press",
    /Bridge opens, 12 December 2021/.test(day.words) && /middle of it/.test(String(day.g?.recipe.notes)),
  );
  is("no day in the write-up: as asked", years(bare).g?.recipe.set?.low === 2021);
  is("a financial year starts nobody knows when: as asked", years(given, "2021", "Financial year").g?.recipe.set?.low === 2021);

  const wed = ask(
    await wrote("# Weddings\n\n| Month | 1600 | 1650 | 1700 |\n|---|---|---|---|\n| March | 1.2% | 4.8% | 6.7% |\n| August | 5.7% | 4.9% | 5.1% |"),
    {
      kind: "lines",
      title: "Weddings in March rose from 1.2% to 6.7%",
      measure: "Share of the weddings, %",
      across: ["1600", "1650", "1700"],
      acrossName: "Year",
      rows: [
        ["March", "1.2%", "4.8%", "6.7%"],
        ["August", "5.7%", "4.9%", "5.1%"],
      ],
      strong: ["March", "August"],
    },
  );
  is(
    "a number the title gives is printed at its own mark",
    / 1\.2% .*/.test(wed.words.replace(fill(wed.g!.recipe.title, wed.g!.recipe), "")),
    wed.cant || wed.words.slice(0, 400),
  );
});
