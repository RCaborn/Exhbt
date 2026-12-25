import type { Told } from "@/lib/graphs/forms/types";
/** Made-up tables of things that come round again, tidy and messy, each with the title a student might give it. */
export type Case = Partial<Told> & { title: string; rows: (string | number)[][]; report: string };
/** The same numbers on every run. */
const dice = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const bell = (r: () => number) => {
    let s = 0;
    for (let k = 0; k < 12; k++) s += r();
    return s - 6;
  },
  turn = (v: number, by: number) => ((v % by) + by) % by,
  two = (n: number) => String(n).padStart(2, "0"),
  hm = (h: number) => `${two(Math.floor(turn(h, 24)))}:${two(Math.floor((turn(h, 24) % 1) * 60))}`;
const W16 = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"],
  day = (n: number, y = 2021) => new Date(Date.UTC(y, 0, 1 + n)).toISOString().slice(0, 10);

const r1 = dice(7),
  wind = Array.from({ length: 744 }, (_, i) => {
    const calm = r1() < 0.05,
      sw = r1() < 0.62,
      d = calm ? "" : (Math.round(turn((sw ? 225 : r1() * 360) + bell(r1) * (sw ? 24 : 40), 360) / 10) * 10) % 360,
      v = calm ? 0 : Math.max(1, Math.round((sw ? 15 : 8) + bell(r1) * 5));
    return [`2024-01-${two(1 + Math.floor(i / 24))} ${two(i % 24)}:00`, d, v];
  });
const r2 = dice(21),
  gulls = Array.from({ length: 96 }, (_, i) => [i + 1, W16[turn(Math.round((250 + bell(r2) * 45) / 22.5), 16)]!, Math.round(12 + r2() * 30)]);
const r3 = dice(5),
  streets = Array.from({ length: 230 }, (_, i) => [
    `ST${i + 1}`,
    turn(Math.round((r3() < 0.55 ? 12 : r3() < 0.6 ? 102 : r3() * 180) + bell(r3) * 9), 180),
    Math.round(60 + r3() * 340),
  ]);
const r4 = dice(11),
  calls = Array.from({ length: 412 }, (_, i) => [
    `2023-03-${two(1 + (i % 28))} ${hm(r4() < 0.6 ? 19.5 + bell(r4) * 1.7 : 8 + r4() * 13)}`,
    ["billing", "fault", "other"][Math.floor(r4() * 3)]!,
    Math.round(2 + r4() * 14),
  ]);
const perHour = [212, 171, 140, 118, 101, 96, 109, 142, 188, 231, 252, 263, 259, 248, 243, 251, 266, 281, 302, 318, 309, 297, 281, 252];
const r5 = dice(3),
  adders = Array.from({ length: 188 }, () => [
    day(Math.min(364, Math.max(0, Math.round((r5() < 0.7 ? 105 : 150 + r5() * 110) + bell(r5) * 16))), 2019 + Math.floor(r5() * 4)),
    ["bank", "heath", "path"][Math.floor(r5() * 3)]!,
  ]).sort();
const r6 = dice(17),
  pigeons = Array.from({ length: 26 }, (_, i) => [`P${two(i + 1)}`, `${Math.round(turn(338 + bell(r6) * 26, 360))}°`, Math.round(20 + r6() * 40)]);
const r7 = dice(31),
  boxes = Array.from({ length: 54 }, () => [
    ["North", "North East", "East", "South East", "South", "South West", "West", "North West"][turn(Math.round((95 + bell(r7) * 60) / 45), 8)]!,
    r7() < 0.5 ? "yes" : "no",
  ]);
const r8 = dice(77),
  beds = Array.from({ length: 64 }, (_, i) => [i + 1, hm(24.2 + bell(r8) * 1.1), hm(8.4 + bell(r8) * 0.9)]);
const r9 = dice(43),
  joints = Array.from({ length: 84 }, (_, i) => {
    const a = turn((r9() < 0.7 ? 318 : 48) + bell(r9) * 10, 180),
      n = a <= 90 ? `N${Math.round(a)}E` : `N${Math.round(180 - a)}W`;
    return [i < 40 ? "East face" : "West face", n, Math.round(60 + r9() * 28)];
  });

export const TABLES: Record<string, Case> = {
  wind: {
    title: "Two thirds of the wind came from between south and west",
    rowIs: "hour",
    rowsAre: "hours",
    rows: [
      ["Station: Ness Point, 10 m mast"],
      ["Hours in UTC. Speeds are hourly means"],
      ["DateTime", "WindDir (deg)", "WindSpeed (knots)"],
      ...wind,
    ],
    report:
      "# Where should the turbine go?\n\nI took the hourly wind for January from the mast. Most of the wind came from the south-west, and the strongest winds nearly always did. Calm hours are given with no direction.",
  },
  gulls: {
    title: "Most gulls left the roost towards the west",
    rowIs: "gull",
    rowsAre: "gulls",
    rows: [["Obs", "Flight direction", "Flock size"], ...gulls],
    report:
      "# Where do the gulls go?\n\nI stood on the pier at dawn for six days and wrote down the compass direction each gull flew when it left. Most of the birds flew west or south-west, towards the tip.",
  },
  streets: {
    title: "Four in ten streets run north to south",
    rowIs: "street",
    rowsAre: "streets",
    rows: [["street_id", "bearing", "length_m"], ...streets],
    report:
      "# A planned town?\n\nI measured the bearing of 230 streets from the map. A street runs both ways, so bearings go from 0 to 180. Most streets run close to north to south, with a second set crossing them.",
  },
  garden: {
    title: "Two thirds of hedgehogs came before midnight",
    rowIs: "visit",
    rowsAre: "visits",
    rows: [
      ["Clip", "Time", "Animal", "Garden"],
      ...Array.from({ length: 180 }, (_, i) => {
        const kind = ["Hedgehog", "Fox", "Cat"][i % 3]!,
          late = kind === "Hedgehog" ? i % 9 === 0 : kind === "Fox" ? i % 4 > 0 : i % 2 === 0,
          h = late ? (i * 7) % 5 : 19 + ((i * 11) % 5);
        return [`C${i + 1}`, `${String(h).padStart(2, "0")}:${String((i * 23) % 60).padStart(2, "0")}`, kind, "ABC"[Math.floor(i / 3) % 3]!];
      }),
    ],
    report: "# Who uses the garden at night?\n\nMost hedgehogs came before midnight and most foxes came after it. The busiest time was 10 pm.",
  },
  calls: {
    title: "Two thirds of calls came between 5pm and 10pm",
    rowIs: "call",
    rowsAre: "calls",
    rows: [["Call started", "Reason", "Minutes"], ...calls],
    report:
      "# When does the helpline need people?\n\nI used the log for March, 412 calls. The busiest time was the evening, and two thirds of the calls came between 5pm and 10pm, when only two people were on shift.",
  },
  hours: {
    title: "Ambulance calls peak at 7 pm",
    rowIs: "call",
    rowsAre: "calls",
    rows: [["Hour", "Calls"], ...perHour.map((n, h) => [`${two(h)}:00`, n])],
    report:
      "# When is the ambulance service busiest?\n\nThe calls are added up by hour of the day for a whole year. The peak is at 7 pm and the quietest hour is 5 am.",
  },
  adders: {
    title: "Seven in ten adders were seen in spring",
    rowIs: "adder",
    rowsAre: "adders",
    rows: [["Date seen", "Where"], ...adders],
    report:
      "# When to look for adders\n\nThe records come from a wildlife group and cover four years. Most sightings are in spring, when the snakes come out to warm up, and there are very few in winter.",
  },
  pigeons: {
    title: "On average the pigeons headed 337°, straight for home",
    rowIs: "pigeon",
    rowsAre: "pigeons",
    rows: [["Bird", "Vanishing bearing", "Time to vanish (s)"], ...pigeons],
    report:
      "# Do pigeons know the way at once?\n\nI released 26 pigeons one at a time and took the bearing at which each went out of sight. The mean direction was 337°, and home was at 335°. The birds agreed closely.",
  },
  boxes: {
    title: "Few nests faced west",
    rowIs: "nest",
    rowsAre: "nests",
    rows: [["Entrance faces", "Used again"], ...boxes],
    report:
      "# Which way do long-tailed tits build?\n\nI noted the compass direction the entrance of each of 54 nests faced. Most faced east, away from the wet westerly wind.",
  },
  beds: {
    title: "40 of 64 students went to bed after midnight",
    rowIs: "student",
    rowsAre: "students",
    rows: [["Student", "Bed time", "Wake time"], ...beds],
    report:
      "# Do first years sleep enough?\n\n64 first years kept a diary for a night. The average bed time was a little after midnight, and most went to bed after midnight.",
  },
  joints: {
    title: "Most joints run north-west to south-east",
    rowIs: "joint",
    rowsAre: "joints",
    rows: [["Location", "Strike", "Dip"], ...joints],
    report:
      "# Joints in the quarry\n\nI measured the strike and dip of 84 joints on two faces. Two sets stand out, one running north-west to south-east and a smaller one across it.",
  },
  table: {
    title: "Snow lasted longest on north-east slopes, with 31 patches",
    rowIs: "patch",
    rowsAre: "patches",
    rows: [
      ["Aspect", "Number of patches"],
      ["N", 24],
      ["NE", 31],
      ["E", 17],
      ["SE", 6],
      ["S", 2],
      ["SW", 1],
      ["W", 5],
      ["NW", 13],
    ],
    report:
      "# Where does snow last?\n\nI counted 99 snow patches in May and noted which way the slope faced. The slopes facing north-east had the most.",
  },
  months: {
    title: "Most drownings happened from May to August",
    rowIs: "drowning",
    rowsAre: "drownings",
    rows: [
      ["Month", "Count"],
      ...[14, 12, 16, 22, 35, 41, 52, 47, 24, 15, 11, 13].map((n, k) => [
        ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][k]!,
        n,
      ]),
    ],
    report: "# When do people drown?\n\nI added up five years of records by month of the year. Summer has the most, and winter the fewest.",
  },
};
const W8 = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"],
  drift = [
    ["Station", "Current heading", "Speed (cm/s)", "Depth (m)"],
    ...Array.from({ length: 40 }, (_, i) => [`K${i + 1}`, turn(Math.round(8 + bell(r9) * 38), 360), Math.round(12 + r9() * 20), 10 * (1 + (i % 4))]),
  ];
Object.assign(TABLES, {
  gales: { ...TABLES.wind!, title: "Nearly every hour above 20 knots blew from the south-west quarter" },
  drift: {
    title: "The current mostly ran north, between north-west and north-east",
    rowIs: "reading",
    rowsAre: "readings",
    rows: drift,
    report: "# Which way does the current run?\n\nI dropped a meter at 40 stations in the bay. The current ran mostly to the north at every depth.",
  },
  few: {
    title: "9 of 12 deer lay facing north or north-east",
    rowIs: "deer",
    rowsAre: "deer",
    rows: [["deer", "facing"], ...[10, 31, 52, 5, 44, 60, 351, 20, 38, 142, 250, 190].map((d, i) => [`D${i + 1}`, d])],
    report: "# Do deer lie down facing north?\n\nOf 12 deer, 9 lay facing north or north-east.",
  },
  long: {
    title: "The most turbines, 14, face south-west",
    rowIs: "turbine",
    rowsAre: "turbines",
    rows: [
      ["farm", "direction faced"],
      ...W8.flatMap((w, k) => Array.from({ length: [3, 2, 1, 4, 9, 14, 8, 5][k]! }, (_, i) => [i % 2 ? "Elm Top" : "Long Moor", w])),
    ].map((r) => [...r]),
    report: "# Turbines\n\nI noted the direction each turbine faced at noon. Most faced south-west or south.",
  },
} satisfies Record<string, Case>);

/** Tables that look a little like these and are nothing of the kind. */
const TEN = Array.from({ length: 24 }, (_, i) => i);
export const NOT: Record<string, { rows: (string | number)[][]; report?: string }> = {
  regions: {
    rows: [
      ["Region", "Sales"],
      ["North East", 12],
      ["North West", 31],
      ["South East", 44],
      ["South West", 23],
      ["East", 18],
    ],
    report: "# Sales\n\nThe north east sold least.",
  },
  ratio: { rows: [["Wing", "Aspect ratio"], ...TEN.map((i) => [`W${i}`, 6 + i / 4])], report: "# Wings\n\nThe average direction of flow was east." },
  stimuli: {
    rows: [["person", "orientation", "reaction_ms"], ...TEN.map((i) => [1 + Math.floor(i / 6), (i % 6) * 60, 400 + 7 * i])],
    report: "# Turning letters\n\nPeople took longer to read letters turned further from north, whichever direction.",
  },
  sales: {
    rows: [
      ["Month", "Sales"],
      ...["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map((m, k) => [m, 120 + 9 * k]),
    ],
    report: "# A year of sales\n\nSales rose from 120 in January to 219 in December.",
  },
  warmth: {
    rows: [["Time", "Temperature (°C)"], ...TEN.map((i) => [`${two(i)}:00`, 8 + (i % 12)])],
    report: "# A warm day\n\nMost of the warmth came in the afternoon, and the peak was at 3 pm.",
  },
  races: {
    rows: [["Runner", "Time"], ...TEN.map((i) => [`R${i}`, `${17 + (i % 9)}:${two((i * 7) % 60)}`])],
    report: "# 5 km\n\nMost ran under 20:00 and the average was 21:10.",
  },
  buses: {
    rows: [["Bus", "Direction", "Late (min)"], ...TEN.map((i) => [i + 1, i % 2 ? "Inbound" : "Outbound", i % 7])],
    report: "# Late buses\n\nBuses heading north into town were later.",
  },
  lichen: {
    rows: [
      ["Aspect", "Mean cover (%)"],
      ["N", 42.1],
      ["E", 31.5],
      ["S", 12.2],
      ["W", 28.9],
    ],
    report: "# Lichen\n\nCover was highest on the north side of the trunk.",
  },
  answers: { rows: [["person", "Q1"], ...TEN.map((i) => [i, ["N", "Y"][i % 2]!])], report: "# Answers\n\nPeople in the north said yes." },
  route: {
    rows: [
      ["Leg", "Bearing", "Distance (km)"],
      [1, 40, 2.1],
      [2, 95, 1.4],
      [3, 180, 3.2],
    ],
    report: "# The walk\n\nWe walked north, east and then south.",
  },
  bearings: {
    rows: [["Bearing", "Load (kN)", "Life (h)"], ...TEN.map((i) => [`B${i}`, 10 + i, 900 - 7 * i])],
    report: "# Ball bearings\n\nThe average direction of the load was down.",
  },
  repairs: {
    rows: [
      ["Job", "Opened", "Minutes"],
      ...Array.from({ length: 40 }, (_, i) => [
        `J${i}`,
        `${String(2 + (i % 9)).padStart(2, "0")}/03/2025 ${String(8 + (i % 10)).padStart(2, "0")}:${10 + (i % 45)}`,
        20 + i,
      ]),
    ],
    report: "# The repair desk\n\nMost people talked about whichever job had annoyed them that morning, so I timed the jobs instead.",
  },
  shifts: {
    rows: [
      ["Shift", "Start time", "Staff"],
      ["Early", "06:00", 12],
      ["Late", "14:00", 9],
      ["Night", "22:00", 4],
    ],
    report: "# Shifts\n\nMost staff work in the morning.",
  },
  harm: {
    rows: [
      ["Level", "Month", "Value"],
      ...["None", "Low", "High"].flatMap((l, k) =>
        ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map((m, j) => [l, m, 3 + ((k * 7 + j * 5) % 11)]),
      ),
    ],
    report: "# Slips by month\n\nMost slips were in winter, when the ramp ices over.",
  },
  weighed: {
    rows: [
      ["Loaf", "Time", "Oven", "Weight (g)"],
      ...Array.from({ length: 240 }, (_, i) => [
        i + 1,
        `${String(6 + Math.floor((Math.floor(i / 3) * 5) / 60)).padStart(2, "0")}:${String((Math.floor(i / 3) * 5) % 60).padStart(2, "0")}`,
        (i % 3) + 1,
        800 + ((i * 37) % 23),
      ]),
    ],
    report: "# Three ovens\n\nI weighed a loaf from each oven every five minutes. Most light loaves came after 11:00.",
  },
  form: {
    rows: [
      ["Timestamp", "Do you cycle?"],
      ...Array.from({ length: 60 }, (_, i) => [
        `${String(3 + (i % 8)).padStart(2, "0")}/02/2025 ${String(7 + ((i * 5) % 16)).padStart(2, "0")}:${String((i * 17) % 60).padStart(2, "0")}:12`,
        i % 3 ? "Yes" : "No",
      ]),
    ],
    report: "# Cycling to college\n\nMy survey got 60 answers. Most people who cycle ride in the morning.",
  },
  homes: {
    rows: [
      ["id", "date", "price"],
      ...Array.from({ length: 200 }, (_, i) => [
        i,
        `${String(1 + ((i * 7) % 28)).padStart(2, "0")}/${String(1 + ((i * 5) % 12)).padStart(2, "0")}/${2019 + (i % 5)}`,
        90000 + 777 * i,
      ]),
    ],
    report: "# House prices near the tram\n\nThere were more sales each year after December 2021. About half of the homes are flats.",
  },
  hives: {
    rows: [
      ["Hive", "Faces", "Frame", "Full"],
      ...["S", "SE", "S", "W", "E", "N", "SW"].flatMap((d, k) =>
        Array.from({ length: 10 }, (_, i) => ["ABCDEFG"[k]!, d, i + 1, (i * 3 + k) % 4 ? "yes" : "no"]),
      ),
    ],
    report:
      "# Which hives fill first?\n\nI had seven hives, facing south, west and other directions. Most full frames were in the south-facing ones.",
  },
  pebbles: {
    rows: [
      ["Pebble", "Long axis (mm)", "Short axis (mm)", "Site"],
      ...Array.from({ length: 40 }, (_, i) => [i + 1, 40 + ((i * 53) % 260), 20 + ((i * 31) % 90), i % 2 ? "north end" : "south end"]),
    ],
    report: "# Pebbles on a spit\n\nPebbles get smaller towards the north. Their long axis points along the beach.",
  },
  slopes: {
    rows: [["Site", "Slope angle", "Length"], ...TEN.map((i) => [`S${i}`, 4 + i, 100 + i])],
    report: "# Slopes\n\nSlopes facing north were steeper.",
  },
};
