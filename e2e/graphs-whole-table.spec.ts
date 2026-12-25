import { test } from "@playwright/test";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { stepsOf } from "../components/graphs/draw/order";
import { crossed, lessMost, ofTwo } from "../lib/graphs/entire";
import { fill } from "../components/graphs/draw/text";
import { type Copied } from "../lib/graphs/plan";
import { file } from "./fixtures/graphs/cases/book";
import { is } from "./graphs";

/**
 * The whole table (entire.ts, melt.ts): the rows an answer left out are read or worked out the way the copied ones came back, two things that swap
 * places cross, and a title answers for every row. Four files that need each rule and four that must be left alone. None is one of the sixty.
 */
test("the whole table (entire.ts, melt.ts)", async () => {
  type Row = [string, ...string[]];
  const answer = (o: {
    kind: string;
    measure: string;
    across?: string[];
    rows: Row[];
    title: string;
    rowIs?: string;
    strong?: string[];
    finding?: string;
    note?: { text: string; on: string; at: string };
  }) => ({
    finding: o.finding ?? o.title,
    kind: o.kind,
    measure: o.measure,
    across: o.across ?? [],
    acrossName: "",
    rows: o.rows.map(([name, ...values]) => ({ name, values })),
    rowIs: o.rowIs ?? "thing",
    rowsAre: `${o.rowIs ?? "thing"}s`,
    strong: o.strong ?? [],
    limit: { value: "", name: "", on: "" },
    title: o.title,
    note: o.note ?? { text: "", on: "", at: "" },
    tested: "",
    file: { table: "", form: "", x: "", y: [], by: "" },
  });
  const drawn = async (files: [string, string][], a: unknown) => {
    const { paper } = await planOf(files.map(([n, t]) => file(n, t))),
      d = graphOf(paper.m, paper, a),
      g = d.show === "none" ? undefined : d[d.show],
      by = g?.data?.cols.find((c) => c.name === g.recipe.by),
      names = (by?.levels ?? []) as string[];
    return { d, g, names, title: g ? fill(g.recipe.title, g.recipe) : "", why: d.misses.map((m) => `${m.id}: ${m.what}`).join(" | ") };
  };
  /** Readings round a mean, the same every time. */
  const round = (mean: number, n: number, step: number): number[] => Array.from({ length: n }, (_, i) => mean + step * (i - (n - 1) / 2));

  /* ---------------- the rows that were left out ---------------- */

  // 1. Averages of a file with a row for each reading.
  {
    const kinds: [string, number][] = [
        ["Oak", 412],
        ["Birch", 268],
        ["Willow", 198],
        ["Ash", 355],
        ["Pine", 231],
      ],
      rows = kinds.flatMap(([k, m]) => round(m, 6, 4).map((v) => `${k},${v}`));
    const text =
        "Bending test\n\nI loaded six beams of each wood until they broke. Oak took 412 N on average and willow 198 N, the most and the least of the five.\n",
      a = (
        title: string,
        r: Row[] = [
          ["Oak", "412"],
          ["Willow", "198"],
        ],
      ) => answer({ kind: "dots", measure: "Average load at breaking, N", rows: r, title, rowIs: "wood" });
    const x = await drawn(
      [
        ["report.md", text],
        ["beams.csv", `wood,load_n\n${rows.join("\n")}`],
      ],
      a("Oak held the most and willow the least"),
    );
    is(
      "the three woods that weren't copied are there",
      ["Oak", "Birch", "Willow", "Ash", "Pine"].every((n) => x.names.includes(n)),
      `${x.names} ${x.why}`,
    );
    is("a true title stays", x.title === "Oak held the most and willow the least", x.title);
    const y = await drawn(
      [
        [
          "report.md",
          text.replace(
            "Oak took 412 N on average and willow 198 N, the most and the least of the five.",
            "Ash took 355 N on average and willow 198 N.",
          ),
        ],
        ["beams.csv", `wood,load_n\n${rows.join("\n")}`],
      ],
      a("Ash held the most weight", [
        ["Ash", "355"],
        ["Willow", "198"],
      ]),
    );
    is("\u201cthe most\u201d is refused when a row that was left out goes against it", !/\bmost\b/.test(y.title), `${y.title} ${y.why}`);
    // The write-up left one out, so the graph does too.
    const z = await drawn(
      [
        ["report.md", `${text}\nThe pine beams were damp, so pine was left out of the results.\n`],
        ["beams.csv", `wood,load_n\n${rows.join("\n")}`],
      ],
      a("Oak held more than willow"),
    );
    is("a wood the write-up left out stays out", !z.names.includes("Pine"), `${z.names} ${z.why}`);
  }
  // 2. A column for each thing, and codes that a second sheet explains.
  {
    const items: [string, string, number, number][] = [
        ["ALR", "Loud alarm", 4, 2],
        ["BAT", "Long battery life", 3, 4],
        ["LGT", "Bright light", 3, 3],
        ["CLR", "Choice of colour", 1, 3],
        ["WGT", "Light to carry", 3, 4],
      ],
      n = 12,
      /* a quarter of them give one more: an average of .25, which no single answer is */ val = (m: number, i: number) => m + (i % 4 ? 0 : 1),
      head = items.flatMap(([c]) => [`WANT_${c}`, `GOT_${c}`]).join(",");
    const rows = Array.from({ length: n }, (_, i) => [i + 1, ...items.flatMap(([, , a, b]) => [val(a, i), val(b, i)])].join(","));
    const x = await drawn(
      [
        [
          "report.md",
          "Alarm clock survey\n\nTwelve people scored five features from 1 to 5, first for how much they wanted it and then for how well the clock did it. The loud alarm was wanted at 4.25 and got 2.25. The choice of colour was wanted at 1.25 and got 3.25.\n",
        ],
        ["scores.csv", `person,${head}\n${rows.join("\n")}`],
        ["key.csv", `code,feature\n${items.map(([c, w]) => `${c},${w}`).join("\n")}`],
      ],
      answer({
        kind: "sides",
        measure: "Average score, 1 to 5",
        across: ["Wanted", "Got"],
        rows: [
          ["Loud alarm", "4.25", "2.25"],
          ["Choice of colour", "1.25", "3.25"],
        ],
        title: "The alarm was wanted and came out too quiet",
        rowIs: "feature",
      }),
    );
    is(
      "the features come back from a column each, by the names in the key",
      ["Loud alarm", "Long battery life", "Bright light", "Choice of colour", "Light to carry"].every((q) => x.names.includes(q)),
      `${x.names} ${x.why}`,
    );
    const y = await drawn(
      [
        [
          "report.md",
          "Alarm clock survey\n\nTwelve people scored five features from 1 to 5, first for how much they wanted it and then for how well the clock did it. The loud alarm was wanted at 4.25 and got 2.25. The choice of colour was wanted at 1.25 and got 3.25.\n",
        ],
        ["scores.csv", `person,${head}\n${rows.join("\n")}`],
      ],
      answer({
        kind: "sides",
        measure: "Average score, 1 to 5",
        across: ["Wanted", "Got"],
        rows: [
          ["Loud alarm", "4.25", "2.25"],
          ["Choice of colour", "1.25", "3.25"],
        ],
        title: "The alarm was wanted and came out too quiet",
        rowIs: "feature",
      }),
    );
    is("with no key nobody is shown a bare code", !y.names.some((q) => /^[A-Z]{3}$/.test(q)), y.names.join());
  }
  // 3. Two files, before and after, with steps of a scale in two units.
  {
    const steps: [string, number, number][] = [
        ["250", 4.03, 3.81],
        ["500", 5.24, 4.12],
        ["1000", 6.61, 4.73],
        ["2000", 7.18, 4.95],
        ["5000", 7.86, 5.07],
      ],
      sheet = (k: 1 | 2) =>
        `load_g,run_a,run_b,run_c\n${steps.map(([s, ...v]) => `${s},${(v[k - 1]! - 0.37).toFixed(2)},${v[k - 1]},${(v[k - 1]! + 0.29).toFixed(2)}`).join("\n")}`;
    const x = await drawn(
      [
        [
          "report.md",
          "Trolley friction\n\nI timed a trolley with five loads before and after I oiled the wheels, three runs each, and took the median. At 500 g the time fell from 5.24 to 4.12 s, at 1 kg from 6.61 to 4.73 s and at 5 kg from 7.86 to 5.07 s.\n",
        ],
        ["before.csv", sheet(1)],
        ["after.csv", sheet(2)],
      ],
      answer({
        kind: "pairs",
        measure: "Median time to stop, s",
        across: ["Before oiling", "After oiling"],
        rows: [
          ["500 g", "5.24", "4.12"],
          ["1 kg", "6.61", "4.73"],
          ["5 kg", "7.86", "5.07"],
        ],
        title: "Oiling the wheels cut the time to stop",
        rowIs: "load",
      }),
    );
    is(
      "the two loads between are there, in the units of the rest",
      ["250 g", "2 kg"].every((q) => x.names.includes(q)),
      `${x.names} ${x.why}`,
    );
    if (x.names.length === 5) is("and stand in order of size", x.names.join() === "250 g,500 g,1 kg,2 kg,5 kg", x.names.join());
  }
  // 4. As typed in the write-up's own table.
  {
    const table = "| Bus stop | Wait, min |\n|---|---|\n| Mill Lane | 14 |\n| Station | 6 |\n| Hospital | 9 |\n| College | 11 |\n| Average | 10 |\n",
      x = await drawn(
        [["report.md", `Waiting for the bus\n\nI timed the wait at four stops.\n\n${table}`]],
        answer({
          kind: "dots",
          measure: "Wait, min",
          rows: [
            ["Mill Lane", "14"],
            ["Station", "6"],
          ],
          title: "Mill Lane had the longest wait",
          rowIs: "stop",
        }),
      );
    is(
      "the two stops of the typed table that weren't copied are there",
      ["Hospital", "College"].every((q) => x.names.includes(q)),
      `${x.names} ${x.why}`,
    );
    is("and its average isn't one of them", !x.names.includes("Average"), x.names.join());
    is("the wait is still the longest", /longest/.test(x.title), x.title);
  }
  // Near misses: more than sixteen, a file that disagrees, a file about something else, and one with nothing left out.
  {
    const many = Array.from({ length: 24 }, (_, i) => `| Street ${i + 1} | ${20 + ((i * 7) % 24)} |`).join("\n"),
      x = await drawn(
        [["report.md", `Parked cars\n\n| Street | Cars |\n|---|---|\n${many}\n`]],
        answer({
          kind: "dots",
          measure: "Parked cars",
          rows: [
            ["Street 1", "20"],
            ["Street 2", "27"],
          ],
          title: "Street 2 had more parked cars than street 1",
          rowIs: "street",
        }),
      );
    is("twenty-four rows are too many to add", x.names.length < 17, `${x.names.length}`);
    const files = (v: string): [string, string][] => [
        ["report.md", "Seedlings\n\nThe seedlings on the sill grew 9.4 cm on average and those in the shed 4.1 cm.\n"],
        ["plants.csv", v],
      ],
      a = answer({
        kind: "dots",
        measure: "Average growth, cm",
        rows: [
          ["Sill", "9.4"],
          ["Shed", "4.1"],
        ],
        title: "Seedlings grew more on the sill than in the shed",
        rowIs: "place",
      });
    const y = await drawn(
      files(
        `place,growth_cm\n${[
          ["Sill", 3],
          ["Shed", 8],
          ["Porch", 5],
        ]
          .flatMap(([p, m]) => round(m as number, 5, 0.1).map((v) => `${p},${v.toFixed(1)}`))
          .join("\n")}`,
      ),
      a,
    );
    is("a file that gives other averages adds no row", !y.names.includes("Porch"), y.names.join());
    const z = await drawn(files(`week,rain_mm\n1,12\n2,8\n3,15\n4,9\n5,11`), a);
    is("a file of something else adds no row", z.names.length === 2, z.names.join());
    const w = await drawn(
      files(
        `place,growth_cm\n${[
          ["Sill", 9.4],
          ["Shed", 4.1],
        ]
          .flatMap(([p, m]) => round(m as number, 5, 0.1).map((v) => `${p},${v.toFixed(1)}`))
          .join("\n")}`,
      ),
      a,
    );
    is("a table with only these two stays as it was", w.names.length === 2 && !/rows added/.test(w.why), w.why);
  }

  // Rows that aren't like the ones copied: all of them together, one reading beside averages of many, and a table that says how sure each is.
  {
    const x = await drawn(
      [
        [
          "report.md",
          "Library use\n\n| Room | Share of floor, % | Share of visitors, % |\n|---|---|---|\n| Reading room | 40 | 22 |\n| Computers | 15 | 41 |\n| Children | 25 | 27 |\n| Cafe | 20 | 10 |\n| Whole library | 100 | 100 |\n",
        ],
      ],
      answer({
        kind: "sides",
        measure: "Share, %",
        across: ["Share of floor", "Share of visitors"],
        rows: [
          ["Reading room", "40", "22"],
          ["Computers", "15", "41"],
        ],
        title: "The computers drew more visitors than their floor space",
        rowIs: "room",
      }),
    );
    is(
      "the other two rooms come, and the whole library doesn't",
      ["Children", "Cafe"].every((q) => x.names.includes(q)) && !x.names.includes("Whole library"),
      `${x.names} ${x.why}`,
    );
    const runs = [
        ["Bag filter", 71.2],
        ["Paper cone", 78.4],
        ["Mesh", 64.7],
      ].flatMap(([k, m]) => round(m as number, 5, 1.3).map((v) => `${k},${v.toFixed(1)}`)),
      y = await drawn(
        [
          ["report.md", "Coffee\n\nThe paper cone scored 78.4 on average and the mesh 64.7, over five brews each.\n"],
          ["brews.csv", `filter,score\n${runs.join("\n")}\nGuessing,50`],
        ],
        answer({
          kind: "dots",
          measure: "Average score",
          rows: [
            ["Paper cone", "78.4"],
            ["Mesh", "64.7"],
          ],
          title: "Coffee from the paper cone scored higher than from the mesh",
          rowIs: "filter",
        }),
      );
    is("one reading alone isn't set beside averages of five", y.names.includes("Bag filter") && !y.names.includes("Guessing"), `${y.names} ${y.why}`);
    const z = await drawn(
      [
        [
          "report.md",
          "Sleep\n\n| Night | Hours, mean \u00b1 SD |\n|---|---|\n| Quiet | 7.4 \u00b1 0.6 |\n| Noisy | 5.9 \u00b1 0.9 |\n| Usual | 6.8 |\n",
        ],
      ],
      answer({
        kind: "dots",
        measure: "Hours asleep",
        rows: [
          ["Quiet", "7.4 \u00b1 0.6"],
          ["Noisy", "5.9 \u00b1 0.9"],
        ],
        title: "People slept longer on quiet nights than on noisy ones",
        rowIs: "night",
      }),
    );
    is("a row with no spread doesn't cost the others theirs", !z.names.includes("Usual"), `${z.names} ${z.why}`);
  }
  // Rough in the write-up, exact in the file.
  {
    const x = await drawn(
      [
        ["report.md", "Bread\n\nRye rose about 4.2 cm on average and spelt 5.6 cm. White rose 7.1 cm.\n"],
        [
          "loaves.csv",
          `flour,rise_cm\n${[
            ["Rye", 4.2],
            ["Spelt", 5.6],
            ["White", 7.1],
            ["Oat", 3.3],
          ]
            .flatMap(([k, m]) => round(m as number, 5, 0.2).map((v) => `${k},${v.toFixed(1)}`))
            .join("\n")}`,
        ],
      ],
      answer({
        kind: "dots",
        measure: "Average rise, cm",
        rows: [
          ["Rye", "~4.2"],
          ["Spelt", "5.6"],
          ["White", "7.1"],
        ],
        title: "White bread rose more than rye",
        rowIs: "flour",
      }),
    );
    is(
      "a number the file gives isn't rough",
      x.names.includes("Oat") && !JSON.stringify(x.g?.data ?? {}).includes("~"),
      `${x.names} ${JSON.stringify(x.g?.data ?? {}).slice(0, 300)} ${x.why}`,
    );
  }
  // January and August of a year that is all in the file: the year is drawn, and nothing crosses.
  {
    const m = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
      a = [91.4, 80.2, 66.1, 47.3, 33.8, 21.9, 14.6, 12.7, 28.4, 49.9, 70.3, 88.8],
      b = [18.3, 21.7, 30.2, 44.6, 58.1, 71.5, 83.2, 86.9, 60.4, 41.8, 25.5, 19.1];
    const x = await drawn(
      [
        [
          "report.md",
          "Soup and salad\n\nWe sold 91.4 kg of soup in January and 12.7 kg in August. Salad went from 18.3 kg in January to 86.9 kg in August.\n",
        ],
        ["sales.csv", `month,soup_kg,salad_kg\n${m.map((q, i) => `${q},${a[i]},${b[i]}`).join("\n")}`],
      ],
      answer({
        kind: "lines",
        measure: "Sold, kg",
        across: ["January", "August"],
        rows: [
          ["Soup", "91.4", "12.7"],
          ["Salad", "18.3", "86.9"],
        ],
        title: "Soup sold more in January, while salad sold more in August",
        rowIs: "dish",
      }),
    );
    const n = x.d.every?.data?.rows ?? 0;
    is("the whole year is there, not two ends of it", !x.d.swap && n >= 24, `${x.d.swap} ${n} ${x.why}`);
  }

  // A run that is all in the file is drawn as a run, and no rows are added beside its two copied ends.
  {
    const w = [31, 36, 34, 41, 47, 52, 58, 63],
      a = answer({
        kind: "dots",
        measure: "Mean press-ups",
        rows: [
          ["Week 1", "31.0"],
          ["Week 8", "63.0"],
        ],
        title: "The club managed more press-ups in week 8 than in week 1",
        rowIs: "week",
      });
    const x = await drawn(
      [
        ["report.md", "Press-ups\n\nNine of us counted press-ups every week. We averaged 31.0 in week 1 and 63.0 in week 8.\n"],
        ["club.csv", `week,person,pressups\n${w.flatMap((m, i) => round(m, 9, 2).map((v, j) => `${i + 1},P${j + 1},${v}`)).join("\n")}`],
      ],
      a,
    );
    is("eight weeks are a line, not eight rows", !/rows added/.test(x.why) && x.d.show === "every", `${x.d.show} ${x.why}`);
  }

  /* ---------------- two things that swap places ---------------- */

  const plan = (kind: Copied["kind"], across: string[], rows: [string, ...number[]][], title: string): Copied =>
    ({
      kind,
      measure: "Score",
      across: across.map((name) => ({ name })),
      rows: rows.map(([name, ...v]) => ({ name, cells: v.map((x) => ({ v: x, dp: 0, text: String(x) })) })),
      rowIs: "thing",
      rowsAre: "things",
      strong: [],
      title,
      from: { kind: "text" },
      leftOut: [],
    }) as unknown as Copied;
  const lines = (p: Copied | null) => p?.rows.map((r) => `${r.name}: ${r.cells.map((c) => c!.v).join(" ")}`).join("; ") ?? "none";
  is(
    "two sauces over two dishes",
    lines(
      crossed(
        plan(
          "sides",
          ["Mint sauce", "Chilli sauce"],
          [
            ["Lamb", 8, 5],
            ["Noodles", 3, 9],
          ],
          "Mint sauce won on lamb, chilli sauce on noodles",
        ),
      ),
    ) === "Mint sauce: 8 3; Chilli sauce: 5 9",
  );
  is(
    "two tyres over two surfaces",
    lines(
      crossed(
        plan(
          "sides",
          ["Slick", "Treaded"],
          [
            ["Dry road", 31, 38],
            ["Wet road", 62, 44],
          ],
          "Slick tyres stopped sooner on dry roads but treaded ones won on wet roads",
        ),
      ),
    ) === "Slick: 31 62; Treaded: 38 44",
  );
  is(
    "two routes, morning and evening",
    lines(
      crossed(
        plan(
          "pairs",
          ["Morning", "Evening"],
          [
            ["Ring road", 22, 41],
            ["Back lanes", 30, 29],
          ],
          "The ring road was quicker in the morning, while the back lanes were quicker in the evening",
        ),
      ),
    ) === "Ring road: 22 41; Back lanes: 30 29",
  );
  is(
    "two paints over two ages stay two lines of time, whatever they were called",
    lines(
      crossed(
        plan(
          "sides",
          ["1 year", "10 years"],
          [
            ["Oil paint", 9, 4],
            ["Acrylic", 8, 7],
          ],
          "Oil paint looked best after a year, but acrylic did after ten years",
        ),
      ),
    ) === "Oil paint: 9 4; Acrylic: 8 7",
  );
  is(
    "nothing crosses where one is ahead on both",
    crossed(
      plan(
        "sides",
        ["Mint sauce", "Chilli sauce"],
        [
          ["Lamb", 8, 5],
          ["Noodles", 9, 3],
        ],
        "Mint sauce won on lamb, and on noodles too",
      ),
    ) === null,
  );
  is(
    "a swap by a hair is no swap",
    crossed(
      plan(
        "sides",
        ["Mint sauce", "Chilli sauce"],
        [
          ["Lamb", 80, 50],
          ["Noodles", 60, 61],
        ],
        "Mint sauce won on lamb, chilli sauce on noodles",
      ),
    ) === null,
  );
  is(
    "a title that tells of no swap leaves the picture",
    crossed(
      plan(
        "pairs",
        ["Before", "After"],
        [
          ["North site", 3, 9],
          ["South site", 5, 4],
        ],
        "Bookings at the north site tripled",
      ),
    ) === null,
  );
  is(
    "three things are more than a swap",
    crossed(
      plan(
        "sides",
        ["A", "B"],
        [
          ["Lamb", 8, 5],
          ["Noodles", 3, 9],
          ["Rice", 4, 4],
        ],
        "One won on lamb, the other on noodles",
      ),
    ) === null,
  );

  /* ---------------- words and order ---------------- */

  is(
    "\u201cmattered most\u201d without its most",
    lessMost("Price and speed mattered most but were done badly") === "Price and speed mattered but were done badly",
  );
  is("\u201cthe most\u201d of a thing stays", lessMost("The kitchen cost the most") === null);
  is("\u201cmost people\u201d stays", lessMost("Most people changed trains") === null);
  is("\u201cimproved most\u201d at the end", lessMost("The morning group improved the most") === "The morning group improved");
  is("\u201cmost often\u201d stays", lessMost("The lift failed most often") === null);
  const noted = (text: string, n = 2) =>
    ofTwo({
      ...plan(
        "lines",
        ["A", "B"],
        Array.from({ length: n }, (_, i) => [`R${i}`, 1, 2] as [string, ...number[]]),
        "x",
      ),
      note: { text, on: "R0" },
    }).note!.text;
  is("of two, one fell faster", noted("Clay fell fastest") === "Clay fell faster");
  is("of two, one changed more", noted("Clay changed the most") === "Clay changed more");
  is("of three it stays", noted("Clay fell fastest", 3) === "Clay fell fastest");
  is("a name isn't a claim", noted("The fastest runner") === "The fastest runner");
  const up = (l: string[]) => {
    const s = stepsOf(l);
    return !!s && s.every((v, i) => !i || v > s[i - 1]!);
  };
  is("grams and kilograms are one scale", up(["250 g", "500 g", "1 kg", "2 kg"]));
  is("millimetres and metres are one scale", up(["5 mm", "3 cm", "1 m"]));
  is("millilitres and litres are one scale", up(["200 ml", "1 l", "1.5 l"]));
  is("millivolts and volts are one scale", up(["50 mV", "1 V", "2.5 V"]));
  is("grams and metres are none", stepsOf(["5 g", "3 m", "1 kg"]) === null);
  is("two names of one amount are none", stepsOf(["1000 g", "1 kg", "2 kg"]) === null);
  is("rooms are none", stepsOf(["Room 4", "Room 12"]) === null);
  is("a name with a number is none", stepsOf(["Route 9 g", "2 kg"]) === null);
});
