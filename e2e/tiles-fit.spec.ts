import { expect, test } from "@playwright/test";
import { bitsOf, DRESS, emOf, figureEm, keptRuns, LEAD, nameEm, partsOf, setting, SLIM, splitOf, stepsOf, WALL, type TilePair } from "../lib/tiles/fit";
import type { TileShows, TileSize } from "../lib/tiles/hang";
import type { NewThemeId } from "../lib/portfolio-themes-new-types";
import { WORK } from "./fixtures/tiles/work";

// How large a tile's words are set (decision 0050): every theme, every shape a size can take, every project and everything
// it can show, on its own page and on a page for a job. The words must fit the room the tile gives them. No page is opened.

const LOOKS = Object.keys(DRESS) as NewThemeId[];
const SHAPES: Record<TileSize, readonly (readonly [number, number])[]> = {
  1: [[3, 2], [4, 2], [3, 3], [5, 1], [6, 1], [12, 1]],
  2: [[4, 3], [5, 3], [6, 3], [5, 2], [6, 2], [8, 2], [12, 2]],
  3: [[8, 4], [7, 4], [6, 4], [8, 3], [9, 3], [12, 3]],
  4: [[12, 5]],
};
const PAIRS: (TilePair | null)[] = [null, { asks: "next-day forecasts" }, { asks: "explain results to other teams", by: "Tested on an unseen winter" }];

test("every number fits its tile and no title or quote is under 15 pixels", () => {
  test.setTimeout(180_000);
  const wrong: string[] = [];
  let set = 0;
  for (const look of LOOKS) {
    const L = DRESS[look];
    for (const size of [1, 2, 3, 4] as const) for (const [w, h] of SHAPES[size]) for (const half of size === 1 ? [1, 2] : [2]) for (const [name, work] of Object.entries(WORK)) {
      const sees: readonly TileShows[] = size === 1 ? [...(work.number ? ["number" as const] : []), "words"] : work.has;
      for (const shows of sees) for (const pair of PAIRS) {
        const s = setting(work, { size, wide: { w, h }, phone: { w: half }, shows, pair }, look);
        const at = `${look} ${size} ${w}x${h} ${name} ${shows} ${pair ? "for a job" : ""}`;
        set++;
        if (Object.values(s).some((v) => !(v > 0) || !Number.isFinite(v))) wrong.push(`${at}: no size, ${JSON.stringify(s)}`);
        const room = (w * (WALL + L.gx)) / 12 - L.gx - 2 * L.pad[size]!;
        const slim = (half === 1 ? (SLIM - L.gs) / 2 : SLIM) - 2 * L.slim[size]!;
        if (s.nw && s.nw * figureEm(work.number, look) > room + 0.5) wrong.push(`${at}: the number is wider than its tile`);
        if (s.ns && s.ns * figureEm(work.number, look) > slim + 0.5) wrong.push(`${at}: the number is wider than its tile on a phone`);
        for (const k of ["tw", "ts", "qw", "qs"] as const) if ((s[k] ?? 15) < 15) wrong.push(`${at}: ${k} is ${s[k]}`);
      }
    }
  }
  expect(set).toBeGreaterThan(15_000);
  expect(wrong.slice(0, 20)).toEqual([]);
});

// The approved design's own, but for what 25 December changed: a Large tile keeps room for "Read the project", and words alone on a Full one came down.
test("the sizes are the approved design's own", () => {
  const at = (work: string, size: TileSize, w: number, h: number, shows: TileShows, look: NewThemeId = "exhbt2") => setting(WORK[work]!, { size, wide: { w, h }, phone: { w: 2 }, shows }, look);
  const near = (got: Record<string, number | undefined>, want: Record<string, number>) => expect.soft(Object.fromEntries(Object.entries(got).map(([k, v]) => [k, Number(v!.toFixed(1))]))).toEqual(want);
  near(at("planets", 4, 12, 5, "graph", "exhbt2"), { cw: 352.4, pw: 19, nw: 167.3, lw: 32, fh: 583.5, ps: 16.5, ns: 136, ls: 27 });
  near(at("galaxies", 3, 7, 4, "graph", "plate"), { pw: 17.5, nw: 113.7, lw: 27.9, ps: 16, ns: 79.3, ls: 23.3 });
  near(at("power", 2, 5, 3, "graph", "field"), { pw: 16.5, nw: 72.2, lw: 19.6, ps: 16, ns: 57, ls: 18.6 });
  near(at("act", 4, 12, 5, "words", "gallery"), { pw: 19, tw: 80, ps: 16.5, ts: 42, hw: 0.9, hs: 0.9 });
  near(at("signs", 3, 8, 4, "quote", "night2"), { pw: 17.5, tw: 39.5, qw: 71.8, ps: 16, ts: 29.5, qs: 46 });
  near(at("rota", 1, 5, 1, "number", "logbook"), { nw: 44.4, lw: 16.3, ns: 56.2, ls: 18.9 });
  near(at("hands", 2, 4, 3, "words", "drawing"), { pw: 16.5, tw: 45.3, ps: 16, ts: 34.5, hw: 1, hs: 1 });
  near(at("birds", 2, 6, 2, "number", "ledger2"), { pw: 16.5, nw: 157.3, lw: 22.6, ps: 16, ns: 159.8, ls: 21.9 });
});

test("today's chart leaves a heading its size, and with a row or two the steps run under it", () => {
  const work = { number: "", label: "", result: "", line: "", found: "24 hour balance rose from 17 to 22 of 40, which could be chance", title: "Does a handover reminder get fluid balance charts completed?", steps: ["Audited forty charts", "Added a line to handover", "Audited forty more"], bars: 6 };
  for (const look of LOOKS) {
    // Six rows leave no room over them, and the heading was 15 pixels.
    expect(setting(work, { size: 3, wide: { w: 6, h: 4 }, phone: { w: 2 }, shows: "graph" }, look).tw, look).toBeGreaterThanOrEqual(22);
    // Words alone are never larger than the biggest name on a page, and Large and Full say the same thing at about the same size.
    expect(setting(work, { size: 4, wide: { w: 12, h: 5 }, phone: { w: 2 }, shows: "words" }, look).tw, look).toBeLessThanOrEqual(80);
  }
  // On a Medium tile it is a shape, in the room of any other graph's, so the heading is the size it is beside one. A table is not.
  const medium = (more: object) => setting({ ...work, ...more }, { size: 2, wide: { w: 5, h: 2 }, phone: { w: 2 }, shows: "graph" }, "exhbt2").tw;
  expect(medium({ shape: true })).toBe(medium({ bars: undefined }));
  const under = (bars: number | undefined, z: TileSize = 4) => partsOf({ ...work, bars }, z, "graph").across;
  expect([under(1), under(2), under(3), under(undefined), under(2, 3)]).toEqual([true, true, false, false, false]);
});

test("a name, a figure and a letter the table doesn't hold are all measured", () => {
  for (const look of LOOKS) {
    for (const name of ["Alex McNeil", "Llinos Gwenllian Pritchard-Humphreys", "Przemysław Brzęczyszczykiewicz", "김민준", "Χρήστος", "X"]) {
      const [one, two, three] = [1, 2, 3].map((rows) => nameEm(name, look, rows)) as [number, number, number];
      expect(one > 0 && two <= one && three <= two, `${name} in ${look}`).toBe(true);
    }
    expect(figureEm("+5%", look)).toBeGreaterThan(figureEm("5%", look));
  }
  // An accent takes no room of its own, and an unknown letter is taken to be wide.
  expect(emOf("é", "exhbt2")).toBe(emOf("e", "exhbt2"));
  expect(emOf("한", "exhbt2")).toBeGreaterThan(emOf("e", "exhbt2"));
  // Drawing sets a name in capitals.
  expect(nameEm("alex", "drawing", 1)).toBe(nameEm("ALEX", "drawing", 1));
});

test("words break only where they may, and none is lost", () => {
  expect(bitsOf("next-day power demand")).toEqual(["next-day ", "power ", "demand"]);
  expect(bitsOf("counter-indication-questions")).toEqual(["counter-", "indication-", "questions"]);
  for (const s of ["next-day power demand", "a counter-indication-question asked", "", "plain"]) {
    expect(bitsOf(s).join("")).toBe(s);
    expect(keptRuns(s).map((r) => r.words).join("")).toBe(s);
  }
  // A number and its unit are measured and printed as one: "3.58" never ends a line with "m" on the next.
  expect(bitsOf("fell from 3.58 m to 1.31 m")).toEqual(["fell ", "from ", "3.58 m ", "to ", "1.31 m"]);
  expect(keptRuns("from 3.58 m on")).toEqual([{ words: "from ", whole: false }, { words: "3.58 m", whole: true }, { words: " on", whole: false }]);
  expect(keptRuns("a next-day one")).toEqual([{ words: "a ", whole: false }, { words: "next-day", whole: true }, { words: " one", whole: false }]);
  expect([splitOf("95 ms"), splitOf("2.6%"), splitOf("Half"), splitOf("5 of 6")]).toEqual([["95", " ms"], ["2.6%", ""], ["Half", ""], ["5", " of 6"]]);
});

test("a tile's parts: four steps at most, the match among them, and no sentence over fourteen words", () => {
  const seven = ["a", "b", "c", "d", "e", "f", "g"];
  expect(stepsOf(seven)).toEqual(["a", "b", "f", "g"]);
  expect(stepsOf(seven, "d")).toEqual(["a", "d", "f", "g"]);
  expect(stepsOf(seven, "g")).toEqual(["a", "b", "f", "g"]);
  expect(stepsOf(["a", "b"])).toEqual(["a", "b"]);

  const work = WORK.power!;
  const by = "Tested on an unseen winter";
  // Full marks the step among its steps. Large, beside a graph, prints it. Small has the phrase alone.
  expect(partsOf(work, 4, "graph", { asks: "next-day forecasts", by })).toMatchObject({ lead: LEAD, own: by, by: "", steps: true, line: "" });
  expect(partsOf(work, 3, "graph", { asks: "next-day forecasts", by })).toMatchObject({ lead: LEAD, own: "", by, steps: false });
  // A match stored before 25 Dec 2026 may quote a step's detail. A Full tile marks that step, and the smaller ones print the words they were given.
  const led = { ...work, details: work.steps.map((_, i) => (i === 2 ? "22 Sundays" : "")) }, was = { asks: "careful fieldwork", by: "22 Sundays" };
  expect(partsOf(led, 4, "graph", was)).toMatchObject({ own: work.steps[2], by: "" });
  expect(partsOf(led, 4, "graph", was).how).toContain(work.steps[2]);
  for (const z of [2, 3] as const) expect(partsOf(led, z, "graph", was)).toMatchObject({ own: "", by: "22 Sundays" });
  expect(partsOf(work, 1, "number", { asks: "next-day forecasts", by })).toMatchObject({ lead: "", by: "", how: [] });
  expect(partsOf(work, 3, "graph", { asks: "explain results to other teams now", by: "Tested it on an unseen winter" }).lead).toBe("");
  // A step that only repeats the heading isn't said twice.
  expect(partsOf(work, 2, "words", { asks: "forecasts", by: "Heat loss sharpened the forecast." }).by).toBe("");
  expect(partsOf({ ...work, steps: [] }, 4, "words")).toMatchObject({ steps: false, across: false, how: [] });
});

test("from Medium up a tile says what was found over what the project is called, and typed words always win", () => {
  const work = { number: "", label: "", result: "", line: "", found: "8 mm was the favourite by a long way", title: "What size hole should you drill in a bee hotel?", steps: ["Drilled 5 sizes", "Counted for 21 weeks"] };
  const said = (z: TileSize, see: TileShows, more: Partial<typeof work> = {}, pair?: TilePair) => {
    const p = partsOf({ ...work, ...more }, z, see, pair);
    return [p.head, p.line];
  };
  for (const [z, see] of [[2, "graph"], [2, "words"], [3, "graph"], [3, "words"], [4, "graph"], [4, "picture"], [4, "words"]] as const) expect(said(z, see), `${z} ${see}`).toEqual([work.found, work.title]);
  // One thing fits on a Small tile, beside a quote or under an advert's phrase, and that is its title.
  expect(said(1, "words")[0]).toBe(work.title);
  expect(said(3, "quote")).toEqual([work.title, ""]);
  expect(said(3, "graph", {}, { asks: "field surveys" })[0]).toBe(work.title);
  // What the person typed for their tile heads it, and their own line stands under it.
  expect(said(3, "graph", { result: "Bees chose 8 mm" })).toEqual(["Bees chose 8 mm", work.title]);
  expect(said(3, "graph", { result: "Bees chose 8 mm", line: "Counted at 40 hotels." })).toEqual(["Bees chose 8 mm", "Counted at 40 hotels."]);
  // A project that says nothing of a finding has its title, once.
  expect(said(3, "graph", { found: "" })).toEqual([work.title, ""]);
  // A number heads its tile with its own label, and the title still says what it is about.
  expect(partsOf({ ...work, number: "8 mm", label: "the favourite hole" }, 3, "graph")).toMatchObject({ num: true, line: work.title });
});
