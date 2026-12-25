import { test } from "@playwright/test";
import { formOf } from "../lib/graphs/forms/all";
import { sayWhen, sideSaid, whenIn } from "../lib/graphs/forms/events-read";
import { spansIn } from "../lib/graphs/forms/events";
import { besideNames, figure } from "../components/graphs/draw/figure";
import { layout, type Checked } from "../components/graphs/draw";
import { fill } from "../components/graphs/draw/text";
import { Graph } from "../components/graphs/draw/scene";
import * as Z from "./fixtures/graphs/cases/zd-events";
import { type Cell, type Set1 } from "./fixtures/graphs/cases/zd-ranked";
import { drawn, keeps, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

/** The form `events`: dated things on a line true to scale, in every way a file writes a date, and the tables whose dates are something else. */
test("the events form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  const form = formOf("events")!,
    title = (g: Checked | null) => (g ? fill(g.recipe.title, g.recipe) : ""),
    G = (g: Checked) => new Graph(g.recipe, g.data!),
    make = async (d: Set1, told: { title: string; strong?: string[] }) => drawn("events", await material(...d), told),
    facts = (g: Checked | null) => (g ? form.facts(G(g)) : []),
    t = (g: Checked, k: string): number => {
      const n = g.data!.cols.find((c) => c.name === "name")!,
        i = n.v!.findIndex((v) => n.levels![v!]!.includes(k));
      return G(g).val("t")[i]!;
    };
  const all: Record<string, Checked> = {};
  /** Names of the things are no part of the forty words, and a date has no unit to be three tenths more. */
  const kept = (n: string, g: Checked | null, spare: string[] = []) => {
    if (g) all[n] = g;
    keeps(n, g, { spare: ["words", ...spare] });
    if (g)
      for (const w of [340, 720]) {
        const h = figure(g, [w], { id: "v" })
          .html.replace(/<ul>[\s\S]*?<\/ul>/g, " ")
          .replace(/<div class="gx-sr">[\s\S]*$/, " ")
          .replace(/ aria-label="[^"]*"/g, "");
        is(`${n}: forty words beside the names at ${w}`, besideNames(h) <= 40, `${besideNames(h)}: ${seen(g, w)}`);
      }
  };

  /* dates */
  const reads: [string, number, string][] = [
    ["1915", 1915, "year"],
    ["c. 1450", 1450, "about"],
    ["circa 1450", 1450, "about"],
    ["1450?", 1450, "about"],
    ["44 BC", -43, "year"],
    ["44 B.C.E.", -43, "year"],
    ["AD 79", 79, "year"],
    ["79 AD", 79, "year"],
    ["1450s", 1455, "decade"],
  ];
  for (const [s, v, g] of reads) {
    const w = whenIn(s);
    is(`"${s}" is read`, !!w && Math.abs(w.t - v) < 1e-6 && w.grain === g, JSON.stringify(w));
  }
  is(
    "centuries and their parts are in order",
    (["early", "mid", "late"] as const)
      .map((p) => whenIn(`${p} 14th century`)!.t)
      .every((v, i, a) => v > 1300 && v < 1401 && (!i || v > a[i - 1]!)) &&
      whenIn("2nd century BC")!.t < -99 &&
      whenIn("2nd century BC")!.t > -200,
  );
  is(
    "a day, a month and a day the American way",
    Math.abs(whenIn("4 May 1851")!.t - whenIn("May 4, 1851")!.t) < 1e-9 &&
      whenIn("March 1539")!.grain === "month" &&
      Math.floor(whenIn("March 1539")!.t) === 1539,
  );
  is(
    "what isn't a date isn't read",
    ["undated", "43", "12.5", "3000", "Act 1915", "", "n/a"].every((s) => whenIn(s) === null),
    ["undated", "43", "12.5", "3000", "Act 1915", "", "n/a"].filter((s) => whenIn(s)).join(),
  );
  is(
    "a date goes back to the words it came as",
    ["1915", "4 May 1851", "14th century", "1450s", "44 BC", "c. 1450"].every((s) => {
      const w = whenIn(s)!;
      return sayWhen(w.t, w.grain, { eras: false }) === s;
    }),
    ["1915", "4 May 1851", "14th century", "1450s", "44 BC", "c. 1450"]
      .map((s) => {
        const w = whenIn(s)!;
        return sayWhen(w.t, w.grain, { eras: false });
      })
      .join(" | "),
  );
  is(
    "the two sides are named in words",
    sideSaid("More", "protection_for_tenants") === "more protection" &&
      sideSaid("No", "Reached orbit") === "not reached orbit" &&
      sideSaid("Worker", "For") === "Worker",
  );
  is(
    "a title's years make a stretch",
    JSON.stringify(spansIn("Every Act since 2004")) === JSON.stringify([[2004, null]]) &&
      spansIn("after 1996")[0]![0] === 1997 &&
      spansIn("from 1980 to 1996")[0]!.map(Math.floor).join() === "1980,1996" &&
      !spansIn("since 20 people came").length,
  );

  const ve = await make(Z.vesuvius(), { title: "393 years passed between Pompeii and the next big eruption", strong: ["Pompeii eruption"] });
  kept("vesuvius", ve);
  if (ve) {
    is(
      "vesuvius: no year nought between BC and AD",
      t(ve, "Rome") === -216 && facts(ve).some((f) => /^gap/.test(f.key!) && f.value === 295),
      facts(ve)
        .filter((f) => /gap/.test(f.key!))
        .map((f) => f.value)
        .join(),
    );
    is(
      "vesuvius: about, BC and AD are said",
      ["c. 1780 BC", "217 BC", "AD 79", "1944"].every((w) => seen(ve).includes(w)),
      seen(ve),
    );
    is("vesuvius: the gap is on the line and said", /393 years/.test(seen(ve).replace(title(ve), "")), seen(ve));
  }
  const ab = await make(Z.abbey(), { title: "The tower came a century and a half after the west front", strong: ["Tower"] });
  kept("abbey", ab);
  if (ab) {
    is(
      "abbey: one without a date is said to be left out",
      /Cloister glass/.test(JSON.stringify(ab.recipe.notes ?? ab.recipe)),
      JSON.stringify(ab.recipe.notes),
    );
    is(
      "abbey: each date as finely as it is known",
      ["late 12th century", "12th century"].some((w) => seen(ab).includes(w)) && seen(ab).includes("1450s") && seen(ab).includes("Mar 1539"),
      seen(ab),
    );
  }
  const st = await make(Z.strikes(), { title: "No strike came for 131 days in the middle of winter" });
  kept("strikes", st);
  if (st)
    is(
      "strikes: days are counted in one winter",
      facts(st).some((f) => /^gap/.test(f.key!) && f.value === 131) && /131 days/.test(seen(st).replace(title(st), "")),
      facts(st)
        .filter((f) => /gap/.test(f.key!))
        .map((f) => f.value)
        .join(),
    );
  const ro = await make(Z.rockets(), { title: "After three failures, four launches in a row reached orbit" });
  kept("rockets", ro);
  if (ro) {
    const lv = ro.data!.cols.find((c) => c.name === "side")!;
    is(
      "rockets: the launches that failed stand on one side and the rest on the other",
      lv.levels!.length === 2 && lv.v!.join("") === "0001111",
      lv.v!.join(""),
    );
    is("rockets: both sides are named on the picture", /reached orbit/i.test(seen(ro).replace(title(ro), "")), seen(ro));
  }
  const vo = await make(Z.votes(), { title: "No reform for 35 years after 1832", strong: [] });
  kept("votes", vo);
  if (vo) is("votes: the longest gap isn't the title's", facts(vo).some((f) => f.value === 41) && title(vo).includes("35"), title(vo));
  const fl = await make(Z.floods(), { title: "Most floods came between 1840 and 1884, while the weir stood" });
  kept("floods", fl);
  if (fl) {
    const marks = layout(fl, 720, { id: "f" }).hits.x.length;
    is("floods: every one of 84 has its dot", marks === 84, marks);
  }
  const la = await make(Z.law(), { title: "Every ruling since 2002 went for the worker", strong: ["Worker"] });
  kept("law", la);
  if (la) is("law: the employer's side is said to be empty", /none since 2002/i.test(seen(la)), seen(la));
  const tr = await make(Z.trams(), { title: "Four of the eleven events fell in 1914" });
  kept("trams", tr);
  if (tr) {
    const L = layout(tr, 720, { id: "t" }),
      at = L.hits.x.map((x, i) => [x, L.hits.y[i]!, L.hits.shade[i]!] as const),
      dark = at.filter((q) => q[2] === "strong");
    is("trams: the four of 1914 are the dark ones", dark.length === 4, dark.length);
    is("trams: down stands on the left of up", tr.data!.cols.find((c) => c.name === "side")!.levels!.join() === "Down,Up");
    {
      const xs = dark.map((q) => q[0]).sort((a, b) => a - b);
      is(
        "trams: the four of one year stand side by side, and none lies on another, whichever side of the line it is on",
        new Set(xs.map((x) => Math.round(x))).size === 4 && xs.slice(1).every((x, i) => x - xs[i]! > 8),
        xs.join(),
      );
    }
  }
  for (const [w, ok] of [
    ["Every ruling since 1978 went for the worker", 0],
    ["Four rulings in a row have gone for the worker", 1],
    ["6 of 9 rulings went for the worker", 1],
    ["7 of 9 rulings went for the worker", 0],
    ["No ruling went for the employer after 1991", 1],
    ["The employer won both rulings before 1970", 1],
  ] as [string, number][]) {
    const g = await make(Z.law(), { title: w });
    is(`law: "${w}" ${ok ? "stands" : "gives way"}`, !!g && (title(g) === w) === !!ok, title(g));
  }

  /* dates that are something else */
  const R = (n: number, f: (i: number) => Cell[]) => Array.from({ length: n }, (_, i) => f(i)),
    none: Record<string, [Cell[][], string]> = {
      weather: [
        [["date", "sky", "temp"], ...R(30, (i) => [`2024-06-${String(i + 1).padStart(2, "0")}`, ["clear", "cloud", "rain"][i % 3]!, 12 + (i % 9)])],
        "June 2024 was mild. The warmest was 5 June.",
      ],
      series: [[["Year", "Visitors"], ...R(12, (i) => [2010 + i, 400 + i * 31])], "Visitors rose every year from 2010 to 2021."],
      plan: [
        [["Task", "Start", "End"], ...R(8, (i) => [`Task ${"ABCDEFGH"[i]}`, `2024-0${i + 1}-01`, `2024-0${i + 1}-20`])],
        "The timeline of the project from January 2024 to August 2024.",
      ],
      jobs: [
        [
          ["Post", "From", "To"],
          ["Clerk", 1901, 1910],
          ["Mayor", 1911, 1920],
          ["Judge", 1921, 1935],
          ["Guard", 1936, 1950],
        ],
        "A timeline of posts from 1901 to 1950.",
      ],
      papers: [
        [
          ["Author", "Year", "n"],
          ["Smith et al", 2009, 40],
          ["Jones and Lee", 2012, 52],
          ["Khan et al", 2015, 31],
          ["Diaz et al", 2016, 88],
          ["Moss and Orr", 2020, 60],
        ],
        "Papers from 2009 to 2020 on sleep.",
      ],
      staff: [
        [
          ["Name", "Joined", "Salary", "Age", "Hours"],
          ...R(12, (i) => [`Person ${"ABCDEFGHIJKL"[i]}`, 2001 + ((i * 7) % 20), 20000 + i * 900, 24 + i, 35]),
        ],
        "Pay rose with age.",
      ],
      sales: [
        [["Order", "Date", "Item", "Pounds"], ...R(40, (i) => [i + 1, `${String((i % 28) + 1).padStart(2, "0")}/03/2024`, `Item ${i % 17}`, 4 + i])],
        "Sales in March 2024 came to a lot.",
      ],
      marks: [
        [["Student", "Handed in", "Mark"], ...R(20, (i) => [`Student ${i + 1}`, `${(i % 20) + 1} May 2024`, 40 + i])],
        "Those who handed in late did worse.",
      ],
      sizes: [
        [["Name", "Length"], ...R(8, (i) => [`Bridge ${"ABCDEFGH"[i]}`, 1200 + i * 90])],
        "Bridge H is the longest at 1830 m. A timeline isn't given.",
      ],
    };
  for (const [n, [rows, text]] of Object.entries(none)) {
    const m = await material(`${n}.csv`, rows, `# A study\n\n${text}`);
    is(
      `${n}: no line of events`,
      m.tables.every((q) => !form.offers(q, m).length),
      JSON.stringify(m.tables.flatMap((q) => form.offers(q, m)).map((o) => o.says)),
    );
  }
});
