import { test } from "@playwright/test";
import { formOf } from "../lib/graphs/forms/all";
import { edgeOf } from "../lib/graphs/forms/edge-of";
import { drawn, keeps, material, read, seen, type Rows } from "./fixtures/graphs/cases/r14-h-kit";
import { is } from "./graphs";

test("r14-h-edge", async () => {
  let seed = 5;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  /* A title about one edge of a plan is counted at that edge, beside the rest. */
  const plan = (heads: [string, string, string], n: number, there: (x: number, y: number) => boolean, words: [string, string]): Rows => [
    ["ref", ...heads],
    ...Array.from({ length: n }, (_, i) => {
      const x = rnd() * 300,
        y = rnd() * 240;
      return [
        `K${i + 1}`,
        Number((431000 + x).toFixed(1)),
        Number((187000 + y).toFixed(1)),
        (there(x, y) ? rnd() < 0.7 : rnd() < 0.08) ? words[0] : words[1],
      ];
    }),
  ];
  for (const [what, rows, report, title, part] of [
    [
      "nests",
      plan(["easting_m", "northing_m", "failed"], 120, (x) => x > 210, ["yes", "no"]),
      "# Where lapwing nests fail\n\nI mapped 120 nests and noted whether each failed. Failed nests stood mostly on the eastern side, by the hedge.",
      "Nests that failed stood on the eastern side by the hedge",
      "eastern third",
    ],
    [
      "potholes",
      plan(["easting_m", "northing_m", "repaired"], 90, (_, y) => y > 170, ["yes", "no"]),
      "# Which potholes get repaired\n\nI mapped 90 potholes. The repaired potholes were mostly at the northern end of the estate.",
      "Potholes were repaired mostly at the northern end",
      "northern third",
    ],
    [
      "orchard",
      plan(["easting_m", "northing_m", "infected"], 140, (x) => x < 140, ["1", "0"]),
      "# Canker in an orchard\n\nI mapped 140 trees and noted whether each tree was infected. Infected trees were mostly in the western half.",
      "Infected trees were mostly in the western half",
      "western half",
    ],
    [
      "burrows",
      plan(["easting_m", "northing_m", "occupied"], 100, (_, y) => y < 70, ["yes", "no"]),
      "# Puffin burrows\n\nI mapped 100 burrows and noted whether each burrow was occupied. Occupied burrows lay along the southern boundary, near the cliff.",
      "Occupied burrows lay along the southern boundary",
      "southern third",
    ],
  ] as const) {
    const m = await material(`${what}.csv`, rows as Rows, report),
      g = drawn("spots", m, { title });
    is(`${what}: is drawn`, !!g);
    if (!g) continue;
    const w = seen(g),
      F = formOf("spots")!.facts(read(g)),
      f = (k: string) => F.find((q) => q.key === k)?.value ?? NaN;
    is(`${what}: counts the ${part}`, w.includes(part), w);
    is(`${what}: and everywhere else`, w.includes("everywhere else"), w);
    is(`${what}: the two add up`, f("in") + f("out") === f("hits") && f("nin") + f("nout") === f("n"));
    is(`${what}: both counts are in view`, w.includes(`${f("in")} of ${f("nin")}`) && w.includes(`${f("out")} of ${f("nout")}`), w);
    // These titles have no number in them, so only a place kilometres off the plan would turn one, and a plan drawn to scale is a dot in a corner then.
    keeps(what, g, { spare: ["edit", "edit:"] });
  }
  const P = Array.from({ length: 60 }, (_, i) => ({ x: (i * 37) % 100, y: (i * 53) % 100, hit: i % 5 === 0 }));
  for (const [what, title, x, y] of [
    ["no side named", "Ash trees died where the soil was thin", "Easting", "Northing"],
    ["two sides set against each other", "More died on the southern edge than on the northern edge", "Easting", "Northing"],
    ["a plan with no north", "Seedlings died along the southern edge", "X", "Y"],
    ["a place called after a side", "Trees died in the south of France", "Easting", "Northing"],
    ["a denial", "Deaths were not on the southern edge", "Easting", "Northing"],
  ] as const)
    is(`${what}: keeps the count of them all`, edgeOf(title, x, y, P) === null, JSON.stringify(edgeOf(title, x, y, P)));

  /* A cluster with no turn-off given still has its giants and its main line named, where they plainly stand apart. */
  const sky = (giants: number, scatter: number, slope = 4.1): Rows => [
    ["bp_rp", "abs_g_mag", "member"],
    ...Array.from({ length: 200 }, () => {
      const c = 0.1 + rnd() * 2.2;
      return [Number(c.toFixed(3)), Number((0.2 + slope * c + (rnd() - 0.5) * scatter).toFixed(3)), "yes"];
    }),
    ...Array.from({ length: giants }, () => [Number((1.1 + rnd() * 0.5).toFixed(3)), Number((-0.6 + rnd() * 1.2).toFixed(3)), "yes"]),
    ...Array.from({ length: 90 }, () => [Number((rnd() * 3).toFixed(3)), Number((rnd() * 13).toFixed(3)), "no"]),
  ];
  const night = "# An open cluster\n\nI kept the stars of one open cluster. Its members lie along a main sequence";
  for (const [what, rows, report, giants, main] of [
    ["six giants", sky(6, 0.6), `${night} and six red giants sit above it.`, true, true],
    ["fifteen giants", sky(15, 0.9), `${night}, with a clump of red giants over it.`, true, true],
    ["a steep line", sky(8, 0.8, 5), `${night} and a few red giants.`, true, true],
    ["a shallow line", sky(9, 0.5, 3.2), `${night} and nine red giants.`, true, true],
    ["giants nobody spoke of", sky(9, 0.5), `${night}.`, false, true],
    ["giants that aren't there", sky(0, 0.6), `${night}. It has no red giants yet.`, false, true],
    ["stars all over", sky(8, 14), `${night} and red giants.`, false, false],
    ["one stray star", sky(1, 0.6), `${night} and one red giant.`, false, true],
  ] as const) {
    const m = await material("sky.csv", rows as Rows, report),
      g = drawn("stars", m, { title: "Members of the cluster fall along one line" });
    is(`${what}: is drawn`, !!g);
    if (!g) continue;
    const w = seen(g);
    is(`${what}: red giants ${giants ? "are" : "aren't"} named`, w.includes("red giants") === giants, w);
    is(`${what}: the main sequence ${main ? "is" : "isn't"} named`, w.includes("main sequence") === main, w);
  }
});
