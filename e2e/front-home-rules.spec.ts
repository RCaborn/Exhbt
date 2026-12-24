import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { demoOwner } from "../lib/exhbt";
import { clouds } from "../lib/front/cloud";
import { PLANETS, PLANETS_MORE, WINTER_DAYS } from "../lib/front/example-data";
import { FIRST_WEEK, hoursOf, linesOf, weekOf, weeksIn } from "../lib/front/week";
import { WINTER_HOURS } from "../lib/front/winter-hours";
import { nameState } from "../lib/link-suggest";
import { PROFILE_LIMITS } from "../lib/portfolio-profile";
import { givenHash, readGiven as read } from "../lib/start/given";
import { ROOT } from "./imports";

/* Home under its first screen (decision 0051): the week of the winter, the clouds of points, and a name handed to the start. It opens no page. */

const DAYS = WINTER_DAYS.heat.length;

const readGiven = (hash: string) => read(hash, PROFILE_LIMITS.nameChars);

test.describe("The winter's week", () => {
  test("it opens on 18 to 24 January, and there is one for every day it can start on", () => {
    expect(weekOf(WINTER_DAYS, FIRST_WEEK)).toEqual({ when: "18 to 24 January", calendar: "6.0%", heat: "1.6%" });
    expect(weekOf(WINTER_DAYS, 0).when).toBe("1 to 7 October");
    expect(weekOf(WINTER_DAYS, 26).when).toBe("27 October to 2 November");
    expect(weekOf(WINTER_DAYS, weeksIn(DAYS) - 1).when).toBe("25 to 31 March");
  });
  test("the hours drawn give the same average errors as the days printed beside them", () => {
    const h = hoursOf(WINTER_HOURS);
    for (const k of ["real", "calendar", "heat"] as const) expect(h[k]).toHaveLength(DAYS * 24);
    const of = (l: Uint8Array, i: number) => h.lowest + h.step * l[i]!;
    for (let start = 0; start < weeksIn(DAYS); start++) {
      const said = weekOf(WINTER_DAYS, start);
      for (const k of ["calendar", "heat"] as const) {
        let sum = 0;
        for (let i = start * 24; i < (start + 7) * 24; i++) sum += Math.abs(of(h[k], i) - of(h.real, i)) / of(h.real, i);
        expect(Math.abs((sum / 168) * 100 - parseFloat(said[k])), `${said.when}, ${k}`).toBeLessThan(0.16);
      }
    }
  });
  test("each week's three lines stay in their box", () => {
    const h = hoursOf(WINTER_HOURS);
    for (let start = 0; start < weeksIn(DAYS); start += 5) {
      for (const d of Object.values(linesOf(h, start))) {
        const n = d.match(/-?[\d.]+/g)!.map(Number);
        expect(n).toHaveLength(336);
        expect(Math.min(...n)).toBeGreaterThanOrEqual(0);
        expect(Math.max(...n)).toBeLessThanOrEqual(100);
      }
    }
  });
});

test("the cloud has every planet in it once, inside its box", () => {
  const { points, fuller } = clouds().planets;
  const marks = (d: string) => d.match(/h0/g)!.length;
  expect(marks(points.many) + marks(points.manyMore)).toBe(PLANETS.found.filter((f) => f === 0).length);
  expect(marks(points.found)).toBe(PLANETS.found.filter((f) => f === 1).length);
  expect(marks(points.missed) + marks(points.missedMore)).toBe(PLANETS.found.filter((f) => f === 2).length);
  expect(marks(fuller.manyFuller) + marks(fuller.missedFuller)).toBe(PLANETS_MORE.found.length);
  // All that only the per-star filter found are drawn already, so the fuller cloud has no more of them, and no planet twice.
  expect(PLANETS_MORE.found).not.toContain(1);
  const all = [PLANETS, PLANETS_MORE].flatMap((l) => l.size.map((s, i) => `${s} ${l.noise[i]}`));
  expect(all.length - new Set(all).size).toBeLessThan(all.length / 100);
  for (const d of [...Object.values(points), ...Object.values(fuller)]) {
    let [x, y] = [0, 0];
    for (const [, to, a, b] of d.matchAll(/([Mm])(-?\d+) ?(-?\d+)h0/g)) {
      [x, y] = to === "M" ? [Number(a), Number(b)] : [x + Number(a), y + Number(b)];
      expect(x >= 0 && x <= 1000 && y >= 0 && y <= 600, `${x},${y}`).toBe(true);
    }
  }
});

test.describe("A name handed to the start", () => {
  test("it arrives as it was typed, after the # and nowhere else", () => {
    for (const name of ["Priya Shah", "Siobhán O'Brien", "Zoë Ćwikła", "A & B=C #1", "王小明", "100% me"]) {
      const { address } = nameState(name, 40);
      const url = new URL(`https://app.example/build${givenHash({ name, link: address })}`);
      expect(url.search).toBe("");
      expect(url.pathname).toBe("/build");
      expect(readGiven(url.hash)).toEqual({ name, link: address });
    }
  });
  test("a link anybody could write brings no more than a name and an address that could be claimed", () => {
    for (const no of ["", "#", "#name=", "#name=%20%20", "#name=%E2%80%8B", "#link=priya-shah", "#work", "#Name=Priya"]) expect(readGiven(no), no).toBeNull();
    for (const link of ["admin", "www", "exhbt", "a", "-", demoOwner.username, "x".repeat(80) + "-"]) expect(readGiven(`#name=Priya&link=${link}`)?.link ?? null, link).toBe(link.startsWith("xxx") ? "x".repeat(30) : null);
    expect(readGiven(`#name=${"p".repeat(500)}`)!.name.length).toBeLessThanOrEqual(60);
    expect(readGiven("#name=Priya&link=Priya%20Shah&job=Spy")).toEqual({ name: "Priya", link: "priya-shah" });
  });
  test("the field has no name, so a browser with no script can't put what was typed in an address", () => {
    const form = readFileSync(path.join(ROOT, "components/front/home/NameForm.tsx"), "utf8");
    expect(form.match(/<input[\s\S]*?\/>/)![0]).not.toMatch(/\sname=/);
    expect(form).not.toMatch(/localStorage|sessionStorage|document\.cookie|fetch\(|sendBeacon|pushState|replaceState/);
  });
});
