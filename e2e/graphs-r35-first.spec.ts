import { test } from "@playwright/test";
import { besideLines } from "../components/graphs/draw/asked/line-inside";
import { figure } from "../components/graphs/draw/figure";
import { quoted } from "../lib/graphs/forms/kit";
import { is } from "./graphs";
import { ask, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

/** Round 35: good first plans that code used to send back, or never finished drawing. Every project here is made up. */
test("round 35: good first plans that code used to send back, or never finished drawing", async () => {
  /* A gap that closed, "from 27 to 7 points": both ends of it stand on the picture. */
  const REPORT = (first: string) => `# Do the two libraries still differ?

I counted how many of each library's visitors brought their books back on time, in five years. The table has the share in per cent.

| Year | Hill library | Quay library |
|---|---|---|
| 2005 | 62.5 | 34.5 |
| 2010 | 76.3 | 54.2 |
| 2015 | 81.0 | 59.2 |
| 2020 | 84.6 | 76.9 |
| 2025 | 95.0 | 88.2 |

In 2005 the two were ${first} points apart. By 2025 the gap had closed to 7 points.`,
    round = await wrote(REPORT("27")),
    LINES = {
      kind: "lines" as const,
      finding: "The gap between the two libraries closed.",
      measure: "Books back on time, %",
      acrossName: "Year",
      across: ["2005", "2010", "2015", "2020", "2025"],
      rows: [
        ["Hill library", "62.5", "76.3", "81.0", "84.6", "95.0"],
        ["Quay library", "34.5", "54.2", "59.2", "76.9", "88.2"],
      ] as [string, ...string[]][],
      strong: ["Quay library"],
      oneIs: "library",
    },
    said = (title: string, m = round) => {
      const q = ask(m, { ...LINES, title });
      return q.g ? `${q.g.recipe.title} | ${q.told.join(" ")}` : q.cant;
    };
  for (const title of [
    "Quay library closed most of the gap, from 27 to 7 points",
    "The gap between the libraries closed from 27 to 7 points",
    "The two libraries went from 27 points apart to 7",
  ])
    is(`both ends are the picture's own: ${title}`, /\{F\d\}.*\{F\d\}/.test(said(title)) && !/\{S/.test(said(title)), said(title));
  is(
    "two figures rounded first are 27 apart, the picture shows 28, and the student is told",
    /Your write-up says 27\. The two figures for 2005 are 28 apart/.test(said("The gap closed from 27 to 7 points")),
    said("The gap closed from 27 to 7 points"),
  );
  is(
    "a gap that was never so wide is no such gap",
    !/\{F\d\}.*\{F\d\}/.test(said("The gap closed from 41 to 7 points")),
    said("The gap closed from 41 to 7 points"),
  );
  is(
    "from 2005 to 2025 are years and no gaps",
    !/are \d+ apart/.test(said("The gap closed from 2005 to 2025")),
    said("The gap closed from 2005 to 2025"),
  );

  /* A heading without the brackets at its end. */
  const rows: (string | number)[][] = [["who", "group", "recall_5min (/30)", "recall_1wk (/30)", "age"]];
  for (let i = 0; i < 24; i++)
    rows.push([i + 1, i % 2 ? "Tested" : "Read again", i % 2 ? 15 + (i % 5) : 17 + (i % 4), i % 2 ? 16 + (i % 4) : 11 + (i % 5), 19 + (i % 6)]);
  const RECALL = `# Does a test beat reading again?

24 people read a passage. Half were tested on it and half read it again. The file recall.csv has how much each remembered after five minutes and after a week.`,
    memory = await withFile("recall.csv", rows, RECALL),
    PAIRS = {
      kind: "pairs" as const,
      finding: "After a week the tested group remembered more.",
      title: "Being tested won after a week, not after five minutes",
      measure: "Average score out of 30",
      oneIs: "group",
      file: {
        table: "T1",
        y: ["recall_5min", "recall_1wk"],
        by: "group",
        how: "average" as const,
        called: [
          { value: "recall_5min", name: "5 minutes" },
          { value: "recall_1wk", name: "1 week" },
        ],
      },
    };
  is("recall_5min is recall_5min (/30)", !!ask(memory, PAIRS).g, ask(memory, PAIRS).cant);
  is(
    "no column is guessed at",
    /no column called "recall_2wk"/.test(ask(memory, { ...PAIRS, file: { ...PAIRS.file, y: ["recall_5min", "recall_2wk"] } }).cant ?? ""),
  );
  const twins = await withFile("recall.csv", [[...rows[0]!.slice(0, 4), "recall_5min (seconds)"], ...rows.slice(1)], RECALL);
  is("nor picked from two that begin alike", /no column called "recall_5min"/.test(ask(twins, PAIRS).cant ?? ""), ask(twins, PAIRS).cant);
  is(
    "two columns with nothing along the bottom, one for each time, are drawn first and later",
    ask(memory, { ...PAIRS, kind: "lines" }).g?.recipe.set?.shape === "pairs",
    ask(memory, { ...PAIRS, kind: "lines" }).cant,
  );

  /* Half of a percentage is 50, and half of a count has to come from somewhere. */
  const STAY = await wrote(`# Who stays at the club?

| Joining offer | Still members at 26 weeks, % |
|---|---|
| Free month | 58 |
| Free induction | 83 |

The free induction kept more of its members.`),
    OFFER = {
      finding: "The free induction kept more members.",
      title: "The free induction kept 83% at 26 weeks, the free month 58%",
      measure: "Still members at 26 weeks, %",
      rows: [
        ["Free month", "58"],
        ["Free induction", "83"],
      ] as [string, ...string[]][],
      oneIs: "offer",
    };
  is(
    "half still members is 50%",
    !!ask(STAY, { ...OFFER, limit: { low: "50", high: "50", name: "Half still members", on: "values" } }).g,
    ask(STAY, { ...OFFER, limit: { low: "50", high: "50", name: "Half still members", on: "values" } }).cant,
  );
  is(
    "40% is nobody's half",
    /limit 40 is nowhere/.test(ask(STAY, { ...OFFER, limit: { low: "40", high: "40", name: "Half still members", on: "values" } }).cant ?? ""),
  );
  is(
    "and 50 by another name has no source",
    /limit 50 is nowhere/.test(ask(STAY, { ...OFFER, limit: { low: "50", high: "50", name: "Target", on: "values" } }).cant ?? ""),
  );

  /* What the write-up says round a number: its sentence or its row, and never half a word. */
  const SAYS =
      "I timed each sprint. The first took 25.1 s on average and the last 27.9 s. Two runners dropped out.\n| Trial C | 128 | 131 |\nOne person stood at the finish with a stopwatch and wrote every time down by hand, and another stood at the start and called the runners up, and of those who came the value of 77.9% ran it again a week later, which is higher than the share that the club itself gives for the same course in the same weather over nine seasons.",
    round1 = (n: string) => quoted(SAYS, SAYS.indexOf(n), SAYS.indexOf(n) + n.length);
  is("a number's own sentence", round1("27.9") === "The first took 25.1 s on average and the last 27.9 s.", round1("27.9"));
  is("a number's own row", round1("128") === "| Trial C | 128 | 131 |", round1("128"));
  is(
    "a long sentence is cut between words, and says so",
    /^\u2026 \S/.test(round1("77.9%")) &&
      /\S \u2026$/.test(round1("77.9%")) &&
      round1("77.9%").length < 260 &&
      SAYS.includes(round1("77.9%").slice(2, -2)) &&
      / $/.test(SAYS.slice(0, SAYS.indexOf(round1("77.9%").slice(2, -2)))),
    round1("77.9%"),
  );

  /* The place of a name among lines that cross: the quick search finds what a plain one finds, and five lines over one another don't stop it. */
  let seed = 11;
  const rnd = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647,
    tangle = (n: number, steps: number) =>
      Array.from({ length: n }, (_, k) => ({
        runs: [Array.from({ length: steps }, (_x, i): [number, number] => [60 + (i * 620) / (steps - 1), 70 + rnd() * 240])],
        w: 40 + 12 * k,
        h: 18,
        dark: k === 0,
      })),
    BOX = { x: 53, y: 31, w: 641, h: 328 },
    /** How near a box comes to a line, point by point. */
    near = (b: { x: number; y: number; w: number; h: number }, run: readonly (readonly [number, number])[]): number =>
      Math.min(
        ...run.slice(1).flatMap((q, i) => {
          const p = run[i]!,
            n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]));
          return Array.from({ length: n + 1 }, (_, k) => {
            const x = p[0] + ((q[0] - p[0]) * k) / n,
              y = p[1] + ((q[1] - p[1]) * k) / n;
            return Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h));
          });
        }),
      );
  let found = 0;
  for (let k = 0; k < 30; k++) {
    const lines = tangle(2 + (k % 4), 6 + (k % 3) * 8),
      spots = besideLines(lines, BOX, {
        guides: [
          [
            [60, 180],
            [680, 180],
          ],
        ],
      });
    if (!spots) continue;
    found++;
    const boxes = spots.map((s, i) => ({ ...s, w: lines[i]!.w, h: lines[i]!.h }));
    is(
      `names ${k}: each clear of every line and nearest to its own`,
      boxes.every((b, i) => {
        const from = lines.map((l) => near(b, l.runs[0]!));
        return from.every((d) => d >= 3.4) && from.every((d, j) => j === i || d >= from[i]! + 4 || !!lines[j]!.dark !== !!lines[i]!.dark);
      }),
      JSON.stringify(boxes),
    );
    is(
      `names ${k}: none over another, all in the plot`,
      boxes.every(
        (b, i) =>
          b.x >= BOX.x &&
          b.y >= BOX.y &&
          b.x + b.w <= BOX.x + BOX.w &&
          b.y + b.h <= BOX.y + BOX.h &&
          boxes.every((c, j) => j === i || b.x > c.x + c.w || c.x > b.x + b.w || b.y > c.y + c.h || c.y > b.y + b.h),
      ),
    );
    const down = besideLines(
      lines.map((l) => ({ ...l, runs: l.runs.map((r) => r.map(([x, y]): [number, number] => [x + 20, y + 40])) })),
      { ...BOX, x: BOX.x + 20, y: BOX.y + 40 },
      {
        guides: [
          [
            [80, 220],
            [700, 220],
          ],
        ],
      },
    );
    is(
      `names ${k}: the same with the plot elsewhere`,
      !!down && down.every((s, i) => Math.abs(s.x - 20 - spots[i]!.x) < 0.01 && Math.abs(s.y - 40 - spots[i]!.y) < 0.01),
    );
  }
  is("some of the thirty have room for every name", found >= 8, String(found));
  const many = tangle(8, 100),
    t0 = performance.now();
  besideLines(many, BOX);
  is("eight lines of a hundred steps take no time to speak of", performance.now() - t0 < 5000, `${Math.round(performance.now() - t0)} ms`);

  /* Five parts measured in each of thirty batches: five lines over one another, drawn at three widths. */
  const parts: (string | number)[][] = [["batch", "part_1", "part_2", "part_3", "part_4", "part_5"]];
  for (let b = 1; b <= 30; b++) parts.push([b, ...Array.from({ length: 5 }, () => (25 + (b > 18 ? 0.008 : 0) + (rnd() - 0.5) * 0.02).toFixed(4))]);
  const shafts = await withFile(
      "shafts.csv",
      parts,
      `# Did the lathe drift?

I measured five parts from each of 30 batches. The file shafts.csv has the diameters in millimetres. After batch 18 they came out larger.`,
    ),
    t1 = performance.now(),
    lathe = ask(shafts, {
      kind: "lines",
      finding: "The diameters rose after batch 18.",
      title: "The parts came out larger after batch 18",
      measure: "Diameter, mm",
      oneIs: "part",
      file: { table: "T1", y: ["part_1", "part_2", "part_3", "part_4", "part_5"], x: "batch", how: "each" },
    });
  is("five lines over one another are drawn", !!lathe.g, lathe.cant);
  if (lathe.g) figure(lathe.g, [696, 340, 312], { id: "lathe" });
  is("and that ends", performance.now() - t1 < 20000, `${Math.round((performance.now() - t1) / 100) / 10} s`);
});
