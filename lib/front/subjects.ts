import type { PlotData, Recipe } from "@/lib/graphs/recipe";

/**
 * Three more projects, from subjects that aren't Alex's, for the row under Home's planets (decision 0060). Each is a recipe
 * and its rows, as the graph engine takes them (0046), so a student's own page can have the same graph.
 *
 * MADE UP, all three: the ward, the parish and the students answering don't exist, and the page says so under them. They are
 * nobody's, so nothing here carries a name.
 */
const recipe = (r: Partial<Recipe> & Pick<Recipe, "form" | "y" | "names" | "title">): Recipe => ({
  v: 1, table: "T1", minis: [], facts: [], stated: [], from: { kind: "csv", file: "" }, origin: "person", misses: [], ...r,
});

/** Falls for every 1,000 bed days, April to March. Bay nursing, with a nurse in sight of every bed, started in October. */
const FALLS = [8.1, 9.4, 7.6, 8.8, 9.9, 9.2, 7.0, 5.1, 4.3, 5.6, 4.7, 4.1];
const MONTHS = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"];
/** Burials in the parish, a year each from FIRST_YEAR. */
const BURIALS = [19, 23, 21, 18, 24, 22, 20, 25, 21, 19, 23, 22, 45, 33, 24, 20, 22, 18, 21, 23];
const FIRST_YEAR = 1717, HIGHEST = BURIALS.indexOf(Math.max(...BURIALS));
/** Of the students who work each many hours: how many sleep under seven hours, and how many answered. */
const SLEEP = [["No paid work", 11, 46], ["1 to 8 hours", 8, 25], ["9 to 16 hours", 13, 30], ["Over 16 hours", 18, 24]] as const;

const mean = (l: readonly number[]) => Math.round((l.reduce((a, b) => a + b, 0) / l.length) * 10) / 10;
const year = (y: number) => Date.UTC(y, 0, 1) / 86_400_000;
const F = "Falls for every 1,000 bed days", B = "Burials a year", W = "Paid work a week", U = "Under 7 hours";

const team = mean(FALLS.slice(0, 6)), bay = mean(FALLS.slice(6)), sleeps = SLEEP.map(([, n, of]) => Math.round((n / of) * 100));

export type Subject = { subject: string; work: string; recipe: Recipe; rows: PlotData };

export const SUBJECTS: readonly Subject[] = [
  {
    subject: "Nursing",
    work: "a ward audit from placement",
    recipe: recipe({
      form: "time", x: "Month", y: [F], steps: ["F1", "F2"], centre: "mean",
      names: { Month: "Month", [F]: F, row: "month", F1: "Team nursing", F2: "Bay nursing" },
      title: "Falls dropped when a nurse stayed in each bay",
      facts: [
        { id: "F1", kind: "mean", table: "T1", cols: [F], where: "Month >= Apr and Month <= Sep", value: team, text: String(team), from: "all" },
        { id: "F2", kind: "mean", table: "T1", cols: [F], where: "Month >= Oct and Month <= Mar", value: bay, text: String(bay), from: "all" },
      ],
    }),
    rows: { rows: 12, cols: [{ name: "Month", type: "group", levels: MONTHS, v: MONTHS.map((_, i) => i) }, { name: F, type: "number", dp: 1, v: FALLS.map((v) => Math.round(v * 10)) }] },
  },
  {
    subject: "History",
    work: "burials in a parish register",
    recipe: recipe({
      form: "time", x: "Year", y: [B], mark: "F1",
      names: { Year: "Year", [B]: B, row: "year" },
      title: "Burials doubled the year after the harvest failed",
      facts: [{ id: "F1", kind: "value", table: "T1", cols: [B, "Year"], where: `Year = ${FIRST_YEAR + HIGHEST}`, value: BURIALS[HIGHEST]!, text: String(BURIALS[HIGHEST]), from: "all" }],
    }),
    rows: { rows: BURIALS.length, cols: [{ name: "Year", type: "date", v: BURIALS.map((_, i) => year(FIRST_YEAR + i)) }, { name: B, type: "number", dp: 0, v: BURIALS }] },
  },
  {
    subject: "Psychology",
    work: "a survey of 125 students",
    recipe: recipe({
      form: "shares", x: W, y: [U], strong: "Over 16 hours", mark: "F4",
      names: { row: "student", [W]: W, [U]: U, scale: "Sleep under 7 hours, one dot a student" },
      title: `Short sleep rose with paid work, from ${sleeps[0]}% to ${sleeps[3]}%`,
      facts: SLEEP.map(([band, n, of], i) => ({ id: `F${i + 1}`, kind: "share", table: "T1", cols: [U, W], where: `${W} = ${band} and ${U} = Yes`, value: sleeps[i]!, text: `${sleeps[i]}%`, of, from: "all" })),
    }),
    rows: {
      rows: SLEEP.reduce((n, [, , of]) => n + of, 0),
      cols: [
        { name: W, type: "group", levels: SLEEP.map(([band]) => band), v: SLEEP.flatMap((s, i) => Array<number>(s[2]).fill(i)) },
        { name: U, type: "group", levels: ["No", "Yes"], v: SLEEP.flatMap(([, n, of]) => [...Array<number>(n).fill(1), ...Array<number>(of - n).fill(0)]) },
      ],
    },
  },
];
