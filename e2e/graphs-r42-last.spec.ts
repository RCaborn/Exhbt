import { test } from "@playwright/test";
import { notOnesOwn } from "../lib/graphs/asked-draw";
import { is } from "./graphs";
import { ask, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

/** What the judges' reasons for the last wrong graphs showed: the best of several goes, a bare number beside one with a unit, and a scale that carried the name of one of its lines. */
test("what the judges' reasons for the last wrong graphs showed", async () => {
  /* 1. The best of each week, where the write-up's own numbers are the best of each week. Every jump here is made up. */
  const jumps = (rows: (string | number)[][], text: string) => withFile("jumps.csv", [["Week", "Group", "Jump (cm)"], ...rows], text),
    // Three goes a week. The highest: weights 31 to 39, rope 30 to 33. The averages: 29.7 to 37, and 28.7 to 32.
    goes: (string | number)[][] = (
      [
        ["Weights", 1, 31, 29, 29],
        ["Weights", 2, 33, 30, 32],
        ["Weights", 3, 36, 33, 34],
        ["Weights", 4, 39, 36, 36],
        ["Rope", 1, 30, 28, 28],
        ["Rope", 2, 30, 29, 31],
        ["Rope", 3, 32, 30, 30],
        ["Rope", 4, 33, 31, 32],
      ] as const
    ).flatMap(([who, week, ...cm]) => cm.map((v) => [week, who, v])),
    plan = {
      kind: "lines",
      title: "Weights added 8 cm to the best jump, against 3 for rope",
      finding: "The best jump rose from 31 to 39 cm with weights and from 30 to 33 cm with rope.",
      measure: "Best jump of the week, cm",
      acrossName: "Week",
      file: { table: "jumps.csv", x: "Week", by: "Group", y: "Jump (cm)", how: "each" },
      strong: ["Weights"],
      oneIs: "week",
    } as const,
    best = ask(await jumps(goes, "# Jumps\n\nEach group had three goes a week, and I kept the best jump of each week.\n"), plan as never);
  is("the best of each week is drawn", best.v.join() === "31,33,36,39,30,31,32,33", `${best.cant} ${best.v.join()}`);
  is("and the line under the title says so", /Each dot is the highest of 3 readings/.test(best.words), best.words.slice(0, 300));
  is("the title's numbers are the picture's own", best.g?.recipe.stated?.length === 0, JSON.stringify(best.g?.recipe.stated));

  /* The opposites. */
  const mean = ask(await jumps(goes, "# Jumps\n\nEach group had three goes a week, and I took the average.\n"), {
    ...plan,
    title: "Weights added 7.3 cm to the average jump, against 3.3 for rope",
    finding: "The average jump rose from 29.7 to 37.0 cm with weights and from 28.7 to 32.0 cm with rope.",
    measure: "Average jump of the week, cm",
  } as never);
  is(
    "averages stay averages",
    mean.g?.recipe.set?.how === "average" && !mean.g?.recipe.set?.best,
    `${mean.cant} ${JSON.stringify(mean.g?.recipe.set)}`,
  );
  const top = ask(await jumps(goes, "# Jumps\n\nEach group had three goes a week, and I took the average.\n"), {
    ...plan,
    title: "Weights gave the highest jumps, up from 29.7 to 37.0 cm",
    finding: "The average jump rose from 29.7 to 37.0 cm with weights, the highest of the two, and from 28.7 to 32.0 cm with rope.",
    measure: "Average jump of the week, cm",
  } as never);
  is(
    'the word "highest" alone changes nothing',
    top.g?.recipe.set?.how === "average" && !top.g?.recipe.set?.best,
    `${top.cant} ${JSON.stringify(top.g?.recipe.set)}`,
  );
  const silent = ask(await jumps(goes, "# Jumps\n\nEach group had three goes a week.\n"), {
    ...plan,
    title: "Weights added 8 cm, against 3 for rope",
    finding: "The jump rose from 31 to 39 cm with weights and from 30 to 33 cm with rope.",
    measure: "Jump, cm",
  } as never);
  is(
    "nor do the numbers alone, where no word speaks of a best one",
    !silent.g?.recipe.set?.best,
    `${silent.cant} ${JSON.stringify(silent.g?.recipe.set)}`,
  );
  // The quickest of three runs is the lowest number.
  const laps = (
      [
        ["Spikes", 1, 62, 64, 66],
        ["Spikes", 2, 60, 63, 63],
        ["Spikes", 3, 58, 61, 60],
        ["Flats", 1, 66, 67, 70],
        ["Flats", 2, 65, 68, 68],
        ["Flats", 3, 65, 66, 69],
      ] as const
    ).flatMap(([who, week, ...s]) => s.map((v) => [week, who, v])),
    quick = ask(await withFile("laps.csv", [["Week", "Shoe", "Lap (s)"], ...laps], "# Laps\n\nI kept the fastest lap of three each week.\n"), {
      ...plan,
      title: "Spikes took 4 s off the fastest lap, flats only 1",
      finding: "The fastest lap fell from 62 to 58 s in spikes and from 66 to 65 s in flats.",
      measure: "Fastest lap of the week, s",
      file: { table: "laps.csv", x: "Week", by: "Shoe", y: "Lap (s)", how: "average" },
      strong: ["Spikes"],
    } as never);
  is("the fastest lap is the lowest number", quick.v.join() === "62,60,58,66,65,65", `${quick.cant} ${quick.v.join()}`);
  is("and is called so", /Each dot is the lowest of 3 readings/.test(quick.words), quick.words.slice(0, 300));

  /* 2. A bare number that is joined to one with a unit is the same kind of thing, and no count of the readings under a limit. */
  const tempo = (title: string) =>
      jumps(
        [
          [1, "Slow", 71],
          [2, "Slow", 80],
          [3, "Slow", 90],
          [4, "Slow", 95],
          [1, "Fast", 70],
          [2, "Fast", 74],
          [3, "Fast", 80],
          [4, "Fast", 86],
        ],
        "# Tempo\n\nSlow practice gained 24 bpm and fast practice gained 16. The marked tempo is 120 bpm.\n",
      ).then((m) =>
        ask(m, {
          kind: "lines",
          title,
          finding: "Slow practice gained 24 bpm and fast practice gained 16.",
          measure: "Tempo, bpm",
          acrossName: "Week",
          file: { table: "jumps.csv", x: "Week", by: "Group", y: "Jump (cm)", how: "each" },
          limit: { low: "120", high: "120", name: "Marked tempo", on: "values" },
          strong: ["Slow"],
        }),
      ),
    tied = (q: { g?: { recipe: { facts: { value: number; key?: string }[] } } }, v: number) =>
      q.g?.recipe.facts.filter((f) => f.value === v).map((f) => f.key ?? "");
  const joined = await tempo("Slow practice gained 24 bpm, against 16 for fast practice");
  is(
    "the 16 is what fast practice gained",
    !!joined.g && tied(joined, 16)!.every((k) => !/^(?:past|short|rows|steps)/.test(k)),
    `${joined.cant} ${tied(joined, 16)}`,
  );
  // Sixteen readings under the limit, and neither line that gained 16: the write-up's number is its own, and never the count of those sixteen.
  const weeks = [1, 2, 3, 4, 5, 6, 7, 8],
    far = ask(
      await jumps(
        [
          ...weeks.map((w) => [w, "Slow", 71 + Math.round((25 * (w - 1)) / 7)]),
          ...weeks.map((w) => [w, "Fast", 68 + Math.round((18 * (w - 1)) / 7)]),
        ],
        "# Tempo\n\nSlow practice gained 24 bpm and fast practice gained 16. The marked tempo is 120 bpm.\n",
      ),
      {
        kind: "lines",
        title: "Slow practice gained 24 bpm, against 16 for fast practice",
        finding: "Slow practice gained 24 bpm and fast practice gained 16.",
        measure: "Tempo, bpm",
        acrossName: "Week",
        file: { table: "jumps.csv", x: "Week", by: "Group", y: "Jump (cm)", how: "each" },
        limit: { low: "120", high: "120", name: "Marked tempo", on: "values" },
        strong: ["Slow"],
      },
    );
  is("sixteen readings under a limit are no 16 bpm", !(tied(far, 16) ?? []).some((k) => /^(?:past|short)/.test(k)), `${far.cant} ${tied(far, 16)}`);
  const eight = await tempo("Slow practice gained 24 bpm, and all 8 readings stayed under the marked tempo");
  is("a count of the readings is still one", !!eight.g && tied(eight, 8)!.some((k) => /short/.test(k)), `${eight.cant} ${tied(eight, 8)}`);

  /* 3. A scale that belongs to several lines doesn't carry the name of one of them. */
  const spores = ["Sporormiella (dung fungus)", "Sordaria", "Podospora"];
  for (const [what, measure, names, out] of [
    [
      "one fossil's name goes from the scale of three",
      "Sporormiella per 100 marker spores, each sample",
      spores,
      "Per 100 marker spores, each sample",
    ],
    ["with a unit after a comma", "Nitrate, mg/l", ["Nitrate", "Phosphate"], "mg/l"],
    ["or in brackets", "Nitrate (mg/l)", ["Nitrate", "Phosphate"], "mg/l"],
    ["a measure that names them both stays", "Boys per 100 girls", ["Boys", "Girls"], "Boys per 100 girls"],
    ["so does one of a single thing", "Sporormiella per 100 marker spores", ["Sporormiella"], "Sporormiella per 100 marker spores"],
    ["and one that only begins with the same word", "Control group average, mm", ["Control", "Treated"], "Control group average, mm"],
    ["a name further on is left alone", "Hum level, dB, garden median", ["Garden median", "Corner average"], "Hum level, dB, garden median"],
    ["nothing goes where nothing would be left", "Nitrate, x", ["Nitrate", "Phosphate"], "Nitrate, x"],
  ] as const)
    is(what, notOnesOwn(measure, names) === out, notOnesOwn(measure, names));
});
