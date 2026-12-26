import { test } from "@playwright/test";
/* eslint-disable @typescript-eslint/no-explicit-any -- the engine's own check, which looks inside a finished graph by hand */
import { is as check } from "./graphs";
import { drawn, material } from "./fixtures/graphs/cases/forms-kit";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { layout, type Checked } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";

/** Round eleven, pg: what a reader sees on the drawing itself. Every project here is made up for this file. Each rule has files that need it and near misses that must not set it off. */
test("round eleven, pg", async () => {
  const is = (what: string, good: boolean, got?: unknown) =>
    check(what, good, got === undefined ? "" : typeof got === "string" ? got.slice(0, 900) : (JSON.stringify(got) ?? String(got)).slice(0, 900));
  const file = (name: string, text: string) => ({ name, bytes: new TextEncoder().encode(text) }) as any;
  const none = { table: "", form: "", x: "", y: [], by: "", groups: [], mark: "" };
  const answer = (a: any) => ({
    kind: "dots",
    finding: a.title,
    rowIs: "",
    rowsAre: "",
    across: [],
    acrossName: "",
    strong: [],
    limit: { value: "", name: "", on: "" },
    note: { text: "", on: "", at: "" },
    tested: "",
    file: none,
    ...a,
  });
  const go = async (files: any[], a: any) => {
    const { paper } = await planOf(files);
    return graphOf(paper.m, paper, answer(a));
  };
  const clean = (t: string) =>
    t
      .replace(/<[^>]+>/g, "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/\s+/g, " ")
      .trim();
  const words = (g: Checked, w: number) =>
    [...layout(g, w, { id: "a" }).svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map((m) => clean(m[1]!)).join(" ");
  const page = (g: Checked, w = 720) =>
    figure(g, [w], { id: "v" })
      .html.replace(/<ul>[\s\S]*?<\/ul>/g, " ")
      .replace(/<div class="gx-sr">[\s\S]*$/, " ")
      .replace(/ aria-label="[^"]*"/g, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ");
  const SIZES = [340, 720] as const;

  /* ---- 1. the line the write-up judges by is drawn on the file's own readings, named, with its unit ---- */
  type L = {
    what: string;
    groups: [string, number][];
    col: string;
    by: string;
    title: string;
    measure: string;
    limit: any;
    text: string;
    want: RegExp | null;
  };
  const spread = (q: L) =>
    `${q.by},${q.col}\n${q.groups.flatMap(([n, m], j) => Array.from({ length: 9 }, (_, i) => `${n},${(m + (((i * 5 + j) % 9) - 4) * m * 0.09).toFixed(1)}`)).join("\n")}\n`;
  const LIMITS: L[] = [
    {
      what: "bolts",
      by: "Coating",
      col: "Torque to loosen (Nm)",
      groups: [
        ["Zinc", 34],
        ["Bare", 22],
        ["Wax", 29],
      ],
      title: "Zinc bolts held best",
      measure: "Torque to loosen, Nm",
      limit: { value: "25 Nm", name: "torque to reach", on: "values" },
      text: "The manual asks for at least 25 Nm.",
      want: /[Tt]orque to reach,? 25 Nm/,
    },
    {
      what: "noise",
      by: "Room",
      col: "Noise (dB)",
      groups: [
        ["Library", 41],
        ["Hall", 58],
        ["Studio", 47],
      ],
      title: "The hall was the loudest room",
      measure: "Noise, dB",
      limit: { value: "50 dB", name: "guidance limit", on: "values" },
      text: "Guidance says rooms for reading should stay under 50 dB.",
      want: /[Gg]uidance limit,? 50 dB/,
    },
    {
      what: "milk",
      by: "Fridge",
      col: "Temperature (°C)",
      groups: [
        ["Staff", 7.6],
        ["Shop", 4.1],
        ["Cafe", 5.6],
      ],
      title: "The staff fridge ran warmest",
      measure: "Temperature, °C",
      limit: { value: "5 °C", name: "safe limit", on: "values" },
      text: "Milk should be kept at 5 °C or below, the safe limit.",
      want: /[Ss]afe limit,? 5\s?°C/,
    },
    {
      what: "wire",
      by: "Gauge",
      col: "Load at break (N)",
      groups: [
        ["Thin", 61],
        ["Middle", 84],
        ["Thick", 112],
      ],
      title: "Thick wire carried most",
      measure: "Load at break, N",
      limit: { value: "about 75 N", name: "load needed", on: "values" },
      text: "The hook needs about 75 N.",
      want: /[Ll]oad needed, about 75 N/,
    },
    // Near misses: a number in another unit, one nobody wrote, one far off the scale, and none at all.
    {
      what: "glue",
      by: "Glue",
      col: "Load held (kg)",
      groups: [
        ["Epoxy", 41],
        ["Hide", 27],
        ["Wood", 33],
      ],
      title: "Epoxy held the most",
      measure: "Load held, kg",
      limit: { value: "30 min", name: "drying time", on: "values" },
      text: "Each joint had 30 min to dry.",
      want: null,
    },
    {
      what: "bread",
      by: "Flour",
      col: "Rise (mm)",
      groups: [
        ["White", 62],
        ["Rye", 35],
        ["Spelt", 48],
      ],
      title: "White loaves rose highest",
      measure: "Rise, mm",
      limit: { value: "50 mm", name: "good rise", on: "values" },
      text: "Every loaf was baked for the same time.",
      want: null,
    },
    {
      what: "seats",
      by: "Seat",
      col: "Wait (s)",
      groups: [
        ["Aisle", 21],
        ["Window", 34],
        ["Back", 27],
      ],
      title: "Window seats waited longest",
      measure: "Wait, s",
      limit: { value: "900 s", name: "end of service", on: "values" },
      text: "Service ended at 900 s.",
      want: null,
    },
    {
      what: "seeds",
      by: "Bed",
      col: "Height (cm)",
      groups: [
        ["Sun", 24],
        ["Shade", 15],
        ["Half", 19],
      ],
      title: "Seedlings in sun grew tallest",
      measure: "Height, cm",
      limit: null,
      text: "All beds had the same soil.",
      want: null,
    },
  ];
  for (const q of LIMITS) {
    const g = await go(
      [
        file(
          "report.md",
          `# ${q.what}\n\n${q.title}. ${q.text}\n\n| ${q.by} | Mean ${q.measure.toLowerCase()} |\n|---|---|\n${q.groups.map(([n, m]) => `| ${n} | ${m} |`).join("\n")}\n`,
        ),
        file(`${q.what}.csv`, spread(q)),
      ],
      {
        title: q.title,
        measure: q.measure,
        rowIs: q.by.toLowerCase(),
        rowsAre: `${q.by.toLowerCase()}s`,
        rows: q.groups.map(([n, m]) => ({ name: n, values: [String(m)] })),
        strong: [q.groups[0]![0]],
        limit: q.limit,
        file: { table: "T1", form: "marks", x: "", y: [q.col], by: q.by, groups: [], mark: "" },
      },
    );
    const G = g.every;
    is(`${q.what}: every reading is drawn`, !!G, g.misses);
    if (!G) continue;
    for (const w of SIZES)
      is(
        `${q.what}: ${q.want ? "the limit is on the drawing" : "no such line"} at ${w}`,
        q.want ? q.want.test(words(G, w)) : !G.recipe.guide || G.recipe.guide.kind !== "level",
        words(G, w),
      );
  }

  /* ---- 2. what takes away is told from what adds, and a cut scale says so ---- */
  const walk = async (what: string, unit: string, start: number, steps: [string, number][], title: string) => {
    let run = start;
    const rows = steps.map(([n, v]) => [n, ((run += v), v)] as const),
      md = `# ${what}\n\n${title}.\n\n| Step | ${unit} |\n|---|---|\n| Start | ${start} |\n${rows.map(([n, v]) => `| ${n} | ${v > 0 ? "+" : ""}${v} |`).join("\n")}\n| End | ${run} |\n`;
    return go([file("report.md", md)], {
      kind: "steps",
      title,
      measure: unit,
      rowIs: "step",
      rowsAre: "steps",
      rows: [["Start", start], ...rows, ["End", run]].map(([n, v], i) => ({
        name: String(n),
        values: [i && i <= rows.length && Number(v) > 0 ? `+${v}` : String(v)],
      })),
      strong: [steps[0]![0]],
    });
  };
  for (const [what, unit, start, steps, title] of [
    [
      "Choir funds",
      "Pounds",
      520,
      [
        ["Concert", 310],
        ["Hall hire", -140],
        ["Sheet music", -60],
        ["Raffle", 85],
      ],
      "The concert added most to the choir's funds",
    ],
    [
      "Library stock",
      "Books",
      4100,
      [
        ["Gifts", 260],
        ["Lost", -90],
        ["Withdrawn", -310],
        ["Bought", 420],
      ],
      "Bought books more than made up for those withdrawn",
    ],
    [
      "Allotment water",
      "Litres",
      900,
      [
        ["Rain", 640],
        ["Tomatoes", -380],
        ["Leak", -210],
        ["Refill", 150],
      ],
      "Rain gave more than the tomatoes took",
    ],
    [
      "Club members",
      "Members",
      210,
      [
        ["Open day", 46],
        ["Moved away", -19],
        ["Lapsed", -33],
        ["Friends of members", 22],
      ],
      "The open day brought the most members",
    ],
  ] as [string, string, number, [string, number][], string][]) {
    const g = await walk(what, unit, start, steps, title),
      G = [g.plain, g.every].find((q) => q?.recipe.form === "build");
    if (!G) {
      is(`${what}: a walk is drawn`, false, [g.plain?.recipe.form, g.every?.recipe.form, g.misses]);
      continue;
    }
    const h = layout(G, 720, { id: "a" }).hits,
      shade = (n: string) => h.shade[h.shade.findIndex((_, i) => JSON.stringify(h.read(i)).includes(n))],
      down = steps.filter(([, v]) => v < 0),
      up = steps.filter(([, v]) => v > 0);
    is(
      `${what}: a loss is grey and a gain is green`,
      down.filter(([n]) => !title.toLowerCase().includes(n.toLowerCase())).every(([n]) => shade(n) === "quiet") &&
        up.every(([n]) => shade(n) !== "quiet"),
      steps.map(([n]) => [n, shade(n)]),
    );
    is(
      `${what}: a cut scale says so, a scale from zero doesn't`,
      /not zero, so the totals look short/.test(page(G)) === (start > 200 && start !== 520 && start !== 900),
      page(G),
    );
  }
  for (const [what, unit, start, steps, title] of [
    [
      "Marathon costs",
      "Pounds",
      0,
      [
        ["Entry", 60],
        ["Shoes", 120],
        ["Travel", 85],
      ],
      "Shoes cost the most",
    ],
    [
      "Morning route",
      "Minutes",
      0,
      [
        ["Walk", 9],
        ["Bus", 24],
        ["Queue", 6],
      ],
      "The bus took longest",
    ],
  ] as [string, string, number, [string, number][], string][]) {
    const g = await walk(what, unit, start, steps, title),
      G = [g.plain, g.every].find((q) => q?.recipe.form === "build");
    if (G)
      is(
        `${what}: nothing is taken away, so nothing is grey`,
        !layout(G, 720, { id: "a" }).hits.shade.includes("quiet"),
        layout(G, 720, { id: "a" }).hits.shade,
      );
    else is(`${what}: no walk`, true);
  }

  /* ---- 3. dots in rows: a count says what it counts, and is there only where dots pile up ---- */
  const strip = async (by: string, col: string, groups: [string, number, number][], title: string, measure: string, more: any = {}) => {
    const of = groups.map(([n, m, k]) => [n, Array.from({ length: k }, (_, i) => +(m + (((i * 7) % 11) - 5) * m * 0.05).toFixed(1))] as const),
      mean = of.map(([n, v]) => [n, (v.reduce((s, q) => s + q, 0) / v.length).toFixed(1)] as const);
    return go(
      [
        file(
          "report.md",
          `# A study\n\n${title}.\n\n| ${by} | Mean ${measure.toLowerCase()} |\n|---|---|\n${mean.map(([n, m]) => `| ${n} | ${m} |`).join("\n")}\n`,
        ),
        file("data.csv", `${by},${col}\n${of.flatMap(([n, v]) => v.map((q) => `${n},${q}`)).join("\n")}\n`),
      ],
      {
        title,
        measure,
        rowIs: by.toLowerCase(),
        rowsAre: `${by.toLowerCase()}s`,
        rows: mean.map(([n, m]) => ({ name: n, values: [m] })),
        strong: [groups[0]![0]],
        file: { table: "T1", form: "marks", x: "", y: [col], by, groups: [], mark: "" },
        ...more,
      },
    );
  };
  for (const [by, col, groups, title, measure, many] of [
    [
      "Stand",
      "Queue (min)",
      [
        ["Chips", 14, 24],
        ["Tea", 6, 31],
        ["Cakes", 8, 22],
      ],
      "Chips had the longest queue",
      "Queue, min",
      true,
    ],
    [
      "Kiln",
      "Shrinkage (%)",
      [
        ["Gas", 12, 20],
        ["Electric", 9, 26],
      ],
      "Pots shrank more in the gas kiln",
      "Shrinkage, %",
      true,
    ],
    [
      "Shore",
      "Shell length (mm)",
      [
        ["Sheltered", 31, 30],
        ["Exposed", 22, 28],
      ],
      "Shells were longer on the sheltered shore",
      "Shell length, mm",
      true,
    ],
    [
      "Oven",
      "Rise (cm)",
      [
        ["Fan", 8.4, 18],
        ["Stone", 6.1, 19],
        ["Range", 5.2, 16],
      ],
      "Loaves rose most in the fan oven",
      "Rise, cm",
      true,
    ],
    [
      "Rope",
      "Load (N)",
      [
        ["Hemp", 210, 6],
        ["Nylon", 340, 7],
      ],
      "Nylon held more than hemp",
      "Load, N",
      false,
    ],
    [
      "Lamp",
      "Brightness (lux)",
      [
        ["Desk", 410, 5],
        ["Floor", 180, 5],
        ["Wall", 120, 5],
      ],
      "The desk lamp was the brightest",
      "Brightness, lux",
      false,
    ],
    [
      "Bean",
      "Height (cm)",
      [
        ["Runner", 88, 9],
        ["Broad", 61, 8],
      ],
      "Runner beans grew tallest",
      "Height, cm",
      false,
    ],
    [
      "Track",
      "Lap (s)",
      [
        ["Dry", 61, 8],
        ["Wet", 74, 8],
      ],
      "Laps were slower in the wet",
      "Lap, s",
      false,
    ],
  ] as [string, string, [string, number, number][], string, string, boolean][]) {
    const g = await strip(by, col, groups, title, measure),
      G = g.every;
    is(`${by}: every reading is drawn`, !!G, g.misses);
    if (!G) continue;
    for (const w of SIZES)
      is(
        `${by}: ${many ? "the first count says what it counts" : "a few dots can be counted, so no count is printed"} at ${w}`,
        many
          ? new RegExp(`\\b(?:${groups.map((q) => q[2]).join("|")}) \\w+`).test(words(G, w))
          : !groups.some((q) => new RegExp(`(?:^| )${q[2]}(?: |$)`).test(words(G, w).replace(/^(?:[\d.,]+ )+/, ""))),
        words(G, w),
      );
  }

  /* ---- 4. lines: whose number it is, and no number for where a line happened to end ---- */
  const YEARS = Array.from({ length: 16 }, (_, i) => String(1901 + i));
  const lines = async (names: [string, string], A: number[], B: number[], title: string, measure: string, note: any) =>
    go(
      [
        file(
          "report.md",
          `# A record\n\n${title}. ${note.text}.\n\n| Year | ${names.join(" | ")} |\n|---|---|---|\n${YEARS.map((y, i) => `| ${y} | ${A[i]} | ${B[i]} |`).join("\n")}\n`,
        ),
      ],
      {
        kind: "lines",
        title,
        measure,
        across: YEARS,
        acrossName: "Year",
        rowIs: "kind",
        rowsAre: "kinds",
        rows: [
          { name: names[0], values: A.map(String) },
          { name: names[1], values: B.map(String) },
        ],
        strong: [names[0]],
        note,
      },
    );
  const bumpy = (base: number, k: number, peak?: [number, number]) =>
    YEARS.map((_, i) => (peak && peak[0] === i ? peak[1] : base + ((i * k) % 5) - 2));
  for (const [names, a, b, title, measure, text, at] of [
    [
      ["Fires", "Floods"],
      bumpy(12, 3, [6, 41]),
      bumpy(9, 2),
      "Fires in the town peaked in 1907",
      "Entries in the town diary",
      "a dry summer",
      "1907",
    ],
    [
      ["Marriages", "Bans"],
      bumpy(20, 2, [9, 58]),
      bumpy(14, 3),
      "Marriages in the chapel jumped in 1910",
      "Entries a year",
      "a new minister came",
      "1910",
    ],
    [["Ships", "Barges"], bumpy(30, 3, [5, 74]), bumpy(18, 2), "Ships in the harbour peaked in 1906", "Arrivals a year", "the pier opened", "1906"],
    [["Thefts", "Frauds"], bumpy(16, 2, [8, 49]), bumpy(11, 3), "Thefts in the court book peaked in 1909", "Cases a year", "a hard winter", "1909"],
  ] as [[string, string], number[], number[], string, string, string, string][]) {
    const g = await lines(names, a, b, title, measure, { text, on: names[0], at }),
      G = g.plain,
      peak = String(Math.max(...a));
    is(`${names[0]}: drawn as lines`, !!G, g.misses);
    if (!G) continue;
    for (const w of SIZES) {
      const t = words(G, w);
      is(`${names[0]}: the marked number says whose it is at ${w}`, new RegExp(`\\b${peak} ${names[0].toLowerCase()}\\b`).test(t), t);
      is(
        `${names[0]}: no number for where a line ended at ${w}`,
        !new RegExp(`\\b${a.at(-1)} ${names[0]}\\b`).test(t) && !new RegExp(`\\b${b.at(-1)} ${names[1]}\\b`).test(t),
        t,
      );
    }
  }
  for (const [names, a, b, title, measure, text, at] of [
    [
      ["Trams", "Carts"],
      YEARS.map((_, i) => 10 + i * 3),
      YEARS.map((_, i) => 52 - i * 2),
      "Trams ended the period well ahead of carts",
      "Counted on the bridge, a day",
      "the last year counted",
      "1916",
    ],
    [
      ["Gas", "Oil"],
      YEARS.map((_, i) => 60 - i * 3),
      YEARS.map((_, i) => 12 + i),
      "Gas lamps had almost gone by 1916",
      "Lamps in the street",
      "only a few left",
      "1916",
    ],
    [
      ["Boys", "Girls"],
      YEARS.map((_, i) => 40 + (i % 3)),
      YEARS.map((_, i) => 14 + i * 2),
      "Girls had overtaken boys by 1916",
      "Names in the school register",
      "the new wing opened",
      "1916",
    ],
    [
      ["Hens", "Geese"],
      YEARS.map((_, i) => 22 + i * 2),
      YEARS.map((_, i) => 30 - i),
      "The farm kept most hens in 1916",
      "Birds on the farm",
      "highest yet",
      "1916",
    ],
  ] as [[string, string], number[], number[], string, string, string, string][]) {
    const g = await lines(names, a, b, title, measure, { text, on: names[0], at }),
      G = g.plain;
    is(`${names[0]}: drawn as lines`, !!G, g.misses);
    if (!G) continue;
    for (const w of SIZES) {
      const t = words(G, w);
      is(`${names[0]}: a finding at the end keeps the last number at ${w}`, new RegExp(`\\b${a.at(-1)}\\b`).test(t), t);
    }
  }

  /* ---- 5. a run beyond the middle says how many went past the limit ---- */
  const readings = (n: number, base: number, step: number, over: (i: number) => number) =>
    Array.from({ length: n }, (_, i) => Math.round((base + (((i * 7) % 5) - 2) * step + over(i)) * 100) / 100);
  for (const [what, unit, v, title, past] of [
    [
      "Syrup fill",
      "g",
      readings(36, 500, 1, (i) => (i > 24 ? 12 : 0)),
      "Syrup ran over the usual fill for the last batches, kept above the middle",
      true,
    ],
    ["Kiln heat", "°C", readings(36, 980, 2, (i) => (i > 25 ? 26 : 0)), "The kiln ran hot in the last firings", true],
    ["Pump flow", "L/min", readings(34, 40, 0.4, (i) => (i > 22 ? -3 : 0)), "Pump flow kept below the middle in the last readings", true],
    ["Thread width", "mm", readings(40, 8, 0.05, (i) => (i > 28 ? 0.4 : 0)), "Threads kept above the middle at the end", true],
    ["Jam fill", "g", readings(36, 500, 1, (i) => (i > 24 ? 6 : 0)), "Jam kept above the middle at the end", false],
    ["Oven heat", "°C", readings(36, 180, 2, (i) => (i > 25 ? 11 : 0)), "The oven ran hot in the last bakes", false],
    ["Tap flow", "L/min", readings(34, 40, 0.4, (i) => (i > 22 ? -2 : 0)), "Tap flow slipped at the end", false],
    ["Wire width", "mm", readings(40, 8, 0.05, (i) => (i > 28 ? 0.25 : 0)), "Wire width drifted at the end", false],
  ] as [string, string, number[], string, boolean][]) {
    const m = await material(
        "log.csv",
        [["sample", `${what} (${unit})`], ...v.map((q, i) => [i + 1, q])],
        `# ${what}\n\nI kept a control chart of ${what.toLowerCase()} with limits at three standard deviations. ${title}.`,
      ),
      g = drawn("control", m, { title });
    is(`${what}: a control chart is drawn`, !!g);
    if (!g) continue;
    const t = words(g, 720);
    is(
      `${what}: a run is said with how many went past`,
      /in a row/.test(t) && /in a row (?:above|below) the middle, (?:all|\d+) past the (?:upper|lower) limit/.test(t) === past,
      t,
    );
  }

  /* ---- 6. a spread comes out past its dot ---- */
  const table1 = async (by: string, measure: string, rows: [string, number, number | null][], title: string) =>
    go(
      [
        file(
          "report.md",
          `# A study\n\n${title}. Five of each.\n\n| ${by} | Mean ${measure} |${rows[0]![2] === null ? "" : " SD |"}\n|---|---|${rows[0]![2] === null ? "" : "---|"}\n${rows.map(([n, v, d]) => `| ${n} | ${v} |${d === null ? "" : ` ${d} |`}`).join("\n")}\n`,
        ),
      ],
      {
        title,
        measure: `Mean ${measure}`,
        rowIs: by.toLowerCase(),
        rowsAre: `${by.toLowerCase()}s`,
        rows: rows.map(([n, v]) => ({ name: n, values: [String(v)] })),
        strong: [rows[0]![0]],
      },
    );
  /** How wide the widest dot is, the pale ring under it left out. */
  const radius = (g: Checked, w: number) =>
    Math.max(0, ...[...layout(g, w, { id: "a" }).svg.matchAll(/gx-dot gx-(?:soft|strong)"[^>]*--w:([\d.]+)px/g)].map((m) => Number(m[1])));
  const wideOf: Record<string, number> = {};
  for (const [by, measure, rows, title, narrow] of [
    [
      "Glue",
      "strength, MPa",
      [
        ["Epoxy", 48, 1.6],
        ["Wood", 41, 2],
        ["Hide", 22, 2.2],
      ],
      "Epoxy joints were the strongest",
      true,
    ],
    [
      "Loaf",
      "height, cm",
      [
        ["Rye", 9.1, 0.3],
        ["Spelt", 11.4, 0.4],
        ["White", 14.2, 0.35],
      ],
      "White loaves rose highest and rye the least",
      true,
    ],
    [
      "Bait",
      "catch, moths",
      [
        ["Sugar", 61, 2.4],
        ["Wine", 55, 2.1],
        ["Light", 38, 2.6],
      ],
      "Sugar bait caught the most moths",
      true,
    ],
    [
      "Tyre",
      "grip, N",
      [
        ["Soft", 410, 14],
        ["Medium", 366, 12],
        ["Hard", 301, 11],
      ],
      "Soft tyres gripped best",
      true,
    ],
    [
      "Fern",
      "frond, cm",
      [
        ["Shade", 48, null],
        ["Edge", 37, null],
        ["Sun", 22, null],
      ],
      "Ferns grew longest in the shade",
      false,
    ],
    [
      "Rope",
      "load, N",
      [
        ["Nylon", 340, null],
        ["Hemp", 210, null],
        ["Jute", 160, null],
      ],
      "Nylon held the most",
      false,
    ],
    [
      "Ink",
      "drying time, s",
      [
        ["Gel", 14, null],
        ["Ball", 3, null],
        ["Fountain", 21, null],
      ],
      "Gel ink took longer to dry than ball ink",
      false,
    ],
    [
      "Soil",
      "height, cm",
      [
        ["Loam", 31, null],
        ["Clay", 19, null],
        ["Sand", 12, null],
      ],
      "Beans grew tallest in loam",
      false,
    ],
  ] as [string, string, [string, number, number | null][], string, boolean][]) {
    const g = (await table1(by, measure, rows, title)).plain;
    is(`${by}: drawn`, !!g);
    if (!g) continue;
    const thin = /class="[^"]*gx-(?:wh|thin|span)/.test(layout(g, 340, { id: "a" }).svg) || /standard deviation/i.test(page(g, 340));
    is(`${by}: ${narrow ? "its spread is said" : "no spread is made up"}`, thin === narrow, page(g, 340));
    wideOf[by] = radius(g, 340);
  }
  {
    const small = ["Glue", "Loaf", "Bait", "Tyre"].map((k) => wideOf[k] ?? 0),
      full = ["Fern", "Rope", "Ink", "Soil"].map((k) => wideOf[k] ?? 0);
    is(
      "on a phone a dot with a short spread is smaller than one with none",
      small.every((v) => v > 0 && v < Math.min(...full)),
      wideOf,
    );
  }

  /* ---- 7. a change and its two averages add up as they are printed ---- */
  const twice1 = async (who: string, rows: [string, number[], number[]][], measure: string, title: string) => {
    const m1 = (v: number[]) => (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1),
      col = `${measure} (score)`;
    return go(
      [
        file(
          "report.md",
          `# A study\n\n${title}.\n\n| ${who} | Before | After |\n|---|---|---|\n${rows.map(([n, a, b]) => `| ${n} | ${m1(a)} | ${m1(b)} |`).join("\n")}\n`,
        ),
        file(
          "data.csv",
          `${who},when,${col}\n${rows.flatMap(([n, a, b]) => [...a.map((v) => `${n},Before,${v}`), ...b.map((v) => `${n},After,${v}`)]).join("\n")}\n`,
        ),
      ],
      {
        kind: "pairs",
        title,
        measure,
        rowIs: who.toLowerCase(),
        rowsAre: `${who.toLowerCase()}s`,
        across: ["Before", "After"],
        rows: rows.map(([n, a, b]) => ({ name: n, values: [m1(a), m1(b)] })),
      },
    );
  };
  const eight = (base: number, up: number) => Array.from({ length: 8 }, (_, i) => base + ((i * 3) % 5) + (i < up ? 1 : 0));
  for (const [who, rows, measure, title, apart] of [
    [
      "Choir",
      [
        ["Altos", eight(10, 0), eight(14, 2)],
        ["Basses", eight(20, 6), eight(22, 4)],
      ],
      "Pitch score",
      "Altos improved more than basses",
      true,
    ],
    [
      "Ward",
      [
        ["North", eight(9, 6), eight(15, 4)],
        ["South", eight(12, 0), eight(13, 2)],
      ],
      "Comfort score",
      "Comfort rose more on north ward than south",
      true,
    ],
    [
      "Team",
      [
        ["Reds", eight(30, 0), eight(37, 2)],
        ["Blues", eight(33, 2), eight(35, 4)],
      ],
      "Agility score",
      "Reds improved more than blues",
      true,
    ],
    [
      "School",
      [
        ["Hill", eight(11, 0), eight(17, 2)],
        ["Dale", eight(16, 6), eight(18, 0)],
      ],
      "Spelling score",
      "Hill improved more than Dale",
      true,
    ],
    [
      "Band",
      [
        ["Brass", eight(10, 0), eight(14, 0)],
        ["Reeds", eight(20, 0), eight(22, 0)],
      ],
      "Tone score",
      "Brass improved more than reeds",
      false,
    ],
    [
      "Crew",
      [
        ["Day", eight(9, 4), eight(15, 4)],
        ["Night", eight(12, 4), eight(13, 4)],
      ],
      "Rest score",
      "Rest rose more on the day crew than the night crew",
      false,
    ],
    [
      "Farm",
      [
        ["Upper", eight(30, 0), eight(37, 4)],
        ["Lower", eight(33, 0), eight(35, 4)],
      ],
      "Soil score",
      "Soil improved more at the upper farm",
      false,
    ],
    [
      "Class",
      [
        ["Ash", eight(11, 4), eight(17, 0)],
        ["Elm", eight(16, 4), eight(18, 0)],
      ],
      "Reading score",
      "Ash improved more than Elm",
      false,
    ],
  ] as [string, [string, number[], number[]][], string, string, boolean][]) {
    const g = (await twice1(who, rows, measure, title)).every;
    is(`${who}: every reading is drawn`, !!g);
    if (!g) continue;
    const t = words(g, 720),
      two = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length,
      up = rows.map(([, a, b]) => [two(a), two(b)] as const),
      off = ([a, b]: readonly [number, number]) =>
        Math.abs(Number((b - a + 1e-9).toFixed(1)) - (Number((b + 1e-9).toFixed(1)) - Number((a + 1e-9).toFixed(1)))) > 1e-6;
    if (!/\+[\d.]+/.test(t)) {
      is(`${who}: no change printed`, false, t);
      continue;
    }
    is(`${who}: the case is what it says it is`, up.some(off) === apart, up);
    for (const q of up)
      is(
        `${who}: ${off(q) ? "two averages that don't give the change back are printed a place finer" : "the averages stay as the write-up has them"}`,
        q.every((v) => new RegExp(`(?:^| )${(v + 1e-9).toFixed(off(q) ? 2 : 1).replace(".", "\\.")}(?: |$)`).test(t)),
        t,
      );
  }

  /* ---- 8. a number never lies on the line the rows are judged by ---- */
  for (const [what, rows, names, line, title] of [
    [
      "Fluency",
      [
        ["Ann's class", 58, 71],
        ["Ben's class", 47, 66],
      ],
      ["Autumn", "Summer"],
      [62, "pass mark"],
      "Ann's class passed the mark by summer",
    ],
    [
      "Recycling",
      [
        ["Oak Road", 41, 55],
        ["Mill Lane", 38, 52],
      ],
      ["2019", "2023"],
      [45, "council target"],
      "Both streets passed the council target by 2023",
    ],
    [
      "Knee bend",
      [
        ["Left", 96, 118],
        ["Right", 104, 121],
      ],
      ["Week 1", "Week 9"],
      [110, "goal"],
      "Both knees passed the goal by week 9",
    ],
    [
      "Handwash",
      [
        ["Ward A", 61, 84],
        ["Ward B", 70, 88],
      ],
      ["Before", "After"],
      [75, "standard"],
      "Both wards met the standard after training",
    ],
  ] as [string, [string, number, number][], [string, string], [number, string], string][]) {
    const g = (
      await go(
        [
          file(
            "report.md",
            `# ${what}\n\n${title}. The ${line[1]} is ${line[0]}.\n\n| | ${names.join(" | ")} |\n|---|---|---|\n${rows.map((q) => `| ${q.join(" | ")} |`).join("\n")}\n`,
          ),
        ],
        {
          kind: "pairs",
          title,
          measure: `${what} score`,
          across: names,
          rowIs: "row",
          rowsAre: "rows",
          rows: rows.map(([n, a, b]) => ({ name: n, values: [String(a), String(b)] })),
          strong: [rows[0]![0]],
          limit: { value: String(line[0]), name: line[1], on: "values" },
        },
      )
    ).plain;
    is(`${what}: drawn with its line`, g?.recipe.guide?.kind === "level", g?.recipe.guide);
    if (!g) continue;
    for (const w of SIZES) {
      const svg = layout(g, w, { id: "a" }).svg,
        gd = /class="[^"]*gx-guide[^"]*"[^>]*d="M([\d.]+) ([\d.]+)V([\d.]+)|d="M([\d.]+) ([\d.]+)V([\d.]+)"[^>]*gx-guide/.exec(svg),
        at = Number(gd?.[1] ?? gd?.[4]);
      const T = [...svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)].flatMap((m) => {
        const x = Number(/\bx="([\d.-]+)"/.exec(m[1]!)?.[1]),
          end1 = /text-anchor="end"/.test(m[1]!),
          t = clean(m[2]!),
          z = Number(/font-size="([\d.]+)"/.exec(m[1]!)?.[1] ?? 14),
          wide1 = t.length * z * 0.52;
        return /^\d+$/.test(t) && !/gx-tk/.test(m[0]) ? [{ t, a: end1 ? x - wide1 : x, b: end1 ? x : x + wide1 }] : [];
      });
      is(`${what}: no number lies on the line at ${w}`, !Number.isFinite(at) || !T.some((q) => q.a < at - 1 && q.b > at + 1), { at, T });
    }
  }
  /* Near misses: a line clear of every number moves none of them along. */
  for (const [what, rows, line] of [
    [
      "Attendance",
      [
        ["Choir", 22, 31],
        ["Band", 78, 88],
      ],
      55,
    ],
    [
      "Recall",
      [
        ["Lists", 18, 25],
        ["Faces", 71, 90],
      ],
      48,
    ],
    [
      "Sorting",
      [
        ["Glass", 82, 91],
        ["Card", 25, 33],
      ],
      58,
    ],
    [
      "Typing",
      [
        ["Left", 12, 21],
        ["Both", 66, 79],
      ],
      44,
    ],
  ] as [string, [string, number, number][], number][]) {
    const ask1 = (limit: any) =>
      go(
        [
          file(
            "report.md",
            `# ${what}\n\nBoth went up. The target is ${line}.\n\n| | Before | After |\n|---|---|---|\n${rows.map((q) => `| ${q.join(" | ")} |`).join("\n")}\n`,
          ),
        ],
        {
          kind: "pairs",
          title: `${rows[0]![0]} and ${rows[1]![0]} both went up`,
          measure: `${what} score`,
          across: ["Before", "After"],
          rowIs: "row",
          rowsAre: "rows",
          rows: rows.map(([n, a, b]) => ({ name: n, values: [String(a), String(b)] })),
          strong: [],
          limit,
        },
      );
    const one = (await ask1({ value: String(line), name: "target", on: "values" })).plain,
      none = (await ask1(null)).plain;
    if (!one || !none) {
      is(`${what}: drawn both ways`, false);
      continue;
    }
    is(`${what}: only one of the two has a line`, one.recipe.guide?.kind === "level" && !none.recipe.guide, [one.recipe.guide, none.recipe.guide]);
    for (const w of SIZES) {
      const at = (g: typeof one) =>
        [...layout(g, w, { id: "a" }).svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)]
          .flatMap((m) => (rows.some((q) => q.includes(Number(clean(m[2]!)))) ? [`${clean(m[2]!)} at ${/\bx="([\d.-]+)"/.exec(m[1]!)?.[1]}`] : []))
          .sort()
          .join(", ");
      is(`${what}: every number stands where it stood at ${w}`, at(one) === at(none) && at(one).split(",").length > 3, [at(one), at(none)]);
    }
  }
});
