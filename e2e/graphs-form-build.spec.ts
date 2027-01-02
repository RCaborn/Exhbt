import { test } from "@playwright/test";
import { besideNames, figure } from "../components/graphs/draw/figure";
import { fill } from "../components/graphs/draw/text";
import { formOf, read } from "../lib/graphs/forms/all";
import { meets } from "../lib/graphs/forms/build-cross";
import { cellsOf, signs, wayOf } from "../lib/graphs/forms/build-read";
import { recounted } from "../lib/graphs/recount";
import { CASES, NOT } from "./fixtures/graphs/cases/build-cases";
import { drawn, edited, inView, keeps, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";
import { csv, file } from "./fixtures/graphs/cases/book";
import { readAll, type Material } from "../lib/graphs/read-all";
import { type Checked } from "../components/graphs/draw";
import "../lib/graphs/graph5";

/** From one total to another, what moves a result most, and where two totals cross: read however a table writes them, and each picture through everything a form keeps. */
test("the build form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  const get = (c: { file: string; rows: (string | number)[][]; report: string }): Promise<Material> =>
      c.file ? material(c.file, c.rows, c.report) : readAll([file("report.md", c.report)]),
    title = (g: Checked) => fill(g.recipe.title, g.recipe),
    form = formOf("build")!;
  const all = Object.fromEntries(
      await Promise.all(
        Object.entries(CASES).map(async ([k, v]) => {
          const m = await get(v);
          return [k, { m, v, g: drawn("build", m, { strong: [], ...v }) }] as const;
        }),
      ),
    ),
    g = (k: string) => all[k]!.g!,
    way = (k: string) => all[k]!.m.tables.map((t) => wayOf(t, all[k]!.m)).find(Boolean)!;
  const step = (k: string, n: string) => way(k).steps.find((s) => s.name === n)?.v,
    fact = (k: string, key: string) => form.facts(read(g(k))).find((f) => f.key === key)?.value;

  /* what is read out of each table */
  {
    const ways = async (a: string, b: string) => {
      const m = await material(
        "gate.csv",
        [
          ["Site", a, b],
          ["Main", 812, 301],
          ["Law", 330, 287],
          ["Music", 140, 61],
          ["Health", 420, 390],
          ["Total", 1702, 1039],
        ],
        "# The gate\n\nMain was the busiest site.",
      );
      return m.tables.map((t) => wayOf(t, m)).find(Boolean) ?? null;
    };
    for (const [a, b] of [
      ["Before 5pm", "After 5pm"],
      ["Before 17:00", "After 17:00"],
      ["Before noon", "After noon"],
    ] as const)
      is(`"${a}" and "${b}" are two parts of a day, and nothing went from one to the other`, (await ways(a, b)) === null);
    for (const [a, b] of [
      ["Before", "After"],
      ["Before the move", "After the move"],
      ["Before", "After 6 weeks"],
    ] as const)
      is(`near miss: "${a}" and "${b}" are a change`, (await ways(a, b)) !== null);
  }
  is(
    "a cost that rose takes away, and income that fell takes away too",
    step("hall", "Heating") === -3650 && step("hall", "Grants") === -3000 && step("hall", "Events") === 2330 && way("hall").gap === 0,
  );
  is("a list with headings and subtotals keeps to its own lines", way("hall").steps.length === 6);
  is(
    "signs typed as a plus and a true minus",
    step("town", "Births") === 9150 && step("town", "Moved out") === -8630 && way("town").noun === "people",
  );
  is(
    "no signs at all: what was lost takes away, and it comes to the last total",
    step("heat", "Lost up the flue") === -1850 && step("heat", "Draughts") === -1450,
  );
  is(
    "a total on the way is no step",
    way("shop")
      .steps.filter((s) => s.stop)
      .map((s) => s.name)
      .join() === "Gross profit,Operating profit" && way("shop").unit === "\u00a3k",
  );
  is(
    "a column of the change and one of where it leaves you",
    way("fibre").a === 3 && way("fibre").b === -7.8 && way("fibre").unit === "dB" && way("fibre").level === "dBm",
  );
  is(
    "favourable and adverse",
    step("ward", "Agency nurses") === -146000 && step("ward", "Nurses") === 42000 && step("ward", "Contract income") === 0,
  );
  is(
    "effects alone, between two numbers of the write-up",
    way("trip").a === 9400 && way("trip").b === 6620 && way("trip").from === "Budgeted profit",
  );
  is("nothing over the names", way("herd").a === 214 && step("herd", "Sold") === -104 && step("herd", "Calves born") === 96);
  is(
    "only one way of adding and taking away will do",
    signs([[4, 2, 2]], [4], 0.01) === null &&
      signs([[1234.5, 311.2, 87.9]], [1234.5 - 311.2 + 87.9], 0.01)?.join() === "1,-1,1" &&
      signs([[3, 3]], [0], 0.01) === null,
  );
  is(
    "the crossing is worked out between two rows",
    Math.abs(meets([0, 10, 20], [10, 10, 10], [0, 8, 16])! - 12.5) < 1e-9 &&
      meets([0, 1, 2, 3], [0, 0, 0, 0], [-1, 1, -1, -1]) === null &&
      meets([0, 1, 2], [1, 1, 1], [0, 1, 2]) === 1 &&
      meets([0, 1], [1, 1], [2, 2]) === null,
  );
  is(
    "crossings",
    fact("candles", "needs") === 170 &&
      fact("pizza", "needs") === 727 &&
      fact("gym", "needs") === 52 &&
      Math.abs(fact("van", "cross")! - 3.806) < 0.02 &&
      fact("prints", "needs") === 54,
    ["candles", "pizza", "gym", "van", "prints"].map((k) => fact(k, "cross")).join(),
  );
  is(
    "three numbers are enough for both lines, and the page says they were worked out",
    g("pizza").recipe.notes!.some((n) => /worked out from the file/.test(n)),
  );
  is(
    "the base out of the write-up, a row of its own and a column of its own",
    g("solar").recipe.set!.base === 3600 &&
      g("drug").recipe.set!.base === 18400 &&
      g("tank").recipe.set!.base === 39 &&
      g("bridge").recipe.set!.base === 0,
  );
  is("the widest of several steps each way", fact("tank", "lo:Inflow rate") === 31.2 && fact("tank", "hi:Inflow rate") === 46.8);
  is("a unit only the write-up gives", g("tank").data!.cols[1]!.unit === "kPa" && way("hall").unit === "\u00a3");

  for (const [k, c] of Object.entries(NOT)) {
    const m = await get(c);
    is(
      `${k}: nothing is offered`,
      m.tables.every((t) => !form.offers(t, m).length),
      m.tables
        .flatMap((t) => form.offers(t, m))
        .map((o) => o.says)
        .join(),
    );
  }
  for (const [k, v] of Object.entries(all)) {
    const O = v.m.tables.flatMap((t) => form.offers(t, v.m));
    is(`${k}: one offer of 14 words at most`, O.length === 1 && O[0]!.says.split(/\s+/).length <= 14, O.map((o) => o.says).join());
  }

  /* Each picture. The name beside each step is the graph's own row, and rows don't count towards the 40 (draw/figure.ts); the kit's own count takes them in, so ours stands in for it. */
  for (const [k, v] of Object.entries(all)) {
    const n = v.g ? Math.max(inView(v.g), inView(v.g, 340)) : 0;
    keeps(k, v.g, {
      ...(n > 40 ? { spare: ["words"] } : {}),
      ...(k === "solar"
        ? { edit: { part: "lo", row: 1, to: -4000 } }
        : k === "hotel"
          ? { edit: { part: "lo", row: 0, to: 60 } }
          : k === "tank"
            ? { edit: { part: "hi", row: 0, to: 41 } }
            : {}),
    });
    is(
      `${k}: 40 words at most beside the names`,
      !!v.g &&
        besideNames(
          figure(v.g, [720], { id: "v" })
            .html.replace(/<ul>[\s\S]*?<\/ul>/g, " ")
            .replace(/<div class="gx-sr">[\s\S]*$/, " ")
            .replace(/ aria-label="[^"]*"/g, ""),
        ) <= 40,
    );
    is(`${k}: the title given stands`, !!v.g && title(v.g) === v.v.title, v.g ? title(v.g) : "");
  }

  /* what stands on the page */
  is("the leads' own sum is on it", /\u2212\u00a36,650/.test(seen(g("hall"))));
  is(
    "small steps are drawn as one, and it says how many",
    /5 smaller ones/.test(seen(g("ward"))) && /Contract income didn\u2019t change/.test(seen(g("ward"))),
  );
  is("a cut scale says where it starts", /The scale starts at 75,000/.test(seen(g("town"))));
  is("the two sides are named", /loses money/.test(seen(g("candles"))) && /electric van cheaper/.test(seen(g("van"))));
  is(
    "the title's own step is drawn however small it is",
    (() => {
      const q = drawn("build", all.ward!.m, { ...all.ward!.v, title: "Printing cost \u00a3600 more than planned", strong: ["Printing"] });
      return !!q && title(q) === "Printing cost \u00a3600 more than planned" && /Printing/.test(seen(q));
    })(),
  );

  /* titles a student might write, and titles these tables can't bear */
  const say = (k: string, t: string, strong: string[] = []) => {
      const q = drawn("build", all[k]!.m, { ...all[k]!.v, title: t, strong });
      return q ? title(q) : "";
    },
    stands = (k: string, t: string, strong?: string[]) => is(`${k} bears "${t}"`, say(k, t, strong) === t, say(k, t, strong)),
    falls = (k: string, t: string, strong?: string[]) => is(`${k} can't bear "${t}"`, say(k, t, strong) !== t);
  for (const [t, s] of [
    ["The surplus fell by \u00a37,680 in a year", []],
    ["Heating took \u00a33,650, half of everything lost", ["Heating"]],
    ["The hall kept \u00a33,970 of a surplus of \u00a311,650", []],
    ["Events brought in \u00a32,330 more", ["Events"]],
    ["The surplus fell by 66%", []],
    ["Five of six lines took money away", []],
    ["Heating cost the hall more than lost grants did", ["Heating", "Grants"]],
  ] as [string, string[]][])
    stands("hall", t, s);
  for (const [t, s] of [
    ["Heating saved the hall \u00a33,650", ["Heating"]],
    ["The surplus grew by \u00a37,680", []],
    ["Hall hire hurt the surplus most", ["Hall hire"]],
    ["Heating took \u00a34,650", ["Heating"]],
    ["Events cost the hall \u00a32,330", ["Events"]],
  ] as [string, string[]][])
    falls("hall", t, s);
  for (const t of [
    "The town grew by 7,000 people in ten years",
    "The town gained 7,000 people, up 8%",
    "Moving in added 5,670 more people than moving out took",
  ])
    stands("town", t, /Moving/.test(t) ? ["Moved in"] : []);
  stands("jobs", "Retail lost 4,300 jobs between 2019 and 2024", ["Retail"]);
  falls("jobs", "Retail gained 4,300 jobs", ["Retail"]);
  for (const t of [
    "Electricity price moves the panels' value by \u00a311,900",
    "A low electricity price would lose \u00a32,100",
    "One of six assumptions could make the panels lose money",
  ])
    stands("solar", t, /lectricity/.test(t) ? ["Electricity price"] : []);
  falls("solar", "Panel life matters most to what the panels return", ["Panel life"]);
  falls("solar", "Only the discount rate could make the panels lose money", ["Discount rate"]);
  for (const t of [
    "At 400 candles the stall makes \u00a31,060",
    "The stall loses \u00a3780 before its first sale",
    "Selling 100 candles would lose \u00a3320",
    "It takes 170 sales to cover \u00a31,358 of costs",
  ])
    stands("candles", t);
  falls("candles", "The stall needs 250 candles to break even");
  falls("candles", "The stall would never break even");
  stands("van", "After seven years the electric van is \u00a310,100 cheaper");

  falls("solar", "Panel life moves the value more than panel output");
  falls("hall", "Hall hire cost the surplus more than heating", ["Hall hire"]);
  stands("jobs", "Retail lost more jobs than manufacturing", ["Retail"]);
  falls("stand", "Overheads took more from profit than materials", ["Overheads"]);
  falls("letters", "The product breaks even at 60 units");
  is(
    "stand: the A of adverse is no unit, and the write-up gives pounds",
    way("stand").unit === "\u00a3" && /\u00a3/.test(form.count(read(g("stand")), false)),
  );
  is(
    "water and carbon: a rate or a gas keeps its own name after the number",
    / Ml a day[.,]/.test(form.count(read(g("water")), false)) && / tCO2e[.,]/.test(form.count(read(g("carbon")), false)),
    form.count(read(g("water")), false),
    form.count(read(g("carbon")), false),
  );
  falls("tyres", "Premium tyres work out cheaper before 14,000 miles");
  falls("tyres", "Budget tyres are cheaper after 14,000 miles");
  stands("tyres", "Budget tyres are cheaper up to 14,000 miles");
  falls("van", "An electric van pays for itself within three years");
  falls("van", "An electric van pays for itself after two years");
  falls("candles", "The stall makes money after 100 candles");
  falls("candles", "The stall loses money below 300 candles");
  stands("candles", "The stall makes money after 170 candles");
  stands("gym", "Pay as you go is cheaper under 52 visits");
  /* A table that doesn't add up is never drawn: the person is asked by how much it misses. */
  {
    const rows = [
        ["", "Budget", "Actual"],
        ["Sales", 5000, 4600],
        ["Wages", 1800, 2100],
        ["Rent", 900, 900],
        ["Stock", 1200, 1150],
        ["Profit", 1100, 850],
      ],
      m = await material("miss.csv", rows, "# Stall\n\nProfit fell short of budget."),
      t = m.tables[0]!,
      o = form.offers(t, m)[0],
      q = o ? form.fromFile(o, { title: "Wages took the most from profit", strong: ["Wages"] }, m) : null;
    is(
      "what doesn't add up is asked about, with the amount",
      !!q && "miss" in q && /400/.test(q.ask ?? "") === true,
      JSON.stringify(q && "miss" in q ? q : "drawn"),
    );
  }
  /* An edit that breaks the sum is found by the same check. */
  {
    const col = g("town").data!.cols.find((c) => c.name === "v")!,
      next = recounted(edited(g("town"), { part: "v", row: 3, to: 15300 }));
    is(
      "an edited step no longer comes to the last total",
      !!col && form.means(read(next), { title: title(next) }).some((f) => f.rule === "M2" && /1,000/.test(f.ask ?? "")),
    );
  }
  {
    const next = recounted(edited(g("candles"), { part: "b", row: 8, to: 2000 }));
    is("an edited line that crosses twice loses its title", !/170/.test(title(next)), title(next));
    const far = recounted(edited(g("solar"), { part: "lo", row: 1, to: -4000 }));
    is("an edit that lets a second one lose money takes the title down", !/^Only/.test(title(far)), title(far));
  }
  is(
    "cells keep the totals a table's reader leaves out",
    all.jobs!.m.tables.some((t) => cellsOf(t, all.jobs!.m).body.some((r) => r[0] === "Total")),
  );

  /* From an answer that names the offer, and from one that copied the steps out as a plain list. */
  {
    const { graphOf, planOf } = await import("../lib/graphs/graph5"),
      blank = {
        finding: "",
        kind: "dots",
        measure: "",
        across: [],
        acrossName: "",
        rows: [],
        limit: { value: "", name: "", on: "" },
        note: { text: "", on: "", at: "" },
        tested: "",
      };
    for (const [k, { v }] of Object.entries(all)) {
      const { paper } = await planOf([...(v.file ? [csv(v.file, v.rows)] : []), file("report.md", v.report)]),
        o = (paper.offers ?? []).find((q) => q.form === "build"),
        d = graphOf(paper.m, paper, {
          ...blank,
          finding: v.title,
          title: v.title,
          measure: v.measure ?? "",
          rowIs: v.rowIs ?? "",
          rowsAre: v.rowsAre ?? "",
          strong: v.strong ?? [],
          file: { table: "", form: o?.id ?? "", x: "", y: [], by: "" },
        }),
        q = d.show === "none" ? null : d[d.show];
      is(
        `${k}: arrives as a real answer does`,
        q?.recipe.form === "build" && title(q) === v.title,
        `${d.show} ${q ? `${q.recipe.form} ${title(q)}` : JSON.stringify(d.misses)}`,
      );
    }
    const v = all.trip!.v,
      { paper } = await planOf([csv(v.file, v.rows), file("report.md", v.report)]),
      d = graphOf(paper.m, paper, {
        ...blank,
        finding: v.title,
        title: v.title,
        measure: "Effect on profit, \u00a3",
        rowIs: "change",
        rowsAre: "changes",
        strong: ["Fewer coaches sold"],
        rows: v.rows.slice(1).map((r) => ({ name: String(r[0]), values: [String(r[1])] })),
        file: { table: "", form: "", x: "", y: [], by: "" },
      }),
      q = d.show === "none" ? null : d[d.show];
    is("steps copied as a plain list are drawn between their two totals", q?.recipe.form === "build", q?.recipe.form);
  }
});
