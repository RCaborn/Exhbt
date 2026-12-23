import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./editor-test";
import type { ExhbtDoc } from "../lib/exhbt/blocks";
import { MAX_LISTED_NUMBERS } from "../lib/exhbt/numbers";
import { openBankingDoc } from "../lib/exhbt/sample";
import { numbersInDoc } from "../lib/exhbt/verify";
import { DRAFT_PROJECT } from "./editor";
import { buildAhead, NO_ONES_ID } from "./helpers";
import { atRest, docNow, field, freshName, openDoc, READY, readStored, typeIn, undoLabel, waitReady, waitSaved } from "./page-editor";

/**
 * What is left to check on an AI draft, on the screen and at the door (decision 0048): the rows in the top bar's panel, the
 * publish sheet and the classic editor, and publishing refused until none is left. The rules themselves are in
 * numbers-to-check-rules.spec.ts. The AI is the stand-in.
 */

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const FOUND = "Found in your files. Check each one.";
const NOT_FOUND = "We couldn’t find it in your files. Fix it in the text, or confirm it.";
/** What a draft without the new rules says, as it always has. */
const NOT_FOUND_BEFORE = NOT_FOUND.replace("’", "'");

test.beforeAll(async ({ request }) => {
  test.setTimeout(600_000);
  await buildAhead(request, ["/dev/folder", "/dev/portfolio?username=checksahead&plan=premium&count=0", "/dev/parity", "/dev/publish-check", "/api/exhbts/draft", `/exhbts/${NO_ONES_ID}/edit`, "/p/checksahead"]);
});

/** Someone on Premium with the switch at `set` and a draft of theirs open in the editor. */
async function open(page: Page, tag: string, data: object = {}, set = "on"): Promise<{ id: string; name: string }> {
  const name = freshName(tag);
  await page.request.get(`/dev/portfolio?username=${name}&plan=premium&count=0`, { maxRedirects: 0 });
  await page.request.get(`/auth/dev?email=${name}@example.com&next=/account`, { maxRedirects: 0 });
  await page.request.get(`/dev/folder?set=${set}`, { maxRedirects: 0 });
  const res = await page.request.post("/api/exhbts/draft", { data: { text: DRAFT_PROJECT, ...data } });
  expect(res.status(), await res.text()).toBe(200);
  const { id } = (await res.json()) as { id: string };
  await page.goto(`/exhbts/${id}/edit`);
  await waitReady(page);
  return { id, name };
}
const fixButton = (page: Page) => page.locator(`${READY} .xe-fix-button`);
const panel = (page: Page) => page.getByRole("region", { name: "Things to fix before publishing" });
const ticks = (page: Page) => panel(page).getByRole("button", { name: /^That’s right/ });
const sheet = (page: Page) => page.getByRole("dialog", { name: "Review and publish" });
const publish = async (page: Page) => {
  await page.getByRole("button", { name: "Review and publish" }).click();
  await sheet(page).getByRole("checkbox", { name: /This is my work/ }).check();
  await sheet(page).getByRole("button", { name: "Publish", exact: true }).click();
};

test("every number waits, with the line it came from, and one press ticks a whole graph and one Undo brings it back", async ({ page }) => {
  const { id } = await open(page, "graph", { notes: "stand-in: add a figure to check" });
  const before = await docNow(page);
  const count = before.unverified!.length;
  await expect(fixButton(page)).toHaveAccessibleName(`${count} numbers to check`);
  await fixButton(page).click();
  // The one the stand-in worked out, alone and first.
  const missing = panel(page).getByRole("list", { name: "Numbers to check" }).getByRole("listitem");
  await expect(missing).toHaveCount(1);
  await expect(missing).toContainText(NOT_FOUND);
  await expect(panel(page).getByText(FOUND)).toBeVisible();
  // The rest by the part they are in: the whole graph is one row, with its lines, and the numbers in bold in them.
  const found = panel(page).getByRole("list", { name: "Found in your files" }).getByRole("listitem");
  const graph = found.last();
  const names = await graph.getByRole("button", { name: /^That’s right/ }).getAttribute("aria-label");
  const numbers = names!.replace("That’s right: ", "").split(", ");
  expect(numbers.length).toBeGreaterThan(1);
  await expect(graph.locator("q").first()).toBeVisible();
  expect(await graph.locator("q").count()).toBeLessThanOrEqual(3);
  await expect(graph.locator("q strong").first()).toHaveText(new RegExp(numbers.join("|").replace(/\./g, "\\.")));
  await atRest(page);
  expect((await new AxeBuilder({ page }).withTags(WCAG).include(".xe-fix-panel").analyze()).violations).toEqual([]);

  await graph.getByRole("button", { name: /^That’s right/ }).click();
  await expect(fixButton(page)).toHaveAccessibleName(count - numbers.length === 1 ? "1 number to check" : `${count - numbers.length} numbers to check`);
  // The focus stays in the list, on a row that is left.
  await expect(ticks(page).last()).toBeFocused();
  expect(await undoLabel(page)).toMatch(/^confirm /);
  await page.keyboard.press("Escape");
  await page.locator("[data-topbar]").getByRole("button", { name: /^Undo/ }).click();
  await expect(fixButton(page)).toHaveAccessibleName(`${count} numbers to check`);
  expect([...(await docNow(page)).unverified!].sort()).toEqual([...before.unverified!].sort());

  // One typed over leaves the list without a tick.
  await waitSaved(page, id);
  await typeIn(page, "sections.0.items.0", "Fewer people missed their appointment.");
  await expect.poll(async () => Number((await fixButton(page).getAttribute("aria-label"))?.match(/^\d+/)?.[0])).toBeLessThanOrEqual(count);
});

test("publishing waits for the numbers, then for the words of group work, and the live page says nothing of either", async ({ page }) => {
  const { id, name } = await open(page, "publish");
  const steps = (await docNow(page)).flow.map((s) => s.step);
  expect(await (await page.request.post("/dev/folder", { data: { mark: { id, steps, mine: [1] } } })).json()).toEqual({ ok: true });
  await page.reload();
  await waitReady(page);
  const { aiVersion } = await readStored(page, id);
  const quotes = (aiVersion as { numbers: { quote: string }[] }).numbers.map((n) => n.quote);
  expect(quotes.length).toBeGreaterThan(1);

  await publish(page);
  await expect(sheet(page).getByText("Check the flagged numbers below.")).toBeVisible();
  const rows = sheet(page).getByRole("button", { name: /^That’s right/ });
  for (let left = await rows.count(); left > 0; left--) {
    await rows.first().click();
    await expect(rows).toHaveCount(left - 1);
  }
  await sheet(page).getByRole("button", { name: "Publish", exact: true }).click();
  await expect(sheet(page).getByText("Read this draft through first.")).toBeVisible();
  await expect(sheet(page)).toContainText("You marked some steps as yours. Check the words say “we” for the rest.");
  expect((await readStored(page, id)).published).toBeNull();
  await sheet(page).getByRole("button", { name: "Done", exact: true }).click();
  // The last row has gone, so the focus is on the sheet's name and not behind it.
  await expect(sheet(page).getByRole("heading", { level: 2, name: "Review and publish" })).toBeFocused();
  await sheet(page).getByRole("button", { name: "Publish", exact: true }).click();
  await expect.poll(async () => (await readStored(page, id)).published !== null).toBe(true);

  const { published } = await readStored(page, id);
  expect(published).not.toHaveProperty("checks");
  expect(published!.unverified ?? []).toEqual([]);
  const list = await (await page.request.get(`/p/${name}`)).text();
  const slug = list.match(new RegExp(`/p/${name}/(development-preview[a-z0-9-]*)`))![1];
  const html = await (await page.request.get(`/p/${name}/${slug}`)).text();
  expect(html).toContain("Development preview");
  // The keys as the page's data writes them, however many times over they are escaped. The dev server sends the
  // whole published project with the page, so `unverified` is there by name: it must hold nothing.
  expect(html).not.toMatch(/"checks\\*":|"numbers\\*":|"unverified\\*":\[\\*"/);
  // A line of the files that isn't also the page's own words is nowhere in it.
  const own = JSON.stringify(published);
  for (const q of quotes.filter((x) => !own.includes(x.replace(/…/g, "")))) expect(html).not.toContain(q.replace(/…/g, ""));
});

test("a draft with no numbers waits to be read", async ({ page }) => {
  await open(page, "read", { text: DRAFT_PROJECT.replace(/\d[\d,.]*%?/g, "some") });
  await expect(fixButton(page)).toHaveAccessibleName("Read it through");
  await publish(page);
  await expect(sheet(page).getByText("Read this draft through first.")).toBeVisible();
  await page.keyboard.press("Escape");
  await fixButton(page).click();
  await expect(panel(page).getByText("Read it through.")).toBeVisible();
  await panel(page).getByRole("button", { name: "I’ve read it" }).click();
  await expect(fixButton(page)).toHaveCount(0);
  expect((await docNow(page)).checks).toEqual({});
});

test("the store refuses a draft with anything left, whoever asks", async ({ request }) => {
  const username = freshName("store");
  const published = async (more: Partial<ExhbtDoc>) => ((await (await request.post("/dev/publish-check", { data: { username, doc: { ...openBankingDoc, unverified: [], ...more } } })).json()) as { published: boolean }).published;
  const number = numbersInDoc(openBankingDoc)[0]!;
  expect(await published({ checks: { read: true } })).toBe(false);
  expect(await published({ checks: { we: true } })).toBe(false);
  expect(await published({ checks: {}, unverified: [number] })).toBe(false);
  // One that is no longer in the project has nothing to hold it back.
  expect(await published({ checks: {}, unverified: ["987654"] })).toBe(true);
  expect(await published({ checks: {} })).toBe(true);
});

test("eighty numbers survive a save, and a draft whose sources aren't known says nothing of where they came from", async ({ page }) => {
  const numbers = Array.from({ length: 80 }, (_, i) => String(1001 + i));
  expect(numbers.length).toBeLessThan(MAX_LISTED_NUMBERS);
  const doc: ExhbtDoc = {
    ...openBankingDoc,
    checks: {},
    unverified: numbers,
    sections: [
      { id: "findings", kind: "findings", items: [[{ t: numbers.slice(0, 20).join(" ") }]] },
      ...[0, 1, 2].map((k) => ({ id: `reflection-${k + 1}`, kind: "reflection" as const, text: [{ t: numbers.slice(20 + k * 20, 40 + k * 20).join(" ") }] })),
    ],
  };
  const { id } = await openDoc(page, freshName("eighty"), doc, { working: doc });
  await typeIn(page, "title", "Will it hold?");
  await waitSaved(page, id);
  expect((await readStored(page, id)).working.unverified).toHaveLength(80);
  await fixButton(page).click();
  await expect(ticks(page)).toHaveCount(80);
  await expect(panel(page)).not.toContainText("your files");
  await expect(panel(page)).toContainText("Check this number: 1001");
});

test("with the switch off a draft's list has today's words and today's rules, in both editors", async ({ page }) => {
  const { id } = await open(page, "older", { notes: "stand-in: add a figure to check" }, "off");
  await expect(fixButton(page)).toHaveAccessibleName("1 number to check");
  await fixButton(page).click();
  await expect(panel(page).getByRole("listitem")).toHaveCount(1);
  await expect(panel(page)).toContainText(NOT_FOUND_BEFORE);
  await expect(panel(page).getByRole("button", { name: /^That's right: / })).toHaveCount(1);
  await expect(panel(page)).not.toContainText(FOUND);
  await page.goto(`/exhbts/${id}/edit?editor=classic`);
  await expect(page.getByRole("list", { name: "Numbers to check" }).getByRole("listitem")).toHaveCount(1);
  await expect(page.getByText(FOUND)).toHaveCount(0);
  // The same project under the new rules, in the classic editor: found ones too, and the focus goes to the next.
  const next = await open(page, "classic", { notes: "stand-in: add a figure to check" });
  await page.goto(`/exhbts/${next.id}/edit?editor=classic`);
  await expect(page.locator("[data-editor=classic] [data-ready]")).toBeAttached();
  await expect(page.getByText(FOUND)).toBeVisible();
  const rows = page.getByRole("button", { name: /^That’s right/ });
  const many = await rows.count();
  await rows.first().click();
  await expect(rows).toHaveCount(many - 1);
  await expect(rows.first()).toBeFocused();
});

test("a rewrite's new numbers join the list, and those already ticked stay ticked", async ({ page }) => {
  await open(page, "rewrite");
  await fixButton(page).click();
  while ((await ticks(page).count()) > 0) await ticks(page).first().click();
  await expect(fixButton(page)).toHaveCount(0);
  const findings = (await docNow(page)).sections.find((s) => s.kind === "findings")!;
  await page.locator(`${READY} [data-section-id="${findings.id}"]`).hover();
  const part = page.locator(`${READY} [data-section-id="${findings.id}"]`);
  await part.getByRole("button", { name: /^More actions for/ }).click();
  await part.getByRole("button", { name: "Rewrite this block" }).click();
  await part.getByRole("button", { name: /^Rewrite the .* now$/ }).click();
  await expect(field(page, "sections.0.items.0")).toContainText("Preview rewrite 1", { timeout: 60_000 });
  // The stand-in's "1" is in nobody's files; the numbers it took from them were ticked where they were before.
  const left = (await docNow(page)).unverified!;
  expect(left[0]).toBe("1");
  expect(left).not.toContain("14,200");
  await expect(fixButton(page)).toBeVisible();
});
