import { expect, test } from "@playwright/test";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { cutNote, layNames, placeValues, spread } from "../components/charts/themed/lay";
import { SmallChart } from "../components/charts/themed/SmallChart";
import { ThemedChart } from "../components/charts/themed/ThemedChart";
import { NEW_THEMES } from "../lib/every-theme";
import { hasShape, type Chart } from "../lib/exhbt/charts";

// Where the words of a plain chart stand, and what a chart of the new looks says. No page is opened.

test.describe("a value by its point", () => {
  const one = (ys: number[], j: number, gap: number, wide: number) => placeValues([{ line: 0, point: j, wide }], ys.map((_, k) => k * gap), [ys], 208)[0];
  test("stands just over it, or under it where the line comes down from both sides", () => {
    expect(one([100, 100, 100], 1, 60, 30)).toBe(-15);
    expect(one([40, 100, 40], 1, 40, 30)).toBe(15);
    expect(one([100, 60, 100], 1, 60, 30)).toBe(-15);
  });
  test("is moved clear of a line that comes down to its point", () => {
    // The line passes 25 px over the point at the words' left edge, so they stand further off, or under it.
    const y = one([20, 100, 104], 1, 60, 40)!;
    expect(y).not.toBe(-15);
    // Between two steep lines on either side there is no clear place, and it is left out unless it must be there.
    const ys = [[0, 100, 200], [200, 104, 0]], xs = [0, 20, 40];
    expect(placeValues([{ line: 0, point: 1, wide: 40 }], xs, ys, 208)).toEqual([null]);
    expect(placeValues([{ line: 0, point: 1, wide: 40, must: true }], xs, ys, 208)[0]).not.toBeNull();
  });
  test("goes under the lower of two lines and over the higher, and never past another line's point", () => {
    const xs = [0, 80, 160], ys = [[100, 100, 100], [118, 118, 118]];
    expect(placeValues([{ line: 0, point: 1, wide: 34 }, { line: 1, point: 1, wide: 34 }], xs, ys, 208)).toEqual([-15, 15]);
    const near = [[100, 100, 100], [92, 92, 92], [108, 108, 108]];
    expect(placeValues([{ line: 0, point: 1, wide: 34 }], xs, near, 208)).toEqual([null]);
  });
  test("in a column at the end of its line it is moved only as far as its neighbours make it", () => {
    expect(spread([20, 80, 140], 208)).toEqual([0, 0, 0]);
    const ys = [100, 104, 60], by = spread(ys, 208), at = ys.map((y, k) => y + by[k]!);
    expect(by[2]).toBe(0);
    expect(at[1]! - at[0]!).toBeGreaterThanOrEqual(14);
    expect(Math.abs(by[0]!) + Math.abs(by[1]!)).toBeLessThanOrEqual(12);
    // Many at the foot stay on the graph, in their own order.
    const low = spread([200, 202, 206, 208], 208).map((d, k) => [200, 202, 206, 208][k]! + d);
    expect(Math.max(...low)).toBeLessThanOrEqual(202);
    expect([...low].sort((a, b) => a - b)).toEqual(low);
  });
});

test("a name stands under its own point: on one line, on several, on two rows, or not at all", () => {
  const xs = (n: number, gap: number) => Array.from({ length: n }, (_, j) => j * gap);
  expect(layNames(["0", "1", "3"], [0, 20, 60])).toMatchObject({ show: [true, true, true], row: [0, 0, 0], lines: 1 });
  expect(layNames(["Before training", "After training", "Later"], xs(3, 80))).toMatchObject({ show: [true, true, true], row: [0, 0, 0], lines: 2 });
  expect(layNames(["1600-43", "1660-99", "1700-49", "1750-99"], xs(4, 40))).toMatchObject({ show: [true, true, true, true], row: [0, 1, 0, 1], lines: 2 });
  // Only the name that would touch goes on the row below.
  expect(layNames(["1995", "2005", "2015", "2017", "2025"], [0, 60, 120, 140, 200])).toMatchObject({ row: [0, 0, 0, 1, 0] });
  const few = layNames(xs(11, 1).map((j) => String(2000 + j)), xs(11, 10));
  expect(few.show[0] && few.show[10]).toBe(true);
  expect(few.show.filter(Boolean).length).toBeLessThan(11);
});

test("a scale that doesn't start at zero says where it starts", () => {
  expect([cutNote(42, 52, "42"), cutNote(0, 9, "0"), cutNote(-4, 9, "−4"), cutNote(3, 9), cutNote(-9, -2, "−9")]).toEqual(["The scale starts at 42, not zero.", null, null, "The scale starts above zero.", "The scale stops below zero."]);
});

test.describe("a chart in each of the eight looks", () => {
  /** The test runner gives JSX a form of its own. A chart uses no hooks, so its components can be called, and React's own elements made of what they return. */
  const real = (n: unknown): ReactNode => {
    if (Array.isArray(n)) return n.map(real);
    if (!n || typeof n !== "object") return n as ReactNode;
    const { type, props, key } = n as { type: string | ((p: object) => unknown); props: { children?: unknown }; key?: string };
    return typeof type === "function" ? real(type(props)) : createElement(type, { ...props, key }, ...[props.children].flat().map(real));
  };
  const draw = (data: Chart, id: string, how: (p: Parameters<typeof ThemedChart>[0]) => unknown = ThemedChart) => renderToStaticMarkup(real(how({ data, theme: NEW_THEMES.find((t) => t.id === id)! })));
  const LOOKS = NEW_THEMES.map((t) => t.id);
  const words = (html: string) => html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<table[\s\S]*?<\/table>/g, "").replace(/<[^>]+>/g, "\n").replaceAll("\u2060", "").split("\n").filter(Boolean);
  const row = (label: string, ...values: number[]) => ({ label, values });
  const juice: Chart = { kind: "line", title: "Vitamin C by day and storage", xTitle: "Day", yTitle: "Vitamin C", unit: "mg per 100 cm3", series: ["Fridge", "Worktop"], rows: [row("Day 0", 49.7, 49.7), row("Day 1", 48.7, 48.9), row("Day 3", 47.6, 47.3), row("Day 5", 46.6, 45.3), row("Day 7", 45.8, 43.3)] };
  const weddings: Chart = { kind: "line", title: "Share of weddings", xTitle: "Period", unit: "%", highlight: 0, series: ["March", "August", "October"], rows: [row("1600-43", 1.2, 5.7, 13.7), row("1660-99", 4.8, 4.8, 15), row("1700-49", 5.8, 4.8, 16.9), row("1750-99", 6.7, 4.9, 12.7)] };
  const audit = (...rows: [number, number][]): Chart => ({ kind: "beforeAfter", title: "Failures", beforeLabel: "Before", afterLabel: "After", lowerIsBetter: true, rows: rows.map(([before, after], i) => ({ label: `test_${i}`, before, after })) });

  test("a line graph is to scale, says where its scale starts, and prints both ends of both lines", () => {
    for (const id of LOOKS) {
      const html = draw(juice, id), said = words(html);
      expect(said, id).toContain("The scale starts at 42, not zero.");
      for (const v of ["49.7", "45.8", "43.3", "45.3"]) expect(said, `${id} ${v}`).toContain(v);
      expect(html, id).toMatch(/class="tc-tick" style="left:14\.29%"/);
      expect(said, id).toContain("Vitamin C (mg per 100 cm3)");
      // The hidden table keeps the names whole.
      expect(html, id).toContain("Day 3");
    }
  });
  test("lines the finding isn't about give up its colour", () => {
    for (const id of LOOKS) {
      const html = draw(weddings, id), third = html.match(/<svg[^>]*tc-mark" data-role="third"[\s\S]*?<\/svg>/g) ?? [];
      expect(third.length, id).toBeGreaterThan(3);
      expect(third.join(""), id).not.toContain("--pf-finding-colour");
      expect(html, id).toContain('data-quiet=""');
      expect(draw({ ...weddings, highlight: undefined }, id), id).not.toContain('data-quiet=""');
    }
  });
  test("a before and after gives each row its own piece of a zero line, so none runs through a name", () => {
    const eight = audit([9, 0], [8, 0], [9, 9], [5, 0], [4, 1], [4, 0], [3, 2], [7, 6]);
    for (const id of LOOKS) for (const c of [eight, audit([9, 0])]) expect(draw(c, id), id).toMatch(/data-parted=/);
    // A scale that starts at zero has its line at the edge, clear of the names.
    expect(draw(audit([38, 39], [11, 19]), "exhbt2")).not.toMatch(/data-parted=|not zero|above zero/);
    // So has one whose lowest value is well over half the highest: 6.5 to 11.2.
    expect(draw(audit([7.9, 6.5], [11.2, 8.4]), "field")).not.toMatch(/not zero|above zero/);
    expect(words(draw(audit([2094, 2340], [2038, 2277]), "exhbt2"))).toContain("The scale starts above zero.");
  });
  test("on a Medium tile it is its shape, and only the words that say which mark is which", () => {
    const small = (c: Chart, id: string) => words(draw(c, id, SmallChart)).map((w) => w.replaceAll("\u00a0", " "));
    const holes: Chart = { kind: "bar", title: "Holes sealed", unit: "%", highlight: 3, rows: [["3 mm", 7], ["4 mm", 17], ["6 mm", 41], ["8 mm", 76]].map(([label, value]) => ({ label: String(label), value: Number(value) })) };
    const weeks = ["Week 1", "Week 2"].map((w, j) => row(w, 12 + j, 8, 3));
    for (const id of LOOKS) {
      // The two ends of each line, and the names of its first and last point.
      expect(small(juice, id), id).toEqual(["Fridge", "Worktop", "49.7", "45.8", "43.3", "0", "7"]);
      // With three lines or more, only where each comes to.
      expect(small(weddings, id), id).toEqual(["March", "August", "October", "6.7%", "4.9%", "12.7%", "1600-43", "1750-99"]);
      // The one row its finding is about, or every row where they are few.
      expect(small(holes, id), id).toEqual(["8 mm", "76%"]);
      expect(small(audit([9, 0], [4, 1]), id), id).toEqual(["Before", "After", "test_0", "9", "0", "test_1", "4", "1"]);
      expect(small(audit([9, 0], [8, 0], [9, 9], [5, 0]), id), id).toEqual(["Before", "After"]);
      expect(small({ kind: "stackedBar", title: "Hours", series: ["Lectures", "Reading", "Lab"], rows: weeks }, id), id).toEqual(["Lectures", "Reading", "Lab", "Week 1", "Week 2"]);
      expect(small({ kind: "groupedBar", title: "Seeds up", series: ["Peat", "Coir", "Leaf"], rows: weeks }, id), id).toEqual(["Peat", "Coir", "Leaf", "Week 1", "Week 2"]);
      expect(small({ kind: "groupedBar", title: "Seeds up", unit: "%", series: ["Peat", "Coir"], rows: [row("Week 1", 12, 8), row("Week 2", 8, 8)] }, id), id).toEqual(["Peat", "Coir", "Week 1", "12%", "8%", "Week 2", "8%", "8%"]);
      expect(small({ kind: "scatter", title: "Bare ground", xTitle: "Metres", yTitle: "Width", highlight: 1, points: [{ x: 1, y: 2, label: "Gate" }, { x: 3, y: 5, label: "Bridge" }, { x: 9, y: 4 }] }, id), id).toEqual(["Bridge"]);
      for (const c of [juice, weddings, holes, audit([5, 5]), audit([0, 0])]) {
        const html = draw(c, id, SmallChart);
        expect(html, id).not.toMatch(/NaN|undefined|Infinity/);
        // A screen reader hears its title and what it shows, and has every figure.
        expect(html, id).toContain(`aria-label="${c.title}. `);
        expect(html.match(/<tr>/g), id).toHaveLength(1 + ("rows" in c ? c.rows.length : 0));
      }
    }
    // A table and a set of numbers have no shape, so a tile shows the whole of them.
    expect([juice, holes, { kind: "numbers", title: "Cost", tiles: [] }, { kind: "table", title: "Rooms", columns: [], rows: [] }].map((c) => hasShape(c as Chart))).toEqual([true, true, false, false]);
  });
  test("bars and stems start at zero and say nothing about it", () => {
    for (const id of LOOKS) {
      const said = words(draw({ kind: "bar", title: "Marks", rows: [{ label: "A", value: 95 }, { label: "B", value: 97 }] }, id));
      expect(said, id).toContain("0");
      expect(said.join(), id).not.toMatch(/The scale/);
    }
  });
});
