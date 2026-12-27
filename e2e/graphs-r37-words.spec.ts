import { test } from "@playwright/test";
import { measureAlone } from "../lib/graphs/asked-draw";
import { is } from "./graphs";
import { ask, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

/**
 * Round 37, small words and numbers a reader would stop at: one average rounded at two times, a gap that was worked out before rounding, "as the write-up prints it" in the name of
 * a measure, and a whole of two parts, whatever the picture is called. Every project here is made up.
 */
test("round 37, small words and numbers a reader would stop at", async () => {
  type Got = ReturnType<typeof ask>;
  const refused = (r: Got): string => (r.g ? `drawn: ${r.words.slice(0, 260)}` : r.cant);

  /* Marks for four posters. The file has each mark rounded to one decimal, and the write-up averaged them before that. */
  {
    const A: Record<string, number[]> = {
        Plain: [3.3, 4.7, 5.0, 4.3, 4.3, 4.7, 4.7, 4.3, 4.3, 4.5],
        Photo: [3.7, 4.0, 3.7, 4.3, 3.3, 4.0, 3.7, 4.3, 3.7, 3.9],
      },
      rows = [["poster", "mark"], ...Object.entries(A).flatMap(([k, v]) => v.map((x) => [k, x.toFixed(1)] as [string, string]))],
      mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length,
      P = {
        kind: "dots" as const,
        title: "The plain poster scored higher",
        finding: "The plain poster scored higher than the one with a photo.",
        measure: "Average mark, 1 to 7",
        file: { table: "marks.csv", y: ["mark"], x: "poster", how: "average" as const, rowIs: "judge" },
        strong: ["Plain"],
        oneIs: "judge",
      },
      // 4.41 and 3.86 from the file.
      say = async (plain: string, photo: string) =>
        ask(
          await withFile(
            "marks.csv",
            rows,
            `# Which poster works?\n\nTen people marked two posters. The plain poster scored ${plain} and the one with a photo ${photo}.`,
          ),
          P,
        );
    is(
      "the made-up file gives 4.41 and 3.86",
      mean(A.Plain!).toFixed(2) === "4.41" && mean(A.Photo!).toFixed(2) === "3.86",
      `${mean(A.Plain!)} ${mean(A.Photo!)}`,
    );
    const step = await say("4.40", "3.86"),
      same = await say("4.41", "3.86"),
      far = await say("4.35", "3.86"),
      edge = await say("4.42", "3.86"),
      alone = await say("4.40", "about the same");
    is(
      "4.40 in the write-up and 4.41 from the rounded marks: the picture prints 4.4, which both say",
      /\b4\.4\b/.test(step.words) && !/4\.41|4\.40/.test(step.words),
      refused(step),
    );
    is("where the two agree it keeps both decimals", /4\.41/.test(same.words) && /3\.86/.test(same.words), refused(same));
    is("five steps apart is no rounding: the picture keeps the file's own number", /4\.41/.test(far.words), refused(far));
    is("a step up is rounding just as well", /\b4\.4\b/.test(edge.words) && !/4\.41|4\.42/.test(edge.words), refused(edge));
    is("one near number by itself is chance, and changes nothing", !/\b4\.4\b/.test(alone.words) || /4\.41/.test(alone.words), refused(alone));
    // 3.6 and 3.7 would both be 4, and 3.25 is as well 3.2 as 3.3.
    const close = ask(
      await withFile(
        "marks.csv",
        [
          ["poster", "mark"],
          ...[4, 3, 4, 3.5, 3.5].map((x): [string, number] => ["Plain", x]),
          ...[4, 4, 4, 3.5, 3].map((x): [string, number] => ["Photo", x]),
          ...[3, 4, 3, 3].map((x): [string, number] => ["Line drawing", x]),
        ],
        "# Which poster works?\n\nPeople marked three posters. The plain poster scored 3.6, the one with a photo 3.7 and the line drawing 3.2.",
      ),
      { ...P, title: "The line drawing scored lowest", finding: "The line drawing scored 3.2.", strong: ["Line drawing"] },
    );
    is("two averages that differ are never rounded into one", /\b3\.6\b/.test(close.words) && /\b3\.7\b/.test(close.words), refused(close));
  }

  /* A gap that was worked out before the two numbers were rounded, or a slip: the student is asked. */
  {
    const T = (gap: string) =>
        `# Two ways to time a sprint\n\nThe hand timer gave 12.4 s on average and the gate 12.7 s. The gate read ${gap} s higher.`,
      G = async (gap: string, gate = "12.7") =>
        ask(await wrote(T(gap).replace("12.7", gate)), {
          kind: "pairs",
          title: `The gate read ${gap} s higher than a hand timer`,
          finding: `The gate read ${gap} s higher.`,
          measure: "Average sprint time, s",
          across: ["Hand timer", "Gate"],
          rows: [["All runners", "12.4", gate]],
          strong: ["Gate"],
          oneIs: "average",
        }),
      off = await G("0.4"),
      right = await G("0.3");
    is(
      "12.4 and 12.7 under a title that says 0.4: the student hears of it",
      off.told.some((t) => /0\.4/.test(t) && /0\.3 s apart/.test(t) && /rounding/.test(t)),
      `${off.told.join(" ")} ${refused(off)}`,
    );
    is("and the title stays as the write-up has it", /0\.4 s higher/.test(off.words.replace(/\u00a0/g, " ")), refused(off));
    is("where they fit nobody is told anything", !!right.g && !right.told.length, `${right.told.join(" ")} ${refused(right)}`);
  }

  /* The planner's words to us are no part of a measure's name. */
  {
    const says: [string, string][] = [
      ["Average visits a month, thousands, as the write-up gives them", "Average visits a month, thousands"],
      ["Mean yield of the plots, t/ha, as the write-up prints it", "Mean yield of the plots, t/ha"],
      ["Mean yield per plot, t/ha (means as printed)", "Mean yield per plot, t/ha"],
      ["Mean grain yield at each rate, t/ha (write-up means)", "Mean grain yield at each rate, t/ha"],
      ["Profit as a share of revenue, from the write-up table", "Profit as a share of revenue"],
      ["Share of the year's power, %, as printed in the write-up", "Share of the year's power, %"],
      ["Mean response time, ms (the write-up averages each person first)", "Mean response time, ms"],
      ["Shot length, seconds (two scenes are not given in the write-up)", "Shot length, seconds (two scenes are not given)"],
      ["Contrast divided by dose, from the write-up's mean contrast", "Contrast divided by dose, from the mean contrast"],
      // Words that only look like it.
      ["Dose in mg, as given to each patient", "Dose in mg, as given to each patient"],
      ["Pages as printed per minute", "Pages as printed per minute"],
      ["Time to write up a visit, minutes", "Time to write up a visit, minutes"],
      ["Average mark, 1 to 7", "Average mark, 1 to 7"],
    ];
    for (const [t, want] of says) is(`"${t}"`, measureAlone(t) === want, measureAlone(t));
  }

  /* A whole of two parts is one number, and the title has said it. */
  {
    const W = async (rows: [string, string][], title: string, text: string) => {
        const all = rows.reduce((a, [, v]) => a + Number(v), 0);
        return ask(await wrote(`# A booking app\n\n${text}`), {
          kind: "whole",
          title,
          finding: text.split(".")[0] + ".",
          measure: `Tests run by hand, of ${all}`,
          across: rows.map(([n]) => n),
          rows: [["Tests", ...rows.map(([, v]) => v)]],
          strong: [rows[0]![0]],
          oneIs: "test",
        });
      },
      two = await W(
        [
          ["Passed", "11"],
          ["Not run", "1"],
        ],
        "11 of 12 tests passed",
        "11 of 12 tests passed. 1 was not run.",
      ),
      three = await W(
        [
          ["Passed", "9"],
          ["Failed", "2"],
          ["Not run", "1"],
        ],
        "9 of 12 tests passed",
        "9 of 12 tests passed. 2 failed and 1 was not run.",
      );
    is("two parts are sent back, with what to draw instead", !two.g && /two parts is one number/.test(two.cant), refused(two));
    is("three parts are a picture", !!three.g, refused(three));
    const nought = await W(
      [
        ["Passed", "11"],
        ["Failed", "0"],
        ["Not run", "1"],
      ],
      "11 of 12 tests passed",
      "11 of 12 tests passed. 0 failed and 1 was not run.",
    );
    is("a third part of nought makes no third part", !nought.g, refused(nought));
  }

  /* The same whole under another name: a count for each result, as rows of dots. */
  {
    const counted = async (rows: [string, number][], title: string, text: string, by = "result") => {
        const cells = rows.flatMap(([word, n]) => Array.from({ length: n }, () => word)).map((word, i) => [`C${i + 1}`, word]);
        return ask(await withFile("log.csv", [["case", by], ...cells], `# A log\n\n${text}`), {
          kind: "dots",
          title,
          finding: text.split(".")[0] + ".",
          measure: `Rows of the log, by ${by}`,
          strong: [rows[0]![0]],
          oneIs: by,
          file: { table: "T1", by, how: "count" },
        });
      },
      typed = async (rows: [string, string][], title: string, text: string) =>
        ask(await wrote(`# A log\n\n${text}`), {
          kind: "dots",
          title,
          finding: text.split(".")[0] + ".",
          measure: "Plots with slugs",
          rows,
          strong: [rows[0]![0]],
          oneIs: "bed",
        });
    const halved = await counted(
      [
        ["Passed", 11],
        ["Not run", 1],
      ],
      "11 of 12 checks passed",
      "11 of 12 checks passed. 1 was not run.",
    );
    is("two counts that make up the title's whole are sent back", !halved.g && /two parts is one number/.test(halved.cant), refused(halved));
    const spoken = await counted(
      [
        ["Passed", 9],
        ["Failed", 3],
      ],
      "Nine out of the twelve checks passed",
      "Nine out of the twelve checks passed. Three failed.",
    );
    is("said in words too", !spoken.g && /two parts is one number/.test(spoken.cant), refused(spoken));
    const again = await typed(
      [
        ["Passed", "11"],
        ["Not run", "1"],
      ],
      "11 of 12 checks passed",
      "11 of 12 checks passed. 1 was not run.",
    );
    is("and where the write-up gives them", !again.g && /two parts is one number/.test(again.cant), refused(again));
    const parts = await counted(
      [
        ["Passed", 9],
        ["Failed", 2],
        ["Not run", 1],
      ],
      "9 of 12 checks passed",
      "9 of 12 checks passed. 2 failed and 1 was not run.",
    );
    is("three counts are a picture", !!parts.g, refused(parts));
    const birds = await counted(
      [
        ["Wood", 45],
        ["Heath", 12],
      ],
      "45 birds were in the wood and 12 on the heath",
      "45 birds were in the wood and 12 on the heath.",
      "place",
    );
    is("two places' counts are two numbers", !!birds.g, refused(birds));
    const beds = await typed(
      [
        ["Bare", "7"],
        ["Mulched", "2"],
      ],
      "Slugs were in 7 of 12 bare plots and 2 mulched ones",
      "Slugs were in 7 of 12 bare plots and 2 mulched ones.",
    );
    is("and so are two groups that don't add up to the title's whole", !!beds.g, refused(beds));
  }
  /* Six people with the old sign and six others with the new one. That 1 and 5 make 6 is chance: they are shares of two groups. */
  {
    const r = ask(
      await wrote(
        "# New signs\n\nSix people tried the old window and six others the new one. Old window: 1 of 6 found the hours in ten seconds. New signs: 5 of 6 found them.",
      ),
      {
        kind: "shares",
        title: "5 of 6 found the hours with the new signs, against 1 of 6",
        finding: "More people found the hours with the new signs.",
        measure: "People who found the hours in ten seconds",
        rows: [
          ["Old window", "1", "6"],
          ["New signs", "5", "6"],
        ],
        across: ["Found them", "Asked"],
        strong: ["New signs"],
        oneIs: "person",
      },
    );
    is("two shares whose counts add up to one group's size are compared", !!r.g, r.cant);
  }
});
