import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { ENTITLEMENTS, planFeatures, planLines, PLAN_NAMES } from "../lib/entitlements";
import { demoOwner } from "../lib/exhbt";
import { EXAMPLES, foundTitle } from "../lib/front/example-graphs";
import { reached, ROOT, wayTo } from "./imports";

/* What the new Pricing says each plan includes, and what its pages may be made of (decision 0051). It opens no page of the site. */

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

test("Max alone says links show when they were opened, once everyone has that", () => {
  const line = "See when each link was opened";
  for (const of of [planFeatures, planLines]) {
    for (const p of PLANS) expect(of(p), p).not.toContain(line);
    expect(of("max", { opened: true }).filter((l) => !of("max").includes(l))).toEqual([line]);
    for (const p of ["free", "premium"] as const) expect(of(p, { opened: true })).toEqual(of(p));
  }
});

test("no plan's figure is typed on Pricing or For universities", () => {
  for (const file of ["app/(front)/new/pricing/page.tsx", "app/(front)/new/universities/page.tsx"]) {
    const code = readFileSync(path.join(ROOT, file), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "");
    expect(code.match(/£\d|\b\d+ (?:projects?|roadmaps?|looks?)\b/g), file).toBeNull();
  }
});

test("the small pictures' faces have every letter that is set in them", async ({ page }) => {
  const said = [...demoOwner.name, ...demoOwner.name.toUpperCase(), ...EXAMPLES.map(foundTitle).join("")].filter((c, i, all) => all.indexOf(c) === i && c.trim());
  const dir = path.join(ROOT, "components/front/fonts");
  const files = readdirSync(dir).filter((f) => f.endsWith(".woff2"));
  expect(files).toHaveLength(7);
  for (const f of files) {
    // A letter the file lacks is drawn in the fallback, at the width it has there.
    const lacks = await page.evaluate(
      async ({ data, said }) => {
        const face = await new FontFace("mini", `url(data:font/woff2;base64,${data})`).load();
        document.fonts.add(face);
        const c = document.createElement("canvas").getContext("2d")!;
        const wide = (font: string, s: string) => ((c.font = `100px ${font}`), c.measureText(s).width);
        const out = said.filter((s) => wide("mini, serif", s) === wide("serif", s) && wide("mini, monospace", s) === wide("monospace", s));
        document.fonts.delete(face);
        return out;
      },
      { data: readFileSync(path.join(dir, f)).toString("base64"), said },
    );
    expect(lacks, f).toEqual([]);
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
