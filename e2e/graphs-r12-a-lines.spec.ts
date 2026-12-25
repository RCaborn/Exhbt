import { test } from "@playwright/test";
import { afterwards } from "../lib/graphs/afterwards";
import { stepsSaid } from "../lib/graphs/steps-said";
import { go } from "./fixtures/graphs/cases/r12-a-kit";
import { is } from "./graphs";

/** Titles about a run of steps: when "after the 1740s" starts, what "fell below 2% at 3 m" means, whose half a title's half is, and how many steps a line under the picture may count. */
test("titles about a run of steps", async () => {
  /* 1. A time the title leaves out is no reason to refuse it. */
  const years = (from: number, by: number, n: number, name = (y: number) => String(y)) => Array.from({ length: n }, (_, i) => name(from + i * by));
  is("after a decade starts at the next one", afterwards(years(1880, 5, 6), "in every count after the 1880s")?.join() === "2,3,4,5");
  is("after a year leaves that year out", afterwards(years(1990, 1, 5), "after 1992")?.join() === "3,4");
  is("after a century", afterwards(["1790", "1795", "1800", "1805"], "after the 1700s")?.join() === "2,3");
  is("blocks go by the year they start in", afterwards(["1910-14", "1915-19", "1920-24"], "after the 1910s")?.join() === "2");
  is("no year after it: nothing to say", afterwards(years(1990, 1, 5), "after the war") === null);
  is("steps that are no years: nothing to say", afterwards(["Week 1", "Week 2"], "after 1992") === null);
  is("a price of 1900 pounds is no year when nothing follows after", afterwards(years(1990, 1, 5), "1992 was the best") === null);
  const COUNTS: [string, string, string, string[], [string, string[]][], string, string][] = [
    [
      "mills",
      "Working mills in the valley",
      "Census",
      ["1841", "1846", "1851", "1856", "1861", "1866"],
      [
        ["Water mills", ["40", "30", "44", "47", "52", "55"]],
        ["Windmills", ["35", "38", "36", "33", "30", "25"]],
      ],
      "Water mills stayed ahead of windmills in every census after the 1840s",
      "Windmills stayed ahead of water mills in every census after the 1840s",
    ],
    [
      "choir",
      "Singers at the festival",
      "Year",
      ["1978", "1981", "1984", "1987", "1990", "1993"],
      [
        ["Altos", ["12", "20", "15", "26", "28", "31"]],
        ["Basses", ["14", "18", "17", "19", "20", "22"]],
      ],
      "Altos stayed ahead of basses in every year after 1984",
      "Basses stayed ahead of altos in every year after 1984",
    ],
    [
      "ferries",
      "Passengers carried, thousands",
      "Year",
      ["1962", "1966", "1970", "1974", "1978", "1982"],
      [
        ["East pier", ["80", "61", "77", "90", "95", "99"]],
        ["West pier", ["70", "66", "71", "72", "69", "60"]],
      ],
      "East pier stayed ahead of West pier every time after the 1960s",
      "West pier stayed ahead of East pier every time after the 1960s",
    ],
    [
      "papers",
      "Copies sold a day, thousands",
      "Year",
      ["1922", "1926", "1931", "1936", "1941"],
      [
        ["Herald", ["20", "24", "33", "39", "41"]],
        ["Echo", ["26", "22", "28", "30", "29"]],
      ],
      "Herald stayed ahead of Echo in every year after the 1920s",
      "Echo stayed ahead of Herald in every year after the 1920s",
    ],
  ];
  for (const [name, measure, acrossName, across, rows, yes, no] of COUNTS) {
    const text = `# ${name}\n\n| ${[acrossName, ...rows.map((r) => r[0])].join(" | ")} |\n|${"---|".repeat(rows.length + 1)}\n${across.map((a, i) => `| ${[a, ...rows.map((r) => r[1][i])].join(" | ")} |`).join("\n")}\n\n${measure}, from the record office.`,
      a = await go([], text, { kind: "lines", title: yes, measure, across, acrossName, rows }),
      b = await go([], text, { kind: "lines", title: no, measure, across, acrossName, rows });
    is(`${name}: "${yes}" stands`, a.stands, a.why);
    is(`${name}: and nobody is asked about it`, !a.asks.some((q) => /ahead/.test(q)), a.asks.join(" | "));
    is(`${name}: "${no}" gives way`, !b.stands, b.why);
  }

  /* 2. "Fell below" is a crossing: it was above, it went under and stayed. The place given has to lie between the two steps it crossed between. */
  const RUNS: [string, string, string, string[], string[], string, string, string[]][] = [
    [
      "oxygen",
      "Dissolved oxygen, mg/L",
      "Depth, m",
      ["1 m", "5 m", "9 m", "13 m"],
      ["9.1", "7.4", "3.2", "1.1"],
      "4 mg/L",
      "Oxygen fell below 4 mg/L about 8 m down",
      ["Oxygen fell below 4 mg/L about 2 m down", "Oxygen stayed below 4 mg/L at every depth"],
    ],
    [
      "signal",
      "Signal strength, %",
      "Distance from the router, m",
      ["2 m", "6 m", "10 m", "14 m"],
      ["96", "71", "44", "20"],
      "50%",
      "Signal dropped below 50% about 9 m from the router",
      ["Signal dropped below 50% about 4 m from the router", "Signal stayed below 50% at every distance"],
    ],
    [
      "soup",
      "Soup temperature, °C",
      "Time since serving, minutes",
      ["0 minutes", "10 minutes", "20 minutes", "30 minutes"],
      ["82", "71", "61", "54"],
      "63 °C",
      "Soup fell below 63 °C about 18 minutes after serving",
      ["Soup fell below 63 °C about 5 minutes after serving", "Soup stayed below 63 °C all along"],
    ],
    [
      "queue",
      "Average wait, minutes",
      "Customers in the shop",
      ["5", "10", "15", "20"],
      ["1.2", "2.6", "5.8", "9.5"],
      "5 minutes",
      "Waits rose above 5 minutes as the shop filled",
      ["Waits fell below 5 minutes as the shop filled", "Waits stayed above 5 minutes all along"],
    ],
  ];
  for (const [name, measure, acrossName, across, values, limit, yes, no] of RUNS) {
    const M = measure.replace(/,.*/, ""),
      text = `# ${name}\n\n| ${acrossName} | ${measure} |\n|---|---|\n${across.map((a, i) => `| ${a} | ${values[i]} |`).join("\n")}\n\nThe level that matters is ${limit}. ${yes}.`,
      say = (title: string) =>
        go([], text, {
          kind: "lines",
          title,
          measure,
          across,
          acrossName,
          rows: [[M, values]],
          limit: { value: limit, name: "Level that matters", on: "values" },
        });
    const a = await say(yes);
    is(`${name}: "${yes}" stands`, a.stands, a.why);
    for (const t of no) {
      const b = await say(t);
      is(`${name}: "${t}" gives way`, !b.stands, b.why);
    }
  }

  /* 3. "Without the lid, heat fell; with it, it rose": the words that open a half name whose half it is. */
  const halves = (rate: [string, (k: number) => number][], step: string, value: string, who: string) => {
    const rows: (string | number)[][] = [[step, who, value]];
    for (const [name, f] of rate)
      for (let k = 1; k <= 8; k++) for (let i = 0; i < 5; i++) rows.push([k, name, Number((f(k) + (i - 2) * 0.4).toFixed(1))]);
    return rows;
  };
  const HALVES: [string, (string | number)[][], string, string, string][] = [
    [
      "compost",
      halves(
        [
          ["With turning", (k) => 20 + 3 * k],
          ["Without turning", (k) => 30 - 2 * k],
        ],
        "Week",
        "Heap temperature (°C)",
        "Heap",
      ),
      "Heap temperature",
      "Without turning, temperature fell over time; with it, it rose",
      "Without turning, temperature rose over time; with it, it fell",
    ],
    [
      "reading",
      halves(
        [
          ["With prompts", (k) => 10 + 2 * k],
          ["Without prompts", (k) => 26 - 1.5 * k],
        ],
        "Session",
        "Pages read",
        "Group",
      ),
      "Pages read",
      "Without prompts, pages read fell over the sessions; with them, they rose",
      "Without prompts, pages read rose over the sessions; with them, they fell",
    ],
    [
      "algae",
      halves(
        [
          ["With shade", (k) => 40 - 3 * k],
          ["Without shade", (k) => 15 + 4 * k],
        ],
        "Day",
        "Algae cover (%)",
        "Pond",
      ),
      "Algae cover",
      "Without shade, algae cover rose day by day; with it, cover fell",
      "Without shade, algae cover fell day by day; with it, cover rose",
    ],
    [
      "tips",
      halves(
        [
          ["With music", (k) => 5 + 1.5 * k],
          ["Without music", (k) => 18 - 1.2 * k],
        ],
        "Night",
        "Tips per table (£)",
        "Night type",
      ),
      "Tips",
      "Without music, tips per table fell over the run; with it, they rose",
      "Without music, tips per table rose over the run; with it, they fell",
    ],
  ];
  for (const [name, table, , yes, no] of HALVES) {
    const report = `# ${name}\n\nI measured both groups again and again. ${yes}.`,
      [y, by] = [String(table[0]![2]), String(table[0]![1])],
      say = (title: string) =>
        go([table], report, { kind: "lines", title, measure: y, file: { table: "T1", form: "time", x: String(table[0]![0]), y: [y], by } });
    const a = await say(yes),
      b = await say(no);
    is(`${name}: "${yes}" stands`, a.stands, a.why);
    is(`${name}: "${no}" gives way`, !b.stands, b.why);
  }

  /* 3b. "Grew three times as tall": as tall as they were, or as tall as the others. Either will do, and neither won't. */
  for (const [name, rows, yes, no] of [
    [
      "kelp",
      [
        ["Kelp", ["12", "20", "29", "36"]],
        ["Wrack", ["18", "22", "30", "34"]],
      ],
      "Kelp grew three times as tall",
      "Kelp grew five times as tall",
    ],
    [
      "fund",
      [
        ["Bake sales", ["50", "70", "85", "100"]],
        ["Raffles", ["90", "95", "99", "110"]],
      ],
      "Bake sales grew twice as large",
      "Raffles grew four times as large",
    ],
    [
      "crowd",
      [
        ["Home", ["200", "350", "500", "800"]],
        ["Away", ["300", "420", "600", "900"]],
      ],
      "Home crowds grew four times as big",
      "Away crowds grew six times as big",
    ],
    [
      "dough",
      [
        ["Rye", ["4", "6", "7", "8"]],
        ["Wheat", ["5", "9", "13", "15"]],
      ],
      "Wheat rose three times as high",
      "Rye rose three times as high",
    ],
  ] as [string, [string, string[]][], string, string][]) {
    const across = ["Week 1", "Week 2", "Week 3", "Week 4"],
      text = `# ${name}\n\n| Week | ${rows.map((r) => r[0]).join(" | ")} |\n|---|---|---|\n${across.map((a, i) => `| ${a} | ${rows.map((r) => r[1][i]).join(" | ")} |`).join("\n")}\n\nSize each week.`,
      say = (title: string) => go([], text, { kind: "lines", title, measure: "Size", across, acrossName: "Week", rows }),
      a = await say(yes),
      b = await say(no);
    is(`${name}: "${yes}" stands`, a.stands, a.why);
    is(`${name}: "${no}" gives way`, !b.stands, b.why);
  }

  /* 3c. "Grew the most" is about how far each went, so the one that began lowest can say it though it never stood highest. */
  for (const [name, rows, yes, no] of [
    [
      "seedlings",
      [
        ["Leeks", ["8", "15", "24", "33"]],
        ["Chard", ["21", "27", "33", "39"]],
      ],
      "Leeks grew the most",
      "Chard grew the most",
    ],
    [
      "clubs",
      [
        ["Judo", ["40", "36", "27", "18"]],
        ["Rowing", ["90", "88", "84", "80"]],
      ],
      "Judo fell the most",
      "Rowing fell the most",
    ],
    [
      "fares",
      [
        ["Tram", ["120", "131", "150", "172"]],
        ["Ferry", ["300", "306", "311", "320"]],
      ],
      "Tram rose the most",
      "Ferry rose the most",
    ],
    [
      "ponds",
      [
        ["North pond", ["60", "61", "63", "64"]],
        ["South pond", ["20", "31", "44", "52"]],
      ],
      "South pond gained the most",
      "North pond gained the most",
    ],
    [
      "kilns",
      [
        ["Old kiln", ["70", "64", "58", "50"]],
        ["New kiln", ["55", "54", "53", "52"]],
      ],
      "New kiln fell the least",
      "Old kiln fell the least",
    ],
  ] as [string, [string, string[]][], string, string][]) {
    const across = ["Week 1", "Week 2", "Week 3", "Week 4"],
      text = `# ${name}\n\n| Week | ${rows.map((r) => r[0]).join(" | ")} |\n|---|---|---|\n${across.map((a, i) => `| ${a} | ${rows.map((r) => r[1][i]).join(" | ")} |`).join("\n")}\n\nCounted each week.`,
      say = (title: string) => go([], text, { kind: "lines", title, measure: "Count", across, acrossName: "Week", rows }),
      a = await say(yes),
      b = await say(no);
    is(`${name}: "${yes}" stands`, a.stands, a.why);
    is(`${name}: "${no}" gives way`, !b.stands, b.why);
  }

  /* 4. The count under a picture is the count that is drawn. */
  const pic = (tested: string, x = "Soil depth", n = 9) =>
      stepsSaid({
        recipe: { x, y: ["v"], names: { [x]: x }, tested },
        data: { rows: n * 3, cols: [{ name: x, type: "number", v: Array.from({ length: n * 3 }, (_, i) => i % n) }] },
      } as never).recipe.tested,
    same = (t: string, ...o: [string?, number?]) => pic(t, ...o) === t;
  is(
    "three depths under nine: left out, and the rest stays",
    pic("Soil cores at three depths, one dry week") === "One dry week" && pic("Soil cores at three soil depths, one dry week") === "One dry week",
  );
  is("a wrong count of the foot's own steps goes", pic("Median readings at three speeds, one windy day", "Speed") === "One windy day");
  is("and nothing is left where it was all there was", pic("Readings at four doses", "Dose") === undefined);
  is("a figure is a count too", pic("Averages of 4 readings at 5 temperatures, one small oven", "Temperature") === "One small oven");
  is("week by week", pic("Medians over two weeks, one class of pupils", "Week") === "One class of pupils");
  is("the right count stays", same("Median readings at nine speeds, one windy day", "Speed"));
  is("a count of something else stays", same("Three runners, one windy day", "Speed"));
  is("a count of some of them stays", same("Two speeds were lost", "Speed"));
  is("no count at all stays", same("Every speed twice on one day", "Speed"));
});
