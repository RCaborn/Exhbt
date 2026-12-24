import { expect, test, type Page } from "@playwright/test";
import { legalUpdatedLabel } from "../lib/legal";
import { buildAhead } from "./helpers";

/**
 * The privacy page and the folder import (decision 0048): it says what the import does only once somebody can use it, and
 * that every number waits only once that is true of every draft. The lines are written out here on purpose, so a change to
 * them is made twice.
 */

const FOLDER = [
  "If you start from a folder, your browser sorts its files on your device. To do that it reads their names, dates and authors and the start of most of them. None of that is sent to us. Files whose names look private aren’t opened.",
  "When you press Draft, the projects you ticked are sent one at a time. For each one we get the names and words of the newest version of its files: reports, essays, slides, notes, code, and notebooks with their short printed results. From a data file we get its column headings and how many rows it has, never the rows. Your browser takes out email addresses, UK mobile numbers, student numbers and lines that look like passwords or keys. It can miss some, and people’s names stay in. The words go to Anthropic, with small images from the newest report: its pages that have pictures, or the pictures inside a Word or PowerPoint file.",
  "We keep those words, and a copy of each newest report, essay or set of slides, with the project until you delete it. Copies are compared with other people’s files as described under “Teammates and shared files”. If a draft fails we keep a record that it failed and nothing from your files. Only add work you’re allowed to share.",
];
/** The last paragraph before them, and the AI's as it is live. */
const LAST = "the same file. When you delete your account we delete every file you have stored.";
const AI = (check: string) => `The model is told to use only facts you supplied. ${check} A draft is a suggestion; you decide what is published.`;
const TODAY = "We then check every number in a draft against your material and flag any we can’t find, so you can check or remove it before you publish.";
const EVERY = "We then look in your material for every number it writes in digits. We show you where each one came from, or say we couldn’t find it, and you check every one before you publish.";

test.beforeAll(({ request }) => buildAhead(request, ["/dev/folder", "/dev/pages", "/legal/privacy", "/legal/terms", "/legal/cookies"]));

/** Every line of the page as it is read, spaces as one. */
async function lines(page: Page, set: string, doc: string): Promise<string[]> {
  await page.request.get(`/dev/folder?set=${set}`, { maxRedirects: 0 });
  await page.goto(`/legal/${doc}`);
  return page.locator("h1, .hint, .prose-read :is(h2, h3, p, li)").evaluateAll((els) => els.map((e) => (e.textContent ?? "").replace(/\s+/g, " ").trim()));
}

test("off as today; quiet adds the folder's three paragraphs; on, that every number waits", async ({ page }) => {
  const off = await lines(page, "off", "privacy");
  const all = off.join("\n");
  expect(all).toContain(AI(TODAY));
  expect(all).not.toMatch(/start from a folder|sorts its files|every number it writes in digits/);

  const quiet = await lines(page, "quiet", "privacy");
  const at = quiet.indexOf(FOLDER[0]!);
  expect(quiet.slice(at, at + 3)).toEqual(FOLDER);
  // At the end of "Project files", which they are part of.
  expect(quiet[at - 1]).toContain(LAST);
  expect([...quiet.slice(0, at), ...quiet.slice(at + 3)], "nothing else has changed").toEqual(off);

  const on = await lines(page, "on", "privacy");
  expect(on).toEqual(quiet.map((l) => l.replace(TODAY, EVERY)));
  expect(on.join("\n")).toContain(AI(EVERY));

  // The date moves on the day the switch is turned, by hand (lib/legal.ts).
  expect(on.join("\n")).toContain(`Last updated ${legalUpdatedLabel("privacy")}`);
  for (const doc of ["terms", "cookies"]) expect(await lines(page, "on", doc)).toEqual(await lines(page, "off", doc));
});

/** What a job link sends to the AI and keeps: with tiles off as it always was, with tiles on what lib/ai/job-match.ts sends then. */
const JOB = {
  off: "for each of your published projects, its title, context line, skills and findings to Anthropic, which picks the best fits and writes a short reason for each and a draft note to the employer. We keep the description and link with the job link so you can see what it was made from. A visit to the link",
  on: "for each of your published projects, its title, context line, skills, steps and findings to Anthropic. It picks the best fits, the words in the description that each one answers and the step that shows them, and one thing the description asks for that none of them shows. It also writes a short reason for each and a draft note to the employer. We keep its answer, the description and the link with the job link. The words it picked can show on the page the employer opens. A visit to the link",
};
test("a job link's paragraph says what is sent and kept: the steps too, and the words it picks, once pages for a job are made of tiles", async ({ page }) => {
  const at = async (set: string) => {
    await page.request.get(`/dev/pages?set=${set}`, { maxRedirects: 0 });
    return lines(page, "off", "privacy");
  };
  const off = await at("off");
  const on = await at("tiles");
  expect(off.filter((l) => l.includes(JOB.off))).toHaveLength(1);
  expect(on.filter((l) => l.includes(JOB.on))).toHaveLength(1);
  expect(on, "nothing else has changed").toEqual(off.map((l) => l.replace(JOB.off, JOB.on)));
});
