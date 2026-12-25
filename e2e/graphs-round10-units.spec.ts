import { test } from "@playwright/test";
import { Graph } from "../components/graphs/draw/scene";
import { measured } from "../lib/graphs/measure";
import { saysUnit } from "../lib/graphs/unit-said";
import { type PlotData, type Recipe } from "../lib/graphs/recipe";
import { is } from "./graphs";

/** A measure whose words hold its unit already never has it written after them again, whoever put it there: the model, the file's heading or a form. */
test("a measure whose words hold its unit already never has it written after them again, whoever put it there", async () => {
  const over = (name: string, unit?: string): string =>
    new Graph(
      { v: 1, form: "marks", names: { v: name }, y: ["v"], title: "", facts: [], stated: [], minis: [] } as unknown as Recipe,
      { rows: 1, cols: [{ name: "v", type: "number", dp: 0, ...(unit ? { unit } : {}), v: [1] }] } as PlotData,
    ).headed(name, unit, true);
  for (const [name, unit] of [
    ["Rubs before the first hole", "rubs"],
    ["Percentage of pupils", "%"],
    ["Percent of households", "%"],
    ["Per cent who came back", "%"],
    ["Sleep hours", "h"],
    ["Hours of sleep", "h"],
    ["Beats a minute", "bpm"],
    ["Beats per minute at rest", "bpm"],
    ["Words per minute", "wpm"],
    ["Decibel level", "dB"],
    ["Degrees of bend", "\u00b0"],
    ["Step count", "steps"],
    ["Daily steps", "steps"],
    ["Milligrams of caffeine", "mg"],
    ["Kilometres run", "km"],
    ["Miles cycled in a week", "miles"],
    ["Miles cycled in a week", "mi"],
    ["Weight (g/m\u00b2)", "g/m\u00b2"],
    ["Cost in pounds", "\u00a3"],
    ["\u00a3 a week", "\u00a3"],
    ["Wait, minutes", "min"],
    ["Pages read", "pages"],
    ["Page count", "pages"],
    ["Speed in mph", "mph"],
    ["Years since the last flood", "years"],
    ["Kilowatts drawn", "kW"],
    ["Price in pence", "p"],
    ["Euros spent", "\u20ac"],
    ["Pore width, \u00b5m", "\u00b5m"],
    ["Total for the whole year", "the whole year"],
  ] as const) {
    is(`${name} says ${unit}`, saysUnit(name, unit));
    is(`${name} is written once`, over(name, unit) === name, over(name, unit));
  }
  for (const [name, unit] of [
    ["Runs per minute", "min"],
    ["Speed in the first second", "s"],
    ["Distance in 12 minutes", "min"],
    ["Distance after ten minutes", "min"],
    ["Wait at the desk", "min"],
    ["Mass left", "g"],
    ["Memory score", "m"],
    ["Heart rate", "bpm"],
    ["Share of the day", "%"],
    ["Passes completed", "%"],
    ["Grain yield", "g"],
    ["Height", "m"],
    ["Pagers sold", "pages"],
    ["Temperature", "\u00b0C"],
    ["Cost a head", "\u00a3"],
  ] as const) {
    is(`${name} doesn't say ${unit}`, !saysUnit(name, unit));
    is(`${name} has its unit`, over(name, unit) !== name, over(name, unit));
  }
  for (const [typed, name, unit] of [
    ["Rubs before the first hole, in rubs", "Rubs before the first hole"],
    ["Pages read, number of pages", "Pages read"],
    ["Minutes waited, in minutes", "Minutes waited", "min"],
    ["Visits a week, visits, count", "Visits a week"],
    ["Bird calls heard, calls", "Bird calls heard"],
    ["Knee bend, degrees", "Knee bend", "\u00b0"],
    ["Clay in each sample, %", "Clay in each sample", "%"],
    ["Time to finish, left hand", "Time to finish, left hand"],
    ["Score, out of 20", "Score, out of 20"],
    ["Yield, per plant", "Yield, per plant"],
  ] as const) {
    const m = measured(typed);
    is(`${typed} is ${name}`, m.name === name && (unit === undefined || m.unit === unit), JSON.stringify(m));
  }
});
