import { test } from "@playwright/test";
import { rates } from "../lib/graphs/recast/rates";
import { repeats } from "../lib/graphs/recast/repeats";
import { versions } from "../lib/graphs/recast/versions";
import { book, csv, file } from "./fixtures/graphs/cases/book";
import { check, type Files } from "./fixtures/graphs/cases/r12-d-kit";
import { offersOf } from "../lib/graphs/offers";
import { readAll } from "../lib/graphs/read-all";
import { withRecasts } from "../lib/graphs/recast";
import { formOf } from "../lib/graphs/forms/all";
import { figure } from "../components/graphs/draw/figure";
import { is } from "./graphs";

/** The second look at files that belong together: three sets, two units, mornings by name, rates above one, names written once at the head of a block. */
test("the second look at files that belong together", async () => {
  const wob = (n: number, by: number) => Math.sin(n * 12.9898) * by,
    one = (v: number, dp = 1) => Number(v.toFixed(dp)),
    avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length,
    /** A scale down the side and goes across it. */
    sheet = (X: number[], goes: number, f: (x: number) => number, by: number, seed: number) =>
      X.map((x, i) => [x, ...Array.from({ length: goes }, (_, j) => one(f(x) + wob(seed + i * 7 + j * 3, by)))]),
    at = (R: number[][], x: number) => avg(R.find((r) => r[0] === x)!.slice(1)).toFixed(1);

  const T = [8, 10, 12, 14, 16, 18],
    G = ["Speed (km/h)", "Trial 1", "Trial 2", "Trial 3"],
    camp = [1, 0.62, 0.86].map((k, n) => sheet(T, 3, (x) => 0.9 + Math.exp((x - 13) / 2.6) * k, 0.12, 3 + n * 40)),
    threeSheets = (last: string) =>
      book("lactate.xlsx", [
        { name: "Before", rows: [G, ...camp[0]!] },
        { name: "After", rows: [G, ...camp[1]!] },
        { name: last, rows: [G, ...camp[2]!] },
      ]),
    campSays = `# One runner and a camp\n\nI measured lactate in mmol/l before the camp, straight after it, and six weeks later. At 18 km/h it was ${at(camp[0]!, 18)} before, ${at(camp[1]!, 18)} after and ${at(camp[2]!, 18)} later. At 16 km/h it was ${at(camp[0]!, 16)} before, ${at(camp[1]!, 16)} after and ${at(camp[2]!, 16)} later.`,
    D = [1, 2, 4, 8, 16, 32, 64],
    H = ["Distance (m)", "Mon", "Tue", "Wed", "Thu"],
    road = [0, 1].map((k) => sheet(D, 4, (x) => 78 - 3.1 * Math.log2(x) - (k ? Math.min(9, 2.2 * Math.log2(x) + 1) : 0), 1.4, 9 + k * 30));

  {
    const m = await readAll([await threeSheets("Later"), file("report.md", campSays)]),
      r = versions(m),
      o = offersOf(m)[0]!,
      q = formOf(o.form)!.fromFile(
        o,
        { strong: ["After"], title: "Lactate at speed fell after the camp and rose again later", measure: "Blood lactate, mmol/l" },
        withRecasts(m),
      );
    is("three sheets are one table", r.length === 1 && r[0]!.rows.length === 54, `${r.length}, ${r[0]?.rows.length}`);
    is(
      "with a line for each, in the order they came",
      [...new Set(r[0]?.rows.map((l) => l[0]))].join() === "Before,After,Later",
      [...new Set(r[0]?.rows.map((l) => l[0]))].join(),
    );
    if ("g" in q)
      for (const w of [720, 340]) {
        const h = figure(q.g, [w]).html.replace(/<[^>]+>/g, "|");
        for (const [n, k] of [
          ["Before", 0],
          ["After", 1],
          ["Later", 2],
        ] as const)
          is(`${n}'s number stands with its name at ${w}`, h.includes(`${n} ${at(camp[k]!, 18)}`), "");
        is(`no number stands without a name at ${w}`, !/\|\s*At 18[^|]*:/.test(h), "");
      }
    else is("three lines are drawn", false, q.miss);
  }
  await check(
    "sets",
    versions,
    {
      "three sheets of one runner": {
        files: Promise.all([threeSheets("Later"), file("report.md", campSays)]),
        title: "Lactate at speed fell after the camp and rose again later",
        strong: ["After"],
        measure: "Blood lactate, mmol/l",
        form: "curve",
        has: [0, 1, 2].map((k) => Number(at(camp[k]!, 18))),
      },
      "two years, a column for each morning, the second file upside down": {
        files: [
          csv("noise_2022.csv", [H, ...road[0]!]),
          csv("noise_2024.csv", [H, ...[...road[1]!].reverse()]),
          file(
            "report.md",
            `# A hedge by a road\n\nI measured the noise in dB on four mornings in 2022 and again in 2024. At 32 m it averaged ${at(road[0]!, 32)} in 2022 and ${at(road[1]!, 32)} in 2024. At 1 m it was ${at(road[0]!, 1)} and ${at(road[1]!, 1)}.`,
          ),
        ],
        title: "The road was quieter once the hedge had grown",
        strong: ["2024"],
        measure: "Noise beside the road, dB",
        form: "curve",
        has: [Number(at(road[0]!, 32)), Number(at(road[1]!, 32))],
      },
    },
    (() => {
      const X = [0, 10, 20, 30, 40, 50, 60, 70],
        K = ["Minutes", "Run 1", "Run 2", "Run 3"],
        v = sheet(X, 3, (x) => 12.6 - x * 0.021, 0.05, 5),
        a = sheet(X, 3, (x) => 3.1 - x * 0.032, 0.05, 25),
        say = (u: string, w: string) =>
          file(
            "report.md",
            `# A lamp on a battery\n\nThe voltage fell from ${at(v, 0)}${u} to ${at(v, 70)}${u}. The current fell from ${at(a, 0)}${w} to ${at(a, 70)}${w} over the 70 minutes.`,
          ),
        P = [5, 10, 20, 40, 80, 160],
        mill = sheet(P, 2, (x) => 19 - Math.log2(x / 5) * 0.9, 0.2, 3),
        bell = sheet(P, 2, (x) => 66 - Math.log2(x / 5) * 2.5, 0.2, 43);
      return {
        "volts and amps, said over the tables": Promise.all([
          book("b.xlsx", [
            { name: "Voltage", rows: [["Readings in V"], K, ...v] },
            { name: "Current", rows: [["Readings in A"], K, ...a] },
          ]),
          say("", ""),
        ]),
        "volts and amps, said only in the write-up": Promise.all([
          book("b.xlsx", [
            { name: "Voltage", rows: [K, ...v] },
            { name: "Current", rows: [K, ...a] },
          ]),
          say(" V", " A"),
        ]),
        "two ponds in two scales of temperature": [
          csv("Mill pond.csv", [["Depth (cm)", "Temp 1 (°C)", "Temp 2 (°C)"], ...mill]),
          csv("Bell pond.csv", [["Depth (cm)", "Temp 1 (°F)", "Temp 2 (°F)"], ...bell]),
          file(
            "report.md",
            `# Two ponds\n\nAt 160 cm Mill pond was ${at(mill, 160)} °C and Bell pond ${at(bell, 160)} °F. At 5 cm Mill pond was ${at(mill, 5)} °C and Bell pond ${at(bell, 5)} °F.`,
          ),
        ] as Files,
      };
    })(),
  );

  // More gulls than hours, and the groups of very different size.
  const trips = (["Pier", "Marsh", "Dunes"] as const).flatMap((w, k) =>
      Array.from({ length: [40, 14, 7][k]! }, (_, i) => {
        const h = [1, 1.5, 2, 3, 4.5, 6][i % 6]!;
        return [w, i % 11 === 5 ? "" : Math.max(0, Math.round(h * [6.4, 3.1, 1.6][k]! * (h < 2.5 ? 1.7 : 0.85) + wob(k * 9 + i, 1.2))), h] as const;
      }),
    ),
    per = (w: string) => {
      const q = trips.filter((r) => r[0] === w && r[1] !== "");
      return (q.reduce((s, r) => s + Number(r[1]), 0) / q.reduce((s, r) => s + r[2], 0)).toFixed(1);
    };
  await check(
    "rates above one",
    rates,
    {
      "gulls an hour": {
        files: [
          csv("watches.csv", [["place", "n_gulls", "hrs_watched"], ...trips.map((r) => [...r])]),
          file(
            "report.md",
            `# Where are the gulls?\n\nAll the gulls over all the hours: ${per("Pier")} gulls an hour on the pier, ${per("Marsh")} on the marsh and ${per("Dunes")} in the dunes.`,
          ),
        ],
        title: "The pier had the most gulls for the hours watched",
        strong: ["Pier"],
        form: "boxes",
        has: [Number(per("Pier")), Number(per("Dunes"))],
      },
    },
    {
      "more of one thing than of the other, and no rate said": [
        csv("watches.csv", [["place", "n_gulls", "hrs_watched"], ...trips.map((r) => [...r])]),
        file(
          "report.md",
          `# Where are the gulls?\n\nI saw gulls in three places. The numbers were ${per("Pier")}, ${per("Marsh")} and ${per("Dunes")}.`,
        ),
      ],
    },
  );

  const P = ["None", "Zinc"],
    V = ["Bare", "Oil", "Yacht"],
    score = (i: number, j: number, k: number) =>
      Math.max(1, Math.min(5, Math.round((1 + [0, 1.7][i]! + [0, 0.5, 1.9, 0.2][j]! + wob(i * 13 + j * 5 + k, 0.6)) * 2) / 2)),
    words = (v: number) => (v % 1 ? `${Math.floor(v)} to ${Math.ceil(v)}` : v),
    cell = (i: number, j: number) => [0, 1, 2, 3].map((k) => score(i, j, k)),
    oak = P.flatMap((p, i) => V.map((v, j) => [j ? "" : p, v, ...cell(i, j).map((q, k) => (j === 1 && k === i ? "" : words(q)))])),
    wheat = ["Aral", "Boon", "Cass", "Dern", "Esk"].map((n, i) => [n, ...[3.1, 4.2, 5.4].map((b, j) => one(b + i * 0.2 + wob(i * 4 + j, 0.3)))]),
    col = (j: number) => avg(wheat.map((r) => Number(r[j]))).toFixed(1),
    row = (i: number) => avg(wheat[i]!.slice(1).map(Number)).toFixed(1);
  await check(
    "goes",
    repeats,
    {
      "a primer written once at the head of its block": {
        files: [
          csv("panels.csv", [["Primer", "Top coat", "Panel A", "Panel B", "Panel C", "Panel D"], ...oak]),
          file(
            "report.md",
            `# Paint by the sea\n\nI scored each panel from 1 = bare wood to 5 = like new, and wrote both where one fell between two scores, such as 2 to 3. Zinc under yacht varnish averaged ${avg(cell(1, 2)).toFixed(1)}, bare wood under yacht varnish ${avg(cell(0, 2)).toFixed(1)}, and bare wood alone ${avg(cell(0, 0)).toFixed(1)}.`,
          ),
        ],
        title: "Zinc primer under yacht varnish kept its paint best",
        strong: ["Zinc"],
        measure: "Paint score",
        form: "boxes",
        has: [one(avg(cell(1, 2))), one(avg(cell(0, 0)))],
      },
    },
    {
      "plots the write-up sets against each other": [
        csv("wheat.csv", [["Variety", "Plot A (t/ha)", "Plot B (t/ha)", "Plot C (t/ha)"], ...wheat]),
        file(
          "report.md",
          `# Wheat by a river\n\nPlot A is on the hill and plot C is by the river. Plot A averaged ${col(1)} t/ha, plot B ${col(2)} t/ha and plot C ${col(3)} t/ha. Aral averaged ${row(0)} t/ha and Esk ${row(4)} t/ha.`,
        ),
      ],
      "empty cells that are gaps, and not a name carried down": [
        csv("panels.csv", [
          ["Primer", "Top coat", "Panel A", "Panel B"],
          ["Zinc", "Oil", 3, 4],
          ["", "Oil", 2, 2],
          ["None", "Wax", 1, 2],
          ["", "Wax", 4, 1],
        ]),
        file("report.md", "# Paint\n\nZinc averaged 3.5 and none averaged 1.5, with two panels nobody could place at 2.0 and 2.5."),
      ],
    },
  );

  // Answers on a scale are no count, whatever two of them come to over two others. "C1" and "C2" are two rounds of an audit.
  {
    const R = Array.from({ length: 40 }, (_, i) => [i % 2 ? "Day pupils" : "Boarders", 1 + ((i * 5) % 7), 20 + ((i * 13) % 45)] as const),
      both = (w: string) => {
        const q = R.filter((r) => r[0] === w);
        return ((q.reduce((a, r) => a + r[1], 0) / q.reduce((a, r) => a + r[2], 0)) * 100).toFixed(1);
      },
      audit = [
        ["Rail at the right height", 61, 84],
        ["Bell in reach", 72, 90],
        ["Floor dry", 80, 93],
        ["Notes signed", 55, 79],
      ] as const;
    await check(
      "scales",
      rates,
      {},
      {
        "tiredness from 1 to 7 beside a score for screens": [
          csv("survey.csv", [["Who", "Tired 1to7", "Screen score"], ...R.map((r) => [...r])]),
          file("report.md", `# Tired\n\nThe rate was ${both("Boarders")}% for boarders and ${both("Day pupils")}% for day pupils.`),
        ],
      },
    );
    await check(
      "rounds",
      repeats,
      {},
      {
        "an audit done twice": [
          csv("audit.csv", [["Standard", "C1 (%)", "C2 (%)"], ...audit.map((r) => [...r])]),
          file(
            "report.md",
            `# Audit\n\nRails averaged ${((61 + 84) / 2).toFixed(1)} and bells ${((72 + 90) / 2).toFixed(1)}. The floor averaged 86.5%.`,
          ),
        ],
      },
    );
  }

  // A row for each reading: two things tried, three pots of each.
  const feeds = ["Compost", "Seaweed", "Pellets", "Nothing"],
    soils = ["Clay", "Sand", "Loam"],
    pots = feeds.flatMap((f, i) =>
      soils.flatMap((q, j) => [0, 1, 2].map((k) => [f, q, one(110 + [30, 14, 48, 0][i]! + [4, -18, 22][j]! + wob(i * 17 + j * 5 + k, 9))] as const)),
    ),
    pot = (f: string, q: string) => avg(pots.filter((r) => r[0] === f && r[1] === q).map((r) => r[2])).toFixed(1),
    potSays = `# Beans\n\nPellets on loam gave ${pot("Pellets", "Loam")} g a pot, compost on loam ${pot("Compost", "Loam")} g and nothing on sand ${pot("Nothing", "Sand")} g.`,
    long = [["Feed", "Soil", "Yield (g)"], ...pots.map((r) => [...r])];
  await check(
    "a row for each",
    repeats,
    {
      "pot, by feed and soil": {
        files: [csv("yield.csv", long), file("report.md", potSays)],
        title: "Pellets on loam gave the most beans",
        strong: ["Pellets", "Loam"],
        measure: "Beans from each pot, g",
        form: "boxes",
        has: [Number(pot("Pellets", "Loam")), Number(pot("Nothing", "Sand"))],
      },
    },
    {
      "averages that are of each feed alone": [
        csv("yield.csv", long),
        file(
          "report.md",
          `# Beans\n\nPellets gave ${avg(pots.filter((r) => r[0] === "Pellets").map((r) => r[2])).toFixed(1)} g a pot and nothing ${avg(pots.filter((r) => r[0] === "Nothing").map((r) => r[2])).toFixed(1)} g.`,
        ),
      ],
      "one pot of each": [csv("yield.csv", [long[0]!, ...long.slice(1).filter((_, i) => i % 3 === 0)]), file("report.md", potSays)],
    },
  );
  {
    const m = await readAll([csv("yield.csv", long), file("report.md", potSays)]);
    is(
      "as many pots everywhere is no picture",
      !offersOf(m).some((o) => o.form === "grid"),
      offersOf(m)
        .map((o) => o.says)
        .join("; "),
    );
  }

  // Two groups of different plants, a file for each.
  const bean = (k: number) =>
      Array.from({ length: k ? 14 : 11 }, (_, i) => [i + 1, one(22 + k * 5 + wob(i + k * 20, 4)), one(4 + wob(i * 3 + k, 0.8))]),
    [plain, fed] = [bean(0), bean(1)],
    tall = (R: number[][]) => avg(R.map((r) => r[1]!)).toFixed(1),
    beans = (first: string, second: string, says: string) => [
      csv(first, [["Plant", "Height (cm)", "Leaf (cm)"], ...plain]),
      csv(second, [["Plant", "Height (cm)", "Leaf (cm)"], ...fed]),
      file("report.md", `# Beans\n\n${says}`),
    ];
  await check(
    "two groups",
    versions,
    {
      "control and treated, eleven and fourteen": {
        files: beans(
          "control.csv",
          "treated.csv",
          `Eleven beans were a control and fourteen others were treated with seaweed. The control plants averaged ${tall(plain)} cm and the treated plants ${tall(fed)} cm.`,
        ),
        title: "Beans fed with seaweed grew taller",
        measure: "Height, cm",
        form: "boxes",
        has: [Number(tall(plain)), Number(tall(fed))],
      },
    },
    {
      "the same plants before and after": beans(
        "before.csv",
        "after.csv",
        `The plants averaged ${tall(plain)} cm before the feed and ${tall(fed)} cm after it.`,
      ),
      "two classes whose write-up is about where each child started": [
        csv("Class A.csv", [
          ["Child", "Autumn", "Spring", "Gain", "Started"],
          ...plain.map((r, i) => [r[0]!, 12 + (i % 9), 12 + (i % 9) + Math.round(r[2]!), r[1]!, i % 2 ? "low" : "high"]),
        ]),
        csv("Class B.csv", [
          ["Child", "Autumn", "Spring", "Gain", "Started"],
          ...fed.map((r, i) => [r[0]!, 12 + (i % 9), 12 + (i % 9) + Math.round(r[2]!), r[1]!, i % 2 ? "low" : "high"]),
        ]),
        file("report.md", `# Reading\n\nThe low starters gained most. Class A gained ${tall(plain)} and class B ${tall(fed)}.`),
      ],
      "a control whose average is nowhere": beans(
        "control.csv",
        "treated.csv",
        `The treated plants averaged ${tall(fed)} cm. The control plants were shorter.`,
      ),
    },
  );
  {
    const mk = (k: number) =>
        ["Lathe", "Mill", "Press", "Saw"].flatMap((q, i) =>
          Array.from({ length: 5 + i - (k && i % 2) }, (_, j) => [
            q,
            one([91, 84, 96, 88][i]! - k * [2, 7, 1, 6][i]! + wob(i * 9 + j + k * 31, 1.6)),
          ]),
        ),
      [bareOnes, kept] = [mk(0), mk(1)],
      q = (R: (string | number)[][], w: string) => avg(R.filter((r) => r[0] === w).map((r) => Number(r[1]))).toFixed(1),
      m = await readAll([
        await book("noise.xlsx", [
          { name: "Guard", rows: [["Machine", "Noise (dB)"], ...kept] },
          { name: "No guard", rows: [["Machine", "Noise (dB)"], ...bareOnes] },
        ]),
        file(
          "report.md",
          `# Do guards help?\n\nThe mill averaged ${q(bareOnes, "Mill")} dB with no guard and ${q(kept, "Mill")} dB with the guard. The saw went from ${q(bareOnes, "Saw")} dB to ${q(kept, "Saw")} dB.`,
        ),
      ]),
      r = versions(m)[0];
    is(
      "no guard comes first, and each is called by its own name",
      [...new Set(r?.rows.map((l) => l[1]))].join() === "No guard,Guard",
      [...new Set(r?.rows.map((l) => l[1]))].join(),
    );
  }
});
