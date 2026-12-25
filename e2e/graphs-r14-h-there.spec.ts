import { test } from "@playwright/test";
import { thereOrNot } from "../lib/graphs/forms/yes-no";
import { seen, type Rows, whole } from "./fixtures/graphs/cases/r14-h-kit";
import { is } from "./graphs";

test("r14-h-there", async () => {
  /* A column of 0s and 1s says whether something was there, and its halves are named so. */
  const rows = (x: string, y: string, v0: number, v1: number): Rows => [
    [x, y],
    ...Array.from({ length: 28 }, (_, i): (string | number)[] => [i % 2, Number(((i % 2 ? v1 : v0) + ((i * 7) % 5) - 2).toFixed(0))]),
  ];
  const view = (x: string, y: string, title: string) => ({
    kind: "dots",
    finding: title,
    title,
    rows: [],
    file: { table: "T1", form: "spreads", x: "", y: [y], by: x },
  });
  for (const [x, y, v0, v1, title, no, yes] of [
    ["Mulch", "Weeds", 30, 12, "Beds with mulch had fewer weeds", "No mulch", "Mulch"],
    ["Music playing", "Words recalled", 14, 21, "People recalled more words with music", "No music playing", "Music playing"],
    ["Smoker", "Breath held (s)", 48, 31, "Smokers held their breath for less time", "Not a smoker", "Smoker"],
    ["insured", "Visits", 9, 16, "People who were insured went more often", "Not insured", "Insured"],
    ["Has_porch", "Letters lost", 20, 11, "Homes with a porch lost fewer letters", "No porch", "Porch"],
  ] as const) {
    const d = await whole(`${x}.csv`, rows(x, y, v0, v1), `# ${y}\n\n${title}.`, view(x, y, title)),
      w = d.every ? seen(d.every) : "";
    is(`${x}: is drawn`, !!d.every, d.show);
    is(`${x}: its 0s are "${no}"`, w.includes(no), w);
    is(`${x}: its 1s are "${yes}"`, w.includes(`${yes} 14`), w);
  }
  /* What only counts, orders or codes keeps its number. */
  for (const h of ["Day", "Group", "Dose", "Batch", "Cluster", "Output", "Level", "Sex", "Type", "Room", "Error rate", "Stage"])
    is(`${h} keeps its 0 and 1`, thereOrNot(h, ["0", "1"]) === null, JSON.stringify(thereOrNot(h, ["0", "1"])));
  is("three kinds are no yes and no", thereOrNot("Mulch", ["0", "1", "2"]) === null);
  is("one kind alone is no yes and no", thereOrNot("Mulch", ["1"]) === null);
});
