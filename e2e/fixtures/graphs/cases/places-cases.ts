/* eslint-disable @typescript-eslint/no-explicit-any -- the engine's own check, which looks inside a finished graph by hand */
/** Made-up projects for the maps, from many subjects, tidy and messy. None of these numbers is real, and none of the words goes near the model. */
import { readAll } from "@/lib/graphs/read-all";
import { file } from "./book";
import { placeSets, type Place } from "@/lib/graphs/forms/maps";
/** Made-up numbers, the same each time. */
const rnd = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
};
const set = (id: string) => placeSets().find((s) => s.id === id)!;
const codeOf = (p: Place) => p.also.find((a) => /^[ESWN]\d{8}$/.test(a))!;

const sheet = (name: string, over: string, rows: (string | number)[][], report: string) => () =>
  readAll([
    file(name, over + rows.map((r) => r.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replaceAll('"', '""')}"` : c)).join(",")).join("\n")),
    file("report.md", report),
  ]);
type Case = { id: string; m: () => Promise<any>; told: any; which?: number; keep?: any };
const r = rnd(7),
  one = (v: number) => Math.round(v * 10) / 10;
const england = set("england")
  .places.filter((p) => !["SCY", "CTY"].includes(p.id))
  .map((p) => [
    codeOf(p),
    p.name.replace(/^(Bristol)$/, "Bristol, City of").replace("Kingston upon Hull", "Kingston upon Hull, City of"),
    one(
      79.6 + (({ "North East": -2, "North West": -1.6, "South East": 1.2, "South West": 1, London: 0.6 } as any)[p.part!] ?? 0) + (r() - 0.5) * 2.6,
    ),
  ]);
const states = set("states")
  .places.filter((p) => p.id !== "DC")
  .map((p) => [p.name, Math.max(0, one((["VT", "ME"].includes(p.id) ? 15 : p.y < 5 && p.x < 3 ? 7 : p.y > 5 ? 0.6 : 2.2) * (0.7 + r() * 0.7)))]);
const scot = set("scotland").places.map((p) => {
  const pop = Math.round((p.y > 3 && p.y < 7 ? 160 : 90) * (0.4 + r() * 1.6)) * 100 * 10,
    k = ["ORK", "SHT", "NHE", "AGB", "HLD"].includes(p.id) ? 9 : 2.2;
  const q = ["ORK", "SHT", "NHE"].includes(p.id) ? 22000 : pop;
  return [p.name === "Na h-Eileanan Siar" ? "Eilean Siar" : p.name, q.toLocaleString("en-GB"), Math.round((q / 10000) * k * (0.6 + r() * 0.8))];
});
const wales = set("wales").places.map((p) => [
  `${p.name}${p.x % 2 ? " County Borough Council" : ""}`,
  Math.round((["CRF", "VGL", "MON"].includes(p.id) ? 900 : 610) + r() * 170),
]);
const world = set("world")
  .places.filter(() => r() > 0.08)
  .map((p) => [
    p.name === "Egypt" ? "Egypt, Arab Rep." : p.name === "Turkey" ? "Turkiye" : p.name === "Slovakia" ? "Slovak Republic" : p.name,
    codeOf3(p),
    one(Math.min(97, Math.max(1, (p.part === "Africa" ? 58 : p.part === "Europe" ? 24 : 18) * (0.3 + r() * 1.4)))),
  ]);
function codeOf3(p: any) {
  return p.id;
}
const eu =
  "Austria Belgium Bulgaria Croatia Cyprus Czechia Denmark Estonia Finland France Germany Greece Hungary Ireland Italy Latvia Lithuania Luxembourg Malta Netherlands Poland Portugal Romania Slovakia Slovenia Spain Sweden"
    .split(" ")
    .map((n) => [n, one(n === "Germany" ? 67.2 : n === "Romania" ? 11.4 : 25 + r() * 34)]);
const calls = Array.from({ length: 420 }, (_, i) => {
  const L = set("london").places,
    p = L[Math.floor(r() * r() * L.length * 1.2) % L.length]!;
  return [`C${1000 + i}`, `2024-0${1 + (i % 9)}-1${i % 9}`, `LB ${p.name}`, r() > 0.5 ? "Noise" : "Fly-tipping"];
});
const ni = set("northern-ireland").places.flatMap((p) => {
  const b = 30 + r() * 30;
  return [2020, 2021, 2022, 2023].map((y) => [p.name, y, one(b + (y - 2020) * (p.id === "DRS" ? 6 : 1.4) + r())]);
});
const q = rnd(41),
  g2 = () => (q() + q() + q() - 1.5) / 1.5;
const river = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: { name: "River Aske" },
      geometry: {
        type: "LineString",
        coordinates: Array.from({ length: 160 }, (_, i) => [
          -1.98 + i * 0.0016,
          54.36 + 0.022 * Math.sin(i / 17) + 0.008 * Math.sin(i / 5) - i * 0.0002,
        ]),
      },
    },
  ],
};
const nests = Array.from({ length: 58 }, (_, i) => {
  const x = -1.97 + q() * 0.24,
    k = (x + 1.98) / 0.0016,
    by = i % 3 !== 0,
    y = 54.36 + 0.022 * Math.sin(k / 17) + 0.008 * Math.sin(k / 5) - k * 0.0002;
  return [i + 1, by ? "Sand martin" : "Lapwing", (by ? y + g2() * 0.006 : 54.345 + q() * 0.05).toFixed(5), x.toFixed(5)];
});
const streams: [string, string, number][] = [
  ["Hallow Beck", "NZ 1234 0671", 8.4],
  ["Farm drain", "NZ 1410 0555", 41.2],
  ["Mill race", "NZ 1532 0498", 23.6],
  ["Tarn outlet", "NZ 1105 0802", 3.1],
  ["Ford", "NZ 1688 0402", 19.8],
  ["Weir pool", "NZ 1790 0350", 17.5],
  ["Quarry spring", "NZ 1302 0880", 5.7],
  ["Bridge", "NZ 1901 0277", 15.2],
  ["Church ditch", "NZ 1480 0690", 12.9],
];
const crash = Array.from({ length: 1900 }, (_, i) => {
  const c = [
    [433000, 385800, 900],
    [436500, 389900, 700],
    [429800, 381200, 1200],
    [435000, 386500, 5200],
  ][[0, 0, 0, 1, 2, 3, 3, 3][i % 8]!]!;
  return [`R${i}`, Math.round(c[0]! + g2() * c[2]! * 1.6), Math.round(c[1]! + g2() * c[2]! * 1.4), ["Slight", "Serious", "Slight", "Slight"][i % 4]];
});
const wards = (() => {
  const W = 5,
    H = 4,
    pt = Array.from({ length: (W + 1) * (H + 1) }, (_, i) => [
      -2.6 + (i % (W + 1)) * 0.03 + (q() - 0.5) * 0.013,
      51.42 + Math.floor(i / (W + 1)) * 0.018 + (q() - 0.5) * 0.008,
    ]),
    names =
      "Ashgrove Barton Cotham Dene Eastfield Fairway Grange Hillside Inglewood Kingsmead Larkhill Moorend Northwick Oakfield Parkside Quayside Ridgeway Southmead Trinity Upton".split(
        " ",
      );
  return {
    type: "FeatureCollection",
    features: names.map((name, i) => {
      const a = Math.floor(i / W) * (W + 1) + (i % W);
      return {
        type: "Feature",
        properties: { ward: name, "Tree cover (%)": one(Math.max(4, 34 - (i % W) * 5 + (q() - 0.5) * 7)) },
        geometry: { type: "Polygon", coordinates: [[pt[a], pt[a + 1], pt[a + W + 2], pt[a + W + 1], pt[a]]] },
      };
    }),
  };
})();
const quakes = Array.from({ length: 140 }, (_, i) => {
  const a = q() * Math.PI * 1.5 + 2.2;
  return [
    i + 1,
    one((i % 5 ? 38 * Math.sin(a) : -20 + q() * 60) + g2() * 6),
    one(i % 5 ? ((165 + 75 * Math.cos(a) + g2() * 8 + 540) % 360) - 180 : 10 + q() * 60),
    one(5 + q() * q() * 3.4),
  ];
});
const coast = {
  type: "FeatureCollection",
  features: [
    [
      [-125, 48],
      [-122, 37],
      [-110, 24],
      [-92, 15],
      [-80, 8],
      [-78, 0],
      [-81, -6],
      [-71, -18],
      [-73, -40],
      [-75, -52],
      [-68, -50],
      [-58, -36],
      [-40, -22],
      [-35, -7],
      [-50, 0],
      [-62, 9],
      [-82, 10],
      [-97, 20],
      [-90, 29],
      [-81, 26],
      [-75, 36],
      [-60, 46],
      [-125, 48],
    ],
    [
      [120, 40],
      [122, 30],
      [110, 20],
      [105, 9],
      [100, 14],
      [92, 22],
      [80, 8],
      [72, 20],
      [60, 25],
      [45, 13],
      [35, 30],
      [28, 40],
      [10, 45],
      [20, 60],
      [100, 62],
      [140, 55],
      [130, 42],
      [120, 40],
    ],
    [
      [114, -22],
      [130, -12],
      [142, -11],
      [153, -27],
      [148, -38],
      [130, -32],
      [115, -34],
      [114, -22],
    ],
  ].map((c) => ({ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [c] } })),
};
const frogs = Array.from({ length: 24 }, (_, i) => {
  const n = i < 17;
  return [
    `Pond ${"ABCDEFGHIJKLMNOPQRSTUVWX"[i]}`,
    `52\u00b0${n ? 14 + Math.floor(q() * 4) : 8 + Math.floor(q() * 5)}'${10 + Math.floor(q() * 49)}"N`,
    `0\u00b0${6 + Math.floor(q() * 14)}'${10 + Math.floor(q() * 49)}"E`,
    Math.round(n ? 30 + q() * 60 : 4 + q() * 20),
  ];
});
const json = (name: string, v: unknown) => file(name, JSON.stringify(v));
export const cases: Case[] = [
  {
    id: "nests",
    m: () =>
      readAll([
        file("nests.csv", [["No", "Species", "Lat", "Long"], ...nests].map((r) => r.join(",")).join("\n")),
        json("river.geojson", river),
        file("report.md", "# Nests\n\nI walked the valley and marked every nest. Sand martins nested along the river and lapwings in the fields."),
      ]),
    told: {
      title: "Sand martins nest along the river, and lapwings spread over the fields",
      strong: ["Sand martin"],
      rowIs: "nest",
      rowsAre: "nests",
    },
    which: 0,
    keep: { spare: ["edit"], edit: { part: "x", row: 0, to: 1 } },
  },
  {
    id: "streams",
    m: sheet("water.csv", "", [["Site", "Grid ref", "Nitrate (mg/L)"], ...streams], "# Nitrate\n\nThe farm drain had the most nitrate, 41.2 mg/L."),
    told: { title: "The farm drain carries the most nitrate, 41.2 mg/L", strong: ["Farm drain"], rowIs: "site", rowsAre: "sites" },
  },
  {
    id: "crash",
    m: sheet(
      "stats.csv",
      "",
      [["Accident index", "Easting", "Northing", "Severity"], ...crash],
      "# Collisions\n\nEach row is a collision the police recorded.",
    ),
    told: { title: "Collisions gather in the middle of town", strong: [], rowIs: "collision", rowsAre: "collisions" },
    which: 1,
    keep: { spare: ["edit"], edit: { part: "x", row: 0, to: 1 } },
  },
  {
    id: "trees",
    m: () => readAll([json("wards.geojson", wards), file("report.md", "# Trees\n\nTree cover falls from west to east.")]),
    told: { title: "Western wards have more tree cover than eastern ones", strong: [], rowIs: "ward", rowsAre: "wards" },
    keep: { spare: ["edit"] },
  },
  {
    id: "quakes",
    m: () =>
      readAll([
        file("quakes.csv", [["ID", "latitude", "longitude", "mag"], ...quakes].map((r) => r.join(",")).join("\n")),
        json("coast.geojson", coast),
        file("report.md", "# Quakes\n\nMost large earthquakes were around the Pacific."),
      ]),
    told: { title: "Large earthquakes ring the Pacific", strong: [], measure: "Magnitude", rowIs: "earthquake", rowsAre: "earthquakes" },
    keep: { spare: ["edit"], edit: { part: "x", row: 0, to: 1 } },
  },
  {
    id: "frogs",
    m: sheet(
      "frogs.csv",
      "Frog calls, spring 2024\n\n",
      [["Pond", "Latitude", "Longitude", "Frogs heard"], ...frogs],
      "# Frogs\n\nThe northern ponds had more frogs.",
    ),
    told: { title: "More frogs called from ponds in the north", strong: [], rowIs: "pond", rowsAre: "ponds" },
    keep: { spare: ["edit"] },
  },
  {
    id: "england",
    m: sheet(
      "hle.csv",
      "",
      [["Area code", "Area", "Life expectancy"], ...england],
      "# Lives\n\nLife expectancy at birth was lowest in the North East. I left nothing out.",
    ),
    told: { title: "Lives in the North East are shortest, at 77.7 years", strong: ["North East"] },
  },
  {
    id: "states",
    m: sheet(
      "wood.csv",
      "",
      [["State", "Homes heated by wood (%)"], ...states],
      "# Wood\n\nMore homes in Vermont burn wood for heat than anywhere else.",
    ),
    told: { title: "Vermont heats more homes with wood than any other state", strong: ["Vermont"] },
  },
  {
    id: "scotland",
    m: sheet(
      "chargers.csv",
      "Public chargers by council\nCounted 3 May 2024\n\n",
      [["Council area", "Mid-year population", "No. of chargers"], ...scot, ["Scotland", "5,447,700", 1500]],
      "# Chargers\n\nI counted the public chargers in each council area per 10,000 people. Orkney Islands had the most.",
    ),
    told: { title: "Orkney has the most car chargers for its people", strong: ["Orkney Islands"] },
  },
  {
    id: "wales",
    m: sheet(
      "rent.csv",
      "",
      [["Local authority", "Average rent (£)"], ...wales],
      "# Rent\n\nRent was highest in Cardiff, Monmouthshire and the Vale of Glamorgan.",
    ),
    told: { title: "Rents are highest in the south-east corner of Wales", strong: ["Cardiff", "Monmouthshire"] },
    keep: { spare: ["edit"] },
  },
  {
    id: "world",
    m: sheet(
      "renew.csv",
      "",
      [
        ["Country Name", "Country Code", "Renewable energy, % of total"],
        ...world,
        ["Arab World", "ARB", 4.2],
        ["Euro area", "EMU", 22.1],
        ["World", "WLD", 19.8],
      ],
      "# Renewables\n\nCountries in Africa get most of their energy from renewables.",
    ),
    told: { title: "African countries get 57% of their energy from renewables, three times the rest", strong: ["Africa"] },
  },
  {
    id: "europe",
    m: sheet(
      "recycling.csv",
      "",
      [["Country", "Household waste recycled %"], ...eu],
      "# Recycling\n\nGermany recycles 67.2% of household waste and Romania 11.4%.",
    ),
    told: { title: "Germany recycles 67% of its household waste, Romania 11%", strong: ["Germany", "Romania"] },
  },
  {
    id: "complaints",
    m: sheet(
      "log.csv",
      "",
      [["Ref", "Date", "Borough", "Type"], ...calls],
      "# Complaints\n\nEvery complaint, by borough. Barking and Dagenham had the most.",
    ),
    told: {
      title: `Three boroughs made ${Math.round(
        (Object.values(calls.reduce((n: Record<string, number>, c) => ({ ...n, [c[2]!]: (n[c[2]!] ?? 0) + 1 }), {}))
          .sort((a, b) => b - a)
          .slice(0, 3)
          .reduce((a, b) => a + b, 0) /
          calls.length) *
          100,
      )}% of the complaints`,
      strong: [],
      rowsAre: "complaints",
      rowIs: "complaint",
    },
  },
  {
    id: "ni",
    m: sheet(
      "solar.csv",
      "",
      [["Council", "Year", "Homes with solar panels per 1,000"], ...ni],
      "# Solar\n\nDerry City and Strabane had the most in 2023.",
    ),
    told: { title: "Derry and Strabane put up solar panels fastest", strong: ["Derry City and Strabane"] },
  },
  {
    id: "regions",
    m: sheet(
      "jobs.csv",
      "",
      [
        ["Region", "2021", "2022", "2023"],
        ...set("regions").places.map((p, i) => [
          p.name === "Yorkshire and The Humber" ? "Yorkshire & Humber" : p.name === "East of England" ? "East" : p.name,
          one(3 + (i % 5) * 0.7),
          one(3.2 + (i % 4) * 0.8),
          one(p.id === "NIR" ? 2.1 : 3.1 + ((i * 7) % 5) * 0.45),
        ]),
      ],
      "# Out of work\n\nThe share of people out of work in 2023 was lowest in Northern Ireland, 2.1%.",
    ),
    told: { title: "Northern Ireland has the fewest people out of work, 2.1%", strong: ["Northern Ireland"], measure: "People out of work, %" },
  },
  {
    id: "change",
    m: sheet(
      "change.csv",
      "",
      [
        ["Local authority", "Population change 2011-2021 (%)"],
        ...set("wales").places.map((p, i) => [p.name, one(p.name === "Ceredigion" ? -5.8 : ((i * 5) % 11) - 3.3)]),
      ],
      "# People\n\nCeredigion lost the most people.",
    ),
    told: { title: "Ceredigion shrank the most, by 5.8%", strong: ["Ceredigion"] },
  },
  {
    id: "codes",
    m: sheet(
      "bins.csv",
      "Source: made up\nType: 1 = inner, 2 = outer\n\n",
      [
        ["LAD23CD", "Type", "Missed bins", "Residents"],
        ...set("london")
          .places.filter((p) => p.id !== "CTY" && p.id !== "BEX")
          .map((p) => {
            const n = p.y > 1 && p.y < 5 && p.x > 0 && p.x < 6;
            return [codeOf(p), n ? 1 : 2, Math.round((n ? 900 : 420) * (0.7 + r() * 0.5)), Math.round(210000 + r() * 150000)];
          }),
      ],
      "# Missed bins\n\nI counted missed bins per 1,000 residents. Inner boroughs missed twice as many.",
    ),
    told: { title: "Inner boroughs miss about twice as many bins", strong: ["inner"] },
    keep: { spare: ["edit"] },
  },
];
