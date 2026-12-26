import { test } from "@playwright/test";
import { halves, repeats } from "../lib/graphs/recast/repeats";
import { readAll } from "../lib/graphs/read-all";
import { csv, file } from "./fixtures/graphs/cases/book";
import { is } from "./graphs";
import { check, type Files } from "./fixtures/graphs/cases/r12-d-kit";

/** Goes at one thing across the columns, for one name or for two things crossed, and scores written between two steps. */
test("goes at one thing across the columns, for one name or for two things crossed, and scores written between two steps", async () => {
  type Rows = (string | number)[][];
  const avg = (R: Rows, f: (r: (string | number)[]) => boolean, from: number, dp = 1): number => {
    const v = R.slice(1)
      .filter(f)
      .flatMap((r) => r.slice(from))
      .filter((c) => c !== "")
      .map((c) =>
        typeof c === "number"
          ? c
          : c
              .split("-")
              .map(Number)
              .reduce((a, b) => a + b, 0) / c.split("-").length,
      );
    return Number((v.reduce((a, b) => a + b, 0) / v.length).toFixed(dp));
  };
  const crumb: Rows = [
      ["Flour", "Proving", "Loaf 1", "Loaf 2", "Loaf 3"],
      ["Rye", "Short", "2", "2-3", "2"],
      ["Rye", "Long", "3", "3-4", "3"],
      ["Spelt", "Short", "3", "2-3", "3"],
      ["Spelt", "Long", "5", "4-5", "5"],
      ["White", "Short", "3", "4", "3-4"],
      ["White", "Long", "4", "4", "3-4"],
    ],
    bond: Rows = [
      ["Glue", "Clamp", "Test A (N)", "Test B (N)", "Test C (N)", "Test D (N)"],
      ["Hide", "Ten minutes", 412, 398, 431, 405],
      ["Hide", "One hour", 588, 602, 571, 595],
      ["PVA", "Ten minutes", 655, 640, 671, 662],
      ["PVA", "One hour", 902, 884, 921, 899],
      ["Casein", "Ten minutes", 301, 322, 290, 311],
      ["Casein", "One hour", 475, 466, 489, 480],
    ],
    germ: Rows = [
      ["Light", "Temperature", "Dish 1", "Dish 2", "Dish 3"],
      ["Dark", "Cool", 12, 14, 11],
      ["Dark", "Warm", 21, 19, 24],
      ["Bright", "Cool", 17, 15, 18],
      ["Bright", "Warm", 33, 36, 31],
    ],
    rank: Rows = [
      ["Finish", "Panel 1", "Panel 2", "Panel 3", "Panel 4"],
      ["Wax", "1", "1-2", "2", "1"],
      ["Oil", "2", "3", "2-3", "2"],
      ["Varnish", "4", "4", "4-5", "5"],
      ["Bare", "1", "1", "1", "1-2"],
    ],
    BET = "Where a loaf fell between two scores I wrote both, such as 3-4.";
  const needs = {
    "a crumb score for three flours by two provings, some between two steps": {
      files: [
        csv("crumb.csv", crumb),
        file(
          "report.md",
          `# Crumb\n\nI scored every loaf where 1 = dense and 5 = open. ${BET} Spelt proved long averaged ${avg(crumb, (r) => r[0] === "Spelt" && r[1] === "Long", 2, 2)}, and rye proved short ${avg(crumb, (r) => r[0] === "Rye" && r[1] === "Short", 2, 2)}.`,
        ),
      ] as Files,
      title: "Spelt with a long proving had the most open crumb",
      form: "boxes",
      has: [avg(crumb, (r) => r[0] === "Spelt" && r[1] === "Long", 2, 2), avg(crumb, (r) => r[0] === "Rye", 2, 2)],
    },
    "three glues by two clamp times, in newtons": {
      files: [
        csv("bond.csv", bond),
        file(
          "report.md",
          `# Glue joints\n\nPVA clamped for one hour broke at ${avg(bond, (r) => r[0] === "PVA" && r[1] === "One hour", 2)} N on average, and casein clamped for ten minutes at ${avg(bond, (r) => r[0] === "Casein" && r[1] === "Ten minutes", 2)} N.`,
        ),
      ] as Files,
      title: "PVA clamped for one hour held the most",
      measure: "Force at breaking",
      form: "boxes",
      has: [avg(bond, (r) => r[0] === "PVA" && r[1] === "One hour", 2)],
    },
    "seeds by light and warmth": {
      files: [
        csv("germ.csv", germ),
        file(
          "report.md",
          `# Seeds\n\nThe bright, warm dishes averaged ${avg(germ, (r) => r[0] === "Bright" && r[1] === "Warm", 2)} seedlings and the dark, cool ones ${avg(germ, (r) => r[0] === "Dark" && r[1] === "Cool", 2)}.`,
        ),
      ] as Files,
      title: "Bright, warm dishes grew the most seedlings",
      form: "boxes",
      has: [avg(germ, (r) => r[0] === "Bright" && r[1] === "Warm", 2)],
    },
    "four panels of each finish and nothing crossed with it": {
      files: [
        csv("finish.csv", rank),
        file(
          "report.md",
          `# Finishes in the rain\n\nI gave each panel 1 to 5. A panel in between two steps got both, like 2-3. Varnish averaged ${avg(rank, (r) => r[0] === "Varnish", 1, 2)} and wax ${avg(rank, (r) => r[0] === "Wax", 1, 2)}.`,
        ),
      ] as Files,
      title: "Varnish kept the rain out best",
      strong: ["Varnish"],
      form: "boxes",
      has: [avg(rank, (r) => r[0] === "Varnish", 1, 2)],
    },
  };
  const misses = {
    "ages in bands": [
      csv("ages.csv", [
        ["Club", "Sample 1", "Sample 2"],
        ["Chess", "8-9", "10-11"],
        ["Judo", "6-7", "8-9"],
        ["Choir", "9-10", "7-8"],
      ]),
      file("report.md", "# Clubs\n\nThe ages in each club lay between 6 and 11. The chess club averaged 9.5 and judo 7.5."),
    ] as Files,
    "scores between steps that the write-up never explains": [
      csv("crumb.csv", crumb),
      file("report.md", "# Crumb\n\nI scored three loaves of each. Spelt proved long averaged 4.83, and rye proved short 2.17."),
    ] as Files,
    "the scores of football matches": [
      csv("league.csv", [
        ["Team", "Ground", "Test 1", "Test 2"],
        ["Reds", "Home", "2-1", "3-0"],
        ["Reds", "Away", "0-1", "1-1"],
        ["Blues", "Home", "1-2", "2-2"],
        ["Blues", "Away", "0-3", "1-0"],
      ]),
      file("report.md", "# Two teams\n\nMost games stood between a draw and one goal, such as 2-1. The Reds averaged 1.5 goals and the Blues 1.0."),
    ] as Files,
    "three different measures side by side": [
      csv("shoes.csv", [
        ["Sole", "Upper", "Weight", "Grip", "Price"],
        ["Foam", "Mesh", 210, 3, 80],
        ["Foam", "Leather", 260, 3, 120],
        ["Rubber", "Mesh", 290, 5, 95],
        ["Rubber", "Leather", 330, 5, 140],
      ]),
      file("report.md", "# Shoes\n\nThe foam soles averaged 235 g and the rubber ones 310 g. Mesh averaged 250 g."),
    ] as Files,
    "averages that aren't the file's": [
      csv("bond.csv", bond),
      file("report.md", "# Glue\n\nThe makers say 1,250 N for PVA and 830 N for hide."),
    ] as Files,
  };
  await check("repeats", repeats, needs, misses);
  const m = await readAll(needs["a crumb score for three flours by two provings, some between two steps"].files);
  is("half steps count where the write-up explains them", halves(["3", "3-4", "2"], m));
  is("a jump of two is no half step", !halves(["3", "2-4", "2"], m));
  is("nor is one on a long scale", !halves(["30", "3-4", "2"], m));
});
