/** Made-up files of many tests at once for test/form-volcano.mts. */
import type { Told } from "@/lib/graphs/forms/types";
function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const norm = (r: () => number) => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());
type Row = { name: string; lfc: number; p: number };
/** `n` tests, of which the first `up` rose and the next `down` fell; p from the change over its own error, as a z. */
function tests(seed: number, n: number, up: number, down: number, stem: string, size = 1.9): Row[] {
  const r = rng(seed),
    tail = (z: number) => {
      const x = Math.abs(z) / Math.SQRT2,
        t = 1 / (1 + 0.5 * x),
        e =
          t *
          Math.exp(
            -x * x -
              1.26551223 +
              t *
                (1.00002368 +
                  t *
                    (0.37409196 +
                      t *
                        (0.09678418 +
                          t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))),
          );
      return Math.max(e, 1e-300);
    };
  return Array.from({ length: n }, (_, i) => {
    const se = 0.3 + r() * 0.5,
      true1 = i < up ? size + Math.abs(norm(r)) * 0.9 : i < up + down ? -size - Math.abs(norm(r)) * 0.7 : norm(r) * 0.12,
      lfc = true1 + norm(r) * se;
    return {
      name: `${stem}${String(1000 + ((i * 7919) % 9000)).padStart(4, "0")}${n > 9000 ? String.fromCharCode(97 + Math.floor(i / 9000)) : ""}`,
      lfc,
      p: tail(lfc / se),
    };
  });
}
export type Case = {
  name: string;
  file: string;
  rows: (string | number)[][];
  report: string;
  told: Partial<Told> & { title: string };
  edit?: { part: string; row: number; to: number };
};
const sci = (p: number) => (p < 0.001 ? p.toExponential(2) : p.toFixed(4)),
  mix = <X,>(l: X[], seed: number): X[] => {
    const r = rng(seed);
    return l
      .map((x) => ({ x, k: r() }))
      .sort((a, b) => a.k - b.k)
      .map((q) => q.x);
  };
const yeast = mix(tests(3, 5800, 142, 61, "YHL"), 1),
  leaf = mix(tests(8, 1240, 18, 47, "P"), 2),
  soil = mix(tests(13, 310, 9, 12, "M", 1.4), 3),
  words = mix(tests(21, 900, 40, 22, "w", 1.6), 4),
  big = mix(tests(34, 14200, 260, 410, "ENS"), 5),
  cells = mix(tests(55, 2400, 0, 0, "G"), 6),
  mirna = mix(tests(60, 420, 6, 15, "miR-", 1.5), 7),
  feet = mix(tests(77, 260, 14, 5, "site ", 1.2), 8);
yeast.find((q) => q.lfc > 3.4)!.name = "HSP26";
yeast.find((q) => q.lfc > 2.9 && q.name !== "HSP26")!.name = "CTT1";
export const CASES: Case[] = [
  {
    name: "yeast",
    file: "heat_shock_deseq2.csv",
    rows: [
      ["gene", "baseMean", "log2FoldChange", "pvalue", "padj"],
      ...yeast.map((q, i) => [q.name, 50 + ((i * 37) % 900), q.lfc.toFixed(3), sci(q.p), i % 97 === 0 ? "NA" : sci(Math.min(1, q.p * 6))]),
    ],
    report:
      "# Heat and yeast\n\nWe compared yeast grown at 30 and 37 degrees. Genes with a log2 fold change over 1 and an adjusted p below 0.05 were counted. More genes were switched on than off, HSP26 among the strongest, with CTT1.\n",
    told: { title: "Heat switched on far more yeast genes than it switched off", rowIs: "gene", rowsAre: "genes" },
  },
  {
    name: "leaf",
    file: "proteins.csv",
    rows: [
      ["Table exported from Perseus", "", ""],
      ["Protein IDs", "log2 ratio (drought/watered)", "-log10 p"],
      ...leaf.map((q) => [q.name, q.lfc.toFixed(2), (-Math.log10(q.p)).toFixed(2)]),
    ],
    report:
      "# Proteins in thirsty leaves\n\nI measured proteins in leaves from watered plants and plants left dry. The limits were a twofold change and p < 0.01. Most of the proteins that changed went down.\n",
    told: { title: "Most proteins that changed in dry leaves went down", rowIs: "protein", rowsAre: "proteins" },
  },
  {
    name: "soil",
    file: "metabolites.csv",
    rows: [["Metabolite", "Fold change", "p value"], ...soil.map((q) => [q.name, (2 ** q.lfc).toFixed(3), sci(q.p)])],
    report:
      "# Compost teas\n\nEach metabolite's level after two weeks over its level at the start. A change had to be at least 1.5-fold, with p below 0.05.\n",
    told: { title: "Few of the compounds in compost tea changed", rowIs: "compound", rowsAre: "compounds" },
  },
  {
    name: "words",
    file: "speeches.csv",
    rows: [["word", "Log ratio", "p_adj"], ...words.map((q) => [q.name, q.lfc.toFixed(2), sci(Math.min(1, q.p * 2))])],
    report:
      "# What changed in speeches\n\nEach word's rate in the later speeches against the earlier ones, as a log ratio, with p adjusted for 900 words. A change counts from 1 up and p under 0.01.\n",
    told: { title: "Speakers took up more new words than they dropped", rowIs: "word", rowsAre: "words" },
  },
  {
    name: "big",
    file: "tumour_vs_normal.tsv.csv",
    rows: [
      ["", "gene_name", "logFC", "AveExpr", "t", "P.Value", "adj.P.Val", "B"],
      ...big.map((q, i) => [`${i + 1}`, q.name, q.lfc.toFixed(3), 5.1, (q.lfc * 3).toFixed(2), sci(q.p), sci(Math.min(1, q.p * 8)), 0.1]),
    ],
    report:
      "# Tumour and normal tissue\n\nGenes in 14,200 were tested with limma. I counted those at least doubled or halved with a false discovery rate under 5%.\n",
    told: { title: "Tumours turned down more genes than they turned up", rowIs: "gene", rowsAre: "genes" },
  },
  {
    name: "none",
    file: "cells.csv",
    rows: [["Gene symbol", "log2FC", "FDR"], ...cells.map((q) => [q.name, q.lfc.toFixed(3), sci(Math.min(1, Math.max(q.p, 0.0004) * 2400 * 0.3))])],
    report: "# A drug that did nothing\n\nNo gene passed both limits, a twofold change and an FDR of 0.05, after the low dose.\n",
    told: { title: "The low dose changed none of the genes we could measure", rowIs: "gene", rowsAre: "genes" },
  },
  {
    name: "mirna",
    file: "mirna.csv",
    rows: [["miRNA", "LFC", "q-value"], ...mirna.map((q) => [q.name, q.lfc.toFixed(2), sci(Math.min(1, q.p * 3))])],
    report: "# Small RNAs in runners\n\nBlood from eight runners before and after a half marathon. Limits: twofold, q < 0.05.\n",
    told: { title: "A half marathon lowered more small RNAs than it raised", rowIs: "small RNA", rowsAre: "small RNAs" },
  },
  {
    name: "feet",
    file: "counters.csv",
    rows: [["Site", "Change in walkers, log2 fold change", "p"], ...feet.map((q) => [q.name, q.lfc.toFixed(2), sci(q.p)])],
    report:
      "# Walking after the new crossings\n\nI compared counts of walkers at each of 260 counters before and after the crossings opened, with a limit of 1.5 times and p under 0.05.\n",
    told: { title: "More counters saw walking rise than fall after the crossings opened", rowIs: "counter", rowsAre: "counters" },
  },
];
export const NOT: { name: string; file: string; rows: (string | number)[][]; report: string }[] = [
  {
    name: "a short table of tests",
    file: "tests.csv",
    rows: [["Gene", "log2FC", "p"], ...leaf.slice(0, 12).map((q) => [q.name, q.lfc.toFixed(2), sci(q.p)])],
    report: "# Twelve genes\n\nTwelve genes by PCR.\n",
  },
  {
    name: "people with a change and a share",
    file: "people.csv",
    rows: [["Person", "Change in score", "P"], ...leaf.slice(0, 200).map((q, i) => [i + 1, q.lfc.toFixed(1), 20 + (i % 40)])],
    report: "# People\n\nScores before and after, with pulse P.\n",
  },
  {
    name: "tests with no size",
    file: "p.csv",
    rows: [["Gene", "p value"], ...leaf.slice(0, 200).map((q) => [q.name, sci(q.p)])],
    report: "# Only p\n\nOnly p.\n",
  },
];
