import { test } from "@playwright/test";
import { layout } from "../components/graphs/draw";
import { formOf, read } from "../lib/graphs/forms/all";
import { dice, hold, type Case, type Miss, type Rows } from "./fixtures/graphs/cases/r13-c-kit";
import { is } from "./graphs";

/** Stars by colour and brightness: the bright at the top, the hot at the left, a cluster's own told from the rest. */
test("stars by colour and brightness", async () => {
  const d = dice(51);
  /** A cluster that turns off at `c`, `v`, with a giant branch, and field stars all over. */
  function cluster(
    c: number,
    v: number,
    n: number,
    field: number,
    put: (c: number, v: number, own: boolean, i: number) => (string | number)[],
  ): Rows {
    const L = [
      ...Array.from({ length: n }, () => {
        const k = d.u() ** 0.7;
        return { c: c + k * 0.9 + d.n(0, 0.015), v: v + k * 6 + d.n(0, 0.08), own: true };
      }),
      ...Array.from({ length: 8 }, () => ({ c: c + d.n(0.01, 0.015), v: v + d.n(0.05, 0.12), own: true })),
      ...Array.from({ length: 16 }, () => ({ c: c + 0.55 + d.u() * 0.25, v: v - 0.6 - d.u() * 2, own: true })),
      ...Array.from({ length: field }, () => ({ c: c - 0.1 + d.u() * 1.3, v: v - 1 + d.u() * 7, own: false })),
    ];
    return L.map((s, i) => put(s.c, s.v, s.own, i + 1));
  }
  const probs = cluster(0.62, 17.4, 210, 70, (c, v, own, i) => [i, v.toFixed(3), c.toFixed(3), (own ? 0.82 + d.u() * 0.17 : d.u() * 0.5).toFixed(2)]),
    yes = cluster(0.85, 13.1, 150, 60, (c, v, own, i) => [`G${i}`, c.toFixed(3), v.toFixed(3), own ? "member" : "field"]),
    plain = cluster(0.3, 9.5, 120, 0, (c, v, _, i) => [i, v.toFixed(2), c.toFixed(2)]),
    hr = Array.from({ length: 80 }, (_, i) => {
      const m = 0.6 + d.u() * 6;
      return [`HD ${1000 + i}`, Math.round(5800 * m ** 0.55 * (1 + d.n(0, 0.02))), (m ** 3.5 * (1 + d.n(0, 0.05))).toFixed(3)];
    });
  const C: Case[] = [
    {
      name: "a globular cluster with chances of belonging",
      file: "globular.csv",
      rows: [["star", "gmag", "g-r", "pmem"], ...probs],
      report:
        "# How old is a globular cluster?\n\nI made a colour-magnitude diagram of 304 stars. A star counted as a member at a membership probability of 0.7 or more. The main sequence turn-off sits at gmag = 17.4 and g-r = 0.62. Red giants run up from there.",
      told: { title: "The cluster turns off its main sequence at 17.4", measure: "g magnitude" },
      says: ["Turn-off", "234 belong to the cluster"],
      false: ["The cluster turns off its main sequence at 14.9"],
    },
    {
      name: "a cluster whose members are marked",
      file: "open.csv",
      rows: [["star", "bp_rp", "phot_g_mean_mag", "membership"], ...yes],
      report:
        "# Which stars belong together?\n\nI drew a colour-magnitude diagram for 234 stars in one patch of sky. 174 are members of the open cluster and 60 are field stars.",
      told: { title: "174 of 234 stars belong to the cluster", measure: "G magnitude" },
      says: ["174 belong to the cluster"],
      false: ["190 of 234 stars belong to the cluster"],
    },
    {
      name: "a cluster with nobody told apart",
      file: "cmd.csv",
      rows: [["id", "V", "B-V"], ...plain],
      report:
        "# A colour-magnitude diagram of a young cluster\n\nI measured 144 stars in two filters. The main sequence turn-off is at a colour B-V of 0.30 and a magnitude V of 9.5.",
      told: { title: "The cluster's main sequence turns off at V 9.5", measure: "V magnitude" },
      says: ["Turn-off"],
      false: ["The cluster's main sequence turns off at V 12.5"],
    },
    {
      name: "nearby stars by heat and light",
      file: "nearby.csv",
      rows: [["star", "teff_K", "luminosity_Lsun"], ...hr],
      report:
        "# Are hotter stars brighter?\n\nI put 80 nearby stars on a Hertzsprung-Russell diagram. Nearly all of them lie along the main sequence: the hotter the star, the more light it gives.",
      told: { title: "Hotter stars gave out more light", measure: "Luminosity" },
      says: ["80 stars"],
      false: [],
      spare: ["sketch"],
    },
  ];
  const N: Miss[] = [
    {
      name: "earthquakes have magnitudes too",
      file: "quakes.csv",
      rows: [
        ["depth_km", "magnitude", "temp"],
        ...Array.from({ length: 60 }, () => [Math.floor(d.u() * 80), (2 + d.u() * 4).toFixed(1), Math.floor(d.u() * 20)]),
      ],
      report: "# Are deep earthquakes bigger?\n\nI took sixty earthquakes from one summer.",
    },
    {
      name: "volts and amps",
      file: "iv.csv",
      rows: [["V", "I", "temperature"], ...Array.from({ length: 40 }, (_, i) => [(i * 0.1).toFixed(1), (i * 0.02).toFixed(3), 20 + (i % 5)])],
      report: "# Does a bulb obey Ohm's law?\n\nI took forty readings of voltage and current.",
    },
    {
      name: "a light curve over nights",
      file: "nights.csv",
      rows: [["day", "vmag"], ...Array.from({ length: 60 }, (_, i) => [i, (9 + Math.sin(i / 4)).toFixed(2)])],
      report: "# Does the star change?\n\nI watched one star in an open cluster for sixty nights.",
    },
    {
      name: "ten stars are too few",
      file: "ten.csv",
      rows: [["star", "V", "B-V"], ...plain.slice(0, 10)],
      report: "# Ten stars\n\nToo few for a colour-magnitude diagram of the cluster.",
    },
  ];
  const G = await hold("stars", C, N);
  {
    const g = G.get("a cluster with nobody told apart")!,
      q = layout(g, 720).hits,
      V = g.data!.cols.find((c) => c.name === "v")!.v as number[],
      K = g.data!.cols.find((c) => c.name === "c")!.v as number[],
      at = (f: (a: number, b: number) => boolean, l: number[]) => l.reduce((a, b, i) => (f(b, l[a]!) ? i : a), 0),
      bright = at((a, b) => a < b, V),
      faint = at((a, b) => a > b, V),
      blue = at((a, b) => a < b, K),
      red = at((a, b) => a > b, K);
    is("the brightest star, the smallest number, is at the top", q.y[bright]! < q.y[faint]!);
    is("the bluest star is at the left", q.x[blue]! < q.x[red]!);
    const h = G.get("nearby stars by heat and light")!,
      p = layout(h, 720).hits,
      T = h.data!.cols.find((c) => c.name === "c")!.v as number[];
    is(
      "the hottest star is at the left and the top",
      p.x[at((a, b) => a > b, T)]! < p.x[at((a, b) => a < b, T)]! && p.y[at((a, b) => a > b, T)]! < p.y[at((a, b) => a < b, T)]!,
    );
    is(
      "the turn-off is the write-up's",
      formOf("stars")!
        .facts(read(G.get("a globular cluster with chances of belonging")!))
        .find((f) => f.key === "turnV")?.value === 17.4,
    );
  }
});
