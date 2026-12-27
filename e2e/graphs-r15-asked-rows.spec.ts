import { test } from "@playwright/test";
import { ask, besideWhich, wrote } from "./fixtures/graphs/cases/r15-asked-kit";
import { is } from "./graphs";

test("r15-asked-rows", async () => {
  /** Numbers Haiku copied: each is found in the source at its own place, or nothing is drawn. */
  const report = `# Two mugs

I timed 18 cups. Eighteen cups were filled in all, with two kinds of lid.

| Minute | Open mug | Lidded mug |
|---|---|---|
| 0 | 84.0 | 84.1 |
| 10 | 71.2 | 76.4 |
| 20 | 62.5 | 70.3 |
| 30 | 55.9 | 65.8 |

After half an hour the lidded mug was at 65.8 °C and the open one at 55.9 °C. Most people like a drink above 60 °C.
At 20 minutes 71% of 222 people liked it, and 12 of 40 did at 30.`,
    m = await wrote(report),
    base = {
      kind: "lines" as const,
      title: "A lid kept the drink warm for longer",
      measure: "Temperature (°C)",
      across: ["0", "10", "20", "30"],
      acrossName: "Minutes since pouring",
      rows: [
        ["Open mug", "84.0", "71.2", "62.5", "55.9"],
        ["Lidded mug", "84.1", "76.4", "70.3", "65.8"],
      ] as [string, ...string[]][],
      strong: ["Lidded mug"],
      oneIs: "mug",
    };
  const good = ask(m, base);
  is("copied numbers are drawn", good.v.join() === "84,71.2,62.5,55.9,84.1,76.4,70.3,65.8", good.cant || good.v.join());
  is("lines with names at their ends need no word for what a line is", !/Each line is one/.test(good.words), good.words.slice(0, 200));
  is("numbers keep the source's own figures", /65\.8/.test(good.words) && !/65\.80/.test(good.words));

  const wrong = ask(m, {
    ...base,
    rows: [
      ["Open mug", "84.0", "71.2", "62.5", "55.9"],
      ["Lidded mug", "84.1", "76.4", "70.3", "69.9"],
    ],
  });
  is("a number that is nowhere in the source stops the graph", /69\.9/.test(wrong.cant), wrong.cant);
  const swapped = ask(m, {
    ...base,
    rows: [
      ["Open mug", "84.0", "71.2", "62.5", "65.8"],
      ["Lidded mug", "84.1", "76.4", "70.3", "55.9"],
    ],
  });
  is("a number of somebody else's row stops it too", !!swapped.cant, swapped.words.slice(0, 100));

  const gap = ask(m, {
    ...base,
    rows: [
      ["Open mug", "84.0", "", "62.5", "55.9"],
      ["Lidded mug", "84.1", "76.4", "70.3", "65.8"],
    ],
  });
  is("a blank on a line stays blank", gap.v[1] === null, gap.cant || String(gap.v));
  is("and a line of code's own isn't written about it", !/blank|missing|no number/i.test(gap.words.split("How the data was read")[0] ?? ""));
  is(
    "a list with a name and no number isn't drawn",
    !!ask(m, {
      rows: [
        ["Open mug", "55.9"],
        ["Lidded mug", ""],
      ],
    }).cant,
  );
  is(
    "a row with too few numbers says so",
    /values/.test(
      ask(m, {
        ...base,
        rows: [
          ["Open mug", "84.0", "71.2"],
          ["Lidded mug", "84.1", "76.4", "70.3", "65.8"],
        ],
      }).cant,
    ),
  );

  const eighteen = ask(m, {
    kind: "dots",
    measure: "Temperature after half an hour, °C",
    rows: [
      ["Open mug", "55.9"],
      ["Lidded mug", "65.8"],
    ],
    strong: ["Lidded mug"],
    title: "A lid kept the drink warm for longer",
    tested: "18 cups, two kinds of lid",
  });
  is("a number written as a word is the same number", eighteen.tested.includes("18"), eighteen.cant);
  is("a count that nobody gives is left out", !ask(m, { ...base, tested: "37 cups, two kinds of lid" }).tested);

  const share = ask(m, {
    kind: "shares",
    measure: "People who liked it, %",
    rows: [
      ["At 20 minutes", "71%", "222"],
      ["At 30 minutes", "12", "40"],
    ],
    title: "Fewer people liked it as it cooled",
  });
  is("a share may be a percentage beside its whole", share.v.length === 2 || !!share.cant, share.cant);
  const pct = ask(m, {
    kind: "shares",
    measure: "People who liked it",
    rows: [["At 30 minutes", "12", "40"]],
    title: "Fewer people liked it as it cooled",
  });
  is("a count out of its whole is drawn as a share", /30%/.test(pct.words) && /12 of 40/.test(pct.words), pct.cant || pct.words.slice(0, 200));

  const lim = (l: object) => ask(m, { ...base, limit: { low: "60", high: "60", name: "Warm enough", on: "values", ...l } });
  is("a limit is drawn with its name and number", /Warm enough, 60/.test(lim({}).words), lim({}).cant);
  is("a limit from nowhere stops the graph", /47/.test(lim({ low: "47", high: "47" }).cant), lim({ low: "47", high: "47" }).cant);

  const note = (n: object) => ask(m, { ...base, note: { text: "Lid came loose here", on: "Lidded mug", at: "20", ...n } });
  is("a note stands at its row and place", note({}).note === "Lid came loose here" && note({}).g?.recipe.set?.noteAt === 20, note({}).cant);
  is("a note about a row that isn't drawn goes", note({ on: "Glass mug" }).note === "");
  is("a note about a place that isn't drawn goes", note({ at: "45" }).note === "");
  is("a title with a number from nowhere stops the graph", /91/.test(ask(m, { ...base, title: "A lid kept the drink at 91 degrees" }).cant));
  is("no title, no graph", !!ask(m, { ...base, title: "" }).cant);
  is("no proof, no graph", !!ask(m, { ...base, kind: "none" }).cant);

  /* Dates. */
  const d = await wrote(`# The bridge

The first bridge opened in 1849. It was widened in 1928 and rebuilt on 14 March 1981.

| Step | Planned | Actual |
|---|---|---|
| Survey | 2 May 2024 | 3 May 2024 |
| Repairs | 1 June 2024 | 21 June 2024 |`);
  const dated = ask(d, {
    kind: "dates",
    title: "The bridge was rebuilt after a long life",
    rows: [
      ["Opened", "1849"],
      ["Widened", "1928"],
      ["Rebuilt", "1981"],
    ],
    oneIs: "event",
  });
  is("events stand on their dates", dated.g?.recipe.set?.shape === "dates" && /1849/.test(dated.words), dated.cant);
  is(
    "a date from nowhere stops the graph",
    !!ask(d, {
      kind: "dates",
      rows: [
        ["Opened", "1849"],
        ["Widened", "1928"],
        ["Closed", "1990"],
      ],
    }).cant,
  );
  const late = ask(d, {
    kind: "pairs",
    title: "Repairs ended 20 days late",
    measure: "Date finished",
    across: ["Planned", "Actual"],
    rows: [
      ["Survey", "2 May 2024", "3 May 2024"],
      ["Repairs", "1 June 2024", "21 June 2024"],
    ],
    strong: ["Repairs"],
    oneIs: "step",
  });
  is(
    "planned and actual dates are a pair, and the days between them are counted",
    late.g?.recipe.facts.some((f) => f.text === "20") ?? false,
    late.cant,
    JSON.stringify(late.g?.recipe.facts),
  );

  /* Parts of a whole. */
  const w = await wrote(
    "# Bins\n\n| What | Bags |\n|---|---|\n| Paper | 30 |\n| Glass | 15 |\n| Food | 5 |\n\nPaper and glass were 90% of the 50 bags.",
  );
  const parts = ask(w, {
    kind: "whole",
    title: "Paper and glass were 90% of the bags",
    finding: "Paper and glass were 90% of the bags",
    measure: "Bags",
    across: ["Paper", "Glass", "Food"],
    rows: [["All bags", "30", "15", "5"]],
    strong: ["Paper", "Glass"],
  });
  is("the parts of a whole print their share", /30 \(60%\)/.test(parts.words), parts.cant || parts.words.slice(0, 200));
  is("and the strong ones what they make together", /90% together/.test(parts.words), parts.words.slice(0, 260));
  const two = ask(w, {
    kind: "whole",
    title: "Food was a small part",
    measure: "Bags",
    across: ["Paper", "Glass", "Food"],
    rows: [["All bags", "30", "15", "5"]],
    strong: ["Food"],
  });
  is("which isn't said where the finding doesn't", !/together/.test(two.words));

  /* A cloud from copied rows: the first number is the place along the bottom. */
  const c = await wrote(
    "# Trials\n\n| Trial | People | Effect |\n|---|---|---|\n| S1 | 40 | 0.60 |\n| S2 | 90 | 0.35 |\n| S3 | 200 | 0.10 |\n| S4 | 360 | 0.12 |",
  );
  const cloud = (x: object) =>
    ask(c, {
      kind: "cloud",
      title: "Smaller trials found bigger effects",
      measure: "Effect",
      across: ["People", "Effect"],
      rows: [
        ["S1", "40", "0.60"],
        ["S2", "90", "0.35"],
        ["S3", "200", "0.10"],
        ["S4", "360", "0.12"],
      ],
      oneIs: "trial",
      ...x,
    });
  is("a cloud's two numbers are its two scales", cloud({}).v.join() === "0.6,0.35,0.1,0.12", cloud({}).cant || cloud({}).v.join());
  is("no straight line where the write-up fits none", !cloud({}).g?.recipe.set?.fit);

  /* One scale holds one unit, and names stand where lines are apart. */
  const u = await wrote(
    "# Ride\n\n| What | First | Last |\n|---|---|---|\n| Heart rate, bpm | 144 | 161 |\n| Power, W | 200 | 184 |\n\n| m | Kelp | Wrack | Barnacle |\n|---|---|---|---|\n| 0 | 60 | 5 | 0 |\n| 3 | 20 | 50 | 10 |\n| 6 | 5 | 10 | 65 |\n| 9 | 0 | 0 | 0 |",
  );
  is(
    "two units don't share a scale",
    /different units \(bpm and W\)/.test(
      ask(u, {
        kind: "pairs",
        across: ["First", "Last"],
        rows: [
          ["Heart rate, bpm", "144", "161"],
          ["Power, W", "200", "184"],
        ],
      }).cant,
    ),
  );
  const shore = ask(u, {
    kind: "lines",
    title: "Each lives at its own height",
    measure: "Cover, %",
    across: ["0", "3", "6", "9"],
    acrossName: "Distance, m",
    rows: [
      ["Kelp", "60", "20", "5", "0"],
      ["Wrack", "5", "50", "10", "0"],
      ["Barnacle", "0", "10", "65", "0"],
    ],
    oneIs: "kind",
  });
  is(
    "lines that all end at one height are each named beside their own line",
    !!shore.g && besideWhich(shore.g).length === 3 && besideWhich(shore.g).every((n) => n.inside && n.nearest === n.name),
    shore.cant || JSON.stringify(besideWhich(shore.g!)),
  );
  is(
    "a full stop after a number leaves the title",
    ask(u, {
      kind: "pairs",
      title: "Heart rate rose from 144 to 161.",
      across: ["First", "Last"],
      rows: [["Heart rate, bpm", "144", "161"]],
    }).g?.recipe.title.endsWith("}") ?? false,
  );
});
