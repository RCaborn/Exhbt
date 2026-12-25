import { test } from "@playwright/test";
import { figure } from "../components/graphs/draw/figure";
import { kitesOf } from "../lib/graphs/forms/tracks-upright";
import { graph, hump, needs, offered, range, read, spares, type File } from "./fixtures/graphs/cases/r13-a-kit";
import { is } from "./graphs";
import { speak } from "../components/graphs/draw";

/** Kinds that come and go along a line: a shape for each, as wide as there is of it, in the order they peak. */
test("kinds that come and go along a line", async () => {
  const at = (i: number, c: number, w: number, top: number) => Math.round(top * hump(i, c, w) - (Math.abs(i - c) > w * 1.6 ? top : 0)),
    n0 = (v: number) => Math.max(0, v),
    belt = (name: string, line: string, kinds: [string, number, number, number][], text: string, step = 5, blank = -1): File => ({
      name,
      head: [line, ...kinds.map((k) => k[0])],
      rows: range(12, (i) => [i * step, ...kinds.map((k, j) => (j === 1 && i === blank ? "" : n0(at(i, k[1], k[2], k[3]))))]),
      text,
    });
  const dune = belt(
      "dune",
      "Distance inland (m)",
      [
        ["Sea rocket (%)", 1, 2, 40],
        ["Marram (%)", 4, 2.5, 80],
        ["Red fescue (%)", 7, 2.5, 55],
        ["Creeping willow (%)", 10, 2, 60],
      ],
      "# Dune plants\n\nCover of each species in a quadrat every 5 m along a transect. Each plant was commonest at its own distance.",
      5,
      5,
    ),
    bog = belt(
      "bog",
      "Distance (m)",
      [
        ["Bog moss (%)", 2, 2, 90],
        ["Cotton grass (%)", 5, 2.5, 50],
        ["Purple moor grass (%)", 9, 2.5, 70],
      ],
      "# Across a bog\n\nPercentage cover by quadrat along a transect. The moss gave way to moor grass.",
      2,
    ),
    hill = belt(
      "hillside",
      "Altitude (m)",
      [
        ["Bracken", 1, 2, 40],
        ["Bilberry", 5, 3, 60],
        ["Crowberry", 10, 2, 30],
      ],
      "# Up a hillside\n\nHow many plants of each species I counted at each altitude.",
      50,
    ),
    dig = belt(
      "trench",
      "Distance along trench (m)",
      [
        ["Flint", 2, 2, 25],
        ["Pottery sherds", 6, 3, 48],
        ["Animal bone", 10, 2, 33],
      ],
      "# A trench\n\nI counted sherds, flint and bone in every metre. The pottery sherds were thickest at 6 m.",
      1,
    );
  const a = await needs(dune, "kite", "Each plant had its own place on the dune", { spare: ["edit"] }),
    b = await needs(bog, "kite", "Bog moss was most at 4 m"),
    c = await needs(hill, "kite", "Bracken was highest at 50 m and crowberry at 500 m"),
    d = await needs(dig, "kite", "Pottery sherds were most at 6 m, 48 of them");
  if (a) {
    const K = kitesOf(graph(a));
    is("dune: in the order they peak", K.map((k) => k.name).join() === "Sea rocket,Marram,Red fescue,Creeping willow", K.map((k) => k.name).join());
    const h = figure(a, [720], { id: "k" }).html;
    is("dune: a stop left blank is an open ring and not a nought", /gx-ring/.test(h) && K[1]!.v[5] === null);
    is(
      "dune: every kind says where it was most",
      K.every((k) => speak(a).includes(k.name)),
    );
  }
  if (b && c && d)
    is(
      "shapes for three kinds or more",
      [b, c, d].every((g) => kitesOf(graph(g)).length === 3),
    );
  await spares(
    belt(
      "rooms",
      "Distance (m)",
      [
        ["Light (lux)", 2, 3, 90],
        ["Noise (dB)", 5, 3, 50],
        ["Dust (ug)", 9, 3, 70],
      ],
      "# Down a corridor\n\nLight, noise and dust every few metres.",
    ),
    "readings with units of their own are strips",
    "kite",
  );
  await spares(
    { ...bog, name: "steady_mix", rows: range(12, (i) => [i * 2, 40 + (i % 3), 30 - (i % 4), 28 + (i % 2)]) },
    "kinds found everywhere are lines or strips",
    "kite",
  );
  await spares(
    belt(
      "two_only",
      "Distance (m)",
      [
        ["Moss (%)", 2, 2, 90],
        ["Grass (%)", 8, 2, 60],
      ],
      "# Moss and grass\n\nCover of two species along a transect.",
    ),
    "two kinds are two lines",
    "kite",
  );
  await spares(
    belt(
      "by_year",
      "Year",
      [
        ["Red kite", 2, 2, 20],
        ["Osprey", 5, 2, 12],
        ["Bittern", 9, 2, 16],
      ],
      "# Three birds\n\nPairs of each species counted each year.",
      1,
    ),
    "years are a time and not a place",
    "kite",
  );
  is("the offer says what a shape is", /shape for each/.test(offered(await read(dune))[0]?.says ?? ""), offered(await read(dune))[0]?.says);
});
