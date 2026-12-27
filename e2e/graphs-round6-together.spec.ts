import { test } from "@playwright/test";
import { textTables } from "../lib/graphs/text-tables";
import { is } from "./graphs";

test("a whole table on one line, as text pasted out of a PDF often is", async () => {
  /** A whole table on one line, as text pasted out of a PDF often is. */
  const equal = (what: string, got: unknown, want: unknown) => {
    const a = JSON.stringify(got),
      b = JSON.stringify(want);
    is(what, a === b, `got ${a}, not ${b}`);
  };
  const read = (t: string) => {
    const { tables, prose } = textTables(t, "report.md");
    return { tables: tables.map((q) => ({ head: q.head, rows: q.rows, caption: q.caption })), prose: prose.trim() };
  };

  equal(
    "numbers alone, every heading with its unit",
    read("Table 1 Stretch of the spring\n\nLoad (N) Run 1 (mm) Mean (mm) 0 0 0 1 4.1 4.2 2 8.3 8.2 3 12.6 12.4\n\nIt stretched evenly."),
    {
      tables: [
        {
          head: ["Load (N)", "Run 1 (mm)", "Mean (mm)"],
          rows: [
            ["0", "0", "0"],
            ["1", "4.1", "4.2"],
            ["2", "8.3", "8.2"],
            ["3", "12.6", "12.4"],
          ],
          caption: "Table 1 Stretch of the spring",
        },
      ],
      prose: "Table 1 Stretch of the spring\n\n\nIt stretched evenly.",
    },
  );
  equal("rows that open with a name", read("Height (cm) Width (cm) Oak 12 3.4 Silver birch 9 2.8 Ash 14 – Yew 8 2.2").tables, [
    {
      head: ["", "Height (cm)", "Width (cm)"],
      rows: [
        ["Oak", "12", "3.4"],
        ["Silver birch", "9", "2.8"],
        ["Ash", "14", "–"],
        ["Yew", "8", "2.2"],
      ],
    },
  ]);
  equal("a word and its number is a name", read("Load (kN) Sag (mm) Beam 1 12 3.4 Beam 2 14 3.9 Beam 3 16 4.6").tables[0]?.rows, [
    ["Beam 1", "12", "3.4"],
    ["Beam 2", "14", "3.9"],
    ["Beam 3", "16", "4.6"],
  ]);
  equal(
    "the sentence after it stays a sentence",
    read("Time (min) Heat (°C) 0 21.5 5 34.1 10 48.0 15 57.2 The water never boiled in 15 minutes.").prose,
    "The water never boiled in 15 minutes.",
  );
  equal("a caption on the same line", read("Table 2 Heat in the pan Time (min) Heat (°C) 0 21.5 5 34.1 10 48.0 15 57.2").tables, [
    {
      head: ["Time (min)", "Heat (°C)"],
      rows: [
        ["0", "21.5"],
        ["5", "34.1"],
        ["10", "48.0"],
        ["15", "57.2"],
      ],
      caption: "Table 2 Heat in the pan",
    },
  ]);
  equal("money, signs and shares", read("Cost (£) Change (%) Share (%) £1,200 -4.5 12% £900 +2.1 9% £760 0 7%").tables[0]?.rows, [
    ["£1,200", "-4.5", "12%"],
    ["£900", "+2.1", "9%"],
    ["£760", "0", "7%"],
  ]);
  const same = (what: string, t: string) => equal(what, read(t), { tables: [], prose: t });
  same("numbers that don't come out even", "Load (N) Mean (mm) 0 0 1 4.2 2 8.1 3");
  same(
    "a sentence with two lengths in it",
    "We used a rod (2 m) and a wire (3 mm) in runs 1 2 and 3 to see which would bend before the load slipped.",
  );
  same("two rows are too few", "Load (N) Mean (mm) Spread (mm) 0 0 0 1 4.2 0.3");
  same("headings without units can't be told apart", "Load Mean spread 0 0 0 1 4.2 0.3 2 8.1 0.4 3 12.2 0.5");
  same("a name that comes twice", "Height (cm) Width (cm) Oak 12 3.4 Oak 9 2.8 Ash 14 3.1 Yew 8 2.2");
  same("prose between the headings", "The beam (12 kN) was tested first. It sagged (3 mm) after 1 2 3 4 5 6 7 8 9 days of load in the workshop.");
  equal("lines of their own are read as before", read("Load (N) Mean (mm)\n0 0\n1 4.2\n2 8.1\n3 12.2").tables[0]?.rows.length, 4);
});
