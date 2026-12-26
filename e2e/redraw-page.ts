import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Locator, type Page } from "./editor-test";
import type { ExhbtDoc, SectionOf } from "../lib/exhbt/blocks";
import { openBankingDoc } from "../lib/exhbt/sample";
import { freshName, READY, waitSaved } from "./page-editor";
import { picture, reportBytes } from "./redraw-kit";
import { uniqueBytes } from "./unique-bytes";

/*
 * What the page tests of "Is this your graph?" share (decision 0058): a published project of a fresh development user
 * with one picture on it that Exhbt cut out of their report, the report itself stored beside it as the site stores it,
 * and the new graphs switched on for this browser.
 */

/** The graph on page 2 of the report, as a picture of its own: what the draft would have cut out and stored. */
export const FIGURE = readFileSync(join(process.cwd(), "e2e/fixtures/redraw/521-figure.png"));
export const SIZE = { w: 918, h: 578 };

/** The editor is up. A development server on a busy machine can take a while over a page it has to build first. */
export const ready = (page: Page) => expect(page.locator(READY)).toBeAttached({ timeout: 90_000 });

/** A request to the development server, asked again when the connection drops before it answers (the server restarts when memory is short). What it answers is never retried. */
async function asked<T>(ask: () => Promise<T>): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await ask();
    } catch (e) {
      if (i >= 3 || !/ECONNRESET|ECONNREFUSED|socket hang up/.test(String(e))) throw e;
      await new Promise((r) => setTimeout(r, 4000));
    }
  }
}

/** Stores one file of the signed-in person's, as the site's own upload does, and answers its id. */
export async function store(page: Page, name: string, mime: string, kind: "image" | "source", bytes: Uint8Array | Buffer, exhbtId: string): Promise<string> {
  // Each account's file is its own: the server matches files by content across accounts (e2e/unique-bytes.ts).
  bytes = uniqueBytes(Buffer.from(bytes));
  const res = await asked(() => page.request.post("/api/files/upload-url", { data: { name, mime, bytes: bytes.length, kind, exhbtId } }));
  expect(res.status(), await res.text()).toBe(200);
  const ticket = (await res.json()) as { fileId: string; uploadUrl: string; headers: Record<string, string> };
  const put = await asked(() => page.request.put(ticket.uploadUrl, { headers: ticket.headers, data: Buffer.from(bytes) }));
  expect(put.status(), `the upload of ${name}`).toBe(200);
  return ticket.fileId;
}

export type Opened = { id: string; url: string; username: string; before: ExhbtDoc };

/**
 * Opens the editor on a project with the picture on it. `graphs: false` leaves the new graphs switched off. `image`
 * changes the picture's section (a picture from before today has no kind). `report: null` stores no report.
 */
export async function openPicture(page: Page, tag: string, opts: { graphs?: boolean; image?: (s: SectionOf<"image">) => SectionOf<"image">; report?: string | null; look?: string; plan?: "premium" | "max" } = {}): Promise<Opened> {
  // The test server keeps its projects in memory and starts again when its own memory runs short. A seeding it forgot
  // half way is begun again, once, with a new person; nothing the tests assert is tried twice.
  try {
    return await seeded(page, tag, opts);
  } catch (e) {
    if (!/isn't yours|ECONNRESET|ECONNREFUSED|socket hang up|waiting on the predicate/.test(String(e))) throw e;
    await new Promise((r) => setTimeout(r, 8000));
    return seeded(page, `${tag}b`, opts);
  }
}

async function seeded(page: Page, tag: string, opts: Parameters<typeof openPicture>[2] = {}): Promise<Opened> {
  await asked(() => page.request.get(`/dev/pages?set=${opts.graphs === false ? "off" : "graphs"}`, { maxRedirects: 0 }));
  const username = freshName(tag);
  const mine = (opts.image ?? ((s) => s))(picture({ ...SIZE }));
  // One graph already, and words to spare: every word on a graph counts towards the page's 200 (wordCount, lib/exhbt/blocks.ts),
  // and ours of six lines holds about 40 more than the caption did.
  const doc: ExhbtDoc = { ...openBankingDoc, sections: [...openBankingDoc.sections.filter((s) => s.kind !== "image"), mine] };
  const res = await asked(() => page.request.post("/dev/parity", { data: { username, slug: "redraw", doc, plan: opts.plan ?? "premium", ...(opts.look ? { look: opts.look } : {}) } }));
  expect(res.status(), await res.text()).toBe(200);
  const out = (await res.json()) as { id: string; url: string };
  await page.goto(`/auth/dev?email=${username}@example.com&next=${encodeURIComponent(`/exhbts/${out.id}/edit`)}`);
  await ready(page);
  // The real picture and the real report, stored as the person's own files, and the project pointed at them.
  const fileId = await store(page, "figure.png", "image/png", "image", FIGURE, out.id);
  const sourceFileId = opts.report === null ? undefined : await store(page, "report.pdf", "application/pdf", "source", reportBytes(opts.report ?? undefined), out.id);
  await page.evaluate(
    ({ fileId, sourceFileId, hasSource }) =>
      window.__exhbtEditor!.patchDoc((d) => ({
        ...d,
        sections: d.sections.map((s) => (s.id === "image-1" && s.kind === "image" ? { ...s, fileId, ...(s.picked ? { picked: { ...s.picked, ...(hasSource && s.picked.sourceFileId ? { sourceFileId } : {}) } } : {}) } : s)),
      })),
    { fileId, sourceFileId, hasSource: !!sourceFileId },
  );
  await waitSaved(page, out.id);
  await page.reload();
  await ready(page);
  const before = await page.evaluate(() => window.__exhbtEditor!.get());
  return { ...out, username, before };
}

export const press = (page: Page): Locator => page.getByTestId("redraw-press");
export const back = (page: Page): Locator => page.getByTestId("redraw-back");
export const sheet = (page: Page): Locator => page.locator('dialog.xe-sheet[data-sheet="redraw"]');
/** The sheet with theirs read and ours beside it, the readings landed. */
export async function openRead(page: Page): Promise<Locator> {
  await press(page).click();
  const s = sheet(page);
  await expect(s.locator('[data-testid="redraw"][data-state="read"][data-landed]')).toBeVisible({ timeout: 60_000 });
  return s;
}
