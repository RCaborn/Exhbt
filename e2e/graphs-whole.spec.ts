import { test } from "@playwright/test";
import { layout, speak, type Checked } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { Graph } from "../components/graphs/draw/scene";
import { sketch } from "../components/graphs/draw/sketch";
import { laddered, wholesOf } from "../components/graphs/draw/whole";
import { leadOf, thingsIn } from "../lib/graphs/laid";
import { paperOf } from "../lib/graphs/paper";
import { plain } from "../lib/graphs/plain";
import { type Cell, type Copied } from "../lib/graphs/plan";
import { readAll, type Material } from "../lib/graphs/read-all";
import { PlotDataSchema, RecipeSchema } from "../lib/graphs/recipe";
import { recounted } from "../lib/graphs/recount";
import { asWhole, wholeFile, wholeIn, wholeOf } from "../lib/graphs/wholes";
import { csv, file } from "./fixtures/graphs/cases/book";
import { faults } from "./fixtures/graphs/cases/clear";
import { is } from "./graphs";

/** A whole split into its parts: found behind copied numbers, drawn whole, and said the same in words, on the press and in the table. */
test("a whole split into its parts, drawn whole and said the same everywhere", async () => {
  const cell = (t: string): Cell | null => {
    if (!t) return null;
    const m = /[\d,.]+/.exec(t)![0].replace(/,/g, "");
    return { v: Number(m), dp: (m.split(".")[1] ?? "").length, text: t };
  };
  type Rows = [string, string[]][];
  const mk = (o: Partial<Omit<Copied, "rows" | "across">> & { across?: string[]; rows: Rows }): Copied => ({
    kind: "pairs",
    measure: "",
    rowIs: "",
    rowsAre: "",
    strong: [],
    title: "",
    from: { kind: "typed", file: "" } as Copied["from"],
    leftOut: [],
    ...o,
    across: (o.across ?? []).map((name) => ({ name })),
    rows: o.rows.map(([name, v]) => ({ name, cells: v.map(cell) })),
  });
  const split = (g: Checked) => wholesOf(new Graph(g.recipe, g.data!)),
    text = (g: Checked, w = 720) =>
      figure(g, [w], { id: "q" })
        .html.replace(/<details[^]*?<\/details>|<table[^]*?<\/table>/g, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ");
  /** What every drawing keeps, at both widths and on a tile. */
  function sound(name: string, g: Checked | null): void {
    if (!g) {
      is(`${name}: is drawn`, false);
      return;
    }
    const r = RecipeSchema.safeParse(g.recipe),
      d = PlotDataSchema.safeParse(g.data);
    is(`${name}: the recipe holds`, r.success, r.success ? "" : JSON.stringify(r.error.issues[0]));
    is(`${name}: the data holds`, d.success, d.success ? "" : JSON.stringify(d.error.issues[0]));
    for (const w of [340, 480, 720]) {
      const l = layout(g, w, { id: "a" }),
        f = faults(l);
      is(`${name}: nothing touches at ${w}`, f.length === 0, f.join(" | "));
      is(`${name}: a height at ${w}`, l.height > 40 && l.height < 1500, String(l.height));
    }
    for (const [w, height] of [
      [200, 150],
      [300, 230],
      [520, 260],
    ] as const) {
      const f = faults(layout(g, w, { height, id: "t", words: w > 200 }));
      is(`${name}: nothing touches on a tile of ${w}`, f.length === 0, f.join(" | "));
    }
    const k = sketch(g);
    is(`${name}: the small drawing has both shades and is small`, k.soft.length > 0 && k.strong.length > 0 && JSON.stringify(k).length < 4000);
    is(`${name}: no block of colour`, !/<rect/.test(layout(g, 720, { id: "a" }).svg));
    const S = split(g);
    is(
      `${name}: every whole adds up`,
      S.lines.every((q) => Math.abs(q.parts.reduce((n, p) => n + p.share, 0) - 1) < 1e-9),
    );
    const L = layout(g, 720, { id: "a" });
    is(
      `${name}: every part can be pressed`,
      new Set(L.hits.x.map((_, i) => L.hits.read(i).rows[0]!.text)).size === S.lines.reduce((n, q) => n + q.parts.length, 0),
    );
  }

  /* a long file: who does what at a repair café */
  const kinds = ["Bicycles", "Lamps", "Kettles", "Clothes", "Radios", "Toys"],
    towns = ["Ashford", "Bexhill", "Crewe"];
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const lean: Record<string, number[]> = { Ashford: [9, 3, 4, 2, 1, 1], Bexhill: [3, 6, 4, 4, 2, 1], Crewe: [2, 3, 3, 9, 2, 3] },
    jobs: (string | number)[][] = [];
  for (const t of towns)
    for (let i = 0; i < 60; i++) {
      const w = lean[t]!,
        sum = w.reduce((a, b) => a + b, 0);
      let q = rnd() * sum,
        k = 0;
      while (q > w[k]!) q -= w[k++]!;
      jobs.push([t, kinds[k]!, 5 + Math.round(rnd() * 55), Math.round(12 + rnd() * 9)]);
    }
  const minutes = (t: string, l: string[]) => jobs.filter((j) => j[0] === t && l.includes(j[1] as string)).reduce((n, j) => n + (j[2] as number), 0),
    share = (t: string, l: string[], dp = 0) => ((100 * minutes(t, l)) / minutes(t, kinds)).toFixed(dp),
    often = (t: string, l: string[]) => String(jobs.filter((j) => j[0] === t && l.includes(j[1] as string)).length);
  const cafe: Material = await readAll([
    csv("cafe_jobs.csv", [["town", "thing", "minutes", "temperature"], ...jobs]),
    file("report.md", "# Repairs\n\nI timed every job at three repair cafés. Ashford spent most of its time on bicycles and lamps.\n"),
  ]);
  const A = (over: Partial<Parameters<typeof mk>[0]> = {}) =>
    mk({
      measure: "Share of repair time, %",
      unit: "%",
      across: ["Bicycles and lamps", "Clothes"],
      rows: towns.map((t): [string, string[]] => [t, [share(t, ["Bicycles", "Lamps"]), t === "Bexhill" ? "" : share(t, ["Clothes"])]]),
      rowIs: "town",
      rowsAre: "towns",
      strong: ["Ashford"],
      title: "Ashford spent most repair time on bicycles and lamps",
      ...over,
    });
  const w1 = wholeOf(A(), cafe);
  is(
    "shares of a file are found",
    JSON.stringify({ ...w1, table: "" }) ===
      JSON.stringify({
        table: "",
        by: "town",
        part: "thing",
        amount: "minutes",
        parts: [["Bicycles", "Lamps"], ["Clothes"]],
        wholes: towns,
        as: "share",
      }),
    JSON.stringify(w1),
  );
  const g1 = w1 && asWhole(A(), w1, cafe);
  sound("shares of a file", g1);
  if (g1) {
    const S = split(g1);
    is("one mark for each item", S.mark === "item" && S.lines.reduce((n, l) => n + l.n, 0) === 180);
    is("the line under the title says so", /180 \w*\s?jobs, one dash each, as long as it lasted\./.test(text(g1)), text(g1).slice(0, 200));
    is(
      "the parts picked out stand first",
      S.lines.every((l) => l.parts[0]!.lead && l.parts[1]!.lead && l.parts.slice(2).every((p) => !p.lead)),
    );
    is(
      "the rest go from the largest down",
      S.lines.every((l) => l.parts.slice(2).every((p, i, a) => !i || p.a <= a[i - 1]!.a)),
    );
    is(
      "the wholes go from the largest number down",
      S.lines.every((l, i) => !i || l.lead / l.all <= S.lines[i - 1]!.lead / S.lines[i - 1]!.all),
    );
    is("the large number is the copied one", text(g1).includes(`${share("Ashford", ["Bicycles", "Lamps"])}% bicycles and lamps`), text(g1));
    is(
      "a screen reader hears each whole",
      towns.every((t) => speak(g1).includes(`${t} ${share(t, ["Bicycles", "Lamps"])}%`)),
      speak(g1),
    );
    const table = /<table[^]*?<\/table>/.exec(figure(g1, [720], { id: "q" }).html)?.[0] ?? "";
    is(
      "the table has every whole and every part",
      towns.every((t) => table.includes(t)) && kinds.every((k) => table.includes(k)) && table.includes("together"),
    );
    const L = layout(g1, 720, { id: "a" }),
      read = L.hits.read(L.hits.steps![0]!);
    is(
      "a press says the part, its share, its amount and how many",
      /^\d+%$/.test(read.title) && /^(?:Bicycles|Lamps), \w+$/.test(read.rows[0]!.text) && /minutes in \d+|hours in \d+/.test(read.rows[1]!.text),
      JSON.stringify(read),
    );
  }
  is(
    "shares with a decimal are held to it",
    !!wholeOf(A({ rows: towns.map((t): [string, string[]] => [t, [share(t, ["Bicycles", "Lamps"], 1), share(t, ["Clothes"], 1)]]) }), cafe),
  );
  is(
    "one number that doesn't come back is no whole",
    wholeOf(
      A({
        rows: towns.map((t, i): [string, string[]] => [
          t,
          [String(Number(share(t, ["Bicycles", "Lamps"])) + (i === 2 ? 2 : 0)), share(t, ["Clothes"])],
        ]),
      }),
      cafe,
    ) === null,
  );
  is(
    "counts of the rows are found",
    wholeOf(
      A({
        measure: "Jobs done",
        unit: undefined,
        across: ["Clothes", "Toys"],
        rows: towns.map((t): [string, string[]] => [t, [often(t, ["Clothes"]), often(t, ["Toys"])]]),
      }),
      cafe,
    )?.as === "count",
  );
  is(
    "sums are found",
    wholeOf(
      A({
        measure: "Time spent",
        unit: "min",
        across: ["Clothes", "Toys"],
        rows: towns.map((t): [string, string[]] => [t, [String(minutes(t, ["Clothes"])), String(minutes(t, ["Toys"]))]]),
      }),
      cafe,
    )?.as === "sum",
  );
  const hours = wholeOf(
    A({
      measure: "Time spent",
      unit: "h",
      across: ["Clothes", "Bicycles"],
      rows: towns.map((t): [string, string[]] => [t, [(minutes(t, ["Clothes"]) / 60).toFixed(2), (minutes(t, ["Bicycles"]) / 60).toFixed(2)]]),
    }),
    cafe,
  );
  is("minutes said as hours are found", hours?.as === "sum" && Math.abs((hours.times ?? 1) - 1 / 60) < 1e-9, JSON.stringify(hours));
  const turned = mk({
      measure: "Share of repair time, %",
      unit: "%",
      across: ["Ashford", "Crewe"],
      rows: kinds.slice(0, 4).map((k): [string, string[]] => [k, ["Ashford", "Crewe"].map((t) => share(t, [k]))]),
      rowIs: "thing",
      rowsAre: "things",
      strong: ["Clothes"],
      title: "Crewe spent the most repair time on clothes",
    }),
    w2 = wholeOf(turned, cafe);
  is("parts down and wholes across are found", w2?.turned === true && w2.by === "town" && w2.wholes.join() === "Ashford,Crewe", JSON.stringify(w2));
  sound("parts down", w2 && asWhole(turned, w2, cafe));
  const warm = (t: string, k: string) => String(jobs.filter((j) => j[0] === t && j[1] === k).reduce((n, j) => n + (j[3] as number), 0));
  is(
    "temperatures aren't added up",
    wholeOf(
      A({
        measure: "Temperature",
        unit: "°C",
        across: ["Clothes", "Toys"],
        rows: towns.map((t): [string, string[]] => [t, [warm(t, "Clothes"), warm(t, "Toys")]]),
      }),
      cafe,
    ) === null,
  );
  is(
    "two numbers under a name nobody has are no proof",
    wholeOf(A({ across: ["Widgets"], kind: "dots", rows: towns.slice(0, 2).map((t): [string, string[]] => [t, [share(t, ["Clothes"])]]) }), cafe) ===
      null,
  );
  const two = await readAll([
    csv("votes.csv", [["class", "answer"], ...Array.from({ length: 80 }, (_, i) => [i % 2 ? "9A" : "9B", i % 3 ? "Yes" : "No"])]),
  ]);
  is(
    "yes and no are left to shares",
    wholeOf(
      mk({
        measure: "Share who said yes, %",
        unit: "%",
        across: ["Yes", "No"],
        rows: ["9A", "9B"].map((c, k): [string, string[]] => {
          const n = Array.from({ length: 80 }, (_, i) => i).filter((i) => (i % 2 ? "9A" : "9B") === c),
            y = n.filter((i) => i % 3).length;
          void k;
          return [c, [((100 * y) / 40).toFixed(0), ((100 * (40 - y)) / 40).toFixed(0)]];
        }),
        rowIs: "class",
        rowsAre: "classes",
      }),
      two,
    ) === null,
  );
  const years = ["2019", "2020", "2021", "2022"],
    lent = await readAll([
      csv("loans.csv", [
        ["year", "kind", "loans"],
        ...years.flatMap((y, i) =>
          [
            ["Novels", 30 + i * 7],
            ["Maps", 21 - i],
            ["Films", 44 - i * 5],
          ].map(([k, n]) => [y, k!, n!]),
        ),
      ]),
    ]),
    kindShare = (k: number, i: number) => {
      const l = [30 + i * 7, 21 - i, 44 - i * 5];
      return ((100 * l[k]!) / l.reduce((a, b) => a + b, 0)).toFixed(0);
    };
  is(
    "lines over the years stay lines",
    wholeOf(
      mk({
        kind: "lines",
        measure: "Share of loans, %",
        unit: "%",
        across: years,
        rows: ["Novels", "Maps"].map((n, k): [string, string[]] => [n, years.map((_, i) => kindShare(k, i))]),
        title: "Novels overtook films",
      }),
      lent,
    ) === null,
  );
  const index = await readAll([
    csv("index.csv", [
      ["town", "season", "visits"],
      ...[
        ["Ashford", 80, 120, 130, 70],
        ["Bexhill", 90, 95, 140, 75],
      ].flatMap(([t, ...l]) => l.map((v, i) => [t!, ["Spring", "Summer", "Autumn", "Winter"][i]!, v!])),
    ]),
  ]);
  is(
    "an index round 100 adds up to nothing",
    wholeOf(
      mk({
        measure: "Visits",
        across: ["Summer", "Autumn"],
        rows: [
          ["Ashford", ["120", "130"]],
          ["Bexhill", ["95", "140"]],
        ],
        title: "Autumn drew the most",
      }),
      index,
    ) === null,
  );
  is("nothing copied, nothing found", wholeOf(mk({ rows: [] }), cafe) === null && wholeIn(mk({ rows: [] }), cafe) === null);

  /* the answer named the columns itself */
  const f1 = wholeFile(
    { table: "", form: "whole", x: "thing", y: ["minutes"], by: "town" } as never,
    { title: "Crewe spent the most repair time on clothes", strong: ["Clothes"] },
    cafe,
  );
  sound("the file's own view", f1);
  is("it has the parts it was told", f1?.recipe.lead?.join() === "Clothes");
  is(
    "rows alone are counted",
    split(
      wholeFile(
        { table: "", form: "whole", x: "thing", y: [], by: "" } as never,
        { title: "Clothes came in most often", strong: ["Clothes"] },
        cafe,
      )!,
    ).lines.length === 1,
  );
  is(
    "a column of numbers is no column of parts",
    wholeFile({ table: "", form: "whole", x: "minutes", y: [], by: "town" } as never, { title: "x", strong: [] }, cafe) === null,
  );
  is(
    "another form is none of its business",
    wholeFile({ table: "", form: "lines", x: "thing", y: [], by: "" } as never, { title: "x", strong: [] }, cafe) === null,
  );

  /* a small table */
  const doc = (t: string) => readAll([file("report.md", t)]),
    spend = await doc(
      "# Spending\n\n| Club | Kit | Travel | Pitch hire | Other |\n|---|---|---|---|---|\n| Rovers | 41% | 22% | 30% | 7% |\n| United | 18% | 35% | 33% | 14% |\n",
    ),
    kit = mk({
      kind: "dots",
      measure: "Share of spending on kit, %",
      unit: "%",
      rows: [
        ["Rovers", ["41%"]],
        ["United", ["18%"]],
      ],
      rowIs: "club",
      rowsAre: "clubs",
      title: "Rovers spent 41% of their money on kit, United 18%",
    }),
    i1 = wholeIn(kit, spend);
  is(
    "a row's other columns fill it up",
    i1?.kind === "whole" &&
      i1.across.map((a) => a.name).join() === "Kit,Travel,Pitch hire,Other" &&
      i1.rows[1]!.cells.map((c) => c?.v).join() === "18,35,33,14",
    JSON.stringify(i1?.across),
  );
  if (i1) {
    const p = plain(i1, paperOf(spend).paper);
    sound("filled from the table", p);
    is("its title keeps both numbers", /\{F\d+\}.*\{F\d+\}/.test(p.recipe.title), p.recipe.title);
    is("each dash is 1%", /Each dash is 1%\./.test(text(p)));
    is("a title's number is the large one", text(p).includes("41% kit") || /41%\s+\w/.test(text(p)));
    const k = p.data!.cols.findIndex((c) => c.type === "number"),
      was = p.data!,
      data = { ...was, cols: was.cols.map((c, n) => (n === k ? { ...c, v: (c.v as number[]).map((v, i) => (i === 0 ? 44 : v)) } : c)) },
      now = recounted({ ...p, data });
    is(
      "an edited cell changes the title",
      new Graph(now.recipe, now.data!).words(now.recipe.title).includes("44%"),
      new Graph(now.recipe, now.data!).words(now.recipe.title),
    );
  }
  is(
    "rates that don't make a whole aren't one",
    wholeIn(
      kit,
      await doc("# S\n\n| Club | Kit | Travel | Wins |\n|---|---|---|---|\n| Rovers | 41% | 72% | 30% |\n| United | 18% | 35% | 63% |\n"),
    ) === null,
  );
  is(
    "counts that are each out of their own total are no parts of one another",
    wholeIn(
      mk({
        kind: "shares",
        measure: "Seeds that came up",
        across: ["Came up", "Sown"],
        rows: [
          ["Peas", ["34", "40"]],
          ["Beans", ["18", "40"]],
          ["Kale", ["28", "40"]],
        ],
        title: "Peas came up best",
      }),
      await doc(
        "# Seeds\n\n| Seed | Came up | Sown |\n|---|---|---|\n| Peas | 34 | 40 |\n| Beans | 18 | 40 |\n| Kale | 28 | 40 |\n| Total | 80 | 120 |\n",
      ),
    ) === null,
  );
  const rest = await doc(
      "# Rooms\n\n| Room | Books | Films | Games | Total |\n|---|---|---|---|---|\n| North | 12 | 30 | 8 | 50 |\n| South | 25 | 10 | 5 | 40 |\n",
    ),
    books = mk({
      kind: "dots",
      measure: "Number of loans",
      rows: [
        ["North", ["12"]],
        ["South", ["25"]],
      ],
      rowIs: "room",
      rowsAre: "rooms",
      title: "The south room lent more books",
    });
  is("a total column proves counts", wholeIn(books, rest)?.across.length === 3);
  is(
    "no total, no whole",
    wholeIn(
      books,
      await doc("# Rooms\n\n| Room | Books | Films | Games |\n|---|---|---|---|\n| North | 12 | 30 | 8 |\n| South | 25 | 10 | 5 |\n"),
    ) === null,
  );
  const bands = await doc(
      "# Marks\n\n| Books read | Before | After |\n|---|---|---|\n| None | 9 | 2 |\n| 1 or 2 | 8 | 6 |\n| 3 to 5 | 5 | 10 |\n| 6 or more | 2 | 6 |\n\nThere were 24 children both times.\n",
    ),
    b1 = mk({
      measure: "Children by books read",
      across: ["Before", "After"],
      rows: [
        ["None", ["9", "2"]],
        ["1 or 2", ["8", "6"]],
        ["3 to 5", ["5", "10"]],
        ["6 or more", ["2", "6"]],
      ],
      rowIs: "band",
      rowsAre: "bands",
      strong: ["None"],
      title: "Children who read nothing fell from 9 to 2",
    }),
    i2 = wholeIn(b1, bands);
  is(
    "bands of the same children are a whole",
    i2?.rows.map((r) => r.name).join() === "Before,After" && i2.lead?.join() === "None",
    JSON.stringify(i2),
  );
  if (i2) {
    const p = plain(i2, paperOf(bands).paper),
      S = split(p);
    sound("bands", p);
    is("one dot for each of a few", S.dots && S.mark === "thing" && /24 children in each, one dot each\./.test(text(p)), text(p));
    is("bands keep their order", S.ordered && S.lines[0]!.parts.map((q) => q.name).join() === "None,1 or 2,3 to 5,6 or more");
    is("before comes first", S.lines[0]!.name === "Before");
    is("a count is printed as a count", S.plain && /9\s+none/i.test(text(p)), text(p));
  }

  /* typed by hand: how many, and in what order */
  const W = (o: Parameters<typeof mk>[0]) => plain(mk({ kind: "whole", ...o })),
    five = ["Strongly disagree", "Disagree", "Neither", "Agree", "Strongly agree"],
    opinion = (lead: string[]) =>
      W({
        measure: "Answers",
        acrossName: "Answer",
        across: five,
        rows: [["Homework helps", ["8", "14", "20", "45", "33"]]],
        lead,
        title: "Most say homework helps",
      });
  sound("a scale of answers", opinion(["Agree", "Strongly agree"]));
  is(
    "a scale is turned so that its far end stands first",
    split(opinion(["Agree", "Strongly agree"]))
      .lines[0]!.parts.map((p) => p.name)
      .join() === [...five].reverse().join(),
  );
  is("its near end stands first as it is", split(opinion(["Strongly disagree"])).lines[0]!.parts[0]!.name === "Strongly disagree");
  const mid = opinion(["Neither"]);
  is(
    "a part in the middle is dark where it stands",
    split(mid)
      .lines[0]!.parts.map((p) => p.lead)
      .join() === "false,false,true,false,false",
  );
  sound("dark in the middle", mid);
  is("120 answers, one dash each", /120 answers, one dash each\./.test(text(mid)), text(mid));
  is(
    "rounded shares that don't add up say so",
    /Each share is rounded, so 28% and 38% make 65%\./.test(figure(opinion(["Agree", "Strongly agree"]), [720], { id: "q" }).html),
  );
  sound(
    "percentages alone",
    W({
      measure: "Share of the budget, %",
      unit: "%",
      acrossName: "Item",
      across: ["Printing", "Venue", "Food", "Travel"],
      rows: [
        ["Before", ["24%", "31%", "33%", "12%"]],
        ["After", ["11%", "38%", "37%", "14%"]],
      ],
      rowIs: "plan",
      lead: ["Printing"],
      title: "Printing fell from 24% to 11%",
    }),
  );
  const money = W({
    measure: "Cost",
    unit: "£",
    acrossName: "Item",
    across: ["Food", "Hall", "Music"],
    rows: [["Total", ["1,240", "800", "460"]]],
    lead: ["Food"],
    title: "Food cost the most",
  });
  sound("one whole of money", money);
  is("money is shares of the total", /Each dash is 1% of the total\./.test(text(money)) && /50%/.test(text(money)));
  const crowd = W({
    measure: "Visitors",
    acrossName: "Way in",
    across: ["North gate", "South gate", "River path"],
    rows: [
      ["May", ["41000", "22000", "9000"]],
      ["June", ["38000", "30000", "12000"]],
    ],
    rowIs: "month",
    lead: ["North gate"],
    title: "Most visitors used the north gate",
  });
  sound("very many", crowd);
  is("too many to see are one dash for so many", /152,000 visitors, one dash for every 1,000 visitors\./.test(text(crowd)), text(crowd));
  is(
    "months keep their order",
    split(crowd)
      .lines.map((l) => l.name)
      .join() === "May,June",
  );
  const names = ["Marlow", "Henley", "Reading", "Oxford", "Abingdon", "Thame", "Witney", "Didcot", "Wantage", "Bicester", "Banbury", "Carterton"],
    twelve = W({
      measure: "Share of journeys, %",
      unit: "%",
      acrossName: "Way",
      across: ["Bus", "Car", "Cycle", "On foot"],
      rows: names.map((n, i): [string, string[]] => [n, [`${40 - i}%`, `${30 + i}%`, "20%", "10%"]]),
      rowIs: "town",
      strong: ["Marlow"],
      lead: ["Bus"],
      title: "Marlow takes the bus most",
    });
  sound("twelve wholes", twelve);
  is(
    "twelve wholes have their names and numbers",
    names.every((n, i) => text(twelve).includes(n) && text(twelve).includes(`${40 - i}%`)),
  );
  sound(
    "very long names",
    W({
      measure: "Answers",
      acrossName: "Reason",
      across: ["It was too far from where I live", "Nobody told me it was happening", "It clashed with something else that evening", "Other"],
      rows: [
        ["People who stayed at home last year", ["21", "34", "18", "7"]],
        ["People who came and won't come back", ["9", "3", "22", "16"]],
      ],
      lead: ["Nobody told me it was happening"],
      title: "Most of them had never heard of it",
    }),
  );
  const wide = W({
    measure: "Requests",
    acrossName: "Answer",
    across: ["Accepted in full", "Part accepted", "Turned down"],
    rows: [
      ["Parks", ["17", "2", "1"]],
      ["Roads", ["9", "4", "12"]],
    ],
    rowIs: "kind",
    lead: ["Accepted in full"],
    title: "Parks got most of what they asked for",
  });
  for (const w of [340, 720])
    is(`what is dark is named at ${w}`, /accepted in full/i.test(layout(wide, w, { id: "a" }).svg.replace(/<[^>]*>/g, "|")));
  sound("a dark part nearly the whole line", wide);
  /* any whole at all */
  for (let k = 0; k < 60; k++) {
    const P = 3 + Math.floor(rnd() * 9),
      N = 1 + Math.floor(rnd() * 12),
      words = [
        "Bread",
        "Milk and eggs",
        "Tea",
        "Fresh fruit",
        "Meat",
        "Fish from the market",
        "Rice",
        "Sweets",
        "Oil",
        "Household goods",
        "Pasta",
        "Anything else",
      ],
      big = rnd() < 0.3 ? 4000 : rnd() < 0.5 ? 60 : 12,
      g = W({
        measure: ["Items", "Cost", "Answers given"][k % 3]!,
        ...(k % 3 === 1 ? { unit: "£" } : {}),
        acrossName: "Kind",
        across: words.slice(0, P),
        rows: Array.from({ length: N }, (_, i): [string, string[]] => [
          `${["Shop", "House", "The long street"][k % 3]} ${i + 1}`,
          Array.from({ length: P }, () => (rnd() < 0.06 ? "" : String(1 + Math.floor(rnd() * big)))),
        ]),
        lead: words
          .slice(0, P)
          .filter((_, i) => i === k % P || rnd() < 0.15)
          .slice(0, 8),
        title: "What went in the basket",
      });
    if (split(g).lines.length === N)
      for (const w of [340, 720]) {
        const f = faults(layout(g, w, { id: "a" }));
        is(`any whole ${k} at ${w}`, f.length === 0, f.join(" | "));
      }
  }

  is(
    "steps are told from names",
    laddered(five) &&
      laddered(["Under 18", "18 to 30", "31 to 50", "Over 50"]) &&
      laddered(["Very likely", "Likely", "Unlikely", "Very unlikely"]) &&
      !laddered(["Food", "Hall", "Music"]),
  );
  is(
    "what is counted",
    thingsIn("Number of loans")?.[0] === "loan" &&
      thingsIn("Pupils by books read")?.[1] === "pupils" &&
      thingsIn("Children who swim")?.[0] === "child" &&
      thingsIn("Requests accepted in full")?.[0] === "request" &&
      thingsIn("Cost") === null &&
      thingsIn("Hours of sleep") === null,
  );
  is(
    "a part is told by the numbers the title gives",
    leadOf(
      mk({
        kind: "whole",
        across: ["None", "Some", "Many"],
        rows: [
          ["Then", ["9", "4", "7"]],
          ["Now", ["2", "8", "10"]],
        ],
        title: "Idle pupils fell from 9 to 2",
      }),
    ).join() === "None",
  );
});
