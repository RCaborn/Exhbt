import { createHmac } from "node:crypto";
import { readdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { sign, verify } from "../lib/signed";
import { isTryPart, OWN_PARTS, partsIn, PASS_SECONDS, startPass, startPassGood, triesOut, TRY_PARTS, withPart } from "../lib/try-first";
import { isActions, reached, ROOT, wayTo } from "./imports";

/*
 * Trying a new part first (decision 0054): the rules themselves, run as they ship, and which files can reach the ones that
 * read an admin's choice. It opens no page. What an admin and a stranger see is e2e/try-first.spec.ts for the start,
 * e2e/try-first-themes.spec.ts for the themes, e2e/try-first-folder.spec.ts for the folder import and
 * e2e/try-first-pages.spec.ts for stories and tiles.
 */

test("only the parts' own words are parts", () => {
  for (const part of TRY_PARTS) expect(isTryPart(part)).toBe(true);
  for (const v of [undefined, null, "", "Start", "start ", "start.start", "Themes", "themes.themes", "__proto__", "length", 0, {}, ["start"]]) expect(isTryPart(v), String(v)).toBe(false);
});

test.describe("A part tried while logged in", () => {
  test("a cookie names a part or it doesn't, whatever else is in it", () => {
    for (const none of [undefined, null, "", ".", "...", "Themes", "THEMES", " themes", "themes ", "theme", "themes,themes", "th%65mes", "%", "%E0%A4%A", "__proto__", "constructor", "toString", "on", "1", "start", "a.".repeat(1000), "themes".repeat(1000)])
      expect(partsIn(none), JSON.stringify(none)?.slice(0, 40)).toEqual([]);
    for (const one of ["themes", "themes.themes", "themes.__proto__", ".themes.", "nothing.themes", "start.themes", `${"a.".repeat(1000)}themes`]) expect(partsIn(one), one.slice(0, 40)).toEqual(["themes"]);
    // Two are read in the parts' own order, however they were written.
    for (const both of ["themes.folder", "folder.themes", "folder.nothing.themes.folder"]) expect(partsIn(both), both).toEqual(["themes", "folder"]);
  });

  test("turning a part on or off leaves the others, and drops what isn't a part", () => {
    for (const part of OWN_PARTS) {
      const all = OWN_PARTS.join(".");
      expect(withPart(undefined, part, true)).toBe(part);
      expect(withPart("rubbish.__proto__", part, true)).toBe(part);
      expect(withPart(part, part, true)).toBe(part);
      expect(withPart(part, part, false)).toBe("");
      expect(withPart("", part, false)).toBe("");
      expect(withPart(all, part, true)).toBe(all);
      expect(partsIn(withPart(all, part, false))).toEqual(OWN_PARTS.filter((p) => p !== part));
    }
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

const b64 = (text: string) => Buffer.from(text).toString("base64url");
const LONG = "9999999999";

test.describe("The start's pass", () => {
  test("it is good for a day, to the second", async () => {
    const now = Date.UTC(2026, 11, 23, 14, 30);
    const pass = await startPass(now);
    for (const at of [now, now + 1000, now + (PASS_SECONDS - 1) * 1000]) expect(await startPassGood(pass, at)).toBe(true);
    for (const at of [now + PASS_SECONDS * 1000, now + 365 * PASS_SECONDS * 1000]) expect(await startPassGood(pass, at)).toBe(false);
  });

  test("nothing else is one: not made up, not altered, not signed by someone else, not signed by us for something else", async () => {
    const pass = await startPass();
    const [body, sig] = pass.split(".") as [string, string];
    const theirs = createHmac("sha256", "another secret").update(`try-start.${LONG}`).digest("base64url");
    const not = {
      nothing: undefined,
      empty: "",
      "one dot": ".",
      word: "quiet",
      unsigned: `try-start.${LONG}`,
      "signed with nothing": `${b64(`try-start.${LONG}`)}.`,
      "another day under our signature": `${b64(`try-start.${LONG}`)}.${sig}`,
      "another secret's": `${b64(`try-start.${LONG}`)}.${theirs}`,
      "cut short": pass.slice(0, -1),
      "no signature": body,
      "not base64": `%%%.${sig}`,
      "not text": `${Buffer.from([0xff, 0xfe, 0x00]).toString("base64url")}.${sig}`,
    };
    for (const [name, value] of Object.entries(not)) expect(await startPassGood(value), name).toBe(false);
    // Each of these carries our own signature.
    for (const other of ["", "try-start.", "try-start.1", `try-start.${LONG}0`, `try-start.${LONG} `, `try-start.${LONG}\n`, `unsub:try-start.${LONG}`, `start.${LONG}`, LONG, "3f2b1c9e-8a4d-4c61-9f0e-2b7d5a6c8e10", "try-start.1e10000000"])
      expect(await startPassGood(await sign(other)), JSON.stringify(other)).toBe(false);
  });
});

test("what was signed before the signing moved to a file of its own still reads, letter for letter", async () => {
  test.skip(Boolean(process.env.EXHBT_COOKIE_SECRET), "These were made with the secret development uses.");
  // Made by lib/access.ts as it was: an unsubscribe link, a browser's roadmaps, an invite and a referral.
  const before = {
    "unsub:zoë@example.com": "dW5zdWI6em_Dq0BleGFtcGxlLmNvbQ.OH8qVKgiHjvrFMcOpqpjnPUn-j0EgwRZzBbXuBNcdM8",
    "3f2b1c9e-8a4d-4c61-9f0e-2b7d5a6c8e10,7a1d": "M2YyYjFjOWUtOGE0ZC00YzYxLTlmMGUtMmI3ZDVhNmM4ZTEwLDdhMWQ.Yp4LBXNLH7jxr0hCQlyas0TZOP8UkNVu43k9PqBua-E",
    "invite:1:abc?/+~": "aW52aXRlOjE6YWJjPy8rfg.jGbHCKpicSZKWKtEqmzL_Jtcx2b2BnrukLnoxLWmPXE",
    "ABC123|1766490000000": "QUJDMTIzfDE3NjY0OTAwMDAwMDA.k4mWnF47dNKykHoCFsW1161IwIN_dDJPvpkPd1rE63U",
  };
  for (const [payload, token] of Object.entries(before)) {
    expect(await verify(token), payload).toBe(payload);
    expect(await sign(payload)).toBe(token);
  }
  for (const none of [undefined, "", ".", "a", "a.", ".a", "%.%", before["unsub:zoë@example.com"].slice(0, -2)]) expect(await verify(none), String(none)).toBeNull();
});

test.describe("What can reach what", () => {
  /** The three files that read what this browser has turned on. */
  const READS_THE_PASS = "lib/start-switch-server.ts";
  const READS_HOMES_PASS = "lib/home-here-server.ts";
  const READS_THE_CHOICE = "lib/try-first-server.ts";
  const filesIn = (dir: string) => (readdirSync(path.join(ROOT, dir), { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).map((f) => path.join(dir, f));

  test("no public page reads any of them: it would have to be made again for every visitor", () => {
    // Everything but the signed-in pages, the start itself, the routes that serve them and the tests' own pages.
    const pages = [...filesIn("app").filter((f) => !/^app\/(\(app\)|\(start\)|api|auth|dev)\//.test(f)), "app/api/health/route.ts"];
    for (const p of ["app/(marketing)/page.tsx", "app/(marketing)/pricing/page.tsx", "app/(portfolio)/p/[username]/page.tsx", "app/start/page.tsx", "app/(front)/new/page.tsx", "app/(front)/new/planets/page.tsx", "app/(front)/new/start/page.tsx", "app/(front)/new/start/own/page.tsx", "app/not-found.tsx", "app/layout.tsx", "app/sitemap.ts"]) expect(pages).toContain(p);
    const ways = pages.map((p) => reached(p, "server")).flatMap((from) => [READS_THE_PASS, READS_HOMES_PASS, READS_THE_CHOICE].filter((f) => from.has(f)).map((f) => wayTo(from, f)));
    expect(ways).toEqual([]);
  });

  test("the start, its routes and the signed-in pages do, so the same walk sees what it is for", () => {
    for (const p of ["app/(app)/admin/try/page.tsx", "app/(app)/portfolio/page.tsx", "app/(app)/account/billing/page.tsx", "app/(app)/exhbts/new/page.tsx", "app/api/exhbts/draft/route.ts"]) expect([...reached(p, "server").keys()], p).toContain(READS_THE_CHOICE);
    for (const p of ["app/(start)/build/page.tsx", "app/api/build/state/route.ts", "app/api/build/link/route.ts", "app/api/build/event/route.ts"]) expect([...reached(p, "server").keys()], p).toContain(READS_THE_PASS);
    for (const p of ["app/(app)/login/page.tsx", "app/(app)/login/new/page.tsx"]) expect([...reached(p, "server").keys()], p).toContain(READS_HOMES_PASS);
  });

  test("the middleware reads it without the store, which it can't run", () => {
    const from = reached("middleware.ts", "server");
    expect([...from.keys()]).toContain("lib/try-first.ts");
    for (const no of ["lib/store.ts", "lib/access.ts"]) expect(from.has(no) ? wayTo(from, no) : "", no).toBe("");
  });

  test("no route reaches a file of server actions: Next would hand it saves it can't run", () => {
    const routes = filesIn("app").filter((f) => /\/route\.tsx?$/.test(f));
    expect(routes.length).toBeGreaterThan(40);
    const ways = routes.flatMap((r) => {
      const from = reached(r, "server");
      return [...from.keys()].filter(isActions).map((f) => wayTo(from, f));
    });
    expect(ways).toEqual([]);
  });
});
