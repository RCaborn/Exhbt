/** Made-up tables for test/form-pyramid.mts: the shapes a pyramid's numbers come in, and tables that only look like one. */
export type Cell = string | number;
export type Set1 = [name: string, rows: Cell[][], report: string];
const T = (a: string[], f: (w: string, i: number) => Cell[]): Cell[][] => a.map(f);
const FIVES = [...Array.from({ length: 18 }, (_, k) => `${k * 5}-${k * 5 + 4}`), "90 and over"],
  ISLE = [
    [62, 58],
    [70, 74],
    [81, 77],
    [66, 71],
    [31, 44],
    [42, 57],
    [58, 63],
    [71, 69],
    [80, 78],
    [92, 90],
    [118, 109],
    [131, 126],
    [140, 133],
    [152, 141],
    [139, 128],
    [97, 81],
    [61, 43],
    [34, 18],
    [19, 6],
  ];
/** Long, with a row for each age and sex, the sexes in capitals, a total for both and a grand total. */
export const isle = (): Set1 => [
  "island_census.csv",
  [
    ["AGE GROUP", "SEX", "PERSONS"],
    ...FIVES.flatMap((a, i) => [
      [a, "F", ISLE[i]![0]!],
      [a, "M", ISLE[i]![1]!],
      [a, "All", ISLE[i]![0]! + ISLE[i]![1]!],
    ]),
  ],
  "# Who still lives on the island\n\nThe young leave at 18. In their early twenties there are 31 women and 44 men left. 626 of the 3,010 residents are 70 or over.",
];
/** A surgery's list, nearly even until the oldest ages. */
export const desk = (): Set1 => [
  "desk.csv",
  [
    ["age_band", "female", "male"],
    ...FIVES.map((a, i) => [
      a,
      ...[
        [174, 175],
        [186, 191],
        [203, 200],
        [191, 204],
        [171, 181],
        [203, 195],
        [221, 210],
        [236, 233],
        [245, 235],
        [261, 251],
        [303, 292],
        [342, 332],
        [337, 343],
        [343, 331],
        [331, 278],
        [261, 231],
        [168, 130],
        [94, 62],
        [53, 20],
      ][i]!,
    ]),
  ],
  "# Who is on the list\n\nThe surgery has 8,416 patients. Women and men are level until about 70.",
];
/** Two dates, wide, with thousands and commas. */
export const valley = (): Set1 => [
  "valley.csv",
  [
    ["Age", "Male 1981", "Female 1981", "Male 2021", "Female 2021"],
    ...T(["0-9", "10-19", "20-29", "30-39", "40-49", "50-59", "60-69", "70-79", "80+"], (a, i) => [
      a,
      ...[
        [9100, 8800],
        [10400, 9900],
        [9600, 9300],
        [8200, 8000],
        [6900, 6800],
        [6600, 6900],
        [5200, 6100],
        [2900, 4300],
        [800, 1900],
      ][i]!.map((v) => v.toLocaleString("en-GB")),
      ...[
        [5900, 5600],
        [6200, 5900],
        [6400, 6000],
        [6900, 6800],
        [7600, 7700],
        [8900, 9100],
        [8300, 8700],
        [6700, 7400],
        [3100, 4600],
      ][i]!.map((v) => v.toLocaleString("en-GB")),
    ]),
  ],
  "# The valley got older\n\nThe valley's population changed shape between 1981 and 2021. People aged 60 or over went from 21,200 to 38,800.",
];
/** Pay bands by gender: grades, with the men few and at the top. */
export const bands = (): Set1 => [
  "pay_bands.csv",
  [
    ["Pay band", "Women", "Men", "Total"],
    ...T(["Band 2", "Band 3", "Band 4", "Band 5", "Band 6", "Band 7", "Band 8a", "Band 8b", "Band 9"], (a, i) => {
      const [w, m] = [
        [88, 21],
        [74, 18],
        [52, 16],
        [121, 24],
        [83, 22],
        [41, 19],
        [16, 14],
        [6, 9],
        [1, 5],
      ][i]!;
      return [a, w!, m!, w! + m!];
    }),
    ["Total", 482, 148, 630],
  ],
  "# Pay and gender in one trust\n\nI counted 630 staff by pay band. Women are 77% of the staff. In Band 8b and above there are 7 women and 14 men.",
];
/** Goals by quarter of an hour, few enough for a large dot each. */
export const goals = (): Set1 => [
  "goals.csv",
  [
    ["Minutes", "Scored", "Conceded"],
    ["1-15", 6, 5],
    ["16-30", 8, 7],
    ["31-45", 9, 8],
    ["46-60", 10, 9],
    ["61-75", 9, 12],
    ["76-90", 5, 19],
  ],
  "# When a team lets go of a match\n\nOver one season I logged every goal by its minute. In the last quarter of an hour the team scored 5 and conceded 19 of its 60 goals.",
];
/** Steps of different lengths. */
export const town = (): Set1 => [
  "town.csv",
  [
    ["Age band", "Females", "Males"],
    ["0-4", 410, 432],
    ["5-15", 930, 968],
    ["16-24", 610, 700],
    ["25-44", 2010, 1930],
    ["45-64", 2240, 2150],
    ["65-74", 1010, 930],
    ["75+", 1180, 760],
  ],
  "# Who the new surgery is for\n\nThe town has 16,260 residents. At 75 and over there are 1,180 women and 760 men.",
];
/** The spreadsheet trick: men below nothing. */
export const trick = (): Set1 => [
  "practice.csv",
  [
    ["Age", "Men", "Women"],
    ...T(["Under 10", "10 to 19", "20 to 29", "30 to 39", "40 to 49", "50 to 59", "60 to 69", "70 to 79", "80 and over"], (a, i) => [
      a,
      -[210, 240, 520, 410, 300, 260, 190, 120, 40][i]!,
      [205, 236, 690, 480, 310, 255, 200, 150, 85][i]!,
    ]),
  ],
  "# A practice next to a university\n\nThe practice list bulges in the twenties, with 690 women and 520 men.",
];
/** Shares, each side its own hundred. */
export const shares = (): Set1 => [
  "migrants.csv",
  [
    ["Age", "Male %", "Female %"],
    ...T(["0-14", "15-24", "25-34", "35-44", "45-54", "55-64", "65+"], (a, i) => [
      a,
      [10.2, 16.1, 31.4, 21.3, 12.2, 6.1, 2.7][i]!,
      [12.4, 19.8, 27.9, 17.6, 11.0, 7.1, 4.2][i]!,
    ]),
  ],
  "# New arrivals by age\n\nMore than half of the men, 52.7%, were aged 25 to 44, against 45.5% of the women.",
];
/** A row a person. */
export const club = (): Set1 => {
  let q = 7;
  const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
  return [
    "members.csv",
    [
      ["member", "age", "sex"],
      ...Array.from({ length: 240 }, (_, i) => {
        const f = rnd() < 0.55,
          a = f ? 24 + (rnd() + rnd() + rnd()) * 19 : 34 + (rnd() + rnd() + rnd()) * 17;
        return [i + 1, Math.round(a), f ? "Female" : "Male"];
      }),
    ],
    "# Who joins a running club\n\nI had the age and sex of 240 members. The women are younger than the men.",
  ];
};
/** Two groups' answers along a scale, only in the write-up. */
export const answers = (): Set1 => [
  "log.csv",
  [
    ["day", "what"],
    [1, "sent out"],
    [2, "reminder"],
  ],
  "# Do night staff feel heard?\n\nI asked 214 nurses if they feel listened to.\n\n| Answer | Day staff | Night staff |\n|---|---|---|\n| Strongly disagree | 6 | 21 |\n| Disagree | 14 | 38 |\n| Neither | 22 | 17 |\n| Agree | 41 | 15 |\n| Strongly agree | 32 | 8 |\n\nMost night staff disagreed: 59 of the 99.",
];
/** Single years of age, which are added up in fives. */
export const years = (): Set1 => [
  "ages.csv",
  [
    ["Notes: mid-year estimate"],
    ["Age", "Females", "Males"],
    ...Array.from(
      { length: 91 },
      (_, i) =>
        [
          i === 90 ? "90+" : i,
          Math.round(1200 + 400 * Math.sin(i / 11) - Math.max(0, i - 60) * 32 + (i > 85 ? 40 : 0)),
          Math.round(1240 + 400 * Math.sin(i / 11) - Math.max(0, i - 58) * 36),
        ] as Cell[],
    ),
  ] as Cell[][],
  "# A county's ages\n\nWomen outnumber men from about 60.",
];
/** Millions. */
export const nation = (): Set1 => [
  "nation.csv",
  [
    ["age", "sex", "population"],
    ...T(FIVES, (a) => [a]).flatMap(([a], i) => [
      [a!, "Male", Math.round((1.9 - Math.max(0, i - 10) * 0.21) * 1e6 + (i % 4) * 90000)],
      [a!, "Female", Math.round((1.86 - Math.max(0, i - 11) * 0.2) * 1e6 + (i % 4) * 90000)],
    ]),
  ],
  "# Britain's shape\n\nWomen outnumber men at 80 and over.",
];

const B8: string[] = ["0-9", "10-19", "20-29", "30-39", "40-49", "50-59", "60-69", "70+"],
  F8 = [120, 130, 180, 170, 150, 140, 110, 95],
  M8 = [126, 137, 150, 160, 149, 133, 98, 61];
/** Messier ones: a third answer nobody chose, ages a spreadsheet turned into dates, three dates, money, and the like. [rows, write-up, a true title] */
export const MESSY: Record<string, [Cell[][], string, string]> = {
  unknown: [
    [
      ["Age", "Sex", "Count"],
      ...B8.flatMap(
        (a, i) =>
          [
            [a, "F", F8[i]!],
            [a, "M", M8[i]!],
            [a, "Unknown", i % 3],
          ] as Cell[][],
      ),
    ],
    "# Clinic\n\nPatients at a clinic.",
    "At 70 and over there are 95 women and 61 men",
  ],
  desc: [
    [["Age (years)", "Male residents", "Female residents"], ...B8.map((a, i) => [a, M8[i]!, F8[i]!] as Cell[]).reverse()],
    "# Village\n\nResidents by age.",
    "In their 20s there are 180 women and 150 men",
  ],
  census: [
    [
      ["Age group", "Boys 2011 Census", "Girls 2011 Census"],
      ...["Under 1", "1", "2", "3", "4", "5", "6", "7"].map((a, i) => [a, 40 + i, 38 + i * 2] as Cell[]),
    ],
    "# Nursery\n\nChildren under 8 in the parish.",
    "The largest age is 7",
  ],
  excel: [
    [
      ["Age", "Males", "Females"],
      ["0-4", 50, 48],
      ["05-Sep", 60, 59],
      ["Oct-14", 66, 61],
      ["15-19", 70, 66],
      ["20-24", 50, 58],
      ["25-29", 44, 51],
      ["30+", 120, 150],
    ],
    "# Island\n\nResidents by age and sex.",
    "At 30 and over there are 150 women and 120 men",
  ],
  regions: [
    [
      ["Region", "Age", "Sex", "Population"],
      ...["North", "South", "East"].flatMap((r, k) =>
        B8.flatMap(
          (a, i) =>
            [
              [r, a, "F", F8[i]! + k * 9],
              [r, a, "M", M8[i]! + k * 7],
            ] as Cell[][],
        ),
      ),
    ],
    "# Three regions\n\nThe South is older.",
    "Women outnumber men at 70 and over",
  ],
  yearlong: [
    [
      ["Year", "Age", "Sex", "Population"],
      ...[1991, 2021].flatMap((y, k) =>
        B8.flatMap(
          (a, i) =>
            [
              [y, a, "Female", F8[i]! * 10 + k * i * 90],
              [y, a, "Male", M8[i]! * 10 + k * i * 80],
            ] as Cell[][],
        ),
      ),
    ],
    "# Ageing town\n\nThe town's population in 1991 and 2021.",
    "There are twice as many people aged 60 or over as in 1991",
  ],
  threeyears: [
    [
      ["Year", "Age", "Sex", "Population"],
      ...[1991, 2001, 2021].flatMap((y, k) =>
        B8.flatMap(
          (a, i) =>
            [
              [y, a, "Female", F8[i]! * 10 + k * i * 90],
              [y, a, "Male", M8[i]! * 10 + k * i * 80],
            ] as Cell[][],
        ),
      ),
    ],
    "# Ageing town\n\nThe town's population.",
    "Women outnumber men at 70 and over",
  ],
  pay: [
    [
      ["Salary", "Women", "Men"],
      ["Under £20,000", 64, 21],
      ["£20,000 - £29,999", 88, 52],
      ["£30,000 - £39,999", 70, 71],
      ["£40,000 - £49,999", 31, 55],
      ["£50,000 - £59,999", 12, 34],
      ["£60,000 and over", 5, 29],
    ],
    "# Pay\n\n532 staff by pay and gender.",
    "Above £50,000 there are 63 men and 17 women",
  ],
  yrs: [
    [
      ["Year group", "Girls", "Boys"],
      ["Year 7", 61, 55],
      ["Year 8", 58, 57],
      ["Year 9", 44, 60],
      ["Year 10", 31, 62],
      ["Year 11", 22, 64],
    ],
    "# Who plays after school\n\nPupils at after-school sport by year group.",
    "By Year 11 there are 22 girls to 64 boys",
  ],
  codes: [
    [["id", "age", "sex"], ...Array.from({ length: 120 }, (_, i) => [i + 1, 20 + ((i * 7) % 55), 1 + (i % 2)] as Cell[])],
    "# Members\n\nAge and sex of 120 members.",
    "Women outnumber men",
  ],
  deaths: [
    [
      ["Age at death", "Male", "Female", "Total"],
      ["0–9", 12, 9, 21],
      ["10–19", 4, 3, 7],
      ["20–29", 14, 22, 36],
      ["30–39", 15, 19, 34],
      ["40–49", 22, 14, 36],
      ["50–59", 31, 18, 49],
      ["60–69", 40, 29, 69],
      ["70–79", 33, 38, 71],
      ["80 and over", 11, 21, 32],
    ],
    "# Gravestones\n\nI read 355 gravestones in the churchyard.",
    "More women than men died in their 20s",
  ],
  wealth: [
    [
      ["Age", "Leave", "Remain"],
      ["18-24", 27, 73],
      ["25-34", 38, 62],
      ["35-44", 48, 52],
      ["45-54", 56, 44],
      ["55-64", 57, 43],
      ["65+", 60, 40],
    ],
    "# The vote by age\n\nShare of each age group, per cent.",
    "60% of over-65s voted Leave",
  ],
};

/** None of these is a pyramid. */
export const NOT: Record<string, Set1> = {
  towns: [
    "towns.csv",
    [["Town", "Women", "Men"], ...["Ash", "Bude", "Cove", "Dale", "Elm", "Ford"].map((t, i) => [t, 100 + i * 7, 90 + i * 9])],
    "# Six towns\n\nThere were more women than men in every town.",
  ],
  subjects: [
    "subjects.csv",
    [["Subject", "Girls", "Boys"], ...["Art", "Biology", "Chemistry", "Drama", "English", "French"].map((t, i) => [t, 40 + i * 7, 60 - i * 4])],
    "# A-level choices\n\nGirls chose French more.",
  ],
  three: [
    "three.csv",
    [["Age", "Site A", "Site B", "Site C"], ...["0-9", "10-19", "20-29", "30-39", "40-49", "50+"].map((t, i) => [t, 40 + i, 50 + i, 30 + i])],
    "# Three sites\n\nPatients at Site A, Site B and Site C by age.",
  ],
  before: [
    "before.csv",
    [["Pupil", "Before", "After"], ...Array.from({ length: 9 }, (_, i) => [i + 1, 20 + i, 25 + i * 2])],
    "# Reading\n\nEvery pupil read more after the club.",
  ],
  ages: [
    "ages.csv",
    [["Age", "Before", "After"], ...["0-9", "10-19", "20-29", "30-39", "40-49", "50+"].map((t, i) => [t, 40 + i, 52 + i])],
    "# Visits\n\nVisits rose at every age after the change.",
  ],
  measures: [
    "m.csv",
    [
      ["Age group", "Mean height", "Mean weight"],
      ...["11-12", "13-14", "15-16", "17-18", "19-20", "21-22"].map((t, i) => [t, 150 + i * 5, 42 + i * 6]),
    ],
    "# Growing\n\nPeople grow taller and heavier.",
  ],
  wait: [
    "wait.csv",
    [["Age band", "Patients", "Average wait"], ...["0-9", "10-19", "20-29", "30-39", "40-49", "50+"].map((t, i) => [t, 40 + i, 52 + i])],
    "# Waits\n\nOlder patients waited longer.",
  ],
  few: [
    "few.csv",
    [
      ["Age", "Women", "Men"],
      ["18-34", 40, 30],
      ["35-54", 50, 45],
      ["55+", 60, 40],
    ],
    "# Three ages\n\nThere were more women than men.",
  ],
  yearly: [
    "yearly.csv",
    [["Year", "Women", "Men"], ...Array.from({ length: 10 }, (_, i) => [2010 + i, 100 + i * 8, 140 - i * 3])],
    "# Apprentices\n\nWomen overtook men in 2015.",
  ],
  heights: [
    "heights.csv",
    [["Age", "Girls", "Boys"], ...["5-6", "7-8", "9-10", "11-12", "13-14", "15-16"].map((t, i) => [t, 110.5 + i * 9.2, 111.4 + i * 10.3])],
    "# Mean height\n\nBoys were taller at 16, at 163 cm.",
  ],
  survey: [
    "survey.csv",
    [
      ["id", "age", "sex", "sleep", "screen", "coffee"],
      ...Array.from({ length: 80 }, (_, i) => [i + 1, 18 + ((i * 7) % 40), i % 2 ? "F" : "M", 6 + (i % 4), i % 6, i % 3]),
    ],
    "# Sleep\n\nPeople who drank more coffee slept less.",
  ],
  months: [
    "months.csv",
    [["Month", "Home", "Away"], ...["Aug", "Sep", "Oct", "Nov", "Dec", "Jan"].map((t, i) => [t, 3 + i, 5 - (i % 3)])],
    "# A season\n\nThe team won more at home.",
  ],
  pay: [
    "pay.csv",
    [
      ["Age", "Median pay men", "Median pay women"],
      ...["18-21", "22-29", "30-39", "40-49", "50-59", "60+"].map((t, i) => [t, 18000 + i * 4000, 17800 + i * 2900]),
    ],
    "# The gap\n\nThe pay gap widens after 40.",
  ],
};
const N6: string[] = ["0-9", "10-19", "20-29", "30-39", "40-49", "50-59"];
/** Near misses whose headings don't give them away: the write-up does. */
export const NEAR: Record<string, [Cell[][], string]> = {
  cases: [[["Age", "Cases", "Deaths"], ...N6.map((a, i): Cell[] => [a, 50 + i * 9, 3 + i * 4])], "Cases and deaths by age."],
  home: [[["Match week", "Home", "Away"], ...[1, 2, 3, 4, 5, 6].map((i): Cell[] => [i, i % 3, (i + 1) % 3])], "Goals at home and away."],
  rate: [[["Age", "Men", "Women"], ...N6.map((a, i): Cell[] => [a, 12.5 + i, 10.1 + i])], "Smoking rate per cent by age, men and women."],
  hours: [
    [["Age group", "Men", "Women"], ...N6.map((a, i): Cell[] => [a, 42 - i, 30 + i])],
    "Average hours worked per week by men and women of each age.",
  ],
  pass: [
    [
      ["Year group", "Boys", "Girls"],
      ["Year 7", 61, 64],
      ["Year 8", 58, 66],
      ["Year 9", 55, 67],
      ["Year 10", 60, 70],
      ["Year 11", 63, 74],
    ],
    "Average mark out of 100 for boys and girls.",
  ],
  temp: [[["Month", "Min", "Max"], ...[1, 2, 3, 4, 5, 6].map((i): Cell[] => [i, i, i + 9])], "Low and high."],
  yesno: [
    [["Question", "Yes", "No"], ...["Q1", "Q2", "Q3", "Q4", "Q5", "Q6"].map((q, i): Cell[] => [q, 20 + i, 30 - i])],
    "Fifty answers to six questions, yes or no.",
  ],
  attendance: [
    [["Age", "Men", "Women"], ...N6.map((a, i): Cell[] => [a, 62 - i, 70 + i])],
    "The share of men and of women at each age who voted, per cent.",
  ],
  median: [
    [
      ["Pay band", "Women", "Men"],
      ...["Band 2", "Band 3", "Band 4", "Band 5", "Band 6"].map((a, i): Cell[] => [a, 21000 + i * 4000, 21500 + i * 4300]),
    ],
    "Median pay in pounds of women and men in each band.",
  ],
};
