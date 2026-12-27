import { test } from "@playwright/test";
import { layout } from "../components/graphs/draw";
import { is } from "./graphs";
import { ask, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

test("r41-refused", async () => {
  /** True pictures that were once turned away, each beside a false one like it that still is. Every project here is made up. */

  /* How many times as high is no height. */
  const shells = await withFile(
      "xrd.csv",
      [
        ["angle", "calcite", "aragonite"],
        ...Array.from({ length: 21 }, (_, k) => [20 + k, k === 9 ? 1200 : 40 + ((k * 7) % 30), k === 6 ? 300 : 35 + ((k * 5) % 30)]),
      ],
      "We scanned a limpet shell from 20 to 40 degrees. Calcite's main peak was 1,200 counts at 29 degrees, four times aragonite's 300.",
    ),
    peaks = {
      kind: "lines" as const,
      measure: "Intensity, counts",
      acrossName: "Angle, degrees",
      oneIs: "step",
      file: { table: "T1", y: ["calcite", "aragonite"], x: "angle", how: "each" as const },
    };
  for (const title of [
    "Calcite's main peak is four times aragonite's",
    "Calcite's peak was 4× aragonite's",
    "Calcite peaked 4-fold higher than aragonite",
  ]) {
    const g = ask(shells, { ...peaks, title });
    is(`"${title}" is drawn`, !!g.g, g.cant);
  }
  is(
    "a peak that isn't the highest is still turned away",
    /highest was 900/.test(ask(shells, { ...peaks, title: "Calcite peaked at 900 counts" }).cant),
  );

  /* The bigger fall is the lower number. */
  const trials = `We compared seven trials. The change in blood pressure, in mmHg, was larger with walking in six of them.

| Trial | Usual care | Walking |
|---|---|---|
${[
  [-2, -6],
  [-1, -5],
  [-3, -7],
  [0, -4],
  [-2, -8],
  [-4, -3],
  [-1, -6],
]
  .map(([a, b], k) => `| Trial ${k + 1} | ${a} | ${b} |`)
  .join("\n")}`,
    falls = {
      kind: "pairs" as const,
      measure: "Change in blood pressure, mmHg",
      across: ["Usual care", "Walking"],
      oneIs: "trial",
      rows: [
        [-2, -6],
        [-1, -5],
        [-3, -7],
        [0, -4],
        [-2, -8],
        [-4, -3],
        [-1, -6],
      ].map(([a, b], k): [string, ...string[]] => [`Trial ${k + 1}`, String(a), String(b)]),
    },
    seven = await wrote(trials);
  is(
    "walking lowered it more in 6 of 7",
    !!ask(seven, { ...falls, title: "Walking lowered pressure more than usual care in 6 of 7 trials" }).g,
    ask(seven, { ...falls, title: "Walking lowered pressure more than usual care in 6 of 7 trials" }).cant,
  );
  is("usual care didn't", !ask(seven, { ...falls, title: "Usual care lowered pressure more than walking in 6 of 7 trials" }).g);
  is("nor did walking lower it less", !ask(seven, { ...falls, title: "Walking lowered pressure less than usual care in 6 of 7 trials" }).g);
  is(
    "it fell further with walking in 6 of 7",
    !!ask(seven, { ...falls, title: "Pressure fell further with walking in 6 of 7 trials" }).g,
    ask(seven, { ...falls, title: "Pressure fell further with walking in 6 of 7 trials" }).cant,
  );
  const drops = {
      ...falls,
      measure: "Fall in blood pressure, mmHg",
      rows: falls.rows.map(([n, a, b]): [string, ...string[]] => [n, a!.replace("-", ""), b!.replace("-", "")]),
    },
    sevenDrops = await wrote(trials.replace(/-(?=\d)/g, "").replace("The change", "The fall"));
  is(
    "where falls are measured the bigger fall is the higher number",
    !!ask(sevenDrops, { ...drops, title: "Walking lowered pressure more than usual care in 6 of 7 trials" }).g,
    ask(sevenDrops, { ...drops, title: "Walking lowered pressure more than usual care in 6 of 7 trials" }).cant,
  );
  is(
    "and the opposite is still turned away",
    !ask(sevenDrops, { ...drops, title: "Usual care lowered pressure more than walking in 6 of 7 trials" }).g,
  );

  /* A row for each side of a load. */
  const xs = [0, 0.5, 1, 1, 1.5, 2, 2, 2.5, 3],
    beam = (m: (x: number, k: number) => number) =>
      withFile(
        "beam.csv",
        [["x", "M"], ...xs.map((x, k) => [x, m(x, k)])],
        "We worked out the bending moment along a 3 m joist with loads at 1 m and 2 m. It peaked at 2 kNm.",
      ),
    joist = {
      kind: "lines" as const,
      title: "The joist's moment peaked at 2 kNm",
      measure: "Bending moment, kNm",
      acrossName: "Distance, m",
      oneIs: "point",
      file: { table: "T1", y: "M", x: "x", how: "each" as const },
    },
    one = ask(await beam((x) => Math.min(x, 3 - x, 1) * 2), joist);
  is("rows that share a place and a number are one reading", !!one.g && one.v.length === 7, `${one.cant} ${one.v.join()}`);
  is(
    "and the reader is told",
    /2 places stand in more than one row, with the same number in each, and are drawn once/.test(one.words),
    one.words.slice(0, 600),
  );
  if (one.g) is("the line has no broken number", !/NaN|undefined/.test(layout(one.g, 320, { words: true }).svg));
  is(
    "two numbers at one place are still two",
    /share one place/.test(ask(await beam((x, k) => Math.min(x, 3 - x, 1) * 2 - (k === 3 || k === 6 ? 0.5 : 0)), joist).cant),
  );

  /* Where one line ends and the other begins. */
  const lessons = await withFile(
      "lessons.csv",
      [
        ["lesson", "phase", "pupils"],
        ...[8, 6, 9, 10, 10].map((v, k) => [k + 1, "baseline", v]),
        ...[14, 16, 10, 15, 16].map((v, k) => [k + 6, "talk partners", v]),
      ],
      "I counted how many pupils spoke in ten lessons, five with hands up and then five with talk partners. The average rose from 8.6 to 14.2.",
    ),
    talk = (limit: string) =>
      ask(lessons, {
        kind: "lines",
        title: "Talk partners lifted average pupils speaking per lesson from 8.6 to 14.2",
        measure: "Different pupils who spoke, count per lesson",
        acrossName: "Lesson",
        oneIs: "lesson",
        strong: ["talk partners"],
        file: { table: "T1", y: "pupils", x: "lesson", by: "phase", how: "each" },
        limit: { low: limit, high: limit, name: "Talk partners start", on: "across" },
      });
  is(
    "halfway between the last of one and the first of the other",
    !!talk("5.5").g && /Talk partners start/.test(talk("5.5").words),
    talk("5.5").cant,
  );
  is("halfway between two lessons of one line is no change", /5?\.5 is nowhere in the source/.test(talk("7.5").cant), talk("7.5").cant);
  is("nor is a place that isn't halfway", /nowhere in the source/.test(talk("5.7").cant), talk("5.7").cant);
});
