import { expect, test, type Page } from "@playwright/test";
import type { ExhbtDoc } from "../lib/exhbt/blocks";
import { cleanStart, newStart, startReducer, whoOf, type StartAction } from "../lib/start/state";
import { NO_ONES_ID, uniqueEmail } from "./helpers";
import { READY } from "./page-editor";
import { connection, go, heading, openOn, ready, switchOn, uniqueLink } from "./start";
const WORDS = "I timed how long people waited at three library desks for one week in March. The west desk was quickest at 4 minutes. I logged each wait in a spreadsheet and took the average for each desk. I checked the times against the desk's own record. The east desk took 9 minutes and the main desk took 12 minutes.";
const files = (cue = "") => [{ name: "report.txt", mimeType: "text/plain", buffer: Buffer.from(`${WORDS}\n\n${cue}\n`) }, { name: "queues.csv", mimeType: "text/csv", buffer: Buffer.from("Desk,Minutes waited\nWest,4\nEast,9\nMain,12\n") }];
const say = (...a: unknown[]) => console.log("REV", test.info().project.name, "|", ...a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))));
test.beforeAll(async ({ request }) => { test.setTimeout(420_000); await ready(request, ["/api/exhbts/draft", "/api/files/upload-url", "/auth/dev", "/admin/try", "/api/admin/try", `/api/exhbts/${NO_ONES_ID}/graph/plan`, `/api/exhbts/${NO_ONES_ID}/graph`, `/exhbts/${NO_ONES_ID}/edit`, "/dev/measure", "/account"]); });
test.beforeEach(async ({ context }, info) => {
  test.setTimeout(300_000);
  await context.setExtraHTTPHeaders(connection(info)); await switchOn(context);
  await context.request.get(`/auth/dev?email=${encodeURIComponent(uniqueEmail("rev"))}&next=/account`, { maxRedirects: 0 });
  await context.request.get("/dev/admin?role=admin"); await context.request.post("/api/admin/try", { form: { part: "graphs", on: "1" }, maxRedirects: 0 });
});
function listen(page: Page) {
  const asked: string[] = [];
  const step = (r: { url(): string; method(): string; postDataJSON(): unknown }) => (/\/graph(?:\/plan)?$/.test(new URL(r.url()).pathname) ? (r.method() === "PUT" ? "question" : ((r.postDataJSON() as { step?: string }).step ?? "keep")) : null);
  page.on("request", (r) => { const s = step(r); if (s) asked.push(s); });
  page.on("response", (r) => { const s = step(r.request()); if (s) asked.push(`${s}:${r.status()}`); });
  page.on("pageerror", (e) => say("THROWN", e.message.slice(0, 200)));
  return asked;
}
async function build(page: Page, cue?: string) {
  const now = () => new Date();
  const did: StartAction[] = [{ do: "name", name: "Alex McNeil" }, { do: "next", now: now() }, { do: "heading", heading: "data" }, { do: "next", now: now() }, { do: "not-studying" }];
  await openOn(page, cleanStart(did.reduce(startReducer, newStart(whoOf(null), crypto.randomUUID())))!);
  await page.locator("input[data-pick=file]").setInputFiles(files(cue));
  await expect(page.locator(".start-file[data-status=ready]")).toHaveCount(2);
  await go(page).click(); await expect(heading(page, /link/i)).toBeVisible();
  await page.locator("#start-link").fill(uniqueLink("rev")); await expect(page.locator("#start-link-said")).toContainText(/Nobody has it|Carry on/);
  const drafted = page.waitForResponse((r) => r.url().endsWith("/api/exhbts/draft") && r.request().method() === "POST" && r.ok(), { timeout: 120_000 });
  await go(page).click();
  return ((await (await drafted).json()) as { id: string }).id;
}
const waits = (page: Page) => page.evaluate(() => localStorage.getItem("exhbt-graph-waiting"));
const calls = async (page: Page) => { const o: Record<string, number> = {}; for (const s of ["graph_plan", "graph_again", "graph_eye"]) o[s] = ((await (await page.request.get(`/dev/measure?calls=${s}`)).json()) as { calls: number }).calls; return o; };
const kept = async (page: Page, id: string) => ((await (await page.request.get(`/dev/parity?id=${id}`)).json()) as { working: ExhbtDoc }).working.sections.filter((s) => s.kind === "graph").map((s) => (s.kind === "graph" && s.recipe ? "NEW GRAPH" : "drafted chart"));
const serverKeeps = async (page: Page) => { const t = await (await page.request.get("/api/account/export")).text(); return (t.match(/graph-answers\.json/g) ?? []).length; };
const line = (page: Page) => page.getByTestId("graph-line").innerText({ timeout: 1500 }).catch(() => "(no line)");
async function editor(page: Page, id: string, what: string) {
  await page.goto(`/exhbts/${id}/edit`); await expect(page.locator(READY)).toBeAttached({ timeout: 60_000 }); await page.waitForTimeout(12_000);
  const add = page.getByTestId("graph-line").getByRole("button", { name: "Add it" }); if (await add.isVisible().catch(() => false)) await add.click();
  await page.waitForTimeout(4000); say(what, "editor line:", await line(page), "| project:", await kept(page, id), "| waits:", await waits(page), "| paid:", await calls(page));
}

test("A left while the graph is being kept", async ({ page }) => {
  const asked = listen(page); let there = false;
  await page.route(/\/graph$/, async (r) => { if (there) return r.continue(); await r.fetch(); there = true; await new Promise((x) => setTimeout(x, 60_000)); await r.abort().catch(() => 0); });
  const id = await build(page); await expect.poll(() => there, { timeout: 120_000 }).toBe(true);
  say("A before leaving", asked.join(" "), await calls(page), "answers file", await serverKeeps(page));
  await page.goto("/account"); await page.waitForTimeout(15_000);
  say("A after leaving", asked.join(" "), await calls(page), "waits", await waits(page)); await editor(page, id, "A");
});
test("B the connection drops once while the graph is being kept", async ({ page }) => {
  const asked = listen(page); let n = 0;
  await page.route(/\/graph$/, async (r) => (n++ ? r.continue() : r.abort("connectionreset")));
  const id = await build(page); await expect.poll(() => n, { timeout: 120_000 }).toBeGreaterThan(0); await page.waitForTimeout(15_000);
  say("B", asked.join(" "), "waits", await waits(page), await calls(page)); await editor(page, id, "B");
});
test("C logged out half way: what the server still holds", async ({ page }) => {
  listen(page); const email = uniqueEmail("revout"); await page.request.get(`/auth/dev?email=${encodeURIComponent(email)}&next=/account`, { maxRedirects: 0 });
  await page.request.get("/dev/admin?role=admin"); await page.request.post("/api/admin/try", { form: { part: "graphs", on: "1" }, maxRedirects: 0 });
  let hold = 0; await page.route(/\/graph\/plan$/, async (r) => { if ((r.request().postDataJSON() as { step?: string }).step !== "eye" || hold++) return r.continue(); await r.fetch(); await r.abort(); });
  await page.route(/\/graph$/, (r) => r.abort());
  const id = await build(page); await expect.poll(() => hold, { timeout: 120_000 }).toBeGreaterThan(0); await page.waitForTimeout(1500);
  say("C answers file while it is made:", await serverKeeps(page), "waits", await waits(page));
  await page.goto("/account"); await page.getByRole("button", { name: "Log out" }).first().click(); await page.waitForTimeout(5000);
  await page.request.get(`/auth/dev?email=${encodeURIComponent(email)}&next=/account`, { maxRedirects: 0 }); await page.goto("/account"); await page.waitForTimeout(3000);
  say("C after logging out and in again: answers file on the server:", await serverKeeps(page), "waits here", await waits(page), "project", await kept(page, id));
});
test("D two more tabs join while it is made", async ({ page, context }) => {
  const asked = listen(page), id = await build(page, "stand-in: graph slow"); await expect.poll(() => asked.length, { timeout: 60_000 }).toBeGreaterThan(0);
  const [a, b] = [await context.newPage(), await context.newPage()], aa = listen(a), bb = listen(b);
  await Promise.all([a.goto("/account"), b.goto(`/exhbts/${id}/edit`)]); await page.close();
  await b.waitForTimeout(35_000); say("D first tab", asked.join(" "), "| account tab", aa.join(" "), "| editor tab", bb.join(" ")); say("D editor line", await line(b), await calls(b), await kept(b, id));
  const add = b.getByTestId("graph-line").getByRole("button", { name: "Add it" }); if (await add.isVisible().catch(() => false)) await add.click(); await b.waitForTimeout(500); await b.close({ runBeforeUnload: true });
  await a.waitForTimeout(4000); say("D closed straight after adding:", await kept(a, id), "waits", await waits(a));
});
test("E the start's files after it is finished", async ({ page }) => {
  const asked = listen(page); await page.route(/\/graph\/plan$/, (r) => (/** never answers */ void r));
  const id = await build(page); await expect.poll(() => asked.length, { timeout: 60_000 }).toBeGreaterThan(0); await expect.poll(() => waits(page)).toBe("1");
  for (let i = 0, b = (await page.screenshot({ type: "jpeg", quality: 60 })).toString("base64"); i < b.length; i += 4000) console.log(`PNG64|${test.info().project.name}|start-end|${String(i / 4000).padStart(4, "0")}|${b.slice(i, i + 4000)}`);
  const own = await page.locator("a, button").allInnerTexts(); say("E buttons on the last screen", own.slice(0, 12));
  await page.goto("/what-is-an-exhbt"); const held = () => page.evaluate(() => new Promise<string>((d) => { const o = indexedDB.open("exhbt-graph", 1); o.onsuccess = () => { try { const g = o.result.transaction("one").objectStore("one").get("one"); g.onsuccess = () => d(JSON.stringify({ files: (g.result?.files ?? []).map((f: { name: string; bytes: Uint8Array }) => [f.name, f.bytes.length]), id: g.result?.exhbtId })); } catch (e) { d(String(e)); } }; }));
  say("E a public page, start finished:", await held(), "start's own copy:", await page.evaluate(() => Object.keys(localStorage).join(","))); void id;
});
