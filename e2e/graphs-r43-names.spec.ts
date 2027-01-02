import { test } from "@playwright/test";
import { is } from "./graphs";
import { askedGraph, candidates, printed, type EyePlan } from "../lib/graphs/eye";
import { planOf } from "../lib/graphs/graph5";
import { ask, plan, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

/** The line under the title doesn't say what a row or a line is where its name stands beside it: "Each line is one shift" was said of two audits, and "Each dot is one sorting method" says nothing that the names don't. All made up. */
test("the line under the title doesn't say what a row or a line is where its name stands beside it", async () => {
  const text = "# Rounds\n\nAt the first audit 61% of the day rounds and 48% of the night rounds were on time. At the second it was 70% and 74%.\n",
    pairs = ask(await wrote(text), {
      kind: "pairs",
      title: "Night rounds on time rose from 48% to 74%",
      measure: "Rounds on time, %",
      across: ["Day", "Night"],
      rows: [
        ["First audit", "61%", "48%"],
        ["Second audit", "70%", "74%"],
      ],
      oneIs: "shift",
    });
  is(
    "two rows with names: nothing is said of what a line is",
    !!pairs.g && !/Each line is one/.test(pairs.words),
    pairs.cant || pairs.words.slice(0, 200),
  );

  const dots = (rows: [string, ...string[]][], oneIs: string, measure = "Eggs a week") =>
      ask(await0, { kind: "dots", title: "What the count showed", measure, across: ["Count"], rows, oneIs }),
    await0 = await wrote(
      "# Hens\n\nThe hens at Low Barn laid 41 eggs a week, at Mill Yard 36 and at Top Field 29. By breed: light breeds 41, heavy breeds 36, mixed 29. By number: H12 41, H15 36, H21 29.\n",
    ),
    yards = dots(
      [
        ["Low Barn", "41"],
        ["Mill Yard", "36"],
        ["Top Field", "29"],
      ],
      "yard",
    ),
    coded = dots(
      [
        ["H12", "41"],
        ["H15", "36"],
        ["H21", "29"],
      ],
      "hen",
    ),
    mean = dots(
      [
        ["Light breeds", "41"],
        ["Heavy breeds", "36"],
        ["Mixed", "29"],
      ],
      "breed group",
      "Average eggs a week",
    );
  is("dots with names go without the line", !!yards.g && !/Each dot is one/.test(yards.words), yards.cant || yards.words.slice(0, 200));
  is("a code is no name: there the line says what it stands for", /Each dot is one hen/.test(coded.words), coded.cant || coded.words.slice(0, 200));
  is("that a dot is an average is still said", /Each dot is one breed group’s average/.test(mean.words), mean.cant || mean.words.slice(0, 200));

  const sides = ask(await wrote("# Clubs\n\nChess had 14 girls and 22 boys, and choir had 31 girls and 12 boys.\n"), {
    kind: "sides",
    title: "More girls than boys sang in the choir",
    measure: "Children, count",
    across: ["Girls", "Boys"],
    rows: [
      ["Chess", "14", "22"],
      ["Choir", "31", "12"],
    ],
    oneIs: "club",
  });
  is("nor is a row said to be one club", !!sides.g && !/Each row is one/.test(sides.words), sides.cant || sides.words.slice(0, 200));

  const lines = (rows: [string, ...string[]][], oneIs: string, said: string) =>
      wrote(said).then((m) =>
        ask(m, {
          kind: "lines",
          title: "The shaded bed stayed wetter for longer",
          measure: "Soil moisture, %",
          across: ["0", "2", "4", "6"],
          acrossName: "Days since rain",
          rows,
          oneIs,
        }),
      ),
    beds = await lines(
      [
        ["Open bed", "38", "31", "22", "14"],
        ["Shaded bed", "39", "35", "30", "26"],
      ],
      "bed",
      "# Beds\n\nOpen bed: 38, 31, 22, 14. Shaded bed: 39, 35, 30, 26. Days 0, 2, 4 and 6 since rain.\n",
    ),
    codes = ask(
      await withFile(
        "beds.csv",
        [["Bed", "Day", "Moisture"], ...["B1", "B2"].flatMap((b, k) => [38, 31, 22, 14].map((v, i) => [b, i * 2, v + k * i * 4]))],
        "# Beds\n\nTwo beds were measured on days 0, 2, 4 and 6 since rain.\n",
      ),
      {
        kind: "lines",
        title: "The shaded bed stayed wetter for longer",
        measure: "Soil moisture, %",
        acrossName: "Days since rain",
        oneIs: "bed",
        file: { table: "beds.csv", y: "Moisture", x: "Day", by: "Bed", how: "each" },
      },
    );
  is("lines with names at their ends go without it", !!beds.g && !/Each line is one/.test(beds.words), beds.cant || beds.words.slice(0, 200));
  is("lines with codes keep it", /Each line is one bed/.test(codes.words), codes.cant || codes.words.slice(0, 200));

  /* A file with one row for each child, whose rows have no names on the picture. */
  const kids = ask(
    await withFile(
      "spelling.csv",
      [["Child", "Before", "After"], ...[7, 9, 6, 8, 5, 9, 7, 6, 4, 8, 6, 7].map((v, i) => [`C${i + 1}`, v, v + 2 + (i % 3)])],
      "# Spelling\n\n12 children were tested before and after. All 12 scored higher afterwards.\n",
    ),
    {
      kind: "pairs",
      title: "All 12 children scored higher after the course",
      measure: "Spelling score out of 20",
      oneIs: "child",
      file: { table: "spelling.csv", y: ["Before", "After"], by: "Child", how: "each" },
    },
  );
  is("a line for every child still says so", /Each line is one child/.test(kids.words), kids.cant || kids.words.slice(0, 200));

  /* Two ways of measuring the same 14 swimmers, planned as two averages. The picture has a line for each swimmer, and says so. */
  const pool = [31.2, 28.4, 35.9, 40.1, 26.7, 33.3, 38.2, 29.9, 36.4, 41.5, 27.8, 34.6, 30.5, 37.7],
    off = [1.4, 0.6, 2.1, 1.1, 0.3, 1.9, 2.6, 0.9, 1.2, 1.7, 0.4, 2.3, 1.5, 0.8],
    { paper: page } = await planOf([
      {
        name: "report.md",
        bytes: new TextEncoder().encode(
          "# A stopwatch against the pads\n\nI timed 14 swimmers over one length by hand and with the touch pads. The stopwatch read 1.3 s longer on average (pads 33.7 s, stopwatch 35.1 s), and I wanted to know whether the two agree well enough to use a stopwatch at club races.\n",
        ),
      },
      {
        name: "times.csv",
        bytes: new TextEncoder().encode(["ID,Pads,Stopwatch", ...pool.map((v, i) => `S${i + 1},${v},${(v + off[i]!).toFixed(1)}`)].join("\n")),
      },
    ]),
    swim = plan({
      kind: "pairs",
      title: "A stopwatch read 1.3 seconds longer than the touch pads",
      finding: "The stopwatch read 1.3 s longer than the pads on average.",
      measure: "Mean time for one length across swimmers, s, by method",
      across: ["Pads", "Stopwatch"],
      rows: [["All 14 swimmers", "33.7", "35.1"]],
      oneIs: "group mean",
      also: ["O1"],
    }) as unknown as EyePlan,
    list = candidates(page.m, page, swim, await askedGraph(page.m, page, swim)),
    agree = list.find((c) => c.g.recipe.form === "agree"),
    said = agree ? Object.values(printed(agree.g)).flat().join(" | ") : "";
  is("the picture with a line for every swimmer is offered", !!agree, list.map((c) => c.g.recipe.form).join());
  is(
    "its lines are swimmers, as the file and the write-up have it",
    /swimmer/.test(said.replace(/title.*?\|/, "")) && !/group mean/i.test(said),
    said.slice(0, 400),
  );
  is(
    "and the scale of one swimmer's own time is no mean across swimmers",
    !/across swimmers|mean time/i.test(said) && /Time for one length/.test(said),
    said.slice(0, 400),
  );

  const stock =
      "# Slow lines\n\nOf the SKUs we counted, LX4 moved 41 times, LX7 36 times and LX9 29 times. An SKU is one product in one size. The gsm of the card was the same.\n",
    moved = async (text: string, oneIs: string) =>
      ask(await wrote(text), {
        kind: "dots",
        title: "What the count showed",
        measure: "Moves a month",
        across: ["Count"],
        rows: [
          ["LX4", "41"],
          ["LX7", "36"],
          ["LX9", "29"],
        ],
        oneIs,
      });
  const sku = await moved(stock, "sku"),
    both = await moved(stock.replace("An SKU", "A sku"), "sku");
  is("an abbreviation keeps the capitals the write-up gives it", /Each dot is one SKU/.test(sku.words), sku.cant || sku.words.slice(0, 200));
  is("and one that is written both ways stands as it came", /Each dot is one sku/.test(both.words), both.cant || both.words.slice(0, 200));
});
