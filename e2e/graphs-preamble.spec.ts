import { test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { headed, readCsv, type Grid, type RawTable } from "../lib/graphs/read";
import { opening } from "../lib/graphs/preamble";
import { readAll } from "../lib/graphs/read-all";
import { planOf } from "../lib/graphs/paper";
import { is as check } from "./graphs";

/** A file that opens with notes: loggers, lab machines, R and SPSS, a title typed over a sheet. The headings are found, and the notes are kept as notes. */
test("a file that opens with notes: the headings are found and the notes are kept", async () => {
  const is = (what: string, good: boolean, got?: unknown) =>
    check(what, good, got === undefined ? "" : (JSON.stringify(got) ?? String(got)).slice(0, 500));
  const csv = (l: string[]): RawTable => readCsv(l.join("\n"), "a.csv", [])[0]!,
    same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const rows = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i));
  const reads = (what: string, l: string[], head: string[], n: number, over: RegExp[] = []) => {
    const t = csv(l);
    is(`${what}: headings`, same(t.head, head), t.head);
    is(`${what}: rows`, t.rows.length === n, [t.rows.length, t.rows.slice(0, 2)]);
    is(`${what}: notes`, (t.over ?? []).length >= over.length && over.every((q) => (t.over ?? []).some((s) => q.test(s))), t.over);
  };

  const soil = rows(8, (i) => `${i * 5},${40 + i}.2,${7 - i / 10}`);
  reads(
    "a note with as many commas as the table",
    ["Pit 4, spade, total depth 40 cm", "Read every 5 cm. 0 = grass", "", "depth_cm,moisture_pct,ph", ...soil],
    ["depth_cm", "moisture_pct", "ph"],
    8,
    [/^Pit 4, spade, total depth 40 cm$/, /0 = grass/],
  );
  reads(
    "the same with no blank line",
    ["Pit 4, spade, total depth 40 cm", "Read every 5 cm. 0 = grass", "depth_cm,moisture_pct,ph", ...soil],
    ["depth_cm", "moisture_pct", "ph"],
    8,
    [/Pit 4/],
  );
  reads(
    "one note with more commas than the table",
    ["Pit 4, dug by hand, on 3 May, in light rain, by two people", "depth_cm,moisture_pct,ph", ...soil],
    ["depth_cm", "moisture_pct", "ph"],
    8,
    [/light rain/],
  );
  reads(
    "R writes its method after a hash",
    ["# kmeans, centred and scaled. Variance explained: 61.2%, 14.0%", "plot,wood,axis1,axis2", ...rows(8, (i) => `P${i},Ash,${i}.1,-0.${i}`)],
    ["plot", "wood", "axis1", "axis2"],
    8,
    [/^kmeans, centred/],
  );
  reads(
    "numpy puts the headings after a hash",
    ["# run 7, bench 2", "# time,volts,amps", ...rows(8, (i) => `${i},${i}.5,0.${i}`)],
    ["time", "volts", "amps"],
    8,
    [/run 7/],
  );
  reads(
    "a logger's list of settings",
    [
      "Logger,HB-20",
      "Serial number,20871445",
      "Start,03/05/2025 09:00",
      "Interval,300",
      "",
      "Date,Time,Temp (C),RH (%)",
      ...rows(10, (i) => `03/05/2025,09:${10 + i},${18 + i / 10},${50 + i}`),
    ],
    ["Date", "Time", "Temp (C)", "RH (%)"],
    10,
    [/Serial number,20871445/],
  );
  reads(
    "a logger whose table is two columns wide",
    ["Logger,HB-20", "Serial number,20871445", "Interval,300", "", "Time,Temp (C)", ...rows(12, (i) => `09:${10 + i},${18 + i / 10}`)],
    ["Time", "Temp (C)"],
    12,
    [/Interval,300/],
  );
  reads(
    "twenty-five lines of settings",
    [...rows(25, (i) => `Setting ${i}: value ${i}`), "Time;Load;Stretch", ...rows(12, (i) => `${i};${i * 2},5;0,${i}`)],
    ["Time", "Load", "Stretch"],
    12,
    [/Setting 24/],
  );
  reads("Excel's own first line", ["sep=;", "Town;Shops;Cafes", "Ely;40;12", "Diss;22;7", "Holt;18;9"], ["Town", "Shops", "Cafes"], 3);
  reads("a title over a table", ["Shops by town 2024,,", "Town,Shops,Cafes", "Ely,40,12", "Diss,22,7", "Holt,18,9"], ["Town", "Shops", "Cafes"], 3, [
    /^Shops by town 2024$/,
  ]);
  reads(
    "a units row stays under the headings",
    ["Tank A, checked daily, by hand", "", "day,oxygen,nitrate", ",mg/l,mg/l", ...rows(6, (i) => `${i},${8 + i / 10},${i}`)],
    ["day", "oxygen", "nitrate"],
    7,
    [/Tank A/],
  );
  reads(
    "a machine's settings, three to a line",
    [
      "Method,Bend,4 mm/min",
      "Bar,2 of 5",
      "Width,6.02,mm",
      "Depth,3.01,mm",
      "Span,50.0,mm",
      "",
      "Time,Load,Sag",
      "(s),(kN),(mm)",
      ...rows(30, (i) => `${i},${i}.1,0.${i}`),
    ],
    ["Time", "Load", "Sag"],
    31,
    [/Span,50.0,mm/],
  );
  reads(
    "a units row with words in it",
    ["Weir readings, my own", "Place,km from source,Oct,Nov", ",km,mg/l N,mg/l N", ...rows(6, (i) => `P${i},${i},1.${i},2.${i}`)],
    ["Place", "km from source", "Oct", "Nov"],
    7,
    [/Weir/],
  );

  // What has no notes is read as before.
  reads("a plain file", ["Town,Shops,Cafes", "Ely,40,12", "Diss,22,7"], ["Town", "Shops", "Cafes"], 2);
  reads("years for headings", ["Town,2023,2024", "Ely,40,12", "Diss,22,7", "Holt,9,3"], ["Town", "2023", "2024"], 3);
  reads(
    "a first row with a gap in it",
    ["Town,Shops,Cafes", "Ely,closed,closed", "Diss,22,7", "Holt,9,3", "Wells,9,4"],
    ["Town", "Shops", "Cafes"],
    4,
  );
  reads(
    "words in the first row of answers",
    ["name,job,score", "Ann,Clerk,none", "Bo,Cook,4", "Cy,Clerk,6", "Di,Cook,7"],
    ["name", "job", "score"],
    4,
  );
  reads("no headings at all", ["1,2,3", "4,5,6", "7,8,9"], ["Column 1", "Column 2", "Column 3"], 3);
  reads("a hash for a heading", ["#,name,score", "1,Ann,4", "2,Bo,5", "3,Cy,7"], ["#", "name", "score"], 3);
  is(
    "a survey's codes stay over its questions",
    opening([
      ["Q1", "Q2", "Q3"],
      ["How old are you?", "Hours slept", "Cups"],
      ["20", "7", "1"],
      ["21", "6", "2"],
      ["22", "8", "0"],
    ])?.h !== 1,
  );
  is(
    "joined headings over two rows stay two",
    opening([
      ["", "Before", "", "After", "", "Later", ""],
      ["Bed", "Mean", "SD", "Mean", "SD", "Mean", "SD"],
      ...["A", "B", "C"].map((n) => [n, "1", "2", "3", "4", "5", "6"]),
    ]) === null,
  );
  is(
    "two small tables on one sheet: the first stands",
    (opening(
      [
        ["Town", "Shops"],
        ["Ely", "4"],
        ["Diss", "5"],
        ["Town", "Cafes"],
        ["Ely", "2"],
        ["Diss", "3"],
      ],
      [1, 2, 3, 5, 6, 7],
    )?.h ?? 0) === 0,
  );
  {
    // A sheet, where the note is one cell or several.
    const t = headed(
      [
        ["Beach survey", "", ""],
        ["Tide out", "wind light", ""],
        ["Point", "Pebbles", "Shells"],
        ["1", "40", "3"],
        ["2", "33", "5"],
        ["3", "20", "8"],
      ],
      { kind: "sheet", file: "b.xlsx", part: "Sheet1" },
    )[0]!;
    is("a sheet with a title and a line of notes", same(t.head, ["Point", "Pebbles", "Shells"]) && t.over?.length === 2, t);
  }
  {
    // The model is shown the headings and the notes, and a number is found under its own heading.
    const enc = new TextEncoder(),
      file = [
        "Pit 4, spade, total depth 400 cm",
        "Read every 5 cm. 0 = grass",
        "",
        "depth_cm,moisture_pct,ph",
        ...rows(80, (i) => `${i * 5},${40 + i / 2},${(7 - i / 100).toFixed(2)}`),
      ].join("\n");
    const p = await planOf([
      { name: "report.md", bytes: enc.encode("Moisture rose with depth in the pit.") },
      { name: "pit.csv", bytes: enc.encode(file) },
    ]);
    is("the card has the headings", /"depth_cm" /.test(p.user) && !/"spade"|"Column 4"/.test(p.user), p.user.slice(-600));
    is("the card has the notes", /Pit 4, spade, total depth 400 cm/.test(p.user), p.user.slice(-700));
    const m = await readAll([{ name: "pit.csv", bytes: enc.encode(file) }]);
    is(
      "depth's unit is its heading's",
      m.tables[0]?.cols[0]?.unit === "cm",
      m.tables[0]?.cols.map((c) => [c.name, c.unit]),
    );
  }
  for (const [h, want] of [
    ["% of pupils", "% of pupils"],
    ["% depth", "depth"],
  ] as const) {
    // A heading of a percentage keeps its sign, and one marked as a note loses it.
    const m = await readAll([{ name: "a.csv", bytes: new TextEncoder().encode([`${h},Books`, "10,1", "20,4", "30,9", "40,15"].join("\n")) }]);
    is(
      `"${h}" is read as "${want}"`,
      m.tables[0]?.cols[0]?.name === want,
      m.tables[0]?.cols.map((c) => c.name),
    );
  }
  void readFileSync;
  void (0 as unknown as Grid);
});
