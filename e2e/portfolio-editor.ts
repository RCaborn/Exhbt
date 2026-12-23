import { expect, type Locator, type Page } from "@playwright/test";
import type { BuilderState } from "../app/(app)/portfolio/steps";
import type { PortfolioFixture } from "./fixtures/portfolio-pages";

export * from "./editor-test";

/*
 * Everything the browser tests know about the one-page portfolio editor (decision 0031,
 * components/portfolio-editor/): how to get to it, how to find a field, how to type in one, how to wait
 * for a save, and how to measure the page box for box. Every portfolio spec imports from here, and takes
 * `test` from here too (e2e/editor-test.ts's, with what a run on Safari's engine needs).
 *
 * The switch is at "steps" for everyone (lib/portfolio-kind.ts), so each test opts its own browser in
 * with the development cookie (/dev/portfolio-kind), which a failed test cannot leave behind for the next.
 */

/** The editor's root, once it is up (the loading view has no data-ready). */
export const READY = '[data-editor="portfolio"][data-ready="true"]';
/** The page being edited, or the visitor's page: what `PortfolioHome` draws. */
export const HOME = "[data-portfolio-home]";

/* ------------------------------------------------------------------------------------------------
 * Getting to the editor
 * ---------------------------------------------------------------------------------------------- */

/** The fixture as a person of its own (a fresh address), so no two tests share a portfolio. */
export function fresh(fixture: PortfolioFixture, tag: string): PortfolioFixture {
  const name = `pe-${tag.replace(/[^a-z0-9]/gi, "").toLowerCase().slice(0, 14)}-${Math.random().toString(36).slice(2, 8)}`;
  return { ...structuredClone(fixture), username: name };
}

export type Seeded = { userId: string; username: string; url: string; ids: Record<string, string>; files: Record<string, string> };

/** Stores a whole portfolio exactly as given (POST /dev/portfolio-parity, brief A's): its person is the dev sign-in user for `<username>@example.com`. */
export async function seed(page: Page, fixture: PortfolioFixture): Promise<Seeded> {
  const res = await page.request.post("/dev/portfolio-parity", { data: fixture });
  expect(res.status(), await res.text()).toBe(200);
  return res.json();
}

/** Sets which builder this browser gets: "page" (the editor), "steps", or "default" for what everyone gets. */
export async function setKind(page: Page, kind: "page" | "steps" | "default") {
  const res = await page.request.get(`/dev/portfolio-kind?kind=${kind}`, { maxRedirects: 0 });
  expect(res.status()).toBe(307);
}

/** Signs in as the fixture's person and goes to `next`. Never signInAs or /dev/portfolio after seeding: both clear that person's exhbts. */
export async function signIn(page: Page, username: string, next = "/portfolio") {
  await page.goto(`/auth/dev?email=${encodeURIComponent(`${username}@example.com`)}&next=${encodeURIComponent(next)}`);
}

/** Waits for the editor to be up. */
export async function waitReady(page: Page) {
  await expect(page.locator(READY)).toBeAttached();
}

/**
 * E2E_GROW=mirror opens the editor with `?grow=mirror` (development only): its fields grow by their hidden
 * mirror, as in a browser with no `field-sizing`. A reload keeps it; a test that goes to /portfolio again
 * by its own address does not.
 */
function withGrow(query: string): string {
  if (process.env.E2E_GROW !== "mirror") return query;
  const [search, hash = ""] = query.split("#");
  return `${search ? `${search}&` : "?"}grow=mirror${hash ? `#${hash}` : ""}`;
}

/**
 * Seeds `fixture`, switches this browser to the editor, signs in as its person and opens `/portfolio`
 * (with `query`, e.g. "?open=look" or "#job-links"). Waits for the editor unless `wait` is false (a
 * test of what comes before it, or of a crash).
 */
export async function openEditor(page: Page, fixture: PortfolioFixture, opts: { query?: string; wait?: boolean } = {}): Promise<Seeded> {
  const seeded = await seed(page, fixture);
  await setKind(page, "page");
  await signIn(page, fixture.username, `/portfolio${withGrow(opts.query ?? "")}`);
  if (opts.wait !== false) await waitReady(page);
  return seeded;
}

/* ------------------------------------------------------------------------------------------------
 * Getting to the editor with nothing of development's: for a run against `next build` and `next start`
 * ---------------------------------------------------------------------------------------------- */

/**
 * A new person, by the site's own sign-up (an email and a password, which the stand-in store keeps), with
 * the editor turned on: through the development cookie where that route answers, and otherwise by the
 * server's own EXHBT_PORTFOLIO=page, which a production run must set. Opens /portfolio and waits for the
 * editor. It reads nothing of the editor's development handle.
 *
 * On a production build (playwright.prod.config.ts sets E2E_PROD) the session comes from /auth/dev, which
 * EXHBT_ALLOW_MEMORY_STORE opens there with no database; in development, from the site's own sign-up.
 */
export async function signUpToEditor(page: Page, tag: string): Promise<{ email: string }> {
  const email = `pe-${tag}-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}@example.com`;
  const password = "correct-horse-battery";
  if (process.env.E2E_PROD) {
    // A production build (playwright.prod.config.ts): EXHBT_PORTFOLIO=page is the server's, and a session
    // comes from /auth/dev, which EXHBT_ALLOW_MEMORY_STORE opens there; sign-up with a password does not
    // work without a database in production. No /dev route is asked for.
    await page.goto(`/auth/dev?email=${encodeURIComponent(email)}&next=%2Faccount`);
  } else {
    await setKind(page, "page");
    await page.goto("/login/new?next=%2Faccount");
    await expect(page.locator("form[data-ready=true]")).toBeAttached();
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByLabel("Confirm password").fill(password);
    await page.getByRole("button", { name: "Create account" }).click();
  }
  await expect(page).toHaveURL(/\/account$/);
  await page.goto("/portfolio");
  await waitReady(page);
  return { email };
}

/**
 * Waits for "Saved" after typing, from the page alone (a production build has no development handle).
 * A key makes the status "pending" in its own event (useBuilder), so the "Saved" seen after typing has
 * returned is the save of those keys.
 */
export async function waitSavedOnPage(page: Page) {
  await expect(saveState(page)).toHaveAttribute("data-save", "saved");
}

/* ------------------------------------------------------------------------------------------------
 * Finding things on the editing page
 * ---------------------------------------------------------------------------------------------- */

/**
 * The element carrying a field's path (decision 0031's table): the field itself, or, for paragraphs (the
 * intro, About me's words), the group that holds one field per paragraph. A line of education or
 * experience has two fields at one path: `part` says which half ("label", its words, or "year").
 */
export const field = (page: Page, path: string, part?: "label" | "year"): Locator =>
  page.locator(part ? `${READY} [data-part="${part}"] [data-path="${path}"]` : `${READY} [data-path="${path}"]`).first();

/** The control a person types in at a path: the field itself, or a paragraph of it (the first unless `para` says which). */
export function textbox(page: Page, path: string, opts: { part?: "label" | "year"; para?: number } = {}): Locator {
  const within = opts.part ? `${READY} [data-part="${opts.part}"]` : READY;
  return page.locator(`${within} [data-path="${path}"]:is(textarea, [role=textbox]), ${READY} [data-path="${path}"][data-field="paras"] textarea[data-para="${opts.para ?? 0}"]`).first();
}

/** The path of the field that has the cursor: the closest `[data-path]` of the focused element. */
export const focusedPath = (page: Page): Promise<string | null> => page.evaluate(() => document.activeElement?.closest("[data-path]")?.getAttribute("data-path") ?? null);

/** Chooses every word of the field that has the cursor (e2e/page-editor.ts says why a page that says it is a Mac or an iPhone needs its own way). */
export async function chooseAll(page: Page) {
  const apple = await page.evaluate(() => /Mac|iP(hone|ad|od)/.test(navigator.platform) || (navigator.userAgent.includes("Mac") && "ontouchend" in document));
  if (!apple || process.platform === "darwin") return page.keyboard.press("ControlOrMeta+A");
  await page.evaluate(async () => {
    const el = document.activeElement;
    if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) el.select();
    else if (el) getSelection()?.selectAllChildren(el);
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
}

/**
 * Puts the cursor in a field and types `words`, replacing what is there (`append` keeps it), as a person
 * does: key by key. In a field of paragraphs, a blank line in `words` is Enter (a new paragraph), and
 * what is there is cleared a paragraph at a time, from the last one back.
 */
export async function typeIn(page: Page, path: string, words: string, opts: { append?: boolean; part?: "label" | "year" } = {}) {
  const f = field(page, path, opts.part);
  await f.scrollIntoViewIfNeeded();
  if ((await f.getAttribute("data-field")) === "paras") {
    const paras = f.locator("textarea[data-para]");
    await paras.last().click();
    if (!opts.append) {
      const n = await paras.count();
      for (let i = 0; i < n; i++) {
        await chooseAll(page);
        await page.keyboard.press("Backspace");
        // At the start of an emptied paragraph, Backspace joins it to the one before.
        await page.keyboard.press("Backspace");
      }
      await expect(paras).toHaveCount(1);
    } else await page.keyboard.press("End");
    const pieces = words.split(/\n{2,}/);
    for (const [i, piece] of pieces.entries()) {
      if (i > 0) await page.keyboard.press("Enter");
      await page.keyboard.type(piece);
    }
    return;
  }
  await f.click();
  if (!opts.append) {
    await chooseAll(page);
    await page.keyboard.press("Backspace");
  } else await page.keyboard.press("End");
  await page.keyboard.type(words);
}

/* ------------------------------------------------------------------------------------------------
 * The editor's state, and saving
 * ---------------------------------------------------------------------------------------------- */

/** The editor's state as it is now, in the page (development only). */
export const stateNow = (page: Page): Promise<BuilderState> => page.evaluate(() => window.__portfolioEditor!.state());

/** The value at a path of the editor's state ("profile.name", "arrangement.tiles.education.lines.0"). */
export async function valueAt(page: Page, path: string): Promise<unknown> {
  let v: unknown = await stateNow(page);
  for (const k of path.split(".")) v = v === null || typeof v !== "object" ? undefined : (v as Record<string, unknown>)[k];
  return v;
}

/** The editor's view as it is now: the open sheet, "See as a visitor", the marked tile, the team's note (development only). */
export const uiNow = (page: Page) => page.evaluate(() => window.__portfolioEditor!.ui());

/**
 * Counts the server actions this browser sends from now on (a save is one: a POST that carries Next's
 * `next-action` header), in every page of its context, so a save sent as a page is left counts too.
 */
export function countActions(page: Page): () => number {
  let n = 0;
  page.context().on("request", (r) => {
    if (r.method() === "POST" && r.headers()["next-action"]) n++;
  });
  return () => n;
}

/**
 * Each piece of text inside `sel` whose contrast with what lies behind it is under WCAG AA (4.5:1, or 3:1 from
 * 24px, or 18.66px bold): the nearest opaque background among its ancestors, with the see-through ones on the way
 * (glass) laid over it. Placeholders are left out, as axe leaves them out.
 * For what is drawn in the top layer, which axe (4.14) measures against whatever is under it in the markup
 * (G's e2e/portfolio-bar.spec.ts, where this was written).
 */
export async function lowContrast(page: Page, sel: string): Promise<string[]> {
  return page.locator(sel).evaluate((root) => {
    // "rgba(255, 255, 255, 0.96)" and "color(srgb 1 1 1 / 0.96)", whichever the browser writes, as 0 to 255 and a share.
    const rgba = (c: string) => (c.match(/[\d.]+(?:e-?\d+)?/g) ?? []).map((n, i) => Number(n) * (i < 3 && c.startsWith("color(") ? 255 : 1));
    const lum = ([r, g, b]: number[]) =>
      [r!, g!, b!].map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i]!, 0);
    const background = (el: Element): number[] => {
      const glass: number[][] = [];
      let ground = [255, 255, 255];
      for (let at: Element | null = el; at; at = at.parentElement) {
        const c = rgba(getComputedStyle(at).backgroundColor);
        if (c.length < 3) continue;
        if ((c[3] ?? 1) >= 1) {
          ground = c;
          break;
        }
        glass.push(c);
      }
      return glass.reduceRight((under, c) => [0, 1, 2].map((i) => c[i]! * c[3]! + under[i]! * (1 - c[3]!)), ground);
    };
    const out: string[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || !n.textContent?.trim() || el.closest("[aria-hidden=true]")) continue;
      const s = getComputedStyle(el);
      if (s.visibility === "hidden" || s.display === "none" || el.getClientRects().length === 0) continue;
      const fg = rgba(s.color);
      const bg = background(el);
      const a = fg[3] ?? 1;
      const seen = [0, 1, 2].map((i) => fg[i]! * a + bg[i]! * (1 - a));
      const [hi, lo] = [lum(seen), lum(bg)].sort((x, y) => y - x);
      const ratio = (hi! + 0.05) / (lo! + 0.05);
      const px = parseFloat(s.fontSize);
      const large = px >= 24 || (px >= 18.66 && Number(s.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5)) out.push(`${n.textContent.trim()}: ${ratio.toFixed(2)}`);
    }
    return out;
  });
}

/** What axe found, in words: each rule, the elements it is about, and what axe measured (for contrast, the two colours). */
export const inWords = (violations: { id: string; nodes: { target: unknown; any: { message: string }[] }[] }[]) =>
  violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target}${n.any[0] ? ` (${n.any[0].message})` : ""}`).join(", ")}`);

/** What Undo would undo ("removed Experience"), or null. */
export const undoLabel = (page: Page): Promise<string | null> => page.evaluate(() => window.__portfolioEditor!.undoLabel());

/** The save status's state: "saved", "pending", "saving", "invalid", "error" or "stale". */
export const saveState = (page: Page): Locator => page.locator(`${READY} [data-save]`);

/**
 * Waits until the server has the editor's state as it is now, and the status says "Saved". The first is
 * asked of the editor itself (whether any change is still waiting), so a call made straight after a key
 * never sees the "Saved" of the save before it.
 */
export async function waitSaved(page: Page) {
  await expect.poll(() => page.evaluate(() => window.__portfolioEditor!.waiting())).toBe(false);
  await expect(saveState(page)).toHaveAttribute("data-save", "saved");
}

/** How many times each unit of the editing page has rendered: "page", "hero", "section:<key>", "tile:<id>". */
export const renders = (page: Page): Promise<Record<string, number>> => page.evaluate(() => ({ ...(window.__portfolioRenders ?? {}) }));

/** Calls one of the editor's own actions by name (development only): what a part of the bar does, before the bar has it. */
export function call(page: Page, name: "open" | "close" | "say" | "jumpTo" | "previewLook" | "seeAsVisitor" | "setAt", ...args: unknown[]): Promise<void> {
  return page.evaluate(
    ([n, a]) => {
      const api = window.__portfolioEditor!.api as unknown as Record<string, (...x: unknown[]) => void>;
      api[n as string]!(...(a as unknown[]));
    },
    [name, args] as const,
  );
}

/** A change the bar or a section's tools would make, named for Undo (development only). */
export type LabelledChange = { removeSection: string } | { moveSection: { from: number; to: number } } | { hide: string[] };

/**
 * Makes a labelled change through the editor's own `change` (an Undo step), as F's and G's parts do: the
 * update is written inside the page, since a function cannot be handed over from the test.
 */
export function changeWith(page: Page, what: LabelledChange, label: string): Promise<void> {
  return page.evaluate(
    ([w, l]) => {
      const api = window.__portfolioEditor!.api;
      api.change((s) => {
        if ("hide" in w) return { ...s, arrangement: { ...s.arrangement, hidden: w.hide } };
        const sections = [...s.arrangement.sections];
        if ("removeSection" in w) sections.splice(sections.indexOf(w.removeSection as never), 1);
        else sections.splice(w.moveSection.to, 0, ...sections.splice(w.moveSection.from, 1));
        return { ...s, arrangement: { ...s.arrangement, sections } };
      }, l);
    },
    [what, label] as const,
  );
}

/* ------------------------------------------------------------------------------------------------
 * Measuring the page
 * ---------------------------------------------------------------------------------------------- */

/** Fonts in, every picture loaded, laid out. */
export async function settle(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((img) => (img.complete ? null : new Promise((done) => (img.addEventListener("load", done, { once: true }), img.addEventListener("error", done, { once: true }))))));
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
}

export type Box = { key: string; x: number; y: number; w: number; h: number };

/** What a box-for-box test of the portfolio compares, unless it says otherwise: the page's landmarks, name to selector. */
export const HOME_BOXES: Record<string, string> = {
  "the top bar": "nav[aria-label=Portfolio]",
  "the hero": `${HOME} > div > header, ${HOME} > header`,
  "the name": "h1",
  "the face": "[data-avatar]",
  "the intro": "[data-intro]",
  section: "[data-section]",
  "a section's heading": "[data-section] h2",
  card: "[data-card]",
  "a key figure": "[data-key-figure]",
  // F's lines toolbar is an absolute, zero-size <div data-pe-lines>. It sits after the </dl>, in the [data-lines-box] wrapper
  // (0031), not inside the <dl>; the :not() keeps the selector right if it is ever put back inside.
  "a row": "[data-section] dl > div:not([data-pe-lines])",
  "the footer": `${HOME} > footer`,
};

/**
 * The place and size, relative to the page drawn (`[data-portfolio-home]`: the editing page, "See as a
 * visitor", the loading view or a visitor's own page), of everything each selector matches, named
 * "<name>#<n>" in page order. `selectors` maps a name to a selector; HOME_BOXES by default.
 */
export function boxes(page: Page, selectors: Record<string, string> = HOME_BOXES): Promise<Box[]> {
  return page.evaluate(
    ([sel, home]) => {
      const page = [...document.querySelectorAll(home!)].find((a) => a.getClientRects().length > 0)!;
      const root = page.getBoundingClientRect();
      const out: Box[] = [];
      for (const [name, selector] of Object.entries(sel as Record<string, string>)) {
        const found = name.startsWith("the ") && selector.includes(home!) ? [...document.querySelectorAll(selector)].filter((el) => page.contains(el)) : [...page.querySelectorAll(selector)];
        found.forEach((el, i) => {
          const r = el.getBoundingClientRect();
          out.push({ key: `${name}#${i + 1}`, x: r.x - root.x, y: r.y - root.y, w: r.width, h: r.height });
        });
      }
      return out;
    },
    [selectors, HOME] as const,
  );
}

/** Each box that differs by more than half a pixel, in words. */
export function differences(want: Box[], got: Box[]): string[] {
  const off: string[] = [];
  const at = new Map(got.map((b) => [b.key, b]));
  for (const b of want) {
    const g = at.get(b.key);
    if (!g) off.push(`${b.key} is missing`);
    else if (Math.abs(b.x - g.x) > 0.5 || Math.abs(b.y - g.y) > 0.5 || Math.abs(b.w - g.w) > 0.5 || Math.abs(b.h - g.h) > 0.5)
      off.push(`${b.key} ${[b.x, b.y, b.w, b.h].map((v) => v.toFixed(1)).join(",")} is ${[g.x, g.y, g.w, g.h].map((v) => v.toFixed(1)).join(",")}`);
  }
  for (const g of got) if (!want.some((b) => b.key === g.key)) off.push(`${g.key} is extra`);
  return off;
}

/**
 * What decision 0031 puts in the flow of the editing page only ("What the editing page adds that takes
 * room"), the whole list, as data: the portfolio's twin of EDIT_ONLY_IN_FLOW in e2e/page-editor.ts. Each
 * entry has its name, the selector of what it adds to the editing page (taken out, the editing page is
 * the visitor's there) and how a box-for-box test is to allow it:
 *  - "remove": the part is on the editing page and not on the visitor's; take it out and nothing may differ;
 *  - "box": the part is on both, and only its own box may differ (nothing else on the page moves);
 *  - "width": the part is on both, and only its width may differ, and only when the words printed differ.
 * Nobody writes the list anywhere else. Everything else the editor adds is drawn over the page and takes
 * no room.
 */
export const HOME_EDIT_ONLY_IN_FLOW: { name: string; selector: string; allow: "remove" | "box" | "width" }[] = [
  // 1. Placeholders: an empty field shows its placeholder, one line of the type it sits in.
  { name: "an empty headline", selector: 'p:has([data-path="profile.headline"][data-empty])', allow: "remove" },
  { name: "an empty intro", selector: '[data-intro]:has([data-path="profile.bio"][data-empty])', allow: "remove" },
  { name: "where you're based, empty", selector: ':is(span, dl > div):has(> * [data-path="profile.location"][data-empty], > [data-path="profile.location"][data-empty])', allow: "remove" },
  { name: "what you're looking for, empty", selector: ':is([data-looking-for], dl > div):has([data-path="profile.lookingFor"][data-empty])', allow: "remove" },
  { name: "the line of where you're based and what you're looking for, both empty", selector: 'p:has([data-path="profile.location"][data-empty]):has([data-path="profile.lookingFor"][data-empty])', allow: "remove" },
  { name: "About me's words, empty", selector: '[data-path="arrangement.tiles.about.text"][data-empty] [data-para-box]', allow: "remove" },
  { name: "a line of education or experience with no words", selector: "dl > div:has([data-part=label] [data-empty]):has([data-part=year] [data-empty])", allow: "remove" },
  { name: "a line's year, empty", selector: "[data-part=year]:has([data-empty])", allow: "remove" },
  { name: "the tools line, empty", selector: 'dl > div:has([data-path="arrangement.tiles.education.tools"][data-empty])', allow: "remove" },
  { name: "who said the quote and their role, empty", selector: 'figcaption:has([data-path="arrangement.tiles.quote.name"][data-empty]):has([data-path="arrangement.tiles.quote.role"][data-empty])', allow: "remove" },
  // 2. Empty sections drawn whole: an empty About, Experience, Quote or Get in touch draws its heading and its empty fields.
  { name: "an empty About me", selector: '[data-section="about"]:has([data-path="arrangement.tiles.about.text"][data-empty]):not(:has(dl [data-path]:not([data-pe-lines]):not([data-empty])))', allow: "remove" },
  { name: "an empty Experience", selector: '[data-section="experience"]:not(:has([data-path]:not([data-empty])))', allow: "remove" },
  { name: "an empty Quote", selector: '[data-section="quote"]:has([data-path="arrangement.tiles.quote.text"][data-empty])', allow: "remove" },
  { name: "an empty Get in touch", selector: '[data-section="contact"]:not(:has(dl > div))', allow: "remove" },
  // 3. The vision: with no exhbt yet and the band on the page, the band is drawn full size.
  { name: "the vision", selector: '[data-section="featured"]:has([data-vision])', allow: "remove" },
  // 4. The end of the work: owner-only tiles, the Add tile and the hidden row (F marks what it draws with data-owner).
  { name: "the owner's parts after the work", selector: "[data-owner]", allow: "remove" },
  // 5. An empty More of my work: when the only exhbt is in the band, the work draws its heading to hold the Add tile.
  { name: "an empty More of my work", selector: '[data-section="work"]:not(:has([data-card]))', allow: "remove" },
  // 6. Studio's name: one field while it is typed, where the visitor's page sets one word per line.
  { name: "Studio's name", selector: '[data-hero="block"] h1', allow: "box" },
  // 7. "Looking for": the field shows the words as stored; the visitor's page lowers their first letter (and Notebook raises it).
  { name: "what you're looking for, as stored", selector: "[data-looking-for], [data-ledger] dt:has([data-path=\"profile.lookingFor\"])", allow: "width" },
];

/* ------------------------------------------------------------------------------------------------
 * Job links' pages (components/portfolio-editor/jobs/): the rail, its picker, and a job's page
 * ---------------------------------------------------------------------------------------------- */

/** A job link's page in the canvas, as the editor draws it. */
export const JOB_CANVAS = `${READY} [data-canvas=job]`;
/** The job page's own root (JobLinkView's), in the editor or on the public page. */
export const JOB_PAGE = "[data-job-page]";

/** The rail beside the page (from 75rem): "Your portfolio", then each job link. */
export const rail = (page: Page): Locator => page.getByRole("navigation", { name: "Your portfolio and job links" });

/** The picker under the rail's width, at the top of the page, which opens the same list in a sheet. */
export const picker = (page: Page): Locator => page.locator(`${READY} [data-picker] button`);

/** The list the picker opens. */
export const jobSheet = (page: Page): Locator => page.locator("[data-job-sheet]");

/**
 * Shows a page in the canvas by its row's name ("Your portfolio", or a link's "Company · Role"): from the rail
 * when it is on the screen, otherwise from the picker's sheet. Waits for that page to be drawn.
 */
export async function choosePage(page: Page, name: string | RegExp) {
  const row = (within: Locator) => within.getByRole("button", { name });
  if (await rail(page).isVisible()) await row(rail(page)).click();
  else {
    await picker(page).click();
    await expect(jobSheet(page)).toBeVisible();
    await row(jobSheet(page)).click();
    await expect(jobSheet(page)).toBeHidden();
  }
  const portfolio = typeof name === "string" ? name === "Your portfolio" : name.test("Your portfolio");
  await expect(page.locator(portfolio ? `${READY} [data-canvas=edit]` : JOB_CANVAS)).toBeVisible();
}

/** The picks on the job page in the editor, by title, in the order the employer sees them. */
export const pickTitles = (page: Page): Promise<string[]> => page.locator(`${JOB_CANVAS} [data-pick-frame] h3`).allTextContents();

/** One pick's frame on the job page in the editor, by its title. */
export const pickFrame = (page: Page, title: string): Locator => page.locator(`${JOB_CANVAS} [data-pick-frame]`).filter({ has: page.locator("h3", { hasText: title }) });

/** The job links' pages as the editor holds them, by the link's id (development only). */
export const jobsNow = (page: Page) => page.evaluate(() => window.__portfolioEditor!.jobs());
