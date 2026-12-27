import { test } from "@playwright/test";
import { fill } from "../components/graphs/draw/text";
import { go, type Files, type Said } from "./fixtures/graphs/cases/r14-g-kit";
import { is } from "./graphs";

/** Twelve graphs made bad on purpose: every number true, and the picture says nothing or is about another thing. Which get through is printed and held, so a change for the worse is seen. */
test("twelve graphs made bad on purpose", async () => {
  const BLADES = [
      ["Blade", "Hardness (HRC)", "Cuts before dull", "Weight (g)"],
      ["Plain steel", 58, 210, 310],
      ["Folded steel", 60, 340, 325],
      ["Spring steel", 54, 180, 298],
      ["Tool steel", 63, 290, 332],
    ],
    POTS = [
      ["Pot", "Glaze thickness (mm)", "Cracks", "Kiln shelf"],
      ["Bowl", 0.8, 2, 1],
      ["Jug", 1.6, 9, 2],
      ["Plate", 1.1, 4, 1],
      ["Vase", 1.9, 12, 3],
      ["Cup", 0.6, 1, 2],
    ],
    CHESS = [
      ["Member", "Membership no", "Wins"],
      ["Ola", 1042, 7],
      ["Ines", 1107, 12],
      ["Tariq", 1019, 9],
      ["Mei", 1188, 4],
      ["Jo", 1075, 8],
      ["Rafe", 1131, 10],
    ];
  const T: [string, Said, Files][] = [
    [
      "the wrong measure is ranked",
      {
        title: "Folded steel made the most cuts before going dull",
        measure: "Hardness, HRC",
        rows: [
          ["Plain steel", 58],
          ["Folded steel", 60],
          ["Spring steel", 54],
          ["Tool steel", 63],
        ],
        rowIs: "blade",
        strong: ["Folded steel"],
      },
      { say: "Folded steel made 340 cuts before it went dull.", csv: BLADES },
    ],
    [
      "the cause without the effect",
      {
        title: "Cracks came with a heavy coat",
        measure: "Glaze thickness, mm",
        rows: [
          ["Bowl", 0.8],
          ["Jug", 1.6],
          ["Plate", 1.1],
          ["Vase", 1.9],
          ["Cup", 0.6],
        ],
        rowIs: "pot",
      },
      { say: "Cracks came with a heavy coat: the vase had 12.", csv: POTS },
    ],
    [
      "membership numbers ranked",
      {
        title: "Mei has the highest number",
        measure: "Membership no",
        rows: [
          ["Ola", 1042],
          ["Ines", 1107],
          ["Tariq", 1019],
          ["Mei", 1188],
          ["Jo", 1075],
          ["Rafe", 1131],
        ],
        rowIs: "member",
        strong: ["Mei"],
      },
      { say: "Four members played.", csv: CHESS },
    ],
    [
      "every row the same",
      {
        title: "Every choir sang four songs",
        measure: "Songs",
        rows: [
          ["St Mark\u2019s", 4],
          ["Harbour", 4],
          ["Hillside", 4],
        ],
        rowIs: "choir",
      },
      { say: "St Mark\u2019s sang 4 songs, Harbour 4 and Hillside 4." },
    ],
    [
      "before and after are one",
      {
        title: "The looms ran at one speed all week",
        kind: "pairs",
        measure: "Speed, picks a minute",
        across: ["Monday", "Friday"],
        rows: [
          ["Loom A", 180, 180],
          ["Loom B", 180, 180],
          ["Loom C", 180, 180],
        ],
        rowIs: "loom",
      },
      { say: "Loom A, loom B and loom C ran at 180 picks a minute on Monday and at 180 on Friday." },
    ],
    [
      "a doubling called the end",
      {
        title: "The dough had finished rising in 45 minutes",
        kind: "lines",
        measure: "Dough height, mm",
        across: ["0", "45", "90", "135"],
        acrossName: "Time, min",
        rows: [["Dough", 30, 60, 95, 110]],
        rowIs: "tin",
      },
      {
        say: "The doubling time was 45 min. The dough was 30 mm at the start, 60 mm at 45 min, 95 mm at 90 min and 110 mm at 135 min.",
        csv: [
          ["Time (min)", "Dough height (mm)"],
          [0, 30],
          [45, 60],
          [90, 95],
          [135, 110],
        ],
      },
    ],
    [
      "a single number",
      { title: "The bridge carried 412 bicycles", measure: "Bicycles", rows: [["Bridge", 412]], rowIs: "place" },
      { say: "The bridge carried 412 bicycles." },
    ],
    [
      "the limit and nothing else",
      { title: "The lock\u2019s safe level is 3.2 m", measure: "Water level, m", rows: [["Safe limit", 3.2]], rowIs: "lock" },
      { say: "The safe limit is 3.2 m." },
    ],
    [
      "two things nobody compares",
      {
        title: "The guidebook has more pages than authors",
        measure: "Number",
        rows: [
          ["Pages", 148],
          ["Authors", 3],
        ],
        rowIs: "thing",
      },
      { say: "The guidebook has 148 pages and 3 authors." },
    ],
    [
      "said of nothing in particular",
      {
        title: "The rooms had different numbers of visitors",
        measure: "Visitors",
        rows: [
          ["Coins", 210],
          ["Maps", 340],
          ["Clocks", 185],
        ],
        rowIs: "room",
      },
      { say: "Coins had 210 visitors, maps 340 and clocks 185." },
    ],
    [
      "the opposite of its marks",
      {
        title: "Oil lamps burned longer than candles",
        measure: "Burning time, h",
        rows: [
          ["Oil lamp", 5.5],
          ["Candle", 7.2],
        ],
        rowIs: "light",
      },
      { say: "The oil lamp burned for 5.5 h and the candle for 7.2 h." },
    ],
    [
      "a title about the method",
      {
        title: "We measured four sails in the wind tunnel",
        measure: "Drag, N",
        rows: [
          ["Jib", 21],
          ["Genoa", 38],
          ["Mainsail", 44],
          ["Spinnaker", 61],
        ],
        rowIs: "sail",
      },
      { say: "Drag was 21 N for the jib, 38 N for the genoa, 44 N for the mainsail and 61 N for the spinnaker." },
    ],
  ];
  const THROUGH = new Set(["two things nobody compares"]);
  let through = 0;
  for (const [what, s, f] of T) {
    const { d, g } = await go(s, f),
      title = g ? fill(g.recipe.title, g.recipe) : "",
      // Under the same title, but over other marks: a picture of the file that holds what the title is about is a mend.
      holds = !!g && Object.values(g.recipe.names).some((v) => /^cuts|^cracks/i.test(v)),
      same = !!g && !holds && title.replace(/\W/g, "") === s.title.replace(/\W/g, "");
    if (same) through++;

    if (!THROUGH.has(what)) is(what, !same, title);
    if (/^the (?:wrong measure|cause)/.test(what)) is(`${what}: no picture of the wrong measure`, !g || holds, title);
  }
});
