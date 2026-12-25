import { test } from "@playwright/test";
import { formOf } from "../lib/graphs/forms/all";
import { read } from "../lib/graphs/forms";
import { offersOf } from "../lib/graphs/offers";
import { readAll } from "../lib/graphs/read-all";
import { withRecasts } from "../lib/graphs/recast";
import { calledIn, rates } from "../lib/graphs/recast/rates";
import { csv, file } from "./fixtures/graphs/cases/book";
import { is } from "./graphs";
import { check, type Files } from "./fixtures/graphs/cases/r12-d-kit";

/** A count and a size in every row: a group's rate is all its counts over all its sizes, and every row stands at its own rate. */
test("a count and a size in every row", async () => {
  type Rows = (string | number)[][];
  /** Rows of uneven size, so that the rate of the sums and the average of the rates part company. */
  const make = (heads: string[], who: [string, number][], each: number, size: (i: number) => number, seed: number): Rows => {
      let n = 0;
      return [
        heads,
        ...who.flatMap(([name, rate], k) =>
          Array.from({ length: each }, (_, i) => {
            const b = Math.round(size(i) * (1 + 0.1 * k)),
              // The small ones run high.
              a = Math.max(0, Math.round(b * rate * (i % 3 ? 0.8 : 1.9) * (1 + 0.3 * Math.sin((seed + k * 11 + i) * 12.9898))));
            return [`${++n}`, name, b, a];
          }),
        ),
      ];
    },
    sum = (R: Rows, who: string, per: number) => {
      const q = R.slice(1).filter((r) => r[1] === who);
      return Number(((q.reduce((s, r) => s + Number(r[3]), 0) / q.reduce((s, r) => s + Number(r[2]), 0)) * per).toFixed(1));
    },
    avg = (R: Rows, who: string, per: number) => {
      const q = R.slice(1).filter((r) => r[1] === who);
      return Number((q.reduce((s, r) => s + (Number(r[3]) / Number(r[2])) * per, 0) / q.length).toFixed(1));
    };
  const uneven = (i: number) => [120, 900, 1500, 260, 2100, 1200, 90, 1700][i % 8]!,
    ward = make(
      ["Shift", "Ward", "Bed days", "Falls"],
      [
        ["Elm", 0.02],
        ["Oak", 0.009],
        ["Ash", 0.005],
      ],
      14,
      (i) => uneven(i),
      3,
    ),
    roads = make(
      ["Road", "Kind", "Vehicles", "Near misses"],
      [
        ["roundabout", 0.004],
        ["crossroads", 0.011],
        ["junction", 0.007],
      ],
      12,
      (i) => uneven(i) * 6,
      8,
    ),
    tins = make(
      ["Lot", "Line", "Tins checked", "Dented"],
      [
        ["Line one", 0.03],
        ["Line two", 0.012],
      ],
      16,
      uneven,
      14,
    ),
    poems = make(
      ["Poem", "Poet", "Lines", "Similes"],
      [
        ["Rossetti", 0.12],
        ["Hopkins", 0.2],
        ["Hardy", 0.06],
      ],
      9,
      (i) => uneven(i) / 8,
      5,
    );
  const needs = {
    "falls for every thousand bed days on three wards": {
      files: [
        csv("falls.csv", ward),
        file(
          "report.md",
          `# Falls on three wards\n\nI counted falls for forty-two shifts. Elm had ${sum(ward, "Elm", 1000)} falls per 1,000 bed days, Oak ${sum(ward, "Oak", 1000)} and Ash ${sum(ward, "Ash", 1000)}.`,
        ),
      ] as Files,
      title: "Elm had the most falls for its bed days",
      strong: ["Elm"],
      form: "boxes",
      has: [sum(ward, "Elm", 1000), sum(ward, "Ash", 1000)],
    },
    "near misses at three kinds of junction": {
      files: [
        csv("roads.csv", roads),
        file(
          "report.md",
          `# Near misses\n\nCrossroads had ${sum(roads, "crossroads", 10000)} near misses per 10,000 vehicles, junctions ${sum(roads, "junction", 10000)} and roundabouts ${sum(roads, "roundabout", 10000)}.`,
        ),
      ] as Files,
      title: "Crossroads had the most near misses, roundabouts the fewest",
      form: "boxes",
      has: [sum(roads, "crossroads", 10000)],
    },
    "a share of the tins on two lines": {
      files: [
        csv("tins.csv", tins),
        file(
          "report.md",
          `# Dented tins\n\nOver all lots, ${sum(tins, "Line one", 100)}% of the tins on line one were dented and ${sum(tins, "Line two", 100)}% on line two.`,
        ),
      ] as Files,
      title: "Line one dented more of its tins",
      strong: ["Line one"],
      form: "boxes",
      has: [sum(tins, "Line one", 100), sum(tins, "Line two", 100)],
    },
    "similes in every hundred lines": {
      files: [
        csv("poems.csv", poems),
        file(
          "report.md",
          `# Similes\n\nI counted similes for every hundred lines. Hopkins used ${sum(poems, "Hopkins", 100)} for every hundred lines, Rossetti ${sum(poems, "Rossetti", 100)} and Hardy ${sum(poems, "Hardy", 100)}.`,
        ),
      ] as Files,
      title: "Hopkins used the most similes",
      form: "boxes",
      has: [sum(poems, "Hopkins", 100)],
    },
  };
  const misses = {
    "the write-up gives the average of the rates": [
      csv("falls.csv", ward),
      file(
        "report.md",
        `# Falls\n\nThe average shift on Elm had ${avg(ward, "Elm", 1000)} falls per 1,000 bed days, on Oak ${avg(ward, "Oak", 1000)} and on Ash ${avg(ward, "Ash", 1000)}.`,
      ),
    ] as Files,
    "no rate in the write-up at all": [
      csv("falls.csv", ward),
      file("report.md", "# Falls\n\nThere were 212 falls on Elm, 118 on Oak and 71 on Ash over the forty-two shifts."),
    ] as Files,
    "a rate whose numbers aren't the file's": [
      csv("falls.csv", ward),
      file("report.md", "# Falls\n\nElsewhere Elm is said to have 61.7 falls per 1,000 bed days and Oak 48.2, which I couldn't check."),
    ] as Files,
    "two measures, neither a count of the other": [
      csv("pupils.csv", [
        ["Pupil", "Class", "Height cm", "Shoe size"],
        ...Array.from({ length: 24 }, (_, i) => [i + 1, i % 2 ? "7A" : "7B", 140 + ((i * 7) % 23), 3.5 + ((i * 3) % 5) / 2]),
      ]),
      file("report.md", "# Shoes and height\n\nClass 7A averaged 151.2 cm and 7B 150.4 cm. The two went up together, about 1 size for every 5 cm."),
    ] as Files,
    "a rate already worked out in a column": [
      csv("rates.csv", [
        ["Town", "Region", "Burglaries per 1,000 homes"],
        ...Array.from({ length: 18 }, (_, i) => [`Town ${i + 1}`, ["North", "South", "East"][i % 3]!, 4 + ((i * 5) % 9)]),
      ]),
      file("report.md", "# Burglary\n\nThe north averaged 7.8 burglaries per 1,000 homes and the south 8.3."),
    ] as Files,
  };
  await check("rates", rates, needs, misses);
  // An edit of a count carries through to the row's dot, the group's line and the words.
  const m = await readAll(needs["falls for every thousand bed days on three wards"].files),
    q = formOf("boxes")!.fromFile(offersOf(m)[0]!, { strong: [], title: "" }, withRecasts(m));
  if ("g" in q) {
    const F = formOf("boxes")!.facts,
      at = (g: typeof q.g) => F(read(g)).find((x) => /\bElm\b/.test(x.says))!.value,
      g2 = structuredClone(q.g);
    const c = g2.data!.cols.find((x) => x.name === "top")!;
    c.v![0] = c.v![0]! + 200;
    is("one count changed moves the group's line", at(g2) > at(q.g) + 5, `${at(q.g)} to ${at(g2)}`);
  } else is("an edit can be tried", false, q.miss);
  is(
    "a group is named as the write-up names it",
    calledIn("Biologie", [{ v: 12.4, dp: 1 }], ["The biology texts had 12.4 for each page."]) === "Biology",
  );
  is(
    "two words near a number leave the file's own name",
    calledIn("Historique", [{ v: 9.1, dp: 1 }], ["The historic and historical texts had 9.1."]) === "Historique",
  );
  is("a name the write-up uses stays", calledIn("Botany", [{ v: 9.1, dp: 1 }], ["Botany had 9.1, and botanical notes none."]) === "Botany");
});
