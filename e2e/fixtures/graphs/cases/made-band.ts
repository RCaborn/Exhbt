/** Made-up tables of a middle value with a low and a high at each step, for test/form-band.mts. */
import type { Told } from "@/lib/graphs/forms/types";
export type Case = {
  name: string;
  file: string;
  rows: (string | number)[][];
  report: string;
  told: Partial<Told> & { title: string };
  /** The cell an edit has to turn before the title is untrue. */ edit?: { part: string; row: number; to: number };
};
const wob = (i: number, k = 1) => Math.sin(i * 2.7 * k) * 0.6 + Math.sin(i * 1.3 + k) * 0.4,
  f = (v: number, d = 1) => Number(v.toFixed(d)),
  years = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
export const CASES: Case[] = [
  {
    name: "lake",
    file: "lake.csv",
    rows: [
      ["Year", "Average (\u00b0C)", "Lowest buoy (\u00b0C)", "Highest buoy (\u00b0C)"],
      ...years(1990, 2023).map((y, i) => {
        const m = 14.9 + 0.07 * i + 0.4 * wob(i);
        return [y, f(m), f(m - 1 - 0.3 * Math.abs(wob(i, 2))), f(m + 1 + 0.4 * Math.abs(wob(i, 3)))];
      }),
    ],
    report:
      "# The lake is warming\n\nSummer surface temperature was higher in the last ten years than in the 1990s. The table has each year's average with the lowest and highest of 12 buoys.\n",
    told: {
      title: "The lake's summer surface is warmer than in the 1990s",
      measure: "Summer surface temperature, \u00b0C",
      rowIs: "year",
      rowsAre: "years",
    },
    edit: { part: "mid", row: 2, to: 90 },
  },
  {
    name: "trial",
    file: "trial.csv",
    rows: [
      ["Week", "Group", "Mean pain score", "SE", "n"],
      ...[0, 2, 4, 6, 8, 10, 12].flatMap((w, i) => [
        [w, "Exercise", f(6.4 - 0.42 * i + 0.1 * wob(i)), f(0.3 + 0.02 * i, 2), 41],
        [w, "Leaflet", f(6.3 - 0.13 * i + 0.1 * wob(i, 2)), f(0.3 + 0.02 * i, 2), 39],
      ]),
    ],
    report: "# Exercise for sore knees\n\nEighty people were given twelve weeks of exercise classes or a leaflet. Pain was scored from 0 to 10.\n",
    told: {
      title: "Pain fell further with exercise than with a leaflet",
      measure: "Pain score",
      rowIs: "week",
      rowsAre: "weeks",
      strong: ["Exercise"],
    },
    edit: { part: "mid", row: 12, to: 9 },
  },
  {
    name: "months",
    file: "climate.csv",
    rows: [
      ["Month", "Mean min (\u00b0C)", "Mean (\u00b0C)", "Mean max (\u00b0C)"],
      ...["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map((n, i) => {
        const m = 10.5 - 6.4 * Math.cos(((i - 0.6) / 12) * 2 * Math.PI);
        return [n, f(m - 3.4), f(m), f(m + 3.9)];
      }),
    ].map((r, i) => (i ? r : ["Month", "Lowest (\u00b0C)", "Mean (\u00b0C)", "Highest (\u00b0C)"])),
    report: "# Weather at the school station\n\nThirty years of readings from the school's own station.\n",
    told: { title: "July and August are the warmest months", measure: "Temperature, \u00b0C", rowIs: "month", rowsAre: "months" },
    edit: { part: "mid", row: 0, to: 40 },
  },
  {
    name: "forecast",
    file: "forecast.csv",
    rows: [
      ["Year", "Central forecast (thousand homes)", "Low", "High"],
      ...years(2025, 2040).map((y, i) => [y, f(212 + 6.1 * i, 0), f(212 + 6.1 * i - 3 - 4.2 * i, 0), f(212 + 6.1 * i + 3 + 5.6 * i, 0)]),
    ],
    report: "# How many homes the city will need\n\nI ran the council's model with low, central and high birth rates.\n",
    told: { title: "The city will need more homes every year to 2040", measure: "Homes needed", rowIs: "year", rowsAre: "years" },
    edit: { part: "mid", row: 15, to: 100 },
  },
  {
    name: "cars",
    file: "cars.csv",
    rows: [
      ["Age of car (years)", "Median price (\u00a3)", "Lower quartile (\u00a3)", "Upper quartile (\u00a3)"],
      ...Array.from({ length: 13 }, (_, i) => {
        const m = 21000 * 0.84 ** i;
        return [i + 1, Math.round(m / 50) * 50, Math.round((m * 0.8) / 50) * 50, Math.round((m * 1.26) / 50) * 50];
      }),
    ],
    report: "# What a used car costs\n\nI collected 2,900 adverts for one model and took the middle price at each age.\n",
    told: { title: "A used car lost most of its price by age 13", measure: "Price", rowIs: "age", rowsAre: "ages" },
    edit: { part: "mid", row: 12, to: 40000 },
  },
  {
    name: "polls",
    file: "polls.csv",
    rows: [
      ["Date", "Average support (%)", "Lowest poll (%)", "Highest poll (%)"],
      ...Array.from({ length: 26 }, (_, i) => {
        const d = new Date(Date.UTC(2023, 0, 9 + i * 14)),
          m = 44 - 0.42 * i + 1.1 * wob(i);
        return [d.toISOString().slice(0, 10), f(m), f(m - 2.4 - Math.abs(wob(i, 2))), f(m + 2.2 + Math.abs(wob(i, 3)))];
      }),
    ],
    report: "# Support for the scheme\n\nEvery fortnight I averaged the polls published in it.\n",
    told: { title: "Support for the scheme fell through 2023", measure: "Support, %", rowIs: "fortnight", rowsAre: "fortnights" },
    edit: { part: "mid", row: 25, to: 80 },
  },
  {
    name: "river",
    file: "river.csv",
    rows: [
      ["Day", "Median depth (cm)", "P10 (cm)", "P90 (cm)"],
      ...Array.from({ length: 90 }, (_, i) => {
        const m = 62 + 88 * Math.exp(-(((i - 38) / 9) ** 2)) + 5 * wob(i);
        return [i + 1, f(m, 0), f(m * 0.82 - 3, 0), f(m * 1.2 + 4, 0)];
      }),
    ],
    report:
      "# Modelling one flood\n\nI ran the model 500 times with different rain. The table gives the middle depth each day and the 10th and 90th percentiles.\n",
    told: { title: "The model's river peaks on day 39", measure: "Depth, cm", rowIs: "day", rowsAre: "days" },
    edit: { part: "mid", row: 4, to: 400 },
  },
  {
    name: "seedlings",
    file: "growth.csv",
    rows: [
      ["Day", "Light", "Mean height (mm)", "SD (mm)"],
      ...[3, 6, 9, 12, 15, 18, 21].flatMap((d) =>
        [
          ["Red", 5.2],
          ["White", 4.1],
          ["Green", 2.3],
        ].map(([n, k]) => [d, n as string, f((k as number) * d, 0), f(1 + 0.09 * (k as number) * d, 1)]),
      ),
    ],
    report: "# Cress under coloured light\n\nTwenty seedlings under each light, measured every three days.\n",
    told: { title: "Cress grew tallest under red light", measure: "Height, mm", rowIs: "day", rowsAre: "days", strong: ["Red"] },
    edit: { part: "mid", row: 18, to: 1 },
  },
];
export const NOT: { name: string; file: string; rows: (string | number)[][]; report: string }[] = [
  {
    name: "a named row for each estimate",
    file: "odds.csv",
    rows: [
      ["Factor", "Odds ratio", "Lower", "Upper"],
      ["Age", 1.2, 1.0, 1.4],
      ["Smoking", 2.1, 1.6, 2.8],
      ["Diet", 0.9, 0.7, 1.1],
      ["Sleep", 0.8, 0.6, 1.0],
      ["Income", 1.1, 0.9, 1.3],
      ["Work", 1.0, 0.8, 1.2],
      ["Travel", 1.3, 1.1, 1.6],
    ],
    report: "# Risks\n\nOdds.\n",
  },
  {
    name: "opening and closing prices",
    file: "px.csv",
    rows: [
      ["Date", "Open", "High", "Low", "Close"],
      ...Array.from({ length: 12 }, (_, i) => [`2024-01-${String(i + 1).padStart(2, "0")}`, 100 + i, 104 + i, 98 + i, 102 + i]),
    ],
    report: "# Shares\n\nPrices.\n",
  },
  {
    name: "limits that never move",
    file: "spc.csv",
    rows: [["Hour", "Mean weight", "Lower limit", "Upper limit"], ...Array.from({ length: 12 }, (_, i) => [i + 1, f(50 + wob(i)), 47, 53])],
    report: "# Filling\n\nLimits.\n",
  },
  {
    name: "a low and a high that don't hold the middle",
    file: "odd.csv",
    rows: [["Year", "Average", "Lowest", "Highest"], ...years(2000, 2010).map((y, i) => [y, 40 + i, 5, 9 + i])],
    report: "# Odd\n\nYears.\n",
  },
  {
    name: "a line with nothing round it",
    file: "line.csv",
    rows: [["Year", "Average"], ...years(2000, 2012).map((y, i) => [y, 40 + i])],
    report: "# Line\n\nYears.\n",
  },
];
