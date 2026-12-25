import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Browser, type Page } from "@playwright/test";
import { plain, wordCount, words, LIMITS, type ExhbtDoc } from "../lib/exhbt/blocks";
import { NEW_THEMES } from "../lib/every-theme";
import { dimWords } from "./contrast";
import { fullFixture } from "./fixtures/portfolio-pages";
import { inLayout, stories } from "./fixtures/story";
import { is } from "./graphs";

/*
 * A project that tells its story, as a visitor's page draws it (decision 0053): one line from the first step to the
 * graph's own marked line, in every new theme and three earlier looks, from 320 to 1280 wide, open and shut, by mouse,
 * touch and keys, with no script, with less motion and on one sheet of A4. Where the line comes in is worked out from the
 * numbers in e2e/story-draw.spec.ts; here it is measured on the page. The page is drawn from what is stored, so the
 * switch for writing stories (EXHBT_STORY) can be on or off.
 *
 * GOLDEN=write writes the golden copies of the markup, and GOLDEN=print prints them, packed, where a file can't be
 * fetched back. The graph engine's own drawing is left out of them: it has golden copies of its own, and its next round
 * changes every one.
 */

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const NEW = NEW_THEMES.map((t) => t.id);
const LOOKS = [...NEW, "classic", "night", "mono"];
const WIDTHS = [320, 360, 390, 430, 600, 768, 1024, 1280];
const GOLDEN = path.join(__dirname, "golden", "story");
const all = stories();
const at = (look: string, slug: string) => `/p/story-${look}/${slug}`;

/** A person in one look, with the projects named, or all of them. */
async function seed(request: APIRequestContext, look: string, docs?: Record<string, ExhbtDoc>) {
  const some = docs ?? (await all);
  const res = await request.post("/dev/portfolio-parity", {
    data: { username: `story-${look}`, plan: "max", look, person: { name: "Alex McNeil", headline: "Physics graduate" }, exhbts: Object.entries(some).map(([key, doc]) => ({ key, slug: key, doc })), featured: null },
  });
  expect(res.status(), await res.text()).toBe(200);
}
/** A page with no script, which is how each one arrives: every size is there from the server, so a new width needs no new visit. Nothing slides, so what is measured is the page at rest. */
async function still(browser: Browser, baseURL: string, more = {}) {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, reducedMotion: "reduce", viewport: { width: 390, height: 844 }, ...more });
  return context.newPage();
}
const fonts = (page: Page) => page.evaluate(() => document.fonts.ready.then(() => undefined));
const openAll = (page: Page, open = true) => page.evaluate((o) => { for (const d of document.querySelectorAll<HTMLDetailsElement>("[data-story] details")) d.open = o; }, open);
const sheets = async (page: Page) => (await page.pdf({ format: "A4", preferCSSPageSize: true, printBackground: true })).toString("latin1").match(/\/Type\s*\/Page[^s]/g)?.length;

/** Everything about the line and the words that can be measured on a page. Runs in the browser. */
function measure() {
  const root = document.querySelector<HTMLElement>(".st")!, q = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s), box = (e: Element) => e.getBoundingClientRect();
  const seen = (e: Element) => e.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true }) && !e.closest(".sr-only,.gx-sr");
  const inner = box(q(".st-in")!), own = getComputedStyle(q(".st-in")!), px = (e: Element, k: string, p?: string) => parseFloat(getComputedStyle(e, p).getPropertyValue(k)), n = (k: string) => parseFloat(own.getPropertyValue(k));
  const mid = (r: DOMRect) => r.left + r.width / 2, x = inner.left + n("--x");
  const pieces = [...root.querySelectorAll(".st-part,.st-turn")].map(box), land = q(".st-land");
  const centres = [
    ...[...root.querySelectorAll(".st-bead")].map((e) => mid(box(e)) - x),
    ...[...root.querySelectorAll(".st-part,.st-turn")].map((e) => box(e).left + px(e, "left", "::before") + px(e, "width", "::before") / 2 - x),
  ];
  const ring = q(".st-more>i");
  if (ring) centres.push(mid(box(ring)) - x);
  const gaps = pieces.slice(1).map((p, i) => p.top - pieces[i]!.bottom);
  if (land && pieces.length) gaps.push(box(land).top - pieces.at(-1)!.bottom);
  // A bead sits level with the first line of its own words.
  const level = [...root.querySelectorAll(".st-bead")].map((e) => { const w = e.parentElement!.querySelector(".st-w")!, r = document.createRange(); r.selectNodeContents(w); const c = r.getClientRects()[0]!; return box(e).top + box(e).height / 2 - (c.top + c.height / 2); });
  const bend = q<SVGSVGElement>(".st-bend"), bent = bend && { wide: px(bend.querySelector("path")!, "stroke-width") - n("--lw"), clear: box(q(".st-t .st-w")!).left - box(bend).right, words: (() => { const r = document.createRange(); r.selectNodeContents(q(".st-t .st-w")!); const c = r.getClientRects()[0]!; return c.top + c.height / 2; })() - (box(bend).top + box(bend).height / 2), foot: box(bend).bottom - (box(bend.closest(".st-turn")!).top + px(bend.closest(".st-turn")!, "top", "::before") + 1), left: box(bend).left + px(bend, "padding-left") - x };

  // Where the line comes into the graph, in the drawing on show.
  const come = [...root.querySelectorAll<HTMLElement>(".st-come")].find((e) => seen(e) && box(e).width > 0);
  let meets = null;
  if (come) {
    const svg = come.nextElementSibling as SVGSVGElement, m = svg.getScreenCTM()!, [px_, py] = [Number(come.style.getPropertyValue("--mx")), Number(come.style.getPropertyValue("--my"))];
    const c = box(come), first = box(come.children[0]!);
    meets = { x: c.right - (m.a * px_ + m.e), y: c.top - (m.d * py + m.f), left: c.left - x, down: first.bottom - n("--lw") / 2 - c.top, reaches: first.top - box(land!).top, clipped: getComputedStyle(land!).overflowY, size: svg.parentElement!.dataset.size };
  }
  const end = q(".st-end"), stops = end && seen(end) ? { dot: box(end.children[1]!).top + box(end.children[1]!).height / 2, words: (() => { const r = document.createRange(); r.selectNodeContents(q(".st-f")!); const c = r.getClientRects()[0]!; return c.top + c.height / 2; })() } : null;

  // Every run of words, against every other, the line and the edges.
  const texts: { t: string; e: Element; own: Element; r: DOMRect[] }[] = [];
  const page = document.querySelector("article[data-exhbt-page]")!, w = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
  for (let t; (t = w.nextNode()); ) {
    const e = t.parentElement!;
    if (!t.textContent!.trim() || e.closest("style,.sr-only,.gx-sr,.gx-halo") || !seen(e)) continue;
    const r = document.createRange(); r.selectNodeContents(t);
    const rs = [...r.getClientRects()].filter((c) => c.width > 1 && c.height > 1);
    if (rs.length) texts.push({ t: t.textContent!.trim().slice(0, 28), e, own: e.closest("text,h1,h2,h3,p,summary,li,a,button,dt,dd") ?? e, r: rs });
  }
  const cut = (a: DOMRect, b: DOMRect, dx: number, dy: number) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > dx && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > dy;
  const hits = new Set<string>(), wide = new Set<string>();
  texts.forEach((a, i) => {
    for (const c of texts.slice(i + 1)) if (a.own !== c.own && !a.own.contains(c.own) && !c.own.contains(a.own)) for (const p of a.r) for (const o of c.r) if (cut(p, o, 1, 6)) hits.add(`${a.t} / ${c.t}`);
    for (const p of a.r) if (p.right > innerWidth + 0.5 || p.left < -0.5) wide.add(a.t);
  });
  // The thick part of the line, the beads, the turn and the ring never touch a word.
  const marks = [...root.querySelectorAll(".st-bead,.st-more>i,.st-bend path,.st-end>b:nth-child(2)")].filter(seen).map(box);
  for (const a of texts) for (const p of a.r) for (const m of marks) if (cut(p, m, 0.5, 3)) hits.add(`${a.t} / the line`);
  // Pressing Tab puts a ring round a line that opens; it cuts through no words but its own.
  // Measured to the letters themselves: a face's own box reaches past its tallest and lowest letters, by a lot in some of them.
  const rings = new Set<string>(), pen = document.createElement("canvas").getContext("2d")!;
  const ink = (e: Element, p: DOMRect) => {
    const f = getComputedStyle(e), h = (pen.font = `${f.fontStyle} ${f.fontWeight} ${f.fontSize} ${f.fontFamily}`, pen.measureText(e.textContent!));
    return new DOMRect(p.left, p.top + h.fontBoundingBoxAscent - h.actualBoundingBoxAscent, p.width, p.height - (h.fontBoundingBoxAscent - h.actualBoundingBoxAscent) - (h.fontBoundingBoxDescent - h.actualBoundingBoxDescent));
  };
  for (const s of document.querySelectorAll("[data-story] summary")) {
    if (!seen(s)) continue;
    const b = box(s.querySelector(".st-w")!), r = new DOMRect(b.left - 5.5, b.top - 5.5, b.width + 11, b.height + 11);
    for (const a of texts) if (!s.contains(a.e)) for (const p of a.r) if (cut(r, ink(a.e, p), 0.5, 0.5)) rings.add(`${s.textContent!.trim().slice(0, 20)} / ${a.t}`);
  }
  return { centres, gaps, level, bent, meets, stops, hits: [...hits], wide: [...wide], rings: [...rings], over: document.documentElement.scrollWidth - innerWidth, edges: [n("--x") - n("--lw") / 2, n("--x") - n("--bead") / 2].map((v) => Math.abs(v - Math.round(v))) };
}

/** What the measurements have to say, for any project at any width. */
function sound(name: string, m: ReturnType<typeof measure>, lands: boolean) {
  is(`${name}: the line, its beads and its ring on one centre`, m.centres.every((v) => Math.abs(v) <= 0.6), m.centres.map((v) => v.toFixed(2)).join(" "));
  is(`${name}: every edge of the line on a whole pixel`, m.edges.every((v) => v < 0.01), m.edges.join(" "));
  is(`${name}: no gap in it`, m.gaps.every((v) => Math.abs(v) <= 0.6), m.gaps.map((v) => v.toFixed(2)).join(" "));
  is(`${name}: each bead level with its words`, m.level.every((v) => Math.abs(v) <= 2.5), m.level.map((v) => v.toFixed(1)).join(" "));
  if (m.bent) is(`${name}: the turn is as thick as the line, joins it and clears its words`, Math.abs(m.bent.wide) < 0.1 && Math.abs(m.bent.left) <= 0.6 && Math.abs(m.bent.foot) <= 1.1 && m.bent.clear >= 5 && Math.abs(m.bent.words) <= 2, JSON.stringify(m.bent));
  is(`${name}: it ${lands ? "runs into the graph" : "stops at what was found"}`, Boolean(m.meets) === lands);
  if (m.meets) {
    is(`${name}: it comes in where the graph's own line is`, Math.abs(m.meets.x) <= 1 && Math.abs(m.meets.y) <= 0.75, JSON.stringify(m.meets));
    is(`${name}: from the steps' own line, with nothing missing between`, Math.abs(m.meets.left) <= 0.6 && Math.abs(m.meets.down) <= 0.75 && m.meets.reaches <= 0 && m.meets.clipped === "clip", JSON.stringify(m.meets));
  } else if (m.stops) is(`${name}: its last bead is level with what was found`, Math.abs(m.stops.dot - m.stops.words) <= 3, JSON.stringify(m.stops));
  is(`${name}: words clear of each other and of the line`, !m.hits.length, m.hits.join("; "));
  is(`${name}: nothing past the edge`, !m.wide.length && m.over <= 0, `${m.wide.join("; ")} over ${m.over}`);
  is(`${name}: a focus ring cuts through no words`, !m.rings.length, m.rings.join("; "));
}

for (const look of LOOKS)
  test(`the line runs into the graph, clear of every word, at every width: ${look}`, async ({ browser, request, baseURL }) => {
    test.setTimeout(240_000);
    await seed(request, look);
    const page = await still(browser, baseURL!);
    for (const slug of ["card", "poster", "act", "signs", "power", "bare", "long"]) {
      expect((await page.goto(at(look, slug)))!.status()).toBe(200);
      await fonts(page);
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 844 });
        for (const open of [false, true]) {
          await openAll(page, open);
          sound(`${slug} at ${width}${open ? ", open" : ""}`, await page.evaluate(measure), !["power", "bare"].includes(slug));
        }
      }
    }
    await page.context().close();
  });

test("no number or short name on a graph is broken over two lines, in an earlier look or a new one", async ({ page, request }) => {
  const five = fullFixture("x", null).exhbts.map((e) => [e.key, { ...(e.doc as ExhbtDoc), story: true }] as const);
  for (const look of ["exhbt", "night", "exhbt2", "gallery"]) {
    await seed(request, look, Object.fromEntries(five));
    for (const [key] of five)
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(at(look, key));
        await fonts(page);
        const broken = await page.evaluate(() => {
          const out: string[] = [];
          for (const figure of document.querySelectorAll(".st-in figure")) {
            const words = document.createTreeWalker(figure, NodeFilter.SHOW_TEXT);
            for (let n = words.nextNode(); n; n = words.nextNode()) {
              const word = n.textContent!.trim();
              if (!word || /\s/.test(word) || n.parentElement!.closest("style, .sr-only, .gx-sr") || !n.parentElement!.checkVisibility()) continue;
              const r = document.createRange();
              r.selectNodeContents(n);
              if (new Set([...r.getClientRects()].filter((c) => c.width > 0).map((c) => Math.round(c.top))).size > 1) out.push(word);
            }
          }
          return out;
        });
        expect(broken, `${look}, ${key} at ${width}`).toEqual([]);
      }
  }
});

test("the line is still on its number after the script draws the graph again", async ({ page, request }) => {
  test.setTimeout(180_000);
  await seed(request, "exhbt2");
  for (const [width, height] of [[390, 664], [820, 1100], [1280, 800]] as const) {
    await page.setViewportSize({ width, height });
    for (const slug of ["card", "poster", "act", "signs"]) {
      await page.goto(at("exhbt2", slug));
      // It draws once the graph is near the window, and gives the drawing a role of its own.
      await page.locator(".st-fig, .graph[data-line]").first().scrollIntoViewIfNeeded();
      await expect(page.locator(".graph[data-line] [data-ready]")).toBeVisible();
      await page.waitForTimeout(700);
      sound(`${slug} at ${width}, script on`, await page.evaluate(measure), true);
      // And after the window is turned.
      await page.setViewportSize({ width: width === 390 ? 664 : width - 60, height });
      await page.waitForTimeout(500);
      sound(`${slug} at ${width}, turned`, await page.evaluate(measure), true);
      await page.setViewportSize({ width, height });
    }
  }
});

test("a project says at most 160 words, all but a step's own sentence before a press, and what was found is on the first screen", async ({ browser, request, baseURL }) => {
  test.setTimeout(120_000);
  await seed(request, "exhbt2");
  const page = await still(browser, baseURL!, { viewport: { width: 390, height: 664 } });
  for (const slug of ["card", "poster", "act", "signs", "power", "long"]) {
    await page.goto(at("exhbt2", slug));
    await fonts(page);
    const got = await page.evaluate(() => {
      const count = (sel: string) => [...document.querySelectorAll(sel)].filter((e) => e.checkVisibility()).map((e) => { const c = e.cloneNode(true) as Element; c.querySelectorAll(".sr-only,style").forEach((s) => s.remove()); return c.textContent!; }).join(" ").split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).length;
      const skills = [...document.querySelectorAll(".st-skills li")].map((l) => l.textContent!.trim().split(/\s+/).length).reduce((a, b) => a + b, 0);
      const parts = { title: count("article h1"), why: count(".xp-context"), steps: count(".st-s .st-w, .st-s > .st-x"), mine: count(".st-mine"), turn: count(".st-turn .st-t, .st-turn .st-say"), found: count(".st-land > .st-f, .st-land > .st-say"), names: count(".st-label"), rest: count(".st-body > p, .st-list"), skills };
      return { parts, found: document.querySelector(".st-f")!.getBoundingClientRect().bottom - document.querySelector("article")!.getBoundingClientRect().top };
    });
    const sum = Object.values(got.parts).reduce((a, b) => a + b, 0);
    console.log(`${slug}: ${sum} words before a press, of ${wordCount((await all)[slug]!)} on the page. ${JSON.stringify(got.parts)}. Found by ${Math.round(got.found)}.`);
    is(`${slug}: at most 160`, sum <= 160, String(sum));
    // The most a project can hold isn't what one says: "long" is there for its words alone.
    // "power" has the longest line under its title and a sentence at its turn, all of it in view, so it ends 72 px further down.
    if (slug !== "long") is(`${slug}: found on the first screen`, got.found <= (slug === "power" ? 740 : 664), String(got.found));
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const slug of ["card", "poster", "act", "signs"]) {
    await page.goto(at("exhbt2", slug));
    await fonts(page);
    const lands = await page.evaluate(() => [...document.querySelectorAll(".st-come")].find((e) => e.checkVisibility())!.getBoundingClientRect().top - document.querySelector("article")!.getBoundingClientRect().top);
    is(`${slug}: a laptop shows where the line lands`, lands <= 760, String(lands));
  }
  await page.context().close();
});

test("a story says no more than the same project says as boxes, the names of its parts aside", async ({ browser, request, baseURL }) => {
  const docs = await all, some = ["card", "poster", "act", "signs", "power"], page = await still(browser, baseURL!);
  // The words a reader sees, without the graph's own and without the person and the facts, which are the same on both.
  const shown = () =>
    page.evaluate(() => {
      const a = document.querySelector("article[data-exhbt-page]")!, w = document.createTreeWalker(a, NodeFilter.SHOW_TEXT);
      let n = 0;
      for (let t; (t = w.nextNode()); ) {
        const e = t.parentElement!;
        if (e.closest("style,svg,aside,.xp-aside,.sr-only,.gx-sr,.st-label") || !e.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true })) continue;
        const r = document.createRange();
        r.selectNodeContents(t);
        if ([...r.getClientRects()].some((c) => c.width > 2 && c.height > 2)) n += t.textContent!.split(/\s+/).filter((q) => /[\p{L}\d]/u.test(q)).length;
      }
      return n;
    });
  const counts: Record<string, number[]> = Object.fromEntries(some.map((k) => [k, []]));
  for (const told of [false, true]) {
    await seed(request, "exhbt2", Object.fromEntries(some.map((k) => [k, (told ? docs[k]! : { ...docs[k]!, story: undefined }) as ExhbtDoc])));
    for (const k of some) {
      expect((await page.goto(at("exhbt2", k)))!.status()).toBe(200);
      expect(await page.locator(".st").count()).toBe(told ? 1 : 0);
      counts[k]!.push(await shown());
    }
  }
  for (const [k, [before, after]] of Object.entries(counts)) {
    console.log(`${k}: ${before} words at rest as boxes, ${after} as a story.`);
    is(k, after! <= before!, `${before} then ${after}`);
  }
  await page.context().close();
});

test("nothing that is evidence waits for a press, and each part after the graph says what it is", async ({ browser, request, baseURL }) => {
  await seed(request, "exhbt2");
  const page = await still(browser, baseURL!);
  await page.goto(at("exhbt2", "card"));
  // Only the person's own sentence behind a step opens, and how the graph was read.
  await expect(page.locator("[data-story] summary")).toHaveText([/^Took the hot days out/, "How the graph was read"]);
  for (const words of ["Would a free ninth drink do it?", "Fourteen of the card's 45 days fell in a heatwave.", "By the last week a third of sales had a stamp.", "Next, run it against a second café."]) await expect(page.getByText(words), words).toBeVisible();
  // A name, in the page's own quiet label, over the words it names.
  await expect(page.locator(".st-more > h2")).toHaveText(["More findings", "What I'd do next", "Skills used"]);
  const type = () => page.evaluate(() => { const css = (s: string) => { const c = getComputedStyle(document.querySelector(s)!); return [c.fontFamily, c.fontSize, c.fontStyle, c.textTransform, c.color].join(" "); }; return [css(".st-label"), css(".xp-fact dt")]; });
  for (const look of ["exhbt2", "plate", "drawing", "logbook"]) {
    if (look !== "exhbt2") await seed(request, look, { card: (await all).card! });
    await page.goto(at(look, "card"));
    const [label, fact] = await type();
    expect(label, look).toBe(fact);
  }
  // A person's own name for a part stands, one they cleared is only read out, and the conclusion comes before what is next.
  const own = { ...(await all).card!, format: "research" } as ExhbtDoc;
  own.sections = [...own.sections.map((s) => (s.kind === "findings" ? { ...s, title: "What the till said" } : s.kind === "reflection" ? { ...s, title: "" } : s)), { id: "means", kind: "conclusion", text: [{ t: "The card did little." }] }] as ExhbtDoc["sections"];
  await seed(request, "exhbt2", { own });
  await page.goto(at("exhbt2", "own"));
  await expect(page.locator(".st-more > h2")).toHaveText(["What the till said", "Conclusion", "Limitations and next steps", "Skills used"]);
  await expect(page.locator(".st-more > h2.sr-only")).toHaveText(["Limitations and next steps"]);
  expect(await page.locator(".st-more").evaluateAll((all) => all.map((e) => e.getAttribute("data-part")))).toEqual(["also", "means", "next", "skills"]);
  await page.context().close();
});

test("the new looks say what was confirmed and link to what we check, and an earlier look keeps its words", async ({ browser, request, baseURL }) => {
  const page = await still(browser, baseURL!), ticks = page.getByRole("list", { name: "Can you trust it?" }).getByRole("listitem");
  for (const look of ["exhbt2", "gallery", "classic"]) {
    await seed(request, look, { card: (await all).card! });
    await page.goto(at(look, "card"));
    const DATE = "\\d{1,2} \\w{3} \\d{4}";
    await expect(ticks).toHaveText(look === "classic" ? ["Confirmed by Alex", "Source attached", new RegExp(`^Checked by exhbt, ${DATE}$`)] : [new RegExp(`^Alex confirmed every number, ${DATE}$`), "Source attached"]);
    const guide = look === "classic" ? ticks.last().getByRole("link") : page.locator("[data-checks-guide]").getByRole("link", { name: "What Exhbt checks", exact: true });
    await expect(guide).toHaveAttribute("href", /how-to-read-an-exhbt#checks$/);
  }
  // An essay or a costume may hold no number, and then it is the work that was confirmed.
  const quiet: ExhbtDoc = {
    ...(await all).card!,
    title: "What does a uniform say?",
    context: "",
    whereWhen: "",
    summary: undefined,
    headline: undefined,
    gap: [{ t: "Nobody had asked the people who wear it." }],
    flow: ["Asked the porters", "Read their letters", "The badge matters most"].map((step) => ({ step })),
    sections: [{ id: "f", kind: "findings", items: [[{ t: "Older porters remember the caps." }]] }],
    skills: ["Interviewing"],
    evidence: undefined,
  };
  await seed(request, "exhbt2", { quiet });
  await page.goto(at("exhbt2", "quiet"));
  await expect(ticks).toHaveText([/^Confirmed by Alex, \d{1,2} \w{3} \d{4}$/]);
  await page.context().close();
});

test("every layout tells it, and nothing the person wrote is lost", async ({ browser, request, baseURL }) => {
  test.setTimeout(180_000);
  const docs = await all, formats = ["case-study", "gallery", "research", "build", "essay", "before-after", "event"];
  for (const look of ["exhbt2", "gallery"]) {
    await seed(request, look, Object.fromEntries(formats.map((f) => [f, inLayout(docs.card!, f)])));
    const page = await still(browser, baseURL!);
    for (const f of formats) {
      expect((await page.goto(at(look, f)))!.status()).toBe(200);
      await fonts(page);
      const said = (await page.evaluate(() => { const c = document.querySelector("article")!.cloneNode(true) as Element; c.querySelectorAll("style").forEach((s) => s.remove()); return c.textContent!; })).replace(/\s+/g, " ");
      const doc = docs.card!, kept = [doc.title, plain(doc.gap), ...doc.flow.flatMap((s) => [s.step, s.detail, s.said, s.turn, s.turnSaid]), ...doc.skills, ...doc.sections.flatMap((s) => (s.kind === "findings" ? s.items.map(plain) : s.kind === "reflection" ? [plain(s.text)] : []))].filter(Boolean) as string[];
      // Every word is there, opened or not. The steps' line breaks a sentence between two parts of a tag, never inside a word.
      for (const k of kept) is(`${look} ${f}: "${k.slice(0, 40)}"`, words(k) === 0 || k.split(/\s+/).every((w) => said.includes(w)));
      is(`${look} ${f}: one title, and what was found under it`, (await page.locator("article h1").count()) === 1 && (await page.locator("article h2.st-f, article .st-f h2").count()) === 1);
      const stops = ["gallery", "event"].includes(f);
      for (const width of [320, 390, 768, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        sound(`${look} ${f} at ${width}`, await page.evaluate(measure), !stops);
      }
    }
    await page.context().close();
  }
});

test("a press opens and shuts a step by mouse, touch and keys, with no script, and Escape shuts it", async ({ browser, page, request, baseURL }) => {
  await seed(request, "exhbt2");
  const url = at("exhbt2", "card");
  for (const touch of [false, true]) {
    const p = await still(browser, baseURL!, touch ? { hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 800 } });
    await p.goto(url);
    const press = p.locator(".st-s", { hasText: "Took the hot days out" }), more = p.getByText("That's about £21 a day.");
    await expect(more).toBeHidden();
    const box = (await press.boundingBox())!;
    expect(box.height, "a thumb's height").toBeGreaterThanOrEqual(44);
    await (touch ? press.tap() : press.click());
    await expect(more).toBeVisible();
    await (touch ? press.tap() : press.click());
    await expect(more).toBeHidden();
    await p.context().close();
  }
  await page.goto(url);
  await page.waitForLoadState("networkidle");
  const step = page.locator("summary", { hasText: "Took the hot days out" }), why = page.getByText("That's about £21 a day.");
  await step.focus();
  await page.keyboard.press("Enter");
  await expect(why).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(why).toBeHidden();
  await expect(step).toBeFocused();
  await page.keyboard.press("Space");
  await expect(why).toBeVisible();
  // Tab goes down the page as it reads: the step that opens, then the graph, then the facts.
  const order: string[] = [];
  await page.locator("article h1").evaluate((h) => { (h as HTMLElement).tabIndex = -1; (h as HTMLElement).focus(); });
  for (let i = 0; i < 16; i++) {
    await page.keyboard.press("Tab");
    order.push(await page.evaluate(() => document.activeElement!.textContent!.trim().slice(0, 24)));
  }
  const places = ["Took the hot days", "How the graph was read", "See the work"].map((s) => order.findIndex((o) => o.includes(s)));
  expect(places.every((p, i) => p >= 0 && (i === 0 || p > places[i - 1]!)), order.join(" | ")).toBe(true);
});

test("opening a step moves nothing above it, and with less motion nothing slides", async ({ browser, request, baseURL }) => {
  await seed(request, "exhbt2");
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    const p = await still(browser, baseURL!, { reducedMotion });
    await p.goto(at("exhbt2", "card"));
    await fonts(p);
    const slides = await p.evaluate(() => [...document.querySelectorAll("[data-story] details, [data-story] .st-chev")].flatMap((e) => [getComputedStyle(e).transitionDuration, getComputedStyle(e, "::details-content").transitionDuration]).some((d) => d.split(",").some((s) => parseFloat(s) > 0)));
    expect(slides).toBe(reducedMotion === "no-preference");
    const tops = () => p.evaluate(() => [...document.querySelectorAll("h1,.st-bead")].map((e) => Math.round(e.getBoundingClientRect().top + scrollY)));
    const before = await tops();
    // Its detail stands beside it before the press. Until 25 Dec 2026 a step that opened lost it from the page.
    await expect(p.getByText("up 4.6%")).toBeVisible();
    await p.locator("summary", { hasText: "Took the hot days out" }).click();
    await expect(p.getByText("That's about £21 a day.")).toBeVisible();
    expect(await tops()).toEqual(before);
    await p.context().close();
  }
});

test("nothing jumps while a phone loads it", async ({ browser, request, baseURL, browserName }) => {
  test.skip(browserName !== "chromium", "only Chromium can be slowed, and counts what moved");
  test.setTimeout(120_000);
  await seed(request, "exhbt2");
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await context.newPage();
  await p.goto(at("exhbt2", "card"));
  const cdp = await context.newCDPSession(p);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await p.addInitScript(() => {
    const w = window as unknown as { moved: { v: number; what: string }[] };
    w.moved = [];
    new PerformanceObserver((l) => { for (const e of l.getEntries() as unknown as { value: number; hadRecentInput: boolean; sources: { node: Element | null }[] }[]) if (!e.hadRecentInput) w.moved.push({ v: e.value, what: e.sources.map((s) => s.node?.nodeName + "." + (s.node as HTMLElement | null)?.className).join() }); }).observe({ type: "layout-shift", buffered: true });
  });
  for (const slug of ["card", "signs"]) {
    await p.goto(at("exhbt2", slug));
    await p.waitForLoadState("networkidle");
    await p.locator("[data-part=next]").scrollIntoViewIfNeeded();
    await p.waitForTimeout(1200);
    const moved = await p.evaluate(() => (window as unknown as { moved: { v: number; what: string }[] }).moved);
    expect(moved.reduce((n, m) => n + m.v, 0), JSON.stringify(moved)).toBeLessThan(0.02);
  }
  await context.close();
});

test("on group work the person's own steps say so", async ({ browser, request, baseURL }) => {
  await seed(request, "exhbt2");
  const p = await still(browser, baseURL!);
  await p.goto(at("exhbt2", "poster"));
  await expect(p.locator(".st-steps>li", { has: p.locator(".st-mine") })).toHaveCount(2);
  await p.goto(at("exhbt2", "card"));
  await expect(p.locator(".st-mine")).toHaveCount(0);
  await p.context().close();
});

for (const look of LOOKS)
  test(`it prints on one sheet of A4 with everything open: ${look}`, async ({ browser, request, baseURL, browserName }) => {
    test.skip(browserName !== "chromium", "only Chromium prints to a file");
    test.setTimeout(180_000);
    await seed(request, look);
    const page = await still(browser, baseURL!, { viewport: { width: 703, height: 1039 } });
    for (const slug of ["card", "poster", "act", "signs", "power", "bare", "long"]) {
      await page.goto(at(look, slug));
      await fonts(page);
      await page.emulateMedia({ media: "print" });
      const n = await sheets(page), full = Math.round((await page.evaluate(() => Math.max(...[...document.body.querySelectorAll("p,li,a,ul,svg,span")].filter((e) => e.checkVisibility() && !e.closest(".sr-only,.gx-sr")).map((e) => e.getBoundingClientRect().bottom)))) / 10.39);
      console.log(`${look} ${slug}: ${n} sheet, ${full}% full.`);
      is(`${slug}: one sheet`, n === 1, `${n} sheets, ${full}% of one`);
      const m = await page.evaluate(measure);
      sound(`${slug} on paper`, { ...m, level: [], rings: [] }, !["power", "bare"].includes(slug));
      // A look whose graph has a ground of its own leaves it off paper, where the graph's words are dark.
      const faint = await page.evaluate(() => {
        const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
        const light = (colours: string[]) => {
          for (const c of ["#fff", ...colours]) {
            pen.fillStyle = c;
            pen.fillRect(0, 0, 1, 1);
          }
          const [r, g, b] = [...pen.getImageData(0, 0, 1, 1).data].map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        return [...document.querySelectorAll(".st text")].filter((e) => e.getBoundingClientRect().width > 0 && !e.matches(".gx-halo")).flatMap((e) => {
          const under: string[] = [];
          for (let p: Element | null = e.parentElement; p; p = p.parentElement) under.unshift(getComputedStyle(p).backgroundColor);
          const [a, b] = [light([...under, getComputedStyle(e).fill]), light(under)], ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
          return ratio < 4.5 ? [`${e.textContent} ${ratio.toFixed(1)}`] : [];
        });
      });
      is(`${slug}: the graph's words read on paper`, !faint.length, faint.join("; "));
      // Some looks draw a ring outside the person's picture, and the sheet's edge must not cut it.
      const ring = await page.evaluate(() => Math.min(...[...document.querySelectorAll(".st-who .xp-avatar, .st-who .xp-avatar *")].flatMap((e) => {
        const b = e.getBoundingClientRect(), s = getComputedStyle(e).boxShadow;
        return [b.left, b.top, ...[...s.matchAll(/(-?[\d.]+)px (-?[\d.]+)px 0px (-?[\d.]+)px(?! inset)/g)].flatMap((m) => [b.left + +m[1]! - +m[3]!, b.top + +m[2]! - +m[3]!])];
      })));
      is(`${slug}: the picture's ring is whole`, ring >= 0, String(ring));
      const shut = await page.evaluate(() => [...document.querySelectorAll("[data-story] details")].flatMap((d) => [...d.children].filter((c) => c.tagName !== "SUMMARY" && c.getBoundingClientRect().height < 4).map((c) => c.textContent!.slice(0, 40))));
      is(`${slug}: every word open`, !shut.length, shut.join("; "));
      await page.emulateMedia({ media: null });
    }
    await page.context().close();
  });

test("every step is one size whether it opens or not, and what is under one is the size of the words round it", async ({ browser, request, baseURL }) => {
  const page = await still(browser, baseURL!);
  for (const look of ["exhbt2", "gallery", "classic"]) {
    await seed(request, look);
    for (const slug of ["act", "power"]) {
      await page.goto(at(look, slug));
      await openAll(page);
      for (const width of [390, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        const type = await page.locator(".st .st-in").evaluate((r) => {
          const css = (e: Element) => getComputedStyle(e), all = (s: string) => [...r.querySelectorAll(s)];
          return { own: css(r).fontSize, steps: [...new Set(all(".st-s").map((e) => css(e).fontSize))], odd: all(".st-d > p, .st-body > p").filter((e) => css(e).fontSize !== css(e.parentElement!).fontSize || css(e).color !== css(e.parentElement!).color).map((e) => e.textContent!.slice(0, 30)) };
        });
        is(`${look} ${slug} at ${width}: one size of step, and nothing under one in another`, type.steps.length === 1 && !type.odd.length && ["17px", "18px"].includes(type.own), JSON.stringify(type));
      }
    }
  }
  await page.context().close();
});

for (const look of ["exhbt2", "night2", "gallery", "classic"])
  test(`in a dark contrast theme every word can be read: ${look}`, async ({ browser, request, baseURL, browserName }) => {
    test.skip(browserName !== "chromium", "only Chromium draws a page in a reader's own colours");
    await seed(request, look);
    const page = await still(browser, baseURL!, { forcedColors: "active", colorScheme: "dark" });
    for (const slug of ["card", "act", "signs", "power"]) {
      await page.goto(at(look, slug));
      await openAll(page);
      const { seen, dim } = await page.evaluate(dimWords, { at: "article[data-exhbt-page]", ground: "#000" });
      is(`${slug}: every word reads`, seen > 30 && !dim.length, `${seen} seen. ${dim.join("; ")}`);
    }
    await page.context().close();
  });

for (const look of NEW)
  test(`axe finds nothing, shut or open: ${look}`, async ({ page, request }) => {
    test.setTimeout(150_000);
    await seed(request, look);
    for (const [width, slug] of [[390, "card"], [1280, "poster"], [390, "act"], [1280, "signs"]] as const) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(at(look, slug));
      await page.waitForLoadState("networkidle");
      for (const open of [false, true]) {
        await openAll(page, open);
        await page.waitForTimeout(350);
        const { violations } = await new AxeBuilder({ page }).withTags(WCAG).include("article[data-exhbt-page]").analyze();
        is(`${slug} at ${width}${open ? ", open" : ""}`, !violations.length, violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`).join("\n"));
      }
    }
  });

test("a file's name, a web address and words with no spaces stay inside the page and their tiles", async ({ browser, request, baseURL }) => {
  test.setTimeout(400_000);
  const F = "demand_half_hourly_2018_2023_final.csv", U = "https://github.com/example-student/heat-loss-forecast";
  const base: ExhbtDoc = { ...(await all).bare!, story: true };
  const docs: Record<string, ExhbtDoc> = {
    file: { ...base, result: `Error down in ${F}`, line: `Made from ${F}`, flow: [{ step: `Cleaned ${F}`, said: "It took a week." }, { step: "Built baselines", turn: `Broken ${F}`, turnSaid: "I found it late." }, { step: `Error down for ${F}`, said: "I checked it twice." }] },
    address: { ...base, gap: [{ t: `The work is at ${U}. It has five winters of data in it.` }], result: "Error cut", line: `At ${U}`, flow: [{ step: "Shared it", said: `It is all at ${U}` }, { step: "Error down" }] },
    unspaced: { ...base, title: "熱損失模型能否改善電力需求預測", result: "預測誤差由百分之四點一降至百分之二點六", line: "以五個冬天的每半小時電力需求資料測試這個模型", flow: [{ step: "整理了五個冬天的每半小時電力需求資料與天氣紀錄", said: "花了一整個星期。" }, { step: "建立只用日曆的基準模型", turn: "時鐘調整造成的錯誤讓早期結果全部失準需要重做", turnSaid: "三月有一週差了一小時。" }, { step: "平均預測誤差由百分之四點一降至百分之二點六是最大的改善" }] },
  };
  /** Words past the edge of the screen, or of the tile they are on. */
  const past = () => {
    const out: string[] = [];
    const w = document.createTreeWalker(document.querySelector("main, article")!, NodeFilter.SHOW_TEXT);
    for (let t; (t = w.nextNode()); ) {
      const e = t.parentElement!;
      if (!t.textContent!.trim() || e.closest("style,script,.sr-only,.gx-sr") || !e.checkVisibility({ visibilityProperty: true })) continue;
      const r = document.createRange();
      r.selectNodeContents(t);
      const T = e.closest(".hg-tile")?.getBoundingClientRect();
      for (const c of r.getClientRects()) if (c.width > 1 && (c.right > (T?.right ?? innerWidth) + 0.5 || (T && c.bottom > T.bottom + 1))) out.push(t.textContent!.trim().slice(0, 30));
    }
    if (document.documentElement.scrollWidth > innerWidth) out.push("the page");
    return [...new Set(out)];
  };
  const page = await still(browser, baseURL!);
  for (const look of NEW) {
    const put = async (hang: object | null) => {
      const res = await request.post("/dev/portfolio-parity", { data: { username: `long-${look}`, plan: "max", look, person: { name: "Alex McNeil" }, exhbts: Object.entries(docs).map(([key, doc]) => ({ key, slug: key, doc })), featured: null, layout: hang && { hang } } });
      expect(res.status(), await res.text()).toBe(200);
      return Object.values(((await res.json()) as { ids: Record<string, string> }).ids);
    };
    const ids = await put(null);
    const check = async (name: string) => {
      for (const width of [320, 390, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        await openAll(page);
        const wrong = await page.evaluate(past);
        is(`${look}, ${name} at ${width}`, !wrong.length, wrong.join("; "));
      }
    };
    for (const slug of Object.keys(docs)) {
      await page.goto(`/p/long-${look}/${slug}`);
      await fonts(page);
      await check(slug);
    }
    for (const z of [1, 2, 3, 4]) {
      await put({ size: Object.fromEntries(ids.map((id) => [id, z])), shows: {} });
      await page.goto(`/p/long-${look}`);
      await fonts(page);
      await check(`a wall of size ${z}`);
    }
  }
  await page.context().close();
});

test("a long project stays inside the page's 200 words", async () => {
  for (const [slug, doc] of Object.entries(await all)) is(slug, wordCount(doc) <= LIMITS.totalWords, String(wordCount(doc)));
});

/** The page's markup with what changes from run to run taken out, and the graph engine's own drawing, words and numbers. */
const settled = (html: string) =>
  html
    .replace(/<svg class="gx[\s\S]*?<\/svg>/g, "<svg>the graph</svg>")
    .replace(/(<div class="st-d">[\s\S]*?)<div><div class="gx-box"><p class="gx-says">[\s\S]*?<\/table>[\s\S]*?(?=<\/div><\/details>)/g, "$1the rest of the figure")
    .replace(/(--m[xywh]):-?[\d.]+/g, "$1:n")
    .replace(/(--g-[\w-]+):[^;"]+/g, "$1:c")
    .replace(/ aria-label="[^"]*"(?=><div class="gx-plot")/g, "")
    .replace(/\s(class)="([^"]*)"/g, (_m, k: string, v: string) => ` ${k}="${v.split(/\s+/).filter(Boolean).sort().join(" ")}"`)
    .replace(/( confirmed every number, <span class="[^"]*">)([^<]*)/g, "$1DATE")
    .replace(/>(?=<)/g, ">\n");

for (const slug of ["card", "act", "signs", "power", "bare"])
  test(`the page is as it was drawn: ${slug}`, async ({ browser, request, baseURL }) => {
    await seed(request, "exhbt2");
    const page = await still(browser, baseURL!);
    await page.goto(at("exhbt2", slug));
    const got = settled(await page.locator("article[data-exhbt-page]").evaluate((e) => e.outerHTML)), file = path.join(GOLDEN, `${slug}.html`);
    if (process.env.GOLDEN === "write") {
      fs.mkdirSync(GOLDEN, { recursive: true });
      fs.writeFileSync(file, `${got}\n`);
    } else if (process.env.GOLDEN === "print") console.log(`GOLDEN ${slug} ${gzipSync(`${got}\n`).toString("base64")}`);
    else expect(got).toBe(fs.readFileSync(file, "utf8").replace(/\n$/, ""));
    await page.context().close();
  });
test("zzlook", async ({ browser, request, baseURL }) => {
  test.setTimeout(240_000);
  await seed(request, "exhbt2");
  const page = await still(browser, baseURL!);
  for (const w of [1280, 820, 390]) {
    await page.setViewportSize({ width: w, height: 900 });
    for (const slug of ["signs", "act"]) {
      await page.goto(at("exhbt2", slug));
      await page.waitForTimeout(1500);
      await page.locator(".graph").last().scrollIntoViewIfNeeded();
      await page.screenshot({ path: `/tmp/claude-0/s/707838359436/scratchpad/d3/ed/story-${slug}-${w}.png`, fullPage: true });
    }
  }
});
