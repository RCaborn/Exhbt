/**
 * The sceptic's own projects: 8 small tables, 4 wide ones, 4 surveys, 4 raw logs and 4 write-ups with no file,
 * on subjects none of the known samples or round three's cases use. Every number in a write-up is worked out from the rows beside it.
 */
import type { Case } from "./cases3";
type Cell = string | number;
const csv = (rows: Cell[][]) =>
  rows.map((r) => r.map((c) => (/[",]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(",")).join("\n") + "\n";
const md = (rows: Cell[][]) => rows.map((r, i) => `| ${r.join(" | ")} |${i ? "" : `\n|${r.map(() => "---").join("|")}|`}`).join("\n");
const dice = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const bell = (d: () => number) => d() + d() + d() - 1.5,
  mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const middle = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b),
    k = (s.length - 1) / 2;
  return (s[Math.floor(k)]! + s[Math.ceil(k)]!) / 2;
};
const mix = <T,>(l: T[], d: () => number) => {
  const a = l.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(d() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};
const one = (id: string, what: string, name: string, rows: Cell[][], report: string): Case => ({
  id,
  what,
  files: [
    { name, text: csv(rows) },
    { name: "report.md", text: report },
  ],
});

const small: Case[] = [
  one(
    "a1",
    "four things, one number each",
    "candles.csv",
    [
      ["Wax", "Burn time (hours)"],
      ["Paraffin", 38],
      ["Soy", 52],
      ["Rapeseed", 47],
      ["Beeswax", 61],
    ],
    "# Which wax burns longest?\n\n## Summary\n\nBeeswax burned for 61 hours, 23 hours longer than paraffin at 38.\n\n## Method\n\nOne 200 g candle of each wax in the same tin, burned four hours a day in a still room.\n\n## Results\n\nSoy came second at 52 hours.\n",
  ),
  one(
    "a2",
    "named nights in order, with a break-even line",
    "nights.csv",
    [
      ["Night", "Tickets sold"],
      ["Tuesday", 64],
      ["Wednesday", 71],
      ["Thursday", 88],
      ["Friday", 131],
      ["Saturday", 148],
    ],
    "# Did the student play pay for itself?\n\n## Summary\n\nWe needed to sell 90 tickets a night to break even. Only Friday and Saturday passed that, with 131 and 148 tickets.\n\n## Method\n\nTickets scanned at the door for the five nights of the run.\n",
  ),
  one(
    "a3",
    "last year and this year, one goes down",
    "galleries.csv",
    [
      ["Gallery", "Visits 2023", "Visits 2024"],
      ["Coins", 2140, 2310],
      ["Egypt", 8650, 11930],
      ["Local history", 3920, 4480],
      ["Textiles", 1875, 1690],
      ["Natural world", 7240, 7905],
    ],
    "# Moving the entrance\n\n## Summary\n\nVisits rose in 4 of the 5 galleries after the entrance moved in January 2024. Egypt gained most, up 3,280 visits. Textiles lost 185.\n\n## Method\n\nDoor counters in each gallery, whole years.\n",
  ),
  one(
    "a4",
    "a reading every five minutes, falling past a level",
    "tea.csv",
    [
      ["Time (min)", "Temperature (°C)"],
      [0, 88],
      [5, 75],
      [10, 65.5],
      [15, 58],
      [20, 52],
      [25, 47.5],
      [30, 44],
    ],
    "# When is tea ready to drink?\n\n## Summary\n\nThe mug cooled below 60 °C after 15 minutes, when it read 58 °C.\n\n## Method\n\nOne 300 ml mug, no milk, a probe in the middle, room at 20 °C.\n\n## Results\n\nIt lost 13 °C in the first five minutes and 3.5 °C in the last five.\n",
  ),
  one(
    "a5",
    "two numbers a row, a stated gradient",
    "bridge.csv",
    [
      ["Sheets of paper", "Load held (g)"],
      [1, 95],
      [2, 230],
      [3, 340],
      [4, 470],
      [5, 585],
    ],
    "# How much does each sheet add?\n\n## Results\n\nEvery extra sheet let the bridge hold 122 g more. Five sheets held 585 g.\n\n## Method\n\nPaper folded into a fan over a 20 cm gap, with coins added until it fell.\n",
  ),
  one(
    "a6",
    "three rows in percent",
    "apps.csv",
    [
      ["App", "Sentences right (%)"],
      ["App A", 71],
      ["App B", 84],
      ["App C", 66],
    ],
    "# Which app translates Welsh best?\n\n## Conclusion\n\nApp B got 84% of the sentences right, ahead of App A on 71% and App C on 66%.\n\n## Method\n\n100 sentences from road signs and school letters, marked by a fluent speaker who didn't know which app wrote which.\n",
  ),
  one(
    "a7",
    "nine years, a fall in percent",
    "loans.csv",
    [
      ["Year", "Loans (thousands)"],
      [2014, 212],
      [2015, 204],
      [2016, 197],
      [2017, 181],
      [2018, 176],
      [2019, 168],
      [2020, 61],
      [2021, 98],
      [2022, 125],
    ],
    "# The branch library in nine years\n\n## Summary\n\nLoans fell by 41% between 2014 and 2022, from 212 to 125 thousand. The lowest year was 2020, at 61 thousand, when the branch was shut for five months.\n\n## Method\n\nYearly totals from the council's own reports.\n",
  ),
  one(
    "a8",
    "gains and losses",
    "funds.csv",
    [
      ["Fund", "Return in 2022 (%)"],
      ["Energy", 28.1],
      ["Gold", 0.4],
      ["UK shares", -3.2],
      ["World shares", -11.8],
      ["Bonds", -16.5],
      ["Property", -22.4],
    ],
    "# What held up in 2022?\n\n## Summary\n\nOnly energy made real money, returning 28.1%. Property lost the most, 22.4%. Four of the six funds lost money.\n\n## Method\n\nOne low-cost fund for each kind of asset, price change with income added back.\n",
  ),
];

const wide: Case[] = [
  one(
    "b1",
    "a column for each lap",
    "laps.csv",
    [
      ["Swimmer", "Lap 1 (s)", "Lap 2 (s)", "Lap 3 (s)", "Lap 4 (s)", "Lap 5 (s)", "Lap 6 (s)"],
      ["Ada", 31.2, 32.0, 32.4, 32.9, 33.1, 32.2],
      ["Bryn", 29.4, 31.1, 33.0, 34.8, 36.2, 36.9],
      ["Cal", 32.8, 33.1, 33.0, 33.2, 33.1, 32.7],
      ["Dee", 30.9, 32.2, 33.4, 34.0, 34.3, 33.8],
    ],
    "# Who paces best?\n\n## Conclusion\n\nBryn went off fastest, at 29.4 s for lap 1, and faded most, to 36.9 s by lap 6. Cal held the steadiest pace.\n\n## Method\n\nFour club swimmers, 300 m freestyle, split times from video.\n",
  ),
  one(
    "b2",
    "years that aren't evenly spaced",
    "renewables.csv",
    [
      ["Country", "2005", "2010", "2015", "2020", "2022"],
      ["Norland", 41, 46, 52, 61, 66],
      ["Estrea", 9, 14, 27, 43, 51],
      ["Vale", 18, 19, 22, 25, 27],
      ["Sorrin", 5, 7, 12, 19, 24],
    ],
    "# Who changed fastest?\n\n## Summary\n\nEstrea's share of power from renewables grew most, from 9% in 2005 to 51% in 2022. Norland still had the highest share, 66%.\n\n## Method\n\nShare of electricity from renewables, %, from each country's energy statistics.\n",
  ),
  one(
    "b3",
    "a column for each term",
    "attendance.csv",
    [
      ["Class", "Autumn 2023", "Spring 2024", "Summer 2024"],
      ["7A", 94.1, 92.0, 93.2],
      ["7B", 91.5, 88.2, 86.9],
      ["7C", 95.0, 93.8, 94.4],
      ["7D", 90.2, 90.8, 93.1],
      ["7E", 92.7, 90.1, 90.6],
    ],
    "# Which class needs help with attendance?\n\n## Summary\n\n7B's attendance fell from 91.5% in autumn to 86.9% in summer, the only class to drop in both terms. 7D gained 2.9 points over the year.\n\n## Method\n\nHalf-day marks from the register, as a percentage of sessions open.\n",
  ),
  one(
    "b4",
    "a column for each day of the week",
    "stalls.csv",
    [
      ["Stall", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
      ["Bakery", 120, 118, 131, 140, 189, 262],
      ["Cheese", 41, 38, 45, 52, 88, 143],
      ["Fish", 35, 60, 62, 71, 154, 118],
      ["Flowers", 28, 25, 33, 40, 96, 131],
    ],
    "# When should the market open late?\n\n## Conclusion\n\nSaturday was the busiest day for every stall except fish, which sold most on Friday, 154 customers against 118.\n\n## Method\n\nCustomers served at each stall on each day, counted from till rolls for one week in March.\n",
  ),
];

const surveys: Case[] = (() => {
  const d = dice(101),
    spread = (l: [string, string, number][], tag = "") =>
      mix(
        l.flatMap(([a, b, n]) => Array.from({ length: n }, (): Cell[] => [a, b])),
        d,
      ).map((r, i) => [`${tag}${i + 1}`, ...r]);
  const cook = spread([
    ["Vegan", "Most days", 9],
    ["Vegan", "Once or twice a week", 2],
    ["Vegan", "Hardly ever", 1],
    ["Vegetarian", "Most days", 12],
    ["Vegetarian", "Once or twice a week", 5],
    ["Vegetarian", "Hardly ever", 3],
    ["Pescatarian", "Most days", 4],
    ["Pescatarian", "Once or twice a week", 3],
    ["Pescatarian", "Hardly ever", 2],
    ["Eat meat", "Most days", 14],
    ["Eat meat", "Once or twice a week", 21],
    ["Eat meat", "Hardly ever", 18],
  ]);
  const says = ["Strongly agree", "Agree", "Neither agree nor disagree", "Disagree", "Strongly disagree"],
    lect = spread(
      [
        ["First year", 9, 17, 6, 8, 2],
        ["Second year", 5, 13, 9, 10, 4],
        ["Final year", 2, 9, 7, 14, 8],
      ].flatMap(([y, ...n]) => (n as number[]).map((k, i): [string, string, number] => [y as string, says[i]!, k])),
    );
  const e = dice(103),
    nerves = Array.from({ length: 64 }, (_, i): Cell[] => {
      const first = i % 2 === 0;
      return [i + 1, first ? "Presented first" : "Watched first", Math.max(1, Math.min(7, Math.round((first ? 5.1 : 3.9) + bell(e) * 2.2)))];
    }),
    of = (g: string) => mean(nerves.filter((r) => r[1] === g).map((r) => r[2] as number)).toFixed(1);
  const tools = ["Past papers", "YouTube", "Flash cards", "Study group"],
    h = dice(107),
    ways = Array.from({ length: 70 }, (_, i): Cell[] => {
      const t = tools.filter((_, k) => h() < [0.72, 0.5, 0.36, 0.2][k]!);
      return [i + 1, h() < 0.5 ? "Year 12" : "Year 13", (t.length ? t : ["Past papers"]).join("; ")];
    }),
    used = (t: string) => ways.filter((r) => String(r[2]).includes(t)).length,
    pct = (t: string) => Math.round((100 * used(t)) / 70);
  return [
    one(
      "c1",
      "answers joined on one side, a frequency on the other",
      "food-form.csv",
      [["Reply", "Which best describes your diet?", "How often do you cook from scratch?"], ...cook],
      "# Who cooks?\n\n## Summary\n\nOf the vegans and vegetarians, 66% cook from scratch most days. Among people who eat meat it is 26%.\n\n## Method\n\nA form on the halls noticeboard, 94 replies.\n",
    ),
    one(
      "c2",
      "an agree scale by three year groups",
      "lectures.csv",
      [["No.", "Year of study", "Recorded lectures are as good as live ones"], ...lect],
      "# Do we still need live lectures?\n\n## Results\n\n62% of first years agree or strongly agree that recorded lectures are as good as live ones. Only 28% of final years do.\n\n## Method\n\nPaper forms at the end of a lecture in each year, 123 in all.\n",
    ),
    one(
      "c3",
      "a score from 1 to 7 by two groups",
      "nerves.csv",
      [["Person", "Order", "How nervous were you? (1-7)"], ...nerves],
      `# Is it worse to go first?\n\n## Summary\n\nStudents who presented first scored their nerves at ${of("Presented first")} out of 7 on average. Those who watched others first scored ${of("Watched first")}.\n\n## Method\n\n64 students, order set by a coin, asked straight after they presented.\n`,
    ),
    one(
      "c4",
      "tick all that apply, in one cell",
      "revision.csv",
      [["ID", "Year group", "What do you use to revise? (tick all that apply)"], ...ways],
      `# How do sixth formers revise?\n\n## Summary\n\n${pct("Past papers")}% of the 70 students use past papers and ${pct("YouTube")}% use YouTube. Only ${pct("Study group")}% revise in a study group.\n\n## Method\n\nA form sent to two year groups, any number of ticks.\n`,
    ),
  ];
})();

const logs: Case[] = (() => {
  const d = dice(211),
    rides = Array.from({ length: 640 }, (_, i): Cell[] => {
      const m = d() < 0.6,
        t = Math.exp((m ? 2.4 : 3.15) + bell(d) * 0.75),
        at = new Date(Date.UTC(2024, 5, 3, 6) + i * 1.9e6);
      return [i + 1, at.toISOString().slice(0, 16).replace("T", " "), m ? "Member" : "Day pass", t.toFixed(1)];
    }),
    ride = (g: string) => middle(rides.filter((r) => r[2] === g).map((r) => Number(r[3]))).toFixed(1);
  const e = dice(223),
    glass = Array.from({ length: 28 * 24 }, (_, i): Cell[] => {
      const day = Math.floor(i / 24),
        hour = i % 24,
        at = new Date(Date.UTC(2024, 6, 1) + i * 36e5),
        peak = day < 14 ? 36.5 : 30.5;
      return [
        at.toISOString().slice(0, 16).replace("T", " "),
        (16 + (peak - 16) * Math.max(0, Math.sin((Math.PI * (hour - 5)) / 15)) + bell(e) * 1.6).toFixed(1),
        day < 14 ? "Shut" : "Open",
      ];
    }),
    top = (w: string) => Math.max(...glass.filter((r) => r[2] === w).map((r) => Number(r[1]))).toFixed(1);
  const f = dice(227),
    tickets = Array.from({ length: 412 }, (_, i): Cell[] => {
      const g = f() < 0.45 ? "Phone" : "Email",
        t = Math.exp((g === "Phone" ? 1.9 : 3.1) + bell(f) * 1.5);
      return [`T-${1000 + i}`, g, t.toFixed(1), t <= 24 ? "Yes" : "No"];
    }),
    quick = (g: string) => {
      const q = tickets.filter((r) => r[1] === g);
      return Math.round((100 * q.filter((r) => r[3] === "Yes").length) / q.length);
    };
  const g = dice(229),
    plays = Array.from({ length: 520 }, (_, i): Cell[] => {
      const hint = i % 2 === 1;
      return [
        i + 1,
        hint ? "Hint shown" : "No hint",
        1 + Math.floor(-Math.log(1 - g() * 0.98) * (hint ? 2.2 : 3.6)),
        g() < (hint ? 0.63 : 0.42) ? "finished" : "gave up",
      ];
    }),
    won = (w: string) => {
      const q = plays.filter((r) => r[1] === w);
      return `${q.filter((r) => r[3] === "finished").length} of ${q.length}`;
    },
    wonPct = (w: string) => {
      const q = plays.filter((r) => r[1] === w);
      return Math.round((100 * q.filter((r) => r[3] === "finished").length) / q.length);
    };
  return [
    one(
      "d1",
      "a row a ride, two kinds of rider",
      "rides.csv",
      [["Ride", "Started", "Rider", "Minutes"], ...rides],
      `# Who takes the long rides?\n\n## Summary\n\nHalf of the day pass rides lasted more than ${ride("Day pass")} minutes. For members the middle ride was ${ride("Member")} minutes.\n\n## Method\n\n640 rides from one docking station in June 2024.\n`,
    ),
    one(
      "d2",
      "an hourly reading before and after a change",
      "greenhouse.csv",
      [["Time", "Temperature (°C)", "Roof vent"], ...glass],
      `# Does opening the roof vent help?\n\n## Summary\n\nWith the vent shut the greenhouse reached ${top("Shut")} °C. In the two weeks after we opened it on 15 July it never passed ${top("Open")} °C.\n\n## Method\n\nOne sensor at bench height, a reading every hour from 1 to 28 July 2024.\n`,
    ),
    one(
      "d3",
      "a yes or no worked out for each row",
      "tickets.csv",
      [["Ticket", "Came in by", "Hours to answer", "Within 24 hours"], ...tickets],
      `# Who waits longest for the help desk?\n\n## Conclusion\n\n${quick("Phone")}% of phone tickets were answered within 24 hours, against ${quick("Email")}% of email tickets.\n\n## Method\n\nEvery ticket the desk closed in October, 412 of them.\n`,
    ),
    one(
      "d4",
      "a trial of two versions",
      "plays.csv",
      [["Play", "Version", "Tries", "Outcome"], ...plays],
      `# Does a hint keep people playing?\n\n## Results\n\n${won("Hint shown")} players who saw the hint finished the level (${wonPct("Hint shown")}%). Without it ${won("No hint")} did (${wonPct("No hint")}%).\n\n## Method\n\nEach new player was put in one version in turn for a week.\n`,
    ),
  ];
})();

const words: Case[] = [
  {
    id: "e1",
    what: "counts of people in the prose",
    files: [
      {
        name: "report.md",
        text: "# Why do teachers leave?\n\n## Summary\n\nI interviewed 15 teachers who had left in the last two years. 12 of the 15 said workload was the main reason. 4 of the 15 named pay, and 7 of the 15 mentioned behaviour.\n\n## Method\n\nHalf-hour calls, notes coded twice, a week apart.\n",
      },
    ],
  },
  {
    id: "e2",
    what: "a story told in dates",
    files: [
      {
        name: "report.md",
        text: "# How the canal was saved\n\n## Introduction\n\nThe canal opened on 4 May 1801 and carried coal for a century. The railway took the trade after 1850, and the last working boat passed on 11 November 1947.\n\n## The campaign\n\nThe county voted to fill it in on 3 March 1961. A public meeting on 22 June 1961 filled the town hall. Volunteers cleared the first lock on 14 April 1962, and the county dropped its plan on 9 October 1962. The first boats came back on 30 May 1964.\n\n## Conclusion\n\nAfter sixty years of slow decline, it took only three years from the vote to save it.\n",
      },
    ],
  },
  {
    id: "e3",
    what: "two measured rates with their errors",
    files: [
      {
        name: "report.md",
        text: "# Does copper slow the enzyme?\n\n## Results\n\nThe enzyme worked at 5.9 ± 0.4 µmol/min without copper and at 3.2 ± 0.3 µmol/min with it.\n\n## Method\n\nFive repeats each at 37 °C, pH 7.4.\n\n## Conclusion\n\nCopper cut the rate by nearly half.\n",
      },
    ],
  },
  {
    id: "e4",
    what: "a table in the write-up, last year and this",
    files: [
      {
        name: "report.md",
        text: `# Rents near campus\n\n## Summary\n\nRents rose in all five areas in a year. Millbank went up most, by £95 a month.\n\n## Method\n\nThe middle asking price of one-bed flats on two websites, in the first week of September each year.\n\n## Results\n\n${md(
          [
            ["Area", "Rent 2023 (£)", "Rent 2024 (£)"],
            ["Millbank", 710, 805],
            ["Old Town", 845, 890],
            ["Quayside", 920, 965],
            ["Northgate", 640, 700],
            ["Station Road", 735, 790],
          ],
        )}\n\nThe dearest area is still Quayside.\n`,
      },
    ],
  },
];
export const CASES4: Case[] = [...small, ...wide, ...surveys, ...logs, ...words];
