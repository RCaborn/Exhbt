import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "./editor-test";
import { SCHEMA_VERSION, text, type ContentSection, type ExhbtDoc, type Section } from "../lib/exhbt/blocks";
import { QUOTE_HINT, type Format } from "../lib/exhbt/formats";
import { tileFromDoc } from "../lib/exhbt/headline";
import { ExhbtTile } from "../components/exhbt/ExhbtTile";
import { SEL, waitForSave } from "./editor-classic-helpers";

// The classic editor keeps what it does not edit (docs/briefs/edit-on-page/r2-e-classic-editor.md): a flowchart
// that has been moved or removed, a pull quote, a before or after mark, My role, a link with no address and a
// layout the picker no longer offers all open, take an edit and save without losing any of it.
//
// Each test seeds its exhbt with POST /dev/parity (a fresh username each), then signs in with /auth/dev, never
// with signInAs (it clears the user's exhbts). `?editor=classic` keeps the spec on the classic editor once the
// edit page can serve the other one (release 3).

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const FLOW = { id: "flow", kind: "flow" } as const;

const findings = (): ContentSection => ({ id: "findings", kind: "findings", items: [text("Waits fell from 11 to 4 minutes."), text("Sales held steady.")] });
const quote = (): ContentSection => ({ id: "quote-1", kind: "quote", text: "Lunch is calmer now.", name: "Priya Shah", role: "Manager" });
const reflection = (): ContentSection => ({ id: "reflection-1", kind: "reflection", text: text("Time the evening queue too.") });
const image = (n: number, stage?: "before" | "after"): ContentSection => ({ id: `image-${n}`, kind: "image", fileId: "x", alt: `Picture ${n}`, caption: text(`Caption ${n}`), w: 1200, h: 800, ...(stage ? { stage } : {}) });

const core = (sections: Section[], format?: Format, extra: Partial<ExhbtDoc> = {}): ExhbtDoc => ({
  schemaVersion: SCHEMA_VERSION,
  ...(format && format !== "case-study" ? { format } : {}),
  title: "Shorter queues",
  context: "Year 2 module",
  skills: ["Excel"],
  gap: text("Would a second till help?"),
  flow: [{ step: "Timed it" }, { step: "Added a till" }, { step: "Timed it again" }],
  sections,
  ...extra,
});

type Stored = ExhbtDoc & Record<string, unknown>;

/** Stores the exhbt for a fresh user, signs in as them and opens the classic editor on it. */
async function open(page: Page, tag: string, doc: ExhbtDoc): Promise<{ id: string; username: string }> {
  const username = `${tag}${Math.random().toString(36).slice(2, 7)}`;
  const res = await page.request.post("/dev/parity", { data: { username, slug: "queues", doc } });
  expect(res.status()).toBe(200);
  const { id } = (await res.json()) as { id: string };
  await page.goto(`/auth/dev?email=${username}@example.com&next=/exhbts`);
  await expect(page.getByRole("heading", SEL.listHeading)).toBeVisible();
  await page.goto(`/exhbts/${id}/edit?editor=classic`);
  await expect(page.getByRole("heading", SEL.editHeading)).toBeVisible();
  await expect(page.locator(SEL.ready)).toBeAttached();
  // The rich text fields load in their own chunk after the page; the gap card is called Context, The brief and so on by layout.
  await expect(page.locator("[role=textbox]").first()).toBeVisible();
  return { id, username };
}

async function stored(request: APIRequestContext, id: string): Promise<Stored> {
  const res = await request.get(`/dev/parity?id=${id}`);
  expect(res.status()).toBe(200);
  return ((await res.json()) as { working: Stored }).working;
}

/** The parts of the preview that matter here, in page order. */
async function previewParts(page: Page, names: string[]): Promise<string[]> {
  const all = await page.locator(`${SEL.previewArticle} [data-part]`).evaluateAll((els) => els.map((e) => e.getAttribute("data-part") ?? ""));
  return all.filter((p) => names.includes(p));
}

const ids = (d: { sections: Section[] }) => d.sections.map((s) => s.id);
const FLOW_PART = ['article [data-part="process"]', 'article [data-part="did"]'].join(", ");

/** Types a new title, waits for the save and returns the stored doc. The title is the only edit. */
async function retitle(page: Page, id: string, title: string): Promise<{ before: Stored; after: Stored }> {
  const before = await stored(page.request, id);
  await page.locator(SEL.titleField).fill(title);
  await waitForSave(page);
  return { before, after: await stored(page.request, id) };
}

test.describe("probe", () => {
  test("a before and after: each image's mark", async ({ page }) => {
    const doc = core([image(1, "before"), image(2, "after"), findings()], "before-after");
    const { id } = await open(page, "ba", doc);
    const mark = (n: number) => page.getByRole("group", { name: `Image ${n}: before or after` });
    await expect(mark(1).getByRole("radio", { name: "Before" })).toBeChecked();
    await expect(mark(2).getByRole("radio", { name: "After" })).toBeChecked();

    const { before, after } = await retitle(page, id, "The booking page, redesigned");
    expect(after).toEqual({ ...before, title: "The booking page, redesigned" });
    const stages = (d: Stored) => (d.sections as Section[]).flatMap((s) => (s.kind === "image" ? [s.stage ?? null] : []));
    expect(stages(after)).toEqual(["before", "after"]);

    // The choice is editable: swap them, then take one off.
    await mark(1).getByRole("radio", { name: "After" }).check();
    await mark(2).getByRole("radio", { name: "Before" }).check();
    await expect.poll(async () => stages(await stored(page.request, id)), { timeout: 15000 }).toEqual(["after", "before"]);
    console.log("MARKS saved the swap");
    await mark(1).getByRole("radio", { name: "Neither" }).check();
    await expect.poll(async () => stages(await stored(page.request, id)), { timeout: 15000 }).toEqual([null, "before"]);
    console.log("MARKS saved Neither");
  });

});
