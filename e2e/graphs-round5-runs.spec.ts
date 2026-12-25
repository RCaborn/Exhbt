import { test } from "@playwright/test";
import { behind } from "../lib/graphs/behind";
import { layout } from "../components/graphs/draw";
import { fill } from "../components/graphs/draw/text";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { type Paper } from "../lib/graphs/paper";
import { type Copied, type Drawn } from "../lib/graphs/plan";
import { type InFile } from "../lib/graphs/read";
import { against, runOf, testedOf, type Run } from "../lib/graphs/runs";
import { copied } from "../lib/graphs/copied";
import { book, type Put } from "./fixtures/graphs/cases/book";
import { is } from "./graphs";
import { rng, type Rng } from "./fixtures/graphs/cases/round5-random";

test("the whole run is drawn where two of its points were copied, and nothing is drawn by luck", async () => {
  test.setTimeout(180_000);
  /**
   * Two points of a run were copied and the file holds the whole run. Each file is made up here, laid out one of the ways
   * students lay theirs out, and none is like a project the engine has been tried on. Then what must never be a run.
   * ROUNDS=2000 runs the long version.
   */
  const ROUNDS = Number(process.env.ROUNDS ?? 120),
    enc = new TextEncoder(),
    T = (name: string, text: string): InFile => ({ name, bytes: enc.encode(text) }),
    gauss = (r: Rng) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()),
    sum = (v: number[]) => v.reduce((a, b) => a + b, 0),
    mean = (v: number[]) => sum(v) / v.length,
    int = (r: Rng, a: number, b: number) => a + Math.floor(r() * (b - a + 1)),
    csv = (rows: (string | number | null)[][], by = ",") =>
      `${rows.map((l) => l.map((c) => (c === null ? "" : String(c).includes(by) ? `"${c}"` : c)).join(by)).join("\n")}\n`;
  const report = (words: string): InFile => T("report.md", `# Report\n\n${words}\n`),
    /** The write-up gives the copied numbers in a small table of its own. */ told = (words: string, g: Give): InFile => {
      const head = g.kind === "dots" ? [g.rowIs || "", g.measure] : [g.rowIs || "", ...(g.across ?? [])];
      return report(
        `${words}\n\n${g.measure}:\n\n| ${head.join(" | ")} |\n|${head.map(() => "---").join("|")}|\n${g.rows.map(([n, v]) => `| ${n} | ${v.join(" | ")} |`).join("\n")}`,
      );
    },
    M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    dec = (v: number, dp: number) => v.toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp });
  type Give = {
    kind: "pairs" | "lines" | "dots";
    measure: string;
    rows: [string, string[]][];
    across?: string[];
    acrossName?: string;
    rowIs?: string;
    rowsAre?: string;
    title: string;
    note?: { text: string; on: string; at?: string };
    strong?: string[];
    tested?: string;
  };
  const answer = (g: Give) => ({
    finding: "",
    kind: g.kind,
    measure: g.measure,
    across: g.across ?? [],
    acrossName: g.acrossName ?? "",
    rows: g.rows.map(([name, values]) => ({ name, values })),
    rowIs: g.rowIs ?? "",
    rowsAre: g.rowsAre ?? "",
    strong: g.strong ?? [],
    limit: { value: "", name: "", on: "" },
    title: g.title,
    note: { text: g.note?.text ?? "", on: g.note?.on ?? "", at: g.note?.at ?? "" },
    tested: g.tested ?? "",
    file: { table: "", form: "", x: "", y: [], by: "" },
  });
  const SEEN = { lines: Array.from({ length: 12 }, (_, i) => ({ line: i + 1, check: "", answer: "true", wrong: "", better: "" })) };
  type Seen = { d: Drawn; p: Copied | null; run: Run | null; why: string; paper: Paper };
  async function drawn(from: (InFile | string)[], g: Give, seen: unknown = SEEN): Promise<Seen> {
    const files = from.map((f) => (typeof f === "string" ? told(f, g) : f)),
      { paper } = await planOf(files);
    paper.looks = true;
    const a = answer(g),
      p = copied(a, paper).plan ?? null,
      d = graphOf(paper.m, paper, a, undefined, seen),
      b = p ? behind(p, paper.m) : null,
      q = p ? runOf(p, b, paper.m, paper) : { run: null, why: "no plan" };

    return { d, p, run: q.run, why: q.why, paper };
  }
  /** The run is drawn, with these steps and these numbers, and only the copied ones are marked. */
  async function runs(
    name: string,
    files: (InFile | string)[],
    g: Give,
    want: {
      steps: string[];
      lines: (number | null)[][];
      dp?: number;
      at?: number[];
      axis?: RegExp;
      says?: RegExp;
      /** So many readings stand behind the lines. */ over?: number;
    },
  ): Promise<Seen> {
    const s = await drawn(files, g),
      r = s.d.every?.recipe,
      why = [s.why, ...s.d.misses.map((m) => m.what)].filter(Boolean).join("; ");
    is(
      `${name}: drawn as a run${want.over ? " over its readings" : ""}`,
      !!s.run &&
        s.d.show === "every" &&
        (want.over ? r?.form === "cloud" && s.d.every!.data!.rows === want.over : r?.form === "time" && r.small === "run"),
      `${s.p?.kind ?? "no plan"}: ${why}`,
    );
    if (!s.run) return s;
    const p = s.run.p,
      got = p.across.map((a) => a.name),
      dp = want.dp ?? 0;
    is(`${name}: every step, in order`, got.join("|") === want.steps.join("|"), got.join("|"));
    if (want.at) is(`${name}: spaced as they were`, p.across.map((a) => a.at).join() === want.at.join(), p.across.map((a) => a.at).join());
    is(
      `${name}: the numbers`,
      p.rows.length === want.lines.length &&
        p.rows.every(
          (q, i) =>
            q.cells.length === want.lines[i]!.length &&
            q.cells.every((c, j) => {
              const w = want.lines[i]![j];
              return w === null || w === undefined ? c === null : c !== null && Math.abs(c.v - w) <= 0.5 * 10 ** -dp + 1e-9;
            }),
        ),
      p.rows.map((q) => `${q.name}: ${q.cells.map((c) => c?.text ?? "-").join(" ")}`).join(" / "),
    );
    const n = g.rows.flatMap((q) => q[1]).filter(Boolean).length;
    is(
      `${name}: the copied ones marked`,
      s.run.given.length === n &&
        (r?.steps?.length ?? 0) === n &&
        g.rows
          .flatMap((q) => q[1])
          .filter(Boolean)
          .every((t) => s.run!.given.some((c) => val(p.rows[c.i]!.cells[c.j]!.text) === val(t))),
      s.run.given.map((c) => p.rows[c.i]!.cells[c.j]?.text).join(", "),
    );
    if (want.axis) is(`${name}: the axis`, want.axis.test(`${p.acrossName ?? ""} ${p.acrossUnit ?? ""}`), `${p.acrossName} ${p.acrossUnit}`);
    is(
      `${name}: says what else is drawn`,
      /^The other \d+ [a-z ]+s are (?:worked out|read) from /.test(p.leftOut.find((l) => /^The other/.test(l)) ?? "") &&
        (!want.says || want.says.test(p.leftOut.join(" | "))),
      p.leftOut.join(" | "),
    );
    if (s.d.every)
      for (const w of [340, 720]) {
        const l = layout(s.d.every, w),
          seen = (l.svg.match(/>[^<>]+</g) ?? []).join(" ");
        is(
          `${name}: its copied numbers are printed at ${w}`,
          g.rows
            .flatMap((q) => q[1])
            .filter(Boolean)
            .every((t) => seen.split(/[<>]+/).some((w) => /\d/.test(w) && val(w) === val(t))),
          seen.slice(0, 400),
        );
        const other = p.rows
          .flatMap((q, i) => q.cells.flatMap((c, j) => (c && !s.run!.given.some((x) => x.i === i && x.j === j) ? [c.text] : [])))
          .filter((t) => /\d[.,]\d/.test(t) && !g.rows.some((q) => q[1].some((v) => val(v) === val(t))));
        is(
          `${name}: no number of its own is printed at ${w}`,
          !other.some((t) => seen.split(/[<>]+/).some((x) => x.trim().replace(/^[£$€]|\s*(?:cm|%|°C)$/g, "") === t)),
          other.join(" "),
        );
      }
    if (process.env.OUT && s.d.every) kept[name] = s.d.every;
    return s;
  }
  const kept: Record<string, unknown> = {},
    val = (t: string) => Number(t.replace(/[^\d.-]/g, ""));
  /** A run on the page: lines, or the averages of one over their readings. Where the engine drew something else, it logged why there is no run. */
  const isRun = (d: Drawn) =>
    d.show === "every" && (d.every?.recipe.small === "run" || (!!d.every?.recipe.steps?.length && !d.misses.some((m) => m.id === "run")));
  /** It stays as the write-up's own rows. */
  async function never(name: string, files: (InFile | string)[], g: Give, why?: RegExp): Promise<void> {
    const s = await drawn(files, g),
      said = [s.why, ...s.d.misses.map((m) => m.what)].filter(Boolean).join("; ");
    is(`${name}: no run`, !isRun(s.d), s.run?.p.rows.map((q) => q.cells.map((c) => c?.text ?? "-").join(" ")).join(" / "));
    if (why) is(`${name}: for that reason`, why.test(said), said);
  }

  /* ---------------- steps across the top ---------------- */

  {
    // Two rows of headings with the year joined over its months, a row of totals, a column for the year, and three desks to a branch.
    const r = rng(1),
      B = ["Millbrook", "Eastfield", "Harbour"],
      at = [8, 9, 10, 11, 0, 1, 2, 3, 4, 5, 6, 7],
      v = B.flatMap((b, k) =>
        ["Adult", "Junior", "Music"].map((d, j) => ({
          b,
          d,
          v: at.map((m) => Math.round((620 - 150 * k - 170 * j) * (1 + (m === 6 || m === 7 ? (j === 1 ? 0.9 : -0.35) : 0)) + 22 * gauss(r))),
        })),
      ),
      rows: Put[][] = [
        ["Loans by branch and desk"],
        [],
        ["Branch", "Desk", "2023", null, null, null, "2024", null, null, null, null, null, null, null, "All year"],
        [null, null, ...at.map((m) => M[m]!), null],
        ...v.map((q): Put[] => [q.b, q.d, ...q.v, sum(q.v)]),
        ["TOTAL", null, ...at.map((_, j) => sum(v.map((q) => q.v[j]!))), sum(v.flatMap((q) => q.v))],
      ],
      of = (b: string) => at.map((_, j) => sum(v.filter((q) => q.b === b).map((q) => q.v[j]!)));
    const g = (b: string): [string, string[]] => [b, [dec(of(b)[5]!, 0), dec(of(b)[10]!, 0)]];
    await runs(
      "loans by month, two rows of headings",
      [
        await book("loans.xlsx", [{ name: "Loans", rows, merged: ["C3:F3", "G3:N3", "O3:O4"] }]),
        "I added up the loans of every desk. The branches differ in July.",
      ],
      {
        kind: "pairs",
        measure: "Loans a month",
        across: ["February", "July"],
        rows: [g("Millbrook"), g("Harbour")],
        rowIs: "branch",
        rowsAre: "branches",
        title: "Loans at Millbrook and Harbour in February and July",
      },
      { steps: at.map((m) => M[m]!), lines: [of("Millbrook"), of("Harbour")] },
    );
  }
  {
    // A plain table of years, one row for each place, with a units row and one figure missing.
    const r = rng(2),
      P = ["Denmark", "Spain", "Poland", "Ireland", "Greece"],
      Y = [2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023],
      v = P.map((_, k) => Y.map((_1, j) => Math.round((41 - 6 * k + 2.7 * j + 1.4 * gauss(r)) * 10) / 10)),
      text = csv([["Country", ...Y], ["", ...Y.map(() => "%")], ...P.map((p, k) => [p, ...v[k]!.map((x, j) => (k === 1 && j === 4 ? ".." : x))])]);
    await runs(
      "years across, a cell as it stands",
      [T("recycling.csv", text), "Denmark and Spain recycled more in 2023 than in 2015."],
      {
        kind: "pairs",
        measure: "Waste recycled, %",
        across: ["2015", "2023"],
        rows: [
          ["Denmark", [dec(v[0]![0]!, 1), dec(v[0]![8]!, 1)]],
          ["Spain", [dec(v[1]![0]!, 1), dec(v[1]![8]!, 1)]],
        ],
        rowIs: "country",
        rowsAre: "countries",
        title: "Denmark and Spain both recycled more by 2023",
      },
      { steps: Y.map(String), lines: [v[0]!, v[1]!.map((x, j) => (j === 4 ? null : x))], dp: 1 },
    );
    // One row of it, copied as two dots named by their years.
    await runs(
      "one row of years, copied as two dots",
      [T("recycling.csv", text), "Denmark recycled more in 2023 than in 2015."],
      {
        kind: "dots",
        measure: "Waste recycled in Denmark, %",
        rows: [
          ["2015", [dec(v[0]![0]!, 1)]],
          ["2023", [dec(v[0]![8]!, 1)]],
        ],
        rowIs: "year",
        title: "Denmark recycled more in 2023 than in 2015",
      },
      { steps: Y.map(String), lines: [v[0]!], dp: 1 },
    );
  }
  {
    // A column for each week, a row for each plant, means of each feed; blank rows between the trays and a plant that died.
    const r = rng(3),
      F = ["No feed", "Seaweed feed"],
      W = Array.from({ length: 10 }, (_, i) => i + 1),
      v = Array.from({ length: 24 }, (_, i) => ({
        k: i % 2,
        v: W.map((w) => (i === 5 && w > 6 ? null : Math.round((4 + w * (1.6 + 0.9 * (i % 2)) + 0.9 * gauss(r)) * 10) / 10)),
      })),
      text = csv([
        ["Tomato heights in cm, measured on Sundays"],
        [],
        ["Plant", "Feed", ...W.map((w) => `Week ${w}`)],
        ...v.flatMap((q, i) => [[`P${i + 1}`, F[q.k]!, ...q.v], ...(i % 8 === 7 ? [[null]] : [])]),
      ]),
      of = (k: number) => W.map((_, j) => mean(v.filter((q) => q.k === k && q.v[j] !== null).map((q) => q.v[j]!)));
    const s = await runs(
      "weeks across, means of twelve plants",
      [T("tomatoes.csv", text), "The seaweed feed made a difference by week 10. One plant died in week 7."],
      {
        kind: "pairs",
        measure: "Mean height, cm",
        across: ["Week 1", "Week 10"],
        rows: F.map((f, k): [string, string[]] => [f, [dec(of(k)[0]!, 1), dec(of(k)[9]!, 1)]]),
        rowIs: "feed",
        rowsAre: "feeds",
        title: "Fed plants were taller than unfed ones by week 10",
      },
      { steps: W.map(String), lines: [of(0), of(1)], dp: 1, axis: /^Week/, says: /worked out from the file/, over: 236 },
    );
    void s;
  }
  {
    // Doses across, typed with their unit, unevenly spaced; survivors out of twenty as they stand.
    const D = [0, 5, 10, 20, 40, 80],
      v = [
        [20, 19, 19, 16, 9, 2],
        [20, 20, 18, 17, 13, 8],
      ],
      text = csv(
        [
          ["Species", ...D.map((d) => `${d} mg/L`), "Mean"],
          ["Daphnia", ...v[0]!, mean(v[0]!).toFixed(1)],
          ["Shrimp", ...v[1]!, mean(v[1]!).toFixed(1)],
        ],
        ";",
      );
    await runs(
      "doses across, with a mean column beside them",
      [T("survivors.csv", text), "Daphnia did worse than shrimp at 80 mg/L."],
      {
        kind: "pairs",
        measure: "Survivors out of 20",
        across: ["0 mg/L", "80 mg/L"],
        rows: [
          ["Daphnia", ["20", "2"]],
          ["Shrimp", ["20", "8"]],
        ],
        rowIs: "species",
        title: "Fewer survived at 80 mg/L than with none",
      },
      { steps: D.map(String), lines: v, at: D, axis: /mg\/L/ },
    );
  }

  /* ---------------- steps down the side ---------------- */

  {
    // A row for each date and a column for each pond, dates as a spreadsheet keeps them, a note under the table.
    const r = rng(5),
      d0 = 45355,
      days = Array.from({ length: 12 }, (_, i) => d0 + 7 * i),
      A = days.map((_, i) => Math.round((6.1 + 0.95 * i + 0.4 * gauss(r)) * 10) / 10),
      B = days.map((_, i) => Math.round((6.4 + 0.7 * i + 0.4 * gauss(r)) * 10) / 10),
      rows: Put[][] = [
        ["Date", "Top pond (°C)", "Mill pond (°C)"],
        ...days.map((d, i): Put[] => [{ v: d, f: "dd/mm/yyyy" }, A[i]!, B[i]!]),
        [],
        ["Taken at 9 am with the same probe"],
      ];
    await runs(
      "dates down, a column for each pond",
      [await book("ponds.xlsx", [{ name: "Sheet1", rows }]), "Both ponds warmed between 4 March and 20 May 2024."],
      {
        kind: "pairs",
        measure: "Water temperature, °C",
        across: ["4 March", "20 May"],
        rows: [
          ["Top pond", [dec(A[0]!, 1), dec(A[11]!, 1)]],
          ["Mill pond", [dec(B[0]!, 1), dec(B[11]!, 1)]],
        ],
        rowIs: "pond",
        rowsAre: "ponds",
        title: "Both ponds were warmer on 20 May than on 4 March",
      },
      {
        steps: ["4 Mar", "11 Mar", "18 Mar", "25 Mar", "1 Apr", "8 Apr", "15 Apr", "22 Apr", "29 Apr", "6 May", "13 May", "20 May"],
        lines: [A, B],
        dp: 1,
      },
    );
  }
  {
    // Hours down, unevenly spaced, and "at the start" and "after 24 hours" in the write-up.
    const H = [0, 1, 2, 4, 8, 24],
      C = [21.4, 17.9, 15.2, 11.8, 8.1, 4.6],
      O = [21.5, 19.8, 18.4, 16.6, 14.9, 13.2],
      text = csv([["Time (h)", "Covered", "Open", "Room"], ...H.map((h, i) => [h, C[i]!, O[i]!, 19 + (i % 3)])]);
    await runs(
      "hours down, the start and after 24 hours",
      [T("cooling.csv", text), "I weighed both trays at the start and after 24 hours, with readings in between."],
      {
        kind: "pairs",
        measure: "Moisture, %",
        across: ["At the start", "After 24 hours"],
        rows: [
          ["Covered", ["21.4", "4.6"]],
          ["Open", ["21.5", "13.2"]],
        ],
        rowIs: "tray",
        rowsAre: "trays",
        title: "The covered tray was drier than the open one after 24 hours",
      },
      { steps: H.map(String), lines: [C, O], dp: 1, at: H, axis: /h$/ },
    );
    // The hours down the side of the copied table too.
    await runs(
      "the same, copied with the hours as its rows",
      [T("cooling.csv", text), "I weighed both trays at the start and after 24 hours, with readings in between."],
      {
        kind: "pairs",
        measure: "Moisture, %",
        across: ["Covered", "Open"],
        rows: [
          ["0", ["21.4", "21.5"]],
          ["24", ["4.6", "13.2"]],
        ],
        rowIs: "hours",
        acrossName: "Tray",
        title: "The covered tray was drier than the open one after 24 hours",
      },
      { steps: H.map(String), lines: [C, O], dp: 1, at: H },
    );
  }
  {
    // Depth down the side, in a workbook with a title over it and a merged heading.
    const D = [0, 10, 20, 30, 40, 50, 60],
      v = [312, 287, 214, 151, 96, 44, 21],
      rows: Put[][] = [
        ["Light under the pier"],
        [],
        ["Depth (cm)", "Light (lux)", null],
        [null, "Noon", "4 pm"],
        ...D.map((d, i): Put[] => [d, v[i]!, Math.round(v[i]! * 0.41)]),
      ];
    await runs(
      "depths down, two of seven copied",
      [
        await book("light.xlsx", [{ name: "Readings", rows, merged: ["A3:A4", "B3:C3"] }]),
        "At noon there were 312 lux at the top and 21 lux 60 cm down.",
      ],
      {
        kind: "dots",
        measure: "Light at noon, lux",
        rows: [
          ["0 cm", ["312"]],
          ["60 cm", ["21"]],
        ],
        rowIs: "depth",
        title: "Little light reached 60 cm down",
      },
      { steps: D.map(String), lines: [v], axis: /cm/ },
    );
  }

  {
    // The second look says the title is wrong. With nothing better the run is named by code, for all of what is drawn; with something better it goes under that.
    const A = [812, 790, 845, 901, 960, 1044, 1190, 1236, 1002, 911, 860, 1103],
      B = [404, 398, 421, 433, 460, 512, 655, 610, 488, 450, 432, 420],
      file = T(
        "sales.csv",
        csv([
          ["Shop", ...M],
          ["High Street", ...A],
          ["Station", ...B],
        ]),
      ),
      g: Give = {
        kind: "pairs",
        measure: "Pairs of shoes sold",
        across: ["January", "August"],
        rows: [
          ["High Street", ["812", "1236"]],
          ["Station", ["404", "610"]],
        ],
        rowIs: "shop",
        rowsAre: "shops",
        title: "Both shops sold fewer in August than in January",
      },
      look = (better: string) => ({ lines: SEEN.lines.map((l, i) => (i ? l : { ...l, answer: "false", wrong: "fewer", better })) });
    const a = await drawn([file, "I counted the pairs sold in each shop."], g, look("")),
      b = await drawn([file, "I counted the pairs sold in each shop."], g, look("Both shops sold more in August than in January")),
      c = await drawn([file, "I counted the pairs sold in each shop."], g, look("Sales peaked in August at both shops")),
      t = (s: Seen) =>
        s.d.show === "every"
          ? `${fill(s.d.every!.recipe.title, s.d.every!.recipe)} / ${s.d.every!.recipe.origin}`
          : `no run: ${s.d.misses.map((m) => m.what).join("; ")}`;
    is("a title that was refused: code names the whole run", t(a) === "High Street ended at 1,103 and Station at 420 / code", t(a));
    is("a title put right by the second look", t(b) === "Both shops sold more in August than in January / ai", t(b));
    is("a title put right for the two months, and false over the twelve", /^no run/.test(t(c)), t(c));
  }

  /* ---------------- quarters, terms, half terms and distances ---------------- */

  {
    const r = rng(61),
      Q = ["2022 Q1", "2022 Q2", "2022 Q3", "2022 Q4", "2023 Q1", "2023 Q2", "2023 Q3", "2023 Q4"],
      v = ["Van", "Bike"].map((_, k) => Q.map((_1, j) => Math.round(410 - 120 * k + (k ? 19 : -11) * j + 9 * gauss(r))));
    await runs(
      "quarters across",
      [
        T(
          "deliveries.csv",
          csv([
            ["Sent by", ...Q],
            ["Van", ...v[0]!],
            ["Bike", ...v[1]!],
          ]),
        ),
        "I looked at the first and the last quarter.",
      ],
      {
        kind: "pairs",
        measure: "Parcels sent",
        across: ["2022 Q1", "2023 Q4"],
        rows: [
          ["Van", [String(v[0]![0]), String(v[0]![7])]],
          ["Bike", [String(v[1]![0]), String(v[1]![7])]],
        ],
        rowIs: "way",
        title: "Fewer parcels by van and more by bike at the end of 2023 than at the start of 2022",
      },
      { steps: Q, lines: v },
    );
    await runs(
      "quarters down, named the other way round",
      [
        T("deliveries.csv", csv([["Quarter", "Van", "Bike"], ...Q.map((q, j) => [q.split(" ").reverse().join(" "), v[0]![j]!, v[1]![j]!])])),
        "I looked at the first and the last quarter.",
      ],
      {
        kind: "pairs",
        measure: "Parcels sent",
        across: ["Q1 2022", "Q4 2023"],
        rows: [
          ["Van", [String(v[0]![0]), String(v[0]![7])]],
          ["Bike", [String(v[1]![0]), String(v[1]![7])]],
        ],
        rowIs: "way",
        title: "Fewer parcels by van and more by bike in Q4 2023 than in Q1 2022",
      },
      { steps: Q, lines: v },
    );
  }
  {
    const r = rng(62),
      H = ["Autumn 1", "Autumn 2", "Spring 1", "Spring 2", "Summer 1", "Summer 2"],
      G = ["Year 7", "Year 10"],
      v = G.map((_, k) => H.map((_1, j) => Math.round((95.5 - 2.6 * k - (0.5 + 0.5 * k) * j + 0.3 * gauss(r)) * 10) / 10));
    await runs(
      "half terms across",
      [T("attendance.csv", csv([["Year group", ...H], ...G.map((g, k) => [g, ...v[k]!])])), "Attendance fell over the year."],
      {
        kind: "pairs",
        measure: "Attendance, %",
        across: ["Autumn 1", "Summer 2"],
        rows: G.map((g, k): [string, string[]] => [g, [dec(v[k]![0]!, 1), dec(v[k]![5]!, 1)]]),
        rowIs: "year group",
        title: "Attendance fell in Year 7 and in Year 10 from Autumn 1 to Summer 2",
      },
      { steps: H, lines: v, dp: 1 },
    );
    const N = [1, 2, 3, 4, 5, 6],
      w = N.map((n) => Math.round(31 + 5.2 * n + 2 * gauss(r)));
    await runs(
      "terms down",
      [T("club.csv", csv([["Term", "Members"], ...N.map((n, j) => [`Term ${n}`, w[j]!])])), "The club grew."],
      {
        kind: "dots",
        measure: "Members",
        rows: [
          ["Term 1", [String(w[0])]],
          ["Term 6", [String(w[5])]],
        ],
        rowIs: "term",
        title: "The club had more members in term 6 than in term 1",
      },
      { steps: N.map(String), lines: [w] },
    );
  }
  {
    const r = rng(63),
      D = [0, 5, 10, 20, 40, 80, 160],
      P = ["Hedge", "Fence"],
      v = P.map((_, k) => D.map((d) => Math.round((71 - (4 + 3 * (1 - k)) * Math.log2(1 + d / 5) + 0.4 * gauss(r)) * 10) / 10));
    await runs(
      "distances across",
      [
        T("noise.csv", csv([["Barrier", ...D.map((d) => `${d} m`)], ...P.map((p, k) => [p, ...v[k]!])])),
        "I read the noise behind a hedge and behind a fence.",
      ],
      {
        kind: "pairs",
        measure: "Noise, dB",
        across: ["0 m", "160 m"],
        rows: P.map((p, k): [string, string[]] => [p, [dec(v[k]![0]!, 1), dec(v[k]![6]!, 1)]]),
        rowIs: "barrier",
        title: "Quieter behind the hedge than behind the fence at 160 m",
      },
      { steps: D.map(String), lines: v, dp: 1, at: D },
    );
    await runs(
      "distances down",
      [
        T("noise.csv", csv([["Distance (m)", ...P], ...D.map((d, j) => [d, v[0]![j]!, v[1]![j]!])])),
        "I read the noise behind a hedge and behind a fence.",
      ],
      {
        kind: "pairs",
        measure: "Noise, dB",
        across: ["0 m", "160 m"],
        rows: P.map((p, k): [string, string[]] => [p, [dec(v[k]![0]!, 1), dec(v[k]![6]!, 1)]]),
        rowIs: "barrier",
        title: "Quieter behind the hedge than behind the fence at 160 m",
      },
      { steps: D.map(String), lines: v, dp: 1, at: D, axis: /^Distance.* m$/ },
    );
    const L = [1, 2, 3, 4, 5, 6, 7, 8],
      t = L.map((n) => Math.round((82 - 3.1 * Math.sqrt(n) + 0.9 * gauss(r)) * 10) / 10);
    await runs(
      "laps, a numbered step",
      [T("karts.csv", csv([["Lap", "Time (s)"], ...L.map((n, j) => [n, t[j]!])])), "Lap 8 was quicker than lap 1."],
      {
        kind: "dots",
        measure: "Lap time, s",
        rows: [
          ["Lap 1", [dec(t[0]!, 1)]],
          ["Lap 8", [dec(t[7]!, 1)]],
        ],
        rowIs: "lap",
        title: "Lap 8 was quicker than lap 1",
      },
      { steps: L.map(String), lines: [t], dp: 1 },
    );
  }

  {
    const r = rng(64),
      S1 = ["Autumn 2021", "Spring 2022", "Summer 2022", "Autumn 2022", "Spring 2023", "Summer 2023"],
      v = ["Chess", "Drama"].map((_, k) => S1.map((_1, j) => Math.round(14 + 9 * k + (3 - 2 * k) * j + 1.2 * gauss(r))));
    await runs(
      "terms over two years",
      [
        T(
          "clubs.csv",
          csv([
            ["Club", ...S1],
            ["Chess", ...v[0]!],
            ["Drama", ...v[1]!],
          ]),
        ),
        "I counted who came.",
      ],
      {
        kind: "pairs",
        measure: "Members",
        across: ["Autumn 2021", "Summer 2023"],
        rows: [
          ["Chess", [String(v[0]![0]), String(v[0]![5])]],
          ["Drama", [String(v[1]![0]), String(v[1]![5])]],
        ],
        rowIs: "club",
        title: "Chess had more members in summer 2023 than in autumn 2021",
      },
      { steps: S1, lines: v },
    );
    const H = ["Autumn 1", "Autumn 2", "Spring 1", "Spring 2", "Summer 1", "Summer 2"],
      w = H.map((_, j) => Math.round(188 - 11 * j + 6 * gauss(r)));
    await runs(
      "half terms down, one line",
      [T("late.csv", csv([["Half term", "Late marks"], ...H.map((h, j) => [h, w[j]!])])), "Fewer were late by the end."],
      {
        kind: "dots",
        measure: "Late marks",
        rows: [
          ["Autumn term 1", [String(w[0])]],
          ["Summer term 2", [String(w[5])]],
        ],
        rowIs: "half term",
        title: "Fewer late marks in the last half term than in the first",
      },
      { steps: H, lines: [w], says: /The other 4 half terms are/ },
    );
    await never(
      "two seasons and two halves of a match aren't half terms",
      [
        T(
          "match.csv",
          csv([
            ["Team", "Autumn 1", "Autumn 2", "Spring 1", "Friendly 1"],
            ["Reds", 41, 37, 44, 39],
            ["Blues", 35, 31, 30, 42],
          ]),
        ),
        "Four matches.",
      ],
      {
        kind: "pairs",
        measure: "Points",
        across: ["Autumn 1", "Spring 1"],
        rows: [
          ["Reds", ["41", "44"]],
          ["Blues", ["35", "30"]],
        ],
        rowIs: "team",
        title: "The Reds scored more in the spring",
      },
    );
  }
  {
    // "0 m" and "20 \u00b0C" are where a reading was taken, and never what it was.
    const has = async (
      name: string,
      head: string,
      at: string[],
      rows: [string, number[]][],
      measure: string,
      unit: string | undefined,
      title: string,
    ) => {
      const k = [0, at.length - 1],
        g: Give = {
          kind: "pairs",
          measure,
          across: k.map((i) => at[i]!),
          rows: rows.map(([n, v]): [string, string[]] => [n, k.map((i) => String(v[i]))]),
          rowIs: head,
          title,
        },
        s = await drawn(
          [T("x.csv", csv([[head, ...at], ...rows.map(([n, v]) => [n, ...v])])), "Here are the ends of it.", g].slice(0, 2) as (InFile | string)[],
          g,
        );
      is(`${name}: a run`, isRun(s.d), s.d.misses.map((m) => m.what).join("; "));
      for (const [w, x] of [
        ["the run", s.d.every],
        ["the pair", s.d.plain],
      ] as const) {
        const y = x?.recipe.y[0],
          u = x?.data?.cols.find((c) => c.name === y)?.unit;
        is(`${name}: ${w} is in ${unit ?? "no unit"}`, (u ?? undefined) === unit, String(u));
      }
    };
    await has(
      "noise by distance",
      "Barrier",
      ["0 m", "10 m", "20 m", "40 m", "80 m"],
      [
        ["Hedge", [71.3, 62.4, 58.9, 51.1, 44.6]],
        ["Fence", [70.8, 66.2, 63.7, 59.9, 56.3]],
      ],
      "Noise, dB",
      "dB",
      "Quieter behind the hedge than behind the fence at 80 m",
    );
    await has(
      "time by temperature",
      "Metal",
      ["20 \u00b0C", "40 \u00b0C", "60 \u00b0C", "80 \u00b0C"],
      [
        ["Copper", [31, 22, 14, 8]],
        ["Steel", [58, 44, 31, 20]],
      ],
      "Time to melt, s",
      "s",
      "Copper was quicker than steel at 80 \u00b0C",
    );
    await has(
      "a score by hours",
      "Drink",
      ["0 h", "2 h", "4 h", "8 h", "24 h"],
      [
        ["Tea", [41, 48, 55, 52, 43]],
        ["Water", [39, 41, 42, 44, 38]],
      ],
      "Reaction score",
      undefined,
      "Tea scored more than water after 24 h",
    );
    await has(
      "a length by a length",
      "Lamp",
      ["10 cm", "20 cm", "30 cm", "40 cm", "50 cm"],
      [
        ["Brass", [12.1, 24.3, 36.2, 48.8, 60.1]],
        ["Tin", [11.2, 22.4, 33.1, 44.6, 55.9]],
      ],
      "Shadow, cm",
      "cm",
      "The brass lamp threw a longer shadow than the tin one at 50 cm",
    );
  }

  {
    // The write-up's own small table has the steps over its numbers, so "0 m" stood over a noise. And a unit that is the numbers' own stays, whatever the answer calls it.
    const lamps = "Lamp,10 cm,20 cm,30 cm,40 cm,50 cm\nBrass,12.1,24.3,36.2,48.8,60.1\nTin,11.2,22.4,33.1,44.6,55.9\n",
      noise = "Barrier,0 m,10 m,20 m,40 m,80 m\nHedge,71.3,62.4,58.9,51.1,44.6\nFence,70.8,66.2,63.7,59.9,56.3\n";
    const lamp = (u: string) => `| lamp | 10 cm | 50 cm |\n|---|---|---|\n| Brass | 12.1${u} | 60.1${u} |\n| Tin | 11.2${u} | 55.9${u} |\n`,
      loud = "| barrier | 0 m | 80 m |\n|---|---|---|\n| Hedge | 71.3 | 44.6 |\n| Fence | 70.8 | 56.3 |\n";
    const has = async (name: string, file: string, text: string, give: Partial<Give>, unit: string) => {
      const s = await drawn([T("x.csv", file), text], { kind: "pairs", ...give } as Give);
      is(`${name}: a run`, isRun(s.d), s.d.misses.map((m) => m.what).join("; "));
      for (const [w, x] of [
        ["the run", s.d.every],
        ["the pair", s.d.plain],
      ] as const) {
        const u = x?.data?.cols.find((c) => c.name === x.recipe.y[0])?.unit;
        is(`${name}: ${w} is in ${unit}`, u === unit, String(u));
      }
    };
    const L = (measure: string): Partial<Give> => ({
        measure,
        across: ["10 cm", "50 cm"],
        rows: [
          ["Brass", ["12.1", "60.1"]],
          ["Tin", ["11.2", "55.9"]],
        ],
        rowIs: "lamp",
        title: "The brass lamp threw a longer shadow than the tin one at 50 cm",
      }),
      N: Partial<Give> = {
        measure: "Noise, dB",
        across: ["0 m", "80 m"],
        rows: [
          ["Hedge", ["71.3", "44.6"]],
          ["Fence", ["70.8", "56.3"]],
        ],
        rowIs: "barrier",
        title: "Quieter behind the hedge than behind the fence at 80 m",
      };
    await has(
      "a shadow the write-up gives in cm, and the answer in m",
      lamps,
      "The brass lamp's shadow grew from 12.1 cm to 60.1 cm.\n\n" + lamp(""),
      L("Shadow, m"),
      "cm",
    );
    await has("cm in the table's cells", lamps, "The ends of it.\n\n" + lamp(" cm"), L("Shadow, m"), "cm");
    await has("cm in a heading over them all", "Shadow length (cm),,,,,\n" + lamps, "The ends of it.\n\n" + lamp(""), L("Shadow, m"), "cm");
    // "10 cm" over a column is how far off the lamp stood, and says nothing of its shadow, so the answer's own word is the only one there is (round 6: it used to be cm by accident).
    await has("m said by nobody but the answer", lamps, "The ends of it.\n\n" + lamp(""), L("Shadow, m"), "m");
    await has("cm both ways", lamps, "The ends of it.\n\n" + lamp(""), L("Shadow, cm"), "cm");
    await has("dB in a sentence", noise, "It fell from 71.3 dB to 44.6 dB behind the hedge.\n\n" + loud, N, "dB");
    await has("dB in the answer alone", noise, "The ends of it.\n\n" + loud, N, "dB");
    await has("dB in a caption", noise, "Table 1. Noise (dB) at each distance\n\n" + loud, N, "dB");
    await has("dB in a heading over them all", "Noise (dB),,,,,\n" + noise, "The ends of it.\n\n" + loud, N, "dB");
    await has(
      "metres down the side, under a heading of their own",
      "Distance (m),Hedge,Fence\n0,71.3,70.8\n10,62.4,66.2\n20,58.9,63.7\n40,51.1,59.9\n80,44.6,56.3\n",
      "The ends of it.\n\n" + loud,
      N,
      "dB",
    );
    await has(
      "metres in another table",
      noise,
      `The ends of it.\n\n${loud}\n| barrier | Height (m) |\n|---|---|\n| Hedge | 1.8 |\n| Fence | 1.6 |\n`,
      N,
      "dB",
    );
    await has(
      "heights in m the answer has in cm",
      "Post,0 m,10 m,20 m,40 m,80 m\nOak,71.3,62.4,58.9,51.1,44.6\nAsh,70.8,66.2,63.7,59.9,56.3\n",
      "The oak stood 71.3 m above the river.\n\n" + loud.replace("Hedge", "Oak").replace("Fence", "Ash").replace("barrier", "post"),
      {
        ...N,
        measure: "Height, cm",
        rows: [
          ["Oak", ["71.3", "44.6"]],
          ["Ash", ["70.8", "56.3"]],
        ],
        rowIs: "post",
        title: "The oak stood lower than the ash at 80 m",
      },
      "m",
    );
  }

  /* ---------------- averages, over the readings they are of ---------------- */

  {
    // Forty readings to an average can still be told apart. More of them run together into a block, so the line goes alone.
    const r = rng(47),
      W = [1, 2, 3, 4, 5, 6];
    for (const [name, n, over] of [
      ["means of forty sales", W.map(() => 40), 240],
      ["means of forty-one sales", W.map(() => 41), 0],
      ["means of five sales at both ends and two hundred between", W.map((w) => (w === 1 || w === 6 ? 5 : 200)), 0],
    ] as const) {
      const v = W.map((w, j) => Array.from({ length: n[j]! }, () => Math.round((12 + 4 * w + 2.5 * gauss(r)) * 100) / 100)),
        av = v.map(mean);
      await runs(
        name,
        [T("till.csv", csv([["Week", "Sale (\u00a3)"], ...v.flatMap((q, j) => q.map((x) => [W[j]!, x]))])), "I kept every sale for six weeks."],
        {
          kind: "dots",
          measure: "Mean sale, \u00a3",
          rows: [
            ["Week 1", [dec(av[0]!, 2)]],
            ["Week 6", [dec(av[5]!, 2)]],
          ],
          rowIs: "week",
          title: "Sales were larger in week 6 than in week 1",
        },
        { steps: W.map(String), lines: [av], dp: 2, ...(over ? { over } : {}) },
      );
    }
  }
  {
    // One group alone and medians. Then what is drawn without its readings, since the engine has no line of averages over them: dates, months, and more averages than a recipe holds.
    const r = rng(31),
      W = Array.from({ length: 8 }, (_, i) => i + 1),
      v = W.map((w) => Array.from({ length: 11 }, () => Math.round((30 - 1.7 * w + 2.4 * gauss(r)) * 10) / 10)),
      mid = v.map((q) => [...q].sort((a, b) => a - b)[5]!),
      av = v.map(mean),
      long = csv([["Swimmer", "Week", "Time (s)"], ...W.flatMap((w, i) => v[i]!.map((x, k) => [`S${k + 1}`, w, x]))]);
    const one = await runs(
      "means of one squad",
      [T("swim.csv", long), "Eleven swimmers were timed every week."],
      {
        kind: "dots",
        measure: "Mean time for 50 m, s",
        rows: [
          ["Week 1", [dec(av[0]!, 1)]],
          ["Week 8", [dec(av[7]!, 1)]],
        ],
        rowIs: "week",
        title: "The squad swam faster in week 8 than in week 1",
      },
      { steps: W.map(String), lines: [av], dp: 1, over: 88 },
    );
    is(
      "eleven swimmers in eight weeks are readings",
      one.d.every?.recipe.names?.row === "reading" && !(one.d.every ? layout(one.d.every, 720).svg : "").includes("88 swimmers"),
      one.d.every?.recipe.names?.row,
    );
    await runs(
      "medians of one squad",
      [T("swim.csv", long), "Eleven swimmers were timed every week."],
      {
        kind: "dots",
        measure: "Median time for 50 m, s",
        rows: [
          ["Week 1", [dec(mid[0]!, 1)]],
          ["Week 8", [dec(mid[7]!, 1)]],
        ],
        rowIs: "week",
        title: "The squad swam faster in week 8 than in week 1",
      },
      { steps: W.map(String), lines: [mid], dp: 1, over: 88 },
    );
    const d0 = Date.UTC(2024, 2, 4) / 864e5,
      iso = W.map((_, i) => new Date((d0 + 7 * i) * 864e5).toISOString().slice(0, 10)),
      dated = csv([["Date", "Swimmer", "Time (s)"], ...iso.flatMap((d, i) => v[i]!.map((x, k) => [d, `S${k + 1}`, x]))]);
    await runs(
      "means on eight dates",
      [T("swim.csv", dated), "Eleven swimmers were timed every Monday."],
      {
        kind: "dots",
        measure: "Mean time for 50 m, s",
        rows: [
          ["4 March 2024", [dec(av[0]!, 1)]],
          ["22 April 2024", [dec(av[7]!, 1)]],
        ],
        rowIs: "date",
        title: "The squad swam faster on 22 April than on 4 March",
      },
      { steps: ["4 Mar", "11 Mar", "18 Mar", "25 Mar", "1 Apr", "8 Apr", "15 Apr", "22 Apr"], lines: [av], dp: 1 },
    );
    const B = ["Heron", "Kestrel"],
      wide = Array.from({ length: 16 }, (_, i) => ({
        k: i % 2,
        v: M.map((_1, j) => Math.round((14 + 3 * (i % 2) + 6 * Math.sin(j / 2) + 1.5 * gauss(r)) * 10) / 10),
      })),
      by = (k: number) => M.map((_, j) => mean(wide.filter((q) => q.k === k).map((q) => q.v[j]!)));
    await runs(
      "means by month",
      [T("boxes.csv", csv([["Box", "Site", ...M], ...wide.map((q, i) => [`B${i + 1}`, B[q.k]!, ...q.v])])), "Sixteen boxes at two sites."],
      {
        kind: "pairs",
        measure: "Mean visits a day",
        across: ["January", "May"],
        rows: B.map((b, k): [string, string[]] => [b, [dec(by(k)[0]!, 1), dec(by(k)[4]!, 1)]]),
        rowIs: "site",
        title: "Kestrel boxes had more visits than Heron boxes in May",
      },
      { steps: M, lines: [by(0), by(1)], dp: 1 },
    );
    const D = Array.from({ length: 16 }, (_, i) => i + 1),
      G = ["Shade", "Sun"],
      many = G.map((_, k) => D.map((d) => Array.from({ length: 4 }, () => Math.round((3 + d * (0.7 + 0.5 * k) + 0.6 * gauss(r)) * 10) / 10)));
    await runs(
      "means on sixteen days of two groups, too many to say each",
      [
        T("beans.csv", csv([["Day", "Place", "Height (cm)"], ...G.flatMap((g, k) => D.flatMap((d, j) => many[k]![j]!.map((x) => [d, g, x])))])),
        "Four beans in each place.",
      ],
      {
        kind: "pairs",
        measure: "Mean height, cm",
        across: ["Day 1", "Day 16"],
        rows: G.map((g, k): [string, string[]] => [g, [dec(mean(many[k]![0]!), 1), dec(mean(many[k]![15]!), 1)]]),
        rowIs: "place",
        title: "Beans in the sun were taller than beans in the shade by day 16",
      },
      { steps: D.map(String), lines: many.map((q) => q.map(mean)), dp: 1 },
    );
  }

  /* ---------------- a row for each reading ---------------- */

  {
    // Year, region, visitors: one row for each. Out of order in the file.
    const r = rng(8),
      R = ["Highlands", "Borders", "Islands"],
      Y = [2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023],
      v = R.map((_, k) => Y.map((_1, j) => int(r, 900, 1400) + 300 * k + 45 * j)),
      list = R.flatMap((x, k) => Y.map((y, j) => [y, x, v[k]![j]!]))
        .map((q) => ({ q, o: r() }))
        .sort((a, b) => a.o - b.o)
        .map((o) => o.q),
      text = csv([["Year", "Region", "Visitors"], ...list]);
    await runs(
      "a row for each year and region",
      [T("visitors.csv", text), "I compared the first year with the last."],
      {
        kind: "pairs",
        measure: "Visitors",
        across: ["2016", "2023"],
        rows: [
          ["Highlands", [dec(v[0]![0]!, 0), dec(v[0]![7]!, 0)]],
          ["Islands", [dec(v[2]![0]!, 0), dec(v[2]![7]!, 0)]],
        ],
        rowIs: "region",
        rowsAre: "regions",
        title: "Visitors to the Highlands and the Islands in 2016 and 2023",
      },
      { steps: Y.map(String), lines: [v[0]!, v[2]!] },
    );
  }
  {
    // A ledger of dates and sums: totals of each month for each stall. The file starts in the middle of a month and stops in another.
    const r = rng(9),
      S = ["Bread", "Plants"],
      d0 = Date.UTC(2023, 1, 14) / 864e5,
      list = Array.from({ length: 420 }, (_, i) => ({
        d: d0 + Math.floor((i * 295) / 420),
        k: int(r, 0, 1),
        v: Math.round((6 + 12 * r()) * 100) / 100,
      })),
      iso = (d: number) => {
        const t = new Date(d * 864e5);
        return `${String(t.getUTCDate()).padStart(2, "0")}/${String(t.getUTCMonth() + 1).padStart(2, "0")}/${t.getUTCFullYear()}`;
      },
      text = csv([["Date", "Stall", "Item", "Takings (£)"], ...list.map((q) => [iso(q.d), S[q.k]!, `item ${int(r, 1, 9)}`, q.v.toFixed(2)])]),
      mo = (d: number) => new Date(d * 864e5).getUTCMonth(),
      of = (k: number) => Array.from({ length: 10 }, (_, m) => sum(list.filter((q) => q.k === k && mo(q.d) === m + 2).map((q) => q.v)));
    const s = await runs(
      "a ledger added up by month",
      [T("ledger.csv", text), "I added up the takings of both stalls for each month."],
      {
        kind: "pairs",
        measure: "Takings a month, £",
        across: ["April", "September"],
        rows: S.map((x, k): [string, string[]] => [x, [`£${dec(of(k)[1]!, 0)}`, `£${dec(of(k)[6]!, 0)}`]]),
        rowIs: "stall",
        rowsAre: "stalls",
        title: "Takings of both stalls in April and September",
      },
      { steps: M.slice(2, 11), lines: [of(0).slice(0, 9), of(1).slice(0, 9)] },
    );
    void s;
  }
  {
    // Six jars a day over fourteen days, long form, with the day as a number: means, and the days nobody measured.
    const r = rng(10),
      G = ["Salted", "Plain"],
      D = [0, 1, 2, 3, 4, 7, 9, 11, 14],
      list = D.flatMap((d) =>
        G.flatMap((g, k) =>
          Array.from({ length: 6 }, (_, j) => ({ d, g, j: j + 1, v: Math.round((7 - 0.12 * d * (1 + 1.6 * k) + 0.16 * gauss(r)) * 100) / 100 })),
        ),
      ),
      text = csv([["day", "jar", "treatment", "pH"], ...list.map((q) => [q.d, `${q.g[0]}${q.j}`, q.g, q.v])]),
      of = (g: string) => D.map((d) => mean(list.filter((q) => q.g === g && q.d === d).map((q) => q.v)));
    await runs(
      "means of six jars on nine days",
      [T("jars.csv", text), "I took the pH of six jars of each kind. The plain jars were lower by day 14."],
      {
        kind: "pairs",
        measure: "Mean pH",
        across: ["Day 0", "Day 14"],
        rows: G.map((g): [string, string[]] => [g, [dec(of(g)[0]!, 2), dec(of(g)[8]!, 2)]]),
        rowIs: "treatment",
        title: "Plain jars had a lower pH than salted ones on day 14",
      },
      { steps: D.map(String), lines: G.map(of), dp: 2, at: D, axis: /^Day/i, over: 108 },
    );
  }
  {
    // A log of incidents, counted by month; none at all in one of them.
    const r = rng(11),
      d0 = Date.UTC(2024, 0, 1) / 864e5,
      per = [141, 112, 96, 121, 77, 52, 0, 38, 84, 103, 155, 214],
      list = per.flatMap((n, m) =>
        Array.from({ length: n }, () => ({ d: Date.UTC(2024, m, int(r, 1, 28)) / 864e5, w: ["trip", "cut", "burn"][int(r, 0, 2)]! })),
      ),
      text = csv([
        ["date", "what", "who saw it"],
        ...list.map((q) => [new Date(q.d * 864e5).toISOString().slice(0, 10), q.w, `staff ${int(r, 1, 30)}`]),
      ]);
    void d0;
    await runs(
      "a log counted by month",
      [T("incidents.csv", text), "I counted the accidents in the book for each month of 2024."],
      {
        kind: "dots",
        measure: "Accidents",
        rows: [
          ["January", ["141"]],
          ["December", ["214"]],
        ],
        rowIs: "month",
        title: "More accidents in December than in January",
      },
      { steps: M, lines: [per.map((n) => (n ? n : null))] },
    );
  }
  {
    // Yes or no for each visit, and the month typed as words: a rate.
    const r = rng(12),
      C = ["North clinic", "South clinic"],
      p = [0.62, 0.66, 0.7, 0.74, 0.79, 0.84],
      months = LONG.slice(3, 9),
      list = months.flatMap((m, j) => C.flatMap((c, k) => Array.from({ length: 60 }, () => ({ m, c, y: r() < p[j]! - 0.12 * k ? "Yes" : "No" })))),
      text = csv([["Month", "Clinic", "Seen on time?"], ...list.map((q) => [q.m, q.c, q.y])]),
      of = (c: string) =>
        months.map((m) => {
          const l = list.filter((q) => q.c === c && q.m === m);
          return (100 * l.filter((q) => q.y === "Yes").length) / l.length;
        });
    await runs(
      "a rate for each month",
      [T("clinics.csv", text), "I worked out the share seen on time at each clinic."],
      {
        kind: "pairs",
        measure: "Seen on time, %",
        across: ["April", "September"],
        rows: C.map((c): [string, string[]] => [c, [`${dec(of(c)[0]!, 0)}%`, `${dec(of(c)[5]!, 0)}%`]]),
        rowIs: "clinic",
        rowsAre: "clinics",
        title: "Both clinics saw more people on time in September than in April",
      },
      { steps: M.slice(3, 9), lines: C.map(of) },
    );
  }

  /* ---------------- a table typed into the write-up ---------------- */

  {
    const Y = [2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023],
      v = [212, 198, 187, 190, 96, 121, 143, 151],
      w = [88, 91, 97, 104, 71, 99, 118, 126],
      text = `# Bus and bike\n\nI asked the council for the counts at Station Road.\n\n| Mode | ${Y.join(" | ")} |\n|---|${Y.map(() => "---").join("|")}|\n| Bus | ${v.join(" | ")} |\n| Bike | ${w.join(" | ")} |\n\nBus users fell from 212 in 2016 to 151 in 2023, and bikes rose from 88 to 126.\n`;
    await runs(
      "eight years in a typed table",
      [T("report.md", text)],
      {
        kind: "pairs",
        measure: "People counted in an hour",
        across: ["2016", "2023"],
        rows: [
          ["Bus", ["212", "151"]],
          ["Bike", ["88", "126"]],
        ],
        rowIs: "mode",
        title: "Fewer by bus and more by bike in 2023 than in 2016",
      },
      { steps: Y.map(String), lines: [v, w], says: /read from the same table/ },
    );
    const side = `# Hedgehogs\n\nMy counts, one evening a week from April.\n\n| Week | Garden | Allotment |\n|---|---|---|\n${[3, 4, 4, 6, 7, 9, 8, 11].map((n, i) => `| ${i + 1} | ${n} | ${[2, 2, 3, 3, 5, 4, 6, 6][i]} |`).join("\n")}\n\nI saw most of them in the garden.\n`;
    await runs(
      "weeks down a typed table",
      [T("report.md", side)],
      {
        kind: "pairs",
        measure: "Hedgehogs seen",
        across: ["Week 1", "Week 8"],
        rows: [
          ["Garden", ["3", "11"]],
          ["Allotment", ["2", "6"]],
        ],
        rowIs: "place",
        title: "More hedgehogs in the garden than on the allotment in week 8",
      },
      {
        steps: ["1", "2", "3", "4", "5", "6", "7", "8"],
        lines: [
          [3, 4, 4, 6, 7, 9, 8, 11],
          [2, 2, 3, 3, 5, 4, 6, 6],
        ],
        axis: /^Week/,
      },
    );
    await runs(
      "the same, one place, copied by the week's number",
      [T("report.md", side)],
      {
        kind: "dots",
        measure: "Hedgehogs seen in the garden",
        rows: [
          ["1", ["3"]],
          ["8", ["11"]],
        ],
        rowIs: "week",
        title: "More hedgehogs in the garden in week 8 than in week 1",
      },
      { steps: ["1", "2", "3", "4", "5", "6", "7", "8"], lines: [[3, 4, 4, 6, 7, 9, 8, 11]], axis: /^Week/ },
    );
  }

  /* ---------------- what is no run ---------------- */

  {
    // Before and after a change, with a third measure beside them, and two groups.
    const r = rng(20),
      v = Array.from({ length: 30 }, (_, i) => ({ k: i % 2, b: int(r, 30, 60), a: int(r, 40, 80), l: int(r, 35, 75), z: int(r, 20, 50) })),
      of = (k: number, c: "b" | "a") => dec(mean(v.filter((q) => q.k === k).map((q) => q[c])), 1),
      text = csv([
        ["Pupil", "Class", "Before", "After", "Six weeks later", "Control"],
        ...v.map((q, i) => [`P${i + 1}`, ["7A", "7B"][q.k]!, q.b, q.a, q.l, q.z]),
      ]);
    await never("before and after", [T("scores.csv", text), "Both classes scored higher after the lessons."], {
      kind: "pairs",
      measure: "Mean score",
      across: ["Before", "After"],
      rows: [
        ["7A", [of(0, "b"), of(0, "a")]],
        ["7B", [of(1, "b"), of(1, "a")]],
      ],
      rowIs: "class",
      title: "Both classes scored higher after the lessons",
    });
  }
  for (const [word, list] of [
    ["Method", 6],
    ["Site", 8],
    ["Participant", 8],
    ["Sample", 6],
    ["Trial", 5],
    ["Group", 6],
    ["Plot", 9],
    ["Bus", 7],
    ["Room", 6],
    ["Question", 7],
  ] as const) {
    // Numbered things that could stand in any order.
    const r = rng(30 + list),
      n = Array.from({ length: list }, (_, i) => `${word} ${i + 1}`),
      v = ["North", "South"].map(() => n.map(() => int(r, 100, 999))),
      text = csv([
        ["Side", ...n],
        ["North", ...v[0]!],
        ["South", ...v[1]!],
      ]);
    await never(`${word.toLowerCase()}s across the top`, [T("data.csv", text), "The first and the last differed."], {
      kind: "pairs",
      measure: "Reading",
      across: [n[0]!, n.at(-1)!],
      rows: [
        ["North", [String(v[0]![0]), String(v[0]!.at(-1))]],
        ["South", [String(v[1]![0]), String(v[1]!.at(-1))]],
      ],
      rowIs: "side",
      title: "The first and the last differed",
    });
    await never(
      `${word.toLowerCase()}s down the side`,
      [T("data.csv", csv([[word, "North", "South"], ...n.map((_, i) => [i + 1, v[0]![i]!, v[1]![i]!])])), "The first and the last differed."],
      {
        kind: "dots",
        measure: "Reading on the north side",
        rows: [
          [n[0]!, [String(v[0]![0])]],
          [n.at(-1)!, [String(v[0]!.at(-1))]],
        ],
        rowIs: word.toLowerCase(),
        title: "The first and the last differed",
      },
    );
  }
  {
    // Three steps are no run. Neither are four when three of them were copied: a new line would show one more number.
    const text = csv([
      ["Town", 2021, 2022, 2023],
      ["Alnham", 410, 455, 512],
      ["Bellwick", 388, 371, 340],
    ]);
    await never("three years", [T("towns.csv", text), "Alnham grew and Bellwick shrank."], {
      kind: "pairs",
      measure: "Members",
      across: ["2021", "2023"],
      rows: [
        ["Alnham", ["410", "512"]],
        ["Bellwick", ["388", "340"]],
      ],
      rowIs: "town",
      title: "Alnham grew and Bellwick shrank",
    });
  }
  {
    // A total and a mean beside the years are no steps of theirs, whatever their numbers.
    const Y = [2020, 2021, 2022, 2023],
      v = [
        [312, 340, 298, 355],
        [205, 190, 240, 260],
      ],
      text = csv([
        ["Shop", ...Y, "Total"],
        ["High Street", ...v[0]!, sum(v[0]!)],
        ["Station", ...v[1]!, sum(v[1]!)],
      ]);
    await never("a year against the total", [T("shops.csv", text), "I set 2020 beside the total."], {
      kind: "pairs",
      measure: "Repairs",
      across: ["2020", "Total"],
      rows: [
        ["High Street", ["312", "1,305"]],
        ["Station", ["205", "895"]],
      ],
      rowIs: "shop",
      title: "High Street made more repairs than Station",
    });
  }
  {
    // One of the copied numbers isn't the file's, two stand under each other's names, and names the file doesn't have.
    const r = rng(24),
      P = ["Ash", "Beech", "Cedar", "Oak"],
      W = Array.from({ length: 8 }, (_, i) => i + 1),
      v = P.map((_, k) => W.map((w) => 100 + 31 * k + 7 * w + int(r, 0, 5))),
      text = csv([["Tree", ...W.map((w) => `Week ${w}`)], ...P.map((p, k) => [p, ...v[k]!])]),
      g = (a: string[], b: string[], names = ["Ash", "Oak"]): Give => ({
        kind: "pairs",
        measure: "Leaves counted",
        across: ["Week 1", "Week 8"],
        rows: [
          [names[0]!, a],
          [names[1]!, b],
        ],
        rowIs: "tree",
        title: "Leaves counted in weeks 1 and 8",
      }),
      ash = [String(v[0]![0]), String(v[0]![7])],
      oak = [String(v[3]![0]), String(v[3]![7])];
    const files = (q: Give): (InFile | string)[] => [T("trees.csv", text), told("I counted leaves on four trees for eight weeks.", q)];
    let q = g(ash, oak);
    const s = await drawn(files(q), q);
    is("four trees: the right numbers make a run", !!s.run, s.why);
    q = g(ash, [oak[0]!, String(v[3]![7]! + 1)]);
    await never("one number is out by one", files(q), q);
    q = g(oak, ash);
    await never("two rows under each other's names", files(q), q);
    q = g(ash, [String(v[3]![1]), oak[1]!]);
    await never("one number is the next week's", files(q), q);
    q = g([ash[1]!, ash[0]!], [oak[1]!, oak[0]!]);
    await never("the weeks the wrong way round", files(q), q);
  }

  /* ---------------- numbers that would fit by luck ---------------- */

  let through = 0,
    tried = 0;
  {
    // Marks out of nine, forty pupils over ten weeks: names nobody can find, and any two marks fit somebody.
    for (let k = 0; k < ROUNDS; k++) {
      const r = rng(1000 + k),
        n = 6 + int(r, 0, 34),
        W = 5 + int(r, 0, 7),
        top = [9, 20, 60, 100, 400][k % 5]!,
        v = Array.from({ length: n }, () => Array.from({ length: W }, () => int(r, 1, top))),
        shape = k % 3,
        a = int(r, 1, top),
        b = int(r, 1, top),
        text =
          shape === 0
            ? csv([["Pupil", ...v[0]!.map((_, j) => `Week ${j + 1}`)], ...v.map((q, i) => [`P${i + 1}`, ...q])])
            : shape === 1
              ? csv([["Week", ...v.map((_, i) => `P${i + 1}`)], ...v[0]!.map((_, j) => [j + 1, ...v.map((q) => q[j]!)])])
              : csv([["Week", "Pupil", "Mark"], ...v.flatMap((q, i) => q.map((x, j) => [j + 1, `P${i + 1}`, x]))]);
      const one = k % 2 === 0,
        g: Give = one
          ? {
              kind: "dots",
              measure: "Marks",
              rows: [
                ["Week 1", [String(a)]],
                [`Week ${W}`, [String(b)]],
              ],
              rowIs: "week",
              title: "Marks in the first week and the last",
            }
          : {
              kind: "pairs",
              measure: "Marks",
              across: ["Week 1", `Week ${W}`],
              rows: [
                ["Quick readers", [String(a), String(b)]],
                ["Slow readers", [String(int(r, 1, top)), String(int(r, 1, top))]],
              ],
              rowIs: "group",
              title: "Marks in the first week and the last",
            };
      tried++;
      const s = await drawn([T("marks.csv", text), told("I kept the marks of a class each week.", g)], g);
      if (s.run && s.d.show === "every") {
        through++;
      }
    }
  }
  is(`numbers made up: ${tried} tried, none drawn as a run`, through === 0, `${through} got through`);

  /* ---------------- the words, held against every step ---------------- */

  /** Each title is true of the copied numbers. Whether it is true of the whole run is what is asked. */
  async function words(
    name: string,
    steps: string[],
    lines: Record<string, number[]>,
    at: [string, string],
    titles: [string, boolean][],
    measure = "Sales, £",
  ): Promise<void> {
    const own = Object.keys(lines),
      text = csv([["Shop", ...steps], ...own.map((k) => [k, ...lines[k]!])]),
      pick = (k: string) => at.map((a) => String(lines[k]![steps.indexOf(a)]!));
    for (const [title, holds] of titles) {
      const g: Give = {
          kind: "pairs",
          measure,
          across: at,
          rows: own.map((k): [string, string[]] => [k, pick(k)]),
          rowIs: "shop",
          rowsAre: "shops",
          title,
        },
        s = await drawn([T("sales.csv", text), told("I added up the sales.", g)], g);
      if (!s.run) {
        is(`${name}: a run to hold "${title}" against`, false, s.why);
        return;
      }
      const no = against(s.run, title, s.paper);
      is(
        `${name}: "${title}" ${holds ? "holds" : "doesn't hold"}`,
        holds ? !no && isRun(s.d) : !!no && !isRun(s.d),
        no ?? s.d.misses.map((m) => m.what).join("; "),
      );
    }
  }
  const AUG = [512, 498, 540, 601, 688, 790, 902, 1190, 860, 700, 610, 580],
    SEP = [512, 498, 540, 601, 688, 790, 902, 1190, 1310, 700, 610, 580],
    DIP = [512, 498, 540, 601, 588, 790, 702, 1190, 860, 700, 610, 580],
    FLAT = [700, 712, 695, 705, 698, 710, 702, 715, 708, 699, 704, 706],
    NIL = [2510, 2480, 2540, 2600, 2380, 2290, 1310, 24, 2410, 2500, 2520, 2480],
    NIL2 = [2510, 24, 2540, 2600, 9, 2290, 1310, 24, 2410, 2500, 2520, 2480];
  await words(
    "August the peak",
    M,
    { Kiosk: AUG, Deli: FLAT },
    ["Jan", "Aug"],
    [
      ["Kiosk sales peak in August", true],
      ["Kiosk sales reached their height in August", true],
      ["Kiosk sales crest in August", true],
      ["August was unbeatable for the kiosk", true],
      ["Kiosk sales rocketed in August", true],
      ["Kiosk sales tumbled after August", true],
      ["Kiosk sales tumbled in August", false],
      ["Kiosk sales were highest in August", true],
      ["August was the busiest month for the kiosk", true],
      ["Kiosk sales doubled from January to August", true],
      ["The kiosk sold more in August than in January", true],
      ["The kiosk hit a record in August", true],
      ["The deli stays level while the kiosk peaks in August", true],
      ["Kiosk sales rose every month from January to August", false],
      ["January was the kiosk's quietest month", false],
      ["Kiosk sales doubled", false],
      ["The kiosk always sold more than the deli", false],
      ["The kiosk caught up with the deli", false],
      ["Only August was busy at the kiosk", false],
      ["The kiosk sold more than the deli", false],
      ["Kiosk sales suddenly doubled in August", false],
      ["Most of the kiosk's sales came in August", false],
      ["The kiosk grew fastest in August", false],
      ["Kiosk sales jump in August", true],
      ["Kiosk sales levelled off by August", false],
      ["The kiosk recovered by August", false],
      ["The kiosk outsold the deli in August", true],
    ],
  );
  await words(
    "September higher still",
    M,
    { Kiosk: SEP, Deli: FLAT },
    ["Jan", "Aug"],
    [
      ["Kiosk sales peak in August", false],
      ["Kiosk sales reached their height in August", false],
      ["Kiosk sales crest in August", false],
      ["August was unbeatable for the kiosk", false],
      ["Kiosk sales tumbled after August", false],
      ["Kiosk sales were highest in August", false],
      ["August was the busiest month for the kiosk", false],
      ["The kiosk hit a record in August", false],
      ["The kiosk had its best month in August", false],
      ["The kiosk sold more in August than in January", true],
      ["Kiosk sales doubled from January to August", true],
    ],
  );
  await words(
    "a pond, where the bottom is a place",
    M,
    { Bottom: SEP, Surface: FLAT },
    ["Jan", "Aug"],
    [
      ["More light at the bottom of the pond in August than in January", true],
      ["Light at the bottom hit bottom in January", false],
    ],
  );
  await words(
    "a dip on the way",
    M,
    { Kiosk: DIP, Deli: FLAT },
    ["Jan", "Aug"],
    [
      ["Kiosk sales rose steadily from January to August", false],
      ["Kiosk sales kept rising until August", false],
      ["Kiosk sales rose month by month to August", false],
      ["Kiosk sales grew from January to August", true],
    ],
  );
  await words(
    "a shop that all but stops",
    M,
    { School: NIL, Kiosk: AUG },
    ["Jan", "Aug"],
    [
      ["School sales stop in August", true],
      ["School sales vanish in August while the kiosk peaks", true],
      ["School sales hit rock bottom in August", true],
      ["School sales sank in August", true],
      ["School sales were lowest in August", true],
      ["School sales stopped", true],
      ["The total stays level", false],
      ["School and kiosk sales crossed over", false],
      ["Most schools stopped ordering in August", true],
      ["Most school sales came in August", false],
      ["The school made most of its sales in August", false],
      ["Most sales were made in August", false],
    ],
  );
  await words(
    "a shop that stops three times",
    M,
    { School: NIL2, Kiosk: AUG },
    ["Jan", "Aug"],
    [
      ["School sales stop in August", false],
      ["School sales were lowest in August", false],
      ["School sales hit bottom in August", false],
    ],
  );
  const Y9 = ["2015", "2016", "2017", "2018", "2019", "2020", "2021", "2022", "2023"],
    UP = [41, 43, 44.5, 47, 50, 53, 57, 60, 63],
    DOWN = [80, 76, 73, 70, 66, 61, 58, 55, 52],
    BENT = [41, 48, 55, 61, 60, 52, 49, 57, 63];
  await words(
    "ends of nine years",
    Y9,
    { Alnham: UP, Bellwick: DOWN },
    ["2015", "2023"],
    [
      ["Alnham rose while Bellwick fell", true],
      ["Alnham rose every year", true],
      ["Bellwick fell every year while Alnham rose", true],
      ["Alnham rose steadily", true],
      ["Alnham overtook Bellwick", true],
      ["Alnham never fell", false],
      ["Alnham always trailed Bellwick", false],
      ["Alnham was highest in 2023", true],
      ["Bellwick was at its lowest in 2023", true],
      ["Alnham started lower and finished higher", true],
      ["Alnham grew by half in eight years", true],
    ],
    "Members",
  );
  await words(
    "nine years with a fall inside",
    Y9,
    { Alnham: BENT, Bellwick: DOWN },
    ["2015", "2023"],
    [
      ["Alnham rose while Bellwick fell", true],
      ["Alnham rose every year", false],
      ["Alnham rose steadily", false],
      ["Alnham overtook Bellwick", true],
      ["Alnham was highest in 2023", true],
      ["Alnham recovered by 2023 while Bellwick fell", true],
      ["Alnham has grown since 2015", true],
    ],
    "Members",
  );
  await words(
    "the middle of nine years",
    Y9,
    { Alnham: [90, 43, 44.5, 47, 50, 53, 57, 30, 28], Bellwick: DOWN },
    ["2016", "2021"],
    [
      ["Alnham rose while Bellwick fell", false],
      ["Alnham rose between 2016 and 2021", true],
      ["Bellwick fell between 2016 and 2021", true],
      ["Alnham has grown since 2016", false],
    ],
    "Members",
  );

  /* ---------------- a pair that stays a pair ---------------- */

  {
    // Weeks 1 and 10 are numbers in a column, and week 7 was higher, so the title isn't true of the run. The pair has its readings all the same.
    const r = rng(47),
      G = ["Oat", "Rye"],
      W = Array.from({ length: 10 }, (_, i) => i + 1),
      v = G.map((_, k) =>
        W.map((w) => Array.from({ length: 9 }, () => Math.round((12 + 4 * k + (w < 8 ? 2.4 * w : 14) + 1.3 * gauss(r)) * 10) / 10)),
      ),
      text = csv([["Week", "Bread", "Loaf height (mm)"], ...W.flatMap((w, j) => G.flatMap((g, k) => v[k]![j]!.map((x) => [w, g, x])))]);
    const g: Give = {
        kind: "pairs",
        measure: "Mean loaf height, mm",
        across: ["Week 1", "Week 10"],
        rows: G.map((q, k): [string, string[]] => [q, [dec(mean(v[k]![0]!), 1), dec(mean(v[k]![9]!), 1)]]),
        rowIs: "bread",
        rowsAre: "breads",
        title: "Both breads were tallest in week 10",
      },
      s = await drawn([T("bread.csv", text), told("I baked nine loaves of each bread every week.", g)], g);
    is(
      "a pair of numbered weeks: no run under a title that isn't true of it",
      !isRun(s.d) && /tallest/.test(s.d.misses.map((m) => m.what).join()),
      s.d.misses.map((m) => m.what).join("; "),
    );
    is(
      "and it keeps its readings",
      s.d.every?.data?.rows === 36 && !s.d.misses.some((m) => m.id === "broke"),
      `${s.d.every?.data?.rows} ${s.d.misses
        .filter((m) => m.id === "broke")
        .map((m) => m.what)
        .join()}`,
    );
    if (process.env.OUT && s.d.every) kept["a pair of numbered weeks, not a run"] = s.d.every;
  }

  /* ---------------- the line on how it was tested ---------------- */

  {
    // It was written for the copied steps, and all of them are drawn now.
    const W = Array.from({ length: 10 }, (_, i) => String(i + 1)),
      V = M.map((_, j) => 300 + 20 * j),
      k = (names: string[]) => names.map((name) => ({ name })),
      line =
        (labels: string[], at: number[], names: string[], down = false) =>
        (t: string) =>
          testedOf(
            { p: { across: k(labels), rows: [] }, given: at.map((j) => ({ i: 0, j })) } as unknown as Run,
            { across: down ? [] : k(names), rows: k(down ? names : ["A"]) } as unknown as Copied,
            t,
          );
    const months = line(M, [0, 7], ["January", "August"]),
      weeks = line(W, [0, 9], ["Week 1", "Week 10"]),
      years = line(Y9, [0, 8], ["2015", "2023"], true),
      ends = line(M, [0, 11], ["January", "December"]);
    for (const [f, was, now] of [
      [months, "Sales of 268 accounts, January against August, by customer type", "Sales of 268 accounts, by customer type"],
      [months, "Sales of 40 accounts in January and August", "Sales of 40 accounts"],
      [months, "Jan vs Aug, sales of 40 accounts", "Sales of 40 accounts"],
      [months, "January and August sales of 40 accounts", "January and August sales of 40 accounts"],
      [months, "Two months of sales, 40 accounts", ""],
      [months, "40 accounts, two orders a month", "40 accounts, two orders a month"],
      [months, "January against August", ""],
      [ends, "Sales of 40 accounts from January to December", "Sales of 40 accounts from January to December"],
      [weeks, "Twelve plants per group, week 1 against week 10", "Twelve plants per group"],
      [weeks, "Twelve plants per group, measured in weeks one and ten", "Twelve plants per group"],
      [weeks, "Both beds measured in weeks 1 and 10", "Both beds measured in weeks 1 and 10"],
      [weeks, "Same ruler each week", "Same ruler each week"],
      [weeks, "Twelve plants over ten weeks", "Twelve plants over ten weeks"],
      [years, "Counted at the same gate, 2015 to 2023", "Counted at the same gate, 2015 to 2023"],
      [years, "Two years of counts at one gate", ""],
      [years, "Two counts a day at one gate", "Two counts a day at one gate"],
    ] as const)
      is(`tested: "${was}"`, f(was) === now, `"${f(was)}"`);
    const g: Give = {
        kind: "pairs",
        measure: "Sales, £",
        across: ["Jan", "Aug"],
        rows: [
          ["Kiosk", [String(V[0]), String(V[7])]],
          ["Deli", [String(V[0]! + 90), String(V[7]! + 91)]],
        ],
        rowIs: "shop",
        rowsAre: "shops",
        title: "Both shops sold more in August than in January",
      },
      text = csv([
        ["Shop", ...M],
        ["Kiosk", ...V],
        ["Deli", ...V.map((v, j) => v + 90 + (j > 5 ? 1 : 0))],
      ]),
      at = async (tested: string) => {
        const q = { ...g, tested },
          s = await drawn([T("sales.csv", text), told("I added up the sales of two shops, January against August. Two months were enough.", q)], q);
        return {
          ok: isRun(s.d),
          said: s.d.every?.recipe.tested ?? "",
          log: s.d.misses.map((m) => m.what).join("; "),
          pair: s.d.plain?.recipe.tested ?? "",
        };
      };
    const a = await at("Sales of two shops, January against August"),
      b = await at("Two months of sales, both shops");
    is(
      "the line under the whole run",
      a.ok && a.said === "Sales of two shops" && a.pair === "Sales of two shops, January against August",
      JSON.stringify(a),
    );
    is(
      "a line that says two months goes, and the run stays",
      b.ok && !b.said && b.pair !== "" && /fewer steps than are drawn/.test(b.log),
      JSON.stringify(b),
    );
  }
});
