import { test } from "@playwright/test";
import { mostOf } from "../lib/graphs/most-of";
import { go } from "./fixtures/graphs/cases/r12-a-kit";
import { statement } from "../lib/graphs/own-words";
import { tiedTitle } from "../lib/graphs/typed-title";
import { type Copied } from "../lib/graphs/plan";
import { type F } from "../lib/graphs/facts";
import { is } from "./graphs";

/** Code's own title says what the marks show, in the numbers that are printed, and never only names the columns. */
test("code's own title says what the marks show, in the numbers that are printed, and never only names the columns", async () => {
  const p = (
      kind: Copied["kind"],
      measure: string,
      unit: string | undefined,
      across: string[],
      rows: [string, (number | null)[]][],
      more: Partial<Copied> = {},
    ): Copied => ({
      kind,
      measure,
      ...(unit ? { unit } : {}),
      across: across.map((name) => ({ name })),
      rows: rows.map(([name, v]) => ({
        name,
        cells: v.map((x) => (x === null ? null : { v: x, dp: /\./.test(String(x)) ? 1 : 0, text: String(x) })),
      })),
      rowIs: "",
      rowsAre: "",
      strong: [],
      title: "",
      from: {} as never,
      leftOut: [],
      ...more,
    }),
    TEXT = "We had stout and cider, a badger, an otter and a stoat, tea and coffee, rent, food and travel.",
    says = (name: string, c: Copied, want: string | null) =>
      is(`${name}: ${want ?? "nothing sure to say"}`, statement(c, TEXT) === want, String(statement(c, TEXT)));

  says(
    "a run that goes one way",
    p("lines", "Median tide height, m", "m", ["1 am", "3 am", "5 am"], [["Height", [4.2, 2.6, 1.1]]]),
    "Tide height fell from 4.2 m to 1.1 m by 5 am",
  );
  says(
    "a run that turns",
    p("lines", "Visitors", undefined, ["2019", "2020", "2021", "2022"], [["Visitors", [310, 640, 520, 330]]]),
    "Visitors peaked at 640 in 2020",
  );
  says(
    "a run that dips",
    p("lines", "Bookings", undefined, ["2019", "2020", "2021", "2022"], [["Bookings", [310, 90, 220, 330]]]),
    "Bookings were lowest in 2020, at 90",
  );
  says(
    "two lines",
    p(
      "lines",
      "Pints sold",
      undefined,
      ["Monday", "Friday"],
      [
        ["Stout", [40, 95]],
        ["Cider", [38, 61]],
      ],
    ),
    "Stout ended at 95 and cider at 61",
  );
  says(
    "several rows",
    p(
      "dots",
      "Bite force",
      "N",
      ["Force"],
      [
        ["Badger", [310]],
        ["Otter", [180]],
        ["Stoat", [40]],
      ],
    ),
    "Badger came highest, at 310 N, and stoat lowest, at 40 N",
  );
  says("a pair", p("pairs", "Pulse", "bpm", ["Before", "After"], [["Pulse", [88, 71]]]), "Pulse was 88 bpm before and 71 bpm after");
  says(
    "many pairs",
    p(
      "pairs",
      "Reps",
      undefined,
      ["Before", "After"],
      ["A1", "A2", "A3", "A4", "A5", "A6", "A7"].map((n, i) => [n, [10 + i, i === 3 ? 9 : 14 + i]] as [string, number[]]),
      { rowsAre: "lifters" },
    ),
    "6 of 7 lifters came higher after than before",
  );
  says(
    "two that cross",
    p(
      "sides",
      "Score",
      undefined,
      ["Morning", "Evening"],
      [
        ["Tea", [7, 4]],
        ["Coffee", [5, 8]],
      ],
    ),
    "Tea came higher for morning, coffee for evening",
  );
  says("the parts of a whole", p("whole", "Spend", "%", ["Rent", "Food", "Travel"], [["Spend", [55, 30, 15]]]), "Rent was the largest part, at 55%");
  says(
    "shares",
    p(
      "shares",
      "Letters answered",
      undefined,
      ["Answered", "Sent"],
      [
        ["Email", [12, 30]],
        ["Post", [21, 28]],
      ],
    ),
    "Post had the largest share, 21 of 28",
  );
  says(
    "a stated middle is never called a median in the title",
    p("lines", "Median wait", "min", ["Week 1", "Week 9"], [["Wait", [12, 5]]]),
    "Wait fell from 12 min to 5 min by week 9",
  );
  /* Near misses: nothing it can't be sure of. */
  says(
    "two share the top",
    p(
      "dots",
      "Marks",
      undefined,
      ["Marks"],
      [
        ["Ash", [9]],
        ["Oak", [9]],
        ["Elm", [4]],
      ],
    ),
    "Ash and Oak came highest, at 9",
  );
  says(
    "all level",
    p(
      "dots",
      "Marks",
      undefined,
      ["Marks"],
      [
        ["Ash", [9]],
        ["Oak", [9]],
        ["Elm", [9]],
      ],
    ),
    "All 3 came to 9",
  );
  says(
    "level but for what is rounded away: neither is called highest",
    p(
      "dots",
      "Marks",
      undefined,
      ["Marks"],
      [
        ["Ash", [9]],
        ["Oak", [9]],
      ],
    ),
    "Both came to 9",
  );
  says(
    "nothing at all to go on",
    p(
      "cloud",
      "",
      undefined,
      ["Speed", "Time"],
      [
        ["A", [1, 2]],
        ["B", [3, 2]],
      ],
    ),
    null,
  );
  is(
    "never a caption, never a word nobody says",
    [
      p("lines", "Median tide height, m", "m", ["1 am", "5 am"], [["Height", [4.2, 1.1]]]),
      p(
        "dots",
        "Mean bite force",
        "N",
        ["Force"],
        [
          ["Badger", [310]],
          ["Otter", [180]],
        ],
      ),
    ].every((c) => !/\bby (?!\d)|\bfor each\b|\bmedian\b/i.test(statement(c) ?? "for each")),
  );

  /* A title that types a number stands over code's own picture where that number is the picture's. */
  const fact = (id: string, text: string, unit: string, at?: string, kind = "mean"): F =>
      ({
        id,
        text,
        unit,
        kind,
        value: parseFloat(text),
        conds: at ? [{ col: "Shade %", op: "=", value: at }] : [],
        cols: ["Height"],
      }) as unknown as F,
    seen = [
      fact("F1", "18.0 cm", "cm", "0%"),
      fact("F2", "16.1 cm", "cm", "25%"),
      fact("F3", "12.0 cm", "cm", "50%"),
      fact("F4", "7.4 cm", "cm", "100%"),
    ],
    tie = (t: string, text = "I measured them at 21 days.") => tiedTitle(t, seen, { name: "Shade %", unit: "%" }, text)?.title ?? null;
  is(
    "half shade, and the number of half shade",
    tie("Half shade still averaged 12 cm") === "Half shade still averaged {F3}",
    String(tie("Half shade still averaged 12 cm")),
  );
  is(
    "a step typed as a number",
    tie("Plants under 25% shade reached 16.1 cm") === "Plants under 25% shade reached {F2}",
    String(tie("Plants under 25% shade reached 16.1 cm")),
  );
  is(
    "a time beside it that the write-up has",
    tie("Full shade held plants to 7.4 cm at 21 days") === "Full shade held plants to {F4} at 21 days",
    String(tie("Full shade held plants to 7.4 cm at 21 days")),
  );
  is("no step named: the number alone is enough", tie("Shaded plants still reached 12 cm") === "Shaded plants still reached {F3}");
  is("another step's number: refused", tie("Half shade still averaged 16.1 cm") === null);
  is("a number the picture hasn't got: refused", tie("Half shade still averaged 14 cm") === null);
  is("a time the write-up hasn't got: refused", tie("Full shade held plants to 7.4 cm at 35 days") === null);
  is("a count that looks like a height: refused", tie("Half shade was tried on 12 plants") === null);
  /* Parts of a whole, when the title can't stand: a sentence of what the parts show, never "People, by tea". */
  for (const [name, by, part, wholes, parts, counts, title] of [
    [
      "tea",
      "shift",
      "tea",
      ["Day", "Night"],
      ["Black", "Green", "None"],
      [
        [14, 6, 4],
        [9, 3, 12],
      ],
      "Night staff drank the most green tea",
    ],
    [
      "bikes",
      "town",
      "lock",
      ["Fernby", "Oakley"],
      ["Chain", "Cable", "Bare"],
      [
        [20, 6, 4],
        [8, 12, 10],
      ],
      "Fernby cyclists used the most cable locks",
    ],
    [
      "loans",
      "branch",
      "book",
      ["East", "West"],
      ["Crime", "Poetry", "Travel"],
      [
        [14, 3, 7],
        [8, 5, 11],
      ],
      "East staff lent the most poetry",
    ],
    [
      "bread",
      "stall",
      "loaf",
      ["Market", "Station"],
      ["Rye", "Seeded", "White"],
      [
        [4, 7, 13],
        [12, 8, 4],
      ],
      "Market customers bought the most rye",
    ],
  ] as [string, string, string, string[], string[], number[][], string][]) {
    const people: (string | number)[][] = [["person", by, part]];
    wholes.forEach((w, i) =>
      parts.forEach((q, j) => {
        for (let k = 0; k < counts[i]![j]!; k++) people.push([people.length, w, q]);
      }),
    );
    const r = await go([people], `# ${name}\n\nI wrote down the ${part} for ${people.length - 1} people, by ${by}.`, {
      kind: "whole",
      title,
      measure: "People",
      across: parts,
      acrossName: part,
      rows: wholes.map((w, i): [string, string[]] => [w, counts[i]!.map(String)]),
    });
    is(`${name}: a false title gives way`, !r.stands && r.code, r.why);
    is(`${name}: code's own says something of the parts`, !/\bby\b/i.test(r.title) && /\d|\b(?:came|had|was|were)\b/.test(r.title), r.title);
  }
  /* One place of the table, and "most" said of it: false only where it is the top of neither its row nor its column. */
  {
    const T = (title: string) =>
      ({
        title,
        kind: "whole",
        rows: [
          { name: "Market", cells: [4, 7, 13].map((v) => ({ v, dp: 0, text: String(v) })) },
          { name: "Station", cells: [12, 8, 4].map((v) => ({ v, dp: 0, text: String(v) })) },
        ],
        across: ["Rye loaves", "Seeded", "White"].map((name) => ({ name })),
      }) as unknown as Copied;
    for (const t of [
      "The market sold the most rye loaves",
      "The station sold the most white",
      "Seeded was the largest part of the market",
      "The station sold the fewest rye loaves",
    ])
      is(`false: "${t}"`, mostOf(T(t)) === false, String(mostOf(T(t))));
    for (const t of [
      "The station sold the most rye loaves",
      "White was the largest part of the market",
      "The market sold the fewest rye loaves",
      "The station sold the most seeded",
    ])
      is(`true: "${t}"`, mostOf(T(t)) === true, String(mostOf(T(t))));
    for (const t of [
      "The market did not sell the most rye loaves",
      "The market sold the most",
      "Rye loaves sold the most",
      "The market sold more rye loaves than cake",
      "The market sold the second most rye loaves",
    ])
      is(`can't be told: "${t}"`, mostOf(T(t)) === null, String(mostOf(T(t))));
  }
});
