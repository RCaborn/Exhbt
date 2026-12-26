import { test } from "@playwright/test";
import { formOf, read } from "../lib/graphs/forms/all";
import { dice, hold, type Case, type Miss, type Rows } from "./fixtures/graphs/cases/r13-c-kit";
import { is } from "./graphs";

/** Every study's effect against how exact it was. */
test("every study's effect against how exact it was", async () => {
  /** Studies whose effect grows with how rough they are by `lean`, round `mid`. */
  const studies = (seed: number, n: number, mid: number, lean: number, put: (e: number, se: number, i: number) => (string | number)[]): Rows => {
    const d = dice(seed);
    return Array.from({ length: n }, (_, i) => {
      const se = 0.05 + (0.3 * i) / (n - 1);
      return put(mid + lean * se + d.n(0, se * 0.55), se, i);
    });
  };
  const NAMES = [
    "Adeyemi",
    "Brandt",
    "Castell",
    "Dufour",
    "Eriksen",
    "Fontaine",
    "Gallo",
    "Hirano",
    "Ivanova",
    "Jansen",
    "Kowal",
    "Lindqvist",
    "Moreau",
    "Novak",
    "Okada",
    "Petit",
    "Quiroga",
    "Rossi",
    "Sato",
    "Tamm",
    "Ueda",
    "Varga",
  ];
  const C: Case[] = [
    {
      name: "wetland birds",
      file: "effects.csv",
      rows: [
        ["study", "effect_size", "std_error"],
        ...studies(4, 20, 0.2, 2.4, (e, se, i) => [`${NAMES[i]} ${2001 + i}`, e.toFixed(3), se.toFixed(3)]),
      ],
      report:
        "# Do restored wetlands bring birds back?\n\nI collected 20 studies and drew a funnel plot. The smaller studies found larger effects, which hints at publication bias: a small study that found nothing may never have been printed.",
      told: { title: "Smaller studies found bigger gains in birds", measure: "Effect size", rowIs: "study", rowsAre: "studies" },
      says: ["20 studies", "smaller"],
      false: ["Larger studies found bigger gains in birds", "Smaller studies found weaker gains in birds"],
    },
    {
      name: "hand washing and sick days, as odds",
      file: "odds.csv",
      rows: [
        ["study", "odds_ratio", "ci_low", "ci_high"],
        ...studies(8, 16, -0.15, -1.9, (e, se, i) => [
          NAMES[i]!,
          Math.exp(e).toFixed(3),
          Math.exp(e - 1.96 * se).toFixed(3),
          Math.exp(e + 1.96 * se).toFixed(3),
        ]),
      ],
      report:
        "# Does hand washing keep children in school?\n\nSixteen studies gave an odds ratio of being off sick with its 95% interval. An odds ratio below 1 favours hand washing. In the funnel plot the smaller studies sit further below 1.",
      told: { title: "Hand washing looked stronger in smaller studies", measure: "Odds ratio", rowIs: "study", rowsAre: "studies" },
      says: ["16 studies"],
      false: ["Hand washing looked stronger in larger studies"],
    },
    {
      name: "tutoring, one average for all",
      file: "tutoring.csv",
      rows: [["programme", "g", "se"], ...studies(15, 12, 0.31, 0, (e, se, i) => [NAMES[i]!, e.toFixed(2), se.toFixed(2)])],
      report:
        "# Is tutoring worth it?\n\nTwelve studies of one-to-one tutoring gave an effect, Hedges' g. The funnel plot is even on both sides, so there is no sign of small-study effects.",
      told: { title: "Tutoring helped in most of twelve studies", measure: "Hedges' g", rowIs: "study", rowsAre: "studies" },
      says: ["12 studies"],
      false: ["Smaller studies found ten times the effect, 9.7"],
    },
    {
      name: "fishing bans, a long list",
      file: "reserves.csv",
      rows: [
        ["reserve", "smd", "se", "n"],
        ...studies(23, 22, 0.35, 1.7, (e, se, i) => [`${NAMES[i]} Bay`, e.toFixed(3), se.toFixed(3), Math.round(4 / se ** 2)]),
      ],
      report:
        "# Do fishing bans bring fish back?\n\nI put 22 trials of a ban together. Egger's test and the funnel plot both say the smaller trials ran high.",
      told: { title: "Smaller trials found larger gains from a ban", measure: "Standardised mean difference", rowIs: "trial", rowsAre: "trials" },
      says: ["22 trials"],
      false: ["Smaller trials found smaller gains from a ban"],
    },
  ];
  const e = (i: number) => (0.1 * i - 0.4).toFixed(2),
    s = (i: number) => (0.05 + 0.013 * i).toFixed(3),
    N: Miss[] = [
      {
        name: "the terms of a regression",
        file: "model.csv",
        rows: [
          ["term", "estimate", "std_error"],
          ...["Age", "Income", "Garden", "Dog", "Car", "Rent", "Night shifts", "Children", "Bus stop", "Park"].map((t, i) => [t, e(i), s(i)]),
        ],
        report: "# What goes with walking to work?\n\nI fitted one model with ten terms to 900 answers.",
      },
      {
        name: "average yield by variety",
        file: "yield.csv",
        rows: [["variety", "mean", "se"], ...NAMES.slice(0, 10).map((t, i) => [t, 40 + i, s(i)])],
        report: "# Which wheat did best?\n\nTen varieties were grown in larger plots than last year.",
      },
      {
        name: "a person's own trials",
        file: "trials.csv",
        rows: [["trial", "effect", "se"], ...Array.from({ length: 12 }, (_, i) => [i + 1, e(i), s(i)])],
        report: "# Reaction to a flash\n\nEach person did twelve trials. I show the effect in each trial with its standard error.",
      },
      {
        name: "five studies are too few for a shape",
        file: "five.csv",
        rows: [["study", "effect_size", "se"], ...NAMES.slice(0, 5).map((t, i) => [t, e(i), s(i)])],
        report: "# Five studies\n\nThere were too few studies for a funnel plot.",
      },
    ];
  const G = await hold("funnel", C, N);
  {
    const V = formOf("funnel")!.facts(read(G.get("wetland birds")!)),
      v = (k: string) => V.find((f) => f.key === k)!.value;
    is(
      "each half is averaged by how exact its studies are",
      v("small") > v("large") && v("nsmall") === 10 && v("nlarge") === 10 && v("all") > v("large") && v("all") < v("small"),
    );
  }
});
