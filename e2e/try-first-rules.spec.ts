import { readdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { isTryPart, partsIn, triesOut, TRY_PARTS, withPart } from "../lib/try-first";
import { isActions, reached, ROOT, wayTo } from "./imports";

/*
 * Trying a new part first (decision 0054): the rule itself, run as it ships, and which pages can reach the file that reads
 * the browser's choice. It opens no page. What an admin and a stranger see is e2e/try-first.spec.ts.
 */

test.describe("The rule", () => {
  test("a cookie names a part or it doesn't, whatever else is in it", () => {
    for (const none of [undefined, null, "", ".", "...", "Themes", "THEMES", " themes", "themes ", "theme", "themes,themes", "th%65mes", "%", "%E0%A4%A", "__proto__", "constructor", "toString", "on", "1", "a.".repeat(1000), "themes".repeat(1000)])
      expect(partsIn(none), JSON.stringify(none)?.slice(0, 40)).toEqual([]);
    for (const one of ["themes", "themes.themes", "themes.__proto__", ".themes.", "nothing.themes", `${"a.".repeat(1000)}themes`]) expect(partsIn(one), one.slice(0, 40)).toEqual(["themes"]);
  });

  test("turning a part on or off leaves the others, and drops what isn't a part", () => {
    for (const part of TRY_PARTS) {
      const all = TRY_PARTS.join(".");
      expect(withPart(undefined, part, true)).toBe(part);
      expect(withPart("rubbish.__proto__", part, true)).toBe(part);
      expect(withPart(part, part, true)).toBe(part);
      expect(withPart(part, part, false)).toBe("");
      expect(withPart("", part, false)).toBe("");
      expect(withPart(all, part, true)).toBe(all);
      expect(partsIn(withPart(all, part, false))).toEqual(TRY_PARTS.filter((p) => p !== part));
    }
  });

  test("only the parts' own words are parts", () => {
    for (const part of TRY_PARTS) expect(isTryPart(part)).toBe(true);
    for (const v of [undefined, null, "", "Themes", "themes.themes", "__proto__", "length", 0, {}, ["themes"]]) expect(isTryPart(v), String(v)).toBe(false);
  });

  test("it is on for an admin whose browser says so, and nobody is asked who they are when it doesn't", async () => {
    let asked = 0;
    const as = (admin: boolean) => async () => {
      asked++;
      return admin;
    };
    for (const own of [undefined, "", "rubbish", "Themes"]) expect(await triesOut("themes", { own, admin: as(true) }), String(own)).toBe(false);
    expect(asked).toBe(0);
    expect(await triesOut("themes", { own: "themes", admin: as(true) })).toBe(true);
    expect(await triesOut("themes", { own: "themes", admin: as(false) })).toBe(false);
    expect(asked).toBe(2);
  });
});

test.describe("What can reach it", () => {
  const READS_THE_BROWSER = "lib/try-first-server.ts";
  const filesIn = (dir: string) => (readdirSync(path.join(ROOT, dir), { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).map((f) => path.join(dir, f));

  test("no public page can: a choice made in one browser would have to be read again for every visitor", () => {
    // Every file under app/, so a new public page is covered the day it is added. The three left out are the signed-in pages,
    // the route that drafts a project for someone signed in, and the pages only a development server has.
    const pages = [...filesIn("app").filter((f) => !/^app\/(\(app\)|dev)\//.test(f) && f !== "app/api/exhbts/draft/route.ts"), "middleware.ts", "lib/marketing-features.ts"];
    for (const p of ["app/(marketing)/page.tsx", "app/(marketing)/pricing/page.tsx", "app/start/page.tsx", "app/not-found.tsx", "app/layout.tsx", "app/api/health/route.ts"]) expect(pages).toContain(p);
    const ways = pages.map((p) => [p, reached(p, "server")] as const).filter(([, from]) => from.has(READS_THE_BROWSER));
    expect(ways.map(([, from]) => wayTo(from, READS_THE_BROWSER))).toEqual([]);
  });

  test("the signed-in pages can, so the same walk sees what it is for", () => {
    for (const p of ["app/(app)/admin/try/page.tsx", "app/(app)/portfolio/page.tsx", "app/(app)/account/billing/page.tsx"]) expect([...reached(p, "server").keys()], p).toContain(READS_THE_BROWSER);
  });

  test("the route that stores the choice reaches no server action", () => {
    const from = reached("app/api/admin/try/route.ts", "server");
    expect([...from.keys()].filter(isActions).map((f) => wayTo(from, f))).toEqual([]);
  });
});
