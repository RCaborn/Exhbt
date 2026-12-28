import { test } from "@playwright/test";
import { cellNumber, headingUnit } from "../lib/graphs/num";
import { is } from "./graphs";
import { ask, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

test("r42-below", async () => {
  /** "<0.05" is counted the way the write-up says it was, and in no other way. Every project here is made up. */

  const pond = [0.4, 0.38, "<0.1", 0.2, "<0.1", 0.31],
    weir = [0.9, 0.7, 0.8, 1.1, 0.95, 0.85],
    rows = (o: { pond?: (string | number)[] } = {}): (string | number)[][] => [
      ["place", "visit", "nitrite mg/L"],
      ...(o.pond ?? pond).map((v, i) => ["Pond", i + 1, v]),
      ...weir.map((v, i) => ["Weir", i + 1, v]),
    ],
    plan = {
      kind: "dots" as const,
      title: "The weir held more nitrite than the pond",
      measure: "Nitrite, mg/L",
      file: { table: "T1", y: "nitrite mg/L", by: "place", how: "average" as const },
    },
    text = (way: string) => `I tested the pond and the weir on six visits each for nitrite. ${way} The weir held more nitrite than the pond.`,
    mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length,
    known = [0.4, 0.38, 0.2, 0.31];
  const go = async (way: string, o: { pond?: (string | number)[]; title?: string } = {}) => {
    const q = ask(await withFile("pond.csv", rows(o), text(way)), { ...plan, ...(o.title ? { title: o.title } : {}) });

    return { ...q, mean: Number(/Pond ([\d.]+)/.exec(q.words)?.[1]), words: q.words.split("How the data was read")[0]!.replace(/\s+/g, " ") };
  };
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-3;
  for (const [way, v, said] of [
    ["2 readings were below the meter's limit of 0.1 and I counted them as half that.", 0.05, /2 readings below 0\.1 mg\/L count as half of it\./],
    ["Two readings were under the limit of 0.1 mg/L. I took them as 0.05.", 0.05, /count as half of it\./],
    ["Readings below the detection limit were entered as the limit itself.", 0.1, /2 readings below 0\.1 mg\/L count as 0\.1 mg\/L\./],
    ["Two readings were below 0.1, and for the averages I used half the limit.", 0.05, /count as half of it\./],
    ["For readings below the limit of 0.1 I entered 0.05, half of it. I counted each of them at half the limit.", 0.05, /count as half of it\./],
    ["The lab's <0.1 results were replaced with half the detection limit.", 0.05, /count as half of it\./],
    ["Anything under 0.1 was counted as zero.", 0, /2 readings below 0\.1 mg\/L count as 0\./],
    [
      "Readings below the limit of 0.1 were replaced by the limit divided by the square root of two.",
      0.0707,
      /count as 0\.1 mg\/L divided by \u221a2\./,
    ],
  ] as const) {
    const q = await go(way);
    is(`counted as written: ${way.slice(0, 60)}`, near(q.mean, mean([...known, v, v])), String(q.mean));
    is("and said in view", said.test(q.words), q.words);
  }
  for (const way of [
    "2 readings were below the meter's limit of 0.1 and I left them out.",
    "2 readings were below the meter's limit of 0.1.",
    "The meter reads down to 0.1.",
    "Readings below 0.1 could be counted as half of that, which I didn't do.",
    "Two readings were below 0.1. Some people count them as zero.",
    "Readings below 0.1 were not counted as zero.",
    "Readings below the phosphate limit of 0.02 were counted as half of it.",
    "Readings below 0.1 were counted as half of it. In the table, readings below 0.1 were counted as zero.",
    "Five readings below 0.1 were counted as half of it.",
    // Words that look like a way of counting and are none.
    "Two readings were recorded as below the limit of 0.1.",
    "Two readings came back as under the detection limit of 0.1, and I wrote them as below limit.",
    "Half of the readings I took at the pond were below 0.1.",
    "Readings below 0.1 turned up in half the visits I recorded.",
    "I counted how many pond readings were below the limit of 0.1, which was half of them.",
    "I set the meter to zero before each visit, because it can't read below 0.1.",
    "The meter was set to zero each time, as it can't read below 0.1.",
    "Readings below 0.1 were taken to the lab and compared to the legal limit.",
    "Two readings below 0.1 were given to the lab at the minimum charge.",
  ]) {
    const q = await go(way);
    is(`left out: ${way.slice(0, 60)}`, near(q.mean, mean(known)), String(q.mean));
    is("and that is said in view", /2 readings below 0\.1 mg\/L left out\./.test(q.words), q.words);
  }
  {
    // The write-up's own average is proven by the same numbers.
    const half = "2 readings were below the meter's limit of 0.1 and I counted them as half that.",
      q = await go(half, { title: "The pond averaged 0.23 mg/L of nitrite" }),
      not = await go("2 readings were below the meter's limit of 0.1.", { title: "The pond averaged 0.23 mg/L of nitrite" });
    is("a title with that average is proven", !!q.g, q.cant);
    is("and isn't where nothing says how they were counted", !not.g);
  }
  {
    // A blank is no reading under a limit.
    const q = await go("2 readings were below the meter's limit of 0.1 and I counted them as half that.", {
      pond: [0.4, 0.38, "<0.1", 0.2, "<0.1", ""],
    });
    is("a blank stays a blank", near(q.mean, mean([0.4, 0.38, 0.2, 0.05, 0.05])), String(q.mean));
  }
  is("a comma for a point", cellNumber("0,05", true)?.v === 0.05);
  /* Over the top of a scale, in thousands, and out of so many millilitres each. */
  {
    const over = [">2000", 1620, ">2000", 1700],
      dirty = async (way: string) =>
        ask(
          await withFile(
            "beach.csv",
            [
              ["place", "coliforms per 100 ml"],
              ...over.map((v) => ["Pier", v] as (string | number)[]),
              ...[900, 1100, 1000, 1240].map((v) => ["Cove", v] as (string | number)[]),
            ],
            `I took four samples at each of two beaches. ${way} The pier was dirtier than the cove.`,
          ),
          {
            title: "The pier was dirtier than the cove",
            measure: "Average coliforms per 100 ml",
            file: { table: "T1", y: "coliforms per 100 ml", by: "place", how: "average" },
          },
        ),
      as = await dirty("The lab gives counts over 2,000 as >2000, and I counted those as 2,000."),
      out = await dirty("The lab gives counts over 2,000 as >2000.");
    is("2,000 is two thousand", /2 readings above 2,000 count as 2,000\./.test(as.words) && /Pier 1,830\b/.test(as.words), as.words + as.cant);
    is(
      "and where nothing is said of them they are left out",
      /2 readings above 2,000 left out\./.test(out.words) && /Pier 1,660\b/.test(out.words),
      out.words,
    );
    is("coliforms are no millilitres", !/\d ml/.test(as.words.replace(/100 ml/g, "")), as.words);
    for (const [name, unit] of [
      ["Coliforms per 100 ml", ""],
      ["Bacteria per ml", ""],
      ["Falls per 1000 m", ""],
      ["Sugar in 100 ml", ""],
      ["Water, ml", "ml"],
      ["Water added ml", "ml"],
      ["Energy per 100 g (kcal)", "kcal"],
      ["Reading 1 cm", "cm"],
    ] as const)
      is(`the unit of "${name}"`, (headingUnit(name).unit ?? "") === unit, headingUnit(name).unit);
  }
});
