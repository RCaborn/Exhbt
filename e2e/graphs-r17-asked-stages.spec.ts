import { test } from "@playwright/test";
import { type Checked } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { pieces, stagesOf } from "../lib/graphs/stages";
import { is } from "./graphs";
import { askedMade, theirsMade } from "./fixtures/graphs/cases/stages-made";
import "../lib/graphs/forms/all";

/**
 * The words of "How it was done" for each shape that can be asked for (stages-asked.ts), on small made-up graphs (stages-made.ts): numbers copied from a report say
 * what each mark is and stop there, and numbers worked out from a file say how. test/stages.mts holds the same graphs to the rules every graph keeps.
 */
test("The words of 'How it was done' for each shape that can be asked for (stages-asked.ts), on small made-up graphs (stages-made.ts)", async () => {
  const G = { ...(await askedMade()), ...(await theirsMade()) },
    WANT: Record<string, string[]> = {
      dots: ["marks: 4 woods, one dot each.", "finding: Bold: Oak at 48 kg, the highest of the 4."],
      "dots-limit": [
        "marks: 3 rooms, one dot each.",
        "guides: The upright line marks “Guideline, 2%”.",
        "finding: Bold: North at 0.8%, the lowest of the 3.",
      ],
      pairs: [
        "marks: 3 classes, each with a dot for Autumn.",
        "groups: Joined to it, the dot for Summer.",
        "finding: Bold: Summer, which for Class A is 58 against 41.",
      ],
      sides: [
        "marks: 2 places, each with a dot for Parking.",
        "groups: Beside it, the dot for Safety.",
        "finding: Bold: Safety, the higher of the two in both places.",
      ],
      line: [
        "marks: 5 numbers, one dot each.",
        "groups: Joined in order of temperature.",
        "finding: Bold: 14 at temperature 40, the highest of the 5.",
      ],
      lines: [
        "marks: 8 numbers, one dot each, for Site A and Site B.",
        "groups: Joined in order, one line each for Site A and Site B.",
        "finding: Bold: Site B, from 14 in 2019 to 9 in 2022.",
      ],
      whole: ["marks: 3 parts of one whole, 60 in all.", "finding: Bold: Loose wire at 31."],
      wholes: [
        "marks: One row each for 2021 and 2024, each thin line 1% of its whole.",
        "groups: Each row is parted into Wages, Stock and Rent.",
        "finding: Bold: Wages, 50% for 2021 and 38% for 2024.",
      ],
      shares: [
        "marks: One thin line for everything counted: 60 and 58.",
        "groups: The share of each: First years at 40% and Third years at 78%.",
        "finding: Bold: Third years at 78%.",
      ],
      dates: ["marks: 4 events, each at its date, from 1987 to 2011.", "finding: Bold: Drained in 2003."],
      "file-averages": [
        "marks: 48 readings, one faint dot each: 24 for Fed and 24 for Plain.",
        "groups: The average of each: Fed at 17.9 cm and Plain at 12.5 cm.",
        "finding: Bold: Fed at 17.9 cm, against 12.5 cm for Plain.",
      ],
      "file-average-lines": [
        "marks: 48 readings, one faint dot each: 24 for Plain and 24 for Fed.",
        "groups: One line each for Plain and Fed, through the average at each week.",
        "guides: The line across marks “Fair height, 20 cm”.",
        "finding: Bold: Fed, from 7.5 cm at week 1 to 28.0 cm at week 4.",
      ],
      "file-average-pairs": [
        "marks: 48 readings, one faint dot each.",
        "groups: The average of each, Plain and Fed.",
        "finding: Bold: Fed, the higher of the two in all 4 rows.",
      ],
      "file-shares": [
        "marks: 48 rows of the data file, one thin line each.",
        "groups: The share of each: Fed at 63% and Plain at 50%.",
        "finding: Bold: Fed at 63%.",
      ],
      "file-counts": ["marks: 48 rows of the data file, counted into 2 dots.", "finding: Bold: Fed at 24, against 24 for Plain."],
      "file-totals": ["marks: 2 totals, each added up from the rows of the data file.", "finding: Bold: Fed at 429 cm, against 299 cm for Plain."],
      "file-cloud": [
        "marks: 30 runners, one dot each, placed by leg and stride.",
        "guides: The line is the straight line that fits the dots best.",
        "finding: Bold: all 30 runners. The line rises as leg goes up.",
      ],
      "theirs-boxes": [
        "marks: Each box is the middle half of its readings.",
        "groups: The line across each box is its median.",
        "finding: Bold: all 4 boxes.",
      ],
      "theirs-boxes-several": [
        "marks: Each box is the middle half of its readings.",
        "groups: The line across each box is its median.",
        "finding: Bold: Yes.",
      ],
      "theirs-bars-several": ["marks: 9 bars for Bus, Walk and Car, read off the original graph.", "finding: Bold: Car."],
      "theirs-pieces-several": ["marks: 9 pieces for Bus, Walk and Car, read off the original graph.", "finding: Bold: Car."],
      "theirs-bars": ["marks: 3 bars, read off the original graph.", "guides: The thin lines are the error bars.", "finding: Bold: all 3 bars."],
      "theirs-dots-guide": [
        "marks: 8 dots, read off the original graph.",
        "guides: The line across them is “Line of best fit”.",
        "finding: Bold: all 8 dots.",
      ],
      "theirs-dots": ["marks: 8 dots, read off the original graph.", "finding: Bold: all 8 dots."],
      "theirs-line-several": [
        "marks: One line each for 20 °C, 30 °C and 40 °C.",
        "finding: Bold: 40 °C, from 0.6 at the start to 6.1 mm at the end.",
      ],
      "theirs-line": ["marks: One line through 40 readings.", "finding: Bold: the line, reaching 43.7 cm on 14 Mar 2025."],
      "theirs-line-with-marks": [
        "marks: 24 dots, read off the original graph.",
        "groups: Joined in order by a line.",
        "finding: Bold: the line, reaching 110.0 in July 2023.",
      ],
      "theirs-line-with-marks-several": [
        "marks: 12 dots, read off the original graph.",
        "groups: Joined in order, one line each for Strain A and Strain B.",
        "finding: Bold: Strain B, from 25 at the start to 22,500 mL at the end.",
      ],
      "theirs-bins": ["marks: 12 bars, each as long as the number of readings in it.", "finding: Bold: all 12 bars."],
      "theirs-line-with-marks-guide": [
        "marks: 12 dots, read off the original graph.",
        "groups: Joined in order by a line.",
        "guides: The line across them is “Legal limit”.",
        "finding: Bold: the line, from 2.9 at 1 to 25.5 at 12.",
      ],
      "theirs-dots-several": ["marks: 45 dots, read off the original graph.", "finding: Bold: Versicolor."],
    };

  is("every made-up graph has its lines written down here", Object.keys(G).sort().join() === Object.keys(WANT).sort().join(), Object.keys(G).join());
  for (const [id, want] of Object.entries(WANT)) {
    const has = stagesOf(G[id]!).map((s) => `${s.at}: ${s.says}`);
    is(`${id}: its stages say what was done`, has.join("\n") === want.join("\n"), has.join(" / "));
  }

  // Numbers copied from a report have no readings behind them that anybody can speak of.
  const words = (g: Checked) =>
    stagesOf(g)
      .map((s) => s.says)
      .join(" ");
  for (const id of ["dots", "dots-limit", "pairs", "sides", "line", "lines", "whole", "wholes", "shares", "dates"])
    is(
      `${id}: nothing is said of a file, of readings or of an average`,
      !/\bfile\b|\breading|\baverage|\bmedian|\badded up\b/.test(words(G[id]!)),
      words(G[id]!),
    );

  // An edited cell reaches the lines.
  {
    const g = structuredClone(G["dots"]!),
      c = (g as { data: { cols: { name: string; v?: number[]; say?: string[] }[] } }).data.cols.find((q) => q.name === "v")!;
    c.v![3] = 60;
    delete c.say;
    is("after an edit the highest is no longer called so", !/highest/.test(words(g)), words(g));
  }

  // The steps, at a phone's width and a laptop's: what is worked out comes after what was read, and the finding's own words come last.
  const at = (g: Checked, step: string, re: RegExp) =>
    figure(g, [340, 720], { id: "t" })
      .drawings.slice(0, 2)
      .map((d) => pieces(d.svg).all.filter((p) => p.step === step && re.test(p.text ?? p.html)).length);
  is(
    "a middle comes in after its readings",
    at(G["file-averages"]!, "groups", /^\d+\.\d$|cm$/).every((n) => n > 0) && !at(G["file-averages"]!, "marks", /cm$/).some(Boolean),
  );
  is(
    "the second of two numbers comes in after the first",
    at(G["pairs"]!, "marks", /^4[14]$/).every((n) => n === 2) && at(G["pairs"]!, "groups", /^(?:58|49|37)$/).every((n) => n === 3),
  );
  is(
    "a limit comes in by itself",
    at(G["dots-limit"]!, "guides", /Guideline/).every((n) => n === 1),
  );
});
