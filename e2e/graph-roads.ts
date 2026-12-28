import type { AskedPlan } from "../lib/graphs/asked-plan";
import type { EyeAnswer } from "../lib/graphs/eye-ask";
import type { MainAnswer } from "../lib/graphs/main-ask";

/**
 * A plan for each project in e2e/fixtures/graphs/roads, as Haiku's would be in the question's present shape: the simplest graph
 * of the finding under a title with its number, and the first special picture on the list beside it. Written by hand, and no call was ever made for them.
 */

const EMPTY: AskedPlan = {
  result: "", needs: [], finding: "", proof: "One mark stands well above the rest.", kind: "dots", title: "", measure: "",
  file: { table: "", y: [], over: "", times: "", x: "", by: "", how: "", values: [], step: "", called: [], leaveOut: [], rowIs: "" },
  rows: [], across: [], acrossName: "",
  scale: "", limit: { low: "", high: "", name: "", on: "" }, strong: [], note: { text: "", on: "", at: "" }, oneIs: "", tested: "", also: ["O1"],
};
const typed = (title: string, measure: string, oneIs: string, rows: Record<string, string>): AskedPlan => ({ ...EMPTY, finding: title, title, measure, oneIs, rows: Object.entries(rows).map(([name, v]) => ({ name, values: [v] })) });
const averaged = (title: string, measure: string, y: string, x: string): AskedPlan => ({ ...EMPTY, finding: title, title, measure, oneIs: "person", file: { ...EMPTY.file, table: "T1", y: [y], x, how: "average" } });

export const ROAD_PLANS: Record<string, AskedPlan> = {
  "union-election-odds": typed("Society members had 4.4 times the odds of voting in the union election", "Times the odds of voting", "group", { "In a society": "4.408", "Lives in halls": "1.699", "Final year": "1.255", "International student": "1.053", "Paid job, 12+ hours a week": "0.495" }),
  "gym-members-staying": averaged("Members on the free induction stayed 35.6 weeks on average", "Average weeks followed", "weeks_followed", "joining_offer"),
  "falls-screening": averaged("The 42 people who later fell were slower to stand and walk", "Average time, seconds", "tug_seconds", "fell_within_6_months"),
  "drinking-fountains": typed("Inner London had 13.7 drinking fountains for every 100,000 residents", "Fountains for every 100,000 residents", "part of London", { "Inner London": "13.7", "Outer London": "4.8" }),
  "advice-network": typed("One adviser held most of the links between the two offices", "Links between the offices", "group", { "Through S14": "15", "Without S14": "5" }),
  "corrie-aspect": typed("Two in three corries face between north and east", "Corries", "direction", { "North to east": "40", "South to west": "3" }),
  "soil-texture": typed("River field soil held 28% clay and the top field 11%", "Average clay, %", "field", { "River field": "28", "Top field": "11" }),
  "extension-programme": typed("A steel frame 24 days late held up everything after it", "Days late at the finish", "task", { Roof: "42", Windows: "42", "Steel frame": "24", Handover: "20", Slab: "5" }),
  "renting-timeline": typed("12 Acts gave private renters protection and 5 took it away", "Acts since 1915", "group", { "More protection": "12", "Less protection": "5" }),
  "cafe-profit-bridge": typed("Food sales cost the café £14,600 of profit", "Effect on the year's profit, £", "line", { "Drinks sales": "7250", "Room hire": "-3600", "Gas and electricity": "-5450", Wages: "-9300", "Food sales": "-14600" }),
  "knee-angle-agreement": typed("The phone app read knee bend 2.5 degrees higher than the clinic goniometer", "Average knee bend, degrees", "reading", { "Average difference": "2.5", "Worth acting on": "5" }),
};

/** Both answers about so many pictures: the look takes this one and calls every one of them right, and the check finds the project's result in each. */
export const eyeFor = (letter: string, of: number): { look: EyeAnswer; main: MainAnswer } => ({
  look: {
    pictures: [..."ABCD"].slice(0, of).map((l) => ({ letter: l, told: "", shows: "yes" as const, untrue: [] })),
    best: letter,
    why: "Its marks show the finding.",
  },
  main: {
    asked: "", result: "The project's own result.", needs: ["every group"], better: "",
    pictures: [..."ABCD"].slice(0, of).map((l) => ({ letter: l, holds: ["every group"], lacks: [], shows: "main" as const })),
  },
});

/* eslint-disable @typescript-eslint/no-explicit-any -- an answer to an older question */
/** One of the answers in e2e/fixtures/graphs/haiku48.json, given to the question of 24 December, in the question's present shape. */
export const asNow = (old: any): AskedPlan => ({
  ...EMPTY, finding: old.finding, proof: old.finding, kind: old.kind, title: old.title, measure: old.measure, rows: old.rows, across: old.across, acrossName: old.acrossName,
  limit: { low: old.limit.value, high: old.limit.value, name: old.limit.name, on: old.limit.on }, strong: old.strong, oneIs: old.rowIs, tested: old.tested, also: [],
});

/** The first and the last bytes of a PNG of this size, with as many as it is told in all: what the server reads of one. In base64. */
export function pngOf(w: number, h: number, bytes = 1_200): string {
  const b = Buffer.alloc(Math.max(bytes, 45));
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  b.writeUInt32BE(w, 16);
  b.writeUInt32BE(h, 20);
  b.set([0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82], b.length - 12);
  return b.toString("base64");
}
