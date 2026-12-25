import AxeBuilder from "@axe-core/playwright";
import { expect, type APIRequestContext, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import { cleanStart, newStart, startReducer, whoOf, type KeptStart, type StartAction } from "../lib/start/state";
import { buildAhead } from "./helpers";

/** What the specs of the start's later screens share: a browser that has the earlier answers already, and the parts of the sheet. */

export const PHONE = { width: 390, height: 844 };
export const LAPTOP = { width: 1280, height: 800 };
export const SIZES = [["a phone", PHONE], ["a laptop", LAPTOP]] as const;
export const KEY = "exhbt-build-v1";

let n = 0;
/** A link nobody has asked for before. The store lives as long as the development server. */
export const uniqueLink = (tag: string) => `${tag}${Date.now().toString(36)}${(n++).toString(36)}`;
/** The links are asked about by connection, so each browser is a connection of its own. */
export const connection = (info: TestInfo) => ({ "x-forwarded-for": `203.0.${Math.floor(Math.random() * 255)}.${(info.workerIndex * 40 + ++n) % 255}` });

export async function ready(request: APIRequestContext, more: string[] = []) {
  await request.get("/dev/start?switch=on", { maxRedirects: 0 });
  await buildAhead(request, ["/build", "/api/build/link", "/api/build/state", "/api/build/event", "/dev/start", ...more]);
}
export const switchOn = (context: BrowserContext) => context.request.get("/dev/start?switch=on", { maxRedirects: 0 });

const now = () => new Date();
/** The answers of somebody who has got as far as the link, then whatever else they did. */
export function answers(name = "Alex McNeil", then: StartAction[] = []): KeptStart {
  const before: StartAction[] = [{ do: "name", name }, { do: "next", now: now() }, { do: "heading", heading: "data" }, { do: "next", now: now() }, { do: "not-studying" }, { do: "work-later" }];
  return cleanStart([...before, ...then].reduce(startReducer, newStart(whoOf(null), crypto.randomUUID())))!;
}
/** The same, with a link chosen, at the account. */
export const answersWith = (link: string, name?: string) =>
  answers(name, [{ do: "link", link, typed: true }, { do: "link-said", link, said: "free" }, { do: "next", now: now() }]);

/**
 * Puts a copy in the browser as the start would have, from a tab that has been here before unless it says not. It is in
 * the name of whoever is signed in; `owner: null` is a copy written before anybody was.
 */
export async function put(page: Page, state: KeptStart, opts: { owner?: string | null; here?: boolean } = {}) {
  const signedIn = opts.owner === undefined ? await page.request.get("/api/build/state") : null;
  const owner = opts.owner ?? (signedIn?.ok() ? ((await signedIn.json()) as { id: string }).id : null);
  await page.goto("/icon.svg");
  await page.evaluate(
    ([key, state, owner, here]) => {
      localStorage.setItem(key, JSON.stringify({ v: 1, at: Date.now() - 1_000, tab: "before", owner, state }));
      if (here) sessionStorage.setItem("exhbt-build-here", "1");
    },
    [KEY, state, owner, opts.here ?? true] as const,
  );
}
export async function open(page: Page, path = "/build") {
  await page.goto(path);
  await expect(page.locator(".start[data-ready]")).toBeAttached({ timeout: 60_000 });
}
/** The start, opened on the answers given. */
export async function openOn(page: Page, state: KeptStart) {
  await put(page, state);
  await open(page);
}

export const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name, exact: true });
export const go = (page: Page) => page.locator(".start-go");
export const wall = (page: Page) => page.locator(".start-wall");
export const field = (page: Page) => page.locator("#start-link");
export const said = (page: Page) => page.locator("#start-link-said");
export const chips = (page: Page) => page.getByRole("group", { name: "Links you can have" }).getByRole("button");
export const problem = (page: Page) => page.locator("#start-problem");
export const kept = (page: Page) => page.evaluate((k) => (JSON.parse(localStorage.getItem(k) ?? "null") as { state: KeptStart; owner: string | null } | null) ?? null, KEY);

export async function axe(page: Page, what: string) {
  // The moves are over: a colour half way through one is nobody's.
  await page.waitForTimeout(500);
  const found = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(found.violations.map((v) => `${v.id}: ${v.nodes.map((x) => x.target).join(", ")}`), what).toEqual([]);
}
/** Nothing off the side, no field small enough for an iPhone to zoom into, and nothing to press smaller than a thumb. */
export async function fits(page: Page, what: string) {
  const wrong = () => page.evaluate(() => {
    const out: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth) out.push(`the page is ${document.documentElement.scrollWidth} wide`);
    const sheet = document.querySelector(".start-sheet")!;
    const s = sheet.getBoundingClientRect();
    if (s.bottom > innerHeight + 1 || s.top < -1) out.push(`the sheet runs from ${s.top} to ${s.bottom}`);
    for (const el of sheet.querySelectorAll<HTMLElement>("input, button, a.link, b, h1, p")) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const it = (el.id || el.textContent || el.tagName).slice(0, 30);
      if (r.right > innerWidth + 0.5 || r.left < -0.5) out.push(`${it} runs off the side`);
      if (el.matches("input") && parseFloat(getComputedStyle(el).fontSize) < 16) out.push(`${it} is set in ${getComputedStyle(el).fontSize}`);
      if (el.matches("button") && r.height < 43.5) out.push(`${it} is ${r.height} high`);
    }
    return out;
  });
  // The sheet has finished growing.
  await expect.poll(wrong, { message: what, timeout: 5_000 }).toEqual([]);
}
