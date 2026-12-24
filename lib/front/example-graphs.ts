import { demoExhbts } from "@/lib/exhbt";
import type { ChartOf } from "@/lib/exhbt/charts";
import type { PlotData, Recipe } from "@/lib/graphs/recipe";
import { ESSAY_DATES, GALAXIES, PLANETS, SESSIONS, WINTER_DAYS } from "./example-data";

/**
 * The example's graphs, as the graph engine takes them: a recipe and its rows (decision 0046). The titles and the numbers
 * in them are Alex's approved words, read from lib/exhbt.ts. The rows are lib/front/example-data.ts, all made up.
 * components/front/ExampleGraph.tsx draws them.
 */
export type ExampleKey = "small-planets" | "power-demand" | "galaxy-distances" | "volunteer-rota";
export type GraphKey = ExampleKey | "essay";

/** The four projects, in the order the drawing shows them. */
export const EXAMPLES: readonly ExampleKey[] = ["small-planets", "power-demand", "galaxy-distances", "volunteer-rota"];

const docOf = (key: ExampleKey) => demoExhbts.find((e) => e.slug === key)!.doc;
/** What a project found, in the words Alex approved: the last step of its flow. Its title on every public page. */
export const foundTitle = (key: ExampleKey): string => docOf(key).flow.at(-1)!.step;
/**
 * The graph the site draws today, as components/front/Bars.tsx takes it: the project's own, or for the rota, which has none,
 * its average sessions, worked out from the made-up rows.
 */
export function barsOf(key: ExampleKey): ChartOf<"bar"> | ChartOf<"beforeAfter"> {
  const own = docOf(key).sections.find((s) => s.kind === "graph")?.chart;
  if (own && (own.kind === "bar" || own.kind === "beforeAfter")) return own;
  const average = (holiday: number) => {
    const people = SESSIONS.people.filter((_, i) => SESSIONS.holiday[i] === holiday);
    return Math.round(people.reduce((a, b) => a + b, 0) / people.length);
  };
  return { kind: "bar", title: "Average number of people at a session", highlight: 1, rows: [{ label: "Term time", value: average(0) }, { label: "School holidays", value: average(1) }] };
}

const day = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;
const recipe = (r: Partial<Recipe> & Pick<Recipe, "form" | "y" | "names" | "title">): Recipe => ({
  v: 1, table: "T1", minis: [], facts: [], stated: [], from: { kind: "csv", file: "" }, origin: "person", misses: [], ...r,
});

type Drawn = { recipe: Recipe; rows: PlotData };

/**
 * The test planets that were found, by either filter. The engine has two shades for a cloud's groups, so a third group, the
 * ones both filters missed, would be drawn as if both had found them. Home's own cloud (cloud.ts) has them, in grey.
 */
const FOUND = PLANETS.found.flatMap((f, i) => (f === 2 ? [] : [i]));
const foundOf = (l: readonly number[]) => FOUND.map((i) => l[i]!);
/** Every fifth of the ones both filters found is here, and all that only the per-star filter did. */
const FOUND_OF = FOUND.reduce((n, i) => n + (PLANETS.found[i] === 0 ? 5 : 1), 0);
const MAKE: Record<GraphKey, () => Drawn> = {
  "small-planets": () => ({
    recipe: recipe({
      form: "cloud", x: "Noise", y: ["Size"], by: "Found", log: ["x", "y"], mark: "F1", strong: "Per-star filter only",
      names: { Noise: "Star’s noise, parts per million", Size: "Size, Earths", Found: "Found by", row: "test planet" },
      title: foundTitle("small-planets"),
      facts: [{ id: "F1", kind: "count", table: "T1", cols: ["Found"], where: "Found = Per-star filter only", value: 720, text: "720", from: "all" }],
      thin: { shown: FOUND.length, of: FOUND_OF, how: "even" },
    }),
    rows: {
      rows: FOUND.length,
      cols: [
        { name: "Noise", type: "number", dp: 1, v: foundOf(PLANETS.noise) },
        { name: "Size", type: "number", dp: 3, v: foundOf(PLANETS.size) },
        { name: "Found", type: "group", levels: ["Both filters", "Per-star filter only"], v: foundOf(PLANETS.found) },
      ],
    },
  }),
  "power-demand": () => ({
    recipe: recipe({
      form: "calendar", x: "Day", y: ["Error"], by: "Forecast", strong: "With heat-loss term",
      names: { Day: "Day", Error: "Forecast error", Forecast: "Forecast", row: "forecast" },
      title: foundTitle("power-demand"),
    }),
    rows: {
      rows: WINTER_DAYS.heat.length * 2,
      cols: [
        { name: "Day", type: "date", v: [...WINTER_DAYS.calendar, ...WINTER_DAYS.heat].map((_, i) => day(WINTER_DAYS.from) + (i % WINTER_DAYS.heat.length)) },
        { name: "Error", type: "number", unit: "%", dp: 2, v: [...WINTER_DAYS.calendar, ...WINTER_DAYS.heat] },
        { name: "Forecast", type: "group", levels: ["Calendar-only model", "With heat-loss term"], v: [...WINTER_DAYS.calendar.map(() => 0), ...WINTER_DAYS.heat.map(() => 1)] },
      ],
    },
  }),
  "galaxy-distances": () => ({
    recipe: recipe({
      form: "cloud", x: "Redshift", y: ["Error"], by: "Method", strong: "Gradient boosting",
      names: { Redshift: "Redshift", Error: "Error in redshift", Method: "Method", row: "estimate" },
      title: foundTitle("galaxy-distances"),
    }),
    rows: {
      rows: GALAXIES.redshift.length * 2,
      cols: [
        { name: "Redshift", type: "number", dp: 4, v: [...GALAXIES.redshift, ...GALAXIES.redshift] },
        { name: "Error", type: "number", dp: 4, v: [...GALAXIES.template, ...GALAXIES.boosted] },
        { name: "Method", type: "group", levels: ["Template fitting", "Gradient boosting"], v: [...GALAXIES.template.map(() => 0), ...GALAXIES.boosted.map(() => 1)] },
      ],
    },
  }),
  "volunteer-rota": () => ({
    recipe: recipe({
      form: "calendar", x: "Day", y: ["People"], by: "When", strong: "School holidays",
      names: { Day: "Day", People: "People", When: "When", row: "session" },
      title: foundTitle("volunteer-rota"),
    }),
    rows: {
      rows: SESSIONS.people.length,
      cols: [
        { name: "Day", type: "date", v: SESSIONS.people.map((_, i) => day(SESSIONS.from) + Math.floor(i / 2) * 7 + (i % 2) * 3) },
        { name: "People", type: "number", dp: 0, v: SESSIONS.people },
        { name: "When", type: "group", levels: ["Term time", "School holidays"], v: SESSIONS.holiday },
      ],
    },
  }),
  essay: () => ({
    recipe: recipe({ form: "dated", x: "Date", y: [], names: { Date: "Date", row: "date" }, title: "The fire, the commission and the election" }),
    rows: {
      rows: ESSAY_DATES.length,
      cols: [
        { name: "Date", type: "date", v: ESSAY_DATES.map((d) => day(d.day)) },
        { name: "Event", type: "label", text: ESSAY_DATES.map((d) => d.what) },
      ],
    },
  }),
};

const made = new Map<GraphKey, Drawn>();
/** The recipe and rows of one graph, made once. */
export function graphOf(key: GraphKey): Drawn {
  const had = made.get(key);
  if (had) return had;
  const now = MAKE[key]();
  made.set(key, now);
  return now;
}
