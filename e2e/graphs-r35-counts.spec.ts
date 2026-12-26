import { test } from "@playwright/test";
import { countsIn } from "../lib/graphs/asked-counts";
import { fill } from "../components/graphs/draw/text";
import { editedAgain } from "../lib/graphs/recount";
import { is } from "./graphs";
import { ask, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

/** Round 35: a title that counts the rows of its picture, "three of four", "all six", "every task", is held against what those rows do. Every project here is made up. */
test("Round 35: a title that counts the rows of its picture, 'three of four', 'all six', 'every task', is held against what those rows do", async () => {
  const TASKS = `# Which map gets people there sooner?

I made two versions of a hospital map and asked two groups to find five places. The table has the average seconds.

| Place | Old map | New map |
|---|---|---|
| Pharmacy | 48 | 31 |
| X-ray | 62 | 44 |
| Cafe | 27 | 29 |
| Chapel | 90 | 71 |
| Ward 6 | 55 | 55 |

Two people gave up on the chapel. The new map was slower for one place, and the ward took the same time with both.`,
    m = await wrote(TASKS),
    rows = [
      ["Pharmacy", "48", "31"],
      ["X-ray", "62", "44"],
      ["Cafe", "27", "29"],
      ["Chapel", "90", "71"],
      ["Ward 6", "55", "55"],
    ] as [string, ...string[]][],
    SIDES = {
      kind: "sides" as const,
      finding: "The new map was quicker for three of the five places.",
      measure: "Average time to find the place, seconds",
      across: ["Old map", "New map"],
      rows,
      oneIs: "place",
    },
    says = (title: string, more: object = {}): string => {
      const q = ask(m, { ...SIDES, ...more, title });
      return q.g ? "drawn" : q.cant;
    };

  /* What is true of the five places: three quicker, one slower, one the same. */
  for (const title of [
    "The new map was quicker for three of the five places",
    "The new map was quicker for 3 of 5 places",
    "The new map was quicker to most places",
    "The new map was slower for one of the five places",
    "The old map was slower for three of the five places",
    "Three of the five places were found faster than with the old map",
    "The new map got people to the pharmacy in 31 seconds, not 48",
  ])
    is(`drawn: ${title}`, says(title) === "drawn", says(title));
  for (const title of [
    "The new map was quicker for two of the five places",
    "The new map was quicker for four of the five places",
    "The new map was quicker for all five places",
    "The new map was quicker to every place",
    "The new map was slower for three of the five places",
    "The old map was quicker for three of the five places",
    "The new map was slower to most places",
    "The new map was quicker for all but one of the five places",
    "No place was found quicker with the new map",
  ])
    is(`sent back: ${title}`, /^The title says \u201c/.test(says(title)) && /3 are lower|three are lower/i.test(says(title)), says(title));
  is(
    "the reason says how many went which way",
    /of the picture\u2019s 5 rows 3 are lower for \u201cNew map\u201d than for \u201cOld map\u201d and 1 is higher/.test(
      says("The new map was quicker to every place"),
    ),
    says("The new map was quicker to every place"),
  );

  /* Of a speed, quicker is more. */
  const fast = `# Two tyres

I rolled a trolley down a ramp on four floors with hard and soft tyres and took its speed at the foot.

| Floor | Hard | Soft |
|---|---|---|
| Tiles | 2.1 | 2.6 |
| Lino | 1.9 | 2.4 |
| Carpet | 1.4 | 1.2 |
| Wood | 2.0 | 2.3 |
`,
    f = await wrote(fast),
    roll = (title: string): string => {
      const q = ask(f, {
        kind: "sides",
        title,
        finding: "Soft tyres were faster on three of four floors.",
        measure: "Speed at the foot of the ramp, m/s",
        across: ["Hard tyres", "Soft tyres"],
        rows: [
          ["Tiles", "2.1", "2.6"],
          ["Lino", "1.9", "2.4"],
          ["Carpet", "1.4", "1.2"],
          ["Wood", "2.0", "2.3"],
        ],
        oneIs: "floor",
      });
      return q.g ? "drawn" : q.cant;
    };
  is(
    "soft tyres were faster on three of four floors",
    roll("Soft tyres were faster on three of four floors") === "drawn",
    roll("Soft tyres were faster on three of four floors"),
  );
  is("and not slower on three", roll("Soft tyres were slower on three of four floors") !== "drawn");
  is("nor faster on all four", roll("Soft tyres were faster on all four floors") !== "drawn");

  /* A limit: how many are past it. */
  const nitrate = `# Nitrate in five streams

I took water from five streams. The guideline is 50 mg/L.

| Stream | Nitrate, mg/L |
|---|---|
| Alder Beck | 62 |
| Mill Leat | 55 |
| Long Dyke | 41 |
| Fox Brook | 38 |
| Priory Sike | 71 |
`,
    n = await wrote(nitrate),
    over = (title: string): string => {
      const q = ask(n, {
        kind: "dots",
        title,
        finding: "Three of five streams were over the guideline.",
        measure: "Nitrate, mg/L",
        rows: [
          ["Priory Sike", "71"],
          ["Alder Beck", "62"],
          ["Mill Leat", "55"],
          ["Long Dyke", "41"],
          ["Fox Brook", "38"],
        ],
        limit: { low: "50", high: "50", name: "Guideline", on: "values" },
        oneIs: "stream",
      });
      return q.g ? "drawn" : q.cant;
    };
  is(
    "three of five over the guideline",
    over("Three of five streams were over the nitrate guideline") === "drawn",
    over("Three of five streams were over the nitrate guideline"),
  );
  is(
    "two of five under it",
    over("Two of five streams were under the nitrate guideline") === "drawn",
    over("Two of five streams were under the nitrate guideline"),
  );
  is("four of five aren't", over("Four of five streams were over the nitrate guideline") !== "drawn");
  is("nor two of five: that many are under it", over("Two of five streams were over the nitrate guideline") !== "drawn");
  is("nor is every stream", over("Every stream was over the nitrate guideline") !== "drawn");

  /* "Three of four agreed with their label": how near is near enough, code can't count, so it leaves that to the look. */
  const LABELS = await wrote(`# Is the label right?

| Cereal | Found | Label |
|---|---|---|
| Wheat biscuits | 12.1 | 12.0 |
| Bran flakes | 8.6 | 8.8 |
| Own-brand flakes | 6.9 | 8.0 |
| Oats | 3.6 | 3.8 |

Three of the four agreed with their label. The own brand held 1.1 mg less than it says.`),
    label = (title: string): string => {
      const q = ask(LABELS, {
        kind: "sides",
        title,
        measure: "Iron, mg per 100 g",
        across: ["Found", "Label"],
        rows: [
          ["Wheat biscuits", "12.1", "12.0"],
          ["Bran flakes", "8.6", "8.8"],
          ["Own-brand flakes", "6.9", "8.0"],
          ["Oats", "3.6", "3.8"],
        ],
        oneIs: "cereal",
      });
      return q.g ? "drawn" : q.cant;
    };
  for (const title of [
    "Three of four cereals agreed with their label; the own brand fell short",
    "Three of four cereals held less iron than their label says",
  ])
    is(`drawn: ${title}`, label(title) === "drawn", label(title));
  // "Two of four matched" is told of nowhere: neither in the write-up nor by the rows.
  for (const title of [
    "All four cereals held less iron than their label says",
    "Two of four cereals held less iron than their label says",
    "Two of four cereals matched their label",
  ])
    is(`not drawn: ${title}`, label(title) !== "drawn");

  /* A row taken out by hand: the count and what it is out of go with it. */
  for (const [title, then] of [
    ["The new map was quicker for three of the five places", "The new map was quicker for three of the four places"],
    ["The new map was quicker for 3 of 5 places", "The new map was quicker for 3 of 4 places"],
  ] as const) {
    const was = ask(m, { ...SIDES, title }).g!,
      d = was.data!,
      row = d.cols.find((c) => c.name === "name")!,
      left = Array.from({ length: d.rows }, (_, i) => i).filter((i) => row.levels![row.v![i]!] !== "Cafe"),
      levels = row.levels!.filter((l) => l !== "Cafe"),
      cols = d.cols.map((c) =>
        c === row
          ? { ...c, levels, v: left.map((i) => levels.indexOf(row.levels![row.v![i]!]!)) }
          : { ...c, ...(c.v ? { v: left.map((i) => c.v![i]!) } : {}) },
      ),
      after = editedAgain(was, { recipe: was.recipe, data: { ...d, rows: left.length, cols } });
    is(`one place fewer: ${title}`, fill(after.g.recipe.title, after.g.recipe) === then, fill(after.g.recipe.title, after.g.recipe));
  }

  /* Counts of something else are nobody's business here. */
  const read = (t: string, rows = 5, noun = "place") => countsIn(t, rows, noun).map((c) => `${c.n}`);
  is("five of 40 people is no count of the rows", !read("Five of 40 people got lost").length);
  is("4.5 out of 5 is a mark", !read("The new map scored 4.5 out of 5").length);
  is("every nurse is no place", !read("Every nurse preferred the new map").length);
  is("all but one of the five", read("Quicker for all but one of the five places").join() === "4");
  is("half of the four", read("Slower on half of the four floors", 4, "floor").join() === "2");
  is("both of the two", read("Both schools rose", 2, "school").join() === "2");
  is("both maps are no two of five places", !read("Both maps were quick").length);
  is("most countries", read("Most countries fell", 7, "country").join() === "most");
  is("not every place", !read("Not every place was quicker").length);
});
