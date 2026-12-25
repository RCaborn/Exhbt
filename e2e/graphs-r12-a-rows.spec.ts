import { test } from "@playwright/test";
import { drawn, material } from "./fixtures/graphs/cases/forms-kit";
import { fill } from "../components/graphs/draw/text";
import { type Checked } from "../components/graphs/draw";
import { go } from "./fixtures/graphs/cases/r12-a-kit";
import { is } from "./graphs";

/**
 * A title is refused only when a row it speaks of, with its number, says otherwise. The row is the one the title names; failing that the row for all of them together;
 * failing that any row that bears it out. And a picture that prints how far each number could be out answers by itself whether the finding could be chance.
 */
test("a title is refused only when a row it speaks of, with its number, says otherwise", async () => {
  const DOUBT = "Five of the results had confidence intervals that crossed zero, so on their own they could be chance.",
    est = (who: string, l: [string, number, number, number][], what: string) => [[who, what, "95% CI lower", "95% CI upper"], ...l];
  const POOLED: [string, (string | number)[][], string, string, string[]][] = [
    [
      "hives",
      est(
        "Apiary",
        [
          ["Apiary A", 2.1, -3.0, 7.2],
          ["Apiary B", 4.4, 0.6, 8.2],
          ["Apiary C", -1.2, -7.0, 4.6],
          ["Apiary D", 3.0, -0.5, 6.5],
          ["Apiary E", 2.6, -1.4, 6.6],
          ["All 5 apiaries", 2.9, 1.1, 4.7],
        ],
        "Difference in honey yield (kg)",
      ),
      "# Does winter feeding raise honey yield?\n\nFive apiaries, each with fed and unfed hives. Together, fed hives gave 2.9 kg more honey (95% CI 1.1 to 4.7).",
      "Winter feeding raised honey yield a little in five apiaries",
      ["Apiary C raised honey yield"],
    ],
    [
      "reading",
      est(
        "School",
        [
          ["School A", -4.1, -9.6, 1.4],
          ["School B", -6.0, -10.4, -1.6],
          ["School C", 1.5, -5.0, 8.0],
          ["School D", -3.2, -7.7, 1.3],
          ["Overall", -3.9, -6.3, -1.5],
        ],
        "Difference in reading time (seconds)",
      ),
      "# Do wider line gaps speed reading?\n\nFour schools timed pupils on two layouts. Overall, pupils read the wider layout 3.9 seconds faster (95% CI -6.3 to -1.5).",
      "Wider line gaps shortened reading time a little across four schools",
      ["School C shortened reading time"],
    ],
    [
      "concrete paths",
      est(
        "Site",
        [
          ["Site A", 1.0, -2.2, 4.2],
          ["Site B", 3.6, 0.9, 6.3],
          ["Site C", 2.2, -1.0, 5.4],
          ["Site D", 2.9, -0.6, 6.4],
          ["All sites", 2.5, 1.0, 4.0],
        ],
        "Difference in walking speed (cm/s)",
      ),
      "# Do smoother paths raise walking speed?\n\nFour sites, before and after resurfacing. All sites together rose by 2.5 cm/s (95% CI 1.0 to 4.0).",
      "Resurfacing raised walking speed a little at four sites",
      [],
    ],
    [
      "salt",
      est(
        "Bakery",
        [
          ["Bakery A", -0.4, -1.1, 0.3],
          ["Bakery B", -0.9, -1.6, -0.2],
          ["Bakery C", 0.2, -0.8, 1.2],
          ["Bakery D", -0.6, -1.3, 0.1],
          ["Bakery E", -0.5, -1.2, 0.2],
          ["Pooled", -0.6, -0.9, -0.3],
        ],
        "Difference in taste score (points)",
      ),
      "# Does less salt lower the taste score?\n\nFive bakeries ran the same tasting. Pooled, the score fell by 0.6 points (95% CI -0.9 to -0.3).",
      "Cutting salt lowered the taste score a little in five bakeries",
      [],
    ],
  ];
  for (const [name, table, report, title, wrong] of POOLED) {
    const r = await go([table], `${report} ${DOUBT}`, { title, take: "ranges" });
    is(`${name}: a title about them all is held to the row for them all`, r.stands && r.g?.recipe.form === "ranges", r.why);
    is(
      `${name}: and nothing says a clear result could be chance`,
      !r.g?.recipe.unclear && !r.g?.recipe.chance && !r.asks.some((q) => /chance/.test(q)),
      JSON.stringify([r.g?.recipe.unclear, r.g?.recipe.chance, r.asks]),
    );
    for (const t of wrong) {
      const w = await go([table], `${report} ${DOUBT}`, { title: t, take: "ranges" });
      is(`${name}: "${t}" is false and gives way`, !w.stands, w.why);
      is(`${name}: code's own words are ones people say`, !/\bmade a difference of\b/.test(w.title), w.title);
    }
  }
  /* Near misses: the row for them all takes "no difference" in, or it goes the other way, or the title names one row, or there is no row for them all. */
  {
    const t = (lo: number, hi: number, v: number) =>
        est(
          "Farm",
          [
            ["Farm A", 1.2, -2.0, 4.4],
            ["Farm B", 0.4, -3.0, 3.8],
            ["Farm C", 2.4, 0.2, 4.6],
            ["All 3 farms", v, lo, hi],
          ],
          "Difference in milk yield (litres)",
        ),
      say = (more: string) => `# Does music raise milk yield?\n\nThree farms. ${more} The gap could be chance.`;
    const open = await go([t(-0.4, 3.0, 1.3)], say("Together the difference was 1.3 litres (95% CI -0.4 to 3.0)."), {
      title: "Music raised milk yield a little on three farms",
      take: "ranges",
    });
    is(
      "all of them together could be no difference: the doubt stands",
      !!open.g && (!!open.g.recipe.unclear || !!open.g.recipe.chance),
      JSON.stringify([open.why, open.g?.recipe.unclear, open.g?.recipe.chance]),
    );
    const back = await go([t(-3.1, -0.3, -1.7)], say("Together the difference was -1.7 litres (95% CI -3.1 to -0.3)."), {
      title: "Music raised milk yield a little on three farms",
      take: "ranges",
    });
    is("all of them together went the other way: refused", !back.stands, back.why);
    const one = await go([t(0.2, 2.6, 1.4)], say("Together the difference was 1.4 litres (95% CI 0.2 to 2.6)."), {
      title: "Farm B raised milk yield",
      take: "ranges",
    });
    is(
      "one row named, and its own range takes no difference in: refused or doubted",
      !one.stands || !!one.g?.recipe.unclear || !!one.g?.recipe.chance,
      one.why,
    );
    const none = await go([t(0.2, 2.6, 1.4).slice(0, 4)], say("Farm C gave 2.4 litres more (95% CI 0.2 to 4.6)."), {
      title: "Farm A raised milk yield",
      take: "ranges",
    });
    is(
      "no row for them all, and the row named isn't clear: refused or doubted",
      !none.stands || !!none.g?.recipe.unclear || !!none.g?.recipe.chance,
      none.why,
    );
  }

  /* Answers on a scale: "Most ..." is about the statement its own half names, and the number in the other half belongs to the other. */
  const ASK = ["Strongly disagree", "Disagree", "Neither", "Agree", "Strongly agree"],
    scale = async (statements: [string, number[]][], report: string, title: string) => {
      const g: Checked | null = drawn(
        "scale",
        await material("answers.csv", [["Statement", ...ASK], ...statements.map(([s, n]) => [s, ...n])], report),
        { title },
      );
      return { g, title: g ? fill(g.recipe.title, g.recipe) : "", why: g?.recipe.misses?.join("; ") ?? "nothing drawn" };
    };
  const SCALES: [string, [string, number[]][], string, string][] = [
    [
      "buses",
      [
        ["I have enough time to change buses", [14, 12, 4, 8, 2]],
        ["Night buses are useful to me", [1, 2, 3, 18, 16]],
        ["I feel safe waiting at night", [12, 15, 3, 7, 3]],
      ],
      "Most riders found night buses useful, but only 25% felt safe waiting",
      "Few riders found night buses useful, but only 25% felt safe waiting",
    ],
    [
      "allotments",
      [
        ["I have the tools I need", [10, 11, 4, 4, 1]],
        ["Growing food makes me happier", [0, 1, 2, 12, 15]],
        ["I know how to store seeds", [9, 12, 3, 5, 1]],
      ],
      "Most growers said growing food made them happier, but only 20% knew how to store seeds",
      "Few growers said growing food made them happier, but only 20% knew how to store seeds",
    ],
    [
      "nurses",
      [
        ["I get my breaks on time", [20, 15, 5, 8, 2]],
        ["The new handover sheet saves time", [2, 3, 5, 25, 15]],
        ["I was trained to use the sheet", [15, 17, 3, 11, 4]],
      ],
      "Most nurses said the handover sheet saves time, but just 30% were trained to use it",
      "Few nurses said the handover sheet saves time, but just 30% were trained to use it",
    ],
    [
      "choirs",
      [
        ["I practise at home every week", [9, 9, 2, 4, 1]],
        ["Singing together lifts my mood", [0, 1, 1, 10, 13]],
        ["I can read music with ease", [7, 9, 3, 5, 1]],
      ],
      "Most singers said singing together lifts their mood, while only 24% read music with ease",
      "Few singers said singing together lifts their mood, while only 24% read music with ease",
    ],
  ];
  for (const [name, l, yes, no] of SCALES) {
    const a = await scale(l, `# ${name}\n\nPeople answered three statements. ${yes}.`, yes),
      b = await scale(l, `# ${name}\n\nPeople answered three statements.`, no);
    is(`${name}: "${yes}" stands`, a.title === yes, `${a.title} | ${a.why}`);
    is(`${name}: "${no}" gives way`, b.title !== no, b.title);
  }
  {
    const l = SCALES[0]![1],
      t = async (s: string) => (await scale(l, "# Buses\n\nForty riders answered.", s)).title;
    is(
      "most of one statement, named alone, and untrue of it: refused",
      (await t("Most riders felt safe waiting at night")) !== "Most riders felt safe waiting at night",
    );
    is(
      "and where it is true of the one it names it stands",
      (await t("Most riders found night buses useful")) === "Most riders found night buses useful",
    );
  }

  /* What was heard for what was said: "most often" is about the commonest mistake, and no other pair may be called that. */
  const heard = (names: string[], n: number[][]) => [["Played", ...names], ...names.map((a, i) => [a, ...n[i]!])];
  for (const [name, names, n, yes, no] of [
    [
      "birds",
      ["wren", "robin", "dunnock"],
      [
        [30, 2, 8],
        [3, 35, 2],
        [1, 4, 35],
      ],
      "Walkers most often heard wren and answered dunnock",
      "Walkers most often heard robin and answered wren",
    ],
    [
      "notes",
      ["do", "re", "mi", "fa"],
      [
        [20, 1, 1, 2],
        [2, 18, 3, 1],
        [1, 2, 12, 9],
        [0, 1, 2, 21],
      ],
      "Singers most often heard mi and wrote fa",
      "Singers most often heard re and wrote mi",
    ],
    [
      "signs",
      ["stop", "yield", "merge"],
      [
        [40, 3, 1],
        [14, 28, 2],
        [2, 3, 39],
      ],
      "Drivers most often saw yield and picked stop",
      "Drivers most often saw merge and picked stop",
    ],
    [
      "smells",
      ["mint", "clove", "basil"],
      [
        [22, 2, 6],
        [1, 27, 2],
        [11, 3, 16],
      ],
      "Tasters most often given basil and chose mint",
      "Tasters most often given mint and chose clove",
    ],
  ] as [string, string[], number[][], string, string][]) {
    const m = await material(
        "answers.csv",
        heard(names, n),
        `# What was taken for what\n\nEach was played or shown to people, who said which it was.`,
      ),
      a = drawn("grid", m, { title: yes }),
      b = drawn("grid", m, { title: no });
    is(
      `${name}: the commonest mistake may be called that`,
      !!a && fill(a.recipe.title, a.recipe) === yes,
      a ? `${fill(a.recipe.title, a.recipe)} ${a.recipe.misses?.join("; ")}` : "nothing",
    );
    is(`${name}: and a rarer one may not`, !b || fill(b.recipe.title, b.recipe) !== no, b ? fill(b.recipe.title, b.recipe) : "");
  }
});
