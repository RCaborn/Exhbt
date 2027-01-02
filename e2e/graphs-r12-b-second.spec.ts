import { test } from "@playwright/test";
/* eslint-disable @typescript-eslint/no-explicit-any -- the engine's own check, which looks inside a finished graph by hand */
import { is as check } from "./graphs";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { bestStep, momentAt, onward, stepsBy } from "../components/graphs/draw/aims";
import { inOrder, lastStep } from "../components/graphs/draw/order";
import { layout, type Checked } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { explained, explains } from "../lib/graphs/explained";
import { cast, type Named } from "../lib/graphs/forms/curve/naming";
import { about } from "../lib/graphs/forms/kit";
import { hadIt } from "../lib/graphs/forms/halves";
import { aloneIn } from "../lib/graphs/forms/net";
import { aboutRest } from "../lib/graphs/forms/orbit-lie";
import { file } from "./fixtures/graphs/cases/book";

/**
 * The second pair of eyes on "the wrong mark is dark": what broke the first rules, and near misses for the mends. Every project here is made up for this file.
 */
test("The second pair of eyes on 'the wrong mark is dark'", async () => {
  const is = (what: string, good: boolean, got?: unknown) =>
    check(what, good, got === undefined ? "" : (JSON.stringify(got) ?? String(got)).slice(0, 700));
  const none = { table: "", form: "", x: "", y: [], by: "", groups: [], mark: "" };
  const graph = async (files: any[], a: any) => {
    const { paper } = await planOf(files);
    return graphOf(paper.m, paper, {
      kind: "lines",
      finding: "",
      rowIs: "",
      rowsAre: "",
      across: [],
      acrossName: "",
      rows: [],
      strong: [],
      limit: { value: "", name: "", on: "" },
      note: { text: "", on: "", at: "" },
      tested: "",
      file: none,
      ...a,
    });
  };
  /** The words on the picture, each with the class it is drawn in and its size. */
  const words = (g: Checked, w: number) =>
    [...layout(g, w).svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)].map((q) => ({
      size: Number(/font-size[:=]"?([\d.]+)/.exec(q[0]!)?.[1] ?? 0),
      t: q[2]!.replace(/<[^>]+>/g, "").trim(),
    }));

  /* ---- the group without it, where that is the finding ---- */
  {
    const N = ["No music", "Music"];
    is("beat", hadIt(N, "Silence beat music for remembering word lists") === "No music");
    is("than", hadIt(N, "Quiet rooms helped recall more than music did") === "No music");
    is("than, a few words on", hadIt(["Without starter", "With starter"], "Plain dough rose faster than dough with a starter") === "Without starter");
    is("left out", hadIt(["No sugar", "Sugar"], "Yeast worked slowest where sugar was left out") === null);
    // Near misses.
    is("the thing comes first", hadIt(N, "Music helped recall more than quiet did") === "Music", hadIt(N, "Music helped recall more than quiet did"));
    is("more than doubled", hadIt(N, "Recall more than doubled with music") === "Music", hadIt(N, "Recall more than doubled with music"));
    is("over the winter", hadIt(["No fence", "Fence"], "Over winter the fence saved most of the kale") === "Fence");
    is("than usual", hadIt(N, "Pupils sat longer than usual with music on") === "Music");
    is("a finding of no difference", hadIt(N, "Music made no difference to recall") === null);
    is(
      "the plan's own choice stands",
      about(N, "Music slowed the reading", ["No music"]).join() === "No music",
      about(N, "Music slowed the reading", ["No music"]),
    );
    const say = async (title: string) => {
      const d = await graph(
        [
          file("till.csv", "Stall,Jars sold\nNo tasting,41\nTasting,29\n"),
          file("report.md", "# Jam\n\nThe stall with no tasting sold 41 jars and the one with tasting 29.\n"),
        ],
        {
          kind: "dots",
          measure: "Jars sold",
          rows: [
            { name: "No tasting", values: ["41"] },
            { name: "Tasting", values: ["29"] },
          ],
          rowIs: "stall",
          rowsAre: "stalls",
          title,
        },
      );
      return d.plain ?? d.every;
    };
    const g = await say("A plain stall beat one with tasting for jars sold");
    is("the stall without it is dark", g?.recipe.strong === "No tasting", [g?.recipe.strong, g?.recipe.title]);
    if (g)
      for (const w of [340, 720]) {
        const t = words(g, w),
          of = (n: string) => t.find((q) => q.t === n)?.size ?? 0;
        is(`${w}: and its number is the larger`, of("41") > of("29"), t);
      }
  }

  /* ---- a year that names a thing, and one that is a place ---- */
  {
    const Y = ["1988", "1989", "1990", "1991", "1992"],
      by = (t: string, steps = Y, axis = "Year", unit?: string) =>
        stepsBy(t, steps, axis, unit)
          .map((k) => steps[k])
          .join();
    is("the act of a year", by("The 1990 act cut dumping while recycling rose") === "", by("The 1990 act cut dumping while recycling rose"));
    is("a law with a word of its own", by("The 1990 plastics law cut litter") === "");
    is("money of a year", by("Rents doubled in 1990 prices") === "");
    is("since the opening", by("Trade fell after the 1990 opening") === "");
    is("the end of a range", by("Coal use fell over 1988-1990") === "", by("Coal use fell over 1988-1990"));
    is("a storm is a place", by("Wrecks jumped in the 1990 storm") === "1990");
    is("new laws in a later clause", by("Litter fell in 1990 as new laws came in") === "1990", by("Litter fell in 1990 as new laws came in"));
    is("the summer of", by("Ferries stopped in the summer of 1990") === "1990");
    is("by a year tells how far", !momentAt("Coal had halved by 1990 while oil rose", "1990"));
    const years = Array.from({ length: 17 }, (_, i) => String(1984 + i)),
      sea = [90, 88, 91, 87, 89, 86, 70, 52, 41, 33, 27, 22, 18, 15, 13, 12, 11],
      farm = [5, 5, 6, 6, 7, 8, 9, 13, 18, 24, 30, 37, 43, 50, 55, 61, 66],
      d = await graph(
        [
          file("waste.csv", `Year,Dumped at sea,Spread on farmland\n${years.map((y, i) => `${y},${sea[i]},${farm[i]}`).join("\n")}\n`),
          file("report.md", "# Sludge\n\nDumping at sea fell from 90 to 11 after the 1990 act, and farmland took 66, up from 5.\n"),
        ],
        {
          measure: "Sludge, thousand tonnes",
          across: years,
          acrossName: "Year",
          rows: [
            { name: "Dumped at sea", values: sea.map(String) },
            { name: "Spread on farmland", values: farm.map(String) },
          ],
          strong: ["Dumped at sea"],
          title: "The 1990 act cut dumping at sea and farmland took more sludge",
          finding: "Dumping at sea fell from 90 to 11.",
        },
      ),
      g = d.plain ?? d.every;
    is("the act is drawn", !!g, d.misses);
    if (g)
      for (const w of [340, 720]) {
        const t = words(g, w).map((q) => q.t);
        is(`${w}: where the lines ended is printed, and not the act's own year`, t.includes("11") && t.includes("66") && !t.includes("70"), t);
      }
    // "Slowest from step 256" is a stretch that runs to the end, so the end keeps its number.
    is("from a step on", onward("Hand sorting was quickest at 16 and 64 cards, slowest from 256", ["16", "64", "256", "1024"]));
    is("a longer number isn't it", !onward("Sales came from 2560 homes and peaked at 64", ["16", "64", "256", "1024"]));
    is("nothing from a step", !onward("Hand sorting was quickest at 64 cards", ["16", "64", "256", "1024"]));
    // Steps that look like years and have a unit are no years.
    const T = ["1180", "1200", "1220", "1240"],
      ax = "Kiln temperature, \u00b0C";
    is("a thousand with its comma", by("Glaze shone most at 1,220 \u00b0C", T, ax) === "1220", by("Glaze shone most at 1,220 \u00b0C", T, ax));
    is("a bare number of tiles", by("We fired 1200 tiles in all", T, ax) === "");
    const D = ["1", "3", "5", "7"];
    is("a number in words", by("Soaking for five days made seeds sprout", D, "Soaking time, days") === "5");
    is("a five-day soak", by("A five-day soak made most seeds sprout", D, "Soaking time, days") === "5");
    is("one day is any day", by("One day the pump failed", D, "Soaking time, days") === "");
    is("five days longer is a size", by("Seeds took five days longer in clay", D, "Soaking time, days") === "");
  }

  /* ---- the best, however the sentence is turned ---- */
  {
    const S = ["1180", "1200", "1220", "1240"],
      v = [41, 58, 81, 66],
      at = (t: string) => S[bestStep(t, S, v) ?? -1] ?? "";
    is("the place first", at("At 1220 \u00b0C the glaze gave the highest gloss, 81 units.") === "1220");
    is(
      "the place first, and what it is held against after",
      at("The 1220 \u00b0C firing gave the highest gloss, 81 units, against 58 at 1200 \u00b0C.") === "1220",
    );
    is("a comma in it", at("Gloss was highest at 1,220 \u00b0C (81).") === "1220");
    is("a place that isn't the best", at("At 1200 \u00b0C we had the highest hopes.") === "", at("At 1200 \u00b0C we had the highest hopes."));
    is("only the lesser one is named", at("The best firing beat 58 units at 1200 \u00b0C.") === "");
  }

  /* ---- two curves, in other words ---- */
  {
    const line = (k: number, name: string, ys: number[]): Named => ({ k, name, at: ys.map((y, i) => ({ x: i * 10, y })) }),
      C = [line(0, "Sheep wool", [1, 5, 9, 14]), line(1, "Bark chips", [1, 3, 7, 13]), line(2, "Bare soil", [1, 2, 5, 15])],
      of = (t: string, hot = [0, 2]) => {
        const q = cast(t, C, hot);
        return q && `${q.first}>${q.second}/${q.rest.join()}`;
      };
    is("outgrew", of("Beans in sheep wool outgrew those in bare soil") === "0>2/1", of("Beans in sheep wool outgrew those in bare soil"));
    is("caught up with", of("Beans on bare soil caught up with those in sheep wool") === "2>0/1");
    is("a comma and the other way", of("Beans grew faster in sheep wool, slower in bare soil") === "0>2/1");
    is(
      "unlike comes first",
      of("Unlike bare soil, sheep wool kept the slugs off") === "0>2/1",
      of("Unlike bare soil, sheep wool kept the slugs off"),
    );
    is("a third the title names isn't grey", of("Beans were taller in sheep wool than in bark or bare soil", [0, 1]) === "0>1/");
    {
      const R = ["Route A", "Route B", "Route C"].map((n, k) =>
          line(
            k,
            n,
            C[k]!.at.map((q) => q.y),
          ),
        ),
        on = (t: string) => {
          const q = cast(t, R, [0, 1]);
          return q && `${q.first}>${q.second}/${q.rest.join()}`;
        };
      is("names that differ by a letter", on("Route B filled up faster than route A") === "1>0/2", on("Route B filled up faster than route A"));
      is("and the letter alone", on("Route A filled up faster than B") === "0>1/2", on("Route A filled up faster than B"));
      is(
        "all three",
        on("Route A was busier than route C but quieter than route B") === "0>1/",
        on("Route A was busier than route C but quieter than route B"),
      );
      const as = (names: string[], t: string) => {
        const q = cast(
          t,
          names.map((n, k) =>
            line(
              k,
              n,
              C[k]!.at.map((v) => v.y),
            ),
          ),
          [0, 1],
        );
        return q && `${q.first}>${q.second}/${q.rest.join()}`;
      };
      is(
        "a name inside another's isn't named by it",
        as(["Bare soil", "Wool", "Soil"], "Bare soil dried faster than wool") === "0>1/2",
        as(["Bare soil", "Wool", "Soil"], "Bare soil dried faster than wool"),
      );
      is(
        "and is where it stands alone",
        as(["Bare soil", "Soil", "Wool"], "Soil dried faster than bare soil") === "1>0/2",
        as(["Bare soil", "Soil", "Wool"], "Soil dried faster than bare soil"),
      );
      is(
        "a count is no name",
        as(["Batch 1", "Batch 2", "Batch 3"], "In 3 days batch 2 rose faster than batch 1") === "1>0/2",
        as(["Batch 1", "Batch 2", "Batch 3"], "In 3 days batch 2 rose faster than batch 1"),
      );
      is(
        "a number after than is",
        as(["Batch 1", "Batch 2", "Batch 3"], "Batch 2 rose faster than 1") === "1>0/2",
        as(["Batch 1", "Batch 2", "Batch 3"], "Batch 2 rose faster than 1"),
      );
      is("both at once", on("Route A and route B both filled up faster than route C") === null);
    }
    // Near misses.
    is("both of them", of("Sheep wool and bark both beat bare soil", [0, 1]) === null);
    is("neither", of("Neither bark nor sheep wool beat bare soil", [0, 1]) === null);
    is(
      "grown outdoors is no contest",
      of("Sheep wool, bark and bare soil were tried outdoors") === null,
      of("Sheep wool, bark and bare soil were tried outdoors"),
    );
  }

  /* ---- a scale of days says so ---- */
  {
    const f = (d: number, top: number, mid: number) => top / (1 + Math.exp(-(d - mid) / 4)),
      rows = [
        ["Fleece", 40, 14],
        ["No cover", 43, 24],
        ["Straw", 35, 20],
      ].flatMap(([n, top, mid], k) =>
        Array.from({ length: 4 + k }, (_, p) =>
          Array.from(
            { length: 21 },
            (_, j) => `${n},${n}${p},${j * 2},${(f(j * 2, Number(top), Number(mid)) + (((p * 3 + j) % 5) - 2) * 0.3 + 1).toFixed(1)}`,
          ),
        ).flat(),
      ),
      files = [
        file("leeks.csv", `Cover,Pot,Time (days),Height (cm)\n${rows.join("\n")}\n`),
        file("report.md", "# Leeks\n\nLeeks under fleece grew faster than those with no cover for the first month.\n"),
      ],
      d = await graph(files, {
        kind: "picture",
        measure: "Height, cm",
        strong: ["Fleece", "No cover"],
        title: "Leeks under fleece outgrew those with no cover for the first month",
        file: { ...none, form: "O1" },
      }),
      g = d.every;
    is("the leeks are curves", g?.recipe.form === "curve", [g?.recipe.form, d.misses]);
    if (g)
      for (const w of [340, 720]) {
        const svg = layout(g, w).svg,
          shades = new Set([...svg.matchAll(/gx-run gx-s-(strong|soft|quiet)/g)].map((q) => q[1]!)),
          t = words(g, w).map((q) => q.t);
        is(`${w}: one dark, one lighter, one grey`, shades.size === 3, [...shades]);
        is(`${w}: the scale says days`, t.includes("Time, days"), t);
        is(`${w}: and nothing is called twice`, new Set(t.filter((q) => /[a-z]/i.test(q))).size === t.filter((q) => /[a-z]/i.test(q)).length, t);
      }
  }

  /* ---- halves joined in other ways ---- */
  {
    const Q = ["Weekday mornings", "Weekday evenings", "Saturdays", "Sundays"],
      two = (t: string, n = Q) => about(n, t).join("+");
    is("as", two("Evening queues shrank as Saturday's grew") === "Weekday evenings+Saturdays", two("Evening queues shrank as Saturday's grew"));
    is("and", two("Evening queues shrank, and Saturday's grew") === "Weekday evenings+Saturdays");
    is("though", two("The attic warmed fast, though the cellar stayed cold", ["Attic", "Cellar", "Landing"]) === "Attic+Cellar");
    is(
      "names that differ by a number",
      two("Chapter 1 lost words; chapter 3 gained them", ["Chapter 1", "Chapter 2", "Chapter 3"]) === "Chapter 1+Chapter 3",
      two("Chapter 1 lost words; chapter 3 gained them", ["Chapter 1", "Chapter 2", "Chapter 3"]),
    );
    is(
      "chapter 12 isn't chapter 1",
      two("Chapter 12 lost words; chapter 3 gained them", ["Chapter 1", "Chapter 2", "Chapter 3"]) !== "Chapter 1+Chapter 3",
    );
    // In a picture of every reading, before and after, the changes the title names are the large ones.
    const sort = ["Mornings", "Evenings", "Saturdays", "Sundays"],
      mid = [6, 6.1, 10, 5, 5, 9, 3, 3.2],
      wait = (j: number) => Array.from({ length: 12 + Math.floor(j / 2) * 3 }, (_, i) => (mid[j]! + (((i * 7) % 11) - 5) * 0.2).toFixed(1)),
      mean1 = (j: number) => (wait(j).reduce((a, v) => a + Number(v), 0) / wait(j).length).toFixed(1),
      rows = sort.flatMap((n, k) => ["Before", "After"].flatMap((w, j) => wait(k * 2 + j).map((v) => `${n},${w},${v}`))),
      d = await graph(
        [
          file("waits.csv", `Session,Second till,Wait (min)\n${rows.join("\n")}\n`),
          file(
            "report.md",
            `# Second till\n\nThe average waits in minutes, before and after: ${sort.map((n, k) => `${n} ${mean1(k * 2)} and ${mean1(k * 2 + 1)}`).join("; ")}.\n`,
          ),
        ],
        {
          kind: "pairs",
          measure: "Wait, minutes",
          across: ["Before", "After"],
          rows: sort.map((name, k) => ({ name, values: [mean1(k * 2), mean1(k * 2 + 1)] })),
          rowIs: "session",
          rowsAre: "sessions",
          title: "Evening waits fell after the second till as Saturday's rose",
        },
      ),
      g = d.every;
    is("every wait is drawn", g?.recipe.form === "marks", [g?.recipe.form, d.misses]);
    if (g)
      for (const w of [340, 720]) {
        const m = words(g, w).filter((q) => /^[+\u2212]\d/.test(q.t)),
          far = m.filter((q) => Number(q.t.replace(/[^\d.]/g, "")) > 2),
          near = m.filter((q) => Number(q.t.replace(/[^\d.]/g, "")) <= 2);
        is(`${w}: two changes are the large ones`, far.length === 2 && near.every((q) => q.size < far[0]!.size), m);
      }
  }

  /* ---- a remark in brackets is no meaning ---- */
  {
    is(
      "the shop was shut",
      explains("Orders (the shop was shut in May) fell.", "Orders") === null,
      explains("Orders (the shop was shut in May) fell.", "Orders"),
    );
    is("when", explains("Imports (when the port was closed) fell.", "Imports") === null);
    is("people away", explains("Visits (people were on holiday) fell.", "Visits") === null);
    // What a sentence says of something else that ends on the name, and what came first in a ranking.
    const E = (n: string, q: string) => explains(q, n);
    is("another thing on it", E("Hired van", "Route 4 with the hired van is the cheapest way that suits the shop, and it runs daily.") === null);
    is("another thing on it, no ranking", E("Hired van", "The cost of the hired van is what the shop paid most for, all told.") === null);
    is("a ranking", E("Hired van", "The hired van is the cheapest way round, by far.") === null);
    is("a ranking in brackets", E("Hired van", "The hired van (the cheapest of them) went out daily.") === null);
    is(
      "a meaning with a ranking in it",
      E("Flash point", "Flash point is the lowest temperature at which the vapour lights.") === "the lowest temperature at which the vapour lights",
    );
    is("interest is no ranking", E("Loan cost", "The loan cost is the interest paid over a year.") === "the interest paid over a year");
    is(
      "after a heading",
      E("Dwell time", "# Buses\n\n## What was timed\nDwell time is how long a bus stands at a stop.") === "how long a bus stands at a stop",
    );
    is(
      "in a list",
      E("Dwell time", "Terms\n- Headway is measured in minutes\n- Dwell time is how long a bus stands at a stop.") ===
        "how long a bus stands at a stop",
    );
    is("after a comma", E("Dwell time", "On buses, dwell time is how long the doors stay open.") === "how long the doors stay open");
    is("over a line's end", E("Dwell time", "The part of the\ndwell time is how long it takes to pay.") === null);
    is("people who", explains("Regulars (people who came every week) fell.", "Regulars") === "people who came every week");
    is("still a meaning", explains("Turbidity (how cloudy the water is) rose.", "Turbidity") === "how cloudy the water is");
    is("a name in the plural", explained("Net sales", "what is left after refunds") === "Net sales are what is left after refunds.");
    is("a name that only ends in s", explained("Water loss", "what leaves the pot in a day") === "Water loss is what leaves the pot in a day.");
    is("gas", explained("Waste gas", "what the flame leaves") === "Waste gas is what the flame leaves.");
  }

  /* ---- one name between groups, and the place neither wins ---- */
  {
    const names = ["Asha", "Ben", "Cy", "Dot", "Eli", "Fay"],
      q = { names, cross: ["03", "04", "05", "13", "04"].map((p) => ({ a: Number(p[0]), b: Number(p[1]), n: 1 })) } as any,
      who = (t: string) => names[aloneIn(t, q)] ?? "";
    is("one person who never crossed", who("One person never joined the other team, while most did") === "");
    is("a whole shift", who("One shift sent most of the messages between the wards") === "");
    is("one supervisor", who("A single supervisor passed on most messages between the shifts") === "Asha");
    is("out of", aboutRest("Out of 144 starts, just one kept both weeds alive", 1, 144));
    is("one start in", aboutRest("Both weeds lived on together from only one start in 144", 1, 144));
    is("all but one", !aboutRest("All but one of 144 starts lost one of both weeds", 1, 144));
    is("a different count", !aboutRest("Out of 144 starts, just nine kept both weeds alive", 1, 144));
  }

  /* ---- rows at the steps of a measure, however they are written ---- */
  {
    const put = (n: string[]) => inOrder(n, (i) => (i * 7) % n.length).map((i) => n[i]!),
      A = ["10 cm", "20 cm", "40 cm"];
    for (const [what, n] of [
      ["brackets", A.flatMap((a) => [`${a} (north)`, `${a} (south)`])],
      ["a dash", A.flatMap((a) => [`${a} - north`, `${a} - south`])],
      ["the step last", A.flatMap((a) => [`North, ${a}`, `South, ${a}`])],
    ] as [string, string[]][])
      is(`${what} keep their order`, put(n).join("|") === n.join("|"), put(n));
    const N = ["Whitby (north)", "Whitby (south)", "Hull (north)", "Hull (south)", "Goole (north)", "Goole (south)"];
    is("towns go by size", put(N).join("|") !== N.join("|"));
    is(
      "how far a run goes",
      lastStep(
        A.flatMap((a) => [`${a}, north`, `${a}, south`]),
        5,
      ) === "40 cm",
    );
    is("towns go nowhere", lastStep(N, 5) === null);
    // Too many rows to name them all: the word over the rest says how far they go.
    const deep = ["5 cm", "10 cm", "20 cm", "40 cm", "60 cm", "80 cm", "100 cm", "120 cm"].flatMap((a) =>
        ["plot one", "plot two", "plot three"].map((p) => `${a}, ${p}`),
      ),
      v = deep.map((_, i) => [(30 - i * 0.7).toFixed(1), (24 - i * 0.3).toFixed(1)]),
      d = await graph(
        [
          file("soil.csv", `Place,Spring,Autumn\n${deep.map((n, i) => `"${n}",${v[i]!.join(",")}`).join("\n")}\n`),
          file("report.md", "# Soil\n\nThe top of the soil dried out over the summer far more than the soil deeper down, in all three plots.\n"),
        ],
        {
          kind: "pairs",
          measure: "Water in the soil by weight, %",
          across: ["Spring", "Autumn"],
          rows: deep.map((name, i) => ({ name, values: v[i]! })),
          rowIs: "reading",
          rowsAre: "readings",
          title: "Soil dried most near the top over the summer",
        },
      ),
      g = d.plain;
    is("the soil is drawn in pairs", g?.recipe.small === "pair", [g?.recipe.small, d.misses]);
    if (g)
      for (const w of [340, 720]) {
        // The page itself counts its words, so it is the page that is asked.
        const t = [...figure(g, [w]).html.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map((q) => q[1]!.replace(/<[^>]+>/g, "").trim());
        is(`${w}: how far the rows without a name go`, /\d+ more, to 120 cm/.test(t.join(" ")), t);
      }
  }
});
