import { test } from "@playwright/test";
import { chanceSaid, unsureP } from "../lib/graphs/chance";
import { type Checked } from "../components/graphs/draw";
import { countProven, rightNouns, writtenCount } from "../lib/graphs/proven";
import { is } from "./graphs";
import { SPRINT, drawnFrom, sprintReport, sprints } from "./fixtures/graphs/cases/r15-words-kit";

/** Nothing is printed on or under a picture that the student's work doesn't bear out: what a dot is called, what could be chance, a unit, an amount for each. */
test("nothing is printed on or under a picture that the student's work doesn't bear out", async () => {
  const each = (i: number) => `P${i + 1}`,
    every = async (line: string, csv: string, plan = SPRINT) => (await drawnFrom(sprintReport(line), csv, plan)).every;

  /* 1. What one dot is. */
  let w = await every("Pupils ran once each.", sprints("Pupil", each));
  is("a name for each of 24 rows: 24 pupils", w.includes("24 pupils, one dot each."), w);
  w = await every(
    "Six pupils ran four times each.",
    sprints("Pupil", (i) => `P${(i % 6) + 1}`),
  );
  is("24 times from 6 pupils are not 24 pupils", !w.includes("24 pupils") && w.includes("6 pupils"), w);
  w = await every(
    "I timed 24 pupils once.",
    sprints("Run", (i) => `${i + 1}`),
  );
  is("no pupil's name in the file, and the write-up gives the number", w.includes("24 pupils, one dot each."), w);
  w = await every(
    "I timed them once.",
    sprints("Run", (i) => `${i + 1}`),
  );
  is("no names and no number: readings", w.includes("24 readings, one dot each."), w);
  w = await every(
    "I timed eight pupils three times.",
    sprints("Run", (i) => `${i + 1}`),
  );
  is("another number in the write-up: readings", w.includes("24 readings, one dot each.") && !/\d+ pupils/.test(w), w);
  is("143 students (n = 143)", writtenCount("students", 143, "We asked the students (n = 143) twice."));
  is("a number in words", writtenCount("trays", 18, "I grew eighteen trays of basil."));
  is(
    "two parts of one sentence add up",
    writtenCount("limpets", 96, "I measured 53 limpets from the exposed shore and 43 limpets from the sheltered one."),
  );
  is("the count of another thing proves nothing", !writtenCount("students", 143, "There were 143 answers from 18 students."));
  is("so many for each is no count of them all", !writtenCount("leaves", 12, "I picked 12 leaves from each tree."));

  /* 2. Chance: only where the write-up says so. */
  const CHANCE = /chance|luck/i,
    pupils = sprints("Pupil", each),
    both = async (line: string, plan = SPRINT) => {
      const d = await drawnFrom(sprintReport(line), pupils, plan);
      return `${d.plain} ${d.every}`;
    };
  is("the write-up says it", CHANCE.test(await both("The fall could be chance.")));
  is(
    "a p-value that settled nothing says it",
    (await both("p = 0.21 for the fall in sprint times.")).includes("p = 0.21: a gap this size could be chance"),
  );
  for (const line of [
    "I timed them once.",
    "The fall in times was tested, p = 6.7 x 10^-14.",
    "The fall in times was tested, p = 2e-5.",
    "I did not run a significance test.",
    "If I am lucky I can time more pupils next year.",
    "The error bars overlap.",
  ])
    is(`no word on chance: "${line}"`, !CHANCE.test(await both(line)), await both(line));
  const hedged = await both("I timed them once.", { ...SPRINT, tested: "24 runs; the fall could be chance" });
  is("nor where only the planner said it", !CHANCE.test(hedged) && hedged.includes("24 runs"), hedged);
  is("powers of ten are read whole", !unsureP("p = 6.7 x 10^-14").length && !unsureP("p = 9e-5").length && unsureP("p = 0.31").join() === "0.31");
  is(
    "a small p with a power of ten is hardly chance",
    chanceSaid("The gap was tested, p = 6.7 × 10⁻¹⁴") === "hardly",
    chanceSaid("The gap was tested, p = 6.7 × 10⁻¹⁴"),
  );
  is("nobody tested: no word either way", chanceSaid("I did not run a significance test.") === "");
  is("lucky if: no word on the gap", chanceSaid("A reading can be lucky if the errors cancel.") !== "could");

  /* 3. A table's heading that has an amount in it gives no unit to the numbers. */
  const echo = await drawnFrom(
    "# Echo\n\n| Room | T30 extrapolated to 60 dB |\n| --- | --- |\n| Hall | 2.41 |\n| Studio | 0.38 |\n| Gym | 3.12 |\n\nThe gym rang longest.\n",
    "",
    {
      kind: "bars",
      title: "The gym rang longest",
      measure: "Echo time",
      rows: [
        ["Hall", ["2.41"]],
        ["Studio", ["0.38"]],
        ["Gym", ["3.12"]],
      ],
    },
  );
  is("60 dB in a heading isn't the unit of an echo time", !!echo.plain && !/dB/.test(echo.plain.split("Echo time")[1] ?? "dB"), echo.plain);

  /* 4. Counting from the file. */
  const { paper, d } = await drawnFrom(
      sprintReport("They ran."),
      sprints("Pupil", (i) => `P${(i % 6) + 1}`),
      SPRINT,
    ),
    g = (d.every ?? d.plain)!;
  is("six pupils are in the file", countProven("pupils", 6, g, paper.m) && !countProven("pupils", 24, g, paper.m));
  /** The same rows under a noun that nothing bears out. */
  const called = (form: string) =>
    rightNouns({ ...g, recipe: { ...g.recipe, form, set: {}, names: { ...g.recipe.names, row: "swimmer", rows: "swimmers" } } } as Checked, paper.m)
      .recipe.names;
  is("a noun nothing bears out is a reading", called("marks").rows === "readings", called("marks").rows);
  is("readings and groups need no proof", countProven("readings", 24, g, paper.m));
});
