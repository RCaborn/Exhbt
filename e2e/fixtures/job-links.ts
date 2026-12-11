import type { Page } from "@playwright/test";
import { JOB_CANVAS, choosePage, fresh, pickFrame, rail, waitReady } from "../portfolio-editor";
import { fullFixture, type PortfolioFixture } from "./portfolio-pages";

/*
 * What the job links' specs share: e2e/portfolio-joblinks.spec.ts, and e2e/portfolio-joblinks-phone.spec.ts, which runs
 * on the phones' own devices. A spec never imports another spec (its tests would be registered twice), so both import
 * the fixture, its names and the steps they take from here.
 */

/** The full fixture's exhbts, by their titles. */
export const QUEUE = "Would a second till cut the lunch queue?";
export const LIBRARY = "Where do students sit in the library?";
export const POSTER = "Did a new poster bring more people to the food bank?";
export const ROTA = "Could a shared rota stop missed cafe shifts?";
export const SURVEY = "How much food does the halls kitchen throw away?";

export const NORTHFIELD = "Northfield Foods · Graduate Operations Analyst";
export const COUNCIL = "Sheffield City Council · Data Apprentice";
export const INTRO = "I like finding the one change that makes a busy service run better, then measuring it.";

/** The full portfolio with two job links: Northfield's three picks, the council's one. */
export function withLinks(tag: string, plan: PortfolioFixture["plan"] = "max"): PortfolioFixture {
  return fresh(
    {
      ...fullFixture("x", null, plan),
      jobLinks: [
        {
          slug: "northfield-analyst",
          company: "Northfield Foods",
          roleTitle: "Graduate Operations Analyst",
          intro: INTRO,
          picks: [
            { exhbt: "queue", reason: "A timed trial of a change to a busy service." },
            { exhbt: "survey", reason: "Measured a change over weeks." },
            { exhbt: "rota", reason: "" },
          ],
        },
        { slug: "council-data", company: "Sheffield City Council", roleTitle: "Data Apprentice", intro: "", picks: [{ exhbt: "library", reason: "Counts how a public space is used." }] },
      ],
    },
    tag,
  );
}

/** A row of the rail by its link's name (its button is named by the whole row). */
export const row = (page: Page, name: string | RegExp) => rail(page).getByRole("button", { name });

/** The id of the job link the canvas shows. */
export const shownJob = (page: Page) => page.locator(JOB_CANVAS).getAttribute("data-job");

/** Reloads the editor and shows the same job's page again. */
export async function reloadOn(page: Page, name: string) {
  await page.reload();
  await waitReady(page);
  await choosePage(page, name);
}

/** Hovers a pick and presses one of its toolbar's buttons (up, down, remove). */
export async function pickAct(page: Page, title: string, act: "up" | "down" | "remove") {
  const frame = pickFrame(page, title);
  await frame.hover();
  await frame.locator(`[data-pe-tools] [data-act="${act}"]`).click();
}
