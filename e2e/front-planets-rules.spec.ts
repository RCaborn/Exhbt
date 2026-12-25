import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { demoExhbts } from "../lib/exhbt";
import { along, BEST, extrasOf, lastWords, pileOf, SLOWLY, STRIP, toss, TRIES, tryWords } from "../lib/front/coins";
import { checked } from "../components/graphs/drawn";
import { foundTitle } from "../lib/front/example-graphs";
import { atRest, BOTH, BOX, countsOf, NEITHER, ONLY, pathOf, planetRows, planetWords, spotsOf, stepWords } from "../lib/front/planets";
import { SUBJECTS } from "../lib/front/subjects";
import { isNewPath } from "../lib/home-switch";
import { PLANETS_PAGE, planetsOn } from "../lib/planets-switch";
import { isPassPart, passCookie, passFor, passGood, TRY_HOME_COOKIE, TRY_PLANETS_COOKIE, TRY_START_COOKIE } from "../lib/try-first";
import { reached, ROOT } from "./imports";

/* Home's first screen of 12,000 planets (decision 0060): its rows, its words, its coins and its switch, run as they ship. It opens no page. */

const rows = planetRows(), counts = countsOf(rows);

test.describe("The rows", () => {
  test("they come out at the project's own counts", () => {
    expect(counts).toEqual({ stars: 1500, planets: 12_000, all: { both: 7320, only: 720, neither: 3960 }, small: { both: 2040, only: 540, neither: 3420 } });
  });

  test("every figure in the project's words is one of theirs", () => {
    const { all, small } = counts, share = (n: number, of: number) => `${Math.round((n / of) * 100)}%`;
    const project = JSON.stringify(demoExhbts.find((e) => e.slug === "small-planets"));
    const more = `${share(small.only, small.both)} more small test planets found`;
    expect(foundTitle("small-planets")).toBe(more);
    for (const words of [
      more,
      "Hid 12,000 test planets",
      `${share(small.both + small.only, 6000)} found, up from ${share(small.both, 6000)}`,
      `${share(all.both + all.only, 12_000)} found, up from ${share(all.both, 12_000)}`,
    ])
      expect(project).toContain(words);
    expect([share(small.both + small.only, 6000), share(all.both + all.only, 12_000)]).toEqual(["43%", "67%"]);
    expect(stepWords(counts).found[0]).toBe(`${more}.`);
  });

  test("each step says what the project's own step says", () => {
    const project = JSON.stringify(demoExhbts.find((e) => e.slug === "small-planets")).replaceAll("'", "’");
    for (const [said] of Object.values(stepWords(counts))) expect(project).toContain(said.slice(0, -1));
  });

  test("every planet is on the graph, once, in the picture the server draws", () => {
    const { x, y } = spotsOf(rows);
    for (let i = 0; i < counts.planets; i++) if (!(x[i]! >= 0 && x[i]! <= BOX[0] && y[i]! >= 0 && y[i]! <= BOX[1])) throw new Error(`planet ${i} is off it`);
    const drawn = [BOTH, ONLY, NEITHER].map((kind) => pathOf(rows, kind));
    expect(drawn.map((d) => d.split("h0").length - 1)).toEqual([7320, 720, 3960]);
    // The moves add up to where the planets are.
    let at = [0, 0];
    const ends = [...drawn[ONLY]!.matchAll(/([Mm])(-?\d+) ?(-?\d+)h0/g)].map(([, m, a, b]) => (at = m === "M" ? [+a!, +b!] : [at[0]! + +a!, at[1]! + +b!]).join());
    const own = [...rows.found.keys()].filter((i) => rows.found[i] === ONLY).map((i) => `${x[i]},${y[i]}`);
    expect(ends.sort()).toEqual(own.sort());
  });

  test("a planet is told in one line, with what its noise is counted in", () => {
    const one = [...rows.found.keys()].find((i) => rows.found[i] === ONLY)!;
    expect(planetWords(rows, one).join(" ")).toMatch(/^Test planet [\d,]+\. \d\.\d Earths across, round a star with [\d,]+ parts per million of noise\. Only the per-star filter found it\.$/);
    expect(atRest(counts)).toEqual(["12,000 made-up planets, hidden in starlight to test two filters.", "Press a dot."]);
  });

  test("no planet lies wholly under another, so each of the 12,000 has a place to be pressed", () => {
    const { x, y } = spotsOf(rows);
    expect(new Set(Array.from(x, (v, i) => `${v},${y[i]}`)).size).toBe(12_000);
  });

  test("the steps count the same planets as each other and as the names on the graph: the small ones", () => {
    const { usual, found } = stepWords(counts);
    expect(usual[1]).toBe("A filter takes out noise. The usual one is the same for every star, and finds 2,040 of the small planets.");
    expect(found[1]).toBe("The per-star filter is set to each star’s own noise. It finds the same 2,040 and 540 more.");
    // The count of every size was once on the step before the last, and read as a contradiction.
    expect(JSON.stringify(stepWords(counts))).not.toContain("7,320");
  });
});

test.describe("The coins", () => {
  const extras = extrasOf(rows), { ahead, sides } = toss(extras);

  test("the sums are done from the rows, and come out the same every time", () => {
    expect(extras.reduce((a, b) => a + b, 0)).toBe(540);
    expect([...toss(extrasOf(planetRows())).ahead]).toEqual([...ahead]);
    expect(sides).toHaveLength(SLOWLY);
    // Every try shown one at a time is its stars' sides, added up.
    sides.forEach((side, k) => expect(side.reduce((sum, s, i) => sum + s * extras[i]!, 0)).toBe(ahead[k]));
  });

  test("a thousand tries pile up round nought, and none comes near the real search", () => {
    expect(ahead).toHaveLength(TRIES);
    expect(Math.abs(ahead.reduce((a, b) => a + b, 0) / TRIES)).toBeLessThan(3);
    // The spread of so many coins is the root of the sum of their squares.
    const spread = Math.sqrt(extras.reduce((a, b) => a + b * b, 0));
    expect(Math.sqrt(ahead.reduce((a, b) => a + b * b, 0) / TRIES) / spread).toBeCloseTo(1, 1);
    expect(Math.max(...ahead)).toBe(70);
    // The server keeps room for the last sentence without tossing.
    expect(BEST).toBe(70);
    expect(lastWords(70, counts.small.only)).toBe("In 1,000 tries, luck never gave the per-star filter more than 70 extra planets. The real search gave it 540.");
    expect([32, -8, 0].map((n) => tryWords(0, n))).toEqual(["Try 1: 32 more for the per-star filter.", "Try 1: 8 more for the usual filter.", "Try 1: both filters get the same."]);
  });

  test("every pile and the real search are on the strip, and no pile is taller than it", () => {
    const high = new Map<number, number>();
    for (const v of ahead) high.set(pileOf(v), (high.get(pileOf(v)) ?? 0) + 1);
    for (const at of [...high.keys(), counts.small.only]) expect(along(at) > 0 && along(at) < 100, String(at)).toBe(true);
    expect(Math.max(...high.values())).toBeLessThan(100);
    expect(STRIP.pile % 2).toBe(0);
  });
});

test.describe("Three more, from other subjects", () => {
  test("nursing comes first, a humanities subject is there, and none of them is Alex's", () => {
    expect(SUBJECTS.map((s) => s.subject)).toEqual(["Nursing", "History", "Psychology"]);
    expect(JSON.stringify(SUBJECTS)).not.toMatch(/Alex|McNeil|St Andrews/);
  });
  test("the graph engine takes each as it would a student's, and every figure in its words is in its rows", () => {
    for (const { subject, recipe, rows } of SUBJECTS) expect(checked(recipe, rows), subject).toBeTruthy();
    const [ward, parish, sleep] = SUBJECTS, numbers = (i: number, col: number) => (SUBJECTS[i]!.rows.cols[col] as { v: number[] }).v;
    const falls = numbers(0, 1), mean = (l: number[]) => (l.reduce((a, b) => a + b, 0) / l.length / 10).toFixed(1);
    expect(ward!.recipe.facts.map((f) => f.text)).toEqual([mean(falls.slice(0, 6)), mean(falls.slice(6))]);
    expect(Math.max(...falls.slice(6))).toBeLessThan(Math.min(...falls.slice(0, 6)));
    const burials = numbers(1, 1), worst = burials.indexOf(Math.max(...burials));
    expect(burials[worst]! / burials[worst - 1]!).toBeGreaterThanOrEqual(2);
    expect(parish!.recipe.facts[0]!.text).toBe(String(burials[worst]));
    const band = numbers(2, 0), short = numbers(2, 1);
    expect(sleep!.work).toBe(`a survey of ${band.length} students`);
    const share = (b: number) => Math.round((100 * band.filter((v, i) => v === b && short[i]).length) / band.filter((v) => v === b).length);
    expect(sleep!.recipe.title).toBe(`Short sleep rose with paid work, from ${share(0)}% to ${share(3)}%`);
  });
});

test.describe("The switch", () => {
  const live = { production: true, phase2: true, home: true, graphs: true };
  test("it is off until the variable says on, letter for letter", () => {
    for (const variable of [undefined, "", "off", "On", "ON", " on", "on ", "true", "1"]) expect(planetsOn({ ...live, variable }), String(variable)).toBe(false);
    expect(planetsOn({ ...live, variable: "on" })).toBe(true);
  });
  test("on for everyone waits for the new Home and the new graphs", () => {
    expect(planetsOn({ ...live, variable: "on", graphs: false })).toBe(false);
    expect(planetsOn({ ...live, variable: "on", home: false })).toBe(false);
  });
  test("a pass opens it whatever the others say, and nothing opens it without Phase 2", () => {
    expect(planetsOn({ ...live, variable: undefined, home: false, graphs: false, pass: true })).toBe(true);
    expect(planetsOn({ ...live, variable: "on", phase2: false, pass: true })).toBe(false);
  });
  test("the development cookie counts in development alone", () => {
    expect(planetsOn({ ...live, variable: undefined, devCookie: "on" })).toBe(false);
    expect(planetsOn({ ...live, variable: "on", devCookie: "off" })).toBe(true);
    const dev = { production: false, phase2: true, home: false, graphs: false };
    expect(planetsOn({ ...dev, variable: undefined, devCookie: "on" })).toBe(true);
    expect(planetsOn({ ...live, production: false, variable: "on", devCookie: "off" })).toBe(false);
    expect(planetsOn({ ...live, production: false, variable: "on", devCookie: "rubbish" })).toBe(true);
  });
  test("it is off everywhere: no settings file names it", () => {
    for (const file of ["wrangler.jsonc", ".env.example", "playwright.config.ts"]) expect(readFileSync(path.join(ROOT, file), "utf8"), file).not.toMatch(/EXHBT_PLANETS["']?\s*[:=]\s*["']?on/);
  });
  test("its pass is its own: no other part's opens it, and it opens no other's", async () => {
    const own = await passFor("planets");
    expect(await passGood("planets", own)).toBe(true);
    for (const other of ["start", "home"] as const) {
      expect(await passGood(other, own), other).toBe(false);
      expect(await passGood("planets", await passFor(other)), other).toBe(false);
    }
    expect(isPassPart("planets")).toBe(true);
    expect(passCookie("x", undefined, "planets")).toMatchObject({ name: TRY_PLANETS_COOKIE, httpOnly: true, sameSite: "lax", path: "/" });
    expect(new Set([TRY_PLANETS_COOKIE, TRY_HOME_COOKIE, TRY_START_COOKIE]).size).toBe(3);
  });
  test("nobody can type the page's own address", () => expect(isNewPath(PLANETS_PAGE)).toBe(true));
});

test.describe("What is sent", () => {
  test("Home without it reaches none of its files, and the page with it leaves the rows to a file asked for later", () => {
    const PARTS = /(planets\/|planet-rows|front\/planets|front\/coins)/;
    const home = [...reached("app/(front)/new/page.tsx", "server").keys()];
    expect(home.filter((f) => PARTS.test(f))).toEqual([]);
    const page = reached("app/(front)/new/planets/page.tsx", "server");
    expect([...page.keys()]).toContain("components/front/planets/PlanetsHand.tsx");
    const hand = readFileSync(path.join(ROOT, "components/front/planets/PlanetsHand.tsx"), "utf8");
    expect(hand.match(/^import .*$/gm)!.filter((l) => !/from "react"|^import type/.test(l))).toEqual([]);
    expect(hand).toContain('import("./live")');
  });
});
