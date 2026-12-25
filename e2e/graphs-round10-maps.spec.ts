import { test } from "@playwright/test";
import { planOf } from "../lib/graphs/graph5";
import { places } from "../lib/graphs/forms/places";
import { coastOf, onGrid } from "../lib/graphs/forms/coast";
import { layout, type Checked } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { is } from "./graphs";
import "../lib/graphs/forms/all";

/** A map says where it is: a coast where the file has none and the places are far enough apart, the sea's name, and which country its squares are. */
test("a map says where it is", async () => {
  let z = 7;
  const q = () => (z = (z * 16807) % 2147483647) / 2147483647,
    csv = (r: (string | number)[][]) => r.map((x) => x.join(",")).join("\n"),
    told0 = { measure: "", rowIs: "", rowsAre: "", strong: [] as string[] };
  async function make(files: [string, string][], told: object, says: string): Promise<Checked | null> {
    const { paper } = await planOf(files.map(([name, s]) => ({ name, bytes: new TextEncoder().encode(s) })));
    for (const t of paper.m.tables)
      for (const o of places.offers!(t, paper.m))
        if (o.says.includes(says)) {
          const r = places.fromFile!(o, { ...told0, title: "", ...told }, paper.m);
          return "miss" in r ? null : (r.g as Checked);
        }
    return null;
  }
  const page = (g: Checked) =>
      figure(g, [340, 720], { id: "q" })
        .html.replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;|\u00a0/g, " ")
        .replace(/\s+/g, " "),
    sets = (g: Checked) => (g.recipe as unknown as { set?: Record<string, unknown> }).set ?? {},
    notes = (g: Checked) => (g.recipe.notes ?? []).join(" ");
  const near = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  is("London is where the national grid has it", near(onGrid(-0.1278, 51.5074, false), [530, 180.4]) < 0.5);
  is("Belfast is where Ireland's grid has it", near(onGrid(-5.93, 54.597, true), [333.8, 374.1]) < 0.5);
  is(
    "the world's coast is on the globe",
    coastOf("world").lines.every((l) => l.every(([a, b]) => Math.abs(a) <= 180.1 && Math.abs(b) <= 90)),
    `${coastOf("world").lines.length}`,
  );
  is(
    "no line runs across the whole sheet",
    coastOf("world").lines.every((l) => l.every(([a], i) => !i || Math.abs(a - l[i - 1]![0]) < 120)),
  );
  is(
    "the islands' coast is round the islands",
    coastOf("isles").lines.every((l) => l.every(([a, b]) => a > -11 && a < 2.3 && b > 49.5 && b < 61.1)),
  );

  const quakes: (string | number)[][] = [["ID", "latitude", "longitude", "mag"]];
  for (let i = 0; i < 120; i++) {
    const a = q() * Math.PI * 1.5 + 2.2;
    quakes.push([
      i + 1,
      +(38 * Math.sin(a) + q() * 6).toFixed(2),
      +(((165 + 75 * Math.cos(a) + q() * 8 + 540) % 360) - 180).toFixed(2),
      +(5 + q() * 3).toFixed(1),
    ]);
  }
  const Q = await make(
    [
      ["quakes.csv", csv(quakes)],
      ["report.md", "# Quakes\n\nMost large earthquakes were around the Pacific."],
    ],
    { title: "Large earthquakes ring the Pacific", rowIs: "earthquake", rowsAre: "earthquakes", measure: "Magnitude" },
    "larger",
  );
  is("quakes: drawn", !!Q);
  if (Q) {
    is("quakes: the title about an ocean stands without a map file", Q.recipe.title === "Large earthquakes ring the Pacific", Q.recipe.title);
    is("quakes: with a coast", ((sets(Q).land as number[]) ?? []).length > 400);
    is("quakes: the ocean is named on both widths", (page(Q).match(/Pacific Ocean/g) ?? []).length >= 2, page(Q).slice(0, 300));
    is("quakes: whose coast it is", /Natural Earth/.test(notes(Q)));
  }
  const coarse = JSON.stringify({
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: {},
          geometry: {
            type: "LineString",
            coordinates: [
              [-125, 48],
              [-80, 8],
              [-75, -52],
              [-35, -7],
              [-60, 46],
              [-125, 48],
            ],
          },
        },
      ],
    }),
    Q2 = await make(
      [
        ["quakes.csv", csv(quakes)],
        ["coast.geojson", coarse],
        ["report.md", "# Quakes\n\nMost large earthquakes were around the Pacific."],
      ],
      { title: "Large earthquakes ring the Pacific", rowsAre: "earthquakes" },
      "larger",
    );
  is("a globe drawn with six lines has ours instead", !!Q2 && ((sets(Q2).land as number[]) ?? []).length > 400);

  const beach = csv([
      ["Beach", "OS grid ref", "Litter items"],
      ["Rhyl", "SJ 005 822", 212],
      ["Llandudno", "SH 785 827", 140],
      ["Abersoch", "SH 315 276", 88],
      ["Barmouth", "SH 611 157", 119],
      ["Newport", "SN 054 405", 44],
      ["Tenby", "SN 134 003", 131],
      ["Swansea", "SS 641 919", 186],
      ["Barry", "ST 116 663", 240],
    ]),
    B = await make(
      [
        ["beaches.csv", beach],
        ["report.md", "We counted litter on 8 beaches."],
      ],
      { title: "Barry had the most litter", rowIs: "beach", rowsAre: "beaches" },
      "larger",
    );
  is("beaches by grid reference have the coast of Wales", !!B && sets(B).coast === true);
  if (B) is("beaches: the scale and the coast agree", Number(sets(B).w) > 100 && Number(sets(B).w) < 420, String(sets(B).w));
  const ponds = csv([
      ["Pond", "OS grid ref", "Frogs"],
      ["A", "SJ 005 822", 12],
      ["B", "SJ 010 825", 14],
      ["C", "SJ 021 811", 8],
      ["D", "SJ 032 830", 9],
      ["E", "SJ 015 840", 30],
    ]),
    P = await make(
      [
        ["ponds.csv", ponds],
        ["report.md", "We counted frogs in 5 ponds."],
      ],
      { rowsAre: "ponds" },
      "larger",
    );
  is("ponds a mile apart have no coast", !!P && !sets(P).land);
  const plain = csv([
      ["Site", "Easting", "Northing", "Nitrate"],
      ["A", 333800, 374100, 12],
      ["B", 243400, 416700, 14],
      ["C", 223400, 344100, 8],
      ["D", 308500, 326200, 9],
      ["E", 287600, 345300, 30],
    ]),
    E1 = await make(
      [
        ["sites.csv", plain],
        ["report.md", "We measured nitrate at 5 sites."],
      ],
      { rowsAre: "sites" },
      "larger",
    );
  is("eastings that could be on either island's grid have no coast", !!E1 && !sets(E1).land);
  const river = await make(
    [
      ["quakes.csv", csv(quakes)],
      ["report.md", "Along the river."],
    ],
    { title: "Most earthquakes were near the river", rowsAre: "earthquakes" },
    "larger",
  );
  is("our coast is no river", !!river && !/river/i.test(river.recipe.title), river?.recipe.title);

  const NI = [
      ["Antrim and Newtownabbey", 41],
      ["Ards and North Down", 52],
      ["Armagh City, Banbridge and Craigavon", 50],
      ["Belfast", 39],
      ["Causeway Coast and Glens", 37],
      ["Derry City and Strabane", 48],
      ["Fermanagh and Omagh", 51],
      ["Lisburn and Castlereagh", 42],
      ["Mid and East Antrim", 44],
      ["Mid Ulster", 43],
      ["Newry, Mourne and Down", 60],
    ],
    N = await make(
      [
        ["homes.csv", csv([["Council", "Homes with solar panels per 1000"], ...NI.map(([a, b]) => [`"${a}"`, b!])])],
        ["report.md", "Solar panels by council."],
      ],
      { title: "Newry, Mourne and Down was highest", rowIs: "council", rowsAre: "councils" },
      "",
    );
  is("Northern Ireland: drawn", !!N);
  if (N) {
    is("Northern Ireland: the squares say which country", (page(N).match(/councils? in Northern Ireland/g) ?? []).length >= 1, page(N).slice(0, 300));
    for (const w of [340, 720])
      is(`Northern Ireland: a small outline of the islands at ${w}`, /gx-fill gx-strong/.test(layout(N, w, { id: "a" }).svg));
  }
});
