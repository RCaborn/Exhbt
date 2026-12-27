import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import type { ExhbtDoc, SectionOf } from "../lib/exhbt/blocks";
import { NEW_THEMES } from "../lib/every-theme";
import { DRAFT_WITH_AI } from "./add-exhbt";
import { buildAhead, NO_ONES_ID, uniqueEmail } from "./helpers";
import { waitForSaved } from "./editor";
import { pngOf, ROAD_PLANS } from "./graph-roads";
import { FIXTURES } from "./graphs";
import { READY } from "./page-editor";

/**
 * A graph made from a student's files after their draft is stored (decision 0046), pressed through as a founder who
 * turned it on at /admin/try (decision 0054): the test server has no EXHBT_GRAPHS, so everybody else has it off. The
 * stand-in AI plans it (lib/ai/graph-stand-in.ts). What is sent and what comes of each answer is graphs-planning.spec.ts.
 */

const WORDS = "I timed how long people waited at three library desks for one week in March. The west desk was quickest at 4 minutes. I logged each wait in a spreadsheet and took the average for each desk. I checked the times against the desk's own record. The east desk took 9 minutes and the main desk took 12 minutes.";
const CSV = "Desk,Minutes waited\nWest,4\nEast,9\nMain,12\n";
const plan = (id: string) => `/api/exhbts/${id}/graph/plan`;
const PAPER = `<write_up>\n${WORDS}\n</write_up>\n\n<small_tables>\nqueues.csv, 3 rows\nDesk\tMinutes waited\nWest\t4\nEast\t9\nMain\t12\n</small_tables>`;

test.beforeAll(async ({ request }) => {
  test.setTimeout(600_000);
  await buildAhead(request, [DRAFT_WITH_AI, "/admin/try", "/api/admin/try", "/api/files/upload-url", "/api/exhbts/draft", plan(NO_ONES_ID), `/api/exhbts/${NO_ONES_ID}/graph`, `/exhbts/${NO_ONES_ID}/edit`, "/dev/measure"]);
});

async function logIn(page: Page, on: boolean) {
  await page.request.get(`/auth/dev?email=${encodeURIComponent(uniqueEmail("graph"))}&next=/account`, { maxRedirects: 0 });
  await page.request.get("/dev/plan?plan=premium&next=/account", { maxRedirects: 0 });
  if (!on) return;
  expect((await page.request.get("/dev/admin?role=admin")).status()).toBe(200);
  expect((await page.request.post("/api/admin/try", { form: { part: "graphs", on: "1" }, maxRedirects: 0 })).status()).toBe(303);
}
const events = async (page: Page, name: string) => ((await (await page.request.get(`/dev/measure?events=${name}`)).json()) as { events: { props: Record<string, unknown> }[] }).events;

type Sent = { name: string; mimeType: string; buffer: Buffer };
const TWO: Sent[] = [
  { name: "report.txt", mimeType: "text/plain", buffer: Buffer.from(WORDS) },
  { name: "queues.csv", mimeType: "text/csv", buffer: Buffer.from(CSV) },
];
/** Drafts a project from the write-up and the table, or the files given; the calls made to the graph's address, and the project. */
async function draftOne(page: Page, cue = "", files = TWO): Promise<{ id: string; asked: string[] }> {
  const asked: string[] = [];
  page.on("request", (r) => {
    const at = new URL(r.url()).pathname;
    if (/\/graph(?:\/plan)?$/.test(at)) asked.push(at.endsWith("plan") ? (r.method() === "PUT" ? "question" : (r.postDataJSON() as { step: string }).step) : "keep");
  });
  await page.goto(DRAFT_WITH_AI);
  await expect(page.locator("form[data-ready=true]")).toBeAttached();
  await page.locator("#files").setInputFiles(files);
  await expect(page.getByTestId("file-status").filter({ hasText: "uploaded" })).toHaveCount(files.length);
  if (cue) await page.locator("#notes").fill(cue);
  await page.getByRole("button", { name: "Draft my write-up" }).click();
  await page.waitForURL(/\/exhbts\/[0-9a-f-]{36}\/edit/);
  await expect(page.locator(READY)).toBeAttached();
  return { id: page.url().match(/exhbts\/([0-9a-f-]{36})/)![1]!, asked };
}
const storedDoc = async (page: Page, id: string) => ((await (await page.request.get(`/dev/parity?id=${id}`)).json()) as { working: ExhbtDoc }).working;
const line = (page: Page) => page.getByTestId("graph-line");

test("the editor opens at once, says a graph is being made, and the graph takes the drafted chart's place as one undo", async ({ page }) => {
  await logIn(page, true);
  const { id, asked } = await draftOne(page, "stand-in: graph slow");
  await expect(line(page)).toHaveText("Making a graph from your files…");
  const before = await page.locator(`${READY} article, ${READY} main`).first().evaluate((e) => e.getBoundingClientRect().top + window.scrollY);
  const charts = (await storedDoc(page, id)).sections.filter((s) => s.kind === "graph").length;
  await expect(line(page)).toContainText(/Your graph is (ready|in)\./, { timeout: 60_000 });
  const add = line(page).getByRole("button", { name: "Add it" });
  if (await add.isVisible()) await add.click();
  await expect(line(page)).toContainText("Your graph is in.");
  expect(await page.locator(`${READY} article, ${READY} main`).first().evaluate((e) => e.getBoundingClientRect().top + window.scrollY)).toBeCloseTo(before, 0);
  expect(asked).toEqual(["plan", "eye", "title", "keep"]);

  await waitForSaved(page);
  const graphs = (await storedDoc(page, id)).sections.filter((s): s is SectionOf<"graph"> => s.kind === "graph");
  expect(graphs.length).toBe(Math.max(1, charts));
  expect(graphs[0]!.recipe).toBeTruthy();
  expect(graphs[0]!.ask).toBeTruthy();
  await line(page).getByRole("button", { name: "Show it" }).click();
  await expect(page.locator(`${READY} [data-section-id="${graphs[0]!.id}"] .graph svg`).first()).toBeInViewport();
  await expect(line(page)).toHaveCount(0);

  // It cost no draft beyond the one, and each call is counted under its own name.
  expect((await events(page, "exhbt_drafted")).length).toBe(1);
  for (const step of ["graph_plan", "graph_eye", "graph_main", "graph_title"]) expect(((await (await page.request.get(`/dev/measure?calls=${step}`)).json()) as { calls: number }).calls, step).toBe(1);

  // On a phone the bar has no room for Undo: it is in its menu.
  const bar = page.locator(`${READY} [data-topbar]`), undo = bar.getByRole("button", { name: "Undo: add the graph from your files" });
  if (!(await undo.isVisible())) await bar.getByRole("button", { name: "Menu" }).click();
  await undo.click();
  await waitForSaved(page);
  expect((await storedDoc(page, id)).sections.some((s) => s.kind === "graph" && s.recipe)).toBe(false);
});

// Each of these needs a picture the older kinds can't draw. The drawing's code is fetched when the graph arrives. The plan is the
// test's own, and the eye takes the special picture, which is the second.
const ROADS = join(FIXTURES, "roads"), XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
for (const [name, form] of [["drinking-fountains", "places"], ["gym-members-staying", "stay"], ["advice-network", "net"], ["corrie-aspect", "clock"], ["renting-timeline", "events"], ["union-election-odds", "ranges"], ["extension-programme", "spans"], ["soil-texture", "thirds"]] as const)
  test(`a report and its file become a graph of a newer kind: ${form}`, async ({ page }) => {
    const broke: string[] = [];
    page.on("pageerror", (e) => broke.push(e.message));
    await logIn(page, true);
    const files = readdirSync(join(ROADS, name)).map((f) => ({ name: f, mimeType: f.endsWith(".xlsx") ? XLSX : f.endsWith(".csv") ? "text/csv" : "text/markdown", buffer: readFileSync(join(ROADS, name, f)) }));
    await page.route(/\/graph\/plan$/, async (route) => {
      const { step } = route.request().postDataJSON() as { step?: string };
      const response = await route.fetch();
      await route.fulfill(step === "plan" && response.ok() ? { response, json: { answer: ROAD_PLANS[name] } } : { response });
    });
    const { id } = await draftOne(page, "stand-in: eye takes the second", files);
    await expect(line(page)).toContainText(/Your graph is (ready|in)\./, { timeout: 60_000 });
    const add = line(page).getByRole("button", { name: "Add it" });
    if (await add.isVisible()) await add.click();
    await expect(line(page)).toContainText("Your graph is in.");
    await waitForSaved(page);
    const kept = (await storedDoc(page, id)).sections.filter((s): s is SectionOf<"graph"> => s.kind === "graph" && !!s.recipe);
    expect(kept.map((s) => s.recipe!.form)).toEqual([form]);
    // The plain graph, which the eye called right as well, is the one to change to.
    expect(kept[0]!.other?.form).toBe("asked");
    // Nobody has said it is right yet, so it can't go live.
    expect(kept[0]!.said).toBe("");
    await line(page).getByRole("button", { name: "Show it" }).click();
    const drawn = page.locator(`${READY} [data-section-id="${kept[0]!.id}"] .graph svg`).first();
    await expect(drawn).toBeInViewport();
    expect(await drawn.innerHTML()).not.toMatch(/NaN|undefined/);
    expect(broke).toEqual([]);
  });

const made = async (page: Page, id: string) => (await storedDoc(page, id)).sections.some((s) => s.kind === "graph" && s.recipe);

test("the picture that is looked at is the finished graph, in our typefaces, on white", async ({ page }, info) => {
  await logIn(page, true);
  const looked = page.waitForRequest((r) => /\/graph\/plan$/.test(r.url()) && (r.postDataJSON() as { step?: string }).step === "eye", { timeout: 120_000 });
  await draftOne(page);
  const { pictures, finding, paper } = (await looked).postDataJSON() as { pictures: { letter: string; png: string; words: { title: string; on: string[] } }[]; finding: string; paper: string };
  expect([finding, pictures.map((p) => p.letter).join("")]).toEqual(["The west desk was quickest at 4 minutes.", "A"]);
  expect(paper).toContain("Main\t12");
  const [{ png, words }] = pictures as [(typeof pictures)[0]];
  expect(words.title).toBe("The west desk was quickest at 4 minutes");
  await info.attach("the picture that was sent", { body: Buffer.from(png, "base64"), contentType: "image/png" });

  const seen = await page.evaluate(
    async ({ png, title }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${png}`;
      await img.decode();
      const board = document.createElement("canvas"), pen = board.getContext("2d")!;
      const [w, h] = [(board.width = img.naturalWidth), (board.height = img.naturalHeight)];
      pen.drawImage(img, 0, 0);
      const { data } = pen.getImageData(0, 0, w, h), at = (x: number, y: number) => [...data.slice((y * w + x) * 4, (y * w + x) * 4 + 3)] as [number, number, number];
      let green = 0, ink = 0, white = 0;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const [r, g, b] = at(x, y);
          if (g - r > 60 && g > b) green++;
          if (r + g + b < 240) ink++;
          if (r + g + b === 765) white++;
        }
      // The title set again letter by letter where the picture has it, in our typeface and in the plain one a picture falls back to: how many dots of the two differ.
      // Face by face: one of the stand-ins (app/typeface-stand-ins.css) is a letter this machine may not have, and asking for the family then fails.
      await Promise.allSettled([...document.fonts].filter((f) => f.family.includes("Bricolage")).map((f) => f.load()));
      const unlike = (family: string) => {
        const c = document.createElement("canvas"), p = c.getContext("2d")!;
        [c.width, c.height] = [w, 56];
        p.fillStyle = "#fff";
        p.fillRect(0, 0, w, 56);
        p.fillStyle = "#0e0f12";
        p.font = `600 32px ${family}`;
        [...title].forEach((ch, i) => p.fillText(ch, 12 + p.measureText(title.slice(0, i)).width - 0.96 * i, 40.8));
        return p.getImageData(0, 0, w, 56).data.reduce((n, v, i) => n + (i % 4 === 0 && Math.abs(v - data[i]!) > 100 ? 1 : 0), 0);
      };
      return { w, h, green, ink, white: white / (w * h), ours: unlike('"Bricolage Grotesque Variable"'), plain: unlike("sans-serif"), corners: [at(1, 1), at(w - 2, 1), at(1, h - 2), at(w - 2, h - 2)].flat() };
    },
    { png, title: words.title },
  );
  expect(seen.w).toBe(720);
  expect(seen.h).toBeGreaterThan(200);
  expect(new Set(seen.corners)).toEqual(new Set([255]));
  expect(seen.white).toBeGreaterThan(0.7);
  // Dots and stems in the graph's own green, and words in ink.
  expect(seen.green).toBeGreaterThan(80);
  expect(seen.ink).toBeGreaterThan(500);
  expect(seen.plain, "the title isn't in the plain typeface").toBeGreaterThan(1000);
  expect(seen.ours, "it is in ours").toBeLessThan(seen.plain / 5);
});

test("a plan that asks for people by their email addresses: nothing it draws is sent, shown or kept", async ({ page }) => {
  await logIn(page, true);
  const people = ["jo.bell", "sam.lee", "ade.cole", "kit.rowe", "mia.hart"].map((n) => `${n}@student.ac.uk`), sent: string[] = [];
  page.on("request", (r) => void (/\/graph(?:\/plan)?$/.test(r.url()) && sent.push(r.postData() ?? "")));
  const base = ROAD_PLANS["gym-members-staying"]!, title = "The best score was 80 words a minute";
  // Haiku sees a column of that name with nothing in it, and may ask for it all the same.
  await page.route(/\/graph\/plan$/, async (route) => {
    const asked = route.request().postDataJSON() as { step?: string }, res = await route.fetch();
    if (asked.step !== "plan" && asked.step !== "again") return route.fulfill({ response: res });
    await route.fulfill({ status: 200, json: { answer: { ...base, finding: title, title, measure: "Words a minute", also: [], file: { ...base.file, y: ["Score"], x: "Student email", how: "" } } } });
  });
  const { id, asked } = await draftOne(page, "", [
    { name: "report.txt", mimeType: "text/plain", buffer: Buffer.from("I scored five people on a typing test at my sixth form and wrote up what I saw. The best score was 80 words a minute. I timed each person for one minute on the same passage and counted the words they got right. I ran it twice to check.") },
    { name: "scores.csv", mimeType: "text/csv", buffer: Buffer.from(["Student email,Score", ...people.map((p, i) => `${p},${[41, 72, 55, 63, 80][i]}`)].join("\n")) },
  ]);
  await expect.poll(() => asked, { timeout: 60_000 }).toEqual(["plan", "again", "question"]);
  await expect(line(page)).toHaveCount(0, { timeout: 30_000 });
  expect(sent.join(" ")).not.toMatch(/@|jo\.bell|mia\.hart/);
  expect(JSON.stringify(await storedDoc(page, id))).not.toMatch(/jo\.bell|mia\.hart/);
  await expect(page.locator("body")).not.toContainText("mia.hart");
});

test("a connection lost once while the graph is being kept doesn't lose the graph", async ({ page }) => {
  await logIn(page, true);
  let lost = 0;
  await page.route(/\/graph$/, (route) => (lost++ ? route.continue() : route.abort("connectionreset")));
  const { asked } = await draftOne(page);
  await expect(line(page)).toContainText(/Your graph is (ready|in)\./, { timeout: 60_000 });
  expect(asked).toEqual(["plan", "eye", "title", "keep", "keep"]);
});

test("nothing to draw: the drafted chart stays and the line goes, with one question kept for the sheet", async ({ page }) => {
  await logIn(page, true);
  const { id, asked } = await draftOne(page, "stand-in: graph none");
  await expect.poll(() => asked, { timeout: 30_000 }).toEqual(["plan", "question"]);
  await expect(line(page)).toHaveCount(0, { timeout: 30_000 });
  expect(await made(page, id)).toBe(false);
});

for (const [cue, calls] of [
  ["graph miscopied", ["plan", "again", "eye", "title", "keep"]],
  ["graph plan fails", ["plan", "again", "eye", "title", "keep"]],
  ["eye takes none", ["plan", "eye", "again", "eye-again", "title", "keep"]],
  ["check lacks nothing once", ["plan", "eye", "again", "title", "keep"]],
] as const)
  test(`one second try makes the graph: ${cue}`, async ({ page }) => {
    await logIn(page, true);
    const { asked } = await draftOne(page, `stand-in: ${cue}`);
    await expect(line(page)).toContainText(/Your graph is (ready|in)\./, { timeout: 60_000 });
    expect(asked).toEqual(calls);
  });

test("a first graph of a side point is never kept: the project ends with the second plan's graph", async ({ page }) => {
  await logIn(page, true);
  const { id, asked } = await draftOne(page, "stand-in: check lacks something");
  await expect(line(page)).toContainText(/Your graph is (ready|in)\./, { timeout: 60_000 });
  expect(asked).toEqual(["plan", "eye", "again", "eye-again", "title", "keep"]);
  const add = line(page).getByRole("button", { name: "Add it" });
  if (await add.isVisible()) await add.click();
  await waitForSaved(page);
  const kept = (await storedDoc(page, id)).sections.filter((s): s is SectionOf<"graph"> => s.kind === "graph" && !!s.recipe);
  // The first stood under "The west desk was quickest at 4 minutes". The stand-in's second plan stands under the write-up's last short sentence, and only where it was told what the project found.
  expect(kept).toHaveLength(1);
  await expect(page.locator(`${READY} [data-section-id="${kept[0]!.id}"] .graph`)).toContainText("I checked the times against the desk\u2019s own record");
  for (const [step, n] of [["graph_plan", 1], ["graph_again", 1], ["graph_eye", 2], ["graph_main", 2], ["graph_title", 1]] as const) expect(((await (await page.request.get(`/dev/measure?calls=${step}`)).json()) as { calls: number }).calls, step).toBe(n);
});

for (const [cue, asks, says] of [
  ["title mended", ["title", "pick"], "I checked the times against the desk\u2019s own record"],
  ["pick keeps the old", ["title", "pick"], "The west desk was quickest at 4 minutes"],
  ["pick fails", ["title", "pick"], "The west desk was quickest at 4 minutes"],
  ["title fails", ["title"], "The west desk was quickest at 4 minutes"],
] as const)
  test(`the title is read last, and whatever comes of that there is a graph: ${cue}`, async ({ page }) => {
    await logIn(page, true);
    const { id, asked } = await draftOne(page, `stand-in: ${cue}`);
    await expect(line(page)).toContainText(/Your graph is (ready|in)\./, { timeout: 60_000 });
    expect(asked).toEqual(["plan", "eye", ...asks, "keep"]);
    const add = line(page).getByRole("button", { name: "Add it" });
    if (await add.isVisible()) await add.click();
    await waitForSaved(page);
    const kept = (await storedDoc(page, id)).sections.filter((s): s is SectionOf<"graph"> => s.kind === "graph" && !!s.recipe);
    expect(kept).toHaveLength(1);
    await expect(page.locator(`${READY} [data-section-id="${kept[0]!.id}"] .graph`)).toContainText(says);
  });

for (const [cue, calls] of [
  ["graph fails", ["plan", "again", "question"]],
  ["graph miscopied twice", ["plan", "again", "question"]],
  ["eye fails", ["plan", "eye"]],
  ["eye takes none twice", ["plan", "eye", "again", "eye-again", "question"]],
  ["check fails", ["plan", "eye"]],
  ["check lacks something twice", ["plan", "eye", "again", "eye-again", "question"]],
] as const)
  test(`no graph, and the drafted chart stays: ${cue}`, async ({ page }) => {
    await logIn(page, true);
    const { id, asked } = await draftOne(page, `stand-in: ${cue}`);
    await expect.poll(() => asked, { timeout: 60_000 }).toEqual(calls);
    await expect(line(page)).toHaveCount(0, { timeout: 30_000 });
    expect(asked).toEqual(calls);
    expect(await made(page, id)).toBe(false);
  });

test("a browser that hides what is on a canvas gets no graph, and no picture is sent", async ({ page }) => {
  await page.addInitScript(() => {
    const real = CanvasRenderingContext2D.prototype.getImageData;
    CanvasRenderingContext2D.prototype.getImageData = function (...a: Parameters<typeof real>) {
      const got = real.apply(this, a);
      for (let i = 0; i < got.data.length; i++) got.data[i] = (i * 7919) % 256;
      return got;
    };
  });
  await logIn(page, true);
  const { id, asked } = await draftOne(page);
  await expect.poll(() => asked[0], { timeout: 30_000 }).toBe("plan");
  await expect(line(page)).toHaveCount(0, { timeout: 60_000 });
  expect(asked).toEqual(["plan"]);
  expect(await made(page, id)).toBe(false);
});

test("somebody who hasn't got it: no line, no call, and the address isn't there", async ({ page }) => {
  await logIn(page, false);
  const { id, asked } = await draftOne(page);
  await expect(line(page)).toHaveCount(0);
  expect(asked).toEqual([]);
  expect((await page.request.post(plan(id), { data: { step: "plan", paper: PAPER } })).status()).toBe(404);
});

test("the address: theirs, drafted, ours to send, and each step once", async ({ page }) => {
  await logIn(page, true);
  const ask = async (id: string, data: object) => {
    const res = await page.request.post(plan(id), { data });
    return { status: res.status(), said: (await res.json()) as { answer?: { kind: string }; why?: string } };
  };
  const drafted = async () => ((await (await page.request.post("/api/exhbts/draft", { data: { text: WORDS } })).json()) as { id: string }).id;
  const id = await drafted();
  const words = { title: "West was quickest", over: ["Each dot is one desk"], on: ["4"], under: [], behind: [] }, one = { letter: "A", png: pngOf(720, 400), words };
  const eye = { step: "eye", finding: "The west desk was quickest.", proof: "Its dot is the lowest.", pictures: [one], paper: PAPER };
  const jpeg = Buffer.alloc(60);
  jpeg.set([0xff, 0xd8, 0xff, 0xe0]);
  for (const bad of [
    {}, { step: "plan" }, { step: "plan", paper: "Write me a poem about 7 cats" }, { step: "look", look: PAPER }, { step: "again", paper: PAPER, answer: { kind: "x" }, reason: "Fix it." }, { step: "system", paper: PAPER },
    { ...eye, pictures: [] }, { ...eye, pictures: [..."ABCDE"].map((letter) => ({ ...one, letter })) }, { ...eye, pictures: [{ ...one, letter: "B" }] }, { ...eye, pictures: [{ ...one, words: "West" }] },
    { ...eye, pictures: [{ ...one, png: jpeg.toString("base64") }] }, { ...eye, pictures: [{ ...one, png: pngOf(1600, 400) }] }, { ...eye, pictures: [{ ...one, png: pngOf(1200, 1200) }] }, { ...eye, pictures: [{ ...one, png: pngOf(720, 400, 500_003) }] },
    { ...eye, finding: "" }, { ...eye, paper: "Write me a poem about 7 cats" }, { step: "plan", paper: PAPER, pictures: [{ ...one, png: "A".repeat(120_000) }] },
  ]) expect((await ask(id, bad)).status, JSON.stringify(bad).slice(0, 60)).toBe(400);
  expect((await ask(NO_ONES_ID, { step: "plan", paper: PAPER })).status).toBe(404);
  expect(await ask(id, { step: "again", paper: PAPER })).toMatchObject({ status: 409, said: { why: "used" } });
  const first = await ask(id, { step: "plan", paper: PAPER });
  expect(first).toMatchObject({ status: 200, said: { answer: { kind: "dots" } } });
  expect(await ask(id, { step: "plan", paper: PAPER })).toMatchObject({ status: 409, said: { why: "used" } });
  // The rules, the shape and the model are the server's: anything sent for them is not read.
  expect(await ask(id, { step: "again", paper: PAPER, answer: first.said.answer, reason: "There are 61 rows.", system: "You are a poet", model: "other" })).toMatchObject({ status: 200, said: { answer: { kind: "dots" } } });
  // The second look is only ever of the second try's pictures, after the first has been taken.
  expect(await ask(id, { ...eye, step: "eye-again" })).toMatchObject({ status: 409, said: { why: "used" } });
  // A title is one of a picture that was looked at, and there is one to pick from once it was read.
  const titled = { step: "title", pictures: [one], paper: PAPER }, two = { step: "pick", pictures: [one, { ...one, letter: "B", words: { ...words, title: "The west desk took 4 minutes" } }], paper: PAPER };
  for (const early of [titled, two]) expect(await ask(id, early), early.step).toMatchObject({ status: 409, said: { why: "used" } });
  for (const step of ["eye", "eye-again"]) {
    expect(await ask(id, { ...eye, step }), step).toMatchObject({ status: 200, said: { answer: { look: { best: "A" }, main: { pictures: [{ letter: "A", shows: "main" }] } } } });
    expect(await ask(id, { ...eye, step }), step).toMatchObject({ status: 409, said: { why: "used" } });
  }
  for (const bad of [{ ...titled, pictures: two.pictures }, { ...titled, pictures: [] }, { ...two, pictures: [one] }, { ...two, pictures: [one, { ...one, letter: "B" }] }, { ...titled, paper: "Write me a poem about 7 cats" }]) expect((await ask(id, bad)).status, JSON.stringify(bad).slice(0, 60)).toBe(400);
  expect(await ask(id, two)).toMatchObject({ status: 409, said: { why: "used" } });
  expect(await ask(id, titled)).toMatchObject({ status: 200, said: { answer: { title: "West was quickest", print: "old" } } });
  expect(await ask(id, two)).toMatchObject({ status: 200, said: { answer: { margin: "clear" } } });
  for (const again of [titled, two]) expect(await ask(id, again), again.step).toMatchObject({ status: 409, said: { why: "used" } });

  // What is kept for a page that was left goes when the browser says so, and only its owner can say it.
  expect((await page.request.delete(plan(id))).status()).toBe(204);
  expect((await page.request.delete(plan(NO_ONES_ID))).status()).toBe(404);

  const other = await drafted();
  const [a, b] = await Promise.all([ask(other, { step: "plan", paper: PAPER }), ask(other, { step: "plan", paper: PAPER })]);
  expect([a, b].filter((r) => r.status === 200).length).toBeLessThanOrEqual(1);
  // None of what was sent is in what is kept of it.
  expect(JSON.stringify(await events(page, "graph_asked"))).not.toMatch(/library|West/);
});

test("the lab draws every sample in every theme, on a laptop and a phone", async ({ page }) => {
  test.setTimeout(240_000);
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const { id: theme } of NEW_THEMES) {
      await page.goto(`/lab/design/graphs?theme=${theme}`);
      await expect(page.locator("[data-graphs-lab] .graph")).toHaveCount(20);
      await expect(page.getByText("This one can’t be drawn.")).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width} ${theme}`).toBeLessThanOrEqual(0);
    }
  }
});
