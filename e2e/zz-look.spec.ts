import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { DRAFT_WITH_AI } from "./add-exhbt";
import { buildAhead, NO_ONES_ID, uniqueEmail } from "./helpers";
import { FIXTURES } from "./graphs";
import { ROAD_PLANS } from "./graph-roads";
import { READY } from "./page-editor";
test.beforeAll(async ({ request }) => { test.setTimeout(600_000); await buildAhead(request, [DRAFT_WITH_AI, `/exhbts/${NO_ONES_ID}/edit`]); });
const dump = (name: string, b: Buffer) => { const s = b.toString("base64"); for (let i = 0; i < s.length; i += 4000) console.log(`PNG64|${test.info().project.name}|${name}|${String(i / 4000).padStart(4, "0")}|${s.slice(i, i + 4000)}`); };
const shot = async (page: Page, name: string) => dump(name, await page.screenshot({ type: "jpeg", quality: 65 }));
const base = ROAD_PLANS["gym-members-staying"]!, best = "The best score was 80 words a minute";
const ROADS = join(FIXTURES, "roads"), type = (f: string) => (f.endsWith("xlsx") ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : f.endsWith("csv") ? "text/csv" : "text/markdown");
const road = (n: string) => readdirSync(join(ROADS, n)).map((f) => ({ name: f, mimeType: type(f), buffer: readFileSync(join(ROADS, n, f)) }));
const five = [{ name: "report.txt", mimeType: "text/plain", buffer: Buffer.from("I scored five people on a typing test at my sixth form and wrote up what I saw. The best score was 80 words a minute. I timed each person for one minute on the same passage and counted the words they got right. I ran it twice to check.") }, { name: "scores.csv", mimeType: "text/csv", buffer: Buffer.from("Student email,Score\njo.bell@student.ac.uk,41\nsam.lee@student.ac.uk,72\nade.cole@student.ac.uk,55\nkit.rowe@student.ac.uk,63\nmia.hart@student.ac.uk,80\n") }];
for (const [name, files, plan, off] of [
  ["emails", five, { ...base, finding: best, title: best, measure: "Words a minute", also: [], file: { ...base.file, y: ["Score"], x: "Student email", how: "" as const } }, ""],
  ["knee", road("knee-angle-agreement"), ROAD_PLANS["knee-angle-agreement"]!, "One line per reading."],
  ["cafe", road("cafe-profit-bridge"), ROAD_PLANS["cafe-profit-bridge"]!, "Each stroke is £500 of profit."],
] as const)
  test(`look ${name}`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.request.get(`/auth/dev?email=${encodeURIComponent(uniqueEmail("look"))}&next=/account`, { maxRedirects: 0 });
    await page.request.get("/dev/plan?plan=premium&next=/account", { maxRedirects: 0 });
    await page.request.get("/dev/admin?role=admin");
    await page.request.post("/api/admin/try", { form: { part: "graphs", on: "1" }, maxRedirects: 0 });
    await page.route(/\/graph\/plan$/, async (r) => {
      const d = r.request().postDataJSON() as { step?: string; pictures?: { letter: string }[] }, res = await r.fetch();
      if (d.step === "plan" || d.step === "again") return r.fulfill({ status: 200, json: { answer: plan } });
      if (d.pictures) return r.fulfill({ status: 200, json: { answer: { pictures: d.pictures.map((p) => ({ letter: p.letter, told: "", shows: "yes", untrue: p.letter === "B" ? [{ said: off, source: "something else" }] : [] })), best: "B", why: "It does." } } });
      return r.fulfill({ response: res });
    });
    await page.goto(DRAFT_WITH_AI);
    await expect(page.locator("form[data-ready=true]")).toBeAttached();
    await page.locator("#files").setInputFiles([...files]);
    await expect(page.getByTestId("file-status").filter({ hasText: "uploaded" })).toHaveCount(files.length);
    await page.getByRole("button", { name: "Draft my write-up" }).click();
    await page.waitForURL(/\/exhbts\/[0-9a-f-]{36}\/edit/);
    await expect(page.locator(READY)).toBeAttached();
    const line = page.getByTestId("graph-line");
    await page.waitForTimeout(2_000);
    await expect(line.filter({ hasText: "Making" })).toHaveCount(0, { timeout: 90_000 });
    const add = line.getByRole("button", { name: "Add it" });
    if (await add.isVisible().catch(() => false)) await add.click();
    await page.waitForTimeout(500);
    await shot(page, `${name}-1`);
    const show = line.getByRole("button", { name: "Show it" });
    if (await show.isVisible().catch(() => false)) await show.click();
    else await page.locator(`${READY} [data-section-id] :is(.graph, svg, figure)`).first().scrollIntoViewIfNeeded().catch(() => undefined);
    await page.waitForTimeout(1_800);
    await shot(page, `${name}-2`);
  });
