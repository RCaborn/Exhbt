import { test } from "@playwright/test";
import { fill } from "../components/graphs/draw/text";
import { figure } from "../components/graphs/draw/figure";
import { go, type Row } from "./fixtures/graphs/cases/r14-g-kit";
import { is } from "./graphs";

/** One thing read by the clock, and an answer of two numbers: its highest reading and a limit. The readings are the picture. */
test("one thing read by the clock, and an answer of two numbers", async () => {
  const pad = (n: number) => String(n).padStart(2, "0"),
    /** Readings half an hour apart, with a hump of `up` in the second day and two gaps. */ log = (
      head: string,
      base: number,
      up: number,
      dp: number,
    ): Row[] => [
      ["Time", head],
      ...Array.from({ length: 96 }, (_, i): Row => {
        const hump = i > 60 && i < 76 ? up * Math.sin(((i - 60) / 16) * Math.PI) : 0;
        return [
          `2025-02-${pad(6 + Math.floor(i / 48))} ${pad(Math.floor(i / 2) % 24)}:${i % 2 ? "30" : "00"}`,
          i === 20 || i === 21 ? "" : Number((base + Math.sin(i / 9) * up * 0.12 + ((i * 7) % 5) * up * 0.01 + hump).toFixed(dp)),
        ];
      }),
    ],
    ends = (t: Row[], hi: boolean) => Math[hi ? "max" : "min"](...t.slice(1).flatMap((r) => (r[1] === "" ? [] : [Number(r[1])])));
  for (const [title, head, measure, base, up, dp, name, limit, hi, unit, say] of [
    [
      "The vaccine fridge went above its safe maximum",
      "Fridge temperature (\u00b0C)",
      "Fridge temperature, \u00b0C",
      4.1,
      5.6,
      1,
      "Safe maximum",
      8,
      true,
      "\u00b0C",
      "The fridge went above its safe maximum on the second morning.",
    ],
    [
      "The freezer rose above its safe maximum",
      "Freezer temperature (\u00b0C)",
      "Freezer temperature, \u00b0C",
      -21.4,
      5.2,
      1,
      "Safe maximum",
      -18,
      true,
      "\u00b0C",
      "The freezer rose above its safe maximum overnight.",
    ],
    [
      "The office passed the guideline for carbon dioxide",
      "Carbon dioxide (ppm)",
      "Carbon dioxide, ppm",
      520,
      930,
      0,
      "Guideline",
      1000,
      true,
      "ppm",
      "The office passed the guideline for carbon dioxide on the second day.",
    ],
    [
      "The tank fell below its minimum level",
      "Tank level (cm)",
      "Tank level, cm",
      80.5,
      -44,
      1,
      "Recommended minimum",
      50,
      false,
      "cm",
      "The tank fell below its minimum level on the second day.",
    ],
  ] as const) {
    const csv = log(head, base, up, dp),
      top = ends(csv, hi),
      { d, g } = await go(
        {
          title,
          measure,
          rows: [
            [hi ? "Highest reading" : "Lowest reading", top],
            [name, limit],
          ],
        },
        { say: `${say} The ${hi ? "highest" : "lowest"} reading was ${top} ${unit}. The ${name.toLowerCase()} is ${limit} ${unit}.`, csv },
      );
    is(`every reading: ${title}`, d.show === "every" && g?.recipe.form === "time", d.show, g?.recipe.form, d.misses.map((m) => m.what).join(" ; "));
    is(`with its limit: ${title}`, g?.recipe.guide?.kind === "level");
    is(`under the same title: ${title}`, !!g && fill(g.recipe.title, g.recipe) === title, g?.recipe.title);
    is(`the plain one is kept: ${title}`, !!d.plain);
    if (g)
      for (const w of [340, 720]) {
        const svg = /<svg[\s\S]*?<\/svg>/.exec(figure(g, [w]).html)?.[0] ?? "";
        is(
          `its end is said at ${w}: ${title}`,
          svg
            .replace(/<[^>]+>/g, " ")
            .replace(/\u2212/g, "-")
            .includes(top.toLocaleString("en-GB")),
          top,
        );
      }
  }
  // Near misses: a reading that isn't the file's end, two readings with no limit, two columns with the same end, and a file with several things at each time.
  const csv = log("Fridge temperature (\u00b0C)", 4.1, 5.6, 1),
    top = ends(csv, true),
    few = { title: "The vaccine fridge went above its safe maximum", measure: "Fridge temperature, \u00b0C" },
    words = (v: number) => `The fridge went above its safe maximum. The reading at noon was ${v} \u00b0C. The safe maximum is 8 \u00b0C.`;
  for (const [what, rows, say, file] of [
    [
      "another number",
      [
        ["Reading at noon", 8.6],
        ["Safe maximum", 8],
      ],
      words(8.6),
      csv,
    ],
    [
      "no limit",
      [
        ["Highest", top],
        ["Lowest", ends(csv, false)],
      ],
      `The highest was ${top} \u00b0C and the lowest ${ends(csv, false)} \u00b0C.`,
      csv,
    ],
    [
      "two columns alike",
      [
        ["Highest reading", top],
        ["Safe maximum", 8],
      ],
      words(top),
      csv.map((r, i): Row => [...r, i ? r[1]! : "Spare probe (\u00b0C)"]),
    ],
    [
      "two fridges",
      [
        ["Highest reading", top],
        ["Safe maximum", 8],
      ],
      words(top),
      csv.flatMap((r, i): Row[] =>
        i
          ? [
              [...r, "A"],
              [r[0]!, 4.4, "B"],
            ]
          : [[...r, "Fridge"]],
      ),
    ],
  ] as [string, Row[], string, Row[]][]) {
    const { d } = await go({ ...few, rows }, { say, csv: file });
    is(`left alone: ${what}`, !d.misses.some((m) => /every reading of the file, with the same limit/.test(m.what)), d.show);
  }
});
