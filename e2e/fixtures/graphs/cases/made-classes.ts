/** Made-up tables of how many fell in each step of a scale, for test/form-classes.mts. */
import type { Told } from "@/lib/graphs/forms/types";
export type Case = { name: string; file: string; rows: (string | number)[][]; report: string; told: Partial<Told> & { title: string } };
/** A steady run of made-up readings: the same every time. */
const run = (n: number, f: (u: number, i: number) => number): number[] => {
  let s = 77;
  return Array.from({ length: n }, (_, i) => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return f(s / 2147483648, i);
  });
};
const goals = run(312, (u, i) => (i < 71 ? 76 + Math.floor(u * 15) : 1 + Math.floor(u * 75)));
const loaves = run(420, (u) => Math.round((780 + 60 * u + 24 * Math.sin(u * 40)) * 10) / 10),
  light = loaves.filter((v) => v < 800).length;
export const CASES: Case[] = [
  {
    name: "waits",
    file: "waits.csv",
    rows: [
      ["Wait (s)", "Cyclists"],
      ["0-9", 61],
      ["10-19", 58],
      ["20-29", 44],
      ["30-39", 28],
      ["40-49", 17],
      ["50-59", 10],
      ["60-69", 11],
      ["70-79", 7],
      ["80-89", 4],
    ],
    report:
      "# How long cyclists waited at a light\n\nI timed 240 waits at one crossing and grouped them in tens of seconds. Most waits were under 30 seconds, but 22 lasted more than a minute.\n",
    told: { title: "Most cyclists waited under half a minute at the light", measure: "Cyclists", rowIs: "wait", rowsAre: "waits" },
  },
  {
    name: "ages",
    file: "ages.csv",
    rows: [
      ["Age group", "Frequency"],
      ["Under 18", 14],
      ["18-24", 131],
      ["25-34", 96],
      ["35-44", 58],
      ["45-54", 41],
      ["55-64", 33],
      ["65+", 27],
      ["Not given", 6],
    ],
    report: "# Who uses the night bus\n\nI asked passengers their age group on twelve nights.\n",
    told: { title: "Over half the passengers were aged 18 to 34", measure: "Frequency", rowIs: "age group", rowsAre: "passengers" },
  },
  {
    name: "farms",
    file: "farms.csv",
    rows: [
      ["Farm size (ha)", "Number of farms"],
      ["0-5", 210],
      ["5-20", 340],
      ["20-50", 260],
      ["50-100", 120],
      ["100-200", 44],
    ],
    report: "# Farm sizes in one county\n\nThe county has 974 farms. Few are larger than 100 hectares.\n",
    told: { title: "Few farms were over 100 hectares", measure: "Number of farms", rowIs: "size", rowsAre: "sizes" },
  },
  {
    name: "goals",
    file: "goals.csv",
    rows: [["Match", "Minute", "Side"], ...goals.map((m, i) => [1 + Math.floor(i / 3), m, i % 3 ? "Home" : "Away"])],
    report:
      "# When goals come\n\nI logged the minute of all 312 goals in one season. More came in the last fifteen minutes than in any other quarter-hour, 71 of them.\n",
    told: { title: "More goals came in the last quarter-hour than any other", measure: "Minute", rowIs: "goal", rowsAre: "goals" },
  },
  {
    name: "books",
    file: "books.csv",
    rows: [
      ["Books read", "Pupils"],
      [0, 38],
      [1, 27],
      [2, 19],
      [3, 14],
      [4, 8],
      [5, 5],
      [6, 3],
      [7, 2],
    ],
    report: "# Reading for pleasure\n\n116 pupils in Year 9 said how many books they had finished since the summer. 38 had finished none.\n",
    told: { title: "A third of pupils had read 0 books", measure: "Pupils", rowIs: "number of books", rowsAre: "pupils" },
  },
  {
    name: "loaves",
    file: "loaves.csv",
    rows: [["Loaf", "Weight (g)"], ...loaves.map((v, i) => [i + 1, v])],
    report: `# Short weight\n\nI weighed 420 loaves sold as 800 g. ${light} of them weighed less than 800 g.\n`,
    told: { title: `${light} of 420 loaves weighed under 800 g`, measure: "Weight", rowIs: "loaf", rowsAre: "loaves" },
  },
  {
    name: "commutes",
    file: "travel.csv",
    rows: [
      ["Distance travelled", "Count"],
      ["Less than 2 km", 48200],
      ["2 km to 5 km", 61400],
      ["5 km to 10 km", 57900],
      ["10 km to 20 km", 44100],
      ["20 km to 30 km", 15800],
      ["30 km and over", 9600],
    ],
    report: "# How far people go to work\n\nThe census counts workers in one city by how far they travel.\n",
    told: { title: "Almost half of commuters travelled less than 5 km", measure: "Count", rowIs: "distance", rowsAre: "commuters" },
  },
  {
    name: "marks",
    file: "marks.csv",
    rows: [
      ["Mark", "Students"],
      ["1-10", 2],
      ["11-20", 5],
      ["21-30", 9],
      ["31-40", 21],
      ["41-50", 34],
      ["51-60", 52],
      ["61-70", 47],
      ["71-80", 25],
      ["81-90", 11],
      ["91-100", 4],
    ],
    report: "# A hard paper\n\n210 students sat the mock. 71 of them scored 50 or less.\n",
    told: { title: "71 students scored 50 or less", measure: "Students", rowIs: "mark", rowsAre: "students" },
  },
];
export const NOT: { name: string; file: string; rows: (string | number)[][]; report: string }[] = [
  {
    name: "an average for each age group",
    file: "pay.csv",
    rows: [
      ["Age group", "Average pay"],
      ["18-24", 210],
      ["25-34", 340],
      ["35-44", 390],
      ["45-54", 402],
    ],
    report: "# Pay\n\nWeekly pay by age.\n",
  },
  {
    name: "a rate for each age group",
    file: "rate.csv",
    rows: [
      ["Age group", "Deaths per 100,000"],
      ["0-14", 11],
      ["15-44", 60],
      ["45-64", 380],
      ["65-84", 2100],
    ],
    report: "# Deaths\n\nRates by age.\n",
  },
  {
    name: "a count for each week",
    file: "weeks.csv",
    rows: [
      ["Week", "Count"],
      [1, 20],
      [2, 24],
      [3, 31],
      [4, 29],
      [5, 40],
    ],
    report: "# Visits\n\nVisits each week.\n",
  },
  {
    name: "two groups counted in each step",
    file: "two.csv",
    rows: [
      ["Age", "Men", "Women"],
      ["18-24", 20, 24],
      ["25-34", 24, 31],
      ["35-44", 31, 17],
      ["45-54", 29, 20],
    ],
    report: "# Members\n\nMembers by age.\n",
  },
  {
    name: "readings the write-up counts no part of",
    file: "r.csv",
    rows: [["Id", "Weight (g)"], ...run(60, (u) => 100 + Math.round(u * 40)).map((v, i) => [i + 1, v])],
    report: "# Eggs\n\nI weighed 60 eggs. The mean was 118 g.\n",
  },
  {
    name: "a count the readings don't bear out",
    file: "r2.csv",
    rows: [["Id", "Weight (g)"], ...run(60, (u) => 100 + Math.round(u * 40)).map((v, i) => [i + 1, v])],
    report: "# Eggs\n\nI weighed 60 eggs. 3 weighed over 110 g.\n",
  },
  {
    name: "spells of years",
    file: "y.csv",
    rows: [
      ["Years", "Count"],
      ["1990-1994", 20],
      ["1995-1999", 34],
      ["2000-2004", 31],
      ["2005-2009", 12],
    ],
    report: "# Storms\n\nStorms by five-year spell.\n",
  },
];
