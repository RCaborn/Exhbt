import { expect, test } from "@playwright/test";
import { toChart, type DraftChart } from "../lib/ai/draft-answer";
import { alongOf, changesOf, chartTexts, ChartSchema, convertChart, fmtMeasure, fmtValue, inShares, namedIn, namesTitle, rowName, saidByAxis, saidByTitle, unitOnce, type Chart } from "../lib/exhbt/charts";
import { loose, tied, tiedRuns, tiedWords } from "../lib/exhbt/tied";

// How a plain chart prints its numbers and says its unit. No page is opened. What the drawing makes of it is in e2e/themes-project.spec.ts.

test("a value is printed with its unit where a reader would write it", () => {
  const said = [fmtMeasure(1250, "£"), fmtMeasure(1250, "£ per m²"), fmtMeasure(-4, "£"), fmtMeasure(18, "%"), fmtMeasure(18, "%", true), fmtMeasure(4, "min"), fmtMeasure(4.5, "°C"), fmtMeasure(1234.5)];
  expect(said).toEqual(["£1,250", "£1,250 per m²", "−£4", "18%", "+18%", "4 min", "4.5°C", "1,234.5"]);
});

test("a unit of one letter has its space, one that stands for a count doesn't, and pence have two figures", () => {
  expect([fmtMeasure(3.58, "m"), fmtMeasure(9.9, "s"), fmtMeasure(2, "g"), fmtMeasure(5, "V")]).toEqual(["3.58 m", "9.9 s", "2 g", "5 V"]);
  expect([fmtMeasure(45, "p"), fmtMeasure(3, "x"), fmtMeasure(12, "k"), fmtMeasure(1.5, "M"), fmtMeasure(3, "×")]).toEqual(["45p", "3x", "12k", "1.5M", "3×"]);
  expect([fmtMeasure(47.3, "£"), fmtMeasure(47.3, "£ per hour"), fmtMeasure(-0.5, "£"), fmtMeasure(47, "£"), fmtMeasure(47.25, "£")]).toEqual(["£47.30", "£47.30 per hour", "−£0.50", "£47", "£47.25"]);
  // Thousands and millions aren't pence.
  expect([fmtMeasure(2.5, "£m"), fmtMeasure(12.5, "£k")]).toEqual(["£2.5m", "£12.5k"]);
});

test("the looks from before 24 December print a value as they always have", () => {
  expect([fmtValue(3.58, "m"), fmtValue(5, "h"), fmtValue(47.3, "£"), fmtValue(4, "min"), fmtValue(18, "%", true)]).toEqual(["3.58m", "5h", "£47.3", "4 min", "+18%"]);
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
  // A title that says what the values measure isn't followed by the same words again.
  expect(saidByTitle("Vitamin C by storage, mg per 100 cm3", "mg per 100 cm3")).toBe(true);
  expect(saidByTitle("Bare width by distance from the car park", "Bare width (m)")).toBe(false);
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
  // A sentence keeps its sums whole too: "rs = -0.99", "(p about 0.1)".
  expect(tiedWords("Rank correlation was rs = -0.99, at 40 \u00b0C")).toBe("Rank correlation was rs\u00a0=\u00a0-0.99, at 40\u00a0\u00b0C");
  expect(tiedWords("rose from 11 to 19 charts, but not significantly (p about 0.1)")).toBe("rose from 11 to 19 charts, but not significantly (p\u00a0about 0.1)");
  expect(tiedWords("Stop about here, and keep about half")).toBe("Stop about here, and keep about half");
  expect(tiedRuns([{ t: "use an " }, { t: "8 mm one", b: true }])).toEqual([{ t: "use an " }, { t: "8\u00a0mm one", b: true }]);
  expect(loose(tiedWords("rs = -0.99 (p < 0.05), 1600-43"))).toBe("rs = -0.99 (p < 0.05), 1600-43");
  for (const s of ["Week 3 results, 2026", "Red runs fell from 37 of 50 to 11 of 50", "17 to 22 charts", "9 is a lot", "3 minutes", "4 gym visits"]) expect(tied(s)).toBe(s);
  expect(loose(tied("Drilled 8 mm holes"))).toBe("Drilled 8 mm holes");
  // The two ends of a range stay together too, by a sign that takes no room.
  expect(tied("Marriages in 1600-43 and 1660\u201399")).toBe("Marriages in 1600-\u206043 and 1660\u2013\u206099");
  expect(loose(tied("Marriages in 1600-43"))).toBe("Marriages in 1600-43");
  expect(tied("A half-term of 3-hour shifts")).toBe("A half-term of 3-hour shifts");
});

test("two changes that round to the same figure are told apart by one decimal place, where that is enough", () => {
  const c = (...pairs: [number, number][]) => changesOf({ title: "Time to answer", unit: "seconds", rows: pairs.map(([before, after]) => ({ before, after })) });
  expect(c([1250, 1103], [1261, 1115])).toEqual(["−11.8%", "−11.6%"]);
  expect(c([1000, 1118], [1000, 1117], [1000, 1500])).toEqual(["+11.8%", "+11.7%", "+50.0%"]);
  // The same to a decimal place too, or never the same: whole numbers.
  expect(changesOf({ title: "Mean price", unit: "£", rows: [{ before: 2094, after: 2340 }, { before: 2038, after: 2277 }] })).toEqual(["+12%", "+12%"]);
  expect(c([1000, 1118], [1000, 1217])).toEqual(["+12%", "+22%"]);
  expect(c([1000, 1000], [1000, 1002], [1000, 1300])).toEqual(["0%", "+0.2%", "+30.0%"]);
});

test("a before and after keeps the title of its values, as every other graph does", () => {
  const c = { kind: "beforeAfter", title: "Items at each audit", yTitle: "Charts completed out of 40", beforeLabel: "Audit 1", afterLabel: "Audit 2", lowerIsBetter: false, unit: "charts", rows: [{ label: "Totals", before: 11, after: 19 }] } satisfies Chart;
  expect(ChartSchema.parse(c)).toMatchObject({ yTitle: "Charts completed out of 40" });
  expect(unitOnce(c)).toEqual({ mark: undefined, axis: "Charts completed out of 40" });
  expect(chartTexts(c)).toContain("Charts completed out of 40");
  expect(convertChart(convertChart(c, "groupedBar"), "beforeAfter")).toMatchObject({ yTitle: "Charts completed out of 40" });
  // The draft's own title for them is kept, and none is made up where it has none.
  const drafted = { kind: "beforeAfter", title: c.title, xTitle: "", yTitle: c.yTitle, unit: "charts", lowerIsBetter: false, series: ["Audit 1", "Audit 2"], rows: [{ label: "Totals", values: [11, 19] }], cells: [] } satisfies DraftChart;
  expect(toChart(drafted)).toMatchObject({ kind: "beforeAfter", yTitle: "Charts completed out of 40" });
  expect(toChart({ ...drafted, yTitle: "" })).not.toHaveProperty("yTitle");
  // Eight more of forty is no "+73%", and the forty is said in this title.
  expect(changesOf(c)).toEqual([undefined]);
});

test("a unit the axis says isn't repeated at every point, and a sign is", () => {
  expect([saidByAxis("Bare width (m)", "m"), saidByAxis("Bare width", "m"), saidByAxis("Share (%)", "%"), saidByAxis("Price (£)", "£"), saidByAxis(undefined, "m")]).toEqual([true, false, false, false, false]);
});

test.describe("the points along a line graph", () => {
  const tidy = (labels: string[], title?: string) => {
    const a = alongOf(labels, title);
    return { ...a, at: a.at.map((x) => Math.round(x * 100)) };
  };
  test("stand to scale where every name is a number with the same word or unit, which is said once", () => {
    expect(tidy(["Day 0", "Day 1", "Day 3", "Day 5", "Day 7"], "Day")).toEqual({ at: [0, 14, 43, 71, 100], names: ["0", "1", "3", "5", "7"], title: "Day", note: undefined });
    expect(tidy(["50 m", "150 m", "250 m", "550 m"], "Distance from car park")).toEqual({ at: [0, 20, 40, 100], names: ["50", "150", "250", "550"], title: "Distance from car park (m)", note: undefined });
    expect(tidy(["1995", "2005", "2015", "2019"])).toEqual({ at: [0, 42, 83, 100], names: ["1995", "2005", "2015", "2019"], title: undefined, note: undefined });
    expect(tidy(["1 hour", "2 hours", "4 hours"])).toMatchObject({ at: [0, 33, 100], names: ["1", "2", "4"], title: "Hours" });
    expect(tidy(["Week 1", "Week 2", "Week 12"], "Time")).toMatchObject({ at: [0, 9, 100], title: "Time (week)" });
    expect(tidy(["-5 °C", "0 °C", "20 °C"], "Temperature")).toMatchObject({ at: [0, 20, 100], names: ["−5", "0", "20"], title: "Temperature (°C)" });
    expect(tidy(["£5", "£10", "£20"], "Price")).toMatchObject({ at: [0, 33, 100], names: ["£5", "£10", "£20"], title: "Price" });
    expect(tidy(["10 cm", "5 cm", "0 cm"], "Depth")).toMatchObject({ at: [0, 50, 100] });
    // Dates in one month are to scale, with their month.
    expect(tidy(["3 Nov", "10 Nov", "24 Nov"])).toMatchObject({ at: [0, 33, 100], names: ["3 Nov", "10 Nov", "24 Nov"] });
    // A short unit with no title to stand in stays with its number.
    expect(tidy(["5 m", "10 m", "20 m"])).toMatchObject({ at: [0, 33, 100], names: ["5 m", "10 m", "20 m"], title: undefined });
  });
  test("are evenly spaced where the names are bands, months, words or no order at all", () => {
    for (const labels of [["1600-43", "1660-99", "1700-49", "1750-99"], ["March", "April", "May", "June"], ["Before", "Half way", "After", "Later"], ["Day 1", "Week 2", "Month 3", "Year 4"], ["Day 1", "Day 5", "Day 3", "Day 9"], ["2019/20", "2020/21", "2021/22", "2022/23"], ["Week-1", "Week-2", "Week-4", "Week-9"]])
      expect(tidy(labels, "Period"), labels.join()).toEqual({ at: [0, 33, 67, 100], names: labels, title: "Period" });
    expect(alongOf(["Day 3"], "Day")).toMatchObject({ at: [0.5], names: ["Day 3"] });
  });
  test("say so where a plain scale would put them on top of each other", () => {
    expect(tidy(["0.1 mM", "1 mM", "10 mM", "100 mM"], "Dose")).toEqual({ at: [0, 33, 67, 100], names: ["0.1", "1", "10", "100"], title: "Dose (mM)", note: "Each step across is 10 times the one before." });
    expect(tidy(["1 mg", "3 mg", "10 mg", "300 mg"], "Dose")).toMatchObject({ note: "The scale across is logarithmic." });
    expect(tidy(["0 min", "1 min", "2 min", "900 min"], "Time")).toMatchObject({ at: [0, 33, 67, 100], note: "The points are evenly spaced across, not to scale." });
  });
});

test("shares of a whole are known by their unit or their title, so no change between two of them is worked out", () => {
  for (const unit of ["%", "per cent", "percent", "out of 40", "charts out of the 40", "of 50"]) expect(inShares({ title: "Audit", unit }), unit).toBe(true);
  expect(inShares({ title: "Charts filled in, out of 40" })).toBe(true);
  for (const c of [{ title: "Waiting time", unit: "min" }, { title: "Cost of living", unit: "£" }, { title: "Best of three runs", unit: "s" }]) expect(inShares(c), c.title).toBe(false);
});
