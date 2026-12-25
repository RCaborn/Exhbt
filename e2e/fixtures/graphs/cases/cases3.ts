/**
 * Made-up projects for round three, from subjects none of the known samples cover: eight small tables,
 * four wide ones, three surveys and coding sheets, four on units, limits and slices, and one where no graph should be drawn.
 * Every number in a write-up is worked out from the rows beside it.
 */
export type Case = { id: string; what: string; files: { name: string; text: string }[] };
const csv = (rows: (string | number)[][]) =>
  rows.map((r) => r.map((c) => (/[",]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(",")).join("\n") + "\n";
const md = (rows: (string | number)[][]) => rows.map((r, i) => `| ${r.join(" | ")} |${i ? "" : `\n|${r.map(() => "---").join("|")}|`}`).join("\n");
/** The same rows every time: a small generator with a fixed start. */
export const dice = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

const small: Case[] = [
  {
    id: "s1",
    what: "one name and one number a row, with a limit",
    files: [
      {
        name: "rooms.csv",
        text: csv([
          ["Room", "Noise dB"],
          ["Silent floor", 38],
          ["Reading room", 41],
          ["Group booths", 52],
          ["Main hall", 55],
          ["Atrium", 61],
          ["Cafe corner", 68],
        ]),
      },
      {
        name: "report.md",
        text: "# Where can you actually study?\n\n## Summary\n\nI measured the noise in six study spaces at the same hour. The cafe corner was the loudest at 68 dB, 23 dB over the 45 dB limit the library sets for study space. Only two rooms were under the limit.\n\n## Method\n\nOne ten-minute average in each room at 2 pm on a Tuesday, with a borrowed class 2 sound meter.\n\n## Results\n\nThe silent floor was the quietest at 38 dB. The main hall, which is signed as quiet, read 55 dB.\n",
      },
    ],
  },
  {
    id: "s2",
    what: "a small table inside the write-up and no file",
    files: [
      {
        name: "bread.md",
        text: `# Which flour rises most?\n\n## Summary\n\nStrong white made the biggest loaf, 1,920 ml, and rye the smallest, 1,240 ml.\n\n## Method\n\nOne loaf of each flour, same recipe, volume by seed displacement.\n\n## Results\n\n${md(
          [
            ["Flour", "Loaf volume (ml)"],
            ["Strong white", 1920],
            ["Plain white", 1610],
            ["Spelt", 1480],
            ["Wholemeal", 1390],
            ["Rye", 1240],
          ],
        )}\n\nThe loaves were baked in one day in one oven.\n`,
      },
    ],
  },
  {
    id: "s3",
    what: "one name and two numbers a row in one unit",
    files: [
      {
        name: "waits.csv",
        text: csv([
          ["Clinic", "Wait before (min)", "Wait after (min)"],
          ["Ashby", 42, 27],
          ["Barton", 35, 30],
          ["Corley", 51, 29],
          ["Dunmore", 38, 24],
          ["Elmswell", 29, 31],
          ["Farnham", 47, 33],
          ["Gresley", 44, 26],
        ]),
      },
      {
        name: "report.md",
        text: "# A nurse at the door\n\n## Summary\n\nSix of the 7 clinics had shorter waits after a nurse began sorting patients at the door. The mean wait fell from 40.9 to 28.6 minutes. Corley gained most, 22 minutes, and Elmswell was the one that got slower, by 2 minutes.\n\n## Method\n\nMean wait at each clinic for the month before and the month after.\n",
      },
    ],
  },
  {
    id: "s4",
    what: "a year and a count, eight rows",
    files: [
      {
        name: "otters.csv",
        text: csv([
          ["Year", "Sightings"],
          [2015, 4],
          [2016, 6],
          [2017, 5],
          [2018, 9],
          [2019, 11],
          [2020, 8],
          [2021, 15],
          [2022, 19],
        ]),
      },
      {
        name: "report.md",
        text: "# Otters on the lower river\n\n## Summary\n\nSightings rose from 4 in 2015 to 19 in 2022.\n\n## Method\n\nThe same two-mile walk every Sunday from March to May, by the same three volunteers.\n\n## Results\n\nThe one dip was 2020, with 8, when walks stopped for three weeks.\n",
      },
    ],
  },
  {
    id: "s5",
    what: "six readings in order, with a line to get under",
    files: [
      {
        name: "kimchi.csv",
        text: csv([
          ["Day", "pH"],
          [0, 5.9],
          [1, 5.4],
          [2, 4.9],
          [3, 4.4],
          [5, 4.1],
          [7, 3.9],
        ]),
      },
      {
        name: "report.md",
        text: "# When is a ferment safe?\n\n## Conclusion\n\nThe jar passed below the safe limit of pH 4.6 by day 3, when it read 4.4, and it was at 3.9 on day 7.\n\n## Method\n\nOne jar at 20 °C, read with a meter that was checked against two buffers.\n",
      },
    ],
  },
  {
    id: "s6",
    what: "two numbers a row and a stated gradient",
    files: [
      {
        name: "spring.csv",
        text: csv([
          ["Load (N)", "Stretch (mm)"],
          [0, 0],
          [1, 41],
          [2, 79],
          [3, 121],
          [4, 160],
          [5, 202],
          [6, 239],
        ]),
      },
      {
        name: "report.md",
        text: "# How stiff is a bungee cord?\n\n## Results\n\nThe cord stretched 40.0 mm for each newton, a gradient that held up to 6 N.\n\n## Method\n\nMasses hung one at a time and the stretch read against a steel rule.\n",
      },
    ],
  },
  {
    id: "s7",
    what: "two numbers a row and no line claimed",
    files: [
      {
        name: "towns.csv",
        text: csv([
          ["Town", "Buses an hour", "Trips by bus (%)"],
          ["Wexley", 2, 6],
          ["Harrow Hill", 4, 9],
          ["Stainby", 6, 17],
          ["Port Lowe", 9, 19],
          ["Cressing", 12, 28],
        ]),
      },
      {
        name: "report.md",
        text: "# Do more buses mean more bus trips?\n\n## Summary\n\nIn Cressing, with 12 buses an hour, 28% of trips were by bus. In Wexley, with 2, it was 6%.\n\n## Method\n\nTimetables for the main stop in each town, and the council's own travel survey.\n",
      },
    ],
  },
  {
    id: "s8",
    what: "a peak part way along",
    files: [
      {
        name: "yeast.csv",
        text: csv([
          ["Temp °C", "Gas ml"],
          [10, 4],
          [20, 11],
          [30, 26],
          [40, 31],
          [50, 12],
          [60, 1],
        ]),
      },
      {
        name: "report.md",
        text: "# What temperature does yeast like?\n\n## Summary\n\nYeast made most gas at 40 °C, 31 ml in ten minutes, and almost none at 60 °C.\n\n## Method\n\nThe same sachet split six ways, gas collected over water for ten minutes.\n",
      },
    ],
  },
];

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const wide: Case[] = [
  {
    id: "w1",
    what: "a column for each month",
    files: [
      {
        name: "rain.csv",
        text: csv([
          ["Station", ...months],
          ["Fellside", 210, 180, 160, 95, 90, 100, 120, 140, 150, 205, 220, 230],
          ["Harbour", 95, 80, 72, 55, 50, 58, 62, 70, 74, 100, 104, 110],
          ["Airfield", 60, 45, 44, 40, 48, 52, 47, 56, 50, 66, 64, 61],
        ]),
      },
      {
        name: "report.md",
        text: "# Rain and hills\n\n## Conclusion\n\nFellside was the wettest station in every month. Its wettest month was December, 230 mm, when the airfield had 61 mm.\n\n## Method\n\nMonthly totals in mm from three gauges, 2023.\n",
      },
    ],
  },
  {
    id: "w2",
    what: "a column for each financial year",
    files: [
      {
        name: "sales.csv",
        text: csv([
          ["Company", "FY2018", "FY2019", "FY2020", "FY2021", "FY2022", "FY2023"],
          ["Aldgrove", 412, 430, 398, 421, 433, 440],
          ["Brightwell", 301, 344, 371, 455, 510, 578],
          ["Corvane", 255, 261, 240, 262, 270, 281],
          ["Denholm", 188, 190, 171, 183, 197, 204],
          ["Eskmere", 120, 131, 126, 140, 152, 167],
        ]),
      },
      {
        name: "report.md",
        text: "# Who leads the packaging market?\n\n## Conclusion\n\nBrightwell has been ahead since 2021. It sold £578m in FY2023 against £440m for Aldgrove, which led until 2020.\n\n## Method\n\nSales in £m from five sets of published accounts.\n",
      },
    ],
  },
  {
    id: "w3",
    what: "a column for each week",
    files: [
      {
        name: "seedlings.csv",
        text: csv([
          ["Tray", "Week 1", "Week 2", "Week 3", "Week 4", "Week 5"],
          ["Window", 2.1, 4.0, 6.2, 8.1, 9.8],
          ["Lamp 12 h", 2.3, 4.9, 8.0, 11.4, 14.6],
          ["Lamp 16 h", 2.2, 5.1, 8.8, 12.9, 17.2],
          ["Cupboard", 2.6, 5.5, 6.9, 7.0, 6.8],
        ]),
      },
      {
        name: "report.md",
        text: "# Light and leggy seedlings\n\n## Summary\n\nThe tray under a lamp for 16 hours was tallest by week 5, at 17.2 cm. The cupboard tray grew fastest to week 2 and then stopped, ending at 6.8 cm.\n\n## Method\n\nMean height in cm of ten seedlings a tray, measured each Friday.\n",
      },
    ],
  },
  {
    id: "w4",
    what: "a column for each visit",
    files: [
      {
        name: "grip.csv",
        text: csv([
          ["Patient", "Visit 1 (kg)", "Visit 2 (kg)", "Visit 3 (kg)", "Visit 4 (kg)"],
          ["P1", 14, 17, 20, 23],
          ["P2", 18, 19, 23, 25],
          ["P3", 11, 12, 12, 13],
          ["P4", 20, 22, 26, 29],
          ["P5", 16, 18, 21, 24],
          ["P6", 13, 17, 19, 22],
        ]),
      },
      {
        name: "report.md",
        text: "# Grip after a wrist break\n\n## Results\n\nMean grip rose from 15.3 kg at visit 1 to 22.7 kg at visit 4. P3 barely changed, from 11 to 13 kg.\n\n## Method\n\nSix patients, four visits two weeks apart, best of three squeezes.\n",
      },
    ],
  },
];

const surveys: Case[] = (() => {
  /* Sleep: how long, and whether they feel rested. 38 of 60 slept under 7 hours. */
  const hours = ["Under 5", "5 to 6", "6 to 7", "7 to 8", "8 to 9", "Over 9"],
    says = ["Strongly disagree", "Disagree", "Neither", "Agree", "Strongly agree"];
  const s: [number, number, number][] = [
    [0, 0, 5],
    [0, 1, 3],
    [0, 2, 1],
    [0, 3, 1],
    [1, 0, 3],
    [1, 1, 6],
    [1, 2, 2],
    [1, 3, 2],
    [2, 1, 5],
    [2, 2, 4],
    [2, 3, 5],
    [2, 4, 1],
    [3, 1, 2],
    [3, 2, 2],
    [3, 3, 7],
    [3, 4, 3],
    [4, 2, 1],
    [4, 3, 3],
    [4, 4, 2],
    [5, 1, 1],
    [5, 3, 1],
  ];
  const mix = <T,>(l: T[], seed: number) => {
    const d = dice(seed),
      a = l.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(d() * (i + 1));
      [a[i], a[j]] = [a[j]!, a[i]!];
    }
    return a;
  };
  const rest = mix(
    s.flatMap(([h, a, n]) => Array.from({ length: n }, () => [hours[h]!, says[a]!])),
    7,
  ).map((r, i) => [i + 1, ...r]);
  /* Clubs: how far away they live, and whether they joined one. */
  const far: [string, string, number][] = [
    ["Halls", "Yes", 21],
    ["Halls", "No", 9],
    ["Under 30 min", "Yes", 13],
    ["Under 30 min", "No", 11],
    ["30 to 60 min", "Yes", 5],
    ["30 to 60 min", "No", 14],
    ["Over an hour", "Yes", 2],
    ["Over an hour", "No", 10],
  ];
  const clubs = mix(
    far.flatMap(([a, b, n]) => Array.from({ length: n }, () => [a, b])),
    11,
  ).map((r, i) => [`R${i + 1}`, ...r]);
  /* Reviews coded for a theme, by how many stars they gave. */
  const code: [number, string, number][] = [
    [1, "Delivery", 14],
    [1, "Quality", 6],
    [1, "Price", 3],
    [2, "Delivery", 9],
    [2, "Quality", 7],
    [2, "Price", 4],
    [3, "Delivery", 4],
    [3, "Quality", 8],
    [3, "Price", 6],
    [4, "Delivery", 2],
    [4, "Quality", 13],
    [4, "Price", 9],
    [5, "Delivery", 1],
    [5, "Quality", 22],
    [5, "Price", 12],
  ];
  const revs = mix(
    code.flatMap(([a, b, n]) => Array.from({ length: n }, () => [a, b])),
    19,
  ).map((r, i) => [i + 1, ...r]);
  return [
    {
      id: "v1",
      what: "two sets of answers, cut where the write-up cuts them",
      files: [
        { name: "sleep-survey.csv", text: csv([["Respondent", "How long do you sleep?", "I feel rested in the morning"], ...rest]) },
        {
          name: "report.md",
          text: "# Rested or not?\n\n## Summary\n\nOf the students who sleep under 7 hours, 24% agree or strongly agree that they feel rested. Of those who sleep 7 hours or more, 73% do.\n\n## Method\n\nAn online form sent round two halls, 60 answers.\n",
        },
      ],
    },
    {
      id: "v2",
      what: "a yes or no against four groups",
      files: [
        { name: "clubs.csv", text: csv([["ID", "Where do you live?", "Joined a club"], ...clubs]) },
        {
          name: "report.md",
          text: "# Who joins a club?\n\n## Conclusion\n\n70% of students in halls had joined a club, against 17% of those who live over an hour away.\n\n## Method\n\nA paper form handed out at three first-year lectures. 85 came back.\n",
        },
      ],
    },
    {
      id: "v3",
      what: "a coding sheet",
      files: [
        { name: "coded-reviews.csv", text: csv([["Review", "Stars", "Theme"], ...revs]) },
        {
          name: "report.md",
          text: "# What makes people angry?\n\n## Results\n\nDelivery was the theme of 53% of the reviews with 1 or 2 stars, and of 5% of those with 4 or 5 stars.\n\n## Method\n\nI read 120 reviews and gave each one theme.\n",
        },
      ],
    },
  ];
})();

/* Groups of one row beside groups of many: a bare pot before three feeds, and only two feeds are compared. */
const level: Case[] = (() => {
  const d = dice(29),
    row = (feed: string, n: number, mid: number) => Array.from({ length: n }, () => [feed, (mid + (d() + d() + d() - 1.5) * 9).toFixed(1)]);
  const pots = [["No feed", "18.2"], ...row("Seaweed", 11, 26), ...row("Manure", 11, 31), ...row("Compost tea", 11, 26.6)],
    mean = (f: string) => {
      const v = pots.filter((p) => p[0] === f).map((p) => Number(p[1]));
      return (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1);
    };
  return [
    {
      id: "g1",
      what: "three groups and a baseline of one row, two of them alike",
      files: [
        { name: "pots.csv", text: csv([["Feed", "Tomatoes per plant"], ...pots]) },
        {
          name: "report.md",
          text: `# Is seaweed worth it?\n\n## Summary\n\nSeaweed and compost tea made no clear difference to each other: ${mean("Seaweed")} tomatoes per plant on average against ${mean("Compost tea")}.\n\n## Method\n\nEleven pots for each feed on one bench, and one pot with no feed to start from.\n`,
        },
      ],
    },
  ];
})();

/** The things round two printed wrongly, each on a subject of its own. */
const units: Case[] = (() => {
  const m = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length,
    bell = (d: () => number) => d() + d() + d() - 1.5,
    a = dice(31),
    b = dice(37),
    c = dice(41),
    e = dice(43);
  // A gradient for each hundred metres, with a unit made of two.
  const climb = Array.from({ length: 24 }, (_, i) => {
      const h = 60 + i * 38;
      return [h, (15.2 - 0.0065 * h + bell(a) * 0.5).toFixed(1)];
    }),
    X = climb.map((r) => Number(r[0])),
    Y = climb.map((r) => Number(r[1])),
    sl = (X.reduce((t, x, i) => t + (x - m(X)) * (Y[i]! - m(Y)), 0) / X.reduce((t, x) => t + (x - m(X)) ** 2, 0)) * 100;
  // A limit on a change, given with no sign, and a change that goes down.
  const desk = Array.from({ length: 40 }, (_, i) => {
      const before = 62 + bell(b) * 3;
      return [i + 1, before.toFixed(1), (before - 1.9 + bell(b) * 1.6).toFixed(1)];
    }),
    dd = m(desk.map((r) => Number(r[2]) - Number(r[1])));
  // A number met by one part of the rows only.
  const mix = [
      ["Plain", 0],
      ["Fifth ash", 1.2],
      ["Half ash", -4],
    ] as const,
    ages = [
      [7, 24],
      [14, 31],
      [56, 39],
    ] as const,
    beams = mix.flatMap(([n, by]) => ages.flatMap(([age, at]) => Array.from({ length: 6 }, () => [n, age, (at + by + bell(c) * 1.8).toFixed(1)]))),
    at14 = m(beams.filter((r) => r[0] === "Fifth ash" && r[1] === 14).map((r) => Number(r[2])));
  // A rate "per 10,000 words".
  const essays = [
      ["First year", 41],
      ["Third year", 28],
    ].flatMap(([y, at]) => Array.from({ length: 18 }, () => [y, ((at as number) + bell(e) * 7).toFixed(1)])),
    rate = (y: string) => m(essays.filter((r) => r[0] === y).map((r) => Number(r[1]))).toFixed(1);
  return [
    {
      id: "k1",
      what: "a gradient for each hundred metres",
      files: [
        { name: "climb.csv", text: csv([["Height above sea (m)", "Air temperature (°C)"], ...climb]) },
        {
          name: "report.md",
          text: `# How fast does it get colder?\n\n## Summary\n\nAir temperature changed by ${sl.toFixed(2).replace("-", "−")} °C per 100 m of climb.\n\n## Method\n\nOne reading at each of 24 stops on the way up, with the sensor in the shade for five minutes.\n`,
        },
      ],
    },
    {
      id: "k2",
      what: "a limit on a change with no sign",
      files: [
        { name: "hum.csv", text: csv([["Desk", "Hum before (dB)", "Hum after (dB)"], ...desk]) },
        {
          name: "report.md",
          text: `# Do rubber feet quieten a server?\n\n## Summary\n\nThe hum fell by ${Math.abs(dd).toFixed(1)} dB on average after the rubber feet went on. The smallest change I trust is 0.5 dB.\n\n## Method\n\nThe same meter at 40 desks, before and after.\n`,
        },
      ],
    },
    {
      id: "k3",
      what: "a number met at one age only, over a named level",
      files: [
        { name: "beams.csv", text: csv([["Mix", "Age (days)", "Load (kN)"], ...beams]) },
        {
          name: "report.md",
          text: `# Ash in small beams\n\n## Summary\n\nAt 14 days the fifth ash mix held ${at14.toFixed(1)} kN on average, ${(Number(at14.toFixed(1)) - 28).toFixed(1)} kN over the 28 kN the design asks for.\n\n## Method\n\nSix beams of each mix at each age, loaded at the middle until they cracked.\n`,
        },
      ],
    },
    {
      id: "k4",
      what: "a rate for every ten thousand words",
      files: [
        { name: "essays.csv", text: csv([["Year group", "Hedging words per 10,000 words"], ...essays]) },
        {
          name: "report.md",
          text: `# Do students hedge less by the end?\n\n## Summary\n\nFirst years used ${rate("First year")} hedging words per 10,000 words and third years ${rate("Third year")} per 10,000 words.\n\n## Method\n\nEighteen essays from each year group, counted against a fixed list of 60 hedging words.\n`,
        },
      ],
    },
  ];
})();

const none: Case[] = [
  {
    id: "n1",
    what: "rows nobody wrote a number about",
    files: [
      {
        name: "survey.csv",
        text: csv([
          ["Tree", "Girth cm", "Side"],
          ...Array.from({ length: 24 }, (_, i) => [`T${i + 1}`, 60 + ((i * 37) % 53), i % 2 ? "North" : "South"]),
        ]),
      },
      {
        name: "report.md",
        text: "# Trees in the park\n\n## Summary\n\nWe walked the park and wrote down what we saw. It was a good way to learn the names of the trees.\n",
      },
    ],
  },
];
export const CASES: Case[] = [...small, ...wide, ...surveys, ...level, ...units, ...none];
export const filesFor = (c: Case) => c.files.map((f) => ({ name: f.name, bytes: new TextEncoder().encode(f.text) }));
