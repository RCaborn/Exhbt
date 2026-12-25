import { test } from "@playwright/test";
import { formOf, read } from "../lib/graphs/forms/all";
import { dice, hold, type Case, type Miss, type Rows } from "./fixtures/graphs/cases/r13-c-kit";
import { is } from "./graphs";

/** What happened at each place, to scale: shots, trees, nests, houses. */
test("what happened at each place, to scale", async () => {
  const d = dice(41),
    clip = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
  /** Shots as an analyst's feed has them: along the pitch from 0 to 120 and across from 0 to 80, attacking the far end. */
  const feed = Array.from({ length: 70 }, () => {
      const out = clip(Math.abs(d.n(13, 9)), 2, 38),
        across = clip(d.n(40, 11), 8, 72),
        near = out <= (16.5 * 120) / 105 && Math.abs(across - 40) <= (20.16 * 80) / 68;
      return { x: 120 - out, y: across, near, goal: d.u() < (near ? 0.27 : 0.03) };
    }),
    I = feed.filter((s) => s.near),
    O = feed.filter((s) => !s.near),
    gI = I.filter((s) => s.goal).length,
    gO = O.filter((s) => s.goal).length;
  const trees: Rows = Array.from({ length: 90 }, (_, i) => {
      const x = d.u() * 50,
        y = d.u() * 30;
      return [i + 1, x.toFixed(1), y.toFixed(1), d.u() < (y < 12 ? 0.55 : 0.08) ? "dead" : "alive"];
    }),
    dead = trees.filter((r) => r[3] === "dead").length;
  const nests: Rows = Array.from({ length: 48 }, (_, i) => [
      `N${i + 1}`,
      Math.round(d.u() * 400),
      Math.round(d.u() * 260),
      d.u() < 0.4 ? "fledged" : d.u() < 0.5 ? "eaten" : "deserted",
    ]),
    flew = nests.filter((r) => r[3] === "fledged").length;
  const houses: Rows = Array.from({ length: 60 }, (_, i) => [
      i + 1,
      (d.u() * 2).toFixed(2),
      (d.u() * 1.4).toFixed(2),
      d.u() < 0.3 ? "yes" : "no",
      1900 + (i % 90),
    ]),
    wet = houses.filter((r) => r[3] === "yes").length;
  const C: Case[] = [
    {
      name: "a feed's shots, along and across",
      file: "shots.csv",
      rows: [
        ["game", "x", "y", "result"],
        ...feed.map((s, i) => [1 + Math.floor(i / 12), s.x.toFixed(1), s.y.toFixed(1), s.goal ? "Goal" : i % 3 ? "Saved" : "Off target"]),
      ],
      report: `# Should we shoot from range?\n\nI logged 70 shots over six football games. From inside the penalty area ${gI} of ${I.length} were goals. From outside it ${gO} of ${O.length} were.`,
      told: { title: "Shots from outside the box rarely went in", measure: "Where each shot was taken" },
      says: ["70 shots", `${gI} of ${I.length}`, `${gO} of ${O.length}`],
      false: ["Shots from outside the box went in more often"],
    },
    {
      name: "ash trees, dead and alive",
      file: "ash.csv",
      rows: [["tree", "x_m", "y_m", "status"], ...trees],
      report: `# Where are the ash trees dying?\n\nI mapped every ash tree in a plot 50 m by 30 m. ${dead} of 90 trees were dead, most of them near the stream at the low end.`,
      told: { title: "The dead trees stand near the stream", measure: "Where each tree stands" },
      says: ["90 trees", `${dead} of 90`],
      false: [],
    },
    {
      name: "nests and how they ended",
      file: "nests.csv",
      rows: [["nest", "easting_m", "northing_m", "fate"], ...nests],
      report: `# Which nests make it?\n\nI followed 48 lapwing nests in one field. ${flew} nests fledged. The rest were eaten or deserted.`,
      told: { title: `Only ${flew} of 48 nests fledged`, measure: "Where each nest was" },
      says: ["48 nests", "fledged"],
      false: [`Only ${flew + 7} of 48 nests fledged`],
    },
    {
      name: "houses that flooded",
      file: "houses.csv",
      rows: [["house", "x_km", "y_km", "flooded", "year_built"], ...houses],
      report: `# Who floods?\n\nSixty houses were placed on a map measured from the bridge. ${wet} houses flooded in the last ten years and the other houses stayed dry.`,
      told: { title: `${wet} of 60 houses had flooded`, measure: "Where each house stands" },
      says: ["60 houses", "flooded"],
      false: [],
    },
  ];
  const N: Miss[] = [
    {
      name: "a dose and an answer, by who passed",
      file: "dose.csv",
      rows: [["dose_mg", "score", "passed"], ...Array.from({ length: 40 }, (_, i) => [i, 50 + i, i % 2 ? "yes" : "no"])],
      report: "# Does more help?\n\nForty people took a dose and sat a test.",
    },
    {
      name: "a ball's height as it flies",
      file: "throw.csv",
      rows: [["x_m", "y_m"], ...Array.from({ length: 30 }, (_, i) => [i * 0.4, (i * 0.4 - 0.04 * i * i * 0.4).toFixed(2)])],
      report: "# How far does it go?\n\nI filmed a throw and read off where the ball was in each frame.",
    },
    {
      name: "a length across and a time up",
      file: "walk.csv",
      rows: [["x_m", "y_s", "result"], ...Array.from({ length: 30 }, (_, i) => [i, (i * 1.3 + d.n(0, 1)).toFixed(1), i % 3 ? "made" : "missed"])],
      report: "# Thirty walks\n\nHow long each walk took, and who made the bus.",
    },
    {
      name: "ten places",
      file: "ten.csv",
      rows: [["x_m", "y_m", "status"], ...Array.from({ length: 10 }, (_, i) => [i * 3, i * 2 + (i % 3), i % 2 ? "dead" : "alive"])],
      report: "# Ten trees\n\nFive were dead.",
    },
  ];
  const G = await hold("spots", C, N);
  {
    const V = formOf("spots")!.facts(read(G.get("a feed's shots, along and across")!)),
      v = (k: string) => V.find((f) => f.key === k)?.value;
    is("the pitch gives back the write-up's own counts", v("in") === gI && v("nin") === I.length && v("out") === gO && v("nout") === O.length);
    is("no pitch where nobody kicked a ball", !G.get("ash trees, dead and alive")!.recipe.set?.pitch);
  }
});
