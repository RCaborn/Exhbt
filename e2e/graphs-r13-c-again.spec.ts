import { test } from "@playwright/test";
import { drawn, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { dice, hold, type Rows } from "./fixtures/graphs/cases/r13-c-kit";
import { Ties } from "../lib/graphs/forms/kit";
import { gainsaid } from "../lib/graphs/gainsaid";
import { onlyNames } from "../lib/graphs/forms/one-mark";
import { yesNo } from "../lib/graphs/forms/yes-no";
import { read } from "../lib/graphs/forms/all";
import { speak } from "../components/graphs/draw";
import { is } from "./graphs";

test("r13-c-again", async () => {
  const d = dice(77),
    f = (v: number, n: number) => v.toFixed(n);

  /* shots on a pitch 120 by 80, a goal as 1 and 0 */
  {
    const P = Array.from({ length: 96 }, (_, i) => {
        const near = i < 58,
          x = near ? 103.5 + d.u() * 15 : 86 + d.u() * 13,
          y = Math.max(near ? 20 : 8, Math.min(near ? 60 : 72, 40 + d.n(0, near ? 7 : 11)));
        return { x, y, near, goal: near ? i % 5 === 0 : i % 19 === 0 };
      }),
      n = (l: typeof P) => l.filter((s) => s.goal).length,
      I = P.filter((s) => s.near),
      O = P.filter((s) => !s.near),
      rows: Rows = [["match_id", "loc_x", "loc_y", "is_goal"], ...P.map((s, i) => [7000 + Math.floor(i / 9), f(s.x, 1), f(s.y, 1), s.goal ? 1 : 0])],
      G = await hold(
        "spots",
        [
          {
            name: "shots on somebody else's pitch",
            file: "shots.csv",
            rows,
            report: `# Is a long shot worth it?\n\nThe open data has a pitch 120 long and 80 wide. ${n(I)} of the ${I.length} shots from inside the penalty box were goals, and ${n(O)} of the ${O.length} from outside it.`,
            told: { title: "Shots from outside the box rarely went in", measure: "Where each shot was taken" },
            says: [`${n(I)} of ${I.length}`, `${n(O)} of ${O.length}`, "went in"],
            false: [
              "Shots from outside the box went in more often",
              "Most shots from inside the box went in",
              "More goals came from outside the box than inside",
              "Fewer goals came from inside the box than from outside",
              "No shots went in",
            ],
            also: [
              "Most goals came from inside the box",
              "More goals came from inside the box than outside",
              "No shots from the halfway line",
              "No more than 2 shots from outside went in",
            ],
          },
        ],
        [],
      ),
      X = read(G.get("shots on somebody else's pitch")!).val("x") as number[],
      av = X.reduce((a, b) => a + b, 0) / X.length;
    is("people shoot from in front of the goal, in the middle of the pitch", Math.abs(av - 34) < 2.5, String(av));
  }
  /* trees by grid reference */
  {
    const T = Array.from({ length: 130 }, (_, i) => {
        const e = 412200 + d.u() * 300,
          n = 98400 + d.u() * 200;
        return [`T${i}`, i === 9 ? "" : f(e, 1), i === 9 ? "" : f(n, 1), d.u() < (n < 98460 ? 0.7 : 0.05) ? 1 : 0];
      }) as (string | number)[][],
      dead = T.filter((r) => r[3] === 1 && r[1] !== "").length,
      rows: Rows = [["tag", "easting_m", "northing_m", "dead"], ...T],
      text = `# Where did the elms die?\n\nI mapped 130 elms with a GPS and wrote 1 for a dead one and 0 for a living one. Most of the dead ones stand along the southern edge.`,
      G = await hold(
        "spots",
        [
          {
            name: "elms in ones and noughts",
            file: "elms.csv",
            rows,
            report: text,
            told: { title: "The elms that died stood along the southern edge", rowIs: "elm", rowsAre: "elms" },
            says: [`${dead} of 129`, "were dead", "North \u2191"],
            false: [
              "The elms that died stood along the northern edge",
              "Most of the elms died",
              "Dead elms stood at the north end",
              "No elms died in the drought",
              "Dead elms were rare in the south",
            ],
            also: ["Dead elms were rare in the north", "Fewest elms died at the northern edge", "Most of the elms survived"],
          },
          {
            name: "the same elms, by who lived",
            file: "elms.csv",
            rows,
            report: text,
            told: { title: "The elms that survived stood in the north" },
            says: [`${129 - dead} of 129`, "were alive"],
            false: ["The elms that survived stood in the south"],
          },
        ],
        [
          {
            name: "two scores with an x and a y before them",
            file: "s.csv",
            rows: [
              ["x_reading", "y_maths", "passed"],
              ...Array.from({ length: 60 }, (_, i) => [40 + ((i * 7) % 50), 30 + ((i * 11) % 60), i % 3 ? "yes" : "no"]),
            ],
            report: "# Who passes?\n\nSixty pupils sat a reading test and a maths test, and I noted who passed the year.",
          },
          {
            name: "x and y with no word of a place",
            file: "xy.csv",
            rows: [["x", "y", "success"], ...Array.from({ length: 40 }, (_, i) => [i * 0.3, (i * 7) % 13, i % 2])],
            report: "# Tuning a solver\n\nI tried 40 settings of two numbers and noted whether the solver finished.",
          },
          {
            name: "an outcome of 1 and 0 that nothing explains",
            file: "o.csv",
            rows: [["x_m", "y_m", "outcome"], ...Array.from({ length: 40 }, (_, i) => [i * 1.3, (i * 7) % 13, i % 2])],
            report: "# Forty traps\n\nI mapped forty traps in a wood and coded what became of each.",
          },
        ],
      );
    is("a dead tree is called one, and no 1 reaches a reader", !/\b1 or\b/.test(seen(G.get("elms in ones and noughts")!)));
  }
  {
    const c = async (h: string, v: (string | number)[]) =>
      yesNo((await material("t.csv", [["n", h], ...v.map((x, i) => [i * 1.7, x])], "Some rows.")).tables[0]!.cols[1]!);
    const V = Array.from({ length: 20 }, (_, i) => i % 3);
    is(
      "1 and 0 under a heading that says what of",
      (
        await c(
          "infected",
          V.map((x) => (x ? 1 : 0)),
        )
      )?.no === "Not infected",
    );
    is(
      "yes and no",
      (
        await c(
          "goal",
          V.map((x) => (x ? "Yes" : "No")),
        )
      )?.no === "No goal",
    );
    is(
      "a sex is no ending",
      (await c(
        "male",
        V.map((x) => (x ? 1 : 0)),
      )) === null,
    );
    is("three answers aren't two", (await c("infected", V)) === null);
    is(
      "1 and 2 are a code",
      (await c(
        "infected",
        V.map((x) => (x ? 1 : 2)),
      )) === null,
    );
  }

  /* round a circle: a setting written as a number, and things that turn and don't come back */
  {
    const rows: Rows = [["bearing_deg", "height_mm", "lux"]];
    for (const h of [100, 400])
      for (let a = -180; a < 180; a += 15)
        if (!(h === 400 && a === 45)) rows.push([a, h, f((h === 100 ? 90 : 40) * (1 + Math.cos((a * Math.PI) / 180)) * 0.5 + 10 + d.n(0, 0.6), 1)]);
    const tone: Rows = [["angle_deg", "freq_hz", "spl_db"]];
    for (const h of [250, 4000])
      for (let a = 0; a < 360; a += 20) tone.push([a, h, f(80 - (h === 250 ? 2 : 14) * (1 - Math.cos((a * Math.PI) / 180)) + d.n(0, 0.2), 1)]);
    await hold(
      "round",
      [
        {
          name: "a lantern at two heights",
          file: "lantern.csv",
          rows,
          report:
            "# Which way does a lantern shine?\n\nI set a lantern on a turntable and read the light all the way round it in 15 degree steps, with the meter 100 mm up and then 400 mm up.",
          told: { title: "The lantern was brightest in front when read 100 mm up" },
          says: ["100 mm", "400 mm", "47 readings"],
          false: [],
        },
        {
          name: "a horn at two pitches down one column",
          file: "horn.csv",
          rows: tone,
          report:
            "# A horn's directivity\n\nI turned a horn through a full circle in 20 degree steps, facing the microphone at 0. At 4 kHz it was far quieter behind than in front, and at 250 Hz hardly at all.",
          told: { title: "The horn was far quieter behind at 4 kHz" },
          says: ["4 kHz", "250 Hz", "quieter behind"],
          false: [
            "The horn was louder behind than in front at 4 kHz",
            "The horn threw 250 Hz forwards but 4 kHz everywhere",
            "250 Hz was quieter behind than 4 kHz",
          ],
          also: ["The horn threw 4 kHz forwards but 250 Hz everywhere", "4 kHz was quieter behind than 250 Hz"],
        },
      ],
      [
        {
          name: "a dial wound up by turning",
          file: "pot.csv",
          rows: [["angle_deg", "output_v"], ...Array.from({ length: 34 }, (_, i) => [i * 10, f(i * 0.15 + d.n(0, 0.01), 3)])],
          report: "# Is a cheap dial straight?\n\nI turned a dial through a whole turn in 10 degree steps and read the volts.",
        },
        {
          name: "a screw going in",
          file: "screw.csv",
          rows: [["angle_deg", "depth_mm"], ...Array.from({ length: 25 }, (_, i) => [i * 15, f(i * 0.05, 2)])],
          report: "# How deep does one full turn go?\n\nThe depth of a screw through a full turn, every 15 degrees.",
        },
      ],
    );
  }

  /* studies with a variance, below nothing, and in cells with their range */
  {
    const S = Array.from({ length: 22 }, (_, i) => {
        const se = 0.05 + i * 0.016;
        return {
          n: `${["Ash", "Birch", "Cole", "Drew", "Ellis", "Frost"][i % 6]} ${1999 + i}`,
          e: -0.08 - Math.max(0, se - 0.12) * 1.6 + d.n(0, se * 0.35),
          se,
        };
      }),
      text =
        "# Do cover crops cut yield? A review\n\n22 studies, each with the log response ratio of yield and its variance. The funnel leans: the 11 smaller studies found a larger loss than the 11 larger ones. Frost 2016 is the furthest out.",
      G = await hold(
        "funnel",
        [
          {
            name: "cover crops, with a variance",
            file: "cover.csv",
            rows: [["study", "lnRR", "vi"], ...S.map((q) => [q.n, f(q.e, 3), f(q.se ** 2, 5)])],
            report: text,
            told: { title: "Smaller studies found a larger loss of yield", measure: "Log response ratio of yield" },
            says: ["22 studies", "11 smaller", "11 larger", "\u2212"],
            false: [
              "Larger studies found a stronger effect",
              "Larger studies found a larger yield loss",
              "Smaller studies found a smaller loss of yield",
            ],
            also: [
              "Larger studies found a smaller yield loss",
              "Smaller studies found the larger losses",
              "Larger studies put the loss lower",
              "Smaller studies put the loss higher",
            ],
          },
        ],
        [
          {
            name: "polls with an error, and no word of the small ones",
            file: "polls.csv",
            rows: [
              ["poll", "estimate", "std_error", "sample_size"],
              ...Array.from({ length: 20 }, (_, i) => [`Poll ${i + 1}`, f(44 + i * 0.3, 1), f(1 + (i % 7) * 0.2, 2), 600 + i * 90]),
            ],
            report: "# Did support grow?\n\nTwenty polls in order. Support rose from 44% to 50%.",
          },
        ],
      ),
      g = G.get("cover crops, with a variance")!;
    is("the root of a variance is the error", Math.abs((read(g).val("se") as number[])[0]! - S[0]!.se) < 0.002);
    is("a study the write-up speaks of is named, and no other", /Frost 2016/.test(seen(g)) && !/Birch|Cole|Drew|Ellis|Ash/.test(seen(g)), seen(g));
  }

  /* vowels on a scale with no hertz in it */
  {
    const make = (k: number, dp: number, u: string): Rows => [
      ["speaker", "age_group", "vowel", `F1${u}`, `F2${u}`],
      ...["older", "younger"].flatMap((g) =>
        [0, 1, 2, 3, 4].flatMap((s) =>
          (
            [
              ["GOOSE", -1.1, g === "older" ? -0.8 : 0.9],
              ["FLEECE", -1.3, 1.6],
              ["TRAP", 1.2, 0.3],
              ["LOT", 0.6, -1],
            ] as const
          ).flatMap(([v, a, b]) =>
            [0, 1, 2, 3].map(() => [
              `${g[0]}${s}`,
              g,
              v,
              f(k === 1 ? a + d.n(0, 0.12) : 0.5 + a * 0.15 + d.n(0, 0.02), dp),
              f(k === 1 ? b + d.n(0, 0.15) : 1.6 + b * 0.4 + d.n(0, 0.05), dp),
            ]),
          ),
        ),
      ),
    ];
    const told = { title: "Younger speakers say GOOSE closer to FLEECE than older ones do" },
      no = [
        "Older speakers say GOOSE closer to FLEECE than younger ones do",
        "Younger speakers say GOOSE further from FLEECE than older ones do",
        "Both ages keep GOOSE and FLEECE equally apart",
      ],
      text = "Ten people, five older and five younger, read four words four times. GOOSE has moved towards FLEECE among the younger speakers.",
      G = await hold(
        "vowels",
        [
          {
            name: "vowels on each speaker's own scale",
            file: "z.csv",
            rows: make(1, 2, "_norm"),
            report: `# Is GOOSE moving?\n\n${text} F1 and F2 were normalised, so they have no unit.`,
            told,
            says: ["apart"],
            false: no,
          },
          {
            name: "vowels in kilohertz",
            file: "k.csv",
            rows: make(2, 3, "_kHz"),
            report: `# Is GOOSE moving?\n\n${text}`,
            told,
            says: ["kHz apart"],
            false: no,
          },
        ],
        [],
      ),
      page = (n: string) => `${seen(G.get(n)!)} ${speak(G.get(n)!)}`;
    is(
      "no hertz where there are none",
      !/Hz/.test(page("vowels on each speaker's own scale")),
      page("vowels on each speaker's own scale").slice(0, 300),
    );
    is("a small distance keeps its decimals", /\b[01]\.\d\d kHz apart/.test(page("vowels in kilohertz")));
  }

  /* markers under another programme's headings, and a cluster of yes and no */
  {
    const R: (string | number)[][] = [];
    for (const c of ["1A", "1B", "1D", "2A", "2B", "2D", "X"])
      for (let i = 0; i < 60; i++)
        R.push([c, `m${c}${i}`, 100000 + i * 9000000, i % 29 === 3 && c === "1B" ? "NA" : Math.max(2e-4, d.u()).toExponential(2)]);
    for (const [k, p] of [
      [312, 3e-9],
      [313, 2e-7],
      [314, 1e-6],
      [90, 4e-7],
    ] as const)
      R[k]![3] = p.toExponential(2);
    await hold(
      "skyline",
      [
        {
          name: "another programme's headings",
          file: "assoc.csv",
          rows: [["chr", "rs", "ps", "p_wald"], ...R],
          report:
            "# What makes oats shatter?\n\nI tested 420 SNPs along seven chromosomes. One counts when \u2212log\u2081\u2080(p) is above 5.0. Four passed: three on 2D and one on 1B.",
          told: { title: "Shattering in oats sits mostly on chromosome 2D" },
          says: ["4 of", "on chromosome 2D"],
          false: [
            "Shattering in oats sits mostly on chromosome 1B",
            "No markers on chromosome 2D passed the line",
            "Chromosome 1B had more hits than chromosome 2D",
            "Far more markers were switched on than off",
          ],
          also: ["Chromosome 2D had more hits than chromosome 1B", "No markers outside chromosome 2D came close"],
        },
      ],
      [
        {
          name: "genes with their places, by how far they went up or down",
          file: "deseq.csv",
          rows: [["gene", "chr", "start", "log2FC", "pvalue"], ...R.map((r, i) => [`g${i}`, r[0]!, r[2]!, f(d.n(0, 1.4), 2), r[3]!])],
          report:
            "# What does salt do to oats?\n\nI counted 420 genes in salt and in plain water. A gene counts as changed when p was below 0.00001 and it doubled or halved.",
        },
      ],
    );
    const star = (i: number): (string | number)[] => {
      const own = i % 4 !== 0,
        c = own ? d.u() * 2.2 : 0.2 + d.u() * 2.4;
      return [f(c, 3), f(own ? -1.3 + 4 * c + d.n(0, 0.2) : -1 + d.u() * 11, 2), own ? 1 : 0];
    };
    const G = await hold(
      "stars",
      [
        {
          name: "members as 1 and 0, brighter than nothing",
          file: "gaia.csv",
          rows: [["bp_rp", "abs_g", "member"], ...Array.from({ length: 200 }, (_, i) => star(i))],
          report: "# An open cluster's stars\n\n200 stars round an open cluster, 150 of them members. The members lie along a narrow main sequence.",
          told: { title: "The cluster's own stars fall along one narrow main sequence" },
          says: ["150 belong", "absolute G"],
          false: ["Few of the stars belong to the cluster", "Most of the stars are not members of the cluster"],
          also: ["Most of the stars belong to the cluster", "Few of the stars are field stars", "Most stars in the field belong to the cluster"],
        },
      ],
      [],
    );
    const g = G.values().next().value!;
    is(
      "the last look asks a cloud what its title gets wrong",
      !!gainsaid(g, "Few of the stars belong to the cluster") && !gainsaid(g, "Most of the stars belong to the cluster"),
    );
    /* a number in a group's name is not tied to a reading that happens to be the same */
    const facts = [{ key: "k", value: 100.2, says: "highest reading", dp: 1 }] as never,
      tied = (names: string[]) => new Ties(facts, "", "", names).tie("Brightest when read 100 mm up, at 100 lux").words;
    is("a number in a name stays words", tied(["100 mm", "400 mm"]) === "Brightest when read 100 mm up, at {F1}", tied(["100 mm", "400 mm"]));
    is("a name that is only a number protects nothing", tied(["100", "400"]).includes("read {F1} up"), tied(["100", "400"]));
  }

  /* what only names something, by where the word stands in the heading */
  {
    const t = (
      await material(
        "n.csv",
        [
          [
            "home_match",
            "match_rating",
            "plot",
            "plot_yield",
            "lambs_born",
            "station",
            "station_entries",
            "seed_count",
            "house_no",
            "goals_per_match",
          ],
          ...Array.from({ length: 24 }, (_, i) => [
            100 + i,
            3 + ((i * 7) % 7),
            40 - i,
            60 + ((i * 11) % 37),
            1 + ((i * 5) % 9),
            500 + ((i * 3) % 24),
            1200 + i * 31,
            9 + i,
            2 + ((i * 7) % 40),
            (i * 3) % 7,
          ]),
        ],
        "Twenty-four rows.",
      )
    ).tables[0]!;
    for (const [h, name] of Object.entries({
      home_match: true,
      match_rating: false,
      plot: true,
      plot_yield: false,
      lambs_born: false,
      station: true,
      station_entries: false,
      seed_count: false,
      house_no: true,
      goals_per_match: false,
    })) {
      const c = t.cols.find((q) => q.name.replace(/[ _]/g, "") === h.replace(/_/g, ""));
      is(`${h}: ${name ? "only a name" : "a measure"}`, !!c && onlyNames(t, c) === name, c ? "" : t.cols.map((q) => q.name).join("|"));
    }
  }
  void drawn;
});
