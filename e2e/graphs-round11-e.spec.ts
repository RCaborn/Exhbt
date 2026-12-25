import { test } from "@playwright/test";
import { is as check } from "./graphs";
import { graphOf, lookAt, planOf } from "../lib/graphs/graph5";
import { figure } from "../components/graphs/draw/figure";
import { fill } from "../components/graphs/draw/text";
import { bareTitle, chanceOf } from "../lib/graphs/lifted";
import { sentences as sentencesOf } from "../lib/graphs/text";
import { twice } from "../lib/graphs/twice";
import { noCause, noRange, shareScale, worthy } from "../lib/graphs/worthy";

/** Round eleven, pe: a good graph isn't lost to a misread sentence, a doubt stands under the title, and every word earns its place. Every project here is made up for this file. */
test("round eleven, pe", async () => {
  const is = (what: string, good: boolean, got?: unknown) =>
    check(what, good, got === undefined ? "" : typeof got === "string" ? got : (JSON.stringify(got) ?? String(got)).slice(0, 700));
  const file = (s: string) => ({ name: "report.md", bytes: new TextEncoder().encode(s) });
  const base = {
    finding: "",
    acrossName: "",
    rowIs: "",
    rowsAre: "",
    strong: [] as string[],
    limit: { value: "", name: "", on: "" },
    note: { text: "", on: "", at: "" },
    tested: "",
    file: { table: "", form: "", x: "", y: [], by: "" },
  };
  type Ans = { kind: string; title: string; measure: string; across: string[]; rows: [string, string[]][] } & Partial<Omit<typeof base, "rows">>;
  const ans = (a: Ans) => ({ ...base, finding: a.title, ...a, rows: a.rows.map(([name, values]) => ({ name, values })) });
  const go = async (text: string, a: Ans, looked?: (lines: { part: string; text: string }[]) => unknown) => {
    const { paper } = await planOf([file(text)]);
    paper.looks = true;
    const given = ans(a),
      l = lookAt(paper, given),
      g = graphOf(paper.m, paper, given, undefined, looked && l ? looked(l.lines) : undefined),
      r = g.plain?.recipe;
    const page = g.plain
      ? figure(g.plain, [340])
          .html.replace(/<ul>[\s\S]*?<\/ul>/g, " ")
          .replace(/<div class="gx-sr">[\s\S]*$/, " ")
          .replace(/ aria-label="[^"]*"/g, "")
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
      : "";
    return {
      g,
      r,
      user: l?.user ?? "",
      meant: l?.lines.find((q) => q.part === "meant")?.text ?? "",
      title: r ? fill(r.title, r) : "",
      chance: r?.chance ?? "",
      page,
    };
  };
  /** A look that finds every line true but the last, on what the marks show. */
  const misread = (lines: { part: string }[]) => ({
    lines: lines.map((l, i) => ({
      line: i + 1,
      check: "",
      answer: l.part === "meant" ? "false" : "true",
      wrong: l.part === "meant" ? "the line joins two different things" : "",
      better: "",
    })),
  });

  /* ---- 1. the marks are told so that nobody can misread them ---- */
  const YEARS = ["2001", "2002", "2003", "2004", "2005"],
    run = (a: string, b: string, A: number[], B: number[], title: string, measure: string): [string, Ans] => [
      `# Counts\n\n| | ${YEARS.join(" | ")} |\n|${"---|".repeat(6)}\n| ${a} | ${A.join(" | ")} |\n| ${b} | ${B.join(" | ")} |\n`,
      {
        kind: "lines",
        title,
        measure,
        across: YEARS,
        acrossName: "Year",
        rowIs: "kind",
        rowsAre: "kinds",
        rows: [
          [a, A.map(String)],
          [b, B.map(String)],
        ],
        strong: [a],
      },
    ];
  for (const [a, b, A, B, t, m] of [
    ["Herons", "Egrets", [12, 14, 17, 21, 26], [22, 21, 19, 18, 16], "Herons overtook egrets on the lake", "Nests on the lake"],
    ["Trams", "Buses", [30, 33, 38, 44, 51], [48, 46, 43, 40, 37], "Trams passed buses in daily riders", "Daily riders, thousands"],
    ["Tea", "Coffee", [61, 58, 52, 47, 41], [35, 39, 44, 49, 55], "Coffee passed tea at the market stall", "Cups sold a day"],
    ["Rye", "Barley", [8, 9, 12, 15, 19], [16, 15, 14, 13, 11], "Rye overtook barley on the farm", "Hectares sown"],
  ] as [string, string, number[], number[], string, string][]) {
    const d = await go(...run(a, b, A, B, t, m));
    is(
      `${a} and ${b}: two separate lines, each named`,
      /Two separate lines, not joined to each other: one for .+, another for /.test(d.meant) && d.meant.includes(a) && d.meant.includes(b),
      d.meant,
    );
    is(`${a}: one real reading`, d.meant.includes(`starts at ${A[0]} (2001) and ends at ${A[4]} (2005)`), d.meant);
  }
  const SHARE = (what: string, x: [string, number, number][], part: string, whole: string, title: string, measure: string): [string, Ans] => [
    `# ${what}\n\n| | ${part} | ${whole} |\n|---|---|---|\n${x.map(([n, a, b]) => `| ${n} | ${a} | ${b} |`).join("\n")}\n`,
    {
      kind: "shares",
      title,
      measure,
      across: [part, whole],
      rowIs: "group",
      rowsAre: "groups",
      rows: x.map(([n, a, b]) => [n, [String(a), String(b)]]),
      strong: [x[0]![0]],
    },
  ];
  for (const [x, part, whole, title, measure, want] of [
    [
      [
        ["Loam", 27, 36],
        ["Clay", 14, 35],
      ],
      "Sprouted",
      "Seeds",
      "Seeds sprouted more often in loam than clay",
      "Seeds that sprouted",
      ["75%", "40%"],
    ],
    [
      [
        ["Morning", 9, 50],
        ["Evening", 21, 60],
      ],
      "Late",
      "Ferries",
      "Evening ferries ran late more often than morning ones",
      "Late ferries",
      ["18%", "35%"],
    ],
    [
      [
        ["Glazed", 6, 48],
        ["Unglazed", 15, 50],
      ],
      "Cracked",
      "Pots",
      "Glazed pots cracked less often than unglazed ones",
      "Cracked pots",
      ["13%", "30%"],
    ],
    [
      [
        ["Ringed", 33, 44],
        ["Not ringed", 20, 40],
      ],
      "Returned",
      "Swallows",
      "Ringed swallows returned more often",
      "Swallows that returned",
      ["75%", "50%"],
    ],
  ] as [[string, number, number][], string, string, string, string, string[]][]) {
    const d = await go(...SHARE("Counts", x, part, whole, title, measure));
    is(
      `${part} of ${whole}: the look is sent the share beside its counts`,
      /Share drawn/.test(d.user) && want.every((w) => d.user.includes(`| ${w}`)),
      d.user.slice(0, 500),
    );
    is(
      `${part}: the marks are called shares, with one worked out`,
      /What is drawn is a share, worked out from two counts/.test(d.meant) && d.meant.includes(`${want[0]} long: ${x[0]![1]} of ${x[0]![2]}`),
      d.meant,
    );
    is(`${part}: the share is what is drawn`, d.r?.form === "shares", d.r);
  }
  {
    const d = await go(
      ...run("Herons", "Egrets", [12, 14, 17, 21, 26], [22, 21, 19, 18, 16], "Herons overtook egrets on the lake", "Nests on the lake"),
    );
    is("a graph of counts gets no column of shares", !/Share drawn/.test(d.user));
  }

  /* ---- 2. one opinion doesn't leave the page empty ---- */
  for (const c of [
    run("Herons", "Egrets", [12, 14, 17, 21, 26], [22, 21, 19, 18, 16], "Herons overtook egrets on the lake", "Nests on the lake"),
    run("Trams", "Buses", [30, 33, 38, 44, 51], [48, 46, 43, 40, 37], "Trams passed buses in daily riders", "Daily riders, thousands"),
    SHARE(
      "Seeds",
      [
        ["Loam", 27, 36],
        ["Clay", 14, 35],
      ],
      "Sprouted",
      "Seeds",
      "Seeds sprouted more often in loam than clay",
      "Seeds that sprouted",
    ),
    SHARE(
      "Pots",
      [
        ["Glazed", 6, 48],
        ["Unglazed", 15, 50],
      ],
      "Cracked",
      "Pots",
      "Glazed pots cracked less often than unglazed ones",
      "Cracked pots",
    ),
  ]) {
    const d = await go(...c, misread);
    is(`a look that misreads the marks doesn't empty the page: ${c[1].title}`, d.g.show !== "none" && !!d.g.plain, d.g.misses);
  }
  {
    const [t, a] = run("Herons", "Egrets", [12, 14, 17, 21, 26], [22, 21, 19, 18, 16], "Herons overtook egrets on the lake", "Nests on the lake"),
      d = await go(
        t,
        {
          ...a,
          rows: [
            ["Herons", ["112", "114", "117", "121", "126"]],
            ["Egrets", ["222", "221", "219", "218", "216"]],
          ],
        },
        misread,
      );
    is("numbers that aren't in the files still draw nothing", !d.g.plain, d.g.misses);
  }

  /* ---- 3. versions of one thing ---- */
  const pairs: [string, string, boolean][] = [
    ["Rough edit", "Final edit", true],
    ["First sketch", "Final sketch", true],
    ["Draft leaflet", "Final leaflet", true],
    ["Baseline", "Re-test", true],
    ["Old mix", "New mix", true],
    ["Cut A", "Cut B", false],
    ["Rough path", "Smooth path", false],
    ["Shoulder cut", "Loin cut", false],
    ["Boys", "Girls", false],
    ["North shore", "South shore", false],
  ];
  for (const [a, b, want] of pairs) {
    const p = {
      kind: "pair",
      across: [{ name: a }, { name: b }],
      rows: [
        {
          name: "One",
          cells: [
            { v: 1, text: "1" },
            { v: 2, text: "2" },
          ],
        },
      ],
      rowIs: "thing",
      title: "",
      measure: "Length",
      finding: "",
    };
    let got: unknown;
    try {
      got = twice(p as never, "" as never);
    } catch {
      got = "threw";
    }
    is(`${a} and ${b}: ${want ? "one thing twice" : "two things"}`, !!got === want, got);
  }

  /* ---- 4. a doubt stands under the title, with its number ---- */
  for (const [t, bare] of [
    ["Beans grew taller under red light, maybe by chance", "Beans grew taller under red light"],
    ["Swifts nested higher than martins, but it could be chance", "Swifts nested higher than martins"],
    ["Older bells rang flatter, perhaps by luck", "Older bells rang flatter"],
    ["Salted roads dried sooner, though the gap could be down to chance", "Salted roads dried sooner"],
    ["Chance of rain rose through March", null],
    ["Players trusted luck more than skill", null],
    ["Second-chance shops sold more coats", null],
    ["Late buses may be due to roadworks", null],
  ] as [string, string | null][])
    is(`the title "${t}" ${bare ? "loses its tail" : "stays"}`, bareTitle(t) === bare, bareTitle(t));
  const say = (t: string) => sentencesOf(t) as never,
    near = (about: string, text: string) => JSON.stringify(chanceOf(about, say(text)));
  for (const [about, text, want] of [
    ["Swifts nested higher than martins", "Swifts nested higher than martins, but not clearly (t-test, p = 0.31).", '{"p":"0.31"}'],
    ["Blue bait caught more moths", "Blue bait caught more moths than white. The difference was not significant (p = .238).", '{"p":"0.24"}'],
    ["Waxed skis were faster", "Waxed skis were faster by 0.4 seconds (95% CI -0.3 to 1.1).", '{"range":"\u22120.3 to 1.1 seconds"}'],
    ["Pine smelled stronger", "Pine smelled stronger than cedar. I did not run a statistical test.", '{"untested":true}'],
    ["Swifts nested higher than martins", "Swifts nested higher than martins (p = 0.003).", "{}"],
    ["Waxed skis were faster", "Waxed skis were faster by 0.8 seconds (95% CI 0.3 to 1.3).", "{}"],
    ["Pine smelled stronger", "Pine smelled stronger than cedar, tested with 40 people.", "{}"],
  ] as [string, string, string][])
    is(`"${text}" gives ${want}`, near(about, text) === want, near(about, text));
  is(
    "of two p-values the one in the title's own sentence is used",
    near("Blue bait caught more moths", "Blue bait caught more moths (p = 0.27). Trap height made no difference to beetles (p = 0.62).") ===
      '{"p":"0.27"}',
    near("Blue bait caught more moths", "Blue bait caught more moths (p = 0.27). Trap height made no difference to beetles (p = 0.62)."),
  );
  const names = (what: string, x: [string, string][], text: string, title: string, measure: string, more: Partial<Ans> = {}): [string, Ans] => [
    `# ${what}\n\n${text}\n\n| | ${measure} |\n|---|---|\n${x.map(([n, v]) => `| ${n} | ${v} |`).join("\n")}\n`,
    { kind: "dots", title, measure, across: [], rowIs: "kind", rowsAre: "kinds", rows: x.map(([n, v]) => [n, [v]]), strong: [x[0]![0]], ...more },
  ];
  for (const [c, line] of [
    [
      names(
        "Bait",
        [
          ["Blue bait", "31"],
          ["White bait", "27"],
        ],
        "Blue bait caught more moths than white bait, 31 against 27 a night. The difference was not significant (t-test, p = 0.24).",
        "Blue bait caught more moths than white, maybe by chance",
        "Mean moths a night",
      ),
      /^p = 0\.24: /,
    ],
    [
      names(
        "Bells",
        [
          ["Old bells", "14"],
          ["New bells", "11"],
        ],
        "Old bells rang longer than new bells, 14 seconds against 11. A Mann-Whitney test gave p = 0.41, so this could be chance.",
        "Old bells rang longer than new bells",
        "Mean ring, seconds",
        { tested: "nine bells of each; the gap could be chance" },
      ),
      /^p = 0\.41: /,
    ],
    [
      names(
        "Bells",
        [
          ["Old bells", "14"],
          ["New bells", "11"],
        ],
        "Old bells rang longer than new bells, 14 seconds against 11. I rang nine bells of each, and the error bars overlap.",
        "Old bells rang longer than new bells",
        "Mean ring, seconds",
        { tested: "nine bells of each; the error bars overlap" },
      ),
      // The write-up has the error bars and no word of chance, so code adds none (ASKED.md, B2).
      /^The error bars overlap$/,
    ],
  ] as [[string, Ans], RegExp][]) {
    const d = await go(...c);
    is(`${c[1].title}: the doubt is under the title with its number`, line.test(d.chance), { chance: d.chance, title: d.title, tested: d.r?.tested });
    is("and the title hasn't got it", !/chance/i.test(d.title), d.title);
    is(
      "it is printed right under the title, once",
      d.page.includes(d.chance.replace(/[:,].*/, "")) &&
        (d.page.match(/could be chance/g) ?? []).length === (/could be chance/.test(d.chance) ? 1 : 0),
      (d.page.match(/could be chance/g) ?? []).length,
    );
  }
  {
    const d = await go(
      ...names(
        "Bait",
        [
          ["Blue bait", "31"],
          ["White bait", "17"],
        ],
        "Blue bait caught more moths than white bait, 31 against 17 a night (t-test, p = 0.002).",
        "Blue bait caught more moths than white",
        "Mean moths a night",
      ),
    );
    is("a clear gap gets no such line", !d.chance, d.chance);
  }

  /* ---- 5. a note is worth its place ---- */
  const P = (o: object) =>
      ({
        kind: "dots",
        title: "Blue bait caught more moths than white",
        measure: "Mean moths a night",
        across: [],
        rows: [],
        strong: [],
        leftOut: [],
        ...o,
      }) as never,
    kept = (note: string, o: object = {}) => !!worthy(P({ note: { text: note, on: "Blue bait" }, ...o }), "").p.note;
  for (const [t, o] of [
    ["one person left it blank", {}],
    ["two didn't answer", {}],
    ["three skipped the question", {}],
    ["one answer missing", {}],
    ["one reading far off, probably a gust", {}],
    ["a single outlier at 90", {}],
    ["watched on two evenings only", { tested: "Two evenings of watching at the pond" }],
    ["more moths came to blue bait", {}],
  ] as [string, object][])
    is(`"${t}" isn't printed`, !kept(t, o));
  for (const [t, o] of [
    ["lamp failed on night six", {}],
    ["includes the week of the storm", {}],
    ["over the target", {}],
    ["one reading far off, probably a gust", { measure: "Moths on 4 May" }],
    ["left the hive in June", {}],
    ["end of the bait trial", { title: "Moths rose in the trial and then fell" }],
    ["end of the trial", { title: "Moths rose in the trial and then fell" }],
    ["lamp out for two nights", { tested: "Two nights with each bait" }],
    ["counted by a different person", { tested: "Twelve nights with each bait" }],
    ["only 5 nests here", { tested: "Twelve nights with each bait" }],
  ] as [string, object][])
    is(`"${t}" stays`, kept(t, o));
  is(
    "what is said of one reading is kept with how the data was read",
    (worthy(P({ note: { text: "one reading far off, probably a gust", on: "Blue bait" } }), "").p.leftOut as string[]).some((s) =>
      /^Blue bait: one reading far off/.test(s),
    ),
  );

  /* ---- 5b. a line about the test that only counts what is drawn ---- */
  const T5 = (tested: string, o: object = {}) =>
    !!worthy(
      P({
        kind: "lines",
        across: YEARS.map((name) => ({ name })),
        rows: [
          { name: "Herons", cells: [] },
          { name: "Egrets", cells: [] },
        ],
        tested,
        ...o,
      }),
      "",
    ).p.tested;
  for (const t of ["Five years of nests for two birds", "5 years at one lake", "Five years of nest numbers", "Two birds over five years"])
    is(`"${t}" isn't printed under two lines of five years`, !T5(t));
  for (const [t, o] of [
    ["Five years, 12 visits each", {}],
    ["Five years, counted from one boat", {}],
    ["Three summers at two lakes", {}],
    ["Five years; the gap could be chance", {}],
    ["Five years, 40 ponds", {}],
    ["Five years of nests for two birds", { kind: "dots" }],
  ] as [string, object][])
    is(`"${t}" stays`, T5(t, o));

  /* ---- 6. an average says what it is the average of ---- */
  const L = (name: string, text: string) =>
      ({
        kind: "lines",
        title: "",
        measure: "Rain, mm",
        across: ["1901", "1902", "1903", "1904", "1905", "1906", "1907"].map((n) => ({ name: n })),
        rows: [],
        leftOut: [],
        strong: [],
        limit: { on: "values", name, text },
      }) as never,
    span = (name: string, text: string, say1: string) => worthy(L(name, text), say1).p.limit!.name;
  for (const [n, t, s, want] of [
    ["average rain", "41.5", "From 1901 to 1904 the average rain was 41.5 mm.", "average rain, 1901 to 1904"],
    ["mean", "41.5", "The mean for 1902-1905 was 41.5 mm.", "mean, 1902 to 1905"],
    ["usual rain", "40", "Between 1901 and 1903 it was usually 40 mm.", "usual rain, 1901 to 1903"],
    ["median", "39", "The median was 39 mm over the years 1903 to 1906.", "median, 1903 to 1906"],
    ["average rain", "41.5", "From 1901 to 1907 the average rain was 41.5 mm.", "average rain"],
    ["flood level", "60", "From 1901 to 1904 the flood level was 60 mm.", "flood level"],
    ["average rain", "41.5", "The average rain was 41.5 mm. From 1901 to 1904 it was dry.", "average rain"],
    ["average, 1901 to 1904", "41.5", "From 1901 to 1904 the average rain was 41.5 mm.", "average, 1901 to 1904"],
  ] as [string, string, string, string][])
    is(`${n} ${t}, "${s}": ${want}`, span(n, t, s) === want, span(n, t, s));

  /* ---- 7. "after", where nothing was there to compare with ---- */
  const ALONE = "There was no comparison group, so I can't say why.";
  for (const [t, text, want] of [
    ["Lambs gained most from the new feed", ALONE, "Lambs gained most after the new feed"],
    ["Balance improved thanks to weekly yoga", "They would probably have improved anyway.", "Balance improved after weekly yoga"],
    ["Queues fell because of the new sign", "We had no control site.", "Queues fell after the new sign"],
    ["Scores rose due to extra rehearsals", "I did not have a control group.", "Scores rose after extra rehearsals"],
    ["Lambs gained most from the new feed", "A second pen kept the old feed.", "Lambs gained most from the new feed"],
    ["Scores rose from nine to fourteen", ALONE, "Scores rose from nine to fourteen"],
    ["Lambs gained from 20 to 31 kg", ALONE, "Lambs gained from 20 to 31 kg"],
    ["Queues fell from May", ALONE, "Queues fell from May"],
  ] as [string, string, string][])
    is(`"${t}", "${text}"`, noCause(t, text) === want, noCause(t, text));

  /* ---- 8. what a scale is called ---- */
  const S = (measure: string, part: string, whole: string, of: number[] = [40, 41]) =>
    shareScale({ kind: "shares", measure, across: [{ name: part }, { name: whole }], rows: of.map((v) => ({ cells: [{ v: 9 }, { v }] })) } as never);
  for (const [m, a, b, want] of [
    ["Tenants who agreed", "Said so", "Answered", "% of the 40 or 41 tenants who answered"],
    ["Nurses' replies", "Agreed", "Replied", "% of the 40 or 41 nurses who replied"],
    ["Views on parking", "Yes", "Answered", "% of those who answered"],
    ["Songs that borrowed a tune", "Tune", "Songs", "Songs that borrowed a tune"],
    ["Letters with a stamp missing", "Stamp", "Letters", "Letters with a stamp missing"],
    ["Poems shown as songs", "Song", "Poems", "Poems shown as songs"],
    ["Sleepers resting under 7 hours", "Under 7 hours", "Sleepers", undefined],
    ["Expert speaking roles", "Expert roles", "Speaking roles", undefined],
    ["Late ferries", "Late", "Ferries", undefined],
    ["Seeds that sprouted", "Sprouted", "Seeds", undefined],
    ["Share of pots cracked", "Pots cracked", "Pots", undefined],
    ["Voters by age", "Walked", "Voted", "Walked, % of the 40 or 41 voters who voted"],
  ] as [string, string, string, string | undefined][])
    is(`${m}: ${a} of ${b}`, S(m, a, b) === want, S(m, a, b));
  is(
    "counts that differ aren't one number of people",
    S("Tenants who agreed", "Said so", "Answered", [40, 90]) === "% of tenants who answered",
    S("Tenants who agreed", "Said so", "Answered", [40, 90]),
  );
  for (const [n, most, want] of [
    ["Pain score, 0 to 10", 6, "Pain score"],
    ["Fine in pounds, 0 to 500", 220, "Fine in pounds"],
    ["Hours allowed (0 to 48)", 20, "Hours allowed"],
    ["Rating from 1 to 100", 61, "Rating"],
    ["Pain score, 0 to 10", 9, "Pain score, 0 to 10"],
    ["Rain from 1901 to 1904", 1903, "Rain from 1901 to 1904"],
    ["Trees 5 to 9 m tall", 4, "Trees 5 to 9 m tall"],
    ["Pain score", 6, "Pain score"],
  ] as [string, number, string][])
    is(`${n}, highest ${most}`, noRange(n, most) === want, noRange(n, most));
  /* ---- 9. the doubt's own line doesn't cost a row its name ---- */
  const NAMES = "Ash Beech Cedar Elm Fir Hazel Holly Larch Lime Maple Oak Pine Plum Rowan Thorn Willow Yew Alder Birch Pear".split(" "),
    named = (i: number): string => NAMES[i];
  const list = (n: number, thing: string, a: string, b: string, title: string, measure: string, doubt: boolean): [string, Ans] => {
    const rows = Array.from({ length: n }, (_, i): [string, string[]] => [named(i), [String(20 + ((i * 7) % 13)), String(24 + ((i * 11) % 17))]]);
    return [
      `# Trial\n\n| ${thing} | ${a} | ${b} |\n|---|---|---|\n${rows.map(([r, v]) => `| ${r} | ${v.join(" | ")} |`).join("\n")}\n\n${doubt ? `${title}, but the difference was not significant (paired t-test, p = 0.21).` : `${title}.`}\n`,
      { kind: "pairs", title, measure, across: [a, b], rowIs: thing, rowsAre: "each", tested: doubt ? "The gap could be chance" : "", rows },
    ];
  };
  for (const [n, thing, a, b, title, measure] of [
    [18, "Kite", "Short tail", "Long tail", "Long tails kept kites up longer", "Minutes in the air"],
    [19, "Hive", "Shade", "Sun", "Hives in the sun made more honey", "Jars of honey"],
    [20, "Boat", "Old sail", "New sail", "New sails made boats faster", "Laps in a day"],
    [20, "Loaf", "Cold", "Warm", "Loaves rose higher in the warm", "Height in millimetres"],
  ] as const) {
    const d = await go(...list(n, thing, a, b, title, measure, true)),
      e = await go(...list(n, thing, a, b, title, measure, false)),
      more = (t: string) => / \d+ more\b/.exec(t)?.[0] ?? "none";
    is(
      `${thing}s: the doubt stands under the title with its number`,
      d.r?.chance?.includes("p = 0.21") === true && d.page.includes("p = 0.21"),
      d.page.slice(0, 200),
    );
    is(`${thing}s: as many names in view as without the doubt`, more(d.page) === more(e.page), `${more(d.page)} / ${more(e.page)}`);
    is(`${thing}s: no doubt, no line`, !e.r?.chance && !!e.r, e.page.slice(0, 200));
  }
});
