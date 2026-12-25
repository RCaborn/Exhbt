import { rowsOf, table, type Case } from "./kit";
import { csv, readings } from "./gen";
const md = (...l: string[]) => l.join("\n"),
  none = { text: "", on: "", at: "" },
  view = (form: string, x: string, y: string[], by = "", t = "T2") => ({ table: t, form, x, y, by });
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length,
  sorted = (v: number[]) => [...v].sort((a, b) => a - b),
  day = (i: number, from = "2024-01-01") => new Date(Date.parse(from) + i * 864e5).toISOString().slice(0, 10);
const stops: [string, number[]][] = [
  ["Red Bull", readings(22, 2.4, 0.2, 2, 51)],
  ["Ferrari", readings(22, 2.7, 0.4, 2, 52)],
  ["Mercedes", readings(22, 2.8, 0.3, 2, 53)],
  ["McLaren", readings(22, 2.6, 0.5, 2, 54)],
];
const steps = Array.from({ length: 366 }, (_, i) => {
  const d = new Date(Date.parse("2024-01-01") + i * 864e5),
    sat = d.getUTCDay() === 6;
  return Math.round(readings(1, sat ? 13200 : 7100, 1500, 0, i + 1)[0]! + (sat ? 13200 : 7100) * 0.04 * (((i * 37) % 11) - 5));
});
const sats = steps.filter((_, i) => new Date(Date.parse("2024-01-01") + i * 864e5).getUTCDay() === 6),
  rest = steps.filter((_, i) => new Date(Date.parse("2024-01-01") + i * 864e5).getUTCDay() !== 6);
const late = Array.from({ length: 240 }, (_, i) => Math.round((((i * 7919) % 240) / 240) ** 4 * 34 * 10) / 10),
  over = late.filter((v) => v > 15).length;
const loadA = Array.from({ length: 120 }, (_, i) => Math.round((0.6 + (((i * 7919) % 120) / 120) ** 3 * 5) * 100) / 100),
  loadB = loadA.map((v, i) => Math.round((v * 0.5 + ((i * 31) % 7) * 0.03) * 100) / 100),
  p95 = (v: number[]) => sorted(v)[Math.ceil(v.length * 0.95) - 1]!,
  med = (v: number[]) => {
    const s = sorted(v);
    return (s[59]! + s[60]!) / 2;
  };
const sleep = Array.from({ length: 150 }, (_, i) => {
  const h = 5 + ((i * 7919) % 45) / 10;
  return [Math.round(h * 10) / 10, Math.round(35 + h * 4.2 + ((i * 131) % 23) - 11), i % 2 ? "First year" : "Second year"] as [
    number,
    number,
    string,
  ];
});
const hourly = Array.from(
  { length: 240 },
  (_, i) =>
    [
      `${day(Math.floor(i / 24), "2024-06-10")} ${String(i % 24).padStart(2, "0")}:00`,
      Math.round((17 + 12 * Math.max(0, Math.sin((((i % 24) - 6) / 12) * Math.PI)) + ((i * 13) % 5) * 0.3) * 10) / 10,
      Math.round((14 + 7 * Math.max(0, Math.sin((((i % 24) - 6) / 12) * Math.PI)) + ((i * 17) % 5) * 0.3) * 10) / 10,
    ] as [string, number, number],
);
export default [
  {
    id: "P1",
    rule: "names a program uses too",
    why: "Formula 1, and the file's own column is called constructor",
    files: {
      "README.md": md(
        "# Which team changes tyres fastest?",
        "",
        table("constructor | average stop (s)", ...stops.map(([n, v]) => `${n} | ${mean(v).toFixed(2)}`)),
        "",
        "Red Bull had the quickest stops, about 0.2 seconds ahead of McLaren.",
      ),
      "stops.csv": csv(
        "round,constructor,stop_s",
        stops.flatMap(([n, v]) => v.map((x, i) => [i + 1, n, x])),
      ),
    },
    answer: {
      finding: "Red Bull had the quickest stops",
      kind: "dots",
      measure: "Average pit stop, seconds",
      across: [],
      rows: rowsOf(...stops.map(([n, v]) => `${n} | ${mean(v).toFixed(2)}`)),
      rowIs: "constructor",
      rowsAre: "constructors",
      strong: ["Red Bull"],
      title: "Red Bull changed tyres fastest in 2023",
      note: none,
      tested: "One stop each at 22 races",
    },
  },
  {
    id: "P2",
    rule: "names a program uses too",
    why: "The same file drawn whole, split by its column called constructor",
    files: {
      "README.md": md(
        "# Which team changes tyres fastest?",
        "",
        "Red Bull averaged 2.40 seconds a stop, McLaren 2.60, Ferrari 2.70 and Mercedes 2.80, over 22 races.",
      ),
      "stops.csv": csv(
        "round,constructor,stop_s",
        stops.flatMap(([n, v]) => v.map((x, i) => [i + 1, n, x])),
      ),
    },
    answer: {
      finding: "Red Bull averaged 2.40 seconds a stop and Mercedes 2.80",
      kind: "dots",
      measure: "Pit stop, seconds",
      rowIs: "constructor",
      rowsAre: "constructors",
      strong: ["Red Bull"],
      title: "Red Bull changed tyres fastest in 2023",
      tested: "22 stops for each team",
      file: view("tail", "", ["stop_s"], "constructor", "T1"),
    },
  },
  {
    id: "P3",
    rule: "calendar",
    why: "A year of steps, and the finding is about Saturdays",
    files: {
      "README.md": md(
        "# Do I walk enough?",
        "",
        `I logged my steps every day in 2024. On Saturdays I averaged ${Math.round(mean(sats)).toLocaleString("en-GB")} steps, against ${Math.round(mean(rest)).toLocaleString("en-GB")} on other days.`,
      ),
      "steps.csv": csv(
        "date,steps",
        steps.map((v, i) => [day(i), v]),
      ),
    },
    answer: {
      finding: `On Saturdays I averaged ${Math.round(mean(sats)).toLocaleString("en-GB")} steps, against ${Math.round(mean(rest)).toLocaleString("en-GB")} on other days`,
      kind: "lines",
      measure: "Steps a day",
      rowIs: "day",
      rowsAre: "days",
      strong: [],
      title: "I walked almost twice as far on Saturdays",
      tested: "366 days of steps from my watch",
      file: view("calendar", "date", ["steps"], "", "T1"),
    },
  },
  {
    id: "P4",
    rule: "tail",
    why: "Bus delays, where most are short and a few are very long",
    files: {
      "README.md": md(
        "# How late is the 47?",
        "",
        `I timed 240 buses. ${over} of them came more than 15 minutes late, though most were within five minutes.`,
      ),
      "delays.csv": csv(
        "bus,delay_min",
        late.map((v, i) => [i + 1, v]),
      ),
    },
    answer: {
      finding: `${over} of 240 buses came more than 15 minutes late`,
      kind: "dots",
      measure: "Delay, minutes",
      rowIs: "bus",
      rowsAre: "buses",
      strong: [],
      limit: { value: "15", name: "Very late", on: "values" },
      title: "A few 47s came more than 15 minutes late",
      tested: "240 buses timed in October",
      file: view("tail", "", ["delay_min"], "", "T1"),
    },
  },
  {
    id: "P5",
    rule: "spreads",
    why: "Page load times before and after, each to its middle and its slowest twentieth",
    files: {
      "README.md": md(
        "# Making our shop's pages load faster",
        "",
        table(
          "Loading time | Middle page (s) | 95 in 100 pages under (s)",
          `Before | ${med(loadA).toFixed(2)} | ${p95(loadA).toFixed(2)}`,
          `After | ${med(loadB).toFixed(2)} | ${p95(loadB).toFixed(2)}`,
        ),
        "",
        "The slowest pages halved once the pictures were made smaller.",
      ),
      "loads.csv": csv("page,when,load_s", [...loadA.map((v, i) => [i + 1, "Before", v]), ...loadB.map((v, i) => [i + 1, "After", v])] as (
        | string
        | number
      )[][]),
    },
    answer: {
      finding: "The slowest pages halved",
      kind: "dots",
      measure: "Loading time, seconds",
      rowIs: "page",
      rowsAre: "pages",
      strong: ["After"],
      title: "The slowest pages opened in half the time with smaller pictures",
      tested: "120 pages before and after",
      file: view("spreads", "", ["load_s"], "when", "T1"),
    },
  },
  {
    id: "P6",
    rule: "cloud",
    why: "A hundred and fifty students from a file, in two years",
    files: {
      "README.md": md(
        "# Sleep and marks",
        "",
        "I asked 150 students how long they slept before the exam. Those who slept longer did better, though the marks were spread widely.",
      ),
      "survey.csv": csv("hours_slept,mark,year", sleep),
    },
    answer: {
      finding: "Those who slept longer did better",
      kind: "cloud",
      measure: "Exam mark",
      rowIs: "student",
      rowsAre: "students",
      strong: [],
      title: "Students who slept longer before the exam did better",
      tested: "150 students asked in one week",
      file: view("cloud", "hours_slept", ["mark"], "", "T1"),
    },
  },
  {
    id: "P7",
    rule: "time",
    why: "Ten days of hourly readings, inside and outside",
    files: {
      "README.md": md(
        "# Is our greenhouse too hot?",
        "",
        `The greenhouse averaged ${mean(hourly.map((r) => r[1])).toFixed(1)} °C and outside ${mean(hourly.map((r) => r[2])).toFixed(1)} °C, and it was warmer at every hour.`,
      ),
      "temps.csv": csv("time,greenhouse_c,outside_c", hourly),
    },
    answer: {
      finding: `The greenhouse averaged ${mean(hourly.map((r) => r[1])).toFixed(1)} °C and outside ${mean(hourly.map((r) => r[2])).toFixed(1)} °C`,
      kind: "lines",
      measure: "Temperature (°C)",
      rowIs: "hour",
      rowsAre: "hours",
      strong: [],
      title: "The greenhouse stayed warmer than outside at every hour",
      tested: "Ten days of hourly readings in June",
      file: view("time", "time", ["greenhouse_c", "outside_c"], "", "T1"),
    },
  },
  {
    id: "P8",
    rule: "names a program uses too",
    why: "A property survey where a column is called valueOf by a spreadsheet export",
    files: {
      "README.md": md(
        "# Which language keeps an object's methods?",
        "",
        table("Method | Calls (thousands)", "toString | 41", "valueOf | 12", "constructor | 7", "hasOwnProperty | 23"),
        "",
        "toString was called most.",
      ),
    },
    answer: {
      finding: "toString was called most",
      kind: "dots",
      measure: "Calls, thousands",
      rows: rowsOf("toString | 41", "hasOwnProperty | 23", "valueOf | 12", "constructor | 7"),
      rowIs: "method",
      rowsAre: "methods",
      strong: ["toString"],
      title: "Our app called toString more than any other method",
      tested: "One day's log",
    },
  },
] satisfies Case[];
