import { readAll, type Material } from "@/lib/graphs/read-all";
import { csv, file } from "./book";

/** Tables made up for the form `orbit`: runs that settle, loops, rounds, paths through the years and tracks, and the tables that are none of them. */
type Row = (string | number)[];
const f = (v: number, d = 2) => Number(v.toFixed(d)),
  of =
    (name: string, rows: Row[], report: string, more: [string, Row[]][] = []) =>
    (): Promise<Material> =>
      readAll([csv(name, rows), ...more.map(([n, r]) => csv(n, r)), file("report.md", report)]);
/** The same noise every time. */
const noise = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647 - 0.5;
  };
};

/* An air pump's cylinder, gone round once: drawn in, squeezed, let out. */
const cylinder = (): Row[] => {
  const out: Row[] = [["volume (L)", "pressure (kPa)"]],
    v0 = 0.05,
    v1 = 0.5;
  for (let k = 0; k <= 24; k++) {
    const v = v1 - (v1 - v0) * (k / 24);
    out.push([f(v, 3), f(Math.min(760, 101 * (v1 / v) ** 1.25), 1)]);
  }
  for (let k = 1; k <= 24; k++) {
    const v = v0 + (v1 - v0) * (k / 24);
    out.push([f(v, 3), f(760 * (v0 / v) ** 1.12 + (k > 22 ? (k - 22) * 12 : 0), 1)]);
  }
  return out;
};
/* A resistance band pulled out and let back. */
const band = (): Row[] => {
  const out: Row[] = [["stage", "extension_mm", "force_N"]],
    r = noise(7);
  for (let k = 0; k <= 20; k++) {
    const x = k * 10;
    out.push(["loading", x, f(Math.max(0, 9 * Math.tanh(x / 90) + 0.022 * x + r() * 0.15), 2)]);
  }
  for (let k = 19; k >= 0; k--) {
    const x = k * 10,
      u = x / 200;
    out.push(["unloading", x, f(Math.max(0, (9 * Math.tanh(200 / 90) + 4.4) * u ** 1.55 + r() * 0.15), 2)]);
  }
  return out;
};
/* A dye swept up and back. */
const sweep = (): Row[] => {
  const out: Row[] = [["Potential / V", "Current / \u00b5A"]],
    peak = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2));
  for (let k = 0; k <= 60; k++) {
    const v = -0.1 + k * 0.01;
    out.push([f(v, 2), f(0.8 + 12.4 * peak(v, 0.27, 0.055) + 3.4 / (1 + Math.exp(-(v - 0.3) / 0.03)), 2)]);
  }
  for (let k = 59; k >= 0; k--) {
    const v = -0.1 + k * 0.01;
    out.push([f(v, 2), f(-0.8 - 11.6 * peak(v, 0.21, 0.055) + 2.2 / (1 + Math.exp(-(v - 0.24) / 0.03)), 2)]);
  }
  return out;
};
/* A steel ring magnetised one way and then the other, twice round a bend. */
const ring = (): Row[] => {
  const out: Row[] = [["H (A/m)", "B (T)"]],
    go = (a: number, b: number, off: number) => {
      for (let k = 0; k <= 30; k++) {
        const h = a + ((b - a) * k) / 30;
        out.push([f(h, 0), f(1.42 * Math.tanh((h + off) / 210), 3)]);
      }
    };
  go(600, -600, 120);
  go(-580, 600, -120);
  return out;
};
/* Two prices through the years, in the write-up alone. */
const YEARS: [number, number, number][] = [
  [1966, 1.6, 3.9],
  [1967, 2.4, 2.5],
  [1968, 2.4, 4.7],
  [1969, 2.3, 5.4],
  [1970, 2.5, 6.4],
  [1971, 3.3, 9.4],
  [1972, 3.6, 7.1],
  [1973, 2.6, 9.2],
  [1974, 2.5, 16.0],
  [1975, 4.0, 24.2],
  [1976, 5.4, 16.5],
  [1977, 5.6, 15.8],
  [1978, 5.5, 8.3],
  [1979, 5.3, 13.4],
  [1980, 6.7, 18.0],
  [1981, 9.7, 11.9],
  [1982, 10.8, 8.6],
  [1983, 11.5, 4.6],
];
const inWords = `# Did more jobs really mean dearer shopping?\n\nThe Phillips curve says that unemployment and inflation trade off, one going down as the other goes up. I set inflation against unemployment for eighteen years to see.\n\nUntil 1973 the points sit close together. From 1973 to 1975 inflation went from 9.2% to 24.2%, and unemployment rose as well, from 2.6% to 4.0%. By 1983 inflation was back at 4.6% and 11.5% were out of work.\n\n| Year | Unemployment (%) | Inflation (%) |\n| --- | --- | --- |\n${YEARS.map((r) => `| ${r.join(" | ")} |`).join("\n")}\n`;
/* Voles and owls, over and over. */
const wood = (): Row[] => {
  const out: Row[] = [["Season", "Voles", "Owls"]];
  let x = 60,
    y = 14;
  const r = noise(11);
  for (let k = 0; k <= 44; k++) {
    out.push([k, f(x + r() * 3, 0), f(y + r() * 0.8, 1)]);
    for (let j = 0; j < 40; j++) {
      const h = 1 / 40,
        dx = x * (0.55 - 0.028 * y),
        dy = y * (-0.62 + 0.0085 * x);
      x += dx * h;
      y += dy * h;
    }
  }
  return out;
};
/* A hedgehog's night in a garden, a fix every ten minutes. */
const night = (): Row[] => {
  const out: Row[] = [["minute", "x (m)", "y (m)"]],
    r = noise(5);
  let x = 4,
    y = 3,
    a = 0.6;
  for (let k = 0; k <= 48; k++) {
    out.push([k * 10, f(x, 1), f(y, 1)]);
    const back = k > 34,
      want = back ? Math.atan2(3 - y, 4 - x) : a,
      slow = k > 12 && k < 19;
    a = want + r() * (back ? 0.5 : 1.5) * (slow ? 3 : 1);
    const go = (slow ? 0.6 : 4.4) + r() * 1.2;
    x = Math.max(0, Math.min(70, x + Math.cos(a) * go));
    y = Math.max(0, Math.min(45, y + Math.sin(a) * go));
  }
  return out;
};
/* Three ants to one crumb, side by side in the sheet. */
const ants = (): Row[] => {
  const out: Row[] = [["t", "x1", "y1", "x2", "y2", "x3", "y3"]],
    S = [
      [2, 3],
      [27, 4],
      [5, 19],
    ],
    r = noise(3),
    at = S.map((s) => [...s]);
  for (let k = 0; k <= 30; k++) {
    out.push([k, ...at.flatMap((p) => [f(p[0]!, 1), f(p[1]!, 1)])]);
    at.forEach((p, i) => {
      const dx = 16 - p[0]!,
        dy = 12 - p[1]!,
        n = Math.hypot(dx, dy) || 1,
        go = Math.min(n, i === 2 ? 0.45 : 1),
        w = i === 2 ? 2.6 : 0.9;
      p[0] = p[0]! + (dx / n) * go + r() * w * Math.min(1, n / 6);
      p[1] = p[1]! + (dy / n) * go + r() * w * Math.min(1, n / 6);
    });
  }
  return out;
};
/* Two cafes with loyal customers: every start in a table of its own, eight of them followed. */
const flow = (x: number, y: number): [number, number] => [(x * (60 - x - 1.6 * y)) / 60, (y * (50 - y - 1.4 * x)) / 60];
const go = (x: number, y: number, n: number): [number, number][] => {
  const out: [number, number][] = [[x, y]];
  for (let k = 0; k < n; k++) {
    for (let j = 0; j < 20; j++) {
      const [a, b] = flow(x, y);
      x += a / 20;
      y += b / 20;
    }
    out.push([x, y]);
  }
  return out;
};
const cafes = (): Row[] => [
  ["shop_run", "week", "Bean", "Leaf"],
  ...[
    [8, 6],
    [6, 9],
    [58, 40],
    [40, 58],
    [20, 55],
    [55, 18],
    [30, 12],
    [10, 28],
  ].flatMap(([a, b], i) => go(a!, b!, 40).map(([x, y], k): Row => [String.fromCharCode(65 + i), k, f(x, 1), f(y, 1)])),
];
const opens = (): Row[] => [
  ["start_bean", "start_leaf", "who was left"],
  ...Array.from({ length: 12 }, (_, i) =>
    Array.from({ length: 12 }, (_, j): Row => {
      const x = 5 + i * 5,
        y = 5 + j * 5,
        e = go(x, y, 90).at(-1)!;
      return [x, y, e[0] > e[1] ? "Bean only" : "Leaf only"];
    }),
  ).flat(),
];
/* A swing let go from three heights. */
const swing = (): Row[] => {
  const out: Row[] = [["Release", "Time (s)", "Angle (deg)", "Speed (deg/s)"]];
  for (const a0 of [20, 35, 50])
    for (let k = 0; k <= 110; k++) {
      const t = k * 0.1,
        w = 2.4,
        c = 0.32;
      out.push([
        `${a0} degrees`,
        f(t, 1),
        f(a0 * Math.exp(-c * t) * Math.cos(w * t), 1),
        f(-a0 * Math.exp(-c * t) * (w * Math.sin(w * t) + c * Math.cos(w * t)), 1),
      ]);
    }
  return out;
};
/* Earnings and length of life, a year to a row, with nothing said of when. */
const LIFE = Array.from({ length: 31 }, (_, k): Row => {
  const y = 1990 + k,
    e = 8.2 * 1.028 ** k * (k > 18 && k < 24 ? 0.93 : 1),
    l = 71.2 + 0.24 * k - (k > 26 ? (k - 26) * 0.35 : 0) + (k > 8 && k < 13 ? -0.6 : 0);
  return [y, f(e, 2), f(l, 1)];
});

/* Three places through sixty years, five years apart, every place in one long list. */
const places = (): Row[] => {
  const out: Row[] = [["area", "yr", "Income per person (\u00a3)", "Life expectancy"]],
    P: [string, number, number, number, number][] = [
      ["Northfield", 2100, 1.13, 58, 2.1],
      ["Eastmoor", 1400, 1.19, 49, 2.7],
      ["Westhay", 3900, 1.06, 66, 1.1],
    ];
  for (const [n, i0, g0, l0, dl] of P)
    for (let k = 0; k <= 12; k++)
      out.push([
        n,
        1960 + k * 5,
        f(i0 * g0 ** k, 0),
        f(l0 + dl * k - 0.05 * k * k - (n === "Eastmoor" && k > 5 && k < 9 ? 5 - Math.abs(k - 7) * 1.5 : 0), 1),
      ]);
  return out;
};
/* Three foams squashed and let up, a stage for each reading. */
const foams = (): Row[] => {
  const out: Row[] = [["Foam", "Stage", "Squash (mm)", "Force (N)"]];
  for (const [n, a, b] of [
    ["Memory", 46, 2.4],
    ["Latex", 40, 1.25],
    ["Polyester", 28, 1.6],
  ] as const) {
    for (let k = 0; k <= 12; k++) out.push([n, "squash", k * 2.5, f(a * (k / 12) ** 1.1, 1)]);
    for (let k = 11; k >= 0; k--) out.push([n, "release", k * 2.5, f(a * (k / 12) ** (1.1 * b), 1)]);
  }
  return out;
};
/* A breath, under the machine's own lines, with two readings missed. */
const breath = (): Row[] => {
  const out: Row[] = [["Ventilator log, bed 4"], ["Sampled at 50 Hz"], [], ["Vol. (ml)", "Airway pressure (cmH2O)"]];
  for (let k = 0; k <= 30; k++) out.push([f(500 * (k / 30), 0), k === 11 || k === 12 ? "" : f(5 + 17 * (k / 30) ** 0.62, 1)]);
  for (let k = 29; k >= 0; k--) out.push([f(500 * (k / 30), 0), f(5 + 17 * (k / 30) ** 1.9, 1)]);
  return out;
};
/* A fox and a hen in one field, two columns each. */
const chase = (): Row[] => {
  const out: Row[] = [["sec", "fox x", "fox y", "hen x", "hen y"]];
  let a = 2,
    b = 30;
  for (let k = 0; k <= 40; k++) {
    const hx = 30 + k * 0.7,
      hy = 8 + 9 * Math.sin(k / 9);
    out.push([k, f(a, 1), f(b, 1), f(hx, 1), f(hy, 1)]);
    const d = Math.hypot(hx - a, hy - b);
    a += ((hx - a) / d) * 1.15;
    b += ((hy - b) / d) * 1.15;
  }
  return out;
};
/* A heart cell's model, four starts drawn on to one round. */
const beat = (): Row[] => {
  const out: Row[] = [["trial", "t_ms", "voltage", "recovery"]];
  [
    [0.1, 0.1],
    [3, 3],
    [-2.6, 2.2],
    [1.2, -3.4],
  ].forEach(([x0, y0], i) => {
    let x = x0!,
      y = y0!;
    for (let k = 0; k <= 110; k++) {
      out.push([i + 1, k * 2, f(x, 2), f(y, 2)]);
      for (let j = 0; j < 20; j++) {
        const h = 0.01,
          dx = y,
          dy = 0.9 * (1 - x * x) * y - x;
        x += dx * h;
        y += dy * h;
      }
    }
  });
  return out;
};
/* A ball thrown at a wall, filmed. */
const throwing = (): Row[] => [
  ["Frame", "x (m)", "y (m)"],
  ...Array.from({ length: 33 }, (_, k): Row => {
    const t = k / 24;
    return [k, f(5.6 * t, 2), f(1.6 + 6.4 * t - 4.905 * t * t, 2)];
  }).filter((r) => (r[2] as number) >= 0),
];
/* A bay's warmth and salt by the month, and the plankton that follow the nutrients. */
const bay = (): Row[] => [
  ["Month", "Nitrate (\u00b5M)", "Chlorophyll (mg/m3)"],
  ...Array.from({ length: 30 }, (_, k): Row => {
    const a = (k / 12) * 2 * Math.PI;
    return [
      `${2021 + Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, "0")}`,
      f(9 + 7 * Math.cos(a) + 0.2 * (k % 3), 1),
      f(3.4 + 2.6 * Math.cos(a - 1.5) + 0.1 * (k % 2), 2),
    ];
  }),
];

type Case = {
  of: () => Promise<Material>;
  kind: string;
  told: { title: string; strong: string[] };
  /** Other fair titles, and ones the rows deny. */ more?: string[];
  never?: string[];
};
export const TABLES: Record<string, Case> = {
  cylinder: {
    kind: "loop",
    of: of(
      "pump.csv",
      cylinder(),
      "# How much work does one stroke take?\n\nI logged a bicycle pump's cylinder for one turn. Plotted as a PV diagram, the readings go round a loop, and the area inside it is the work done on the air. The pressure reached 760 kPa when the air was squeezed to a tenth of its volume. The readings run up the squeeze first and then back down.",
    ),
    more: ["Each stroke does 60.5 J of work on the air", "The pressure peaks at 760 kPa"],
    never: ["Each stroke does 90 J of work on the air"],
    told: { title: "Squeezing the air takes more push than it gives back", strong: [] },
  },
  band: {
    kind: "loop",
    of: of(
      "band.csv",
      band(),
      "# Where does the energy in a resistance band go?\n\nI pulled an exercise band out by 200 mm on a test stand and let it back, reading the force every 10 mm on loading and on unloading. The two curves don't meet. The area between them is the energy lost as heat in one stretch, and it is about 0.43 J, or 26% of the energy put in.",
    ),
    more: ["39% of the energy is lost as heat", "One stretch loses 0.65 J as heat", "Unloading takes less force than loading at every length"],
    never: ["A band gives back 85% of the energy put in"],
    told: { title: "The band gives back less than it was given", strong: [] },
  },
  sweep: {
    kind: "loop",
    of: of(
      "cv.csv",
      sweep(),
      "# Does the dye go back to how it was?\n\nI ran a cyclic voltammogram of a dye from \u22120.1 V to 0.5 V and back. It gave up electrons at 0.27 V and took them again at 0.21 V. The two peaks stand 60 mV apart, about what a reversible change should give.",
    ),
    more: ["The two peaks stand 60 mV apart"],
    never: ["The two peaks stand 90 mV apart"],
    told: { title: "The dye gives up electrons at 0.27 V and takes them back at 0.21 V", strong: [] },
  },
  ring: {
    kind: "loop",
    of: of(
      "ring.csv",
      ring(),
      "# How much does steel remember?\n\nH is the field and B is the magnetism in the ring. I took the field up, down and back, and the readings trace a hysteresis loop. With the field at zero the ring still holds 0.73 T.",
    ),
    more: ["With no field left the ring still holds 0.73 T"],
    never: ["With no field left the ring still holds 1.1 T"],
    told: { title: "The steel stays magnetised after the field has gone", strong: [] },
  },
  prices: {
    kind: "path",
    of: () => readAll([file("report.md", inWords)]),
    more: ["Inflation went from 9.2% to 24.2% by 1975", "By 1983 inflation was 4.6% and unemployment 11.5%"],
    never: ["From 1975 to 1978 unemployment and inflation rose together"],
    told: { title: "From 1973 to 1975 inflation and unemployment rose together", strong: [] },
  },
  wood: {
    kind: "round",
    of: of(
      "wood.csv",
      wood(),
      "# Do owls follow voles?\n\nI counted voles and owls in one wood for 45 seasons. Set against each other, the counts go round and round the same way: the voles rise first, then the owls, then the voles fall and the owls go after them.",
    ),
    more: ["Owls follow voles, round and round", "Voles and owls go round four times", "The counts go round anticlockwise"],
    never: ["Owls rise first, and voles follow", "The counts go round clockwise"],
    told: { title: "Voles rise first, and the owls follow", strong: [] },
  },
  night: {
    kind: "track",
    of: of(
      "hedgehog.csv",
      night(),
      "# Where does a hedgehog go at night?\n\nI tracked one hedgehog across the allotments with a tag that gave its place every ten minutes for eight hours. It stopped for an hour by the compost and came home before light.",
    ),
    more: ["The hedgehog walked 185 m and ended 2.7 m from where it began"],
    never: ["The hedgehog walked 300 m"],
    told: { title: "The hedgehog walked all night and came home", strong: [] },
  },
  ants: {
    kind: "track",
    of: of(
      "ants.csv",
      ants(),
      "# Do ants go straight to food?\n\nI filmed three ants and tracked each one in cm, once a second, to a crumb in the middle of the tray. The third one wandered and hadn't got there after half a minute.",
    ),
    more: ["The third ant walked 24 cm, the others 17.2 cm and 13.8 cm"],
    never: ["The third ant walked 40 cm"],
    told: { title: "Two ants went nearly straight to the crumb and one wandered", strong: ["Run 3"] },
  },
  cafes: {
    kind: "runs",
    of: of(
      "weeks.csv",
      cafes(),
      "# Can two cafes share one street?\n\nI modelled Bean and Leaf, two cafes with loyal customers, as a pair of competing species, and drew the trajectories in the phase plane. I tried 144 starting points. Whichever is ahead early on ends up with the street. There is one steady state with both open, and it is a saddle, so nothing stays there.",
      [["starts.csv", opens()]],
    ),
    more: ["Bean takes the street from 101 of 144 starts", "Where they start decides which cafe is left"],
    never: ["All runs end in the same place", "Bean takes the street from 120 of 144 starts"],
    told: { title: "Whichever cafe is ahead early on takes the whole street", strong: [] },
  },
  swing: {
    kind: "runs",
    of: of(
      "swing.csv",
      swing(),
      "# Does it matter how far you pull a swing?\n\nI let a swing go from three angles and plotted speed against angle. In phase space each run spirals in to the same resting point, however far it was pulled.",
    ),
    more: ["All 3 releases settle at the same point"],
    never: ["The start decides where the swing settles"],
    told: { title: "However far it is pulled, the swing comes to the same rest", strong: [] },
  },
  life: {
    kind: "path",
    of: of(
      "life.csv",
      [["Year", "Earnings (\u00a3 an hour)", "Life expectancy (years)"], ...LIFE],
      "# Does better pay mean a longer life?\n\nI set life expectancy against earnings for one town from 1990 to 2020. For most of the thirty years they climbed together. After 2016 pay went on up and life expectancy fell.",
    ),
    more: ["Life expectancy fell after 2016 while earnings rose"],
    never: ["After 2016 earnings and life expectancy rose together"],
    told: { title: "After 2016 pay went on up while lives got shorter", strong: [] },
  },
  places: {
    kind: "path",
    of: of(
      "places.csv",
      places(),
      "# Does a richer place live longer?\n\nI plotted life expectancy against income for three places, a point every five years from 1960 to 2020, to see how each one moved. Eastmoor fell back in the 1990s and then caught up.",
    ),
    told: { title: "Eastmoor lost ground in the 1990s and won it back", strong: ["Eastmoor"] },
  },
  foams: {
    kind: "loop",
    of: of(
      "foams.csv",
      foams(),
      "# Which foam soaks up most?\n\nI squashed three foams by 30 mm and let them up again. The area between the two curves is the energy lost.",
    ),
    told: { title: "Memory foam gives back the least of what it takes in", strong: ["Memory"] },
    more: ["Memory foam loses 0.28 J each time", "Memory foam loses 42% of the energy and latex 12%"],
  },
  breath: {
    kind: "loop",
    of: of(
      "bed4.csv",
      breath(),
      "# How stiff is this lung?\n\nThe ventilator gave volume and pressure through one breath. The loop is wide, so breathing in took more pressure than breathing out at the same volume.",
    ),
    told: { title: "Breathing in takes more pressure than breathing out", strong: [] },
  },
  chase: {
    kind: "track",
    of: of(
      "field.csv",
      chase(),
      "# Does a fox cut corners?\n\nI tracked a robot fox and a robot hen in metres. The fox runs straight at wherever the hen is.",
    ),
    told: { title: "The fox runs at the hen and never cuts it off", strong: ["Fox"] },
  },
  beat: {
    kind: "runs",
    of: of(
      "beat.csv",
      beat(),
      "# Where does a heartbeat settle?\n\nI drew recovery against voltage in the phase plane for four starts. All of them end up on the same limit cycle.",
    ),
    told: { title: "Every start ends up on the same beat", strong: [] },
  },
  throwing: {
    kind: "track",
    of: of("throw.csv", throwing(), "# How high does it go?\n\nI filmed one throw and read the ball's path off the frames. It peaked at 3.69 m."),
    told: { title: "The ball climbs to 3.69 m", strong: [] },
  },
  bay: {
    kind: "round",
    of: of(
      "bay.csv",
      bay(),
      "# Do plankton follow nitrate?\n\nPlotted against each other, nitrate and chlorophyll go round once a year. Nitrate rises first and chlorophyll follows.",
    ),
    told: { title: "Nitrate rises first, and chlorophyll follows", strong: [] },
  },
};
const hours = Array.from(
  { length: 48 },
  (_, k): Row => [k, f(14 + 5 * Math.sin(((k - 9) / 24) * 6.28), 1), f(70 - 14 * Math.sin(((k - 8) / 24) * 6.28), 0)],
);
export const MISSES: Record<string, () => Promise<Material>> = {
  // Several lines across a chart, each going one way, with a phrase in the write-up that only sounds like a loop.
  cores: of(
    "cores.csv",
    [
      ["Core", "Depth (cm)", "Grain size (mm)"],
      ...["A", "B", "C"].flatMap((c, j) => Array.from({ length: 9 }, (_, k): Row => [c, k * 10, f(2.4 - k * 0.2 + ((k * 7 + j * 3) % 5) / 10, 2)])),
    ],
    "# Does sand get finer further down?\n\nI took three cores and sieved each every 10 cm. Two of us measured the grains and we checked our readings against each other. The deeper the sand, the finer it was.",
  ),
  riders: of(
    "ride.csv",
    [
      ["Rider", "Minute", "Heart rate (bpm)", "Power (W)"],
      ...["Ada", "Ben", "Cal"].flatMap((c, j) =>
        Array.from({ length: 12 }, (_, k): Row => [c, k * 5, 96 + j * 6 + ((k * 13) % 17) + k * 3, 120 + ((k * 29 + j * 11) % 60)]),
      ),
    ],
    "# Does saddle height change how hard a rider works?\n\nThree riders rode three loops of the park for an hour, with the saddle at its usual height. Heart rate crept up through the hour while power stayed level.",
  ),
  knit: of(
    "knit.csv",
    [
      ["Yarn", "Stitches", "Weight (g)", "Stretch (%)"],
      ...["Wool", "Cotton", "Linen"].flatMap((c, j) =>
        Array.from({ length: 8 }, (_, k): Row => [c, 20 + k * 5, f(11 + k * 2.6 + j * 1.7, 1), f(38 - j * 9 - k * 1.1 + ((k * 3) % 4), 1)]),
      ),
    ],
    "# Which yarn stretches most?\n\nI knitted eight squares of each yarn with more loops each time, weighed them and hung a 200 g weight from each. Wool stretched the most.",
  ),
  scatter: of(
    "sleep.csv",
    [["person", "sleep_hours", "score"], ...Array.from({ length: 40 }, (_, k): Row => [k + 1, f(5 + ((k * 17) % 40) / 10, 1), 40 + ((k * 29) % 55)])],
    "# Does sleep help?\n\nI set test score against hours of sleep for 40 people. Those who slept longer scored higher.",
  ),
  weather: of(
    "shed.csv",
    [["Hour", "Temperature (\u00b0C)", "Humidity (%)"], ...hours],
    "# When is a shed at its dampest?\n\nI logged temperature and humidity in a shed for two days. Humidity peaked at 3 am on both nights.",
  ),
  spectrum: of(
    "leaf.csv",
    [
      ["Wavelength (nm)", "Absorbance"],
      ...Array.from(
        { length: 61 },
        (_, k): Row => [400 + k * 5, f(0.1 + 0.9 * Math.exp(-(((k - 6) / 5) ** 2)) + 0.7 * Math.exp(-(((k - 53) / 3) ** 2)), 3)],
      ),
    ],
    "# What colour does a leaf keep?\n\nI measured absorbance against wavelength for spinach. It has peaks at 430 and 665 nm.",
  ),
  pull: of(
    "pull.csv",
    [["Strain (%)", "Stress (MPa)"], ...Array.from({ length: 40 }, (_, k): Row => [f(k * 0.4, 1), f(42 * (1 - Math.exp(-k / 7)), 1)])],
    "# How strong is the plastic?\n\nI pulled a strip until it broke and plotted stress against strain. It broke at 41.8 MPa.",
  ),
  totals: of(
    "birds.csv",
    [["Year", "Swifts", "Martins"], ...Array.from({ length: 12 }, (_, k): Row => [2012 + k, 40 - ((k * 5) % 13), 25 + ((k * 7) % 11)])],
    "# How many birds use the tower?\n\nI counted swifts and martins nesting in the tower for twelve summers, 402 swifts in all and 360 martins.",
  ),
  sales: of(
    "shop.csv",
    [
      ["Month", "Sales", "Visits"],
      ...["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map(
        (n, k): Row => [n, 100 + ((k * 37) % 60), 400 + ((k * 91) % 200)],
      ),
    ],
    "# A year of the shop\n\nSales peaked in June.",
  ),
  patients: of(
    "rehab.csv",
    [
      ["patient", "week", "grip_kg", "pain"],
      ...Array.from({ length: 48 }, (_, k): Row => [1 + Math.floor(k / 6), k % 6, f(18 + (k % 6) * 1.4 + (k % 7), 1), 7 - (k % 6) + (k % 3)]),
    ],
    "# Does grip come back?\n\nEight patients were seen for six weeks. Grip rose by 7 kg on average and pain fell.",
  ),
  plots: of(
    "plots.csv",
    [["x", "y", "orchids"], ...Array.from({ length: 49 }, (_, k): Row => [(k % 7) * 5, Math.floor(k / 7) * 5, (k * 13) % 17])],
    "# Where do orchids grow?\n\nI counted orchids in 49 squares. The path along the south side had none.",
  ),
  // One person's tries and then the next person's: each new person starts again at the first try, and nobody goes back through them.
  tries: of(
    "tries.csv",
    [
      ["team", "rule", "player", "try", "tokens"],
      ...["A1", "A2", "A3", "B1", "B2", "B3"].flatMap((g, j) =>
        ["p", "q", "r", "s"].flatMap((p, i) =>
          Array.from(
            { length: 10 },
            (_, k): Row => [
              g,
              g[0] === "A" ? "Alone" : "Shared",
              `${g}-${p}`,
              k + 1,
              Math.round(11 + (j < 3 ? -0.7 : 0.4) * k + ((k * 7 + i * 5 + j * 3) % 9) - 4),
            ],
          ),
        ),
      ),
    ],
    "# Does sharing hold up?\n\nTwenty-four players made ten tries each, in teams of four. Tokens put in fell from 11 to 5 for those alone. They went round again after a break.",
  ),
  shifts: of(
    "shifts.csv",
    [
      ["ward", "nurse", "hour", "steps"],
      ...["North", "South", "East"].flatMap((w, j) =>
        ["a", "b", "c"].flatMap((n, i) =>
          Array.from({ length: 8 }, (_, k): Row => [w, `${w} ${n}`, k + 1, 900 - k * 40 + ((k * 11 + i * 7 + j * 5) % 13) * 9]),
        ),
      ),
    ],
    "# When do nurses walk most?\n\nNine nurses wore a counter for a shift of eight hours. Steps fell through the shift as they came back to the desk.",
  ),
  loopbus: of(
    "bus.csv",
    [["Stop", "Waiting", "On board"], ...Array.from({ length: 14 }, (_, k): Row => [`Stop ${k + 1}`, (k * 7) % 19, 10 + ((k * 11) % 23)])],
    "# Who uses the town loop?\n\nI counted people waiting at each stop of the bus that loops round the town, and people on board.",
  ),
};
