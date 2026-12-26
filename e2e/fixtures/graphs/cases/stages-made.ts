import { asTheirs } from "@/lib/graphs/as-theirs";
import type { Checked } from "@/components/graphs/draw";
import { dice } from "./made";
import { ask, plan, withFile, wrote } from "./r15-asked-kit";
import { everyGraph } from "./r16-shape-kit";

/** Small made-up graphs in every shape that can be asked for (forms/asked.ts), for the tests of "How it was done": numbers copied from a report, and numbers worked out from a file. */
type Some = Parameters<typeof plan>[0];
export async function askedMade(): Promise<Record<string, Checked>> {
  const out: Record<string, Checked> = {},
    d = dice(16),
    near = (mid: number, by: number) => Math.round((mid + (d.next() - 0.5) * by) * 10) / 10,
    put = (name: string, m: Awaited<ReturnType<typeof wrote>>, p: Some) => {
      const q = ask(m, p);
      if (!q.g) throw new Error(`${name}: ${q.cant}`);
      out[name] = q.g;
    };

  // Copied from a report: nothing is known of any readings.
  put("dots", await wrote("Oak held 48 kg, ash 41 kg, beech 39 kg and pine 22 kg before breaking."), {
    title: "Oak held the most",
    measure: "Load at breaking, kg",
    oneIs: "wood",
    strong: ["Oak"],
    rows: [
      ["Oak", "48"],
      ["Ash", "41"],
      ["Beech", "39"],
      ["Pine", "22"],
    ],
  });
  put("dots-limit", await wrote("The north room had 0.8% daylight, the south room 3.1% and the hall 2.4%. The guideline is 2%."), {
    title: "The north room falls below the guideline",
    measure: "Daylight, %",
    oneIs: "room",
    strong: ["North"],
    limit: { low: "2", name: "Guideline" },
    rows: [
      ["North", "0.8"],
      ["South", "3.1"],
      ["Hall", "2.4"],
    ],
  });
  put("pairs", await wrote("Class A went from 41 to 58, class B from 44 to 49 and class C from 39 to 37."), {
    kind: "pairs",
    title: "Class A gained the most",
    measure: "Mean score",
    across: ["Autumn", "Summer"],
    oneIs: "class",
    strong: ["Class A"],
    rows: [
      ["Class A", "41", "58"],
      ["Class B", "44", "49"],
      ["Class C", "39", "37"],
    ],
  });
  put("sides", await wrote("Town scored 3.1 for parking and 4.2 for safety. Village scored 4.4 for parking and 4.6 for safety."), {
    kind: "sides",
    title: "Safety scored above parking in both places",
    measure: "Score out of 5",
    across: ["Parking", "Safety"],
    oneIs: "place",
    rows: [
      ["Town", "3.1", "4.2"],
      ["Village", "4.4", "4.6"],
    ],
  });
  put("line", await wrote("The rate was 3 at 10 °C, 6 at 20 °C, 11 at 30 °C, 14 at 40 °C and 5 at 50 °C."), {
    kind: "lines",
    title: "The enzyme worked fastest at 40 °C",
    measure: "Bubbles a minute",
    across: ["10", "20", "30", "40", "50"],
    acrossName: "Temperature, °C",
    strong: ["40"],
    rows: [["Rate", "3", "6", "11", "14", "5"]],
  });
  put("lines", await wrote("Site A had 12, 15, 21 and 26 birds in the four years from 2019. Site B had 14, 13, 11 and 9."), {
    kind: "lines",
    title: "Site A gained birds while site B lost them",
    measure: "Birds counted",
    across: ["2019", "2020", "2021", "2022"],
    acrossName: "Year",
    oneIs: "site",
    strong: ["Site B"],
    rows: [
      ["Site A", "12", "15", "21", "26"],
      ["Site B", "14", "13", "11", "9"],
    ],
  });
  put("whole", await wrote("Of 60 faults 31 were loose wires, 17 blown fuses and 12 broken switches."), {
    kind: "whole",
    title: "Loose wires were behind most faults",
    measure: "Faults",
    across: ["Loose wire", "Blown fuse", "Broken switch"],
    strong: ["Loose wire"],
    rows: [["Faults", "31", "17", "12"]],
  });
  put("wholes", await wrote("In 2021 the bill was 50% wages, 30% stock and 20% rent. In 2024 it was 38% wages, 37% stock and 25% rent."), {
    kind: "whole",
    title: "Wages took less of the bill",
    measure: "Share of the bill, %",
    across: ["Wages", "Stock", "Rent"],
    strong: ["Wages"],
    rows: [
      ["2021", "50", "30", "20"],
      ["2024", "38", "37", "25"],
    ],
  });
  put("shares", await wrote("24 of 60 first years and 45 of 58 third years had voted."), {
    kind: "shares",
    title: "More third years had voted",
    measure: "Share who voted",
    oneIs: "year group",
    strong: ["Third years"],
    rows: [
      ["First years", "24", "60"],
      ["Third years", "45", "58"],
    ],
  });
  put("dates", await wrote("The pond was dug in 1987, lined in 1994, drained in 2003 and planted again in 2011."), {
    kind: "dates",
    title: "The pond was drained once",
    measure: "Year",
    strong: ["Drained"],
    rows: [
      ["Dug", "1987"],
      ["Lined", "1994"],
      ["Drained", "2003"],
      ["Planted again", "2011"],
    ],
  });

  // Worked out from a file, so the readings are there.
  const plots: (string | number)[][] = [["plot", "feed", "week", "height_cm", "flowered"]];
  for (let i = 0; i < 48; i++) {
    const fed = i % 2,
      week = 1 + (Math.floor(i / 2) % 4);
    plots.push([`P${i + 1}`, fed ? "Fed" : "Plain", week, near((fed ? 7 : 5) * week, 4), d.next() < (fed ? 0.7 : 0.35) ? "yes" : "no"]);
  }
  const m = await withFile("plots.csv", plots, "I measured 48 plots, half of them fed, over four weeks. A fair height is 20 cm.");
  put("file-averages", m, {
    title: "Fed plots grew taller",
    measure: "Height, cm",
    strong: ["Fed"],
    file: { table: "T1", y: "height_cm", by: "feed", how: "average" },
  });
  put("file-average-lines", m, {
    kind: "lines",
    title: "Fed plots pulled ahead week by week",
    measure: "Height, cm",
    acrossName: "Week",
    strong: ["Fed"],
    limit: { low: "20", name: "Fair height" },
    file: { table: "T1", y: "height_cm", x: "week", by: "feed", how: "average" },
  });
  put("file-average-pairs", m, {
    kind: "pairs",
    title: "The gap was there in every week",
    measure: "Height, cm",
    file: { table: "T1", y: "height_cm", x: "feed", by: "week", how: "average" },
  });
  put("file-shares", m, {
    kind: "shares",
    title: "More of the fed plots flowered",
    measure: "Share that flowered",
    strong: ["Fed"],
    file: { table: "T1", y: "flowered", by: "feed", how: "share", values: ["yes"] },
  });
  put("file-counts", m, {
    title: "Each group had as many plots",
    measure: "Plots",
    strong: ["Fed"],
    file: { table: "T1", y: "", by: "feed", how: "count" },
  });
  put("file-totals", m, {
    title: "Fed plots grew more in all",
    measure: "Height added up, cm",
    strong: ["Fed"],
    file: { table: "T1", y: "height_cm", by: "feed", how: "sum" },
  });
  const legs: (string | number)[][] = [["runner", "leg_cm", "stride_cm"]];
  for (let i = 0; i < 30; i++) {
    const leg = near(88, 20);
    legs.push([`R${i + 1}`, leg, near(leg * 1.3, 12)]);
  }
  put("file-cloud", await withFile("legs.csv", legs, "I drew a line of best fit through the 30 runners. The correlation was strong."), {
    kind: "cloud",
    title: "Longer legs went with longer strides",
    measure: "Stride, cm",
    acrossName: "Leg, cm",
    oneIs: "runner",
    file: { table: "T1", y: "stride_cm", x: "leg_cm" },
  });
  return out;
}

/** A student's own graph drawn again, one in each way of drawing that has one, the last of its sets picked out where there are several. */
export async function theirsMade(): Promise<Record<string, Checked>> {
  const out: Record<string, Checked> = {};
  for (const { table } of await everyGraph()) {
    const sets = table.theirs?.sets ?? [],
      many = sets.map((s) => s.name).filter(Boolean),
      q = asTheirs(table, { title: "What the graph shows", ...(many.length > 1 ? { strong: [many.at(-1)!] } : {}) });
    if ("cant" in q) continue;
    const r = q.g.recipe.set!,
      key = `theirs-${[...new Set(r.drawn as string[])].join("-").replace(/ /g, "-")}${sets.length > 1 ? "-several" : ""}${r.guideName0 ? "-guide" : ""}`;
    out[key] ??= q.g;
  }
  return out;
}
