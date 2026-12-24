import { expect, test, type Page } from "./editor-test";
import { publicDoc, SCHEMA_VERSION, text, type ExhbtDoc } from "../lib/exhbt/blocks";
import { fillBox, fillTitle, waitEditor, waitForSave } from "./editor";
import * as classic from "./editor-classic-helpers";
import { freshName } from "./page-editor";

// Both editors keep a story's words and a tile's title and line, which neither offers yet (decisions 0053, 0050): the project
// opens, takes an edit and saves with every one of them where it was.

const STORY: ExhbtDoc = {
  schemaVersion: SCHEMA_VERSION,
  title: "Shorter queues",
  context: "Year two module",
  skills: ["Excel"],
  result: "Lunch queues cut by half",
  line: "A second till, tried for a week.",
  story: true,
  gap: text("Would a second till help?"),
  flow: [
    { step: "Timed the queue", detail: "every lunch", said: "I stood there with a stopwatch." },
    { step: "Added a till", turn: "The till broke", turnSaid: "I ran the week again." },
    { step: "Timed it again" },
    { step: "The second till cut the wait to under half of what it was" },
  ],
  sections: [{ id: "findings", kind: "findings", items: [text("Waits fell."), text("Sales held steady.")] }],
};

async function seed(page: Page, tag: string): Promise<string> {
  const username = freshName(tag);
  const res = await page.request.post("/dev/parity", { data: { username, slug: "queues", doc: publicDoc(STORY), working: STORY } });
  expect(res.status(), await res.text()).toBe(200);
  await page.goto(`/auth/dev?email=${username}@example.com&next=/exhbts`);
  return ((await res.json()) as { id: string }).id;
}
const stored = async (page: Page, id: string) => ((await (await page.request.get(`/dev/parity?id=${id}`)).json()) as { working: ExhbtDoc }).working;

const EDITED = { ...STORY, title: "Quicker lunches", flow: [{ ...STORY.flow[0]!, step: "Timed every queue" }, ...STORY.flow.slice(1)] };

test("the editor on the page keeps them through an edit to the title and to their own box", async ({ page }) => {
  const id = await seed(page, "pgnew");
  await page.goto(`/exhbts/${id}/edit?editor=page`);
  await waitEditor(page);
  await fillTitle(page, EDITED.title);
  await fillBox(page, 1, EDITED.flow[0]!.step);
  await waitForSave(page, { mustSeeSaving: false });
  await expect.poll(() => stored(page, id)).toEqual(EDITED);
});

test("the classic editor keeps them too", async ({ page }) => {
  const id = await seed(page, "pgclassic");
  await page.goto(`/exhbts/${id}/edit?editor=classic`);
  await expect(page.locator(classic.SEL.ready)).toBeAttached();
  await page.locator(classic.SEL.titleField).fill(EDITED.title);
  await page.getByLabel(classic.SEL.boxLabel(1), { exact: true }).fill(EDITED.flow[0]!.step);
  await expect.poll(() => stored(page, id), { timeout: 20_000 }).toEqual(EDITED);
});
