import { test } from "@playwright/test";
import { is } from "./graphs";
import { gainsaid } from "../lib/graphs/gainsaid";
import { leaves, needs, seen } from "./fixtures/graphs/cases/r13-b-kit";

/** Places at every step, first at the top: forms/family/standings.ts. Every file here is made up. */
test("places at every step, first at the top", async () => {
  /** Places that slide about: thing k at step j, a true order at each step. */
  const shuffle = (n: number, steps: number, lift: (k: number, j: number) => number): number[][] => {
    const at = Array.from({ length: steps }, (_, j) => {
      const s = Array.from({ length: n }, (_, k) => ({ k, v: k + lift(k, j) + ((k * 3 + j * 5) % 7) * 0.13 })).sort((a, b) => a.v - b.v);
      return s.map((q) => q.k);
    });
    return Array.from({ length: n }, (_, k) => at.map((o) => o.indexOf(k) + 1));
  };
  const table = (head: string, names: string[], steps: string[], P: number[][]) => [[head, ...steps], ...names.map((n, k) => [n, ...P[k]!])];
  const years = (a: number, n: number) => Array.from({ length: n }, (_, i) => String(a + i));
  {
    const N = ["Amber", "Bracken", "Cedar", "Daisy", "Elder", "Fern"],
      P = shuffle(6, 7, (k, j) => (k === 5 ? -j * 1.1 : k === 0 ? j * 0.9 : 0)),
      [a, z] = [P[5]![0]!, P[5]!.at(-1)!],
      m = `The choirs were judged each year. Fern finished ${a}th in 2015 and ${z}st in 2021. Amber finished ${P[0]![0]}st in 2015.`,
      g = await needs(
        "choirs in a contest",
        "standings",
        table("choir", N, years(2015, 7), P),
        m,
        "Fern climbed from last to first while Amber fell",
        {},
        /* The title has no number an edit could change. */ ["edit"],
      );
    is("both are dark and named", !!g && /Fern/.test(seen(g)) && /Amber/.test(seen(g)));
    is("the other way round is caught", !!g && gainsaid(g, "Fern fell from the top while Amber climbed") !== null);
  }
  {
    const P = shuffle(5, 6, (k, j) => (k === 4 ? -j : 0));
    await needs(
      "teas by sales",
      "standings",
      table("tea", ["Assam", "Ceylon", "Mint", "Oolong", "Rooibos"], ["Jan", "Feb", "Mar", "Apr", "May", "Jun"], P),
      `Each month we ranked the teas by sales. Rooibos came ${P[4]![0]}th in January and ${P[4]!.at(-1)}st in June, and Assam was 1st in January.`,
      "Rooibos rose to the top by June",
      {},
    );
  }
  {
    const P = shuffle(6, 8, (k, j) => (k === 1 ? j * 0.8 : 0)),
      steps = Array.from({ length: 8 }, (_, i) => `Week ${i + 1}`);
    await needs(
      "songs in a chart, weeks down the side",
      "standings",
      [["week", "Lanterns", "Harvest", "Paper Boats", "Slow Tide", "Kite", "Moss"], ...steps.map((s, j) => [s, ...P.map((p) => p[j]!)])],
      `Chart position by week. Harvest was ${P[1]![0]}nd in week 1 and ${P[1]!.at(-1)}th in week 8. Lanterns was 1st in week 1.`,
      "Harvest slid down the chart",
      {},
    );
  }
  {
    const N = ["Ryton", "Selby", "Thirsk", "Ulley", "Whitby"],
      pts = N.map((_, k) => Array.from({ length: 6 }, (_, j) => 60 - k * 8 + (k === 4 ? j * 9 : 0) + ((k * 5 + j * 3) % 4))),
      place = (k: number, j: number) => 1 + pts.filter((p) => p[j]! > pts[k]![j]!).length;
    await needs(
      "places worked out from points",
      "standings",
      table("crew", N, years(2010, 6), pts),
      `Crews were ranked by points each year. Whitby finished ${place(4, 0)}th in 2010 and ${place(4, 5)}st in 2015. Ryton finished 1st in 2010.`,
      "Whitby went from last to first",
      {},
    );
  }
  /* near misses */
  const N = ["Amber", "Bracken", "Cedar", "Daisy", "Elder"];
  await leaves(
    "counts that are no places",
    "standings",
    table(
      "choir",
      N,
      years(2015, 5),
      N.map((_, k) => [20, 25, 31, 28, 40].map((v) => v + k * 6)),
    ),
    "Singers grew in every choir, from 20 in 2015 to 40 in 2019.",
  );
  await leaves(
    "places the write-up says otherwise",
    "standings",
    table(
      "choir",
      N,
      years(2015, 5),
      N.map((_, k) => [20, 25, 31, 28, 40].map((v) => v + k * 6)),
    ),
    "Amber finished 1st in 2015 and 1st in 2019, and Elder finished 5th in 2015.",
  );
  await leaves(
    "three steps are a small table",
    "standings",
    table(
      "choir",
      N,
      years(2015, 3),
      shuffle(5, 3, () => 0),
    ),
    "Amber finished 1st in 2015.",
  );
  await leaves(
    "headings that are no steps",
    "standings",
    table(
      "choir",
      N,
      ["tone", "words", "blend", "rhythm", "poise"],
      shuffle(5, 5, () => 0),
    ),
    "Amber came 1st for tone and Elder came 5th for tone.",
  );
});
