import { test } from "@playwright/test";
import { is } from "./graphs";
import { ask, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

/**
 * Round 40, what a plan leaves out. A row of totals is out of the table before the plan is read, so leaving it out again asks for nothing more. A slip in the spelling,
 * a value from another column or words for a sort of row still come back to the plan. Every project here is made up.
 */
test("round 40, what a plan leaves out", async () => {
  type Leave = { column: string; values: string[] }[];
  /* Jars of jam sold at a stall on twelve Saturdays, with a line of totals under them. */
  {
    const sold = [14, 9, 11, 17, 12, 8, 15, 10, 13, 16, 7, 12],
      rows = sold.map((v, i) => [i + 1, v, i % 2 ? "rain" : "dry", i === 4 ? "Total eclipse, few came" : ""]),
      m = await withFile(
        "jam.csv",
        [["wk", "jars", "sky", "notes"], ...rows, ["TOTAL", 144, "", ""], ["AVERAGE", 12, "", ""]],
        "# Jam\n\nWe sold 144 jars on twelve Saturdays, 12 a week on average.",
      ),
      jars = (leaveOut: Leave, by = "sky") =>
        ask(m, {
          kind: "dots",
          title: "Dry Saturdays sold more jam",
          measure: "Jars of jam sold a week",
          oneIs: "week",
          file: { table: "jam.csv", y: "jars", by, how: "average", leaveOut },
        }),
      all = jars([]);
    is("without anything left out it draws", all.g?.data?.rows === 12, all.cant);
    is(
      "the totals are out already, so leaving them out changes nothing",
      jars([{ column: "wk", values: ["TOTAL", "AVERAGE"] }]).g?.data?.rows === 12,
    );
    is("and nothing is said to be left out", !/left out/i.test(jars([{ column: "wk", values: ["TOTAL"] }]).words));
    is(
      "a code for no answer that no row has is no reason to stop",
      jars([{ column: "jars", values: ["99"] }]).g?.data?.rows === 12,
      jars([{ column: "jars", values: ["99"] }]).cant,
    );
    is("a week that is there still goes", jars([{ column: "wk", values: ["5"] }]).g?.data?.rows === 11);
    is(
      "a slip for one of two words is sent back",
      /"dri"/.test(jars([{ column: "sky", values: ["dri"] }]).cant),
      jars([{ column: "sky", values: ["dri"] }]).cant,
    );
    is("and so is a word that may be meant for one of them", /"wet"/.test(jars([{ column: "sky", values: ["wet"] }]).cant));
    is(
      "a value of another column is sent back",
      /"rain"/.test(jars([{ column: "wk", values: ["rain"] }]).cant),
      jars([{ column: "wk", values: ["rain"] }]).cant,
    );
    for (const v of ["outliers", "first two weeks", "all weeks with rain in them", "from Easter onwards"])
      is(
        `"${v}" is no value but a sort of row, and is sent back`,
        jars([{ column: "wk", values: [v] }]).cant.includes(v),
        jars([{ column: "wk", values: [v] }]).cant || "drawn",
      );
  }
  /* Days as a sheet shows them, and as they are kept. */
  {
    const rows = Array.from({ length: 14 }, (_, i) => [`2025-03-${String(i + 3).padStart(2, "0")}`, 40 + ((i * 7) % 11), i === 6 ? "N" : "Y"]),
      m = await withFile(
        "steps.csv",
        [["day", "boxes", "used"], ...rows],
        "# Boxes\n\nWe packed boxes for a fortnight in March 2025 and left one day out.",
      ),
      boxes = (leaveOut: Leave) =>
        ask(m, {
          kind: "lines",
          title: "Boxes packed each day",
          measure: "Boxes packed",
          acrossName: "Day",
          file: { table: "steps.csv", y: "boxes", x: "day", how: "each", leaveOut },
        });
    is(
      "a day written another way is the same day",
      boxes([{ column: "day", values: ["09/03/2025"] }]).v.length === 13,
      boxes([{ column: "day", values: ["09/03/2025"] }]).cant,
    );
    is(
      "one row that two columns leave out goes once",
      boxes([
        { column: "used", values: ["N"] },
        { column: "day", values: ["2025-03-09"] },
      ]).v.length === 13,
      boxes([
        { column: "used", values: ["N"] },
        { column: "day", values: ["2025-03-09"] },
      ]).cant,
    );
    is("a day without its year is sent back", !!boxes([{ column: "day", values: ["9th"] }]).cant);
  }
});
