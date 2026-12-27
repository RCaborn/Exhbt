import { test } from "@playwright/test";
import { figure } from "../components/graphs/draw/figure";
import { drawn, got, keeps, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { LIST } from "../lib/graphs/forms/all";
import { paperOf } from "../lib/graphs/paper";
import { type Copied } from "../lib/graphs/plan";
import { is } from "./graphs";
import { type Checked } from "../components/graphs/draw";
import { Graph } from "../components/graphs/draw/scene";

/** Three to twelve small pictures on the same scales: runs, steps and clouds. All of these tables are made up. */
test("the panels form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  let seed = 23;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    wob = (a: number) => (rnd() - 0.5) * 2 * a,
    F = LIST.find((f) => f.id === "panels")!;
  const cell = (s: string | number) => {
    const t = String(s),
      n = t.replace(/[%£,]/g, "");
    return { v: Number(n), dp: (n.split(".")[1] ?? "").length, text: t };
  };
  const plan = (o: Partial<Copied> & { title: string; measure: string }, across: string[], rows: [string, ...(string | number)[]][]): Copied =>
    ({
      kind: "dots",
      rowIs: "",
      rowsAre: "",
      strong: [],
      across: across.map((name) => ({ name })),
      rows: rows.map(([name, ...v]) => ({ name, cells: v.map(cell) })),
      from: { kind: "typed" },
      ...o,
    }) as Copied;
  const from = (p: Copied, m: Awaited<ReturnType<typeof material>>): Checked | null => got(F.fromCopied!(p, paperOf(m).paper));
  const pics: Record<string, Checked> = {},
    keep = (id: string, g: Checked | null, o: Parameters<typeof keeps>[2] = {}) => {
      if (g) pics[id] = g;
      keeps(id, g, o);
    },
    says = (g: Checked | null) => (g ? F.speak(new Graph(g.recipe, g.data!)) : "");
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  {
    // Physics: five cups cooling, by the minute. The write-up gives where each ended.
    const C = [
        ["Bare", 0.09],
        ["Foil", 0.07],
        ["Card sleeve", 0.055],
        ["Wool", 0.04],
        ["Two cups", 0.03],
      ] as const,
      rows = C.flatMap(([c, k]) => Array.from({ length: 13 }, (_, i) => [c, i * 2.5, (21 + 64 * Math.exp(-k * i * 2.5) + wob(0.3)).toFixed(1)])),
      last = C.map(([c]) => [c, rows.filter((r) => r[0] === c).at(-1)![2]] as [string, string]);
    const m = await material(
        "cups.csv",
        [["Cup", "Time (min)", "Temperature (°C)"], ...rows],
        "# Cooling cups\n\nFive cups of water were left for half an hour.\n",
      ),
      g = from(
        plan(
          {
            title: `Two cups kept water at ${last[4]![1]} °C after half an hour`,
            measure: "Temperature after 30 minutes",
            unit: "°C",
            strong: ["Two cups"],
            rowIs: "cup",
            rowsAre: "cups",
          },
          [],
          last,
        ),
        m,
      );
    keep("cups", g, { edit: { part: "y", row: 64, to: 30 } });
    is("cups: each one's number is where it ended", g?.recipe.set?.stat === "last", JSON.stringify(g?.recipe.set));
    is("cups: every reading is there", g?.data?.rows === 65);
    is(
      "cups: numbers the file doesn't give back are left alone",
      from(
        plan(
          { title: "x", measure: "Temperature", unit: "°C" },
          [],
          last.map(([a], i) => [a, 40 + i * 3]),
        ),
        m,
      ) === null,
    );
  }
  {
    // Swimming: eight people's weekly times, with dates, a missed week and long names. Offered from the table alone.
    const N = ["Alexandria Montgomery", "Bo", "Christopher Ola", "Dee", "Ed", "Femi", "Gwen", "Harriet"],
      rows = N.flatMap((n, k) =>
        Array.from({ length: 10 }, (_, i) => [
          n,
          `${String(6 + ((i * 7) % 28)).padStart(2, "0")}/${String(1 + Math.floor((5 + i * 7) / 28)).padStart(2, "0")}/2025`,
          i === 4 && k === 2 ? "ill" : (75 - k - i * (k === 3 ? 1.6 : 0.4) + wob(1)).toFixed(1),
        ]),
      );
    const m = await material("lengths.csv", [["Swimmer", "Date", "100 m (s)"], ...rows], "# Swimming\n\nEight swimmers over ten weeks.\n"),
      g = drawn("panels", m, { title: "Dee took the most off their 100 m time", strong: ["Dee"], rowIs: "swimmer", rowsAre: "swimmers" });
    keep("lengths", g, { spare: ["edit"] /* the title gives no number */ });
    is("lengths: eight pictures", !!g && F.count(new Graph(g.recipe, g.data!), true).includes("8 swimmers"));
  }
  {
    // Tourism: a year of months for four towns in a wide sheet. The write-up picks two of the months.
    const T = ["Harbour", "Hilltop", "Spa", "Station"],
      wide = T.map((t, k) => [t, ...MONTHS.map((_, i) => (6 + 6 * Math.sin(((i - 3) / 12) * 6.283) * (k === 1 ? -0.6 : 1) + wob(0.8)).toFixed(1))]);
    const m = await material(
        "nights.csv",
        [["Town", ...MONTHS.map((x) => `${x.slice(0, 3)} (%)`)], ...wide],
        "# Hotel nights\n\nThe share of each town's year that falls in each month.\n",
      ),
      at = (k: number) => wide.map((r) => [r[0]!, r[k + 1]!] as const),
      p = plan(
        {
          kind: "pairs",
          title: "Hilltop is the only town busier in January than July",
          measure: "Share of the year's nights in January and July",
          unit: "%",
          rowIs: "town",
          rowsAre: "towns",
        },
        ["January", "July"],
        at(0).map(([t, v], i) => [t, v, at(6)[i]![1]]),
      ),
      g = from(p, m);
    keep("nights", g, { spare: ["edit"] });
    is("nights: the months stand in a year", JSON.stringify(g?.recipe.set?.picks) === "[0,6]", JSON.stringify(g?.recipe.set));
    is("nights: called as the write-up calls them", says(g).includes("January: Harbour"), says(g));
  }
  {
    // Medicine: peaks for six people, with gaps, and one never measured at the start.
    const rows = Array.from({ length: 6 }, (_, k) =>
        Array.from({ length: 9 }, (_, i) => [
          `P${k + 1}`,
          i * 30,
          k === 5 && i === 0 ? "n/a" : k === 2 && i === 4 ? "" : (5 + (6 - k) * Math.exp(-(((i * 30 - 60) / 55) ** 2)) + wob(0.2)).toFixed(1),
        ]),
      ).flat(),
      top = (k: number) => Math.max(...rows.filter((r) => r[0] === `P${k + 1}` && r[2] && r[2] !== "n/a").map((r) => Number(r[2]))).toFixed(1);
    const m = await material(
        "glucose.csv",
        [["Person", "Minutes after drink", "Glucose mmol/L"], ...rows],
        "# Glucose\n\nSix people drank the same drink.\n",
      ),
      g = from(
        plan(
          { title: `Glucose peaked at ${top(0)} mmol/L in P1 and lower in the rest`, measure: "Peak glucose", unit: "mmol/L", strong: ["P1"] },
          [],
          Array.from({ length: 6 }, (_, k) => [`P${k + 1}`, top(k)]),
        ),
        m,
      );
    keep("glucose", g, { edit: { part: "y", row: 2, to: 16 } });
    is("glucose: its highest", g?.recipe.set?.stat === "max");
  }
  {
    // Economics: nine regions over eight years, copied from a report with no file. Too many lines for one picture.
    const R = ["North East", "North West", "Yorkshire", "East Midlands", "West Midlands", "East", "London", "South East", "South West"],
      Y = Array.from({ length: 8 }, (_, i) => 2016 + i),
      rows = R.map((r, k) => [r, ...Y.map((_, i) => (100 + i * (k === 6 ? 7 : 2 + k * 0.2) + wob(1)).toFixed(0))] as [string, ...string[]]);
    const m = await material(
        "notes.csv",
        [
          ["Source", "Used"],
          ["ONS", "yes"],
          ["Nomis", "no"],
        ],
        "# Rents\n\nRents by region, 2016 as 100.\n",
      ),
      p = plan(
        {
          kind: "lines",
          title: `Rents rose in every region, to ${rows[6]!.at(-1)} in one of them by 2023`,
          measure: "Rent, 2016 = 100",
          rowIs: "region",
          rowsAre: "regions",
          acrossName: "Year",
          from: { kind: "typed", file: "report.md" },
        },
        Y.map(String),
        rows,
      );
    p.across.forEach((a, i) => {
      a.at = Y[i]!;
    });
    const g = from(p, m);
    keep("rents", g, { edit: { part: "y", row: 55, to: 170 } });
    is("rents: five lines are left to one picture", from({ ...p, rows: p.rows.slice(0, 5) }, m) === null);
    is(
      "rents: a title about London alone is left to one picture",
      from({ ...p, title: `London rents reached ${rows[6]!.at(-1)} by 2023`, strong: ["London"] }, m) === null,
    );
    is("rents: with no title that stands, the rows are left as they are", from({ ...p, title: "" }, m) === null);
    is(
      "rents: a title that counts the readings past a limit is left to a whole",
      from({ ...p, title: "Half the rents passed the cap", limit: { v: 110, name: "Cap", on: "values" } as never }, m) === null,
    );
    const mon = "Sep Oct Nov Dec Jan Feb Mar Apr".split(" "),
      { across: _a, rows: _r, ...rest } = p,
      q = plan(
        {
          ...rest,
          title: `Rents rose in every region, to ${rows[6]!.at(-1)} in one of them`,
          acrossName: "Month",
          acrossUnit: "month",
          limit: { v: 100.5, name: "Cap", on: "values" } as never,
        },
        mon,
        rows,
      );
    q.across.forEach((a, i) => {
      a.at = 8 + i;
    });
    for (const r of q.rows) r.cells[3] = null;
    const h = from(q, m);
    keep("months", h);
    is(
      "months: the foot says months, and the cap keeps its decimal",
      /Sep/.test(seen(h!)) && !/\b15\b/.test(seen(h!)) && /100\.5/.test(seen(h!)),
      seen(h!),
    );
    is(
      "months: a line breaks at the month nobody has",
      !!h &&
        [...figure(h, [720], { id: "v" }).html.matchAll(/ d="(M[^"]*L[^"]*)"/g)].filter(
          (x) => x[1]!.split("M").length === 3 && x[1]!.split("L").length === 6,
        ).length >= 9,
    );
  }
  {
    // Engineering: four pumps run on different days until they cut out, dates typed two ways, a reading logged twice.
    const long = [150, 135, 90, 80],
      rows: string[][] = [];
    long.forEach((n, k) => {
      for (let i = 0; i <= n; i += 5) {
        const at = new Date(Date.UTC(2025, 2, 3 + k * 2, 9 + k, i)),
          hm = at.toISOString().slice(11, 16),
          day = k === 2 ? `0${3 + k * 2}/03/25` : at.toISOString().slice(0, 10);
        rows.push([
          String(k + 1),
          `${day} ${hm}`,
          i === n ? "cut out" : (22 + i * (k > 1 ? 0.55 : 0.32) + wob(0.8)).toFixed(1),
          k > 1 ? "covered" : "open",
        ]);
        if (k === 1 && i === 20) rows.push([...rows.at(-1)!]);
      }
    });
    const m = await material(
        "pumps.csv",
        [["pump", "logged", "motor temp", "case"], ...rows],
        "# Pumps\n\nPumps 1 and 2 ran in the open for 150 and 135 minutes. Covered, they ran for 90 and 80.\n",
      ),
      g = from(
        plan(
          {
            title: "Covered pumps cut out before two hours, open ones after",
            measure: "Running time",
            unit: "min",
            rowIs: "pump",
            rowsAre: "pumps",
            limit: { v: 120, text: "120", name: "Two hours", on: "values" },
          } as never,
          [],
          long.map((n, k) => [`Pump ${k + 1}, ${k > 1 ? "covered" : "open"}`, n]),
        ),
        m,
      );
    keep("pumps", g, { spare: ["edit"] });
    is("pumps: a run lasts until it cut out", says(g).includes("Pump 1, open, 150 min") && g?.recipe.set?.lineOn === "x", says(g));
  }
  {
    // Soil science: moisture at many depths in five plots, several at each depth, so nothing joins them.
    const rows = ["A", "B", "C", "D", "E"].flatMap((p, k) =>
        Array.from({ length: 24 }, (_, i) => [p, 10 * (1 + (i % 6)), (12 + k * 3 + (i % 6) * 1.5 + wob(4)).toFixed(1)]),
      ),
      m = await material("cores.csv", [["Plot", "Depth (cm)", "Moisture (%)"], ...rows], "# Cores\n\nFive plots were cored.\n"),
      g = drawn("panels", m, { title: "Plot E held the most water at every depth", strong: ["E"], rowIs: "plot", rowsAre: "plots" });
    keep("cores", g, { spare: ["edit"] });
    is("cores: dots with no line between them", g?.recipe.set?.as === "cloud");
  }
  {
    // Nothing of this kind.
    const m = await material(
      "menu.csv",
      [
        ["Dish", "Course", "Price", "Calories"],
        ...Array.from({ length: 24 }, (_, i) => [`Dish ${i}`, ["Starter", "Main", "Side", "Pudding"][i % 4], 4 + i * 0.5, 200 + i * 31]),
      ],
      "# Menu\n\nTwenty four dishes.\n",
    );
    is("menu: prices are no run", F.offers(m.tables[0]!, m).length === 0);
    const poll = await material(
      "poll.csv",
      [
        ["Reply", "Handed in", "Age group", "Score"],
        ...Array.from({ length: 80 }, (_, i) => [
          i + 1,
          `2025-05-${String(1 + (i % 28)).padStart(2, "0")}`,
          ["Under 20", "20 to 39", "40 to 59", "60 and over"][i % 4],
          Math.floor(rnd() * 100),
        ]),
      ],
      "# Poll\n\nEighty replies.\n",
    );
    is(
      "poll: replies in the order they came are no run",
      F.offers(poll.tables[0]!, poll).length === 0,
      JSON.stringify(F.offers(poll.tables[0]!, poll)),
    );
    const few = await material(
      "few.csv",
      [["Site", "Week", "Count"], ...["A", "B", "C", "D"].flatMap((s) => [1, 2].map((w) => [s, w, w * 3]))],
      "# Few\n\nTwo weeks.\n",
    );
    is("few: two weeks are no run", F.offers(few.tables[0]!, few).length === 0);
  }
});
