import { test } from "@playwright/test";
import { darkRows, inPowers, marksOf, names, steps } from "../components/graphs/draw/asked/marks";
import { read } from "../lib/graphs/forms/all";
import { paperOf } from "../lib/graphs/paper";
import { readAll } from "../lib/graphs/read-all";
import { partNames } from "../lib/graphs/stacked";
import { stepOf, valueOf } from "../lib/graphs/seen";
import { csv, file } from "./fixtures/graphs/cases/book";
import { is } from "./graphs";
import { ask, plan, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";
import { askedOf } from "../lib/graphs/asked";

test("r22-parts-and-names", async () => {
  /** Files kept in parts, columns that are goes at one reading, and names that belong to one column alone, 26 December. */

  /* ---------- A codebook's line is one column's ---------- */
  const answers: (string | number)[][] = [["resp", "cond_job", "cond_prior", "months"]];
  for (let i = 0; i < 40; i++) answers.push([i + 1, 1 + (i % 2), 1 + (Math.floor(i / 2) % 2), 6 + (i % 2) + 4 * (Math.floor(i / 2) % 2) + (i % 5)]);
  const vignette = (key: string) =>
    readAll([
      csv("answers.csv", answers),
      file("codes.txt", key),
      file("report.md", "# Sentences\n\nPeople gave longer sentences to somebody with a record."),
    ]);
  for (const [how, key] of [
    ["on a line of its own", "cond_job: 1=in work, 2=out of work\ncond_prior: 1=no record, 2=two convictions\n"],
    ["in one line", "cond_job: 1=in work, 2=out of work; cond_prior: 1=no record, 2=two convictions\n"],
    ["the other column first", "cond_prior: 1=no record, 2=two convictions\ncond_job: 1=in work, 2=out of work\n"],
  ] as const) {
    const m = await vignette(key),
      t = m.tables[0]!,
      l = (n: string) => t.cols.find((c) => c.name === n)?.levels?.join() ?? "none";
    is(
      `each column has its own words, ${how}`,
      l("cond_job") === "In work,Out of work" && l("cond_prior") === "No record,Two convictions",
      l("cond_job"),
      l("cond_prior"),
    );
  }
  {
    const m = await vignette("cond_job: 1=in work, 2=out of work\n"),
      l = m.tables[0]!.cols.find((c) => c.name === "cond_prior")?.levels?.join() ?? "none";
    is("a column that no line speaks of takes no other column's words", !/work/i.test(l), l);
  }

  /* ---------- Two files of one shape are one table ---------- */
  const room = (cut: number): (string | number)[][] => [
    ["Band (Hz)", "Position 1", "Position 2", "Position 3"],
    ...[63, 125, 250, 500, 1000].map((b, k) => [
      b,
      (0.9 - 0.08 * k - cut).toFixed(2),
      (0.94 - 0.08 * k - cut).toFixed(2),
      (0.86 - 0.08 * k - cut + (k ? 0 : 0.9)).toFixed(2),
    ]),
  ];
  const rooms = await readAll([
      csv("decay_after_panels.csv", room(0.2)),
      csv("decay_before_panels.csv", room(0)),
      file("report.md", "# A quieter room\n\nAt 500 Hz the median decay fell from 0.66 s to 0.46 s once the panels were up."),
    ]),
    both = rooms.tables.find((t) => t.cols[0]?.name === "file");
  is("before and after stand in one table", !!both && both.n === 10, rooms.tables.map((t) => `${t.id} ${t.n}`).join());
  is("before comes first", both?.cols[0]?.raw[0] === "before", both?.cols[0]?.raw.slice(0, 2).join());
  {
    const said = paperOf(rooms, { marks: true }).user;
    is(
      "Haiku is told in one line that it can point at them as one",
      said.includes(
        `Table ${both?.id}, 10 rows, from decay_before_panels.csv and decay_after_panels.csv, one under the other\nfile: before or after. The other columns are theirs: Band (Hz), Position 1, Position 2, Position 3`,
      ),
      said.slice(-700),
    );
    is(
      "and both files are sent as they were typed",
      /^decay_after_panels\.csv$/m.test(said) && /^decay_before_panels\.csv$/m.test(said),
      said.slice(0, 500),
    );
    is("a plan that can't point at tables isn't told", !/one under the other/.test(paperOf(rooms).user));
  }
  const lines = (more: object = {}) => {
    const { paper } = paperOf(rooms);
    return askedOf(
      paper.m,
      paper,
      plan({
        kind: "lines",
        finding: "At 500 Hz the median decay fell from 0.66 s to 0.46 s.",
        title: "Panels cut the decay at 500 Hz from 0.66 s to 0.46 s",
        measure: "Decay time, seconds, median of three positions",
        acrossName: "Octave band, Hz",
        file: { table: both!.id, y: ["Position 1", "Position 2", "Position 3"], x: "Band (Hz)", by: "file", how: "median" },
        strong: ["after"],
        oneIs: "session",
        ...more,
      }),
    );
  };
  {
    const q = lines();
    is(
      "three positions are goes at one reading, and the files are the two lines",
      "g" in q && names(read(q.g)).join() === "Before,After",
      "cant" in q ? q.cant : names(read(q.g)).join(),
    );
    if ("g" in q) {
      const g = read(q.g),
        at = marksOf(g).filter((m) => m.v !== null && m.row === 1);
      is("each line is of medians, so the odd reading at 63 Hz moves nothing", Math.abs(at[0]!.v! - 0.74) < 1e-9, at[0]!.v);
      is("every reading is drawn behind them", q.g.data?.rows === 30, q.g.data?.rows);
      is("each of them is called a position", q.g.recipe.set?.readingIs === "position", String(q.g.recipe.set?.readingIs));
    }
    const one = lines({ strong: ["Position 1"] });
    is("a plan that speaks of one position compares them, and can't split them by file too", "cant" in one, "cant" in one ? "" : "drawn");
  }
  is(
    "files of a person each go by the word before the number",
    JSON.stringify(partNames(["participant_1.csv", "participant_2.csv", "participant_10.csv"])) ===
      '{"head":"participant","of":["participant 1","participant 2","participant 10"]}',
  );
  is("sites by a letter", partNames(["counts_site_A.csv", "counts_site_B.csv"])?.of.join() === "site A,site B");
  is("years by themselves", JSON.stringify(partNames(["survey 2019.xlsx", "survey 2024.xlsx"])) === '{"head":"year","of":["2019","2024"]}');
  is(
    "a word that one of them lacks leaves both their whole names",
    partNames(["results.csv", "results_after.csv"]) === null || partNames(["yield.csv", "yield_after.csv"])?.of.join() === "yield,yield after",
  );
  is("Sheet1 and Sheet2 say nothing", partNames(["Sheet1", "Sheet2"], "sheet") === null);
  {
    const rows = room(0),
      m = await readAll([
        csv("raw_data.csv", rows),
        csv("clean_data.csv", [...rows.slice(0, 5), ["1000", "0.60", "0.61", "0.59"]]),
        file("report.md", "# x\n\nNothing."),
      ]);
    is(
      "a file and its cleaned copy are never added up",
      m.tables.every((t) => t.n < 10),
      m.tables.map((t) => t.n).join(),
    );
  }
  {
    const each = (k: number): (string | number)[][] => [["minute", "pulse"], ...[0, 1, 2, 3].map((t) => [t, 60 + k + 7 * t])],
      m = await readAll([
        ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => csv(`P0${k}_walk.csv`, each(k))),
        file("report.md", "# Walking\n\nThe average pulse rose by 21 beats."),
      ]);
    const said = paperOf(m, { marks: true }).user;
    is(
      "Haiku reads the whole of it, person by person",
      /Table T1, 36 rows/.test(said) && /P09\t3\t90/.test(said) && !/P05_walk\.csv\n/.test(said),
      said.slice(0, 900),
    );
    is(
      "nine files of a person each are one table, and no file is dropped",
      m.tables.length === 1 && m.tables[0]!.n === 36,
      m.tables.map((t) => `${t.n}`).join(),
    );
  }

  {
    const form = (k: number): (string | number)[][] => [
        ["No.", "Autumn /40", "Spring /40"],
        ...Array.from({ length: 12 }, (_, i): (string | number)[] => [i + 1, i === 4 ? "abs" : 14 + k + i, 20 + k + i]),
        ["Mean", 20 + k, 26 + k],
        [`abs = away on the day${k ? ", no second go" : ""}`, "", ""],
      ],
      m = await readAll([
        csv("marks_3H.csv", form(0)),
        csv("marks_3W.csv", form(3)),
        file("report.md", "# Reading\n\nBoth classes gained about 6 marks."),
      ]),
      t = m.tables.find((q) => q.n === 24);
    is("each class's mean and the note under it go before the two are put together", !!t, m.tables.map((q) => `${q.id} ${q.n}`).join());
    is(
      "3H and 3W are two classes and no numbers",
      t?.cols[0]?.type === "group" && t.cols[0].levels?.join() === "3H,3W" && !t.cols[0].num,
      t?.cols[0]?.type,
      t?.cols[0]?.levels?.join(),
    );
    is("what was left out is told", !!t?.notes.some((s) => s === '2 "Mean" rows are left out.'), t?.notes.join(" / "));
    const visit = (k: number): (string | number)[][] => [
        [`Cars on the pavement, ${k ? "AFTER" : "BEFORE"} the scheme`],
        ["Street", "8am", "1pm", "Notes"],
        ...["Alder Street", "Brook Terrace", "Chapel Row", "Dean Road", "Elm Grove", "Ford Lane"].map((s, i): (string | number)[] => [
          s,
          14 + i - 9 * k,
          9 + i - 5 * k,
          i === 2 ? (k ? "roadworks" : "wedding") : "",
        ]),
      ],
      v = await readAll([
        csv("counts_visit_1.csv", visit(0)),
        csv("counts_visit_2.csv", visit(1)),
        file("report.md", "# Pavement parking\n\nThe morning count fell by 9 cars a street."),
      ]),
      vt = v.tables.find((q) => q.n === 12),
      vs = paperOf(v, { marks: true }).user;
    is(
      "one remark beside one row doesn't tell the parts apart",
      vt?.cols[0]?.name === "visit" && vt.cols[0].raw[0] === "visit 1",
      vt?.cols.map((c) => c.name).join(),
    );
    is(
      "what stands over each part's headings is sent",
      /^Cars on the pavement, BEFORE the scheme$/m.test(vs) && /^Cars on the pavement, AFTER the scheme$/m.test(vs),
      vs.slice(-900),
    );
    is("and the two can be pointed at as one", new RegExp(`Table ${vt?.id}, 12 rows`).test(vs), vs.slice(-900));
    const units = (k: number): (string | number)[][] => [
        ["Load", "Stretch", "Time"],
        ["N", "mm", "s"],
        ...[1, 2, 3, 4, 5].map((i) => [i, 2 * i + k, 10 + i]),
      ],
      u = await readAll([
        csv("spring_steel.csv", units(0)),
        csv("spring_brass.csv", units(5)),
        file("report.md", "# Springs\n\nBrass stretched further."),
      ]),
      both1 = u.tables.find((q) => q.n === 10);
    is(
      "a row of units under the headings is read as units once",
      both1?.cols.map((c) => c.unit ?? "").join() === ",N,mm,s",
      both1?.cols.map((c) => `${c.name} ${c.unit ?? ""} ${c.type}`).join("; "),
    );
    const dates = (k: number): (string | number)[][] => [
        ["site", "count"],
        ["ford", 3 + k],
        ["weir", 9 + k],
        ["mill", 5 + 2 * k],
      ],
      d = await readAll([
        csv("kick_2024-03-08.csv", dates(4)),
        csv("kick_2024-03-01.csv", dates(0)),
        csv("kick_2024-03-15.csv", dates(9)),
        file("report.md", "# Kick samples\n\nCounts rose week by week."),
      ]),
      w = d.tables.find((q) => q.n === 9);
    is(
      "files of three days are read in the order of the days",
      w?.cols[0]?.raw.filter((_, i) => i % 3 === 0).join() === "2024-03-01,2024-03-08,2024-03-15" || w?.cols[0]?.type === "date",
      w?.cols[0]?.type,
      w?.cols[0]?.raw.join(),
    );
  }
  {
    const shop = (k: number): (string | number)[][] => [
        ["Line item", "2021", "2022", "2023"],
        ["Revenue", 800 + 9 * k, 844 + k, 913 + k],
        ["Profit", 50 + k, 54 + k, 48 + k],
        ["Stock", 199 + k, 202 + k, 204 + k],
        ["Debt", 116 + k, 115 + k, 151 + k],
      ],
      said = Array.from({ length: 5 }, (_, i) => `| Place ${i} | Trips |\n|---|---|\n| North | ${10 + i} |\n| South | ${20 + i} |`),
      m = await readAll([
        csv("accounts_shopA.csv", shop(1)),
        csv("accounts_shopB.csv", shop(40)),
        file("report.md", `# Two shops\n\nShop A earned more.\n\n${said.join("\n\nThen:\n\n")}`),
      ]);
    is(
      "a table put together from two others takes no other's place",
      m.tables.filter((t) => t.from.kind === "doc-table" && !t.made && !t.turned).length === 4,
      m.tables.map((t) => `${t.id} ${t.from.file} ${t.from.part ?? ""}`).join("; "),
    );
    is(
      "and one part's rows aren't made a table a second time",
      m.tables.filter((t) => t.from.file.includes(" and ")).length === 1,
      m.tables.map((t) => `${t.id} ${t.n} ${t.from.file}`).join("; "),
    );
  }

  /* ---------- Repeats that aren't, and those that are ---------- */
  {
    const m = await withFile(
        "marks.csv",
        [["pupil", "Class 1", "Class 2", "Class 3"], ...Array.from({ length: 12 }, (_, i) => [`p${i}`, 10 + (i % 4), 14 + (i % 3), 12 + (i % 5)])],
        "# Marks\n\nClass 2 had the best marks.",
      ),
      q = ask(m, {
        kind: "dots",
        title: "Class 2 had the best marks",
        measure: "Average mark",
        file: { table: "marks.csv", y: ["Class 1", "Class 2", "Class 3"], how: "average" },
        oneIs: "class",
      });
    is("three classes side by side stay three things compared", !!q.g && names(read(q.g)).length === 3, q.cant);
    const weeks = await withFile(
        "weeks.csv",
        [
          ["plot", "Week 1", "Week 2", "Week 3"],
          ["A", 1, 2, 4],
          ["B", 1, 3, 6],
        ],
        "# Growth\n\nB grew more.",
      ),
      w = ask(weeks, {
        kind: "dots",
        title: "Plot B grew more",
        measure: "Average height, cm",
        file: { table: "weeks.csv", y: ["Week 1", "Week 2", "Week 3"], x: "plot", how: "average" },
        oneIs: "plot",
      });
    is("weeks are a course, and no goes at one reading", !w.g, "drawn");
  }

  /* ---------- What a plan leaves out isn't in a share's whole ---------- */
  {
    const l: (string | number)[][] = [["id", "q1", "q2"]];
    for (let i = 0; i < 100; i++) l.push([i + 1, i < 60 ? 4 : 2, i < 48 ? 5 : i < 90 ? 1 : 99]);
    const m = await withFile("placement.csv", l, "# Placement\n\nOf those who answered, 60% agreed with q1 and 53% with q2."),
      q = ask(m, {
        kind: "dots",
        title: "Fewer agreed with the second statement, 53%",
        measure: "Share who agreed, %",
        file: {
          table: "placement.csv",
          y: ["q1", "q2"],
          times: "100",
          how: "share",
          values: ["4", "5"],
          leaveOut: [{ column: "q2", values: ["99"] }],
        },
        oneIs: "statement",
      });
    is("48 of the 90 who answered are 53%", q.v.map((v) => Math.round(v ?? 0)).includes(53) && q.v.length === 2, q.cant, q.v.join());
  }

  /* ---------- Names along the bottom, and answers nobody gave ---------- */
  {
    const l: (string | number)[][] = [["entry", "sample_point", "signed"]];
    for (const [k, y] of [1845, 1855, 1865].entries()) for (let i = 0; i < 10; i++) l.push([`${y}-${i}`, `sample ${y}`, i < 4 + 2 * k ? "s" : "x"]);
    const m = await withFile("register.csv", l, "# Signing\n\nIn 1845 40% signed, and in 1865 80%."),
      q = ask(m, {
        kind: "lines",
        title: "Twice as many signed by 1865, 80%",
        measure: "Share who signed, %",
        acrossName: "Year of the sample",
        file: {
          table: "register.csv",
          y: "signed",
          x: "sample_point",
          how: "share",
          values: ["s"],
          times: "100",
          called: [1845, 1855, 1865].map((y) => ({ value: `sample ${y}`, name: `${y}` })),
        },
      });
    is("the plan's names stand along the bottom", !!q.g && steps(read(q.g)).join() === "1845,1855,1865", q.cant, q.g && steps(read(q.g)).join());
  }

  /* ---------- Letters that aren't units, and a title's own number ---------- */
  {
    const m = await wrote(
        "# Variances\n\n| Variance | £ |\n|---|---|\n| Favourable | 12,000 |\n| Adverse | 20,620 |\n\nThe favourable ones come to £12,000 and the adverse ones to £20,620.",
      ),
      q = ask(m, {
        kind: "dots",
        title: "£20,620 of losses beat £12,000 of gains",
        measure: "Variances against budget, £",
        rows: [
          ["Favourable (F)", "12,000"],
          ["Adverse (A)", "20,620"],
        ],
        strong: ["Favourable (F)", "Adverse (A)"],
      });
    is("favourable and adverse aren't farads and amperes", !!q.g, q.cant);
    if (q.g)
      is(
        "the one whose number the title says first is dark",
        names(read(q.g))[darkRows(read(q.g))[0]!] === "Adverse (A)",
        darkRows(read(q.g)).join(),
      );
    const units = ask(await wrote("# Two\n\n| x | v |\n|---|---|\n| Voltage | 5 |\n| Current | 2 |\n"), {
      kind: "dots",
      rows: [
        ["Voltage (V)", "5"],
        ["Current (A)", "2"],
      ],
    });
    is("volts beside amperes are still refused", /different units/.test(units.cant), units.cant);
  }
  {
    const m = await wrote(
        "# Footfall\n\nIn the free towns the monthly average went from 94.1 to 98.1 thousand, and in the others from 92.8 to 94.3 thousand.",
      ),
      two = (title: string) =>
        ask(m, {
          kind: "pairs",
          title,
          measure: "Average monthly footfall, thousands of visits",
          across: ["Before", "After"],
          rows: [
            ["Free-parking towns", "94.1", "98.1"],
            ["Control towns", "92.8", "94.3"],
          ],
          strong: ["Free-parking towns"],
          oneIs: "town group",
        });
    is(
      "how much more one went up than the other can be said",
      !!two("Free-parking towns rose 2.5 thousand more than control towns").g,
      two("Free-parking towns rose 2.5 thousand more than control towns").cant,
    );
    is("but no other number", !two("Free-parking towns rose 3.5 thousand more than control towns").g, "drawn");
  }
  {
    const m = await wrote(
        "# Bins\n\nThe posters cut contamination by 6.1 points more in North. In South it was 9.4 before.\n\n| Hall | % |\n|---|---|\n| North | 16.5 |\n| South | 19.0 |\n",
      ),
      t = (title: string) =>
        ask(m, {
          kind: "dots",
          title,
          measure: "Contamination, %",
          rows: [
            ["South", "19.0"],
            ["North", "16.5"],
          ],
          strong: ["North"],
        });
    is(
      "6 points are the write-up's 6.1",
      !!t("Posters cut contamination 6 points more in North").g,
      t("Posters cut contamination 6 points more in North").cant,
    );
    is("9 points aren't its 9.4", !t("Contamination was 9 before in the South").g, "drawn");
  }
  {
    const w = await withFile(
        "evm.csv",
        [
          ["Week", "Planned", "Earned", "Actual"],
          [1, 1000, 1000, 1020],
          [2, 9000, 7000, 8200],
          [3, 21000, 17730, 19930],
        ],
        "# Refit\n\nBy week 3 £17,730 of the £21,000 planned had been earned.",
      ),
      q = ask(w, {
        kind: "lines",
        title: "£17,730 of £21,000 planned was done by week 3",
        measure: "Money, £",
        acrossName: "Week",
        file: { table: "evm.csv", y: ["Planned", "Earned", "Actual"], x: "Week", how: "each" },
      });
    is(
      "the two lines whose last numbers the title gives are dark",
      !!q.g &&
        darkRows(read(q.g))
          .map((k) => names(read(q.g!))[k])
          .sort()
          .join() === "Earned,Planned",
      q.cant,
      q.g && darkRows(read(q.g)).join(),
    );
  }

  /* ---------- Very small numbers ---------- */
  is(
    "a power of ten is written as one",
    inPowers("8.3e-4") === "8.3\u00a0\u00d7\u00a010\u207b\u2074" && inPowers("1.2E+06 cells") === "1.2\u00a0\u00d7\u00a010\u2076 cells",
    inPowers("8.3e-4"),
  );
  is("and nothing else is", inPowers("0.0012") === "0.0012" && inPowers("Type 2e") === "Type 2e");
  is(
    "the check of the finished picture reads it back",
    Math.abs(valueOf("8.3\u00a0\u00d7\u00a010\u207b\u2074") - 8.3e-4) < 1e-12 &&
      valueOf("10\u207b\u2074") === 1e-4 &&
      Math.abs(stepOf("8.3\u00a0\u00d7\u00a010\u207b\u2074") - 1e-5) < 1e-12,
    valueOf("8.3\u00a0\u00d7\u00a010\u207b\u2074"),
    stepOf("8.3\u00a0\u00d7\u00a010\u207b\u2074"),
  );
});
