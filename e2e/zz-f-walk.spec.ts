import { mkdirSync, writeFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { normaliseDoc, type SectionOf } from "../lib/exhbt/blocks";
import { isSaid } from "../lib/graph-recipe";
import { expect, test } from "./editor-test";
import { MINE } from "./zz-f-data";
import { DRAFT_WITH_AI } from "./add-exhbt";
import { docNow, freshName, readStored, waitSaved } from "./page-editor";
const O = "/tmp/claude-0/s/707838359436/scratchpad/night/graphs/zz-f-walk/"; mkdirSync(O, { recursive: true });
const graphIn = (d: any) => d.sections.find((s: any) => s.kind === "graph") as SectionOf<"graph">;
for (const m of MINE) test(`walk ${m.id}`, async ({ page, browser }) => {
  test.setTimeout(300_000);
  const errors: string[] = [], log = (...a: unknown[]) => console.log(`[${m.id}]`, ...a); page.on("pageerror", (e) => errors.push(e.message));
  const who = freshName("walk"); await page.goto(`/dev/portfolio?username=${who}&plan=max&count=0`); await page.goto(`/auth/dev?email=${who}@example.com&next=/exhbts`);
  log("ADMIN", (await page.request.get("/dev/admin?role=admin")).status(), (await page.request.post("/api/admin/try", { form: { part: "graphs", on: "1" }, maxRedirects: 0 })).status());
  page.on("response", (r) => { if (/\/graph(\/plan)?$/.test(new URL(r.url()).pathname)) log("CALL", r.request().method(), new URL(r.url()).pathname.slice(-11), r.status()); });
  await page.goto(DRAFT_WITH_AI);
  await expect(page.locator("form[data-ready=true]")).toBeAttached();
  await page.locator("#files").setInputFiles([{ name: "report.txt", mimeType: "text/plain", buffer: Buffer.from(m.report + " I checked each number against the file twice.") }, { name: m.file, mimeType: "text/csv", buffer: Buffer.from(m.csv) }]);
  await expect(page.getByTestId("file-status").filter({ hasText: "uploaded" })).toHaveCount(2);
  await page.locator("#notes").fill("stand-in: graph picture");
  await page.getByRole("button", { name: "Draft my write-up" }).click();
  await page.waitForURL(/\/exhbts\/[0-9a-f-]{36}\/edit/, { timeout: 90_000 });
  const id = /exhbts\/([0-9a-f-]{36})/.exec(page.url())![1]!;
  await expect(page.locator('[data-editor="page"][data-ready="true"]')).toBeVisible();
  const line = page.getByTestId("graph-line"); await expect(line).toContainText(/Your graph is (ready|in)\./, { timeout: 60_000 }).catch(async () => log("LINE", await line.allInnerTexts()));
  const add = line.getByRole("button", { name: "Add it" }); if (await add.isVisible()) await add.click();
  const check = page.getByRole("button", { name: /^Check this graph/ }).first();
  await expect(check).toBeVisible({ timeout: 30_000 });
  await check.click();
  const s = page.locator('dialog[data-sheet="chart"]');
  await expect(s.locator(".graph").first()).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1200);
  await s.screenshot({ path: `${O}${m.id}-1-sheet.png` });
  log("STANDS ON", (await s.getByRole("region", { name: "Where its numbers came from" }).getByRole("listitem").allInnerTexts().catch(() => [])).join(" / ").replace(/\n/g, " ~ "));
  await s.locator("summary", { hasText: /^Numbers$/ }).click();
  if (m.id === "robotics") {
    await s.getByLabel("A file with your numbers").setInputFiles({ name: m.file, mimeType: "text/csv", buffer: Buffer.from(m.csv) });
    const use = s.getByRole("button", { name: /^Use this graph/ }); await expect(use.first()).toBeVisible({ timeout: 30_000 });
    log("OFFERED", JSON.stringify(await use.evaluateAll((b) => b.map((e) => e.getAttribute("aria-label")))));
    await s.screenshot({ path: `${O}${m.id}-1b-choices.png` });
    await use.filter({ hasNotText: "same graph" }).last().click().catch(() => use.last().click()); await page.waitForTimeout(1500);
    log("NOW", (await s.locator(".xe-graph-look").innerText()).split("\n")[0]);
    if (!(await s.locator(".xe-graph-grid").isVisible())) await s.locator("summary", { hasText: /^Numbers$/ }).click();
  }
  const told = s.locator("[data-told]"), look = s.locator(".xe-graph-look").first();
  if (m.cell) {
    const box = (n: string) => s.locator(".xe-graph-grid").getByRole("textbox", { name: new RegExp(`^${n.replace(/[()%]/g, ".")}`) });
    log("BOXES", JSON.stringify(await s.locator(".xe-graph-grid").getByRole("textbox").evaluateAll((b) => b.slice(0, 9).map((e) => `${e.getAttribute("aria-label")}=${(e as HTMLInputElement).value}`))));
    if (m.wrong) { const b = box(m.wrong[0]).last(); const was = await b.inputValue(); await b.fill(m.wrong[1]); await b.blur(); await page.waitForTimeout(500); log("WRONG", m.wrong.join("="), "->", JSON.stringify(await s.getByRole("alert").allInnerTexts())); await s.screenshot({ path: `${O}${m.id}-2-wrong.png` }); await b.fill(was); await b.blur(); await page.waitForTimeout(400); }
    const boxes = m.id === "robotics" ? s.locator(".xe-graph-grid").getByRole("textbox", { name: /, Times$/ }) : box(m.cell), values = await boxes.evaluateAll((e) => e.map((x) => (x as HTMLInputElement).value)), k = Math.max(0, values.findIndex((v) => /^-?\d/.test(v) && v !== m.to));
    const before = await look.innerText(); await boxes.nth(k).fill(m.to); await boxes.nth(k).blur(); await page.waitForTimeout(900);
    log("EDIT", m.cell, values[k], "->", m.to, "alert", JSON.stringify(await s.getByRole("alert").allInnerTexts()), "told", JSON.stringify(await told.allInnerTexts()), "changed", before !== (await look.innerText()));
    await s.getByRole("button", { name: "Add a row" }).click(); await page.waitForTimeout(500);
    log("ADDED", JSON.stringify(await s.locator(".xe-graph-grid td[colspan]").allInnerTexts()), "told", JSON.stringify(await told.allInnerTexts()));
    await s.screenshot({ path: `${O}${m.id}-3-edited.png` });
    const mid = await look.innerText(); await s.locator(".xe-graph-grid").getByRole("button", { name: /^Remove/ }).last().click(); await page.waitForTimeout(500);
    log("REMOVED, words the same", mid === (await look.innerText()), JSON.stringify(await s.locator(".text-error").allInnerTexts()));
  }
  await s.getByRole("button", { name: "Looks right" }).click();
  await expect.poll(async () => isSaid(graphIn(await docNow(page)))).toBe(true);
  await waitSaved(page, id);
  await s.getByRole("button", { name: "Done" }).click();
  await page.locator("[data-topbar] .xe-publish").click();
  const step = page.locator('dialog[data-sheet="publish"]'); await expect(step).toBeVisible(); await page.waitForTimeout(1500);
  log("PUBLISH SHEET", (await step.locator("[data-publish-graphs]").allInnerTexts()).join(" ").replace(/\n+/g, " ~ ").slice(0, 700));
  await step.screenshot({ path: `${O}${m.id}-4-publish.png` });
  await page.waitForTimeout(300);
  writeFileSync(`${O}${m.id}.json`, JSON.stringify(graphIn(normaliseDoc((await readStored(page, id)).working))));
  for (const c of await step.getByRole("checkbox").all()) if (!(await c.isChecked())) await c.check();
  const go = step.getByRole("button", { name: /^Publish/ }).last(); await go.click(); await page.waitForTimeout(4000);
  log("AFTER PUBLISH", (await step.innerText().catch(() => "closed")).replace(/\n+/g, " ~ ").slice(0, 300));
  const pub = (await readStored(page, id)).published; log("published", !!pub, "errors", errors);
  await page.screenshot({ path: `${O}${m.id}-5-after.png` });
  const href = await page.evaluate(() => [...document.querySelectorAll("a")].map((a) => a.getAttribute("href") ?? "").find((h) => /\/p\/[^/]+\/[^/?]+/.test(h)) ?? ""); log("href", href);
  const url = href ? new URL(href, page.url()).pathname : ""; if (!url) return;
  for (const [n, w, h, t] of [["laptop", 1440, 900, false], ["phone", 390, 844, true]] as const) {
    const c = await browser.newContext({ baseURL: new URL(page.url()).origin, viewport: { width: w, height: h }, hasTouch: t, isMobile: t }), p = await c.newPage(), bad: string[] = []; p.on("pageerror", (e) => bad.push(e.message));
    await p.goto(url); await p.waitForTimeout(1000); const g = p.locator(".graph, .xp-figure").first(); await g.scrollIntoViewIfNeeded(); await p.waitForTimeout(1500);
    log(n, "wide", await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), "tip", await p.locator(".gx-tip").count(), "errors", bad, "GRAPH", (await g.innerText()).replace(/\s*\n+\s*/g, " ~ ").slice(0, 900));
    await p.screenshot({ path: `${O}${m.id}-6-${n}.png`, fullPage: true });
    if (n === "laptop") { const see = p.locator(".graph-see").first(); if (await see.count()) { await see.click(); log("NUMBERS", (await p.locator(".graph-see + *").first().innerText()).replace(/\s*\n+\s*/g, " ~ ").slice(0, 1200)); await see.click(); } const pdf = await p.pdf({ path: `${O}${m.id}.pdf`, format: "A4", printBackground: true }); log("A4 pages", (pdf.toString("latin1").match(/\/Type\s*\/Page\b/g) ?? []).length); }
    await c.close();
  }
});
