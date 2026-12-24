import { test } from "@playwright/test";
/* eslint-disable @typescript-eslint/no-explicit-any -- answers that don't fit their type are what this spec is about */
import { askAgain, graphOf, planOf } from "../lib/graphs/graph5";
import { is } from "./graphs";

/** Nothing the graph code is handed may make it throw: odd answers, odd write-ups, broken files, in every mix of the three. */
test("rubbish in never throws", async () => {
  test.setTimeout(240_000);
  const T = (name: string, s: string) => ({ name, bytes: new TextEncoder().encode(s) });
  const tryIt = async (what: string, f: () => unknown) => {
    let why = "";
    try {
      await f();
    } catch (e) {
      why = String(e).slice(0, 200) || "threw";
    }
    is(what, !why, why);
  };
  const md =
    "# Tea\n\nWe timed three teas.\n\n| Tea | Minutes | People |\n|---|---|---|\n| Assam | 3 | 10 |\n| Mint | 5 | 12 |\n| Green | 2 | 9 |\n\nAssam took 3 minutes.\n";
  const sets = [
    [T("a.md", md)],
    [],
    [T("a.md", "")],
    [T("a.csv", "x\n")],
    [T("x.csv", "a,b\n1,2\n3,4\n5,6\n7,8")],
    [T("a.md", md), T("b.csv", "Tea,Minutes\nAssam,3\nAssam,4\nMint,5\nMint,6\nGreen,2\nGreen,1\n")],
    [T("a.xlsx", "PK not a workbook")],
    [T("a.pdf", "%PDF-1.4 broken")],
    [T("", "")],
    [{ name: "x.docx", bytes: new Uint8Array([80, 75, 3, 4, 0, 0, 0]) }],
    [T("a.md", "\u0000\uFFFF\uD800 | | |\n|---|\n|")],
    [T("a.csv", Array.from({ length: 900 }, (_, i) => `r${i},${i % 7},${Math.sin(i)}`).join("\n"))],
  ] as const;
  const base: any = {
    finding: "Assam took 3 minutes",
    kind: "dots",
    measure: "Minutes",
    across: [],
    acrossName: "",
    rows: [
      { name: "Assam", values: ["3"] },
      { name: "Mint", values: ["5"] },
      { name: "Green", values: ["2"] },
    ],
    rowIs: "tea",
    rowsAre: "teas",
    strong: ["Mint"],
    limit: { value: "", name: "", on: "" },
    title: "Mint took longest, at 5 minutes",
    note: { text: "", on: "", at: "" },
    tested: "",
    file: { table: "", form: "", x: "", y: [], by: "", groups: [], mark: "" },
  };
  const junk: unknown[] = [
    null,
    undefined,
    0,
    -1,
    NaN,
    Infinity,
    "",
    "x",
    [],
    {},
    [null],
    { a: 1 },
    true,
    "\u0000",
    "a".repeat(20000),
    [[["1"]]],
    { toString: null },
    Symbol.iterator,
    () => 1,
    new Date(NaN),
    BigInt(10),
    "-3",
    "1e999",
    "../../x",
    "__proto__",
    "constructor",
    "{F1}",
    "\u2212",
    "½",
    "3\n4",
  ];
  for (const [k, files] of sets.entries()) {
    let p: any;
    await tryIt(`planOf set ${k}`, async () => {
      p = await planOf(files as any);
    });
    if (!p) continue;
    for (const [a, x] of junk.entries()) {
      await tryIt(`set ${k} answer junk ${a}`, () => {
        graphOf(p.paper.m, p.paper, x);
        askAgain(x as any, p.paper);
      });
      for (const key of Object.keys(base))
        await tryIt(`set ${k} ${key} = junk ${a}`, () => {
          graphOf(p.paper.m, p.paper, { ...base, [key]: x });
          askAgain({ ...base, [key]: x }, p.paper);
        });
    }
    for (const kind of ["dots", "pairs", "lines", "shares", "grid", "cloud", "dates", "none", "bars", "toString"])
      for (const across of [[], ["Before"], ["Before", "After"], ["1", "2", "3"], ["Before", "Before"], ["", ""], ["constructor", "__proto__"]])
        for (const w of [0, 1, 2, 3, 9])
          await tryIt(`set ${k} ${kind} ${across.length} across, ${w} values`, () => {
            const raw = {
              ...base,
              kind,
              across,
              rows: base.rows.map((r: any, i: number) => ({
                name: i === 2 && w === 9 ? "Assam" : r.name,
                values: Array.from({ length: w }, (_, j) => ["3", "5", "", "x", "2019-01-01", "-2", "1,000", "50%", "0"][(i + j) % 9]),
              })),
            };
            graphOf(p.paper.m, p.paper, raw);
            askAgain(raw, p.paper);
          });
    for (const file of [
      { table: "a.csv", form: "strip", x: "", y: ["Minutes"], by: "Tea", groups: [], mark: "Mint" },
      { table: "nope", form: "scatter", x: "x", y: ["y"], by: "", groups: ["z"], mark: "" },
      { table: "b.csv", form: "strip", x: "Tea", y: ["Tea"], by: "Minutes", groups: ["Tea"], mark: "" },
      { table: "b.csv", form: "line", x: "Minutes", y: ["Minutes", "Minutes"], by: "Tea", groups: ["Tea", "Tea"], mark: "Assam" },
    ])
      await tryIt(`set ${k} file ${file.form}`, () => {
        graphOf(p.paper.m, p.paper, { ...base, file });
        graphOf(p.paper.m, p.paper, { ...base, kind: "none", rows: [], file });
      });
  }
  for (const m of [null, undefined, {}, { tables: null }, []])
    await tryIt(`material ${String(m)}`, () => {
      graphOf(m as any, m as any, base);
      graphOf(m as any, null as any, null);
    });
});
