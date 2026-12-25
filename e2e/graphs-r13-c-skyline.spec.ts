import { test } from "@playwright/test";
import { formOf, read } from "../lib/graphs/forms/all";
import { dice, hold, type Case, type Miss, type Rows } from "./fixtures/graphs/cases/r13-c-kit";
import { is } from "./graphs";

/** Every test at its own place along something, and the few that passed a strict line. */
test("every test at its own place along something, and the few that passed a strict line", async () => {
  test.setTimeout(120_000);
  /** Tests along stretches: `at` holds the peaks, [stretch, place, how many, height]. */
  function tests(
    seed: number,
    on: [string, number, number][],
    at: [string, number, number, number][],
    put: (s: string, x: number, y: number, i: number) => (string | number)[],
  ): Rows {
    const d = dice(seed);
    let i = 0;
    return on.flatMap(([s, long, n]) => {
      const X = Array.from({ length: n }, () => d.u() * long).sort((a, b) => a - b),
        P = at.filter((q) => q[0] === s),
        Y = X.map(() => Math.min(3.2, -Math.log10(d.u() || 1e-4)));
      for (const [, x, k, h] of P)
        X.map((v, j) => ({ j, d: Math.abs(v - x) }))
          .sort((a, b) => a.d - b.d)
          .slice(0, k)
          .forEach(({ j }, r) => (Y[j] = h - (r * (h - 7)) / Math.max(1, k)));
      return X.map((x, j) => put(s, x, Y[j]!, ++i));
    });
  }
  const barley = tests(
      3,
      ["1H", "2H", "3H", "4H", "5H", "6H", "7H"].map((c) => [c, 600, 190] as [string, number, number]),
      [
        ["3H", 210, 6, 15],
        ["7H", 430, 4, 11],
      ],
      (s, x, y, i) => [`bar${1000 + i}`, s, Math.round(x * 1e6), (10 ** -y).toExponential(3)],
    ),
    mice = tests(
      5,
      ["1", "2", "3", "4", "5", "6"].map((c) => [c, 90, 40] as [string, number, number]),
      [["2", 44, 5, 9]],
      (s, x, y) => [s, x.toFixed(1), (y / 1.6).toFixed(2)],
    ),
    cows = tests(
      9,
      Array.from({ length: 12 }, (_, i) => [`chr${i + 1}`, 120, 160] as [string, number, number]),
      [["chr6", 38, 9, 13]],
      (s, x, y, i) => [`cg${20000 + i}`, s, x.toFixed(3), y.toFixed(3)],
    ),
    phage = tests(11, [["", 5.2, 700]], [["", 2.1, 5, 12]], (_, x, y, i) => [`v${i}`, x.toFixed(4), (10 ** -y).toExponential(2)]);
  const C: Case[] = [
    {
      name: "barley height",
      file: "barley_scan.csv",
      rows: [["snp_id", "chr", "pos_bp", "pvalue"], ...barley],
      report:
        "# Which parts of barley's genome go with plant height?\n\nI tested 1,330 SNPs in 210 lines of barley, one at a time. The Bonferroni threshold was 0.05 / 1,330 = 3.8 x 10^-5. Ten SNPs passed it: six on chromosome 3H and four on chromosome 7H.",
      told: { title: "Ten SNPs went with height, most of them on chromosome 3H", measure: "p-value" },
      says: ["10 of 1,330", "chromosome 3H", "chromosome 7H"],
      false: ["Ten SNPs went with height, most of them on chromosome 5H", "No SNPs went with height"],
    },
    {
      name: "a linkage scan",
      file: "scan_lod.csv",
      rows: [["linkage_group", "position_cM", "LOD"], ...mice],
      report:
        "# Where is the gene for coat colour in mice?\n\nI scanned six linkage groups at 240 places and worked out a LOD score at each. A thousand shuffles put the threshold at a LOD of 3.3. Five places passed, all on linkage group 2.",
      told: { title: "Coat colour maps to linkage group 2", measure: "LOD score" },
      says: ["5 of 240", "group 2"],
      false: ["Coat colour maps to linkage group 5"],
    },
    {
      name: "methylation in cattle",
      file: "ewas.csv",
      rows: [["probe", "chromosome", "Mb", "neglog10p"], ...cows],
      report:
        "# Does feed change methylation in calves?\n\n1,920 probes were tested across twelve chromosomes. The genome-wide threshold was p = 2.6 x 10^-5, or 4.58 on the -log10 scale. Nine probes passed and all nine sit within a megabase of each other on chromosome 6.",
      told: { title: "Nine probes changed with feed, all on chromosome 6", measure: "-log10 p" },
      says: ["9 of 1,920", "chromosome 6"],
      false: ["Nine probes changed with feed, all on chromosome 11"],
    },
    {
      name: "one genome and no chromosomes",
      file: "resistance.csv",
      rows: [["variant", "position_Mb", "p_value"], ...phage],
      report:
        "# Which variants go with resistance?\n\nThe bacterium has one circular genome of 5.2 Mb. I tested 700 variants. With a Bonferroni threshold of 7.1 x 10^-5 five variants passed, all near 2.1 Mb, where the pump gene is.",
      told: { title: "Five variants near one gene went with resistance", measure: "p-value" },
      says: ["5 of 700"],
      false: ["None of the variants went with resistance"],
    },
  ];
  const d = dice(21),
    N: Miss[] = [
      {
        name: "changes and chances with no place",
        file: "genes.csv",
        rows: [["gene", "log2_fold_change", "p_value"], ...Array.from({ length: 400 }, (_, i) => [`g${i}`, d.n(0, 1).toFixed(3), d.u().toFixed(4)])],
        report: "# Yeast in salt\n\nI compared 400 genes. The threshold was p < 0.001.",
      },
      {
        name: "how deep a genome was read",
        file: "coverage.csv",
        rows: [
          ["chromosome", "position_bp", "coverage"],
          ...Array.from({ length: 400 }, (_, i) => [1 + (i % 4), i * 1000, 20 + Math.floor(d.u() * 20)]),
        ],
        report: "# Coverage\n\nThe reads covered every chromosome about 30 times over. The threshold for a gap was 5.",
      },
      {
        name: "readings down a lake core in centimetres",
        file: "core.csv",
        rows: [["depth_cm", "pollen", "p"], ...Array.from({ length: 200 }, (_, i) => [i, Math.floor(d.u() * 90), d.u().toFixed(3)])],
        report: "# Pollen in a lake core\n\nThe limit of significance was 0.01 at each depth.",
      },
      {
        name: "a dozen places",
        file: "few.csv",
        rows: [["chromosome", "position_bp", "p_value"], ...Array.from({ length: 12 }, (_, i) => [1 + (i % 3), i * 50000, d.u().toFixed(3)])],
        report: "# Twelve places\n\nTwelve places were tested with a Bonferroni threshold of 0.004.",
      },
    ];
  const G = await hold("skyline", C, N);
  {
    const V = formOf("skyline")!.facts(read(G.get("barley height")!));
    is("the counts are of every test in the file", V.find((f) => f.key === "hits")!.value === 10 && V.find((f) => f.key === "all")!.value === 1330);
    is(
      "each stretch has its own count",
      V.find((f) => f.key === "on:3H")?.value === 6 && V.find((f) => f.key === "on:7H")?.value === 4,
      JSON.stringify(V.map((f) => f.key)),
    );
  }
});
