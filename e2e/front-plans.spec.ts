import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { ENTITLEMENTS, planFeatures, planLines, PLAN_NAMES } from "../lib/entitlements";
import { reached, ROOT, wayTo } from "./imports";

/* What the new Pricing says each plan includes, and what its pages may be made of (decision 0051). It opens no page. */

const swapped = (line: string) => line.replace(/ on you\.\S+$/, " on your address");
const PLANS = ["free", "premium", "max"] as const;

for (const newThemes of [false, true]) {
  test(`the lines are the plan's own, with the ${newThemes ? "new" : "earlier"} looks: nothing dropped, added or said twice`, () => {
    const lines = Object.fromEntries(PLANS.map((p) => [p, planLines(p, { newThemes })])) as Record<(typeof PLANS)[number], string[]>;
    const theirs = (p: (typeof PLANS)[number]) => planFeatures(p, { newThemes }).map(swapped);
    expect(lines.free).toEqual(theirs("free"));
    expect(lines.premium).toEqual(theirs("premium"));
    expect(lines.premium[0]).toBe(`Up to ${ENTITLEMENTS.premium.exhbts} projects hosted on your address`);
    const [first, ...more] = lines.max;
    expect(first).toBe(`Everything in ${PLAN_NAMES.premium}`);
    // What Max adds, and with Premium's lines every line of its own.
    expect(more.filter((l) => lines.premium.includes(l))).toEqual([]);
    expect(theirs("max").filter((l) => !more.includes(l) && !lines.premium.includes(l))).toEqual([]);
    expect(more.filter((l) => !theirs("max").includes(l))).toEqual([]);
    expect(more[0]).toBe(`Up to ${ENTITLEMENTS.max.exhbts} projects hosted on your address`);
    for (const p of PLANS) expect(lines[p].join(" "), p).not.toMatch(/you\.\w+/);
  });
}

test("no plan's figure is typed on Pricing or For universities", () => {
  for (const file of ["app/(front)/new/pricing/page.tsx", "app/(front)/new/universities/page.tsx"]) {
    const code = readFileSync(path.join(ROOT, file), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "");
    expect(code.match(/£\d|\b\d+ (?:projects?|roadmaps?|looks?)\b/g), file).toBeNull();
  }
});

test("a browser is sent neither the looks nor the graph engine with the two pages", () => {
  for (const file of ["app/(front)/new/pricing/page.tsx", "app/(front)/new/universities/page.tsx"]) {
    const from = reached(file, "server");
    // What a browser is sent starts at a "use client" file and follows its imports.
    const client = [...from.keys()].filter((f) => /^"use client"/m.test(readFileSync(path.join(ROOT, f), "utf8")));
    expect(client.length, file).toBeGreaterThan(0);
    for (const c of client) {
      const sent = reached(c);
      expect([...sent.keys()].filter((f) => /^lib\/(every-theme|portfolio-themes-new)\.ts$|^components\/graphs\/|^lib\/front\/example-data/.test(f)).map((f) => wayTo(sent, f)), c).toEqual([]);
    }
  }
});
