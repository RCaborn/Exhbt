import { test } from "@playwright/test";
import { csv, file } from "./fixtures/graphs/cases/book";
import { is } from "./graphs";
import { readAll } from "../lib/graphs/read-all";
import { parseDay } from "../lib/graphs/num";

/** What a write-up says was left out, found in the file by its value; and "about 40" read as the number it is. */
test("what a write-up says was left out is found in the file by its value", async () => {
  const many = (n: number, f: (i: number) => string | number) => Array.from({ length: n }, (_, i) => [i + 1, i % 2 ? "north" : "south", f(i)]);
  const read = async (rows: (string | number)[][], report: string, head = ["No.", "Side", "Count"]) =>
    (await readAll([csv("data.csv", [head, ...rows]), file("report.md", report)])).tables[0]!;
  const put = (rows: (string | number)[][], at: number, v: string | number) => rows.map((r, i) => (i === at ? [r[0]!, r[1]!, v] : r));
  const base = many(40, (i) => 20 + ((i * 7) % 19));

  let t = await read(put(base, 9, 4000), "# Moths\n\nI took out one reading of 4,000 because the counter had stuck.\n");
  is("one reading far off, by its value", t.left.length === 1 && t.left[0]!.row === 9, JSON.stringify(t.left));
  is(
    "and it is named by its value",
    t.notes.some((n) => n.includes("The 4,000 reading is left out")),
    t.notes.join("|"),
  );
  t = await read(
    put(put(base, 4, 71000), 12, 88888),
    "# Pebbles\n\nFive cards could not be used. Three were blank and two were typing slips (71,000 and 88,888).\n",
  );
  is("two in brackets, a sentence later", t.left.map((l) => l.row).join() === "4,12", JSON.stringify(t.left));
  t = await read(put(base, 9, 4000), "# Moths\n\nThe largest count was 4,000, on the night of the storm.\n");
  is("a large value nobody left out stays", !t.left.length, JSON.stringify(t.left));
  t = await read(put(base, 9, 4000), "# Moths\n\nI thought about leaving out the 4,000 but I kept it in.\n");
  is("one that was kept in stays", !t.left.length, JSON.stringify(t.left));
  t = await read(base, "# Moths\n\nTwo nights could not be used because of rain. The mean was 27.\n");
  is("an ordinary value isn't taken for one left out", !t.left.length, JSON.stringify(t.left));
  t = await read(put(put(base, 9, 4000), 10, 4000), "# Moths\n\nI took out one reading of 4,000.\n");
  is("a value two rows share is nobody's", !t.left.length, JSON.stringify(t.left));
  t = await read(
    base.map((r) => [...r]),
    "# Lungs\n\nThe cannula was taken out after 25 minutes and the drip of 4,000 ml ended.\n",
  );
  is("a cannula taken out is no reading", !t.left.length, JSON.stringify(t.left));
  t = await read(put(put(put(base, 3, "about 25"), 8, "30ish"), 11, "approx. 31"), "# Moths\n\nWe counted moths on forty nights.\n");
  is(
    "hedged cells are numbers",
    t.cols[2]!.gaps === 0 && t.cols[2]!.num![3] === 25 && t.cols[2]!.num![8] === 30 && t.cols[2]!.num![11] === 31,
    `${t.cols[2]!.gaps} ${t.cols[2]!.num?.slice(0, 12)}`,
  );
  is(
    "and the reader is told",
    t.notes.some((n) => /3 values are written like "about 25"/.test(n)),
    t.notes.join("|"),
  );
  t = await read(put(base, 3, "about 25"), "# Moths\n\nI left out the card that said about 25.\n");
  is("a hedge the write-up left out is no number", t.cols[2]!.gaps === 1, String(t.cols[2]!.gaps));
  t = await read(put(put(base, 3, "lots"), 8, "about the same"), "# Moths\n\nWe counted.\n");
  is("words are no number", t.cols[2]!.gaps === 2, String(t.cols[2]!.gaps));
  for (const [s, h] of [
    ["02/03/2026 13:25", 13.4167],
    ["2/3/26, 1:25 pm", 13.4167],
    ["02/03/2026 00:05:30", 0.0917],
    ["2 Mar 2026 06:30", 6.5],
    ["2026-03-02 13:25", 13.4167],
  ] as const) {
    const q = parseDay(s);
    is(`time kept in "${s}"`, !!q && Math.abs((q.d % 1) * 24 - h) < 0.001 && q.grain === "time", JSON.stringify(q));
  }
  is("a day with no time is a day", parseDay("02/03/2026")?.grain === "day");
  is("25:90 is no time, so the cell is no date", !parseDay("02/03/2026 25:90"));
});
