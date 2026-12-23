import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { clears, fieldTotal, makeDots, sharesOf, type Clear, type Share } from "../lib/start/dots";
import { NO_STUDY } from "../lib/start/study-line";

/**
 * The page behind the start's sheet (decision 0045), where it can be tested with no browser: the page everyone else gets
 * is the page it was, and the dots come from the answers and nothing else. e2e/start-screens.spec.ts draws it.
 */

const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)]));

test.describe("PortfolioHome's slots for the start", () => {
  test("in every look, a page without them has everything a page with them has, and its own parts where the slots go", () => {
    test.setTimeout(120_000);
    const drawn = JSON.parse(execFileSync("node", ["--import", "tsx", "--import", "./e2e/fixtures/start/no-fonts.mjs", "e2e/fixtures/start/home-slots.mts"], { maxBuffer: 1 << 28, encoding: "utf8" })) as { what: string; plain: string; slotted: string }[];
    expect(drawn.length).toBeGreaterThanOrEqual(8 * 2 * 3 * 2);
    for (const { what, plain, slotted } of drawn) {
      expect(plain, what).not.toContain("x-slot");
      const rest = slotted.split("<x-slot></x-slot>");
      // The address, the band, and the intro in the looks whose hero is the photo beside the name.
      expect(rest.length, what).toBeGreaterThanOrEqual(3);
      expect(rest.length, what).toBeLessThanOrEqual(4);
      expect(plain.startsWith(rest[0]!), `${what}: before the first slot`).toBe(true);
      expect(plain.endsWith(rest.at(-1)!), `${what}: after the last`).toBe(true);
      let from = 0;
      for (const part of rest) {
        const at = plain.indexOf(part, from);
        expect(at, `${what}: between two slots`).toBeGreaterThanOrEqual(from);
        from = at + part.length;
      }
    }
  });

  test("nobody passes one but the start", () => {
    const using = [...files("app"), ...files("components")].filter((f) => /\.tsx?$/.test(f) && /\b(?:chipSlot|introSlot|bandSlot)\b/.test(readFileSync(f, "utf8")));
    expect(using.sort()).toEqual(["components/portfolio/PortfolioHome.tsx", "components/start/Page.tsx"]);
  });
});

test.describe("the dots", () => {
  const size = { w: 390, h: 1200 };
  const none = { name: "", heading: null, job: "", studying: true, study: NO_STUDY, link: "", noLink: false };
  const alex = { ...none, name: "Alex McNeil", heading: "data" as const, study: { ...NO_STUDY, level: "masters" as const, subject: "Physics", place: "Leeds", year: "2027" } };
  const field = (list: Share[]) => list.map(([key, seed, part]) => [key, makeDots(seed, Math.max(1, Math.round(part * fieldTotal(size))), size).map((d) => [d.px, d.py, d.c, d.r])]);

  test("the same answers give the same dots, every time", () => {
    expect(field(sharesOf(alex, "Alex McNeil", true))).toEqual(field(sharesOf({ ...alex }, "Alex McNeil", true)));
  });

  test("another name with the same answers gives another field", () => {
    const [a, b] = [sharesOf(alex, "Alex McNeil", true), sharesOf({ ...alex, name: "Alex McNeal" }, "Alex McNeal", true)];
    const seeds = new Set(a.map(([, seed]) => seed));
    // The first letters are the same letters, and the few dots everyone starts with. All the rest differ.
    expect(b.filter(([key, seed]) => seeds.has(seed) && !/^(?:base|n\d)$/.test(key))).toEqual([]);
  });

  test("a letter more adds dots and moves none, and a letter less takes those back", () => {
    const [short, long] = [sharesOf({ ...none, name: "Ale" }, "", false), sharesOf({ ...none, name: "Alex" }, "", false)];
    expect(long.slice(0, short.length)).toEqual(short);
    expect(long).toHaveLength(short.length + 1);
  });

  test("each answer adds its share, and a typed job takes the place of a choice", () => {
    const sum = (list: Share[]) => list.reduce((n, [, , part]) => n + part, 0);
    const steps = [none, { ...none, name: "Alex" }, { ...none, name: "Alex", heading: "data" as const }, { ...alex, name: "Alex" }].map((s) => sum(sharesOf(s, "Alex", false)));
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
    expect(sum(sharesOf(alex, "Alex McNeil", true))).toBeLessThanOrEqual(1);
    const typed = sharesOf({ ...alex, job: "Data analyst" }, "Alex McNeil", false).map(([key]) => key);
    expect(typed).toContain("j0");
    expect(typed).not.toContain("heading");
    // Not studying takes the studies' dots away.
    expect(sharesOf({ ...alex, studying: false }, "", false).map(([key]) => key).filter((k) => /^(?:level|s\d|p\d|year)$/.test(k))).toEqual([]);
  });

  test("no dot lies on the words, and they thin out towards them", () => {
    const words: Clear = [100, 300, 180, 40, 9, 36];
    const dots = makeDots(1, 26_000, size).filter((d) => !d.sparse && clears(d, [words]));
    const away = (d: { px: number; py: number }) => Math.hypot(Math.max(100 - d.px, 0, d.px - 280), Math.max(300 - d.py, 0, d.py - 340));
    expect(Math.min(...dots.map(away))).toBeGreaterThanOrEqual(9);
    const [near, far] = [dots.filter((d) => away(d) < 22).length, dots.filter((d) => away(d) >= 50 && away(d) < 63).length];
    expect(near).toBeLessThan(far / 2);
  });

  test("a screen never holds more than 26,000", () => {
    expect(fieldTotal({ w: 2560, h: 1800 })).toBe(26_000);
    expect(fieldTotal(size)).toBe(Math.round((390 * 1200) / 42));
  });
});
