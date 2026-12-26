import { test } from "@playwright/test";
import { is as check } from "./graphs";
import { textTables } from "../lib/graphs/text-tables";

/** Tables that come out of a Word file: every cell is a paragraph of its own, with a blank line after it. What looks like one and isn't stays words. */
test("words that say more than the test did", async () => {
  const is = (what: string, good: boolean, got?: unknown) =>
    check(what, good, got === undefined ? "" : typeof got === "string" ? got : (JSON.stringify(got) ?? String(got)).slice(0, 600));
  /** What Word's text looks like once it is taken out: a paragraph, two line ends, and an empty cell is an empty paragraph. */
  const word = (...cells: string[]) => cells.map((c) => `${c}\n\n`).join("");
  const read = (s: string) => textTables(s, "r.docx").tables.map((t) => ({ head: t.head, rows: t.rows })),
    same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const SAID = "I counted how many times each pupil answered in the twelve lessons, and put them in four groups.";

  /* ---- tables ---- */
  {
    const t = read(
      `${SAID}\n\n${word("Answers given", "Hands up", "Name sticks", "None", "11", "1", "1 or 2", "7", "9", "3 to 5", "4", "14", "6 or more", "6", "4")}The quiet pupils spoke, and nobody was asked twice in a row.\n`,
    );
    is(
      "steps with names",
      t.length === 1 &&
        same(t[0], {
          head: ["Answers given", "Hands up", "Name sticks"],
          rows: [
            ["None", "11", "1"],
            ["1 or 2", "7", "9"],
            ["3 to 5", "4", "14"],
            ["6 or more", "6", "4"],
          ],
        }),
      t,
    );
  }
  {
    const t = read(
      `${word("Results")}${word("Room", "Before", "After", "Hall", "1.62", "1.01", "Studio", "1.37", "0.76", "Room 14", "1.20", "0.67")}${word("Discussion")}The hall is still too loud, because the panels only cover one wall.\n`,
    );
    is(
      "a heading at either end stays out",
      t.length === 1 && same(t[0]?.head, ["Room", "Before", "After"]) && t[0]!.rows.length === 3 && t[0]!.rows[2]![0] === "Room 14",
      t,
    );
  }
  {
    const t = read(
      `${word("Site", "May", "June", "Mill", "41", "38", "Weir", "", "29", "Bridge", "17", "22")}The meter failed at the weir in May.\n`,
    );
    is("an empty cell keeps its place", t.length === 1 && same(t[0]?.rows[1], ["Weir", "", "29"]), t);
  }
  {
    const t = read(
      `Table 2: Falls for 1,000 bed days\n\n${word("Ward", "Falls", "Beds", "Ash", "9.2", "28", "Beech", "5.5", "26", "Cedar", "7.1", "30")}Beech had the fewest.\n`,
    );
    is(
      "its caption is kept",
      t.length === 1 &&
        t[0]!.rows.length === 3 &&
        /Falls for 1,000/.test(
          textTables(
            `Table 2: Falls for 1,000 bed days\n\n${word("Ward", "Falls", "Beds", "Ash", "9.2", "28", "Beech", "5.5", "26", "Cedar", "7.1", "30")}Beech had the fewest.\n`,
            "r.docx",
          ).tables[0]?.caption ?? "",
        ),
      t,
    );
  }
  {
    const t = read(
      `${word("Week", "Takings", "Costs", "1", "\u00a3412", "\u00a3390", "2", "\u00a3508", "\u00a3402", "3", "\u00a3611", "\u00a3433", "4", "\u00a3702", "\u00a3447")}Takings passed costs in week two.\n`,
    );
    is("a column of weeks and two of money", t.length === 1 && same(t[0]?.head, ["Week", "Takings", "Costs"]) && t[0]!.rows.length === 4, t);
  }
  {
    const one = word("Group", "Mean", "SD", "Light", "4.97", "1.10", "Heavy", "5.09", "1.24", "Neither", "5.01", "1.02"),
      t = read(
        `${one}The three groups gave much the same answers, whichever board they held.\n\n${word("Day", "Rain", "Pages", "Mon", "0", "12", "Tue", "4", "19", "Wed", "9", "31")}`,
      );
    is("two tables with a sentence between", t.length === 2 && t[0]!.head[0] === "Group" && t[1]!.head[0] === "Day", t);
  }
  {
    const t = read(
      `Table 4.2 Mean strength, N/mm2\n\n${word("Glass", "7 day", "28 day", "Lowest 28 day cube", "0%", "34.8", "48.8", "46.8", "10%", "33.1", "48.3", "45.6", "20%", "30.9", "45.2", "43.3", "30%", "26.6", "39.9", "37.8")}Strength fell with more glass.\n`,
    );
    is(
      "numbers all the way across aren't folded one short",
      t.length === 1 && same(t[0]?.head, ["Glass", "7 day", "28 day", "Lowest 28 day cube"]) && same(t[0]!.rows[3], ["30%", "26.6", "39.9", "37.8"]),
      t,
    );
  }
  /* ---- what isn't one ---- */
  for (const [what, s] of Object.entries({
    headings: word("Introduction", "Methods", "Results", "Discussion", "Conclusion", "References", "Appendix"),
    "a page of contents": word("Introduction", "1", "Methods", "3", "Results", "7", "Discussion", "12", "Conclusion", "15"),
    "a page of contents with its headings": word("Contents", "Page", "Introduction", "1", "Methods", "3", "Results", "7", "Discussion", "12"),
    "the numbers along a graph": word("0", "5", "10", "15", "20", "25", "30", "35"),
    "a graph's own words": word("40", "30", "20", "10", "0", "Before", "After", "Seconds barking", "No radio", "Radio on"),
    "a diary": word("Monday", "Rain all day", "Tuesday", "Dry", "Wednesday", "Wind", "Thursday", "Dry"),
    "a list with years": word("2019", "Joined the club", "2020", "Closed for lockdown", "2021", "Back again", "2022", "Won the cup"),
    "a front page": word("BUS3040 Client Project", "Final report", "Alex Reed", "10412233", "14 April 2025", "Word count", "2,981"),
    "a list of what was used": word("Beaker", "2", "Thermometer", "Clamp stand", "Spirit burner", "4", "Matches", "Balance"),
    "numbered points": word("1. Ask the ward", "2. Count the falls", "3. Ask again", "4. Write it up", "5. Show the staff", "6. Leave it a month"),
  })) {
    const t = read(`${s}${SAID}\n`);
    is(`${what} is no table`, !t.length, t);
  }
});
