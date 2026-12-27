import { test } from "@playwright/test";
import { fewNumbers, holdsAll } from "../lib/graphs/fuller";
import { go, type Row } from "./fixtures/graphs/cases/r14-g-kit";
import { is } from "./graphs";

/** Two or three dots give way to the file's own picture where that has the same numbers. */
test("two or three dots give way to the file's own picture where that has the same numbers", async () => {
  const place: Row[] = [["Distance along the bank (m)", "Water speed (m/s)", "Depth (m)", "Silt (kg)"]],
    D = [0.3, 0.52, 0.88, 1.21, 1.64, 1.97, 2.46, 2.31, 1.86, 1.4, 0.93, 0.41];
  D.forEach((v, i) => place.push([i * 2, Number((v * 0.31).toFixed(2)), v, 40 - Math.round(v * 9)]));
  const say =
      "The channel was 2.46 m deep at its deepest, 12 m along the bank. The safe wading depth limit is 1.2 m. Water speed followed the depth, and silt lay where the water speed was low.",
    few = {
      title: "The channel is deeper than the safe wading limit",
      measure: "Depth, m",
      rows: [
        ["Deepest point", 2.46],
        ["Safe wading depth limit", 1.2],
      ] as Row[],
      strong: ["Deepest point"],
    };
  const a = await go(few, { say, csv: place });
  is("the file's picture comes first", a.d.show === "every" && a.g?.recipe.form !== "marks", a.d.show, a.g?.recipe.form, a.offered.join());
  is("the plain one is kept", !!a.d.plain && fewNumbers(a.d.plain)?.length === 2);
  is("it holds both numbers", !!a.g && !!a.d.plain && holdsAll(a.g, fewNumbers(a.d.plain)!));
  // Three more subjects, each with a bell of readings, two things beside it and a level that it passed.
  const OTHERS: [string, string, Row, string, string, string, number, number, string][] = [
    [
      "The kiln went over its safe firing limit",
      "Kiln temperature, \u00b0C",
      ["Time (h)", "Kiln temperature (\u00b0C)", "Gas flow (L/min)", "Door gap (mm)"],
      "Highest kiln temperature",
      "Safe limit for the kiln temperature",
      "Kiln temperature peaked at 1262 \u00b0C. The safe limit for the kiln temperature is 1200 \u00b0C. Gas flow followed the kiln temperature, and the door gap stayed small.",
      512.7,
      1200,
      "\u00b0C",
    ],
    [
      "The noise by the runway broke the night limit",
      "Noise, dB",
      ["Distance (km)", "Noise (dB)", "Wind (m/s)", "Traffic (cars)"],
      "Loudest place",
      "Night limit for noise",
      "Noise reached 61.5 dB at the loudest place. The night limit for noise is 55 dB. The wind and the traffic were low along the whole line.",
      25,
      55,
      "dB",
    ],
    [
      "The bridge bent past its design limit",
      "Bend, mm",
      ["Distance along the deck (m)", "Bend (mm)", "Strain (\u00b5m/m)", "Load (kN)"],
      "Largest bend",
      "Design limit for the bend",
      "The bend was largest at 24.6 mm. The design limit for the bend is 20 mm. Strain followed the bend, and the load was moved along the deck.",
      10,
      20,
      "mm",
    ],
  ];
  for (const [title, measure, heads, hi, lim, words, by, limit] of OTHERS) {
    const V = D.map((v) => Number((v * by).toFixed(1))),
      top = Math.max(...V),
      said = words.replace(/(peaked at|reached|largest at) [\d.]+/, `$1 ${top}`),
      body = V.map((v, i): Row => [i * 2, v, Number((v / 7 + (i % 3)).toFixed(1)), 60 - i * 3 + (i % 2)]);
    const { d, g, offered } = await go(
      {
        title,
        measure,
        rows: [
          [hi, top],
          [lim, limit],
        ],
        strong: [hi],
      },
      { say: said, csv: [heads, ...body] },
    );
    is(
      `the file's picture: ${title}`,
      d.show === "every" && !!g && !!d.plain && holdsAll(g, fewNumbers(d.plain)!),
      d.show,
      g?.recipe.form,
      offered.join(),
      d.misses
        .map((m) => m.what)
        .slice(-3)
        .join(" ; "),
    );
  }
  // Near misses: a number the file doesn't bear out, two small counts that turn up anywhere, no file at all, and a table of four.
  const b = await go(
    {
      ...few,
      rows: [
        ["Deepest point", 3.91],
        ["Safe wading depth limit", 1.2],
      ],
    },
    { say: say.replace("2.46", "3.91"), csv: place },
  );
  is("another number is left alone", b.d.show !== "every" || b.g?.recipe.form !== "tracks", b.d.show);
  const c = await go(
    {
      title: "Two of the three pumps failed",
      measure: "Pumps",
      rows: [
        ["Failed", 2],
        ["Kept going", 1],
      ],
    },
    { say: "Two pumps failed and 1 kept going. " + say, csv: place },
  );
  is("small counts are no proof", c.d.show !== "every", c.d.show, c.g?.recipe.form);
  const d = await go(few, { say });
  is("no file, no change", d.d.show === "plain", d.d.show);
  const e = await go(
    {
      ...few,
      title: "The four pools differ in depth",
      rows: [
        ["North pool", 2.46],
        ["South pool", 1.86],
        ["East pool", 1.4],
        ["West pool", 0.93],
      ],
    },
    { say: "North pool 2.46 m, South pool 1.86 m, East pool 1.4 m, West pool 0.93 m. " + say, csv: place },
  );
  is("four numbers are a picture of their own", e.d.show === "plain", e.d.show);
});
