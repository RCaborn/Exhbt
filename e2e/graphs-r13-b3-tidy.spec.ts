import { test } from "@playwright/test";
import { is } from "./graphs";
import { formOf, read } from "../lib/graphs/forms/all";
import { gainsaid } from "../lib/graphs/gainsaid";
import { figure } from "../components/graphs/draw/figure";
import { errors, leaves, material, needs, range, seen, to } from "./fixtures/graphs/cases/r13-b-kit";
import "../lib/graphs/recast";

/** What a second look at `family` broke and mended: tidy tables, numbers that are no places, two places that are no two times. Every file here is made up. */
test("What a second look at 'family' broke and mended", async () => {
  type Rows = (string | number)[][];
  const view = (g: Parameters<typeof figure>[0], w: number) =>
    figure(g, [w], { id: "k" })
      .html.replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ");

  /** The words that stand on the picture itself. */
  const inked = (g: Parameters<typeof figure>[0], w: number) =>
    [...figure(g, [w], { id: "k" }).html.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)].map((h) => h[1]!.replace(/<[^>]+>/g, "")).join(" | ");

  /* ---- a row for each thing at each step ---- */
  const PIES = ["Apple", "Beef", "Cheese", "Damson", "Eel"],
    PLACE = [
      [1, 1, 2, 3, 4, 5],
      [2, 3, 1, 1, 2, 2],
      [3, 2, 3, 4, 3, 3],
      [4, 4, 4, 2, 1, 1],
      [5, 5, 5, 5, 5, 4],
    ];
  {
    const rows: Rows = [["week", "pie", "position"], ...range(6).flatMap((j) => PIES.map((p, k) => [j + 1, p, PLACE[k]![j]!]))];
    const g = await needs(
      "pies in a tasting, a row each",
      "standings",
      rows,
      "Tasters put the pies in order each week. Damson finished 4th in week 1 and 1st in week 6. Apple finished 1st in week 1.",
      "Damson rose to the top while Apple fell",
      {},
      ["edit"],
    );
    is("a bare number of a week is said with its heading", !!g && /Week 1/.test(seen(g)), g ? seen(g).slice(0, 200) : "");
  }
  {
    // One that was away for two rounds has a break and no words (ASKED.md, rule 2).
    const rows: Rows = [
      ["round", "boat", "rank"],
      ...range(6).flatMap((j) => PIES.map((p, k) => [j + 1, p, PLACE[k]![j]!]).filter((r) => !(r[1] === "Eel" && (j === 2 || j === 3)))),
    ];
    const g = await needs(
      "boats, one away",
      "standings",
      rows,
      "Damson finished 4th in round 1 and 1st in round 6. Eel was in dock for rounds 3 and 4.",
      "Damson went up to first by round 6",
      {},
    );
    is("the break is no words", !!g && !/no place/i.test(view(g, 720)), g && view(g, 720));
  }
  {
    // Uneven years, a row for each part.
    const Y = [1998, 2001, 2002, 2007, 2011, 2016],
      A = { Oak: [40, 42, 38, 30, 24, 16], Ash: [30, 28, 27, 25, 24, 22], Larch: [10, 14, 20, 35, 48, 62] },
      all = Y.map((_, j) => A.Oak[j]! + A.Ash[j]! + A.Larch[j]!),
      p = (n: keyof typeof A, j: number) => to((100 * A[n][j]!) / all[j]!, 1),
      rows: Rows = [["year", "tree", "hectares"], ...Y.flatMap((y, j) => (Object.keys(A) as (keyof typeof A)[]).map((n) => [y, n, A[n][j]!]))];
    await needs(
      "trees in a wood, a row each",
      "parts",
      rows,
      `Larch was ${p("Larch", 0)}% of the wood in 1998 and ${p("Larch", 5)}% in 2016. Oak fell from ${p("Oak", 0)}% to ${p("Oak", 5)}%.`,
      `Larch grew to ${Math.round((100 * A.Larch[5]!) / all[5]!)}% of the wood`,
      { "share:Larch:2016": (100 * A.Larch[5]!) / all[5]! },
    );
    // A part that wasn't counted one year: that year can't be cut into shares, and nobody is told that it was nothing.
    const gap = rows.filter((r) => !(r[0] === 2002 && r[1] === "Ash")),
      m = await material(
        "wood.csv",
        gap,
        `Larch was ${p("Larch", 0)}% of the wood in 1998 and ${p("Larch", 5)}% in 2016. Oak fell from ${p("Oak", 0)}% to ${p("Oak", 5)}%. Ash fell from ${p("Ash", 0)}% to ${p("Ash", 5)}%.`,
      ),
      o = m.tables.flatMap((t) => formOf("family")!.offers(t, m)).find((q) => q.set?.kind === "parts"),
      got = o
        ? (formOf("family")!.fromFile(o, { title: "Larch grew", strong: [] }, m) as { g?: { recipe: { notes?: string[] }; data?: { rows: number } } })
        : null;
    is("a year with a part missing goes", got?.g?.data?.rows === 15, String(got?.g?.data?.rows));
    is("and it is said", !!got?.g?.recipe.notes?.some((n) => /2002 is left out/.test(n)), JSON.stringify(got?.g?.recipe.notes));
  }
  /* a row each, and left alone */
  await leaves(
    "two readings for one thing at one step",
    "standings",
    [
      ["week", "pie", "position"],
      ...range(6).flatMap((j) =>
        PIES.flatMap((p, k) => [
          [j + 1, p, PLACE[k]![j]!],
          [j + 1, p, 1],
        ]),
      ),
    ],
    "Damson finished 4th in week 1 and 1st in week 6.",
  );
  await leaves(
    "half of them missing",
    "parts",
    [
      ["year", "tree", "hectares"],
      [1998, "Oak", 40],
      [1998, "Ash", 60],
      [2001, "Oak", 50],
      [2002, "Larch", 50],
      [2004, "Oak", 20],
      [2005, "Ash", 30],
      [2006, "Larch", 9],
    ],
    "Oak was 40.0% of the wood in 1998.",
  );

  /* ---- 1 to 5 are places only where first is best ---- */
  const wide = (head: string): Rows => [[head, ...range(6).map((j) => String(2018 + j))], ...PIES.map((p, k) => [p, ...PLACE[k]!])];
  await leaves(
    "the most wanted has the largest number",
    "standings",
    wide("item"),
    "Members ranked five things from 1, the least wanted, to 5, the most wanted. Apple went from 1 to 5.",
  );
  await leaves(
    "marks out of five where five is best",
    "standings",
    wide("stall"),
    "Each stall came with a mark for its place on the green, where 5 is the best. Apple went up.",
  );
  await leaves("seats dealt out", "standings", wide("player"), "Each player was given a seat for the year. Five players finished every game.");
  await leaves("shelves in a store", "standings", wide("tin"), "I noted which shelf each tin was on each year, and what came off the table.");
  await needs(
    "the write-up's own ordinals are enough",
    "standings",
    wide("item"),
    "Damson finished 4th in 2018 and 1st in 2023.",
    "Damson rose to first",
    {},
  );
  {
    // Lanes are no reading along the weeks either.
    const m = await material(
      "seats.csv",
      [["player", ...range(6).map((j) => `Week ${j + 1}`)], ...PIES.map((p, k) => [p, ...PLACE[k]!])],
      "Seats were dealt out by week over the whole season, and each profile was noted.",
    );
    const { recastOffers } = await import("../lib/graphs/recast");
    is(
      "numbers dealt afresh at every step make no curve",
      recastOffers(m).length === 0,
      recastOffers(m)
        .map((o) => o.says)
        .join(" / "),
    );
  }
  /* ---- two that came level at the end are both named ---- */
  {
    const rows: Rows = [
        ["crew", ...range(6).map((j) => String(2018 + j))],
        ["Amble", 1, 1, 1, 1, 1, 1],
        ["Bude", 2, 2, 2, 2, 2, 2],
        ["Conwy", 3, 3, 3, 3, 4, 2],
        ["Deal", 4, 4, 4, 4, 3, 4],
        ["Exe", 5, 5, 5, 5, 5, 5],
        ["Fowey", 6, 6, 6, 6, 6, 6],
      ],
      g = await needs(
        "crews level at the end",
        "standings",
        rows,
        "Final position each year. Conwy finished 3rd in 2018 and 2nd in 2023.",
        "Conwy rose to second",
        {},
      );
    for (const w of [340, 720])
      is(`both of a tie are named at ${w}`, !!g && /Bude/.test(inked(g, w)) && (inked(g, w).match(/Conwy/g) ?? []).length > 1);
  }

  /* ---- two times, or two places ---- */
  const e = errors(5),
    X = range(14).map((i) => i * 3),
    one = X.map((x) => -60 - 90 * Math.sin((x / 39) * Math.PI) + e()),
    A = one.map((v) => Math.round(v)),
    B = X.map((x, i) => Math.round(one[i]! - 38 * Math.exp(-(((x - 12) / 6) ** 2)) + 13 * Math.exp(-(((x - 30) / 5) ** 2)))),
    D = B.map((v, i) => v - A[i]!),
    drop = -Math.min(...D),
    at = X[D.indexOf(-drop)]!;
  const long = (a: string, b: string): Rows => [
    ["Survey", "Distance along (m)", "Level (cm)"],
    ...X.map((x, i) => [a, x, A[i]!]),
    ...X.map((x, i) => [b, x, B[i]!]),
  ];
  {
    const g = await needs(
      "a ditch in centimetres, all minus",
      "between",
      long("Before the dredger came", "After the dredger came"),
      `Levels are in centimetres under the lane. The bed was cut by ${drop} cm at ${at} m.`,
      `The ditch was cut ${drop} cm deeper`,
      { drop, dropAt: at },
    );
    is("no area in a unit nobody uses", !!g && !formOf("family")!.speak(read(g)).includes(" went and "));
    is("a phone has the short names", !!g && !/Before the dredger/.test(inked(g, 340)) && /Before/.test(inked(g, 340)), g ? inked(g, 340) : "");
  }
  {
    const g = await needs(
      "two hedges on one day",
      "between",
      long("North hedge", "South hedge"),
      `The south hedge is lower than the north hedge by as much as ${drop} cm at ${at} m.`,
      `The south hedge stands up to ${drop} cm lower than the north hedge`,
      { drop },
    );
    is("two places never dropped", !!g && !/dropped|went down|built up/i.test(view(g, 720)), g ? view(g, 720).slice(0, 300) : "");
    is("the other way round is caught", !!g && gainsaid(g, "The south hedge stands higher than the north hedge") !== null);
    is("said from the other side it stands", !!g && gainsaid(g, "The north hedge stands higher than the south hedge") === null);
  }
  await leaves(
    "two hedges with no gap in the write-up",
    "between",
    long("North hedge", "South hedge"),
    "I measured two hedges on one day. Both were trimmed in May.",
  );

  /* ---- halves read as halves ---- */
  {
    const T = range(12).map((i) => i * 20),
      y = (k: number, t: number) => to(0.04 * 2 ** (t / [50, 62.5, 80][k]!), 4),
      g = await needs(
        "algae in three waters",
        "halving",
        [["Minutes", "Pond", "Tap", "Rain"], ...T.map((t) => [t, y(0, t), y(1, t), y(2, t)])],
        "The doubling time was 50.0 minutes in Pond, 62.5 minutes in Tap and 80.0 minutes in Rain.",
        "Pond water grew algae fastest",
        { "time:Pond": 50, "time:Rain": 80 },
      ),
      ticks = g
        ? [...new Set([...inked(g, 720).matchAll(/(?<![\d.])0\.\d+(?![\d.])/g)].map((h) => Number(h[0])))].sort((a, b) => b - a).slice(0, 3)
        : [];
    is(
      "each line of the grid is half the one over it",
      ticks.length === 3 && ticks.every((v, i) => !i || Math.abs(v * 2 - ticks[i - 1]!) < 1e-9),
      ticks.join(" "),
    );
    is("the pale lines are named too", !!g && /Tap/.test(inked(g, 340)) && /Rain/.test(inked(g, 340)));
  }
});
