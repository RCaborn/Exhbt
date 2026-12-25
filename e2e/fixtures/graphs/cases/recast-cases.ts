/** Made-up projects whose finding stands in their files the other way round, by the reading each needs, and near misses that must not set that reading off. */
import { book, csv, file } from "./book";
type File = { name: string; bytes: Uint8Array };
type Files = File[] | Promise<File[]>;
export type Case = {
  files: Files;
  title: string;
  strong?: string[];
  measure?: string;
  note?: { text: string; on: string };
  /** Numbers the picture has to vouch for. */ has?: number[];
  form?: string;
};
type Rows = (string | number)[][];
/** A little uneven, and the same on every run. */
export const wob = (i: number, by = 1) => Math.sin(i * 12.9898) * by,
  r = (v: number, dp = 1) => Number(v.toFixed(dp)),
  up = (n: number) => Array.from({ length: n }, (_, i) => i),
  avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const set = (rows: Rows, words: string, name = "readings.csv"): File[] => [csv(name, rows), file("report.md", words)];

/* ---------------- steps across the top ---------------- */
const steps = (heads: string[], v: number[], who: [string, (x: number) => number][], each: number, id = "id", by = "group"): Rows => [
  [id, by, ...heads],
  ...who.flatMap(([n, f], k) => up(each).map((j) => [`${id[0]}${k * each + j + 1}`, n, ...v.map((x, q) => r(f(x) + wob(k * 97 + j * 13 + q, 0.6)))])),
];
const cress: Case = {
  files: set(
    steps(
      ["day 0", "day 2", "day 4", "day 6", "day 8", "day 10"],
      [0, 2, 4, 6, 8, 10],
      [
        ["light", (x) => 1 + x * 1.9],
        ["shade", (x) => 1 + x * 1.1],
      ],
      6,
      "pot",
      "place",
    ),
    "# Cress in light and shade\n\nI measured the height of twelve pots of cress every two days. In the light the seedlings grew faster over the ten days than in the shade.",
  ),
  title: "Cress grew faster in the light than in the shade",
  strong: ["Light"],
  measure: "Height, cm",
};
const cooling: Case = {
  files: set(
    steps(
      ["0 min", "5 min", "10 min", "20 min", "30 min", "45 min"],
      [0, 5, 10, 20, 30, 45],
      [
        ["foil", (x) => 20 + 65 * Math.exp(-x / 30)],
        ["felt", (x) => 20 + 65 * Math.exp(-x / 60)],
        ["bare", (x) => 20 + 65 * Math.exp(-x / 18)],
      ],
      4,
      "mug",
      "wrap",
    ),
    "# Which wrap keeps tea warm?\n\nEach mug was read at 0, 5, 10, 20, 30 and 45 minutes. The felt mugs cooled slowest and the temperature of the bare ones fell faster.",
  ),
  title: "Felt kept tea warm the longest",
  strong: ["Felt"],
  measure: "Temperature, °C",
};
const pulse: Case = {
  files: set(
    steps(
      ["t0", "t1", "t2", "t4", "t6", "t10"],
      [0, 1, 2, 4, 6, 10],
      [
        ["trained", (x) => 70 + 75 * Math.exp(-x / 2)],
        ["untrained", (x) => 78 + 80 * Math.exp(-x / 4)],
      ],
      5,
      "runner",
      "training",
    ),
    "# Heart rate after a run\n\nPulse was taken at 0, 1, 2, 4, 6 and 10 minutes after stopping. It fell faster in the trained runners, whose curve is flat by six minutes.",
  ),
  title: "Trained runners recovered faster",
  strong: ["Trained"],
  measure: "Heart rate, bpm",
};
const growl: Case = {
  files: set(
    steps(
      ["250 Hz", "500 Hz", "1000 Hz", "2000 Hz", "4000 Hz", "8000 Hz"],
      [1, 2, 3, 4, 5, 6],
      [
        ["before", (x) => 10 + x],
        ["after", (x) => 11 + x * 4],
      ],
      4,
      "ear",
      "when",
    ),
    "# Hearing after a concert\n\nThe threshold rose along the frequencies, more after the concert than before, with a steeper curve above 2000 Hz.",
  ),
  title: "Hearing was worse after the concert at high notes",
  strong: ["After"],
  measure: "Threshold, dB",
};
const NOT_ACROSS: Record<string, Files> = {
  years: set(
    [
      ["country", "region", "2015", "2016", "2017", "2018", "2019"],
      ...up(8).map((i) => [`Land ${i}`, i % 2 ? "north" : "south", ...up(5).map((k) => r(20 + i + k + wob(i * k)))]),
    ],
    "# Rainfall by year\n\nRain rose over the years in the north.",
  ),
  questions: set(
    [["pupil", "class", "Q1", "Q2", "Q3", "Q4", "Q5"], ...up(12).map((i) => [`P${i}`, i % 2 ? "A" : "B", ...up(5).map((k) => 1 + ((i * k) % 5))])],
    "# A survey\n\nAnswers rose with each question, faster in class A.",
  ),
  sizes: set(
    [
      ["shop", "kind", "size 8", "size 10", "size 12", "size 14", "size 16"],
      ...up(9).map((i) => [`S${i}`, i % 3 ? "chain" : "market", ...up(5).map((k) => 3 + ((i + k) % 7))]),
    ],
    "# What sizes are on the rail\n\nChains held more of every size.",
  ),
  few: set(
    [["pot", "place", "day 0", "day 5", "day 10"], ...up(8).map((i) => [`p${i}`, i % 2 ? "light" : "shade", 1, r(5 + wob(i)), r(9 + wob(i))])],
    "# Beans\n\nBeans grew faster in the light over ten days.",
  ),
};

/* ---------------- two arms of a trial ---------------- */
type Trial = { name: string; n1: number; m1: number; s1: number; n2: number; m2: number; s2: number };
const fixed = (E: { v: number; se: number }[]) => {
  const w = E.map((e) => 1 / e.se ** 2),
    W = w.reduce((a, b) => a + b, 0),
    v = E.reduce((a, e, i) => a + w[i]! * e.v, 0) / W;
  return { v, lo: v - 1.96 / Math.sqrt(W), hi: v + 1.96 / Math.sqrt(W) };
};
const trials = (n: number, gap: number, sd: number, at: number): Trial[] =>
  up(n).map((i) => ({
    name: `Study ${String.fromCharCode(75 + i)}`,
    n1: 30 + ((i * 17) % 40),
    m1: r(at + gap + wob(i, sd * 0.12)),
    s1: r(sd + wob(i + 3, sd * 0.1)),
    n2: 32 + ((i * 11) % 35),
    m2: r(at + wob(i + 9, sd * 0.05)),
    s2: r(sd + wob(i + 5, sd * 0.1)),
  }));
const pooled = (T: Trial[]) => fixed(T.map((t) => ({ v: t.m1 - t.m2, se: Math.sqrt(t.s1 ** 2 / t.n1 + t.s2 ** 2 / t.n2) })));
const sleepT = trials(6, 24, 40, 380),
  sleepP = pooled(sleepT),
  gripT = trials(5, 2.4, 5, 28),
  gripP = pooled(gripT);
const armRows = (T: Trial[], a: string, b: string): Rows => [
  ["study", `${a}_n`, `${a}_mean`, `${a}_sd`, `${b}_n`, `${b}_mean`, `${b}_sd`],
  ...T.map((t) => [t.name, t.n1, t.m1, t.s1, t.n2, t.m2, t.s2]),
];
const falls = up(6).map((i) => ({ name: `Home ${i + 1}`, a: 6 + (i % 4), na: 60 + i * 9, b: 13 + (i % 5), nb: 58 + i * 8 })),
  fallP = fixed(falls.map((f) => ({ v: Math.log(f.a / f.na / (f.b / f.nb)), se: Math.sqrt(1 / f.a - 1 / f.na + 1 / f.b - 1 / f.nb) })));
const ARMS: Record<string, Case> = {
  sleep: {
    files: set(
      armRows(sleepT, "cbt", "waitlist"),
      `# Does therapy lengthen sleep? A small meta-analysis\n\nI pooled six trials. The mean difference was ${sleepP.v.toFixed(1)} minutes (95% CI ${sleepP.lo.toFixed(1)} to ${sleepP.hi.toFixed(1)}).`,
    ),
    title: `Therapy added ${sleepP.v.toFixed(1)} minutes of sleep`,
    has: [r(sleepP.v)],
  },
  grip: {
    files: set(
      armRows(gripT, "training", "control"),
      `# Grip training\n\nFive trials were pooled. Grip was ${gripP.v.toFixed(1)} kg higher with training (95% CI ${gripP.lo.toFixed(1)} to ${gripP.hi.toFixed(1)}).`,
    ),
    title: `Training made grip ${gripP.v.toFixed(1)} kg stronger`,
    has: [r(gripP.v)],
  },
  falls: {
    files: set(
      [["home", "exercise_falls", "exercise_n", "usual_falls", "usual_n"], ...falls.map((f) => [f.name, f.a, f.na, f.b, f.nb])],
      `# Exercise classes and falls\n\nAcross the six homes the pooled risk ratio was ${Math.exp(fallP.v).toFixed(2)} (95% CI ${Math.exp(fallP.lo).toFixed(2)} to ${Math.exp(fallP.hi).toFixed(2)}).`,
    ),
    title: "Exercise classes cut falls",
    has: [r(Math.exp(fallP.v), 2)],
  },
  spelling: {
    files: set(
      armRows(trials(4, 3.1, 6, 40), "tutored", "untutored"),
      "# Tutoring trials\n\nAll four trials favoured tutoring, and I drew a forest plot of the mean difference in each without pooling them, since the tests differ.",
    ),
    title: "Tutoring helped in every trial",
  },
};
const NOT_ARMS: Record<string, Files> = {
  oneArm: set([["study", "n", "mean", "sd"], ...up(5).map((i) => [`Study ${i}`, 30 + i, 20 + i, 4])], "# Five trials\n\nThe pooled mean was 22.1."),
  noSpread: set(
    [["study", "drug_n", "drug_mean", "placebo_n", "placebo_mean"], ...up(5).map((i) => [`Study ${i}`, 30 + i, 20 + i, 31, 18])],
    "# Five trials pooled\n\nThe mean difference was 4.",
  ),
  classes: set(
    [
      ["class", "boys_n", "boys_mean", "boys_sd", "girls_n", "girls_mean", "girls_sd"],
      ...up(6).map((i) => [`Class ${i}`, 12 + i, 55 + i, 9, 13, 57 + i, 8]),
    ],
    "# Marks by class\n\nThe girls did a little better in most classes.",
  ),
  tooFew: set(armRows(trials(2, 3, 6, 40), "drug", "placebo"), "# Two trials pooled\n\nThe mean difference favoured the drug."),
};

/* ---------------- two ways, a few goes of each ---------------- */
const both = (a: string, b: string, n: number, goes: number, off: number, at: number, sep = "_"): Rows => [
  ["case", ...up(goes).flatMap((g) => [`go${g + 1}${sep}${a}`, `go${g + 1}${sep}${b}`])],
  ...up(n).map((i) => {
    const t = at + wob(i, at * 0.2);
    return [`C${i + 1}`, ...up(goes).flatMap((g) => [r(t + wob(i * 7 + g, at * 0.01)), r(t + off + wob(i * 5 + g + 3, at * 0.02))])];
  }),
];
const TWICE: Record<string, Case> = {
  thermometer: {
    files: set(
      both("glass", "probe", 14, 3, 0.8, 37),
      "# Is the probe as good as the glass thermometer?\n\nEach of fourteen water baths was read three times both ways. I compared the probe with the glass one. The two methods agree to about a degree.",
    ),
    title: "The probe read higher than the glass thermometer",
  },
  tape: {
    files: set(
      both("tape", "laser", 18, 2, -1.5, 240),
      "# Laser or tape?\n\nEighteen rooms, measured twice with each tool. How far apart are the two tools, and is there a bias against the tape?",
    ),
    title: "The laser read shorter than the tape",
  },
  scales: {
    files: set(
      [
        ["dog", "r1_lab", "r1_home", "r2_lab", "r2_home", "r3_lab", "r3_home"],
        ...up(12).map((i) => [`D${i}`, ...up(3).flatMap((g) => [r(18 + i + wob(g + i, 0.1)), r(18.6 + i + wob(g * 3 + i, 0.3))])]),
      ],
      "# Weighing dogs at home\n\nThe limits of agreement between the home scales and the lab scales, three weighings on each.",
    ),
    title: "Home scales read heavier than the lab's",
  },
  raters: {
    files: set(
      both("anna", "ben", 15, 2, 1.2, 40),
      "# Do two markers agree?\n\nBoth markers scored fifteen essays twice. Agreement between the two ways of marking was fair.",
    ),
    title: "Ben marked higher than Anna",
  },
};
const NOT_TWICE: Record<string, Files> = {
  sides: set(both("left", "right", 12, 2, 1, 40), "# Two hands\n\nGrip in the left and the right hand on two goes. The right was stronger."),
  threeWays: set(
    [["case", "g1_a", "g1_b", "g1_c", "g2_a", "g2_b", "g2_c"], ...up(9).map((i) => [`C${i}`, i, i + 1, i + 2, i, i + 1, i + 2])],
    "# Three methods\n\nHow well do the three methods agree?",
  ),
  oneGo: set(
    [["case", "tape cm", "laser cm"], ...up(12).map((i) => [`C${i}`, 100 + i, 101 + i])],
    "# Tape and laser\n\nLimits of agreement between the two tools.",
  ),
  terms: set(
    [["pupil", "t1_maths", "t1_art", "t2_maths", "t2_art"], ...up(12).map((i) => [`P${i}`, 50 + i, 60 - i, 52 + i, 61 - i])],
    "# Two subjects over two terms\n\nMaths marks rose and art marks did not.",
  ),
};

/* ---------------- what came out over what went in ---------------- */
const sweep = (fc: number, high: boolean, n = 16) =>
  up(n).map((i) => {
    const f = Math.round(20 * 1.6 ** i),
      k = high ? f / fc / Math.sqrt(1 + (f / fc) ** 2) : 1 / Math.sqrt(1 + (f / fc) ** 2);
    return [f, 2, r(2 * k * (1 + wob(i, 0.004)), 4)];
  });
const GAIN: Record<string, Case> = {
  treble: {
    files: set(
      [["Frequency (Hz)", "Vin (V)", "Vout (V)"], ...sweep(900, true)],
      "# A treble pass for a guitar pedal\n\nThe gain in dB rises with frequency and is flat past 5 kHz.",
    ),
    title: "The pedal let the high notes through",
  },
  speaker: {
    files: set(
      [["freq_Hz", "input_mV", "output_mV"], ...sweep(2400, false)],
      "# How far up does the speaker lead go?\n\nI worked out the gain in decibels at every frequency.",
    ),
    title: "The lead lost the high notes",
  },
  rumble: {
    files: set(
      [["f (Hz)", "V_in (V)", "V_out (V)"], ...sweep(150, true)],
      "# A rumble filter\n\nBelow the corner the gain falls by 20 dB for each tenfold step.",
    ),
    title: "Low rumble was cut",
  },
  heart: {
    files: set(
      [["Frequency (Hz)", "in (mV)", "out (mV)"], ...sweep(60, false)],
      "# Smoothing a pulse signal\n\nMains hum is down by several dB. The gain at 5 Hz is unchanged.",
    ),
    title: "Smoothing kept the pulse and lost the hum",
  },
};
const NOT_GAIN: Record<string, Files> = {
  done: set(
    [["Frequency (Hz)", "Vin (V)", "Vout (V)", "Gain (dB)"], ...sweep(900, true).map((q) => [...q, r(20 * Math.log10(q[2]! / q[1]!), 2)])],
    "# A pedal\n\nThe gain in dB rises.",
  ),
  units: set([["Frequency (Hz)", "Vin (V)", "Iout (mA)"], ...sweep(900, true)], "# A pedal\n\nThe gain in dB rises."),
  power: set([["hour", "energy in (kWh)", "energy out (kWh)"], ...sweep(900, true)], "# A battery\n\nMore went in than came out, a gain for nobody."),
  silent: set([["Frequency (Hz)", "Vin (V)", "Vout (V)"], ...sweep(900, true)], "# A pedal\n\nThe output voltage grows with the frequency."),
};

/* ---------------- a second amount that sorts the curves ---------------- */
const amounts = (g: string, x: string, y: string, L: number[], X: number[], f: (a: number, x: number) => number, each = 2): Rows => [
  [g, x, y],
  ...L.flatMap((a) => X.flatMap((v) => up(each).map((k) => [a, v, r(f(a, v) + wob(a * 31 + v * 7 + k, 0.4), 2)]))),
];
const LEVELS: Record<string, Case> = {
  salt: {
    files: set(
      amounts("salt_g/L", "temperature (°C)", "germinated (%)", [0, 5], [5, 10, 15, 20, 25, 30], (a, x) => (80 - a * 8) * (1 - Math.exp(-x / 12))),
      "# Salt and germination\n\nI plotted the germinated share against temperature for seeds with and without salt. The two curves part above 10 °C.",
    ),
    title: "Salt held germination back at every temperature",
  },
  solar: {
    files: set(
      amounts(
        "light (lux)",
        "voltage (V)",
        "current (mA)",
        [200, 500, 1000],
        [0, 0.1, 0.2, 0.3, 0.4, 0.5],
        (a, x) => (a / 40) * (1 - Math.exp((x - 0.62) * 9)),
      ),
      "# A solar cell in three lights\n\nCurrent against voltage, one curve for each light.",
    ),
    title: "More light gave more current at every voltage",
  },
  sugar: {
    files: set(
      amounts("sugar_%", "time (min)", "gas (ml)", [0, 2, 4], [0, 5, 10, 15, 20, 25], (a, x) => 3 + a * x * 0.35),
      "# Yeast and sugar\n\nThe gas curves for the three sugar strengths rise with time.",
    ),
    title: "Yeast with more sugar made more gas",
    measure: "Gas, ml",
  },
  brake: {
    files: set(
      amounts("pressure (bar)", "speed (m/s)", "distance (m)", [2, 4], [5, 10, 15, 20, 25], (a, x) => (x * x) / (a * 3)),
      "# Stopping on a bike\n\nStopping distance against speed at two tyre pressures. The curves split as speed grows.",
    ),
    title: "Softer tyres took further to stop",
  },
};
const NOT_LEVELS: Record<string, Files> = {
  many: set(
    amounts("dose (mg)", "time (h)", "level (%)", [1, 2, 3, 4, 5, 6, 7], [1, 2, 3, 4, 5, 6], (a, x) => a * x),
    "# Seven doses\n\nThe level curves rise with time.",
  ),
  named: set(
    [
      ["kind", "dose (mg)", "time (h)", "level (%)"],
      ...up(24).map((i) => [i % 2 ? "old" : "new", i % 4 < 2 ? 5 : 10, 1 + (i % 6), r(10 + i + wob(i))]),
    ],
    "# Two drugs\n\nLevel against time, a curve for each.",
  ),
  coded: set(
    [["passed", "hours", "mark"], ...up(24).map((i) => [i % 2, 1 + (i % 12), r(40 + i + wob(i))])],
    "# Hours and marks\n\nMark against hours of revision.",
  ),
  few: set(
    amounts("salt_g/L", "temperature (°C)", "germinated (%)", [0, 5], [10, 20, 30], (a, x) => 80 - a + x),
    "# Salt\n\nGerminated share against temperature.",
  ),
};

/* ---------------- two files that share a place ---------------- */
const place = (key: string, x: string, X: number[], extra?: [string, (i: number) => string]): Rows => [
    [key, x, ...(extra ? [extra[0]] : [])],
    ...X.map((v, i) => [i + 1, v, ...(extra ? [extra[1](i)] : [])]),
  ],
  per = (key: string, y: string, X: number[], each: number, f: (x: number) => number): Rows => [
    [key, "visit", y],
    ...X.flatMap((v, i) => up(each).map((k) => [i + 1, k + 1, r(f(v) + wob(i * 11 + k, 0.7))])),
  ];
const D1 = [0, 5, 10, 20, 40, 80, 160],
  D2 = [100, 250, 400, 600, 850, 1100];
const two = (a: Rows, b: Rows, words: string): File[] => [csv("places.csv", a), csv("log.csv", b), file("report.md", words)];
const JOINED: Record<string, Case> = {
  path: {
    files: two(
      place("quadrat", "distance (m)", D1, ["ground", (i) => (i === 3 ? "ditch" : "grass")]),
      per("quadrat", "plants", D1, 4, (x) => 20 - 12 * Math.exp(-x / 30)),
      "# Does trampling thin the grass?\n\nThe number of plants rose with distance from the path.",
    ),
    title: "More plants grew the further from the path",
  },
  hill: {
    files: two(
      place("station", "altitude (m)", D2),
      per("station", "wind (m/s)", D2, 5, (x) => 3 + x / 160),
      "# Wind on a hillside\n\nWind grew stronger with altitude, from 4 m/s at the foot.",
    ),
    title: "Wind grew with altitude",
  },
  lake: {
    files: two(
      place("bottle", "depth (m)", [0, 2, 4, 6, 9, 12]),
      per("bottle", "oxygen (mg/L)", [0, 2, 4, 6, 9, 12], 3, (x) => 11 - x * 0.6),
      "# Oxygen in a lake\n\nOxygen fell with depth.",
    ),
    title: "Oxygen fell with depth",
  },
  road: {
    files: two(
      place("logger", "distance (m)", D1),
      per("logger", "noise (dB)", D1, 6, (x) => 74 - 8 * Math.log10(1 + x)),
      "# Traffic noise\n\nNoise dropped with distance from the road, fast at first.",
    ),
    title: "Noise dropped away from the road",
  },
};
const NOT_JOINED: Record<string, Files> = {
  apart: two(
    [["shop", "distance (m)"], ...D1.map((v, i) => [`Shop ${i}`, v])],
    per("till", "plants", D1, 4, (x) => x),
    "# Shops\n\nTakings and distance.",
  ),
  strangers: two(
    place("site", "depth (m)", D1),
    [["site", "plants"], ...up(20).map((i) => [i + 40, r(4 + wob(i))])],
    "# Plants\n\nThe number of plants changed with depth.",
  ),
  unsaid: two(
    place("site", "altitude (m)", D2),
    per("site", "plants", D2, 3, () => 9),
    "# Plants\n\nThe number of plants was the same in every month.",
  ),
  merged: two(
    place(
      "site",
      "slope (deg)",
      D2.map((v) => v / 40),
    ),
    [["site", "Bank slope (deg)", "plants"], ...D2.flatMap((d, i) => up(3).map((k) => [i + 1, d / 40, r(9 + wob(i + k))]))],
    "# Plants on a bank\n\nThe number of plants fell with slope.",
  ),
  held: two(
    place("site", "distance (m)", D1),
    [["site", "distance (m)", "plants"], ...D1.flatMap((d, i) => up(3).map((k) => [i + 1, d, r(9 + wob(i + k))]))],
    "# Plants\n\nThe number of plants rose with distance.",
  ),
};

/* ---------------- two sets of places, before and after ---------------- */
const MONTHS = up(24).map((i) => `${2021 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`);
const panel = (names: string[], treated: number[], at: number, lift: number, base: number): Rows => [
  ["month", ...names],
  ...MONTHS.map((m, i) => [
    m,
    ...names.map((_, k) =>
      r(base + k * 3 + 4 * Math.sin((i * Math.PI) / 6) + wob(i * 5 + k * 17, 1.1) + (treated.includes(k) && i >= at ? lift : 0)),
    ),
  ]),
];
const halves = (R: Rows, cols: number[], at: number) =>
  [R.slice(1, 1 + at), R.slice(1 + at)].map((h) => avg(h.flatMap((q) => cols.map((c) => q[c + 1] as number))));
function change(
  names: string[],
  treated: number[],
  at: number,
  lift: number,
  base: number,
  words: (a: string[], b: string[]) => string,
  title: string,
  measure: string,
): Case {
  const R = panel(names, treated, at, lift, base),
    rest = up(names.length).filter((k) => !treated.includes(k)),
    a = halves(R, treated, at),
    b = halves(R, rest, at),
    f = (v: number[]) => v.map((x) => x.toFixed(1));
  return { files: set(R, words(f(a), f(b)), "panel.csv"), title, measure, has: [r(a[0]!), r(a[1]!), r(b[0]!), r(b[1]!)] };
}
const SIDES: Record<string, Case> = {
  breakfast: change(
    ["Ash", "Birch", "Cedar", "Dale", "Elm"],
    [1, 3],
    12,
    4,
    60,
    (a, b) =>
      `# Breakfast clubs\n\nTwo schools started a club in January 2022. In the club schools attendance averaged ${a[0]} before and ${a[1]} after. In the other schools it went from ${b[0]} to ${b[1]}.`,
    "Attendance rose more in schools with a breakfast club",
    "Attendance, %",
  ),
  lights: change(
    ["North St", "South St", "East St", "West St"],
    [0],
    8,
    -9,
    40,
    (a, b) =>
      `# New street lights\n\nLights were changed on one street in September 2021. In the relit street reports fell from ${a[0]} to ${a[1]}. In the control streets they went from ${b[0]} to ${b[1]}.`,
    "Reports fell more where the lights were changed",
    "Reports a month",
  ),
  library: change(
    ["Ayton", "Brigg", "Corby", "Denby", "Eton", "Filey"],
    [0, 1, 5],
    15,
    6,
    110,
    (a, b) =>
      `# Longer library hours\n\nThree libraries opened later from April 2022. In the late libraries monthly visits averaged ${a[0]} before and ${a[1]} after. In the comparison libraries they averaged ${b[0]} and then ${b[1]}.`,
    "Visits rose more at libraries that opened late",
    "Visits, hundreds",
  ),
  bins: change(
    ["Hill", "Vale", "Moor"],
    [2],
    10,
    7,
    25,
    (a, b) =>
      `# Food waste bins\n\nMoor got food bins in November 2021. In the ward with bins recycling went from ${a[0]} to ${a[1]}. For the other two it went from ${b[0]} to ${b[1]} after the same month.`,
    "Recycling rose where food bins came in",
    "Recycling, %",
  ),
};
const plainPanel = panel(["Ash", "Birch", "Cedar", "Dale"], [1], 12, 4, 60);
const NOT_SIDES: Record<string, Files> = {
  noNumbers: set(plainPanel, "# Clubs\n\nOne school started a club in January 2022, and attendance rose after it."),
  noDate: set(
    plainPanel,
    `# Clubs\n\nIn the club school attendance went from ${halves(plainPanel, [1], 12)
      .map((v) => v.toFixed(1))
      .join(" to ")} after it started.`,
  ),
  wrong: set(
    plainPanel,
    "# Clubs\n\nIn January 2022 one started. In the club school attendance went from 51.3 to 58.8, and in the control schools from 49.9 to 50.2.",
  ),
  twoOnly: set(panel(["Ash", "Birch"], [1], 12, 4, 60), "# Two schools\n\nBirch started a club in January 2022 and rose after it."),
};

/* ---------------- a few that hold the most ---------------- */
const fallOff = (n: number, k: number, top: number) => up(n).map((i) => Math.max(1, Math.round(top / (i + 1) ** k))),
  share = (v: number[], k: number) =>
    (100 *
      [...v]
        .sort((a, b) => b - a)
        .slice(0, k)
        .reduce((a, b) => a + b, 0)) /
    v.reduce((a, b) => a + b, 0),
  mix = <T,>(v: T[]): T[] =>
    v
      .map((x, i) => ({ x, k: wob(i * 3 + 1) }))
      .sort((a, b) => a.k - b.k)
      .map((q) => q.x);
function few(
  n: number,
  k: number,
  top: number,
  cut: number,
  id: string,
  word: string,
  col: string,
  words: (p: string, n: number) => string,
  title: (p: string) => string,
): Case {
  const v = mix(fallOff(n, k, top)),
    p = share(v, cut).toFixed(0);
  return {
    files: set([[id, "kind", col], ...v.map((x, i) => [`${word}-${100 + i}`, i % 2 ? "a" : "b", x])], words(p, n)),
    title: title(p),
    has: [Number(p)],
  };
}
const RUNNING: Record<string, Case> = {
  songs: few(
    60,
    1.1,
    9000,
    6,
    "Song",
    "S",
    "Plays",
    (p) => `# What the station plays\n\nI ranked the songs and added up the plays. The top 6 songs made up ${p}% of all plays.`,
    (p) => `6 songs made up ${p}% of the plays`,
  ),
  faults: few(
    24,
    1.3,
    400,
    4,
    "Fault",
    "F",
    "Calls",
    (p) => `# Why lifts stop\n\nA Pareto chart of the faults. Just 4 faults account for ${p}% of calls.`,
    (p) => `4 faults caused ${p}% of calls`,
  ),
  words: few(
    90,
    1,
    700,
    10,
    "Word",
    "W",
    "Uses",
    (p) => `# How a speech is built\n\nThe running share climbs fast: 10 words hold ${p}% of the uses.`,
    (p) => `10 words hold ${p}% of the uses`,
  ),
  donors: few(
    40,
    1.2,
    5000,
    5,
    "Donor",
    "D",
    "Gifts (£)",
    (p) => `# Who keeps the shelter open?\n\nThe cumulative total shows 5 donors gave ${p}% of the money.`,
    (p) => `5 donors gave ${p}% of the money`,
  ),
};
const evenly = [["Song", "Plays"], ...up(30).map((i) => [`S-${i}`, 100 + (i % 3)])];
const NOT_RUNNING: Record<string, Files> = {
  even: set(evenly, "# Plays\n\nThe running total is a straight line: 15 songs make up 50% of plays."),
  untold: set([["Song", "Plays"], ...fallOff(30, 1.1, 900).map((v, i) => [`S-${i}`, v])], "# Plays\n\nThe cumulative share climbs fast at first."),
  wrong: set([["Song", "Plays"], ...fallOff(30, 1.1, 900).map((v, i) => [`S-${i}`, v])], "# Plays\n\nThe top 5 songs made up 31% of all plays."),
  short: set(
    [["Song", "Plays"], ...fallOff(8, 1.1, 900).map((v, i) => [`S-${i}`, v])],
    `# Plays\n\nThe top 3 songs made up ${share(fallOff(8, 1.1, 900), 3).toFixed(0)}% of all plays.`,
  ),
};

/* ---------------- costs in blocks ---------------- */
const costs = (fix: [string, number][], each: [string, number][], one: string, price: number, plan?: number, wrong = 0): Rows => [
  ["Costs for the plan"],
  [""],
  ["Fixed costs a month", "£"],
  ...fix,
  ["Total fixed costs", fix.reduce((a, q) => a + q[1], 0) + wrong],
  [""],
  [`Variable cost per ${one}`, "£"],
  ...each,
  [
    `Total per ${one}`,
    r(
      each.reduce((a, q) => a + q[1], 0),
      2,
    ),
  ],
  [""],
  [`Selling price per ${one}`, price],
  ...(plan ? [[`Expected ${one}s per month`, plan] as [string, number]] : []),
];
const sheet = async (rows: Rows, words: string): Promise<File[]> => [await book("costs.xlsx", [{ name: "plan", rows }]), file("report.md", words)];
const need = (fix: [string, number][], each: [string, number][], price: number) =>
  Math.ceil(fix.reduce((a, q) => a + q[1], 0) / (price - each.reduce((a, q) => a + q[1], 0)));
const F1: [string, number][] = [
    ["Kiln hire", 220],
    ["Rent", 310],
  ],
  E1: [string, number][] = [
    ["Clay", 2.1],
    ["Glaze", 0.9],
  ],
  F2: [string, number][] = [
    ["Hall hire", 90],
    ["Insurance", 30],
    ["Speaker", 60],
  ],
  E2: [string, number][] = [
    ["Lunch", 4.5],
    ["Handout", 0.5],
  ],
  F3: [string, number][] = [
    ["Stall fee", 45],
    ["Gas", 15],
  ],
  E3: [string, number][] = [
    ["Dough", 0.6],
    ["Topping", 0.9],
  ],
  F4: [string, number][] = [
    ["Press", 130],
    ["Studio", 90],
  ],
  E4: [string, number][] = [
    ["Paper", 0.7],
    ["Ink", 0.3],
  ];
export const BLOCKS: Record<string, Case> = {
  mugs: {
    files: sheet(costs(F1, E1, "mug", 14, 80), `# Selling mugs\n\nI break even at ${need(F1, E1, 14)} mugs a month and expect to sell 80.`),
    title: `Mugs break even at ${need(F1, E1, 14)} a month`,
    has: [need(F1, E1, 14), 80],
  },
  workshop: {
    files: sheet(costs(F2, E2, "ticket", 12), `# A study day\n\nWe need ${need(F2, E2, 12)} tickets to break even.`),
    title: `${need(F2, E2, 12)} tickets pay for the day`,
    has: [need(F2, E2, 12)],
  },
  pizza: {
    files: sheet(
      costs(F3, E3, "slice", 3.5, 20),
      `# A pizza stall\n\nThe stall has to sell ${need(F3, E3, 3.5)} slices to break even and I expect 20, so it would lose money.`,
    ),
    title: `The stall would lose money at 20 slices`,
    has: [need(F3, E3, 3.5), 20],
  },
  prints: {
    files: sheet(costs(F4, E4, "print", 9, 60), `# Riso prints\n\nBreaking even takes ${need(F4, E4, 9)} prints a month.`),
    title: `It takes ${need(F4, E4, 9)} prints to break even`,
    has: [need(F4, E4, 9)],
  },
};
export const NOT_BLOCKS: Record<string, Files> = {
  wrongSum: sheet(costs(F1, E1, "mug", 14, 80, 200), "# Mugs\n\nI break even at 49 mugs a month."),
  noPrice: sheet(costs(F1, E1, "mug", 14).slice(0, -1), "# Mugs\n\nI break even at 49 mugs a month."),
  unsaid: sheet(costs(F1, E1, "mug", 14), "# Mugs\n\nMost of the money goes on rent."),
  oneBlock: sheet(
    [["Fixed costs a month", "£"], ...F1, ["Total fixed costs", 530], ["Selling price per mug", 14]],
    "# Mugs\n\nI break even at 49 mugs a month.",
  ),
};

/* ---------------- an in and an out ---------------- */
const mmss = (s: number) =>
    `${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(Math.round(s % 60)).padStart(2, "0")}`,
  hhmm = (q: number) => `${String(Math.floor(q / 60)).padStart(2, "0")}:${String(Math.round(q % 60)).padStart(2, "0")}`;
function spells(
  groups: [string, number][],
  each: number,
  start: number,
  show: (v: number) => string,
  by: number,
  gap = 0,
  seed = 0,
): { rows: (string | number)[][]; at: Record<string, number> } {
  const rows: (string | number)[][] = [],
    got: Record<string, number[]> = {};
  let t = start;
  groups.forEach(([g, m], k) => {
    for (const j of up(each)) {
      const d = Math.max(1, Math.round(m + wob(seed + k * 19 + j * 3, by)));
      rows.push([rows.length + 1, g, show(t), show(t + d)]);
      (got[g] ??= []).push(d);
      t += d + gap;
    }
  });
  return { rows, at: Object.fromEntries(Object.entries(got).map(([g, v]) => [g, avg(v)])) };
}
const calls = spells(
    [
      ["billing", 210],
      ["faults", 340],
      ["sales", 150],
    ],
    8,
    32400,
    mmss,
    40,
    20,
  ),
  visits = spells(
    [
      ["cubs", 22],
      ["adults", 9],
    ],
    9,
    600,
    hhmm,
    4,
    6,
  ),
  draft = spells(
    [
      ["verse", 30],
      ["chorus", 24],
      ["bridge", 40],
    ],
    4,
    0,
    mmss,
    5,
  ),
  live = spells(
    [
      ["verse", 36],
      ["chorus", 31],
      ["bridge", 28],
    ],
    4,
    0,
    mmss,
    6,
    0,
    50,
  ),
  first = spells(
    [
      ["warm up", 12],
      ["drill", 25],
      ["match", 30],
    ],
    4,
    540,
    hhmm,
    3,
  ),
  second = spells(
    [
      ["warm up", 7],
      ["drill", 18],
      ["match", 44],
    ],
    4,
    540,
    hhmm,
    3,
    0,
    70,
  );
const H = (a: string, g: string, i: string, o: string, R: { rows: (string | number)[][] }): Rows => [[a, g, i, o], ...R.rows],
  f1 = (v: number) => v.toFixed(1);
const LENGTHS: Record<string, Case> = {
  calls: {
    files: set(
      H("call", "reason", "start time", "end time", calls),
      `# How long are calls?\n\nThe average call lasted ${f1(calls.at.faults!)} s for faults and ${f1(calls.at.sales!)} s for sales.`,
    ),
    title: "Calls about faults took longest",
    strong: ["Faults"],
    has: [r(calls.at.faults!), r(calls.at.sales!)],
  },
  otters: {
    files: set(
      H("visit", "age", "arrived", "left", visits),
      `# Otters at the holt\n\nThe mean visit length was ${f1(visits.at.cubs!)} minutes for cubs and ${f1(visits.at.adults!)} for adults.`,
    ),
    title: "Cubs stayed longer than adults",
    strong: ["Cubs"],
    has: [r(visits.at.cubs!), r(visits.at.adults!)],
  },
  song: {
    files: [
      csv("demo_sections.csv", H("part", "section", "in", "out", draft)),
      csv("live_sections.csv", H("part", "section", "in", "out", live)),
      file(
        "report.md",
        `# A demo and a live take\n\nIn the demo the verse averaged ${f1(draft.at.verse!)} s and in the live take ${f1(live.at.verse!)} s. The bridge went from ${f1(draft.at.bridge!)} s to ${f1(live.at.bridge!)} s.`,
      ),
    ],
    title: "The verse ran longer live, and the bridge shorter",
    strong: ["Verse", "Bridge"],
    has: [r(draft.at.verse!), r(live.at.verse!), r(live.at.bridge!)],
  },
  training: {
    files: [
      csv("autumn-plan.csv", H("block", "part", "from", "to", first)),
      csv("spring-plan.csv", H("block", "part", "from", "to", second)),
      file(
        "report.md",
        `# Two training plans\n\nMatch play went from ${f1(first.at.match!)} minutes in the autumn plan to ${f1(second.at.match!)} in the spring one, and drills from ${f1(first.at.drill!)} to ${f1(second.at.drill!)}.`,
      ),
    ],
    title: "Spring training had longer match play and shorter drills",
    strong: ["Match"],
    has: [r(first.at.match!), r(second.at.match!)],
  },
};
const NOT_LENGTHS: Record<string, Files> = {
  unsaid: set(H("call", "reason", "start time", "end time", calls), "# Calls\n\nMost calls came in the morning."),
  frames: set(
    [
      ["shot", "scene", "in", "out"],
      ...up(12).map((i) => [
        i,
        i % 2 ? "yard" : "hall",
        `00:00:${String(i * 4).padStart(2, "0")}:05`,
        `00:00:${String(i * 4 + 4).padStart(2, "0")}:01`,
      ]),
    ],
    "# Shots\n\nThe average shot was 3.8 s in the yard and 3.9 s in the hall.",
  ),
  dates: set(
    [
      ["project", "team", "start", "end"],
      ...up(10).map((i) => [`P${i}`, i % 2 ? "north" : "south", `2024-0${1 + (i % 8)}-02`, `2024-0${1 + (i % 8)}-2${i % 9}`]),
    ],
    "# Projects\n\nNorth took 21.4 days and south 20.1.",
  ),
  single: set(
    [["call", "reason", "start time"], ...calls.rows.map((q) => q.slice(0, 3))],
    `# Calls\n\nFaults averaged ${f1(calls.at.faults!)} s and sales ${f1(calls.at.sales!)} s.`,
  ),
};
/** By the reading in recast/ that each is for. */
export const NEEDS: Record<string, Record<string, Case>> = {
  across: { cress, cooling, pulse, growl },
  arms: ARMS,
  twice: TWICE,
  gain: GAIN,
  levels: LEVELS,
  joined: JOINED,
  sides: SIDES,
  running: RUNNING,
  blocks: BLOCKS,
  lengths: LENGTHS,
};
export const MISSES: Record<string, Record<string, Files>> = {
  across: NOT_ACROSS,
  arms: NOT_ARMS,
  twice: NOT_TWICE,
  gain: NOT_GAIN,
  levels: NOT_LEVELS,
  joined: NOT_JOINED,
  sides: NOT_SIDES,
  running: NOT_RUNNING,
  blocks: NOT_BLOCKS,
  lengths: NOT_LENGTHS,
};
