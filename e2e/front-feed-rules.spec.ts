import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { essayDoc, planetBook, sessionBook } from "../components/front/feed/Sheet";
import { ESSAY_DATES, PLANET_ROWS, SESSION_ROWS, SESSIONS } from "../lib/front/example-data";

/* What the files under the glass say, and the rule that keeps them the one picture put together by scrolling (decision 0051). It opens no page. */

const ROOT = path.resolve(__dirname, "..");
const css = readFileSync(path.join(ROOT, "components/front/feed/feed.css"), "utf8");

test.describe("The files and the graphs agree", () => {
  test("the sign-in rows are the graph's own sessions, and the busiest of the year are in school holidays", () => {
    // Row 106 of the file is the year's first session: a heading, and the year before it.
    for (const [row, , people, , off] of SESSION_ROWS) expect([people, off], `row ${row}`).toEqual([SESSIONS.people[row - 106], SESSIONS.holiday[row - 106] === 1]);
    const top = [...SESSIONS.people].map((v, i) => [v, SESSIONS.holiday[i]] as const).sort((a, b) => b[0] - a[0]).slice(0, 5);
    expect(top.every(([, off]) => off === 1), JSON.stringify(top)).toBe(true);
    expect(Math.max(...SESSIONS.people)).toBeLessThanOrEqual(43);
  });
  test("a planet's row is marked when only the per-star filter found it", () => {
    const marked = (planetBook.sheet.match(/class="on"/g) ?? []).length;
    expect(marked).toBe(PLANET_ROWS.filter((r) => r[3] === 1).length * 4);
    // The row that stays under the glass is a copy of the file's own first row.
    for (const book of [planetBook, sessionBook]) expect(book.sheet).toContain(book.heads);
  });
  test("every date on the essay's line with a day of its own is marked in the essay", () => {
    for (const d of ESSAY_DATES.filter((d) => !d.year)) {
      const said = new Date(`${d.day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
      expect(essayDoc, d.what).toContain(`<u data-t="${said}">`);
    }
    for (const d of ESSAY_DATES.filter((d) => d.year)) expect(essayDoc, d.what).toContain(d.day.slice(0, 4));
  });
});

test.describe("The one picture a page that scrolling puts together", () => {
  /** The check over a small site of our own, with this feed in it: what it says of the scroll. (Its list of movements is the whole site's, so it goes on to miss the rest.) */
  const check = (change: Record<string, string>) => {
    const at = mkdtempSync(path.join(tmpdir(), "motion-"));
    try {
      for (const f of ["scripts", "components/front/feed", "app/(front)/new/page.tsx"]) cpSync(path.join(ROOT, f), path.join(at, f), { recursive: true });
      for (const [f, body] of Object.entries(change)) {
        mkdirSync(path.dirname(path.join(at, f)), { recursive: true });
        writeFileSync(path.join(at, f), body);
      }
      for (const f of ["lib", "themes"]) mkdirSync(path.join(at, f), { recursive: true });
      writeFileSync(path.join(at, "package.json"), "{}");
      try {
        execFileSync(process.execPath, ["scripts/check-motion.mjs"], { cwd: at, encoding: "utf8", stdio: "pipe" });
        return "";
      } catch (e) {
        const said = String((e as { stderr?: string }).stderr);
        expect(said, "the check itself ran").toContain("Motion check failed");
        return said.includes("tied to the scroll") ? said : "";
      }
    } finally {
      rmSync(at, { recursive: true, force: true });
    }
  };
  const feed = "components/front/feed/feed.css";

  test("the strip as it is passes", () => {
    expect(check({})).toBe("");
  });
  test("a rule that could reach another feed, or anything outside this one, fails", () => {
    for (const rule of ['.front-feed .front-face { animation-timeline: view(); }', '.front-feed[data-feed="hand"] .front-face { animation-timeline: view(); }', '.front-feed[data-feed="scroll"] + p { animation-timeline: view(); }', ".front-essay { view-timeline: --a; }"])
      expect(check({ [feed]: `${css}\n${rule}` }), rule).toContain("tied to the scroll");
  });
  test("a second strip fed by the scroll, on Home or on another page, fails", () => {
    const page = readFileSync(path.join(ROOT, "app/(front)/new/page.tsx"), "utf8");
    expect(check({ "app/(front)/new/page.tsx": page.replace("<HomeTop />", "<HomeTop /><HomeTop />") })).toContain("tied to the scroll");
    expect(check({ "app/(front)/new/pricing/page.tsx": "export default () => <HomeTop />;" })).toContain("tied to the scroll");
    expect(check({ "components/front/Other.tsx": 'export const Other = () => <Feed by="scroll" />;' })).toContain("tied to the scroll");
    expect(check({ "components/front/Other.tsx": 'export const Other = () => <Feed by="hand" />;' })).toBe("");
  });
});
