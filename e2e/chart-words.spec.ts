import { expect, test } from "@playwright/test";
import { liftOver } from "../components/charts/themed/over";
import { changesOf, fmtValue, inShares, namedIn, namesTitle, rowName, unitOnce } from "../lib/exhbt/charts";
import { loose, tied } from "../lib/exhbt/tied";

// How a plain chart prints its numbers and says its unit. No page is opened. What the drawing makes of it is in e2e/themes-project.spec.ts.

test("a value is printed with its unit where a reader would write it", () => {
  const said = [fmtValue(1250, "£"), fmtValue(1250, "£ per m²"), fmtValue(-4, "£"), fmtValue(18, "%"), fmtValue(18, "%", true), fmtValue(4, "min"), fmtValue(4.5, "°C"), fmtValue(1234.5)];
  expect(said).toEqual(["£1,250", "£1,250 per m²", "−£4", "18%", "+18%", "4 min", "4.5°C", "1,234.5"]);
});

test("a unit of one letter has its space, one that stands for a count doesn't, and pence have two figures", () => {
  expect([fmtValue(3.58, "m"), fmtValue(9.9, "s"), fmtValue(2, "g"), fmtValue(5, "V")]).toEqual(["3.58 m", "9.9 s", "2 g", "5 V"]);
  expect([fmtValue(45, "p"), fmtValue(3, "x"), fmtValue(12, "k"), fmtValue(1.5, "M"), fmtValue(3, "×")]).toEqual(["45p", "3x", "12k", "1.5M", "3×"]);
  expect([fmtValue(47.3, "£"), fmtValue(47.3, "£ per hour"), fmtValue(-0.5, "£"), fmtValue(47, "£"), fmtValue(47.25, "£")]).toEqual(["£47.30", "£47.30 per hour", "−£0.50", "£47", "£47.25"]);
  // Thousands and millions aren't pence.
  expect([fmtValue(2.5, "£m"), fmtValue(12.5, "£k")]).toEqual(["£2.5m", "£12.5k"]);
});

test("a short unit stands at every mark, and a long one is said once, by the axis", () => {
  const c = (unit?: string, yTitle?: string, title = "Audit results") => ({ title, unit, yTitle });
  expect(unitOnce(c("%"))).toEqual({ mark: "%", axis: undefined });
  expect(unitOnce(c("min", "Average wait"))).toEqual({ mark: "min", axis: "Average wait" });
  expect(unitOnce(c())).toEqual({ mark: undefined, axis: undefined });
  expect(unitOnce(c("charts out of 40"))).toEqual({ mark: undefined, axis: "Charts out of 40" });
  expect(unitOnce(c("charts out of 40", "Filled in"))).toEqual({ mark: undefined, axis: "Filled in (charts out of 40)" });
  // A title or an axis that says it already isn't repeated.
  expect(unitOnce(c("charts out of 40", undefined, "Charts out of 40 filled in"))).toEqual({ mark: undefined, axis: undefined });
  expect(unitOnce(c("km per hour", "Speed, km per hour"))).toEqual({ mark: undefined, axis: "Speed, km per hour" });
  // Money keeps its sign at the mark, and a unit such as km keeps its small letter.
  expect(unitOnce(c("£ per m²"))).toEqual({ mark: "£", axis: "£ per m²" });
  expect(unitOnce(c("km per hour"))).toEqual({ mark: undefined, axis: "km per hour" });
});

test("a unit the title or the axis says in other words isn't said again", () => {
  const c = (unit: string, title: string, yTitle?: string) => unitOnce({ title, unit, yTitle });
  expect(c("£ per square metre", "House prices near the line", "Mean price per square metre (£)")).toEqual({ mark: "£", axis: "Mean price per square metre (£)" });
  expect(c("mg/100cm3", "Vitamin C over a week", "mg per 100 cm³")).toEqual({ mark: undefined, axis: "mg per 100 cm³" });
  // Half of a unit is not the unit.
  expect(c("mg per 100 ml", "Vitamin C, mg")).toEqual({ mark: undefined, axis: "mg per 100 ml" });
  expect(c("charts out of 40", "Charts done", "Charts")).toEqual({ mark: undefined, axis: "Charts (charts out of 40)" });
});

test("a graph's names don't have their own title over them, and its only row isn't named twice", () => {
  expect(namesTitle("Day", ["Day 0", "Day 1", "Day 7"])).toBeUndefined();
  expect(namesTitle("Word", ["Neutral word", "Swear word"])).toBeUndefined();
  expect(namesTitle("Day", ["Monday", "Tuesday"])).toBe("Day");
  expect(namesTitle("Hole size", ["4 mm", "8 mm"])).toBe("Hole size");
  expect(namesTitle(undefined, ["4 mm", "8 mm"])).toBeUndefined();
  expect(namesTitle("Day", ["Day 0"])).toBe("Day");
  expect(rowName("Runs that went red", "Runs that went red, of 50", 1)).toBe("");
  expect(rowName("Runs that went red", "Runs that went red, of 50", 2)).toBe("Runs that went red");
  expect(rowName("All patients", "Missed appointments", 1)).toBe("All patients");
});

test("how far a row changed stands beside it, where that is a fair thing to say", () => {
  const rows = (...pairs: [number, number][]) => pairs.map(([before, after]) => ({ before, after }));
  expect(changesOf({ title: "Waiting time", unit: "min", rows: rows([42, 31], [30, 33], [30, 30], [0, 4]) })).toEqual(["−26%", "+10%", "0%", undefined]);
  // One thing measured twice, however small, and measurements that aren't counts.
  expect(changesOf({ title: "Hours a week on the rota", rows: rows([12, 4]) })).toEqual(["−67%"]);
  expect(changesOf({ title: "Error", unit: "g", rows: rows([4.9, 3.7], [2, 1]) })).toEqual(["−24%", "−50%"]);
  // One failure fewer out of four isn't "25% better", and a share of a share misleads.
  expect(changesOf({ title: "Failures by test", rows: rows([9, 0], [4, 1]) })).toEqual([undefined, undefined]);
  expect(changesOf({ title: "Charts filled in, out of 40", rows: rows([38, 39], [17, 22]) })).toEqual([undefined, undefined]);
  // Eight more of forty, with the forty said somewhere else: "+73%" would oversell it.
  expect(changesOf({ title: "Records with a weight in them", rows: rows([11, 19], [24, 31]) })).toEqual([undefined, undefined]);
  expect(changesOf({ title: "People through the door", unit: "people", rows: rows([48, 61], [90, 70]) })).toEqual([undefined, undefined]);
  expect(changesOf({ title: "People through the door", unit: "people", rows: rows([148, 185], [90, 72]) })).toEqual(["+25%", "−20%"]);
});

test("the one bar, line or figure that the finding names is the one drawn darkest", () => {
  const bar = (...labels: string[]) => ({ kind: "bar" as const, title: "Holes sealed", rows: labels.map((label, i) => ({ label, value: i })) });
  expect(namedIn(bar("3 mm", "8 mm", "12 mm"), "The 8 mm holes were sealed most, at 76%")).toBe(1);
  // None named, two named, and a name that is only part of a longer one.
  expect(namedIn(bar("3 mm", "8 mm"), "Wider holes were sealed more")).toBeUndefined();
  expect(namedIn(bar("Kelderby", "Aldmoor"), "Prices rose 11.8% in Kelderby and 11.7% in Aldmoor")).toBeUndefined();
  expect(namedIn(bar("Year 1", "Year 2"), "Year 10 did best")).toBeUndefined();
  const line = { kind: "line" as const, title: "Weddings", series: ["August", "March"], rows: [{ label: "1600", values: [5, 1] }, { label: "1700", values: [5, 6] }] };
  expect(namedIn(line, "March weddings rose from 1.2% to 6.7%")).toBe(1);
  expect(namedIn({ kind: "beforeAfter", title: "Waits", beforeLabel: "Before", afterLabel: "After", lowerIsBetter: true, rows: [{ label: "Clinic", before: 9, after: 4 }] }, "Clinic waits fell")).toBeUndefined();
});

test("a name keeps its number and its unit on one line", () => {
  expect(tied("Oral intake entered in last 6 h")).toBe("Oral intake entered in last 6\u00a0h");
  expect(tied("24 h totals added up")).toBe("24\u00a0h totals added up");
  expect(tied("Bare width fell from 3.58 m to 1.31 m, by 900 m")).toBe("Bare width fell from 3.58\u00a0m to 1.31\u00a0m, by 900\u00a0m");
  expect(tied("5 \u00b0C for 30 min, then 2 mm\u00b2")).toBe("5\u00a0\u00b0C for 30\u00a0min, then 2\u00a0mm\u00b2");
  // A short word is no unit, and nor is the start of a longer one.
  for (const s of ["Week 3 results, 2026", "Red runs fell from 37 of 50 to 11 of 50", "17 to 22 charts", "9 is a lot", "3 minutes", "4 gym visits"]) expect(tied(s)).toBe(s);
  expect(loose(tied("Drilled 8 mm holes"))).toBe("Drilled 8 mm holes");
  // The two ends of a range stay together too, by a sign that takes no room.
  expect(tied("Marriages in 1600-43 and 1660\u201399")).toBe("Marriages in 1600-\u206043 and 1660\u2013\u206099");
  expect(loose(tied("Marriages in 1600-43"))).toBe("Marriages in 1600-43");
  expect(tied("A half-term of 3-hour shifts")).toBe("A half-term of 3-hour shifts");
});

test("a value stands clear of a line that comes down to its point or goes up from it", () => {
  const over = (ys: number[], j: number, gap: number, reach: number) => liftOver(ys, j, gap, { left: j ? reach : 0, right: reach });
  // Nothing rises from the point: close to it.
  expect(over([100, 120, 140], 0, 50, 20)).toBe(9);
  expect(over([100, 60, 100], 1, 50, 20)).toBe(9);
  // A falling line passes over the point's left, and half way along it is half as far up.
  expect(over([80, 100, 120], 1, 50, 25)).toBe(13);
  // The mark before is under the words, so they stand over it too.
  expect(over([88, 100], 1, 21, 25)).toBe(20);
  // However steep the line, a value stays near its point.
  expect(over([0, 200], 1, 30, 25)).toBe(30);
});

test("shares of a whole are known by their unit or their title, so no change between two of them is worked out", () => {
  for (const unit of ["%", "per cent", "percent", "out of 40", "charts out of the 40", "of 50"]) expect(inShares({ title: "Audit", unit }), unit).toBe(true);
  expect(inShares({ title: "Charts filled in, out of 40" })).toBe(true);
  for (const c of [{ title: "Waiting time", unit: "min" }, { title: "Cost of living", unit: "£" }, { title: "Best of three runs", unit: "s" }]) expect(inShares(c), c.title).toBe(false);
});
