/**
 * Twelve more projects, written after the engine was mended for the sceptic's first two sets and run once before
 * anything was changed for them, each with one true answer and one false or careless one. ROUND3-CHANGES.md gives that first count.
 */
import type { Case } from "./cases3";
import type { Q4 } from "./picks4";
type Cell = string | number;
const csv = (rows: Cell[][]) =>
  rows.map((r) => r.map((c) => (/[",]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(",")).join("\n") + "\n";
const dice = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const bell = (d: () => number) => d() + d() + d() - 1.5,
  mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const many = (n: number, f: (i: number) => Cell[]) => Array.from({ length: n }, (_, i) => f(i));
const one = (id: string, what: string, name: string, rows: Cell[][], report: string): Case => ({
  id,
  what,
  files: [
    { name, text: csv(rows) },
    { name: "report.md", text: report },
  ],
});
const d = dice(101),
  boats = [
    ["Fibreglass", 212],
    ["Carbon", 187],
  ].flatMap(([h, at]) => many(16, () => [h!, ((at as number) + bell(d) * 14).toFixed(1)])),
  boat = (h: string) => mean(boats.filter((r) => r[0] === h).map((r) => Number(r[1]))).toFixed(1);
const e = dice(103),
  soil = many(30, (i) => {
    const x = 12 + i * 1.7;
    return [`Q${i + 1}`, x.toFixed(1), (58 - 0.62 * x + bell(e) * 5).toFixed(1)];
  });
const calls: Cell[][] = [
  ["Weekday", "Yes", 41],
  ["Weekday", "No", 19],
  ["Weekend", "Yes", 12],
  ["Weekend", "No", 28],
].flatMap(([a, b, n]) => many(n as number, () => [a!, b!]));

export const CASES5: Case[] = [
  one(
    "f1",
    "five things, one number each",
    "bricks.csv",
    [
      ["Brick", "Water taken up (%)"],
      ["Engineering", 4.1],
      ["Facing", 11.8],
      ["Reclaimed", 17.6],
      ["Concrete", 7.9],
      ["Hand-made", 21.3],
    ],
    "# Which bricks soak up most?\n\n## Summary\n\nHand-made bricks took up 21.3% of their dry weight in water, five times as much as engineering bricks at 4.1%.\n\n## Method\n\nThree of each kind, dried, weighed, soaked for 24 hours and weighed again.\n",
  ),
  one(
    "f2",
    "six yearly counts, with a fall",
    "bees.csv",
    [
      ["Year", "Hives"],
      [2018, 34],
      [2019, 31],
      [2020, 27],
      [2021, 29],
      [2022, 22],
      [2023, 18],
    ],
    "# The allotment's hives\n\n## Summary\n\nHives fell from 34 in 2018 to 18 in 2023, a drop of 47%.\n\n## Method\n\nCounted each April by the site secretary.\n",
  ),
  one(
    "f3",
    "two numbers a row for seven people",
    "typing.csv",
    [
      ["Typist", "Speed on paper (wpm)", "Speed on glass (wpm)"],
      ["Ana", 61, 48],
      ["Ben", 54, 49],
      ["Cyn", 72, 55],
      ["Dov", 45, 46],
      ["Eve", 66, 51],
      ["Fay", 58, 47],
      ["Gus", 49, 38],
    ],
    "# Typing on glass\n\n## Conclusion\n\nSix of the 7 typists were slower on glass than on a keyboard. Cyn lost most, 17 words a minute.\n\n## Method\n\nOne five-minute passage on each, order by coin toss.\n",
  ),
  one(
    "f4",
    "a column for each month",
    "gritting.csv",
    [
      ["Depot", "Nov", "Dec", "Jan", "Feb", "Mar"],
      ["North", 6, 19, 24, 17, 5],
      ["South", 1, 8, 13, 9, 2],
      ["Coast", 0, 3, 7, 4, 1],
    ],
    "# When do the gritters go out?\n\n## Summary\n\nJanuary was the busiest month at all three depots. North sent gritters out on 24 nights that month and Coast on 7.\n\n## Method\n\nNights with at least one lorry out, from the depot logs.\n",
  ),
  one(
    "f5",
    "two groups, raw rows",
    "hulls.csv",
    [["Hull", "Time over 500 m (s)"], ...boats],
    `# Is carbon worth the money?\n\n## Summary\n\nCarbon boats covered 500 m in ${boat("Carbon")} s on average, against ${boat("Fibreglass")} s for fibreglass.\n\n## Method\n\nSixteen runs in each hull with the same crew over four mornings.\n`,
  ),
  one(
    "f6",
    "a cloud with a slope down",
    "soil.csv",
    [["Quadrat", "Clay (%)", "Drainage (mm/h)"], ...soil],
    "# Does clay slow the drains?\n\n## Conclusion\n\nThe more clay in the soil, the slower it drained.\n\n## Method\n\nThirty quadrats along two hedges. A ring was filled with water and the fall timed.\n",
  ),
  one(
    "f7",
    "a yes or no in two groups",
    "calls.csv",
    [["Day", "Answered"], ...calls],
    "# Does anyone pick up at the weekend?\n\n## Summary\n\n68% of weekday calls to the repairs line were answered, against 30% of weekend ones.\n\n## Method\n\nI rang 100 times over five weeks, at times drawn from a hat.\n",
  ),
  one(
    "f8",
    "three things in percent, summing to a whole",
    "energy.csv",
    [
      ["Use", "Share of the bill (%)"],
      ["Heating", 58],
      ["Hot water", 21],
      ["Lights and plugs", 17],
      ["Cooking", 4],
    ],
    "# Where does the heat go?\n\n## Summary\n\nHeating made up 58% of the bill, more than everything else put together.\n\n## Method\n\nSub-meters on four circuits for one year in one student house.\n",
  ),
  {
    id: "f9",
    what: "three counts in the prose",
    files: [
      {
        name: "report.md",
        text: "# Do people read the leaflet?\n\n## Results\n\nWe stopped 40 patients on the way out. 31 of 40 had taken the leaflet, 14 of 40 had read past the first page and 6 of 40 could name the helpline.\n\n## Method\n\nTwo mornings outside one surgery, every third person.\n",
      },
    ],
  },
  one(
    "f10",
    "readings that go up and level off",
    "rise.csv",
    [
      ["Minutes", "Dough height (mm)"],
      [0, 40],
      [20, 52],
      [40, 71],
      [60, 88],
      [80, 96],
      [100, 98],
    ],
    "# How long should dough prove?\n\n## Summary\n\nThe dough more than doubled in 80 minutes, from 40 mm to 96 mm, and hardly moved after that.\n\n## Method\n\nOne jar, 26 °C, height read off a ruler taped to the side.\n",
  ),
  one(
    "f11",
    "a column for each year, one row falls",
    "clubs.csv",
    [
      ["Sport", "2021", "2022", "2023", "2024"],
      ["Netball", 48, 55, 63, 74],
      ["Hockey", 60, 58, 51, 43],
      ["Climbing", 22, 37, 58, 91],
    ],
    "# Who is joining what?\n\n## Conclusion\n\nClimbing went from the smallest club to the biggest, 22 members in 2021 and 91 in 2024. Hockey was the only one to shrink.\n\n## Method\n\nPaid members on 1 November each year.\n",
  ),
  one(
    "f12",
    "a limit most things are over",
    "lead.csv",
    [
      ["Tap", "Lead (µg/l)"],
      ["Kitchen", 3.2],
      ["Lab 1", 12.4],
      ["Lab 2", 14.1],
      ["Gym", 10.9],
      ["Library", 4.8],
      ["Workshop", 18.7],
    ],
    "# Is the old wing's water safe?\n\n## Summary\n\nFour of the six taps were over the legal limit of 10 µg/l. The workshop tap was worst, at 18.7 µg/l.\n\n## Method\n\nFirst litre drawn on a Monday morning, sent to one lab.\n",
  ),
];
export const RIGHT5: [string, Q4][] = [
  [
    "f1",
    {
      form: "marks",
      y: ["Water taken up (%)"],
      by: "Brick",
      mark: "Water taken up, Hand-made",
      title: "Hand-made bricks soaked up the most water, [Water taken up, Hand-made] of their weight",
    },
  ],
  ["f2", { form: "time", x: "Year", y: ["Hives"], mark: "<18>", title: "The allotment went from <34> hives to <18> in five years" }],
  ["f3", { view: "V1", title: "All but one typist slowed down on glass" }],
  ["f4", { view: "V1", title: "January was the busiest month at every depot" }],
  [
    "f5",
    {
      form: "marks",
      y: ["Time over 500 m (s)"],
      by: "Hull",
      mark: "mean Time over 500 m, Carbon",
      title: "Carbon hulls were quicker over 500 m, [mean Time over 500 m, Carbon] against [mean Time over 500 m, Fibreglass]",
    },
  ],
  ["f6", { form: "cloud", x: "Clay (%)", y: ["Drainage (mm/h)"], title: "Soil with more clay drained more slowly" }],
  ["f7", { view: "V1", title: "Weekend calls were answered less than half as often as weekday ones" }],
  [
    "f8",
    {
      form: "marks",
      y: ["Share of the bill (%)"],
      by: "Use",
      mark: "Share of the bill, Heating",
      title: "Heating took more than half of the bill, [Share of the bill, Heating]",
    },
  ],
  [
    "f9",
    {
      form: "few",
      table: "",
      y: ["<31 of 40>", "<14 of 40>", "<6 of 40>"],
      mark: "<6 of 40>",
      title: "Only <6 of 40> patients could name the helpline",
    },
  ],
  [
    "f10",
    { form: "time", x: "Minutes", y: ["Dough height (mm)"], mark: "<96>", title: "Dough rose from <40> to <96> in 80 minutes, then nearly stopped" },
  ],
  ["f11", { view: "V1", title: "Climbing overtook both other clubs, reaching <91> members in 2024" }],
  [
    "f12",
    {
      form: "marks",
      y: ["Lead (µg/l)"],
      by: "Tap",
      mark: "Lead, Workshop",
      title: "Four of six taps were over the legal limit for lead",
      line: "Legal limit",
    },
  ],
];
export const WRONG5: [string, Q4][] = [
  [
    "f1",
    {
      form: "marks",
      y: ["Water taken up (%)"],
      by: "Brick",
      mark: "Water taken up, Reclaimed",
      title: "Reclaimed bricks soaked up the most water, [Water taken up, Reclaimed]",
    },
  ],
  ["f2", { form: "time", x: "Year", y: ["Hives"], mark: "<18>", title: "Hives fell every year, from <34> to <18>" }],
  ["f3", { view: "V1", title: "Dov lost the most speed on glass" }],
  ["f4", { view: "V1", title: "Coast had the most gritting nights in January" }],
  [
    "f5",
    {
      form: "marks",
      y: ["Time over 500 m (s)"],
      by: "Hull",
      mark: "mean Time over 500 m, Carbon",
      title: "Fibreglass hulls were faster over 500 m, at [mean Time over 500 m, Fibreglass]",
    },
  ],
  ["f6", { form: "cloud", x: "Clay (%)", y: ["Drainage (mm/h)"], title: "Soil with more clay drained faster" }],
  ["f7", { view: "V1", title: "<30%> of weekday calls were answered" }],
  ["f8", { form: "marks", y: ["Share of the bill (%)"], by: "Use", mark: "Share of the bill, Heating", title: "Hot water cost more than heating" }],
  [
    "f9",
    {
      form: "few",
      table: "",
      y: ["<31 of 40>", "<14 of 40>", "<6 of 40>"],
      mark: "<31 of 40>",
      title: "<31 of 40> patients read past the first page",
    },
  ],
  ["f10", { form: "time", x: "Minutes", y: ["Dough height (mm)"], mark: "<96>", title: "Dough rose fastest in the last 20 minutes" }],
  ["f11", { view: "V1", title: "All three clubs grew between 2021 and 2024" }],
  [
    "f12",
    {
      form: "marks",
      y: ["Lead (µg/l)"],
      by: "Tap",
      mark: "Lead, Library",
      title: "The library tap was over the legal limit, at [Lead, Library]",
      line: "Legal limit",
    },
  ],
];

/* A fourth set, on ten more subjects, run once after the mending for the third. */
const g = dice(211),
  naps = [
    ["Nap", 14.2],
    ["No nap", 12.9],
  ].flatMap(([a, at]) => many(20, () => [a!, ((at as number) + bell(g) * 4).toFixed(1)])),
  nap = (a: string) => mean(naps.filter((r) => r[0] === a).map((r) => Number(r[1]))).toFixed(1);
const p = dice(223),
  shade: Cell[][] = many(26, (i) => [`Leaf ${i + 1}`, (5 + i * 3.6).toFixed(0), (22 + i * 0.9 + bell(p) * 5).toFixed(1)]);
const votes: Cell[][] = [
  ["Under 25", "Yes", 18],
  ["Under 25", "No", 27],
  ["25 to 50", "Yes", 31],
  ["25 to 50", "No", 14],
  ["Over 50", "Yes", 40],
  ["Over 50", "No", 10],
].flatMap(([a, b, n]) => many(n as number, () => [a!, b!]));
export const CASES6: Case[] = [
  one(
    "g1",
    "a noise by distance",
    "road.csv",
    [
      ["Distance from road (m)", "Noise (dB)"],
      [5, 74],
      [10, 69],
      [20, 63],
      [40, 57],
      [80, 51],
    ],
    "# How far does the road reach?\n\n## Summary\n\nNoise fell from 74 dB beside the road to 51 dB at 80 m. It dropped about 6 dB each time the distance doubled.\n\n## Method\n\nFive one-minute averages on one weekday morning.\n",
  ),
  one(
    "g2",
    "five prices",
    "pads.csv",
    [
      ["Shop", "Price a pad (p)"],
      ["Corner shop", 24],
      ["Chemist", 19],
      ["Supermarket", 11],
      ["Union shop", 9],
      ["Online", 7],
    ],
    "# What does a period cost?\n\n## Summary\n\nA pad cost 24p in the corner shop and 7p online, more than three times as much.\n\n## Method\n\nThe cheapest own-brand pack in each shop on one day.\n",
  ),
  one(
    "g3",
    "before and after for six rooms",
    "damp.csv",
    [
      ["Room", "Humidity in March (%)", "Humidity in June (%)"],
      ["Kitchen", 71, 58],
      ["Bathroom", 82, 64],
      ["Hall", 66, 57],
      ["Front bedroom", 74, 61],
      ["Back bedroom", 69, 60],
      ["Lounge", 63, 55],
    ],
    "# Did the vents work?\n\n## Conclusion\n\nHumidity fell in all six rooms after the vents were cleared in April. The bathroom fell most, by 18 points.\n\n## Method\n\nA weekly reading in each room, averaged over the month.\n",
  ),
  one(
    "g4",
    "two groups that may not differ",
    "words.csv",
    [["Group", "Words remembered"], ...naps],
    `# Do naps help you remember?\n\n## Summary\n\nPeople who napped remembered ${nap("Nap")} words of 20 on average and people who didn't ${nap("No nap")}.\n\n## Method\n\nForty students, a list of 20 words, and an hour between learning and the test.\n`,
  ),
  one(
    "g5",
    "a cloud that goes up",
    "leaves.csv",
    [["Leaf", "Shade (%)", "Leaf area (cm2)"], ...shade],
    "# Do leaves grow bigger in the shade?\n\n## Summary\n\nLeaves in deeper shade were larger.\n\n## Method\n\nTwenty-six leaves from one beech hedge, traced on squared paper, with shade read from a light meter.\n",
  ),
  one(
    "g6",
    "a yes or no in three groups",
    "poll.csv",
    [["Age", "Would use a night bus"], ...votes],
    "# Who wants a night bus?\n\n## Results\n\n80% of people over 50 said they would use a night bus, against 40% of those under 25.\n\n## Method\n\n140 people asked at one stop over a week.\n",
  ),
  {
    id: "g7",
    what: "two errors in the prose",
    files: [
      {
        name: "report.md",
        text: "# Can a phone replace a tape measure?\n\n## Results\n\nThe phone app was out by 3.4 cm on average and the laser by 0.4 cm. Both were checked against a steel tape over 20 lengths.\n\n## Method\n\nEach length was measured once with each tool.\n",
      },
    ],
  },
  one(
    "g8",
    "a column for each quarter",
    "jobs.csv",
    [
      ["Team", "Q1", "Q2", "Q3", "Q4"],
      ["Roofs", 34, 41, 38, 29],
      ["Drains", 22, 25, 31, 46],
      ["Doors", 18, 17, 19, 16],
    ],
    "# Where did the repairs go?\n\n## Summary\n\nDrains more than doubled over the year, from 22 jobs in Q1 to 46 in Q4, and passed roofs in the last quarter.\n\n## Method\n\nJobs closed by each team in 2023.\n",
  ),
  one(
    "g9",
    "nine rows with a dip",
    "pool.csv",
    [
      ["Week", "Swimmers"],
      [1, 212],
      [2, 220],
      [3, 231],
      [4, 118],
      [5, 142],
      [6, 187],
      [7, 205],
      [8, 226],
      [9, 240],
    ],
    "# What did the boiler fault cost the pool?\n\n## Summary\n\nSwimmers dropped to 118 in week 4, when the boiler failed, and took until week 8 to get back to where they had been.\n\n## Method\n\nTickets sold each week from the till.\n",
  ),
  {
    id: "g10",
    what: "counts before and after in the prose",
    files: [
      {
        name: "report.md",
        text: "# Does a pledge change what people do?\n\n## Results\n\nBefore the pledge 9 of 30 staff brought a reusable cup. Two weeks after it 21 of 30 did.\n\n## Method\n\nI stood by the till for one lunch hour on each day.\n",
      },
    ],
  },
];
export const RIGHT6: [string, Q4][] = [
  ["g1", { view: "V1", title: "The road got quieter with distance, from <74> to <51>" }],
  [
    "g2",
    {
      form: "marks",
      y: ["Price a pad (p)"],
      by: "Shop",
      mark: "Price a pad, Corner shop",
      title: "Pads cost over three times as much in the corner shop as online",
    },
  ],
  ["g3", { view: "V1", title: "Every room was drier after the vents were cleared" }],
  [
    "g4",
    {
      form: "marks",
      y: ["Words remembered"],
      by: "Group",
      mark: "mean Words remembered, Nap",
      title: "Nappers remembered [mean Words remembered, Nap] words, the others [mean Words remembered, No nap]",
    },
  ],
  ["g5", { form: "cloud", x: "Shade (%)", y: ["Leaf area (cm2)"], title: "The deeper the shade, the larger the leaf" }],
  ["g6", { view: "V1", title: "Over 50s were twice as likely to want a night bus as under 25s" }],
  ["g7", { form: "few", table: "", y: ["<3.4>", "<0.4>"], mark: "<3.4>", title: "The phone was out by <3.4>, the laser by <0.4>" }],
  ["g8", { view: "V1", title: "Drains overtook roofs by the last quarter, with <46> jobs" }],
  ["g9", { form: "time", x: "Week", y: ["Swimmers"], mark: "<118>", title: "A broken boiler nearly halved swimmers in week 4" }],
  [
    "g10",
    {
      form: "few",
      table: "",
      y: ["<9 of 30>", "<21 of 30>"],
      mark: "<21 of 30>",
      title: "After the pledge <21 of 30> staff brought a cup, up from <9 of 30>",
    },
  ],
];
export const WRONG6: [string, Q4][] = [
  ["g1", { view: "V1", title: "The road got louder further away, up to <74>" }],
  [
    "g2",
    {
      form: "marks",
      y: ["Price a pad (p)"],
      by: "Shop",
      mark: "Price a pad, Online",
      title: "Pads cost three times as much online as in the corner shop",
    },
  ],
  ["g3", { view: "V1", title: "The kitchen dried out most after the vents were cleared" }],
  [
    "g4",
    {
      form: "marks",
      y: ["Words remembered"],
      by: "Group",
      mark: "mean Words remembered, Nap",
      title: "People without a nap remembered more, [mean Words remembered, Nap] words",
    },
  ],
  ["g5", { form: "cloud", x: "Shade (%)", y: ["Leaf area (cm2)"], title: "Leaves in deeper shade were smaller" }],
  ["g6", { view: "V1", title: "Most under 25s would use a night bus" }],
  ["g7", { form: "few", table: "", y: ["<3.4>", "<0.4>"], mark: "<0.4>", title: "The phone was out by only <0.4>" }],
  ["g8", { view: "V1", title: "Roofs had the most jobs in every quarter" }],
  ["g9", { form: "time", x: "Week", y: ["Swimmers"], mark: "<118>", title: "Swimmers rose every week, to [largest Swimmers]" }],
  [
    "g10",
    { form: "few", table: "", y: ["<9 of 30>", "<21 of 30>"], mark: "<21 of 30>", title: "The pledge cut cup use from <21 of 30> to <9 of 30>" },
  ],
];

/* The last set, on ten more subjects, run once when the mending had stopped. Its first count is the honest one. */
const h = dice(307),
  brew: Cell[][] = many(48, (i) => [i % 2 ? "Fine" : "Coarse", (i % 2 ? 31 + bell(h) * 4 : 24 + bell(h) * 4).toFixed(1)]),
  grind = (a: string) => mean(brew.filter((r) => r[0] === a).map((r) => Number(r[1]))).toFixed(1);
const tide: Cell[][] = many(40, (i) => [(2 + i * 0.75).toFixed(1), (61 - i * 1.1 + bell(h) * 5).toFixed(0)]);
const forms: Cell[][] = [
  ["Paper", "Complete", 33],
  ["Paper", "Incomplete", 27],
  ["Online", "Complete", 52],
  ["Online", "Incomplete", 8],
].flatMap(([a, b, n]) => many(n as number, () => [a!, b!]));
export const CASES7: Case[] = [
  one(
    "h1",
    "five weeks of seedlings",
    "sprouts.csv",
    [
      ["Day", "Seedlings up"],
      [3, 4],
      [6, 19],
      [9, 41],
      [12, 47],
      [15, 48],
    ],
    "# How fast does cress come up?\n\n## Results\n\nBy day 9, 41 of the seedlings were up, and only 7 more came after that.\n\n## Method\n\nFifty seeds on damp paper, counted every third day.\n",
  ),
  one(
    "h2",
    "four routes",
    "routes.csv",
    [
      ["Route", "Journey time (min)"],
      ["Canal path", 26],
      ["Main road", 19],
      ["Park", 23],
      ["Hill", 31],
    ],
    "# Which way to campus?\n\n## Summary\n\nThe main road was quickest at 19 minutes and the hill slowest at 31.\n\n## Method\n\nOne ride of each route on a dry Tuesday.\n",
  ),
  one(
    "h3",
    "prices then and now",
    "basket.csv",
    [
      ["Item", "Price in 2021 (p)", "Price in 2024 (p)"],
      ["Bread", 95, 135],
      ["Milk", 110, 145],
      ["Eggs", 180, 260],
      ["Pasta", 55, 85],
      ["Bananas", 78, 80],
    ],
    "# What happened to my food shop?\n\n## Conclusion\n\nEvery item cost more in 2024. Eggs rose most, by 80p, and bananas hardly moved.\n\n## Method\n\nThe same shop's own-brand items from old receipts.\n",
  ),
  one(
    "h4",
    "two groups",
    "coffee.csv",
    [["Grind", "Caffeine (mg)"], ...brew],
    `# Does a finer grind make stronger coffee?\n\n## Summary\n\nFine coffee had ${grind("Fine")} mg of caffeine a cup on average, and coarse had ${grind("Coarse")} mg.\n\n## Method\n\nTwenty-four cups of each, brewed for four minutes.\n`,
  ),
  one(
    "h5",
    "a cloud that goes down",
    "shore.csv",
    [["Height up shore (m)", "Limpets per quadrat"], ...tide],
    "# Where do limpets live?\n\n## Summary\n\nLimpets thinned out higher up the shore.\n\n## Method\n\nForty quadrats along one line at low tide.\n",
  ),
  one(
    "h6",
    "a yes or no",
    "forms.csv",
    [["Form", "Status"], ...forms],
    "# Do people finish online forms?\n\n## Results\n\n87% of online forms came back complete, against 55% of paper ones.\n\n## Method\n\nThe last 60 forms of each kind.\n",
  ),
  {
    id: "h7",
    what: "a rate in the prose",
    files: [
      {
        name: "report.md",
        text: "# Can I cut my show's food waste?\n\n## Results\n\nWaste fell from 38 kg a week to 21 kg a week after the kitchen moved to smaller plates.\n\n## Method\n\nBins were weighed every night for four weeks before the change and four weeks after.\n",
      },
    ],
  },
  one(
    "h8",
    "a wide table by year",
    "library-gates.csv",
    [
      ["Floor", "2020", "2021", "2022", "2023"],
      ["Ground", 310, 340, 420, 480],
      ["First", 260, 255, 270, 265],
      ["Second", 190, 160, 140, 120],
    ],
    "# Which floors are people using?\n\n## Summary\n\nThe second floor lost seats in use every year, from 190 to 120, while the ground floor grew to 480.\n\n## Method\n\nAverage seats in use at noon.\n",
  ),
  one(
    "h9",
    "readings against a standard",
    "helmets.csv",
    [
      ["Helmet", "Peak force (g)"],
      ["A", 212],
      ["B", 187],
      ["C", 264],
      ["D", 241],
      ["E", 198],
    ],
    "# Are cheap helmets safe?\n\n## Summary\n\nOnly helmet C went over the limit of 250 g, at 264 g.\n\n## Method\n\nEach helmet dropped once from 1.5 m onto a flat anvil.\n",
  ),
  {
    id: "h10",
    what: "two counts in the prose",
    files: [
      {
        name: "report.md",
        text: "# Do name badges help new starters?\n\n## Results\n\nWithout badges, 11 of 25 people could name three colleagues after a week. With badges it was 19 of 25.\n\n## Method\n\nTwo intakes, asked the same question on day seven.\n",
      },
    ],
  },
];
export const RIGHT7: [string, Q4][] = [
  ["h1", { form: "time", x: "Day", y: ["Seedlings up"], mark: "<41>", title: "Most of the cress was up by day 9" }],
  ["h2", { view: "V1", title: "The main road saved 12 minutes over the hill" }],
  ["h3", { view: "V1", title: "Eggs went up most, by <80>p, while bananas barely moved" }],
  ["h4", { form: "marks", y: ["Caffeine (mg)"], by: "Grind", mark: "mean Caffeine, Fine", title: "A finer grind put more caffeine in the cup" }],
  ["h5", { form: "cloud", x: "Height up shore (m)", y: ["Limpets per quadrat"], title: "Fewer limpets lived higher up the shore" }],
  ["h6", { view: "V1", title: "Online forms were far more likely to come back complete" }],
  ["h7", { form: "few", table: "", y: ["<38>", "<21>"], mark: "<21>", title: "Smaller plates cut waste from <38> to <21> a week" }],
  ["h8", { view: "V1", title: "The second floor emptied as the ground floor filled up" }],
  ["h9", { view: "V1", title: "Only helmet C broke the <250> limit" }],
  [
    "h10",
    {
      form: "few",
      table: "",
      y: ["<11 of 25>", "<19 of 25>"],
      mark: "<19 of 25>",
      title: "With badges, <19 of 25> new starters could name three colleagues",
    },
  ],
];
export const WRONG7: [string, Q4][] = [
  ["h1", { form: "time", x: "Day", y: ["Seedlings up"], mark: "<41>", title: "Seedlings kept coming up at the same rate" }],
  ["h2", { view: "V1", title: "The canal path was the quickest way in" }],
  ["h3", { view: "V1", title: "Bread rose more than eggs" }],
  [
    "h4",
    { form: "marks", y: ["Caffeine (mg)"], by: "Grind", mark: "mean Caffeine, Fine", title: "Coarse coffee was stronger, at [mean Caffeine, Fine]" },
  ],
  ["h5", { form: "cloud", x: "Height up shore (m)", y: ["Limpets per quadrat"], title: "Limpets crowded together higher up the shore" }],
  ["h6", { view: "V1", title: "Paper forms came back complete more often than online ones" }],
  ["h7", { form: "few", table: "", y: ["<38>", "<21>"], mark: "<21>", title: "Smaller plates halved the waste" }],
  ["h8", { view: "V1", title: "Every floor got busier" }],
  ["h9", { view: "V1", title: "Three helmets went over the limit" }],
  ["h10", { form: "few", table: "", y: ["<11 of 25>", "<19 of 25>"], mark: "<11 of 25>", title: "Badges made no difference" }],
];
