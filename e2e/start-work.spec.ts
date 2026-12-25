import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { cleanStart, newStart, startReducer, whoOf, type KeptStart, type StartAction } from "../lib/start/state";
import { makeDocx, makePdf } from "./doc-fixtures";
import { axe, connection, fits, go, heading, kept, KEY, open, openOn, PHONE, problem, ready, SIZES, switchOn, wall } from "./start";

/**
 * Adding work on the start (decision 0045): files read on the device, the piece that hangs on their page, and every way
 * a file can be no use. Nobody is signed in, so nothing here may send anything.
 */

const now = () => new Date();
const WORDS = "We timed how long people waited at the surgery on Mill Road for four weeks and logged 212 visits in a spreadsheet, then moved the booking desk and timed them again.";
const REPORT = join(__dirname, "fixtures", "report-with-chart.pdf");
const pdf = (name: string, lines = [WORDS]) => ({ name, mimeType: "application/pdf", buffer: makePdf(lines) });
const text = (name: string, words: string) => ({ name, mimeType: "text/plain", buffer: Buffer.from(words) });

/** Somebody who has answered three questions. */
function atWork(name = "Alex McNeil"): KeptStart {
  const did: StartAction[] = [{ do: "name", name }, { do: "next", now: now() }, { do: "heading", heading: "data" }, { do: "next", now: now() }, { do: "not-studying" }];
  return cleanStart(did.reduce(startReducer, newStart(whoOf(null), crypto.randomUUID())))!;
}
const pick = (page: Page, files: Parameters<ReturnType<Page["locator"]>["setInputFiles"]>[0]) => page.locator("input[data-pick=file]").setInputFiles(files);
const rows = (page: Page) => page.locator(".start-file");
const row = (page: Page, name: string) => rows(page).filter({ hasText: name });
const piece = (page: Page) => wall(page).locator("[data-frame=main] [data-piece]");
const later = (page: Page) => page.getByRole("button", { name: "I’ll add work later" });
/** What a screen reader has been told, gathered as it is said. */
const listen = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { told: string[] };
    w.told = [];
    const live = document.querySelector("main > [aria-live]")!;
    new MutationObserver(() => live.textContent && w.told.push(live.textContent)).observe(live, { childList: true, characterData: true, subtree: true });
  });
const told = (page: Page) => page.evaluate(() => (window as unknown as { told: string[] }).told);

test.beforeAll(async ({ request }) => {
  test.setTimeout(300_000);
  await ready(request);
});
test.beforeEach(async ({ context }, info) => {
  test.setTimeout(120_000);
  await context.setExtraHTTPHeaders(connection(info));
  await switchOn(context);
});

for (const [on, viewport] of SIZES) {
  test.describe(`on ${on}`, () => {
    test.use({ viewport, hasTouch: viewport === PHONE });

    test("a file hangs on their page as soon as it is read, and is there after Back and a refresh", async ({ page, isMobile }) => {
      const sent: string[] = [];
      page.on("request", (r) => r.method() !== "GET" && sent.push(new URL(r.url()).pathname));
      await openOn(page, atWork());
      await expect(heading(page, "Add one piece of work")).toBeVisible();
      await expect(page.getByText("An essay, a report, slides or a poster.")).toBeVisible();
      await expect(page.getByText("PDF, Word, PowerPoint or a spreadsheet, up to 10 MB.").filter({ visible: true })).toHaveCount(1);
      await expect(page.getByText("Read on this device. Nothing is sent until you sign up.")).toBeVisible();
      await expect(page.getByText("Free writes up one project every 30 days, so pick your best.")).toBeVisible();
      await expect(page.getByText("Drop a file or a folder here")).toBeVisible({ visible: viewport !== PHONE });
      await expect(page.getByRole("button", { name: "Choose a folder" })).toHaveCount(viewport === PHONE || isMobile ? 0 : 1);
      await fits(page, "adding work");
      await axe(page, "adding work");
      await listen(page);

      await pick(page, REPORT);
      await expect(row(page, "report-with-chart.pdf")).toHaveAttribute("data-status", "ready");
      await expect(piece(page)).toHaveCount(1);
      await expect(piece(page).getByText("From your file")).toBeAttached();
      expect(await piece(page).locator("[data-leaf]").evaluate((e) => getComputedStyle(e).backgroundImage)).toMatch(/^url\("(blob|data):/);
      const counts = (await rows(page).locator("small").textContent())!;
      expect(counts).toMatch(/^\d+ pages?, [\d,]+ words$/);
      await expect.poll(() => told(page)).toContain(`report-with-chart.pdf read: ${counts}. It’s on your page.`);
      await fits(page, "a file added");
      await axe(page, "a file added");
      expect(await page.evaluate(() => [...document.querySelectorAll("h1")].filter((h) => h.checkVisibility() && !h.closest("[inert]")).length), "one main heading").toBe(1);

      await go(page).click();
      await expect(heading(page, /link/i)).toBeVisible();
      // On a phone the file folds up beside the lock.
      if (viewport === PHONE) await expect(wall(page).locator("[data-tile]")).toBeVisible();
      await page.goBack();
      await expect(row(page, "report-with-chart.pdf")).toHaveAttribute("data-status", "ready");
      await page.reload();
      await expect(page.locator(".start[data-ready]")).toBeAttached();
      await expect(row(page, "report-with-chart.pdf").locator("small")).toHaveText(counts);
      await expect(piece(page).locator("[data-leaf]")).toBeAttached();
      expect(sent.filter((p) => !["/api/pv", "/api/build/link"].includes(p)), "nothing of theirs is sent before they sign up").toEqual([]);
    });
  });
}

test("five files at once are one project, and one piece hangs", async ({ page }) => {
  await openOn(page, atWork());
  await listen(page);
  await pick(page, [text("Notes.txt", WORDS), pdf("Dissertation.pdf"), pdf("Poster.pdf"), text("Method.txt", WORDS), pdf("Results.pdf")]);
  await expect(page.getByText("Several files become one project.")).toBeVisible();
  await expect.poll(async () => (await kept(page))?.state.files.map((f) => f.status).join()).toBe("ready,ready,ready,ready,ready");
  await page.waitForTimeout(3_000);
  await expect(piece(page)).toHaveCount(1);
  // PDFs lead, and the piece says how many are behind it.
  await expect(piece(page).locator("p")).toHaveText(/words, and 4 more files$/);
  await expect(rows(page)).toHaveCount(3);
  await expect.poll(() => told(page)).toContain("5 files read. They’re on your page as one project.");
  await page.getByRole("button", { name: "2 more" }).click();
  await expect(rows(page)).toHaveCount(5);
  await fits(page, "five files");
  await axe(page, "five files");
});

test("a file can be taken off with the keyboard, and the next one leads", async ({ page }) => {
  await openOn(page, atWork());
  await listen(page);
  await pick(page, [pdf("First.pdf"), text("Second.txt", WORDS)]);
  await expect(row(page, "Second.txt")).toHaveAttribute("data-status", "ready");
  await page.getByRole("button", { name: "Remove First.pdf" }).focus();
  await page.keyboard.press("Enter");
  await expect(rows(page)).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Remove Second.txt" })).toBeFocused();
  await expect.poll(() => told(page)).toContain("First.pdf removed.");
  await expect(piece(page).locator("[data-leaf]")).toBeAttached();
  await page.keyboard.press("Enter");
  await expect(rows(page)).toHaveCount(0);
  await expect(piece(page)).toHaveCount(0);
  await expect(page.locator("#start-q")).toBeFocused();
  await expect(page.getByRole("button", { name: "Choose a file" })).toBeVisible();
});

test("a scan says so, and is read by us only if they ask", async ({ page }) => {
  await openOn(page, atWork());
  await pick(page, pdf("scan.pdf", []));
  await expect(row(page, "scan.pdf")).toContainText("This is a scan, so your device can’t read it. Add the typed version if you have it. We can read it once you’ve signed up.");
  await expect(piece(page)).toHaveCount(0);
  await go(page).click();
  await expect(problem(page)).toContainText(/scan/);
  await page.getByRole("button", { name: "Read it after I sign up" }).click();
  await expect(row(page, "scan.pdf")).toContainText("We can send it to our AI reader, which turns it into text and looks for a figure for your project, such as a graph. Only the text, where the figure is, a short description and a caption come back. The file stays private to you.");
  await axe(page, "asking to read a scan");
  await page.getByRole("button", { name: "Read it for me" }).click();
  await expect(row(page, "scan.pdf")).toContainText("We’ll read it once you’ve signed up.");
  await expect(piece(page)).toHaveCount(1);
  await go(page).click();
  await expect(heading(page, /link/i)).toBeVisible();
});

test("a file that is no use says why, in its own row, and the good one goes on", async ({ page }) => {
  await openOn(page, atWork());
  await pick(page, { name: "Huge.pdf", mimeType: "application/pdf", buffer: Buffer.concat([makePdf([WORDS]), Buffer.alloc(14 * 1024 * 1024 - 5_000)]) });
  await expect(row(page, "Huge.pdf")).toContainText("14 MB. Free takes files up to 10 MB. Try a smaller export.");
  await go(page).click();
  await expect(problem(page)).not.toBeEmpty();
  // Nothing here can be written up, so the way past the question is still offered.
  await expect(later(page)).toBeVisible();
  await axe(page, "a file too big");
  await pick(page, text("Empty.txt", "   "));
  await expect(row(page, "Empty.txt")).toContainText("There are no words in this file.");
  await pick(page, { name: "Broken.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a pdf at all") });
  await expect(row(page, "Broken.pdf")).toContainText("We couldn’t open this PDF. Export it again and add the new copy.");
  await pick(page, { name: "Essay.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: await makeDocx([WORDS, WORDS]) });
  await expect.poll(async () => (await kept(page))?.state.files.at(-1)?.status).toBe("ready");
  await expect(piece(page)).toHaveCount(1);
  await expect(later(page)).toHaveCount(0);
  await go(page).click();
  await expect(heading(page, /link/i)).toBeVisible();
});

test("with only a file that is no use, they can go on without one", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openOn(page, atWork());
  await pick(page, { name: "notes.zip", mimeType: "application/zip", buffer: Buffer.from("PK, and nothing in it") });
  await expect(row(page, "notes.zip")).toContainText("We can’t read this kind of file. Try a PDF, Word or PowerPoint.");
  await fits(page, "a file of no use on the narrowest phone");
  await later(page).click();
  await expect(heading(page, /link/i)).toBeVisible();
});

test("when the PDF reader doesn't load, a report isn't called a scan: it is tried again, then it says so", async ({ page, context }) => {
  let fails = 1;
  await context.route(/unpdf/, (route) => (fails-- > 0 ? route.abort() : route.continue()));
  await openOn(page, atWork());
  await pick(page, REPORT);
  await expect(row(page, "report-with-chart.pdf")).toHaveAttribute("data-status", "ready");
  expect(fails, "it was asked for again").toBeLessThan(0);
  await page.reload();
  await expect(page.locator(".start[data-ready]")).toBeAttached();
  fails = 100;
  await pick(page, { name: "Second.pdf", mimeType: "application/pdf", buffer: makePdf([WORDS]) });
  await expect(row(page, "Second.pdf")).toContainText("Our file reader didn’t load. Check your connection, then remove this file and add it again.", { timeout: 30_000 });
});

test("nothing that can be read is said over the buttons", async ({ page }) => {
  await openOn(page, atWork());
  await pick(page, ["clip.mp4", "song.mp3"].map((name) => ({ name, mimeType: "video/mp4", buffer: Buffer.from("x") })));
  await expect(problem(page)).toHaveText("We found no files we can read in there. Try a PDF, Word or PowerPoint.");
  await expect(rows(page)).toHaveCount(0);
});

test("from a folder, the work is taken and what is left out is said", async ({ page }) => {
  await openOn(page, atWork());
  await pick(page, [text("Chapter.txt", WORDS), text("README.md", "Read me first please, thank you."), { name: "clip.mp4", mimeType: "video/mp4", buffer: Buffer.from("x") }, pdf("Report.pdf")]);
  await expect(page.getByText("Left out 2: README.md (6 words) and clip.mp4. We read PDF, Word, PowerPoint and spreadsheets.")).toBeVisible();
  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).first()).toContainText("Report.pdf");
  await fits(page, "a folder");
});

test("from a folder of 34, twenty are kept and it says so", async ({ page }) => {
  await openOn(page, atWork());
  const many = Array.from({ length: 31 }, (_, i) => text(`chapter-${String(i + 1).padStart(2, "0")}.txt`, `${WORDS} Chapter ${i}.`));
  await pick(page, [...many, text("README.md", "Read me first please, thank you."), { name: "clip.mp4", mimeType: "video/mp4", buffer: Buffer.from("x") }, pdf("Report.pdf")]);
  await expect.poll(async () => (await kept(page))?.state.left ?? "", { timeout: 60_000 }).toContain("One project takes 20, so we kept 20, PDFs first.");
  const { state } = (await kept(page))!;
  expect(state.files).toHaveLength(20);
  expect(state.files.some((f) => f.name === "Report.pdf")).toBe(true);
  await expect(page.getByText(state.left!.replace(/'/g, "’"))).toBeVisible();
  await expect(piece(page)).toHaveCount(1);
  await expect(rows(page)).toHaveCount(3);
  await expect(page.getByRole("button", { name: "17 more" })).toBeVisible();
});

test("a file dropped anywhere on the window is taken, from the second question on", async ({ page }) => {
  const s = atWork();
  await openOn(page, { ...s, step: "studying" });
  const over = (type: string) =>
    page.evaluate(
      ([type, words]) => {
        const dt = new DataTransfer();
        dt.items.add(new File([words!], "Essay.txt", { type: "text/plain" }));
        const at = document.querySelector(".start-wall")!;
        return !at.dispatchEvent(new DragEvent(type!, { bubbles: true, cancelable: true, dataTransfer: dt }));
      },
      [type, WORDS],
    );
  expect(await over("dragover"), "the browser would open the file itself").toBe(true);
  await expect(page.getByText("Drop it anywhere")).toBeVisible();
  await over("drop");
  await expect(page.getByText("Drop it anywhere")).toHaveCount(0);
  await expect.poll(async () => (await kept(page))?.state.files[0]?.status).toBe("ready");
  await expect(piece(page)).toHaveCount(1);
});

test("the sample shows what a file does and is never theirs", async ({ page }) => {
  await openOn(page, atWork());
  await page.getByRole("button", { name: "Try a sample file" }).click();
  await expect(piece(page).getByText("From the sample file")).toBeAttached({ timeout: 30_000 });
  await expect(page.getByText("This one is ours, to show how your page takes a file. Choose your own to carry on.")).toBeVisible();
  await axe(page, "the sample");
  expect((await kept(page))?.state.files ?? []).toEqual([]);
  await pick(page, pdf("Mine.pdf"));
  await expect(piece(page).getByText("From your file")).toBeAttached();
  await expect(rows(page)).toHaveCount(1);
});

test("with less motion asked for, the piece is simply there", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openOn(page, atWork());
  await pick(page, REPORT);
  await expect(piece(page)).toBeVisible();
  await expect(piece(page)).not.toHaveAttribute("data-move", /./);
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length)).toBe(0);
});

test("a long file is read without holding the page up, with the processor slowed four times", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "only Chromium can be slowed down");
  await page.setViewportSize({ width: 360, height: 640 });
  await openOn(page, atWork());
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const file = readFileSync(join(__dirname, "fixtures", "report-long-text.pdf"));
  // The longest time between two frames while the file is read and its page drawn.
  await page.evaluate(() => {
    const w = window as unknown as { gaps: number[]; enough: boolean };
    w.gaps = [];
    let last = performance.now();
    const f = () => {
      const t = performance.now();
      w.gaps.push(t - last);
      last = t;
      if (!w.enough) requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  await pick(page, { name: "Long.pdf", mimeType: "application/pdf", buffer: file });
  await expect(rows(page)).toHaveAttribute("data-status", "ready", { timeout: 60_000 });
  await page.waitForTimeout(1_200);
  const gaps = await page.evaluate(() => {
    const w = window as unknown as { gaps: number[]; enough: boolean };
    w.enough = true;
    return w.gaps.sort((a, b) => b - a).slice(0, 5);
  });
  console.log(`longest waits between frames while a file is read (ms): ${gaps.map((g) => g.toFixed(0)).join(", ")}`);
  expect(gaps[2]!).toBeLessThan(300);
});

test("a file whose bytes this browser has lost says so after a refresh", async ({ page }) => {
  const s = atWork();
  await openOn(page, { ...s, files: [{ id: "gone", name: "Gone.pdf", bytes: 10, status: "reading", counts: { words: 0, pages: 0, visuals: 0 }, why: "", fileId: null, refused: false }] });
  await expect(row(page, "Gone.pdf")).toContainText("This browser no longer has this file. Remove it and add it again.");
  await open(page);
  await expect(row(page, "Gone.pdf")).toHaveAttribute("data-status", "bad");
});

test("a browser that holds no files says so and keeps no copy, but nothing is taken out as the page is left", async ({ page }) => {
  await page.addInitScript((key) => {
    IDBFactory.prototype.open = () => {
      throw new DOMException("This browser holds nothing.", "InvalidStateError");
    };
    // Left the moment the page says so, which is before the copy goes.
    new MutationObserver((_, seen) => {
      if (!document.body?.textContent?.includes("won\u2019t hold your file")) return;
      seen.disconnect();
      dispatchEvent(new PageTransitionEvent("pagehide"));
      document.documentElement.dataset.left = localStorage.getItem(key) ? "kept" : "gone";
    }).observe(document, { subtree: true, childList: true, characterData: true });
  }, KEY);
  await openOn(page, atWork());
  await pick(page, pdf("Waits.pdf"));
  await expect(row(page, "Waits.pdf")).toHaveAttribute("data-status", "ready");
  await expect(page.getByText("Keep this tab open. This browser won\u2019t hold your file while you\u2019re away.")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-left", "kept");
  // The page stayed after all. At the next change the copy goes, or another tab would open on answers without their file.
  await page.getByRole("button", { name: "Back" }).click();
  await expect.poll(() => kept(page)).toBeNull();
});
