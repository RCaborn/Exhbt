import { test } from "@playwright/test";
import { measureMissing } from "../lib/graphs/subject-measure";
import { askAgain } from "../lib/graphs/graph5";
import { go, type Row } from "./fixtures/graphs/cases/r14-g-kit";
import { is } from "./graphs";

/** The measure a title speaks of is on the picture, or the picture is refused and the measure asked for. */
test("the measure a title speaks of is on the picture, or the picture is refused and the measure asked for", async () => {
  const films: Row[] = [
      ["Film", "Running time (min)", "Takings (\u00a3m)", "Screens"],
      ["Ash", 91, 14.2, 310],
      ["Birch", 128, 6.1, 240],
      ["Cedar", 102, 11.8, 295],
      ["Dogwood", 141, 4.4, 180],
      ["Elder", 97, 12.9, 322],
    ],
    bees: Row[] = [
      ["Hive", "Honey (kg)", "Mites", "Queen age (years)"],
      ["Orchard", 18.2, 41, 1],
      ["Lane", 11.5, 112, 3],
      ["Chapel", 15.9, 58, 2],
      ["Mill", 9.7, 131, 3],
    ],
    halls: Row[] = [
      ["Hall", "Seats", "Echo (s)", "Rent (\u00a3)"],
      ["Regent", 1200, 1.9, 900],
      ["Guild", 640, 1.2, 410],
      ["Forum", 880, 2.4, 655],
      ["Playhouse", 420, 0.8, 300],
    ],
    soils: Row[] = [
      ["Bed", "Nitrogen (mg/kg)", "Worms", "Yield (kg)"],
      ["North", 21, 14, 6.2],
      ["South", 34, 31, 9.8],
      ["East", 28, 22, 8.1],
      ["West", 17, 9, 5.4],
    ],
    col = (t: Row[], k: number): Row[] => t.slice(1).map((r) => [r[0]!, r[k]!]);
  const T: [string, Row[], number, string][] = [
    ["Takings were best for comedies", films, 1, "Running time, min"],
    ["Mites did the damage", bees, 1, "Honey, kg"],
    ["The echo spoiled slow music", halls, 1, "Seats"],
    ["Nitrogen made the difference", soils, 2, "Worms"],
  ];
  for (const [title, t, k, measure] of T) {
    const say = `${title}. ${t
        .slice(1)
        .map(
          (r) =>
            `${r[0]}: ${t[0]!
              .slice(1)
              .map((h, i) => `${h} ${r[i + 1]}`)
              .join(", ")}`,
        )
        .join(". ")}.`,
      { d, g, paper, a } = await go({ title, measure, rows: col(t, k), rowIs: String(t[0]![0]).toLowerCase() }, { say, csv: t });
    is(
      `not over the wrong measure: ${title}`,
      !g || g.recipe.origin === "code" || !measureMissing(g, title, paper.m),
      d.show,
      g?.recipe.form,
      g?.recipe.title,
    );
    is(
      `seen: ${title}`,
      d.misses.some((m) => /which the files measure/.test(m.what)) || !!askAgain(a, paper),
      d.misses.map((m) => m.what).join(" ; "),
    );
  }
  // A picture of the file that leaves out the measure the title is about: the same strips with that one taken away.
  const D = [0.3, 0.52, 0.88, 1.21, 1.64, 1.97, 2.46, 2.31, 1.86, 1.4, 0.93, 0.41],
    STRIPS: [Row, string, string, string][] = [
      [
        ["Distance along the bank (m)", "Water speed (m/s)", "Depth (m)", "Silt (kg)"],
        "Silt settled by the willows",
        "Water speed followed the depth, and silt lay where the water speed was low.",
        "silt",
      ],
      [
        ["Time (h)", "Kiln temperature (\u00b0C)", "Gas flow (L/min)", "Glaze gloss (GU)"],
        "Gloss came late in the firing",
        "Kiln temperature followed the gas flow, and the glaze gloss came late.",
        "glaze gloss",
      ],
      [
        ["Height (m)", "Wind speed (m/s)", "Air temperature (\u00b0C)", "Bats"],
        "Bats kept near the ground",
        "Wind speed grew with height and the air temperature fell. Bats were counted at each height.",
        "bats",
      ],
      [
        ["Week", "Rainfall (mm)", "Soil moisture (%)", "Slugs"],
        "Slugs came in waves",
        "Soil moisture followed the rainfall. Slugs were counted every week.",
        "slugs",
      ],
    ];
  for (const [heads, title, say, what] of STRIPS) {
    const rows: Row[] = [
        heads,
        ...D.map((v, i): Row => [i * 2 + 1, Number((v * 3.1).toFixed(2)), Number((v * 10 + i).toFixed(1)), 40 - Math.round(v * 9) + (i % 3)]),
      ],
      { g, paper } = await go({ title, takes: "tracks" }, { say, csv: rows });
    is(`with it, nothing is said: ${title}`, !!g && measureMissing(g, title, paper.m) === null, g?.recipe.form);
    if (!g) continue;
    const { m2: _m, ...names } = g.recipe.names,
      less = { ...g, recipe: { ...g.recipe, names }, data: { ...g.data!, cols: g.data!.cols.filter((c) => c.name !== "m2") } };
    is(
      `without it, it is asked for: ${title}`,
      measureMissing(less, title, paper.m)?.ask?.toLowerCase().includes(what) === true,
      measureMissing(less, title, paper.m)?.ask,
    );
    is(`a word no measure answers to is left alone: ${title}`, measureMissing(less, "The far end won", paper.m) === null);
  }
  // And from end to end: the curve offered has the current on it, and the title is about the brightness.
  {
    const rows: Row[] = [
        ["Voltage (V)", "Current (mA)", "Brightness (lx)", "Heat (\u00b0C)"],
        ...D.map((v, i): Row => [i * 2, Number((v * 3.1).toFixed(2)), Number((v * 10 + i).toFixed(1)), 40 - Math.round(v * 9) + (i % 3)]),
      ],
      { d, a, paper } = await go(
        { title: "Brightness gave out first", takes: "curve" },
        { say: "The current rose with voltage. Brightness and heat were read at the same time.", csv: rows },
      );
    is(
      "the wrong curve is refused",
      d.misses.some((m) => /about Brightness, which the files measure/.test(m.what)),
      d.show,
    );
    is("and asked again by name", /about Brightness/.test(askAgain(a, paper) ?? ""), askAgain(a, paper));
  }
  // What the rows are called is no measure, numbered or not: loaves, and a heading that has the word in it.
  {
    const rows: Row[] = [
        ["Loaf", "Oven", "Rise (mm)", "Loaf weight (g)"],
        ...Array.from(
          { length: 24 },
          (_, i): Row => [1 + (i % 12), i < 12 ? "Stone" : "Steel", 60 + ((i * 7) % 19) + (i < 12 ? 14 : 0), 800 + ((i * 13) % 40)],
        ),
      ],
      { d } = await go(
        {
          title: "Loaves from the stone oven came out highest",
          measure: "Rise, mm",
          rows: [
            ["Stone", 82.9],
            ["Steel", 68.9],
          ],
          rowIs: "oven",
        },
        { say: "Mean rise was 82.9 mm in the stone oven and 68.9 mm in the steel one.", csv: rows },
      );
    // Two of a file's columns may be the two things compared, and a picture that turns them into groups still draws them both.
    const wide: Row[] = [
        ["Hour", "Lidded pan", "Bare pan", "Kitchen"],
        ...Array.from({ length: 9 }, (_, i): Row => [i * 2, Number((90 - i * 1.4).toFixed(1)), Number((90 - i * 7.1).toFixed(1)), 19 + (i % 3)]),
      ],
      pans = await go(
        {
          title: "The lidded pan stayed hotter than the bare pan after 16 hours",
          kind: "pairs",
          measure: "Water, \u00b0C",
          across: ["At the start", "After 16 hours"],
          rows: [
            ["Lidded pan", 90, 78.8],
            ["Bare pan", 90, 33.2],
          ],
          rowIs: "pan",
        },
        { say: "Both pans were read every two hours.", csv: wide },
      );
    is(
      "the two pans are drawn",
      !pans.d.misses.some((m) => /which the files measure/.test(m.what)),
      pans.d.show,
      pans.d.misses.map((m) => m.what).join(" ; "),
    );
    const birds: Row[] = [
        ["duck", "pond", "dive (s)"],
        ...Array.from({ length: 30 }, (_, i): Row => [i + 1, i % 2 ? "Deep" : "Shallow", (i % 2 ? 21 : 12) + ((i * 7) % 5)]),
      ],
      ducks = await go(
        {
          title: "Ducks on the deep pond dived for longest",
          measure: "Dive, s",
          rows: [
            ["Deep", 23],
            ["Shallow", 14],
          ],
          rowIs: "pond",
        },
        { say: "Mean dive was 23 s on the deep pond and 14 s on the shallow one.", csv: birds },
      );
    const strings: Row[] = [
        ["Violin", "String", "Hum (dB)"],
        ...Array.from({ length: 24 }, (_, i): Row => [`Maker ${"ABCDEF"[Math.floor(i / 4)]}`, 1 + (i % 4), 30 + ((i * 7) % 19)]),
      ],
      hum = await go(
        {
          title: "The best string hummed for all",
          measure: "Hum, dB",
          rows: [
            ["Maker A", 40.5],
            ["Maker B", 41.8],
            ["Maker C", 38.2],
          ],
          rowIs: "violin",
        },
        { say: "Mean hum was 40.5 dB for maker A, 41.8 dB for maker B and 38.2 dB for maker C.", csv: strings },
      );
    is("a string is one of four", !hum.d.misses.some((m) => /M5: the title is about/.test(m.what)), hum.d.misses.map((m) => m.what).join(" ; "));
    is("ducks are who dived", !ducks.d.misses.some((m) => /M5: the title is about/.test(m.what)), ducks.d.misses.map((m) => m.what).join(" ; "));
    is("loaves are what was baked", !d.misses.some((m) => /which the files measure/.test(m.what)), d.misses.map((m) => m.what).join(" ; "));
  }
  const FINE: [string, Row[], number, string][] = [
    ["Ash took the most money", films, 2, "Takings, \u00a3m"],
    ["Orchard won by a distance", bees, 1, "Honey, kg"],
    ["Regent is the largest hall", halls, 1, "Seats"],
    ["The south bed did best", soils, 3, "Yield, kg"],
    ["Honey fell where mites rose", bees, 1, "Honey, kg"],
    ["The longest films were the slowest", films, 1, "Running time, min"],
  ];
  for (const [title, t, k, measure] of FINE) {
    const { d } = await go({ title, measure, rows: col(t, k), rowIs: String(t[0]![0]).toLowerCase() }, { say: `${title}.`, csv: t });
    is(`left alone: ${title}`, !d.misses.some((m) => /which the files measure/.test(m.what)), d.show, d.misses.map((m) => m.what).join(" ; "));
  }
});
