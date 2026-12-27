import { readFileSync } from "node:fs";
import { expect, test, type Download, type Page } from "@playwright/test";
import { AFFILIATE_REWARD } from "../lib/entitlements";
import { coursesFor } from "../lib/kit/courses";
import { across, carries, fullAt, HUNG, inSet, letterSize, LINE, pieceOf, PIECES, swipes, written } from "../lib/kit/pieces";
import { kitWords } from "../lib/kit/words";
import { QR_BOX } from "../lib/qr";
import { affiliate, dev, FIRST, fresh, goodAtEveryWidth, signIn, unique } from "./affiliates";
import { read } from "./qr-read";
import { scriptsLate } from "./slow-line";

// The affiliate kit's page (decision 0063): what each reader sees on it, and what they save from it.

const one = inSet("course")[0]!, second = HUNG[1]!;
const dialog = (page: Page) => page.getByRole("dialog");
const pictures = (page: Page) => page.locator(".aff-wall .aff-pic");
/** The page, with its script there. */
async function open(page: Page, path = "/affiliates/kit") {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Everything you can post, print and say", FIRST);
  await page.waitForLoadState("networkidle");
}
/** A picture, opened large. The first press on a page may come before its script does. */
async function press(page: Page, id: string) {
  await page.locator(`[data-piece="${id}"]`).first().click();
  await expect(dialog(page)).toBeVisible(FIRST);
}
/** The texts for one place, which start folded: all of them open are eleven screens of a phone. */
async function unfold(page: Page, where: string) {
  const fold = page.locator("#texts details").filter({ has: page.locator("summary", { hasText: where }) });
  await expect(fold).toHaveJSProperty("open", false);
  await fold.locator("summary").click();
  await expect(fold).toHaveJSProperty("open", true);
}
async function saved(page: Page, button: string): Promise<{ name: string; bytes: Buffer }> {
  const [d] = (await Promise.all([page.waitForEvent("download", FIRST), dialog(page).getByRole("button", { name: button, exact: true }).click()])) as [Download, void];
  return { name: d.suggestedFilename(), bytes: readFileSync(await d.path()) };
}
/** The picture's own dots, each 1 where it is dark, in a rectangle of the picture's units, `by` dots to a unit. */
const dark = (page: Page, bytes: Buffer, type: string, wide: number, box: { x: number; y: number; w: number; h: number }) =>
  page.evaluate(
    async ({ data, type, wide, box }) => {
      const image = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type }));
      const by = image.width / wide, w = Math.round(box.w * by), h = Math.round(box.h * by);
      const c = Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d")!;
      c.drawImage(image, box.x * by, box.y * by, w, h, 0, 0, w, h);
      const dots = c.getImageData(0, 0, w, h).data;
      return { width: image.width, height: image.height, w, h, dots: Array.from({ length: w * h }, (_, i) => (dots[i * 4]! + dots[i * 4 + 1]! + dots[i * 4 + 2]! < 300 ? 1 : 0)) };
    },
    { data: bytes.toString("base64"), type, wide, box },
  );

test("a stranger sees all of it with our address alone, and is asked to join; switched off, it isn't there", async ({ page }) => {
  await fresh(page, "off");
  expect((await page.request.get("/affiliates/kit", { maxRedirects: 0 })).status()).toBe(404);
  await fresh(page);
  await open(page);
  await expect(page.getByRole("link", { name: "Get your link" })).toHaveAttribute("href", "/affiliates/join");
  await expect(pictures(page).first()).toHaveText("exhbt.co.uk");
  expect(await page.locator(".aff-kit").innerText()).not.toContain("/with/");
  await expect(page.getByText(`“I get ${AFFILIATE_REWARD}” is true once you’ve joined.`)).toBeVisible();
  // It is linked from the page for strangers.
  await page.goto("/affiliates");
  await expect(page.getByRole("link", { name: "See the whole kit" })).toHaveAttribute("href", "/affiliates/kit", FIRST);
  await expect(page.locator(".aff-few .aff-pic")).toHaveCount(4);
});

test("somebody with a link has it on every picture and in every text, and the page is good at every width", async ({ page }) => {
  test.setTimeout(300_000);
  const { name } = await affiliate(page), address = `exhbt.co.uk/with/${name}`;
  await open(page);
  await expect(page.locator(".aff-kit-link")).toHaveText(address);
  await expect(page.getByRole("link", { name: "Get your link" })).toHaveCount(0);
  // A long name goes over two lines on the strips of a notice.
  const all = await page.locator(".aff-pic > span").evaluateAll((written) => written.map((s) => s.textContent!.replace("\n", "")));
  expect(all.length).toBeGreaterThan(inSet("course").length);
  expect(new Set(all)).toEqual(new Set([address]));
  // The address stays in the room the picture has for it.
  const bar = one.shapes.post!.slots.find((s) => s.is === "link")!;
  const over = await page.locator(`[data-piece="${one.id}"] .aff-pic`).first().evaluate((pic) => {
    const p = pic.getBoundingClientRect(), a = pic.querySelector("span")!.getBoundingClientRect();
    return { left: (a.left - p.left) / p.width, right: (a.right - p.left) / p.width };
  });
  expect(over.left).toBeCloseTo(bar.x / one.shapes.post!.w, 2);
  expect(over.right).toBeLessThanOrEqual((bar.x + bar.room!) / one.shapes.post!.w + 0.005);

  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await unfold(page, "Instagram or TikTok");
  await page.getByRole("button", { name: "Copy words: Instagram or TikTok, 1", exact: true }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(/^Ad\. /);
  // Nobody can press a link in a caption there, so it is written the way somebody types it.
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(address);
  expect(await page.evaluate(() => navigator.clipboard.readText())).not.toContain("https://");
  // Who a text is for stands beside it, and isn't copied with it.
  const noted = page.locator(".aff-texts .aff-words").filter({ has: page.locator(".aff-for") }).first();
  await noted.evaluate((words) => (words.closest("details")!.open = true));
  const note = await noted.locator(".aff-for").innerText();
  await noted.getByRole("button").click();
  await expect.poll(async () => kitWords(carries(name)).captions.filter((c) => c.note === note).map((c) => c.words).includes(await page.evaluate(() => navigator.clipboard.readText()))).toBe(true);
  // From the top, where the row of parts lies over nothing: scrolled, it covers half a button now and then, as any header that stays does.
  await page.evaluate(() => window.scrollTo(0, 0));
  await goodAtEveryWidth(page, "/affiliates/kit");
});

test("the page brings each word once, and all of them without a script; the buttons beside them come when a fold is opened", async ({ page, browser }) => {
  const { name } = await affiliate(page);
  const words = kitWords(carries(name));
  const plain = await browser.newContext({ javaScriptEnabled: false, storageState: await page.context().storageState() }), p = await plain.newPage();
  await p.goto("/affiliates/kit");
  const answer = p.locator("#answers details").filter({ has: p.locator("summary", { hasText: words.replies[0]!.they }) });
  await answer.locator("summary").click();
  await expect(answer.locator(".aff-words p"), "the answer, and its short one").toHaveText([words.replies[0]!.you, words.replies[0]!.short!], FIRST);
  await expect(answer.getByRole("button")).toHaveCount(0);
  await plain.close();

  // It is drawn afresh for everybody who is logged in: six times the weight of Home, as it once was, wore the live site's program out.
  const sent = await (await page.request.get("/affiliates/kit")).text(), start = words.captions[0]!.words.split("\n")[0]!.slice(0, 40);
  expect(sent.split(start).length - 1, "the first caption stands in what is sent").toBe(1);
  expect(sent.length).toBeLessThan(260_000);

  await open(page);
  const one1 = page.locator("#answers details").first();
  await expect(one1.getByRole("button")).toHaveCount(0);
  await one1.locator("summary").click();
  await expect(one1.getByRole("button", { name: /^Copy answer: / })).toBeVisible();
  // A search on the page opens a fold without a press.
  const two = page.locator("#film-it details").first();
  await two.evaluate((d) => ((d as HTMLDetailsElement).open = true));
  await expect(two.getByRole("button", { name: /^Copy script: / })).toBeVisible();
});

test("the course field leaves the ones they mean, and works without a script", async ({ page, browser }) => {
  await fresh(page);
  await open(page);
  const field = page.getByRole("searchbox", { name: "Your course" }), wall = page.locator(".aff-wall").first();
  const shown = wall.locator("a[data-piece]").filter({ visible: true });
  await expect(shown).toHaveCount(inSet("course").length);
  await field.fill(one.name.toLowerCase());
  await expect(shown).toHaveCount(coursesFor(one.name, inSet("course")).length);
  await expect(shown.first()).toHaveAttribute("data-piece", one.id);
  await field.fill("underwater basket weaving");
  await expect(shown).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "No picture for that one yet" })).toBeVisible();
  await field.fill("");
  await expect(shown).toHaveCount(inSet("course").length);

  const plain = await browser.newContext({ javaScriptEnabled: false, storageState: await page.context().storageState() });
  const p = await plain.newPage();
  await p.goto(`/affiliates/kit?course=${encodeURIComponent(one.name)}`);
  await expect(p.locator(".aff-wall").first().locator("a[data-piece]").filter({ visible: true }), "asked for in the address").toHaveCount(coursesFor(one.name, inSet("course")).length, FIRST);
  // The file has an empty bar where the address goes, so no picture leads to it, and the page says what it takes.
  await expect(p.locator(`[data-piece="${one.id}"]`).first()).toHaveAttribute("href", `#kit-${one.id}`);
  // Playwright leaves a <noscript> out of what it finds by its words.
  const needs = p.locator(".aff-kit noscript p");
  await expect(needs).toBeVisible();
  await expect(needs).toContainText("These pictures need JavaScript, which writes your link on them.");
  expect(await p.locator("a[href^='/kit/']:not([download])").count()).toBe(0);
  await plain.close();
});

test("on a slow line, what is pressed, opened and typed before the page's script has come still counts", async ({ page }) => {
  test.setTimeout(240_000);
  const { name } = await affiliate(page), way = carries(name);
  await page.setViewportSize({ width: 390, height: 844 });
  const words = kitWords(way), pain = inSet("pain")[0]!, asked = words.replies[0]!;
  const late = await scriptsLate(page);
  await page.goto("/affiliates/kit", { waitUntil: "domcontentloaded" });
  const field = page.getByRole("searchbox", { name: "Your course" }), wall = page.locator(".aff-wall").first();
  await field.fill(one.name);
  const fold = page.locator("#answers details").first(), next = page.locator("#answers details").nth(1);
  await fold.locator("summary").click();
  await expect(fold).toContainText(asked.you);
  const place = async () => (await next.boundingBox())!.y - (await fold.boundingBox())!.y, before = await place();
  await page.locator(`[data-piece="${pain.id}"]`).first().click();
  await expect(page).toHaveURL(new RegExp(`#kit-${pain.id}$`));
  await late();
  // The picture pressed, with their address on it.
  await expect(dialog(page).getByRole("heading", { level: 2 })).toHaveText(pain.name, FIRST);
  await expect(dialog(page)).toContainText(way.address);
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  // The course typed, and the answer opened: its buttons are there, in the room that was kept for them.
  await expect(wall.locator("a[data-piece]").filter({ visible: true })).toHaveCount(coursesFor(one.name, inSet("course")).length);
  await expect(field).toHaveValue(one.name);
  await expect(fold.getByRole("button", { name: `Copy answer: ${asked.they}` })).toBeVisible();
  expect(Math.abs((await place()) - before), "the next question stays where it was").toBeLessThanOrEqual(2);
});

test("a question opened stays under the pointer and moves none beside it, and a short answer is copied by itself", async ({ page }) => {
  test.setTimeout(180_000);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await fresh(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page);
  const words = kitWords(carries(null)), asked = words.replies.find((r) => r.short)!, all = page.locator("#answers summary");
  await expect(all).toHaveCount(words.replies.length);
  const at = () => all.evaluateAll((them) => them.map((s) => ({ x: Math.round(s.getBoundingClientRect().x), y: Math.round(s.getBoundingClientRect().y + scrollY) })));
  const before = await at(), right = before.filter((p) => p.x > before[0]!.x).length;
  expect(right, "two lists side by side").toBe(Math.floor(words.replies.length / 2));
  const n = words.replies.indexOf(asked);
  await all.nth(n).click();
  const after = await at();
  expect(after[n]).toEqual(before[n]);
  expect(after.filter((p) => p.x > before[0]!.x)).toEqual(before.filter((p) => p.x > before[0]!.x));
  await page.getByRole("button", { name: `Copy short answer: ${asked.they}` }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(asked.short);
  await page.getByRole("button", { name: `Copy answer: ${asked.they}` }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(asked.you);
});

test("a picture opened by keyboard: the next one, closed again, and the focus back where it was", async ({ page }) => {
  test.setTimeout(240_000);
  await affiliate(page);
  await open(page);
  const link = page.locator(`[data-piece="${one.id}"]`).first();
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(dialog(page).getByRole("heading", { level: 2 })).toHaveText(one.name, FIRST);
  await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest("dialog,[role=dialog]"))).toBe(true);
  await page.keyboard.press("ArrowRight");
  await expect(dialog(page).getByRole("heading", { level: 2 })).toHaveText(second.name);
  await page.keyboard.press("ArrowLeft");
  await expect(dialog(page).getByRole("heading", { level: 2 })).toHaveText(one.name);
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement?.closest("dialog,[role=dialog]")), "the focus stays in it").toBe(true);
  }
  await expect(dialog(page).getByRole("button", { name: "Post", exact: true })).toHaveAttribute("aria-pressed", "true");
  await goodAtEveryWidth(page, "a picture opened large");
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeHidden();
  await expect(link).toBeFocused();
});

test("what is saved is the picture at its full size with their address in it, and a poster whose code reads back as their link", async ({ page }) => {
  test.setTimeout(240_000);
  const { name } = await affiliate(page), address = `exhbt.co.uk/with/${name}`;
  await open(page);
  await press(page, one.id);
  const post = await saved(page, "Save");
  expect(post.name).toBe(`exhbt-${one.id}-post.png`);
  const { w, h, slots } = one.shapes.post!, bar = slots.find((s) => s.is === "link")!;
  expect([post.bytes.readUInt32BE(16), post.bytes.readUInt32BE(20)]).toEqual([w, h]);
  // Where the address stands: ink, as wide as the page lays it, in the middle of its line. The picture as it comes has none there.
  const room = { x: bar.x - 6, y: bar.y, w: bar.room! + 6, h: bar.h };
  const ink = await dark(page, post.bytes, "image/png", w, room);
  const cols = Array.from({ length: ink.w }, (_, x) => ink.dots.some((d, i) => d && i % ink.w === x));
  const size = letterSize(bar, address), laid = await dialog(page).locator(".aff-pic span").first().evaluate((s) => s.getBoundingClientRect().width / s.parentElement!.getBoundingClientRect().width);
  expect(cols.lastIndexOf(true) - cols.indexOf(true)).toBeGreaterThan(address.length * size * 0.4);
  expect(Math.abs(cols.lastIndexOf(true) - cols.indexOf(true) - laid * w)).toBeLessThan(8);
  const rows = ink.dots.flatMap((d, i) => (d ? [Math.floor(i / ink.w)] : []));
  expect(Math.abs((Math.min(...rows) + Math.max(...rows)) / 2 - ink.h / 2)).toBeLessThan(size * 0.16);
  const bare = await dark(page, await (await page.request.get(fullAt(one.id, "post"))).body(), "image/webp", w, room);
  expect(bare.dots.filter(Boolean)).toHaveLength(0);

  await dialog(page).getByRole("button", { name: "Poster" }).click();
  const poster = await saved(page, "Save");
  expect(poster.name).toBe(`exhbt-${one.id}-poster.pdf`);
  const text = poster.bytes.toString("latin1");
  expect(text).toMatch(/^%PDF-1\.4/);
  expect(text).toContain("/Count 1");
  expect(text).toContain("/MediaBox [0 0 595.28 841.89]");
  const at = text.indexOf("stream\n", text.indexOf("/DCTDecode")) + 7, long = Number(/\/DCTDecode \/Length (\d+)/.exec(text)![1]);
  const code = one.shapes.a4!.slots.find((s) => s.is === "qr")!;
  const seen = await dark(page, poster.bytes.subarray(at, at + long), "image/jpeg", one.shapes.a4!.w, code);
  expect(seen.width).toBeGreaterThan(1600);
  const middle = (n: number) => Math.floor(((n + 4.5) / QR_BOX) * seen.w);
  const squares = Array.from({ length: 33 }, (_, r) => Array.from({ length: 33 }, (_, c) => !!seen.dots[middle(r) * seen.w + middle(c)]));
  expect(read(squares)).toEqual({ level: 0, faults: 0, words: `https://${address}` });
});

test("a swipe post is saved whole, each picture in its order", async ({ page }) => {
  test.skip(!swipes().length, "there is none yet");
  const post = swipes()[0]!;
  await affiliate(page);
  await open(page);
  await press(page, post.slides[0]!.id);
  const { name, bytes } = await saved(page, `Save all ${post.slides.length}`);
  expect(name).toBe(`exhbt-${post.of}.zip`);
  const { default: Zip } = await import("jszip");
  expect(Object.keys((await Zip.loadAsync(bytes)).files)).toEqual(post.slides.map((s) => `exhbt-${s.id}.png`));

  // LinkedIn turns a PDF into pages to swipe.
  const pages = await saved(page, "Save for LinkedIn"), text = pages.bytes.toString("latin1");
  expect(pages.name).toBe(`exhbt-${post.of}.pdf`);
  expect(text).toContain(`/Count ${post.slides.length} `);
  expect(text.split("/DCTDecode")).toHaveLength(post.slides.length + 1);
  await expect(dialog(page).getByText(`Saved as a PDF of ${post.slides.length} pages. Add it to your post as a document.`)).toBeVisible();
});

test("the address for the end of a film is saved with nothing round its bar, and says theirs", async ({ page }) => {
  const { name } = await affiliate(page), address = `exhbt.co.uk/with/${name}`;
  await open(page);
  const [sticker] = inSet("sticker"), [[shape, { w, h, slots }]] = Object.entries(sticker!.shapes) as [[string, (typeof one.shapes)[string]]];
  await expect(page.locator(`.aff-stickers [data-piece="${sticker!.id}"] .aff-pic`)).toHaveText(address);
  await press(page, sticker!.id);
  const { name: file, bytes } = await saved(page, "Save");
  expect(file).toBe(`exhbt-${sticker!.id}.png`);
  const bar = slots[0]!;
  const { size, corner, middle, ink } = await page.evaluate(
    async ({ data, bar }) => {
      const image = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: "image/png" }));
      const on = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height }).getContext("2d")!;
      on.drawImage(image, 0, 0);
      const of = (x: number, y: number) => [...on.getImageData(x, y, 1, 1).data];
      const line = on.getImageData(bar.x, bar.y, bar.room, bar.h).data;
      return { size: [image.width, image.height], corner: of(1, 1), middle: of(bar.x - 8, Math.round(bar.y + bar.h / 2)), ink: Array.from({ length: line.length / 4 }, (_, i) => line[i * 4]! < 100 && line[i * 4 + 3]! > 200).filter(Boolean).length };
    },
    { data: bytes.toString("base64"), bar: { x: bar.x, y: bar.y, h: bar.h, room: bar.room! } },
  );
  expect(size, shape).toEqual([w, h]);
  expect(corner[3], "see-through round it").toBe(0);
  expect(middle, "white behind the letters").toEqual([255, 255, 255, 255]);
  expect(ink, "their address in it").toBeGreaterThan(address.length * 100);
});

test("a name of wide letters stays in its bar, on the page and in what is saved, however many addresses a sheet has", async ({ page }) => {
  test.setTimeout(240_000);
  const name = `${"mw".repeat(12)}${Math.random().toString(36).slice(2, 8)}`, address = `exhbt.co.uk/with/${name}`;
  await fresh(page);
  await signIn(page, `${name}@example.com`);
  expect((await dev(page, `?join=${name}`)).said).toEqual({ ok: true });
  await open(page);
  // What each letter takes is written down in lib/kit/pieces.ts, and the page's own letters are the ones that count.
  await page.evaluate(() => document.fonts.ready);
  const real = await page.evaluate(() => {
    const on = document.createElement("canvas").getContext("2d")!;
    on.font = "600 100px Inter";
    return [..."abcdefghijklmnopqrstuvwxyz0123456789-./"].map((l) => [l, on.measureText(l.repeat(20)).width / 2000] as const);
  });
  for (const [l, wide] of real) {
    const said = (across(l.repeat(60)) / 60) + 0.02;
    expect(said, l).toBeGreaterThanOrEqual(wide - 0.001);
    if (wide > 0.56) expect(said, l).toBeLessThan(wide + 0.012);
  }
  // Where a computer rounds letters to whole pixels, half of these names ran 1 to 7% over on the small pictures (measured on 27 Dec 2026).
  expect(await page.locator(".aff-pic > span").evaluateAll((all) => [...new Set(all.map((s) => getComputedStyle(s).textRendering.toLowerCase()))])).toEqual(["geometricprecision"]);
  const laid = await page.locator(".aff-paper .aff-hung, .aff-wall .aff-hung").evaluateAll((links) =>
    links.map((a) => ({ id: (a as HTMLElement).dataset.piece!, at: a.querySelector(".aff-pic")!.getBoundingClientRect().width, spans: [...a.querySelectorAll(".aff-pic > span")].map((s) => s.getBoundingClientRect()).map((r) => Math.max(r.width, r.height)) })),
  );
  expect(laid.length).toBeGreaterThan(20);
  for (const { id, at, spans } of laid) {
    const { w, slots } = Object.values(pieceOf(id)!.shapes)[0]!;
    slots.filter((s) => s.is === "link").forEach((s, i) => expect(spans[i]! * (w / at), `${id}, address ${i + 1}`).toBeLessThanOrEqual(s.room! * 1.01));
  }

  const sheets = PIECES.filter((p) => p.set === "print" && Object.values(p.shapes)[0]!.slots.length > 2);
  expect(sheets.length).toBeGreaterThan(0);
  for (const piece of sheets) {
    const [shape, { w, h, slots }] = Object.entries(piece.shapes)[0]!;
    await press(page, piece.id);
    const { bytes } = await saved(page, "Save");
    const text = bytes.toString("latin1"), at = text.indexOf("stream\n", text.indexOf("/DCTDecode")) + 7, long = Number(/\/DCTDecode \/Length (\d+)/.exec(text)![1]);
    // Nothing but the rooms has changed: an address that ran out of its own would be over the next thing on the sheet.
    const rooms = slots.map((s) => {
      if (s.is === "qr") return { x: s.x, y: s.y, w: s.w, h: s.h };
      const { lines, size } = written(s, address), run = s.room! + 2, high = size * (1.3 + (lines.length - 1) * LINE);
      if (s.turned === "90") return { x: s.x + s.w / 2 - high / 2, y: s.y - 2, w: high, h: run };
      return { x: s.turned === "180" ? s.x + s.w - run : s.x - 2, y: s.y + s.h / 2 - high / 2, w: run + 2, h: high };
    });
    const { outside, inside } = await page.evaluate(
      async ({ jpeg, from, w, h, rooms }) => {
        const dots = async (b: Blob) => {
          const c = Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d", { willReadFrequently: true })!;
          c.drawImage(await createImageBitmap(b), 0, 0, w, h);
          return c.getImageData(0, 0, w, h).data;
        };
        const now = await dots(new Blob([Uint8Array.from(atob(jpeg), (c) => c.charCodeAt(0))], { type: "image/jpeg" })), was = await dots(await (await fetch(from)).blob());
        let outside = 0;
        const inside = rooms.map(() => 0);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          if (Math.abs(now[i]! - was[i]!) + Math.abs(now[i + 1]! - was[i + 1]!) + Math.abs(now[i + 2]! - was[i + 2]!) < 240) continue;
          const n = rooms.findIndex((r) => x >= r.x - 1 && x <= r.x + r.w + 1 && y >= r.y - 1 && y <= r.y + r.h + 1);
          if (n < 0) outside++;
          else inside[n]!++;
        }
        return { outside, inside };
      },
      { jpeg: bytes.subarray(at, at + long).toString("base64"), from: fullAt(piece.id, shape), w, h, rooms },
    );
    expect(outside, `${piece.id}: what is drawn outside the rooms`).toBe(0);
    for (const n of inside) expect(n, `${piece.id}: each address and code is there`).toBeGreaterThan(20);
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
  }
});

test("Back closes a picture and leaves the kit where it was, Forward opens it again, and a link to one opens it", async ({ page }) => {
  await fresh(page);
  await page.goto("/affiliates");
  await open(page);
  const link = page.locator(`[data-piece="${one.id}"]`).first(), name = dialog(page).getByRole("heading", { level: 2 });
  await press(page, one.id);
  await expect(page).toHaveURL(new RegExp(`/affiliates/kit#kit-${one.id}$`));
  // The arrows change the picture, and not how far Back goes.
  await dialog(page).getByRole("button", { name: "Next" }).click();
  await expect(name).toHaveText(second.name);
  await expect(page).toHaveURL(new RegExp(`#kit-${second.id}$`));
  await page.goBack();
  await expect(dialog(page)).toBeHidden();
  await expect(page).toHaveURL(/\/affiliates\/kit$/);
  await page.goForward();
  await expect(name).toHaveText(second.name);
  // Closed by its button, it is gone from the way back too.
  await dialog(page).getByRole("button", { name: "Close" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page).toHaveURL(/\/affiliates\/kit$/);
  await expect(link).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/affiliates$/);

  // A link to one picture, as an affiliate may send another.
  await page.goto(`/affiliates/kit#kit-${second.id}`);
  await expect(name).toHaveText(second.name, FIRST);
  await page.goBack();
  await expect(dialog(page)).toBeHidden();
  await expect(page).toHaveURL(/\/affiliates\/kit$/);
});

test("a finger held on a picture opens it, and the large one is the file itself, with their address in it", async ({ page }) => {
  const { name } = await affiliate(page), address = `exhbt.co.uk/with/${name}`;
  await open(page);
  // What a finger held on it sends in a phone's Chrome, and a right button anywhere.
  await page.locator(`[data-piece="${one.id}"]`).first().click({ button: "right" });
  await expect(dialog(page)).toBeVisible(FIRST);
  const large = dialog(page).locator(".aff-made");
  await expect(large).toBeVisible(FIRST);
  const { slots, w, h } = one.shapes.post!, bar = slots.find((s) => s.is === "link")!, spot = { x: bar.x - 6, y: bar.y, w: bar.room! + 6, h: bar.h };
  const bytesOf = () => large.evaluate(async (img) => btoa([...new Uint8Array(await (await fetch((img as HTMLImageElement).src)).arrayBuffer())].map((b) => String.fromCharCode(b)).join("")));
  const post = await dark(page, Buffer.from(await bytesOf(), "base64"), "image/png", w, spot);
  expect([post.width, post.height]).toEqual([w, h]);
  expect(post.dots.filter(Boolean).length, "their address is in it").toBeGreaterThan(address.length * 60);
  // It lies exactly over what stood for it, and it is what a finger or a pointer meets there.
  const over = await dialog(page).locator(".aff-stage").evaluate((stage) => {
    const a = stage.querySelector(".aff-pic")!.getBoundingClientRect(), b = stage.querySelector(".aff-made")!.getBoundingClientRect(), top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
    return { by: Math.max(...(["x", "y", "width", "height"] as const).map((k) => Math.abs(a[k] - b[k]))), top: top?.className };
  });
  expect(over.by).toBeLessThan(1);
  expect(over.top).toBe("aff-made");
  // A poster is saved as a PDF, and shown as a picture of it.
  await dialog(page).getByRole("button", { name: "Poster" }).click();
  await expect(large).toBeVisible(FIRST);
  const sheet = one.shapes.a4!, line = sheet.slots.find((s) => s.is === "link")!;
  const poster = await dark(page, Buffer.from(await bytesOf(), "base64"), "image/jpeg", sheet.w, { x: line.x, y: line.y, w: line.room!, h: line.h });
  expect(poster.dots.filter(Boolean).length).toBeGreaterThan(address.length * 60);
});

test("somebody who can't see a picture is told its headline, and all that is printed on the one they are about to post", async ({ page }) => {
  await fresh(page);
  await open(page);
  const on = page.locator(`[data-piece="${one.id}"] img`).first();
  expect(await on.getAttribute("alt")).toBe(`“${one.did}” ${one.alt}`);
  await press(page, one.id);
  const said = (await dialog(page).locator(".aff-stage img").first().getAttribute("alt"))!;
  expect(said).toBe(`Ad. “${one.did}” ${one.alt} ${one.says}`);
  expect(said).toMatch(/Your CV says “.+”\. .*until you cancel\.$/);
});

test("printed with a picture open, the page is that picture alone, on one sheet", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "only Chromium prints from a test");
  await affiliate(page);
  await open(page);
  const { getDocumentProxy } = await import("unpdf");
  const sheets = async () => (await getDocumentProxy(new Uint8Array(await page.pdf({ format: "A4", printBackground: true })))).numPages;
  expect(await sheets(), "the whole kit").toBeGreaterThan(3);
  await press(page, one.id);
  await dialog(page).getByRole("button", { name: "Poster" }).click();
  await expect(dialog(page).locator(".aff-made")).toBeVisible(FIRST);
  expect(await sheets()).toBe(1);
  await page.emulateMedia({ media: "print" });
  const seen = await page.evaluate(() => {
    const pic = document.querySelector(".aff-made")!.getBoundingClientRect();
    return { wide: pic.width / innerWidth, high: pic.height / innerHeight, words: [...document.querySelectorAll("h1,h2,button,footer")].filter((e) => e.getClientRects().length).map((e) => e.tagName) };
  });
  expect(Math.max(seen.wide, seen.high), "as large as the sheet lets it be").toBeGreaterThan(0.95);
  expect(seen.words).toEqual([]);
});

test("a picture that can't be opened leaves the page as it was, says so, and opens at the next press", async ({ page }) => {
  await fresh(page);
  await open(page);
  // Only the first press asks for what opens a picture.
  await page.route("**/_next/static/chunks/**", (r) => r.abort());
  await page.locator(`[data-piece="${one.id}"]`).first().click();
  await expect(page.getByText("The picture didn’t open. Check your connection and press it again.")).toBeVisible(FIRST);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.unrouteAll();
  await press(page, one.id);
  await expect(dialog(page).getByRole("button", { name: "Save", exact: true })).toBeVisible();
});

test("on a slow line a picture waits for the page's own letters, and one that can't be fetched says so and is saved at the next press", async ({ page }) => {
  await fresh(page);
  let letThrough = () => {};
  const held = new Promise<void>((done) => (letThrough = done));
  await page.route("**/*.woff2", async (r) => {
    await held;
    await r.continue();
  });
  await page.goto("/affiliates/kit", { waitUntil: "domcontentloaded" });
  // The script may come after the picture does.
  await expect(async () => {
    await page.locator(`[data-piece="${one.id}"]`).first().click();
    await expect(dialog(page)).toBeVisible({ timeout: 3000 });
  }).toPass(FIRST);
  let came = 0;
  page.on("download", () => came++);
  const button = dialog(page).getByRole("button", { name: "Save", exact: true });
  await button.click();
  await page.waitForTimeout(1500);
  expect(came, "nothing is saved in a stand-in's letters").toBe(0);
  letThrough();
  await expect.poll(() => came, FIRST).toBe(1);

  await page.keyboard.press("ArrowRight");
  await page.route("**/kit/**", (r) => r.abort());
  await dialog(page).getByRole("button", { name: "Poster" }).click();
  await button.click();
  await expect(dialog(page).getByText("That didn’t work. Check your connection and try again.")).toBeVisible();
  await page.unroute("**/kit/**");
  expect((await saved(page, "Save")).name).toBe(`exhbt-${second.id}-poster.pdf`);
});

test("two buttons pressed one after the other each say how they stand", async ({ page }) => {
  test.skip(!swipes().length, "there is none yet");
  const post = swipes()[0]!, all = `Save all ${post.slides.length}`;
  await fresh(page);
  await open(page);
  await press(page, post.slides[1]!.id);
  let letThrough = () => {};
  const held = new Promise<void>((done) => (letThrough = done));
  await page.route("**/kit/**", async (r) => {
    await held;
    await r.continue();
  });
  const names: string[] = [], button = (name: string) => dialog(page).getByRole("button", { name, exact: true });
  page.on("download", (d) => names.push(d.suggestedFilename()));
  await button(all).dblclick();
  await expect(button(all)).toHaveAttribute("aria-busy", "true");
  await button("Save this one").click();
  await expect(button(all), "still at it").toHaveAttribute("aria-busy", "true");
  letThrough();
  await expect.poll(() => [...names].sort(), FIRST).toEqual([`exhbt-${post.of}.zip`, `exhbt-${post.slides[1]!.id}.png`].sort());
  await expect(button(all)).not.toHaveAttribute("aria-busy", "true");
});

test("where a browser keeps its clipboard from us, the words are copied all the same, line by line", async ({ page }) => {
  await page.addInitScript(() => (navigator.clipboard.writeText = () => Promise.reject(new DOMException("no", "NotAllowedError"))));
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await fresh(page);
  await open(page);
  await unfold(page, "Instagram or TikTok");
  await page.getByRole("button", { name: "Copy words: Instagram or TikTok, 1", exact: true }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(/^Ad\. [^]+\n\n[^]*(?<!https:\/\/)exhbt\.co\.uk/);
  // And in a dialog, which nothing outside it can be selected in.
  await page.evaluate(() => navigator.clipboard.write([new ClipboardItem({ "text/plain": new Blob(["-"], { type: "text/plain" }) })]));
  await press(page, one.id);
  const copy = dialog(page).getByRole("button", { name: /^Copy words/ }).first();
  await copy.click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(/^Ad\. /);
  await expect(copy).toBeFocused();
  // Where even that is refused, it says what to do.
  await page.evaluate(() => (document.execCommand = () => false));
  await page.waitForTimeout(2600);
  await copy.click();
  await expect(dialog(page).getByRole("status").filter({ hasText: "Select the words and copy them." })).toHaveCount(1);
});

test.describe("On a phone", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test("Share hands over the picture itself", async ({ page }) => {
    await page.addInitScript(() => {
      navigator.canShare = () => true;
      navigator.share = async ({ files }: ShareData = {}) => void Object.assign(window, { handed: files!.map((f) => [f.name, f.type, f.size > 20_000]) });
    });
    const at = unique("phone");
    await fresh(page);
    await signIn(page, `${at}@example.com`);
    await open(page);
    await press(page, one.id);
    await dialog(page).getByRole("button", { name: "Share", exact: true }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { handed?: unknown }).handed), FIRST).toEqual([[`exhbt-${one.id}-post.png`, "image/png", true]]);
    await expect(dialog(page).getByRole("button", { name: "Save", exact: true })).toBeVisible();
  });

  test("a share that is closed is no fault, one that came too late is asked for again, and one refused twice says to save", async ({ page }) => {
    await page.addInitScript(() => {
      navigator.canShare = () => true;
      navigator.share = () => Promise.reject(new DOMException("", (window as unknown as { why: string }).why));
    });
    await fresh(page);
    await open(page);
    await press(page, one.id);
    const share = dialog(page).getByRole("button", { name: "Share", exact: true }), says = dialog(page).locator(".aff-sheet-says");
    const refuse = (why: string) => page.evaluate((why) => Object.assign(window, { why }), why);
    await refuse("AbortError");
    await share.click();
    await expect(share).not.toHaveAttribute("aria-busy", "true");
    await expect(says).toBeEmpty();
    await refuse("NotAllowedError");
    await share.click();
    await expect(says).toHaveText("It’s ready. Press Share once more.");
    await share.click();
    await expect(says).toContainText("Your phone wouldn’t share it. Press Save instead.");
  });
});
