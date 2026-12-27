import { test } from "@playwright/test";
import { read } from "../lib/graphs/forms/all";
import { is as says } from "./graphs";
import { headed, readCsv } from "../lib/graphs/read";
import { toTable } from "../lib/graphs/table";
import { ask, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

/**
 * Round 40, headings: two rows of them read as one, lines over a table that are no heading, and a log that runs past midnight. Every rule stands beside a file that looks like
 * it and stays as it was. Every file here is made up.
 */
test("round 40, headings", async () => {
  const is = (name: string, ok: boolean, got?: unknown) => says(name, ok, typeof got === "string" ? got : JSON.stringify(got));
  const csv = (rows: (string | number)[][], sep = ",") => rows.map((r) => r.join(sep)).join("\n"),
    heads = (rows: (string | number)[][]) => readCsv(csv(rows), "a.csv")[0]!,
    sheet = (rows: (string | number)[][], merges: [number, number, number][] = [], at?: number[]) => {
      const grid = rows.map((r) => r.map(String));
      return headed(
        grid,
        { kind: "sheet", file: "a.xlsx" },
        {
          at,
          merged: (r, c) => {
            const m = merges.find(([q, a, b]) => q === r && c >= a && c <= b);
            return m ? grid[m[0]]![m[1]] : undefined;
          },
        },
      )[0]!;
    },
    names = (t: { head: string[] }, want: string) => t.head.join("; ") === want,
    num = (n: number, ...f: ((i: number) => string | number)[]) => Array.from({ length: n }, (_, i) => f.map((g) => g(i)));

  {
    // One size in two units, and a blank whose unit is of something else.
    const body = num(
        5,
        (i) => `Oak ${i}`,
        (i) => 98 + i * 9,
        (i) => 980 + i * 90,
        (i) => 14 + i,
        (i) => 14000 + i * 1000,
      ),
      t = heads([["Tree", "Girth", "", "Mass", ""], ["", "cm", "mm", "kg", "g"], ...body]);
    is("a name over two units of it", names(t, "Tree; Girth (cm); Girth (mm); Mass (kg); Mass (g)"), t.head);
    const u = heads([["Tree", "Girth", "", "Mass", ""], ["", "cm", "kg", "g", "cm"], ...body]);
    is("a blank over a weight is no girth", !u.head.some((h) => /girth \(kg\)|mass \(cm\)/i.test(h)), u.head);
  }
  {
    // "units" at the start of the row of units.
    const body = num(
        5,
        (i) => `Road ${i}`,
        (i) => 6 + i,
        (i) => 20 + i,
      ),
      t = toTable(heads([["Location", "PM10", "NO2"], ["units", "ug/m3", "ppb"], ...body]), "T1", [])!;
    is("units at the start of a row of units is no place", t.n === 5 && t.cols[1]!.unit === "ug/m3", t.cols);
    const u = toTable(heads([["Block", "Rooms", "Beds"], ["Units", "12", "40"], ...body]), "T1", [])!;
    is("a block called Units is one", u.n === 6 && u.cols[0]!.raw[0] === "Units", u.cols[0]);
  }
  {
    const t = heads([
      ["Timing gates"],
      ["Test", "6 x 30 m"],
      ["Units", "s"],
      ["Runner", "First", "Second"],
      ...num(
        5,
        (i) => `P${i}`,
        (i) => 4.8 + i / 10,
        (i) => 4.9 + i / 10,
      ),
    ]);
    is("a line that says what everything is in keeps its first word", t.over?.includes("Units,s") === true && names(t, "Runner; First; Second"), t);
  }
  {
    // Two years, each over its spring and its autumn.
    const t = heads([
      ["", 2024, "", 2025, ""],
      ["Wood", "Spring", "Autumn", "Spring", "Autumn"],
      ...num(
        5,
        (i) => `W${i}`,
        (i) => 5 + i,
        (i) => 9 - i,
        (i) => 6 + i,
        (i) => 4 + i,
      ),
    ]);
    is("years over seasons", names(t, "Wood; 2024 / Spring; 2024 / Autumn; 2025 / Spring; 2025 / Autumn") && t.rows.length === 5, t);
  }
  /* Names over units, and names over how each was taken. */
  {
    const a = heads([
      ["dist", "Alder", "Holly", "Fern", "remarks"],
      ["(m)", "(ref)", "n", "n", ""],
      ...num(
        8,
        (i) => i * 5,
        (i) => 90 + i,
        (i) => i + 3,
        (i) => 20 - i,
        () => "",
      ),
    ]);
    is("names over units and counts", names(a, "dist (m); Alder (ref); Holly (n); Fern (n); remarks") && a.rows.length === 8, a.head);
    const b = heads([
      ["tube", "conc", "X20", "X20", "X20"],
      ["", "mg/L", "r1", "r2", "r3"],
      ...num(
        6,
        (i) => `T${i}`,
        (i) => i / 2,
        (i) => i,
        (i) => i + 0.1,
        (i) => i + 0.2,
      ),
    ]);
    is("one name over three goes", names(b, "tube; conc (mg/L); X20 / r1; X20 / r2; X20 / r3"), b.head);
    const c = sheet([
      ["f", "in", "out"],
      ["Hz", "mm pk", "mm pk"],
      ...num(
        8,
        (i) => i + 3,
        (i) => 0.2 + i / 90,
        (i) => 0.3 + i / 50,
      ),
    ]);
    is("a unit with a word beside it", names(c, "f (Hz); in pk (mm); out pk (mm)"), c.head);
    const t = toTable(c, "T1", [])!;
    is(
      "and the unit is the readings' own",
      t.cols[1]!.unit === "mm" && t.cols[0]!.unit === "Hz",
      t.cols.map((q) => q.unit),
    );
    // The opposites: a first row of the table with words where its numbers would be, a plain row of units, and headings one row deep.
    const d = heads([
      ["Village", "Shops", "Pubs"],
      ["Ashwell", "shut", "shut"],
      ...num(
        6,
        (i) => `V${i}`,
        (i) => i + 2,
        (i) => i + 1,
      ),
    ]);
    is("a first place with nothing open is a row", names(d, "Village; Shops; Pubs") && d.rows.length === 7, d.head);
    const e = heads([
      ["bed", "soil", "yield"],
      ["B0", "clay", "none"],
      ...num(
        6,
        (i) => `B${i + 1}`,
        () => "loam",
        (i) => i + 1,
      ),
    ]);
    is("so is a bed that gave none", names(e, "bed; soil; yield") && e.rows.length === 7, e.head);
    const f = heads([
      ["Time", "Load", "Sag"],
      ["(s)", "(kN)", "(mm)"],
      ...num(
        9,
        (i) => i,
        (i) => i * 2,
        (i) => i / 10,
      ),
    ]);
    is("a full row of units is read where it always was", names(f, "Time; Load; Sag") && f.rows.length === 10, f.head);
    const g = sheet([
      ["Slate tiles", "wet day", ""],
      ["Tile", "Weight", "Width"],
      ...num(
        6,
        (i) => i + 1,
        (i) => 300 + i,
        (i) => 20 + i,
      ),
    ]);
    is("a line of settings over the headings joins no name", names(g, "Tile; Weight; Width") && g.over?.length === 1, g);
  }
  /* Groups over their parts: joined cells in a sheet, blanks in a CSV. */
  {
    const a = heads([
      ["", "Before", "", "After", ""],
      ["Bed", "Mean", "SD", "Mean", "SD"],
      ...num(
        6,
        (i) => `B${i}`,
        (i) => 10 + i,
        (i) => 1 + i / 10,
        (i) => 14 + i,
        (i) => 2 + i / 10,
      ),
    ]);
    is("a blank after a group's name takes it", names(a, "Bed; Before / Mean; Before / SD; After / Mean; After / SD"), a.head);
    const b = sheet(
      [
        ["", "Dose (mg)"],
        ["Mouse", 0, 5, 10, 20],
        ...num(
          6,
          (i) => `M${i}`,
          (i) => 10 + i,
          (i) => 12 + i,
          (i) => 14 + i,
          (i) => 17 + i,
        ),
      ],
      [[0, 1, 4]],
    );
    is("doses under their name", names(b, "Mouse; Dose 0; Dose 5; Dose 10; Dose 20") && !!b.over?.includes("Dose (mg)"), b);
    is("and the readings aren't in the doses' unit", !toTable(b, "T1", [])!.cols[2]!.unit, toTable(b, "T1", [])!.cols[2]!.unit);
    const c = heads([
      ["", "Kits sold", "Kits sold", ""],
      ["shop", 2024, 2025, "notes"],
      ...num(
        6,
        (i) => `S${i}`,
        (i) => 400 + i,
        (i) => 420 + i,
        () => "",
      ),
    ]);
    is("years under a name written over each", names(c, "shop; Kits sold / 2024; Kits sold / 2025; notes"), c.head);
    const d = sheet(
      [
        ["", "Year 7", "", "Year 8", ""],
        ["", "Boys", "Girls", "Boys", "Girls"],
        ["School", "mean", "mean", "mean", "mean"],
        ...num(
          6,
          (i) => `S${i}`,
          (i) => 30 + i,
          (i) => 31 + i,
          (i) => 40 + i,
          (i) => 42 + i,
        ),
      ],
      [
        [0, 1, 2],
        [0, 3, 4],
      ],
    );
    is("three rows of them", names(d, "School; Year 7 / Boys / mean; Year 7 / Girls / mean; Year 8 / Boys / mean; Year 8 / Girls / mean"), d.head);
    // The opposites: a first row whose name stands under a blank corner, and a heading with a hole in it.
    const e = heads([
      ["", "Kits sold", "Kits lent"],
      ["Ashwell", 40, 12],
      ...num(
        6,
        (i) => `S${i}`,
        (i) => 40 + i,
        (i) => 12 + i,
      ),
    ]);
    is("a row of numbers under a blank corner is a row", names(e, "; Kits sold; Kits lent") && e.rows.length === 7, e.head);
    const f = heads([
      ["day", "rain", "", "wind"],
      ...num(
        8,
        (i) => i + 1,
        (i) => i,
        () => "",
        (i) => 20 - i,
      ),
    ]);
    is("a blank heading with nothing under it takes no name", names(f, "day; rain; ; wind"), f.head);
  }
  /* A survey tool's codes, questions and its own row of marks. */
  {
    const rows = num(
        8,
        (i) => `2025-03-0${i + 1}`,
        (i) => 18 + (i % 4),
        (i) => (i % 2 ? "Bus" : "Car"),
        (i) => 1 + (i % 5),
      ),
      q = ["Start Date", "How old are you?", "How do you usually travel?", "How far do you agree - The bus is cheap"],
      a = readCsv(csv([["StartDate", "Q1", "Q2", "Q3_1"], q, ...rows]), "s.csv")[0]!,
      b = readCsv(
        csv([["StartDate", "Q1", "Q2", "Q3_1"], q, ["start", "QID1", "QID2", "QID3"].map((k) => `"{""ImportId"":""${k}""}"`), ...rows]),
        "s.csv",
      )[0]!;
    is("the questions are the headings, and the codes stay with them", names(b, q.join("; ")) && b.codes?.[2] === "Q2" && b.rows.length === 8, b);
    is("with or without the tool's own third row", names(a, q.join("; ")) && a.rows.length === 8, a);
    const c = readCsv(
      csv([
        ["id", "best", "worst"],
        ["1", "Why is it so far away?", "The long wait"],
        ["2", "Tea", "No seats"],
        ["3", "Staff", "Cold"],
      ]),
      "s.csv",
    )[0]!;
    is("one person's question is an answer", names(c, "id; best; worst") && c.rows.length === 3, c.head);
  }
  /* Limits and what is usual, over a log kept by hand. */
  {
    const log = num(
        9,
        (i) => i + 1,
        (i) => 7.6 + (i % 5) / 10,
        (i) => 24 + (i % 4) / 2,
        (i) => (i % 3 ? "" : "y"),
        () => "",
        () => "",
      ),
      top = [
        ["Tank 5 checks", "", ""],
        ["RING SAM if:", "pH >8.4 or <7.2", "temp >27"],
        ["usual", "7.6-8.0", "24-26"],
      ],
      a = sheet([...top, ["day", "pH", "temp", "fed", "water change", "notes"], ...log], [], [1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    is("limits with a gap under them are no heading", names(a, "day; pH; temp; fed; water change; notes") && a.rows.length === 9, a.head);
    is("and stay as lines over the table", a.over?.length === 3, a.over);
    // The opposite: a gap under the headings themselves, and a small table over a larger one.
    const b = sheet(
      [
        ["day", "pH", "temp"],
        ...num(
          8,
          (i) => i + 1,
          (i) => 7 + i / 10,
          (i) => 24 + i,
        ),
      ],
      [],
      [1, 3, 4, 5, 6, 7, 8, 9, 10],
    );
    is("a blank row under the headings is only a blank row", names(b, "day; pH; temp") && b.rows.length === 8, b.head);
    const c = sheet(
      [
        ["Town", "Shops", "Cafes"],
        ["Ely", 4, 2],
        ["Diss", 5, 3],
        ["Holt", 6, 1],
        ["Town", "Banks", "Parks"],
        ["Ely", 2, 1],
        ["Diss", 3, 4],
        ["Holt", 1, 1],
        ["Wells", 2, 5],
      ],
      [],
      [1, 2, 3, 4, 6, 7, 8, 9, 10],
    );
    is("a table of three rows over another still stands", c.head[1] === "Shops", c.head);
  }
  /* The same heading three times over. */
  {
    const t = toTable(
      heads([
        ["who", "try", "try", "try", "try"],
        ...num(
          5,
          (i) => `P${i}`,
          (i) => i + 1.5,
          (i) => i + 2.5,
          (i) => i + 3.5,
          (i) => i + 4.5,
        ),
      ]),
      "T1",
      [],
    )!;
    is(
      "the third of a name is number 3",
      t.cols
        .map((c) => c.name)
        .join("; ")
        .startsWith("who; try; try 2; try 3; try 4"),
      t.cols.map((c) => c.name),
    );
  }
  /* Readings through a night, with only the time beside each. */
  {
    const night = [14, 16, 18, 20, 22, 23, 1, 3, 6, 9, 12, 14],
      draw = async (hours: number[], how: "each" | "average" = "each") =>
        ask(
          await withFile(
            "calf.csv",
            [["time", "temp_C"], ...hours.map((h, i) => [`${String(h).padStart(2, "0")}:00`, (39.9 - i / 10).toFixed(1)])],
            "# The calf\n\nIts temperature fell.",
          ),
          {
            kind: "lines",
            title: "The calf's temperature fell",
            measure: "Temperature, \u00b0C",
            acrossName: "Time of day",
            file: { table: "calf.csv", y: ["temp_C"], x: "time", how },
          },
        );
    // Since round 41 such a log runs on past midnight, so that no hour of the second day stands on one of the first.
    const slept = await draw(night),
      places = slept.g ? [...read(slept.g).val("at")] : [];
    is(
      "a night with no days beside its times is never drawn as one day",
      places.join() === "14,16,18,20,22,23,25,27,30,33,36,38",
      slept.cant || places.join(),
    );
    const again = await draw([6, 9, 13, 20, 6, 9, 13, 20, 6, 9, 13, 20]);
    is(
      "three days of the same hours are averaged hour by hour, and it says so",
      !again.cant && /the 3 readings behind each average/.test(again.words),
      again.cant || again.words.slice(0, 200),
    );
    is("one day's times are drawn", !(await draw([6, 8, 9, 11, 14, 15, 18, 22])).cant, (await draw([6, 8, 9, 11, 14, 15, 18, 22])).cant);
    const thrice = [6, 9, 13, 20, 6, 9, 13, 20, 6, 9, 13, 20];
    is("three days averaged by the time of day are too", !(await draw(thrice, "average")).cant, (await draw(thrice, "average")).cant);
  }
});
