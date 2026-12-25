import { test } from "@playwright/test";
import { formOf } from "../lib/graphs/forms/all";
import { Ties, bind } from "../lib/graphs/forms/kit";
import { alongside, counted, hourOf, listed, natural, said, timeAt } from "../lib/graphs/forms/cross";
import { fill } from "../components/graphs/draw/text";
import { Graph } from "../components/graphs/draw/scene";
import { recounted } from "../lib/graphs/recount";
import { type Checked } from "../components/graphs/draw";
import * as Z from "./fixtures/graphs/cases/zc-data";
import { drawn, edited, keeps, material } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

/** The form `grid`: two lists crossed, in every shape a file keeps them, and the tables that are nothing of the kind. */
test("the grid form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  const form = formOf("grid")!,
    title = (g: Checked | null) => (g ? fill(g.recipe.title, g.recipe) : ""),
    G = (g: Checked) => new Graph(g.recipe, g.data!),
    cell = (g: Checked, a: string, b: string): number | null => {
      const q = G(g),
        n = q.col("name")!,
        c = q.col("across")!,
        k = n.v!.findIndex((v, i) => n.levels![v!] === a && c.levels![c.v![i]!] === b),
        p = q.col("n") ? "n" : "v";
      return k < 0 ? null : q.val(p)[k]!;
    },
    make = async (d: [string, Z.Cell[][], string], told: { title: string; strong?: string[] }) => drawn("grid", await Z.of(...d), told);

  /* words */
  is(
    "an hour is read however it is written",
    ["18", "18:00", "6 pm", "6pm", "1800", "18-19"].every((x) => hourOf(x) === 18) &&
      hourOf("12 am") === 0 &&
      hourOf("12 pm") === 12 &&
      hourOf("26") === -1 &&
      hourOf("fast") === -1,
  );
  is(
    "the time is found beside a date",
    timeAt("05/02/2025 13:31") === 13 && timeAt("2025-02-05T08:31:00Z") === 8 && timeAt("5 Feb 1:31 pm") === 13 && timeAt("05/02/2025") === -1,
  );
  is(
    "names in quotes win over the same words outside them",
    said(["had", "head", "hid"], "Learners had heard \u201chid\u201d as \u201chead\u201d")
      .map((q) => q.k)
      .join() === "2,1",
  );
  is(
    "a noun comes from the number beside it",
    counted("791 sherds came out of four trenches", 791) === "sherds" && counted("71% of people", 71) === undefined,
  );
  is(
    "weekdays and numbered names have an order",
    natural(["Wed", "Mon", "Tue"])!.join() === "Mon,Tue,Wed" &&
      natural(["House 10", "House 2"])!.join() === "House 2,House 10" &&
      natural(["Wren", "Robin"]) === null,
  );
  is("so has a list the write-up gives", listed(["had", "heed", "hid"], "The words were heed, hid and had.")!.join() === "heed,hid,had");
  is(
    "like goes by like, the same way each time",
    JSON.stringify(
      alongside([
        [1, 0, 0],
        [0, 0, 1],
        [1, 0.9, 0],
        [0, 1, 1],
      ]),
    ) ===
      JSON.stringify(
        alongside([
          [1, 0, 0],
          [0, 0, 1],
          [1, 0.9, 0],
          [0, 1, 1],
        ]),
      ),
  );
  const V = [{ key: "a", value: 6, dp: 0, says: "visits Monday noon" }];
  is(
    "a time of day is no number of the graph's",
    ["Monday at 6 in the evening was busiest", "Monday from 5 to 7 pm", "Monday at 6 o'clock"].every((t) => {
      const b = bind(t, V);
      return !b.facts.length && !b.loose.length;
    }) && new Ties(V, "").tie("Monday had 6 visits").words.includes("{F1}"),
  );

  /* what was taken for what */
  const calls = await make(Z.calls(), { title: "Garden warblers were mostly taken for blackcaps", strong: ["Garden warbler"] });
  keeps("calls", calls);
  if (calls) {
    const raw = Z.calls()[1].slice(1);
    is(
      "calls: each cell is a count of the file's rows",
      ["Wren", "Garden warbler", "Blackcap"].every((a) =>
        ["Blackcap", "Robin", "Wren"].every((b) => cell(calls, a, b) === raw.filter((r) => r[2] === a && r[3] === b).length),
      ),
    );
    is("calls: both sides are in one order", JSON.stringify(calls.data!.cols[0]!.levels) === JSON.stringify(calls.data!.cols[1]!.levels));
    is(
      "calls: birds that are mixed up stand together",
      Math.abs(calls.data!.cols[0]!.levels!.indexOf("Blackcap") - calls.data!.cols[0]!.levels!.indexOf("Garden warbler")) === 1,
    );
    is("calls: its own title names the worst mix-up", /Garden warbler.*Blackcap/.test(form.own(G(calls))), form.own(G(calls)));
  }
  const lie = await make(Z.calls(), { title: "Wrens were taken for robins 40% of the time", strong: ["Wren"] });
  is("calls: a share the file doesn't bear out gives way", !!lie && !/40%/.test(title(lie)), title(lie));
  /* themes by person */
  const themes = await make(Z.themes(), { title: "The cost of the bus came up with 9 of 10 people", strong: ["Cost of the bus"] });
  keeps("themes", themes, { edit: { part: "n", row: 4, to: 2 } });
  if (themes) {
    is("themes: an empty cell is a gap, and no nought", cell(themes, "Safety after dark", "Ana") === null);
    is("themes: the total row and column are no theme and no person", !/total/i.test(JSON.stringify(themes.data!.cols.slice(0, 2))));
    const all = recounted(edited(themes, { part: "n", row: themes.data!.cols[1]!.levels!.indexOf("Eli"), to: 1 }));
    is("themes: a cell filled in counts one person more", title(all).includes("10 of 10"), title(all));
  }
  /* crosses */
  const ticks = await make(Z.ticks(), { title: "All but one of the 12 houses had a hearth", strong: ["Hearth"] });
  keeps("ticks", ticks, { spare: ["edit"] }) /* a yes is one and can't be a third more; the title counts houses, which no edit changes */;
  if (ticks) {
    is("ticks: a cross is one and a blank is none", cell(ticks, "Hearth", "House 9") === 0 && cell(ticks, "Hearth", "House 1") === 1);
    is("ticks: house 10 follows house 9", ticks.data!.cols[1]!.levels![9] === "House 10");
    is(
      "ticks: the file's own table says how a cross is read",
      (await Z.of(...Z.ticks())).tables[0]!.notes.some((n) => /read as yes/.test(n)),
    );
  }
  /* hours and weekdays */
  const hours = await make(Z.hours(), { title: "Saturday night was the busiest time of the week" });
  keeps("hours", hours);
  if (hours) {
    is(
      "hours: every callout is in a cell",
      G(hours)
        .val("n")
        .reduce((a: number, v) => a + (v ?? 0), 0) === 640,
    );
    is("hours: the title stands", /Saturday night/.test(title(hours)));
  }
  const quiet = await make(Z.hours(), { title: "Tuesday morning was the busiest time of the week" });
  is("hours: a busiest time that isn't gives way", !/Tuesday/.test(title(quiet)), title(quiet));
  keeps("gym", await make(Z.gym(), { title: "Monday at 5 in the evening was the worst time to go", strong: ["Monday"] }));
  /* links and measured values */
  const links = await make(Z.links(), { title: "The more stress, the lower the mood", strong: ["Mood", "Stress"] });
  keeps("links", links, { edit: { part: "v", row: 25, to: 0.5 } });
  is("links: half the square is enough", !!links && cell(links, "Mood", "Stress") === -0.68 && cell(links, "Stress", "Mood") === null);
  is(
    "links: a title that has it the wrong way round gives way",
    !/better/.test(title(await make(Z.links(), { title: "The more stress, the better the mood", strong: ["Mood", "Stress"] }))),
  );
  const genes = await make(Z.genes(), { title: "HSFA2 rose the most in the heat", strong: ["HSFA2"] });
  keeps("genes", genes, {
    edit: { part: "v", row: genes ? genes.data!.cols[0]!.v!.findIndex((v) => genes.data!.cols[0]!.levels![v!] === "ACT2") : 0, to: 99 },
  });
  /* finished counts, and codes with a key */
  const pots = await make(Z.pots(), { title: "Trench B held 61 of the 86 pieces of Samian", strong: ["Samian"] });
  keeps("pots", pots);
  if (pots) {
    const b = recounted(
      edited(pots, {
        part: "n",
        row: pots.data!.cols[0]!.v!.findIndex(
          (v, i) => pots.data!.cols[0]!.levels![v!] === "Samian" && pots.data!.cols[1]!.levels![pots.data!.cols[1]!.v![i]!] === "Trench B",
        ),
        to: 70,
      }),
    );
    is("pots: an edited cell changes the number in the title", title(b).includes("70"), title(b));
  }
  const swap = await make(Z.calls(), { title: "Blackcaps were often taken for garden warblers", strong: ["Blackcap"] });
  is(
    "calls: the other way about is the other cell",
    !!swap && !!calls && /^[^;]*lackcap[^;]*arden warbler/.test(form.speak(G(swap))) && /^[^;]*arden warbler[^;]*lackcap/.test(form.speak(G(calls))),
    swap && form.speak(G(swap)).slice(0, 160),
  );
  const years: [string, (string | number)[][], string] = [
    "left.csv",
    [
      ["Reason", "Year 7", "Year 8", "Year 9", "Year 10", "Year 11", "Total"],
      ["The bus fare", 12, 9, 14, 20, 31, 86],
      ["Moved away", 22, 18, 9, 7, 3, 59],
      ["Nearer school", 8, 8, 6, 2, 1, 25],
      ["Unknown", 3, 2, 6, 8, 9, 28],
    ],
    "# Why pupils left\n\nReasons given by 198 pupils, by class.",
  ];
  keeps("years", await make(years, { title: "The bus fare was the reason for 31 of the 44 who left in Year 11", strong: ["The bus fare"] }));
  const months: [string, (string | number)[][], string] = [
    "noise.csv",
    [
      ["Year", "Jan", "Mar", "May", "Jul", "Sep", "Nov"],
      [2021, 8, 5, 1, 9, 3, 60],
      [2022, 6, 4, 6, 7, 5, 81],
      [2023, 3, 9, 3, 5, 6, 70],
    ],
    "# Fireworks\n\nA crosstab of complaints about noise by month and year.",
  ];
  keeps("months", await make(months, { title: "November always brings the most complaints", strong: ["November"] }), {
    edit: { part: "n", row: 3, to: 900 },
  });
  const spend: [string, (string | number)[][], string] = [
      "corr.csv",
      [
        ["Variable", "Age", "Income", "Visits", "Spend"],
        ["Age", "1", "0.42**", "0.10", "0.31*"],
        ["Income", "0.42**", "1", "0.08", "0.77**"],
        ["Visits", "0.10", "0.08", "1", "0.26"],
        ["Spend", "0.31*", "0.77**", "0.26", "1"],
      ],
      "# Who spends\n\nCorrelation matrix, * p < .05, ** p < .01. Spend rose with income (r = 0.77).",
    ],
    earn = await make(spend, { title: "People who earned more spent more", strong: ["Income", "Spend"] });
  is(
    "spend: stars are no part of a number, and the two that matter lead",
    !!earn && cell(earn, "Spend", "Income") === 0.77 && /^[^;]*(?:Income|Spend)[^;]*0\.77/.test(form.speak(G(earn))),
    earn && form.speak(G(earn)).slice(0, 120),
  );
  const coded = await make(Z.coded(), { title: "Nursing students mostly come by car", strong: ["Nursing"] });
  keeps("coded", coded, {
    edit: {
      part: "n",
      row: coded
        ? coded.data!.cols[0]!.v!.findIndex(
            (v, i) => coded.data!.cols[0]!.levels![v!] === "Nursing" && coded.data!.cols[1]!.levels![coded.data!.cols[1]!.v![i]!] === "Walk",
          )
        : 0,
      to: 30,
    },
  });
  {
    const m = await Z.of(...Z.counted());
    is(
      "a table of answers is left to the scale",
      m.tables.every((t) => !form.offers(t, m).length),
    );
    const e = await Z.of(...Z.genes());
    is(
      "an offer names no one of its columns",
      e.tables.flatMap((t) => form.offers(t, e)).every((o) => !/ctrl/i.test(o.says)),
    );
  }
  /* tables with nothing crossed in them */
  const R = (n: number, f: (i: number) => (string | number)[]) => Array.from({ length: n }, (_, i) => f(i)),
    none: Record<string, (string | number)[][]> = {
      repeats: [
        ["Dye", "Area 1", "Area 2", "Area 3"],
        ["Blue", 3.1, 3.2, 3.0],
        ["Red", 5.4, 5.1, 5.2],
        ["Green", 7.9, 8.2, 8.1],
        ["Black", 9.6, 9.4, 9.9],
      ],
      shops: [
        ["Shop", "Price", "Sold"],
        ["A", 3, 40],
        ["B", 4, 31],
        ["C", 5, 22],
        ["D", 6, 20],
      ],
      weights: [
        ["Plant", "Week 1", "Week 2", "Week 3", "Week 4"],
        ["P1", 3.1, 4.2, 5.1, 6.4],
        ["P2", 2.9, 4.4, 5.3, 6.1],
        ["P3", 3.3, 4.1, 5.6, 6.9],
        ["P4", 3.0, 4.6, 5.0, 6.6],
      ],
      trial: [["id", "diet", "gain"], ...R(30, (i) => [i + 1, ["corn", "wheat", "oats"][i % 3]!, 10 + (i % 7)])],
      loggers: [["time", "temp"], ...R(60, (i) => [`05/02/2025 ${String(i % 24).padStart(2, "0")}:00`, 12 + (i % 5)])],
      teams: [
        ["Team", "Won", "Drawn", "Lost", "Points"],
        ["Ayr", 9, 2, 3, 29],
        ["Ely", 7, 4, 3, 25],
        ["Rye", 5, 3, 6, 18],
        ["Oban", 3, 3, 8, 12],
      ],
    };
  for (const [n, rows] of Object.entries(none)) {
    const m = await material(`${n}.csv`, rows, "# A\n\nWords about it.");
    is(
      `${n}: no grid is offered`,
      m.tables.every((t) => !form.offers(t, m).length),
      JSON.stringify(m.tables.flatMap((t) => form.offers(t, m)).map((o) => o.says)),
    );
  }
});
