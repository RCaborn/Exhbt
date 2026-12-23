import { expect, test } from "@playwright/test";
import { byFigures, countedBy, figureIn, resultOf } from "../lib/figures";
import { crowded, hatted, hyphenated, isLatin, leadingOf, nameRun, runs, wallName } from "../lib/name-fit";
import { LETTERS, LETTER_WIDTHS } from "../lib/name-widths";
import { initialsOf } from "../lib/portfolio-profile";
import { NEW_THEMES } from "../lib/every-theme";
import type { NewThemeId } from "../lib/portfolio-themes-new-types";
import { arrangeTiles } from "../lib/portfolio-tiles";
import { homeCss, SHARED_CSS } from "../components/portfolio/themes/home-css";

/*
 * What decides a new theme's home page before it is drawn (decision 0047): where the tiles go, which number a project
 * leads with, and how large a name is. The page itself is in e2e/themed-home-pages.spec.ts.
 */

const vars = (id: string) => NEW_THEMES.find((t) => t.id === id)!.parts!.vars;
const spans = (id: string, n: number, asked = {}) => arrangeTiles(vars(id), n, asked).map((p) => p.wide.span);

test.describe("Where the tiles go", () => {
  test("each theme's own pattern, from its data", () => {
    expect(spans("exhbt2", 4)).toEqual([7, 5, 5, 7]);
    for (const id of ["plate", "field", "gallery"]) expect(spans(id, 4), id).toEqual([12, 4, 4, 4]);
    for (const id of ["drawing", "logbook"]) expect(spans(id, 4), id).toEqual([6, 6, 6, 6]);
    expect(spans("night2", 4)).toEqual([12, 6, 6, 12]);
    expect(spans("ledger2", 4)).toEqual([12, 12, 12, 12]);
  });

  test("every row is full, for any number of projects, and a phone has one to a row", () => {
    for (const t of NEW_THEMES)
      for (let n = 0; n <= 13; n++)
        for (const after of [0, 1]) {
          const places = arrangeTiles(t.parts!.vars, n, { after });
          expect(places).toHaveLength(n);
          const rows = new Map<number, number>();
          for (const { wide, phone } of places) {
            expect(wide.from - 1, `${t.id} ${n}`).toBe(rows.get(wide.row) ?? 0);
            rows.set(wide.row, wide.from - 1 + wide.span);
            expect(phone.span).toBe(12);
          }
          expect([...rows.values()].every((v) => v === 12), `${t.id} ${n} after ${after}`).toBe(true);
          expect([...rows.keys()]).toEqual(rows.size ? Array.from({ length: rows.size }, (_, i) => i) : []);
        }
  });

  test("the pattern goes on after the best piece, and a width someone chose for a tile is kept", () => {
    expect(spans("plate", 3, { after: 1 })).toEqual([4, 4, 4]);
    expect(arrangeTiles(vars("plate"), 3, { after: 1 }).some((p) => p.wide.lead)).toBe(false);
    expect(spans("exhbt2", 3, { chosen: [12, null, 7] })).toEqual([12, 5, 7]);
  });

  test("a project alone in a theme with no full rows has its words beside its picture", () => {
    for (const id of ["exhbt2", "drawing", "logbook"]) expect(arrangeTiles(vars(id), 1)[0]!.wide, id).toMatchObject({ span: 12, words: "right" });
    expect(arrangeTiles(vars("plate"), 1)[0]!.wide).toMatchObject({ span: 12, words: "left" });
  });
});

test.describe("The number a project leads with", () => {
  test("a figure is a result, never a year, a count or part of a word", () => {
    for (const [words, figure] of [
      ["Cut waiting by 41%", "41%"],
      ["Saved £1,200 a month", "£1,200"],
      ["540 more small planets", "540"],
      ["Error down to 2.6.", "2.6"],
      ["Twice as fast, 2.5x", "2.5x"],
      ["Forecasts for 2024", null],
      ["The 1832 Reform Act", null],
      ["A 10-minute walk before a test", null],
      ["Three visits to 3 practices", null],
      ["Covid-19 and the B12 vitamin", null],
      ["On 12/05/2024 at 10:30", null],
    ] as const)
      expect(figureIn(words)?.text ?? null, words).toBe(figure);
    expect(byFigures("From 7.9% to 6.5% in all").map((w) => w.text).join("")).toBe("From 7.9% to 6.5% in all");
  });

  test("it is where the change ended, it isn't said twice, and there is none when there is none", () => {
    expect(resultOf({ title: "Fewer missed visits", summary: "Cut them from 7.9% to 6.5%." })).toBe("6.5%");
    expect(resultOf({ title: "Forecasting footfall", summary: "Landed within 6% of the real count." })).toBe("6%");
    expect(resultOf({ title: "Visits cut to 6.5%", summary: "Now 6.5%." })).toBeNull();
    expect(resultOf({ title: "The Reform Act", summary: "It kept the old order standing." })).toBeNull();
  });

  test("a graph that picks out one bar gives that bar's value, unless it is shown as an index", () => {
    const chart = { kind: "bar" as const, title: "Typical error", highlight: 1, rows: [{ label: "Usual way", value: 0.038 }, { label: "New way", value: 0.019 }] };
    expect(resultOf({ title: "Galaxies", summary: "Half the error.", chart })).toBe("0.019");
    expect(countedBy(chart)).toBe("Typical error: New way");
    expect(countedBy({ ...chart, title: "Markets ending in cooperation (%)", unit: "%" })).toBe("Markets ending in cooperation: New way");
    expect(resultOf({ title: "Galaxies", summary: "Half the error.", chart: { ...chart, protect: "index" } })).toBeNull();
    expect(resultOf({ title: "Galaxies", summary: "Half the error.", chart: { ...chart, highlight: undefined } })).toBeNull();
  });

  test("a before and after graph of one measure gives its own change; a protected one gives only what it shows", () => {
    const chart = { kind: "beforeAfter" as const, title: "Uncovered shifts", beforeLabel: "Before", afterLabel: "After", lowerIsBetter: true, rows: [{ label: "Shifts", before: 8, after: 2 }] };
    expect(resultOf({ title: "Shift Swap", summary: "", chart })).toBe("−75%");
    expect(countedBy(chart)).toBe("Uncovered shifts: 8 to 2");
    expect(countedBy({ ...chart, protect: "change" })).toBe("Uncovered shifts");
    expect(resultOf({ title: "Shift Swap", summary: "", chart: { ...chart, protect: "change" } })).toBe("−75%");
    expect(resultOf({ title: "Shift Swap", summary: "", chart: { ...chart, rows: [...chart.rows, { label: "Swaps", before: 1, after: 3 }] } })).toBeNull();
  });
});

test.describe("A name fitted to the page", () => {
  const IDS = Object.keys(LETTER_WIDTHS) as NewThemeId[];
  const NAMES = ["Alex McNeil", "Wolfeschlegelsteinhausenberger", "Ana María Fernández", "Christopher Montgomery-Wallace", "X", "王小明", "محمد عبد الله", "Zoë Ångström", ""];

  test("there is a width for every letter of every theme", () => {
    expect(IDS).toHaveLength(8);
    for (const id of IDS) expect(LETTER_WIDTHS[id], id).toHaveLength([...LETTERS].length * 2);
    expect(runs("logbook", "abcd")).toBeCloseTo(2.4, 2);
    expect(runs("plate", "é")).toBe(runs("plate", "e"));
  });

  test("any name gives a size, on one to three lines, with all of its words in order", () => {
    for (const id of IDS)
      for (const name of NAMES) {
        const run = nameRun(id, name, -0.03);
        expect(run.two, `${id} ${name}`).toBeGreaterThan(0);
        expect(run.all).toBeGreaterThanOrEqual(run.two);
        expect(run.two).toBeGreaterThanOrEqual(run.longest);
      }
    for (const name of NAMES)
      for (const at of ["phone", "wide"] as const) {
        const w = wallName("gallery", name, -0.03, at);
        expect(w.lines.length).toBeLessThanOrEqual(3);
        expect(w.lines.join(" ")).toBe(name || "?");
        expect(w.longest).toBeGreaterThanOrEqual(w.shortest);
        expect(w.leading).toBeGreaterThanOrEqual(isLatin(name) ? 0.78 : 1.1);
      }
    // The prototype's own example: two lines, the picture beside the first.
    expect(wallName("gallery", "Alex McNeil", -0.03, "wide")).toMatchObject({ lines: ["Alex", "McNeil"], short: 0, beside: true });
  });

  test("a word too long for a line is broken between two syllables, and a name too long for two lines takes three", () => {
    const broken = (id: NewThemeId, name: string) => hyphenated(id, name, -0.03).replaceAll("\u00AD", "|");
    expect(broken("plate", "Wolfeschlegelsteinhausenbergerdorff")).toBe("Wolfeschlegelstein|hausenbergerdorff");
    expect(broken("plate", "Bartholomew Featherstonehaugh-Cholmondeley")).toBe("Bartholomew Featherstonehaugh-Cholmondeley");
    for (const id of IDS) {
      for (const name of ["Alex McNeil", "Christopher Montgomery-Wallace", "王小明"]) expect(broken(id, name)).toBe(name);
      for (const name of ["Wolfeschlegelsteinhausenbergerdorff", "Bartholomew Featherstonehaugh-Cholmondeley"])
        // The width of a phone's page, over the longest line: well above the 19px of the line under the name.
        expect((350 * 0.97) / nameRun(id, hyphenated(id, name, -0.03), -0.03).two, `${id} ${name}`).toBeGreaterThan(30);
    }
  });

  test("Gallery's picture keeps out from under a tail, and an initial stays with the word beside it", () => {
    // The g of "cummings" hangs where the picture would sit, beside "jr".
    expect(wallName("gallery", "e e cummings jr", -0.03, "phone")).toMatchObject({ lines: ["e e", "cummings", "jr"], beside: false });
    expect(wallName("gallery", "Mary J. Clarke", -0.03, "wide").lines).not.toContain("J.");
  });

  test("lines open up where a tail or a dot would meet an accent on the next, and nowhere else", () => {
    const lead = (...lines: string[]) => leadingOf(lines, true);
    // Alex McNeil, Alex Élan, Rory Neil, Rory Élan.
    const [close, hat, tail, both] = [lead("Alex", "McNeil"), lead("Alex", "\u00c9lan"), lead("Rory", "Neil"), lead("Rory", "\u00c9lan")];
    expect(close).toBeLessThan(tail);
    expect(tail).toBeLessThan(hat);
    expect(hat).toBeLessThan(both);
    // A dot below hangs as far as a tail does; it is not an accent above. Two accents on one letter, or a ring, stand as tall as \u00c9.
    expect(lead("Oluwa\u1e63eun", "\u1eb8k\u1ecd\u0301")).toBe(tail);
    expect(lead("Th\u1ecb", "\u00c1nh")).toBe(both);
    expect(lead("Anh", "Nguy\u1ec5n")).toBe(hat);
    expect(lead("Alex", "H\u00e5land")).toBe(hat);
    expect(lead("Alex", "Ren\u00e9e")).toBe(close);
    expect([hatted("\u00c9lan"), hatted("\u1eccl\u00e1"), hatted("\u1eccl\u00e1".toUpperCase())]).toEqual([true, false, true]);
    // The other seven break a name where they like, so any tail before any accent counts, in the capitals Drawing sets it in too.
    expect(["\u015eeyma \u0130nan", "Rory \u00c9lan", "\u00c9lan Rory", "Alex McNeil", "Rory"].map(crowded)).toEqual([true, true, false, false, false]);
    expect(crowded("Rory \u00c9lan".toUpperCase())).toBe(false);
  });

  test("initials keep whole letters in any script", () => {
    expect(["Alex McNeil", "X", "王小明", "Zoë Ångström", "Ana María Fernández"].map(initialsOf)).toEqual(["AM", "X", "王", "ZÅ", "AM"]);
  });
});

test("each theme's stylesheet speaks for that theme alone, and takes its colours from the theme", () => {
  const all = Object.keys(LETTER_WIDTHS) as NewThemeId[];
  for (const id of all) {
    const css = homeCss(id);
    for (const other of all.filter((o) => o !== id)) expect(css).not.toContain(`[data-theme=${other}]`);
    expect(css, id).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|backdrop-filter/i);
    expect(css.split("{").length, id).toBe(css.split("}").length);
  }
  expect(SHARED_CSS.split("{").length).toBe(SHARED_CSS.split("}").length);
  expect(SHARED_CSS).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|backdrop-filter/i);
});
