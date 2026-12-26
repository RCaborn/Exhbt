import AxeBuilder from "@axe-core/playwright";
import { devices, expect, test, type Page } from "./editor-test";
import { KNOWN_FILE } from "../lib/ai/story-stand-in";
import { publicDoc, SCHEMA_VERSION, text, type ExhbtDoc } from "../lib/exhbt/blocks";
import * as classic from "./editor-classic-helpers";
import { holdBack } from "./helpers";
import { boxes, coveredControls, differences, docNow, field, finger, focusedPath, freshName, openDoc, plusClashes, READY, readStored, sampleDoc, settle, smallPresses, toolbarClashes, typeIn, undoLabel, waitLive, waitReady, waitSaved } from "./page-editor";

/*
 * Writing a project as a story (decision 0053) and its tile's two lines (0050), by hand, in both editors
 * (components/exhbt-editor/flow/Story.tsx, components/editor/FlowEditor.tsx). A project stored as a story is edited as one
 * whatever the switches say, so most of this runs with them off. What the AI is asked for is checked against the switch the
 * run was started with, and what the editor offers with the switch off, then on. No real AI: the stand-in answers.
 */

const PIXEL_7 = (({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch }) => ({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch }))(devices["Pixel 7"]);
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const STORY_ON = process.env.EXHBT_STORY === "on";

const BOXES: ExhbtDoc = {
  schemaVersion: SCHEMA_VERSION,
  title: "Did a second till cut the lunch queue?",
  context: "Year two module",
  skills: ["Excel"],
  gap: text("Queues ran past ten minutes."),
  flow: [{ step: "Timed the queue", detail: "every lunch" }, { step: "Added a till" }, { step: "Timed it again" }, { step: "Waits fell from 11 to 4 minutes" }],
  sections: [{ id: "findings", kind: "findings", items: [text("Waits fell."), text("Sales held steady.")] }],
};
const STORY: ExhbtDoc = {
  ...BOXES,
  story: true,
  result: "Waits fell to four minutes",
  line: "A second till, tried for a week",
  flow: [
    { ...BOXES.flow[0]!, said: "I stood by the door with a stopwatch for two weeks." },
    { ...BOXES.flow[1]!, turn: "The till broke", turnSaid: "The till broke on Monday, so I ran the week again." },
    ...BOXES.flow.slice(2),
  ],
};

const open = async (page: Page, tag: string, doc: ExhbtDoc) => {
  const { id } = await openDoc(page, freshName(tag), publicDoc(doc), { working: doc });
  await waitLive(page);
  await settle(page);
  return id;
};
const list = (page: Page) => page.locator(`${READY} .xe-flow`);
const opener = (page: Page, n: number) => page.locator(`${READY} [data-story-open="${n}"]`);
const turnTool = (page: Page, name: string) => page.locator(`${READY} .xe-turn-tools`).getByRole("button", { name });
/** What was said aloud last. */
const said = (page: Page) => page.locator(`${READY} [data-said]`);
const pick = (page: Page, name: "Boxes" | "Story") => page.locator(`${READY} .xe-story-switch`).getByRole("button", { name }).click();
/** The turn's words by step. */
const turns = async (page: Page) => (await docNow(page)).flow.map((s) => s.turn ?? "");
/** What the switch lies over: any word or button near it that isn't its own. */
const underSwitch = (page: Page): Promise<string[]> =>
  page.evaluate((ready) => {
    const frame = document.querySelector(`${ready} .xe-story-switch`)!.closest("[data-section-id]")!;
    const over = (a: DOMRect, b: DOMRect) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
    const others = [...document.querySelectorAll(`${ready} article :is(textarea, h1, h2, h3, h4, button, p, [data-path][data-field])`)].filter((e) => !e.closest(".xe-story-switch") && !e.matches(":has(textarea, button)") && e.getClientRects().length > 0 && Number(getComputedStyle(e.closest(".xe-tools") ?? e).opacity) > 0);
    return [...frame.querySelectorAll(".xe-story-switch button")].flatMap((b) => others.filter((o) => over(b.getBoundingClientRect(), o.getBoundingClientRect())).map((o) => `${b.textContent} is over ${o.getAttribute("aria-label") ?? o.textContent}`));
  }, READY);
const scan = async (page: Page, root: string) => (await new AxeBuilder({ page }).include(root).withTags(WCAG).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`);
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe("In the editor on the page", () => {
  test("Boxes and Story are two drawings of the same words, and Undo goes back", async ({ page }) => {
    // A phone has the one button, Story, on or off ("On a phone", below).
    await page.setViewportSize({ width: 1280, height: 800 });
    const id = await open(page, "stswitch", STORY);
    await expect(list(page)).toHaveAttribute("data-axis", "column");
    // The last box is called what it is.
    await expect(field(page, "flow.3.step")).toHaveAttribute("aria-label", "What you found");
    await pick(page, "Boxes");
    await expect(list(page)).toHaveAttribute("data-axis", "row");
    await expect(field(page, "flow.3.step")).toHaveAttribute("aria-label", "Box 4");
    const without: ExhbtDoc = { ...STORY };
    delete without.story;
    // Every word is kept, though the boxes don't show the story's.
    expect(await docNow(page)).toEqual(without);
    await waitSaved(page, id);
    // The way back stays, whatever the switch says.
    await pick(page, "Story");
    expect(await docNow(page)).toEqual(STORY);
    expect(await undoLabel(page)).toBe("switch to Story");
    await waitSaved(page, id);
  });

  test("a project in boxes is offered a story only where EXHBT_STORY is on, and keeps its page until it is chosen", async ({ page }) => {
    await open(page, "stoffer", BOXES);
    await expect(page.locator(`${READY} .xe-story-switch`)).toHaveCount(STORY_ON ? 1 : 0);
    expect(await docNow(page)).toEqual(BOXES);
    if (!STORY_ON) {
      await page.request.get("/dev/pages?set=story", { maxRedirects: 0 });
      await page.reload();
      await waitReady(page);
    }
    await pick(page, "Story");
    // The last step opens by itself, so the two new boxes are seen once.
    await expect(field(page, "flow.2.said")).toBeVisible();
    await expect(field(page, "flow.2.turn")).toBeVisible();
    expect(await docNow(page)).toEqual({ ...BOXES, story: true });
  });

  test("a sentence and a turn are typed into an open step, saved, and leave nothing behind when emptied", async ({ page }) => {
    const id = await open(page, "sttype", { ...BOXES, story: true });
    await expect(field(page, "flow.0.said")).toHaveCount(0);
    await opener(page, 1).click();
    await expect(opener(page, 1)).toHaveAttribute("aria-expanded", "true");
    await typeIn(page, "flow.0.said", "I stood by the door.");
    await opener(page, 2).click();
    // Both open steps offer the turn. Once one has it the other doesn't, because a story turns once.
    await expect(field(page, "flow.0.turn")).toBeVisible();
    await typeIn(page, "flow.1.turn", "The till broke");
    await expect(field(page, "flow.0.turn")).toHaveCount(0);
    await typeIn(page, "flow.1.turnSaid", "I ran the week again.");
    // What was found has a sentence and no turn.
    await opener(page, 4).click();
    await expect(field(page, "flow.3.said")).toBeVisible();
    await expect(field(page, "flow.3.turn")).toHaveCount(0);
    await waitSaved(page, id);
    const flow = [{ ...BOXES.flow[0]!, said: "I stood by the door." }, { ...BOXES.flow[1]!, turn: "The till broke", turnSaid: "I ran the week again." }, ...BOXES.flow.slice(2)];
    expect((await readStored(page, id)).working.flow).toEqual(flow);

    await typeIn(page, "flow.0.said", "");
    await typeIn(page, "flow.1.turnSaid", "");
    await typeIn(page, "flow.1.turn", "");
    // The field stays under the cursor while it is empty.
    await expect.poll(() => focusedPath(page)).toBe("flow.1.turn");
    await waitSaved(page, id);
    expect((await readStored(page, id)).working).toEqual({ ...BOXES, story: true });
  });

  test("the turn moves by its arrows, its grip and the mouse, never past the last step; each is one Undo", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1600 });
    await open(page, "stmove", STORY);
    await page.locator(`${READY} .xe-turn`).hover();
    await turnTool(page, "Move the turn down").click();
    expect(await turns(page)).toEqual(["", "", "The till broke", ""]);
    expect((await docNow(page)).flow[2]!.turnSaid).toBe(STORY.flow[1]!.turnSaid);
    expect((await docNow(page)).flow[1]).toEqual(BOXES.flow[1]);
    // It can't go after what was found, so the focus is on the way back.
    await expect(turnTool(page, "Move the turn down")).toBeDisabled();
    await expect(turnTool(page, "Move the turn up")).toBeFocused();

    await expect(page.locator(`${READY} .xe-turn`)).toHaveCount(1);

    // From the keyboard, by its grip.
    await turnTool(page, "Drag the turn to move it").focus();
    await page.keyboard.press("Space");
    await expect(said(page)).toHaveText("Picked up the turn.");
    await page.keyboard.press("ArrowUp");
    await expect(said(page)).toHaveText("The turn would go after box 2.");
    await page.keyboard.press("ArrowUp");
    await expect(said(page)).toHaveText("The turn would go after box 1.");
    await page.keyboard.press("Space");
    await expect.poll(() => turns(page)).toEqual(["The till broke", "", "", ""]);
    // Only one turn is drawn: the steps it left hold no empty one.
    await expect(page.locator(`${READY} .xe-turn`)).toHaveCount(1);
    await expect(turnTool(page, "Drag the turn to move it")).toBeFocused();
    await page.keyboard.press("Space");
    await expect(said(page)).toHaveText("Picked up the turn.");
    await page.keyboard.press("ArrowDown");
    await expect(said(page)).toHaveText("The turn would go after box 2.");
    await page.keyboard.press("Escape");
    await expect(said(page)).toHaveText("Moving the turn cancelled. It's back where it was.");
    expect(await turns(page)).toEqual(["The till broke", "", "", ""]);

    // By the mouse, to the foot of the story: it stops after the last step.
    await page.locator(`${READY} .xe-turn`).hover();
    const from = (await turnTool(page, "Drag the turn to move it").boundingBox())!;
    const last = (await page.locator(`${READY} [data-flow-step]`).last().boundingBox())!;
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(from.x + from.width / 2, from.y + 30, { steps: 4 });
    await page.mouse.move(from.x + from.width / 2, last.y + last.height, { steps: 12 });
    await expect(page.locator(`${READY} [data-flow-line]`)).toBeVisible();
    await page.mouse.up();
    await expect.poll(() => turns(page)).toEqual(["", "", "The till broke", ""]);
    expect(await undoLabel(page)).toBe("move the turn");
    await page.locator(`${READY} h1`).focus();
    await page.keyboard.press("ControlOrMeta+z");
    await expect.poll(() => turns(page)).toEqual(["The till broke", "", "", ""]);

    await page.locator(`${READY} .xe-turn`).hover();
    await turnTool(page, "Remove the turn").click();
    expect((await docNow(page)).flow).toEqual([STORY.flow[0], ...BOXES.flow.slice(1)]);
    await expect(opener(page, 1)).toBeFocused();
  });

  test("in a column beside a graph the turn's words have the whole width, with its tools under them, and in a wide one the tools stand beside", async ({ page }) => {
    const chart = { kind: "bar", title: "Minutes in the queue", xTitle: "Week", yTitle: "Minutes", rows: [{ label: "One till", value: 11 }, { label: "Two tills", value: 4 }] } as const;
    const beside: ExhbtDoc = { ...STORY, format: "research", sections: [{ id: "graph-1", kind: "graph", chart: { ...chart, rows: [...chart.rows] } }, ...STORY.sections] };
    beside.flow = beside.flow.map((s) => (s.turn ? { ...s, turn: "The second till broke on Monday" } : s));
    const places = () =>
      page.evaluate((ready) => {
        const at = (q: string) => document.querySelector(`${ready} ${q}`)!.getBoundingClientRect(), turn = at(".xe-turn"), words = at(".xe-turn-words textarea, .xe-turn-words [data-path]"), tools = at(".xe-turn-tools");
        return { turn: turn.width, words: words.width, under: tools.top >= words.bottom - 1, beside: tools.left >= words.right - 1, room: turn.right - words.left };
      }, READY);
    await page.setViewportSize({ width: 1280, height: 900 });
    await open(page, "stnarrow", beside);
    await page.locator(`${READY} .xe-turn`).hover();
    const narrow = await places();
    expect(narrow.turn, "a narrow column").toBeLessThan(272);
    expect(narrow.words, "the words have all of it").toBeGreaterThan(narrow.room - 2);
    expect(narrow.under, "the tools are under the words").toBe(true);
    await expect(turnTool(page, "Move the turn down")).toBeVisible();
    await turnTool(page, "Move the turn down").click();
    expect(await turns(page)).toEqual(["", "", "The second till broke on Monday", ""]);

    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, "stwide", STORY);
    await page.locator(`${READY} .xe-turn`).hover();
    const wide = await places();
    expect(wide.turn, "a wide column").toBeGreaterThan(272);
    expect(wide.beside, "the tools are beside the words").toBe(true);
  });

  test("+ adds a step to a story: between two with the turn left on its own step, and before what was found at the end; Undo takes each away", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const id = await open(page, "stadd", STORY);
    const add = (name: string) => page.locator(READY).getByRole("button", { name, exact: true });
    const steps = async () => (await docNow(page)).flow.map((s) => s.step);
    const were = await steps();
    await list(page).hover();
    await add("Add a box after box 1").click();
    await expect(field(page, "flow.1.step")).toBeFocused();
    await page.keyboard.type("Asked the till staff");
    await expect.poll(steps).toEqual([were[0], "Asked the till staff", ...were.slice(1)]);
    expect(await turns(page)).toEqual(["", "", "The till broke", "", ""]);
    // The last box is still what was found, so the new end is a step of its own under it.
    await add("Add a box at the end").click();
    await expect(field(page, `flow.${were.length + 1}.step`)).toBeFocused();
    await page.keyboard.type("Sales held steady");
    await expect.poll(async () => (await steps()).at(-1)).toBe("Sales held steady");
    await expect.poll(async () => (await steps()).length).toBe(were.length + 2);
    await expect(add("Add a box at the end")).toHaveCount(0);
    await waitSaved(page, id);
    expect(publicDoc((await readStored(page, id)).working).flow.map((s) => s.step)).toEqual(await steps());
    for (let left = 0; left < 8 && (await steps()).length > were.length; left++) await page.locator("#xe-undo").click();
    expect(await steps()).toEqual(were);
    expect(await turns(page)).toEqual(["", "The till broke", "", ""]);
  });

  test("a turn goes with its step when the step is dragged", async ({ page }) => {
    await open(page, "stcarry", STORY);
    await page.locator(`${READY} [data-flow-grip="2"]`).focus();
    await page.keyboard.press("Space");
    await expect(said(page)).toHaveText("Picked up box 2 of 4.");
    await page.keyboard.press("ArrowUp");
    await expect(said(page)).toHaveText("The box would go to place 1 of 4.");
    await page.keyboard.press("Space");
    await expect.poll(async () => (await docNow(page)).flow).toEqual([STORY.flow[1], STORY.flow[0], ...STORY.flow.slice(2)]);
  });

  test("the toolbar and every + keep clear of the story's words, closed and open, and nothing fails axe", async ({ page }) => {
    await open(page, "stclear", STORY);
    for (const name of ["closed", "open"]) {
      if (name === "open") for (const n of [1, 2, 3, 4]) await opener(page, n).click();
      await list(page).hover();
      await settle(page);
      expect(await toolbarClashes(page), name).toEqual([]);
      expect(await underSwitch(page), name).toEqual([]);
      const tools = (await page.locator(`${READY} [data-kind="flow"] > .xe-tools`).boundingBox())!;
      expect((await opener(page, 1).boundingBox())!.y, "the first arrow is under the toolbar, not behind it").toBeGreaterThanOrEqual(tools.y + tools.height);
      expect(await scan(page, `${READY} .xe-flow`), name).toEqual([]);
    }
  });

  // A gallery draws a title over its flowchart, where the switch goes.
  for (const [device, use] of [["a laptop", {}], ["a phone", { ...PIXEL_7, viewport: { width: 320, height: 844 } }]] as const) {
    test.describe(`with a title over the steps, on ${device}`, () => {
      test.use(use);
      for (const flowTitle of [undefined, "How I went about the poster, the stories and the counting"]) {
        test(`the switch keeps clear of ${flowTitle ? "a long title" : "the layout's title"}`, async ({ page }) => {
          await open(page, "sttitle", { ...sampleDoc("gallery"), ...(flowTitle ? { flowTitle } : {}), story: true });
          for (const name of ["a story", "boxes"]) {
            if (name === "boxes") await page.locator(`${READY} .xe-story-switch button`).first().click();
            await page.locator(`${READY} [data-kind="flow"]`).hover();
            await settle(page);
            expect(await underSwitch(page), name).toEqual([]);
            // On a phone the section's grip lies over the end of a title this long with or without the switch.
            expect((await toolbarClashes(page)).filter((c) => /Boxes|Story|How the steps/.test(c)), name).toEqual([]);
            expect(await plusClashes(page), name).toEqual([]);
          }
        });
      }
    });
  }

  test("the tile's two lines are typed beside the summary, and go when emptied", async ({ page }) => {
    const id = await open(page, "sttile", STORY);
    await page.evaluate(() => window.__exhbtUi!.open("card"));
    const sheet = page.locator('dialog[data-sheet="card"]');
    await sheet.getByLabel("Your result, in a few words").fill("Waits down to four minutes");
    await sheet.getByLabel("The line under your result").fill("");
    const now: ExhbtDoc = { ...STORY, result: "Waits down to four minutes" };
    delete now.line;
    await expect.poll(async () => (await readStored(page, id)).working).toEqual(now);
  });
});

test.describe("On a phone", () => {
  test.use({ ...PIXEL_7 });
  for (const width of [320, 390]) {
    test(`at ${width}: every control takes a thumb, none covers another, and nothing scrolls sideways`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => document.head.appendChild(Object.assign(document.createElement("style"), { textContent: "nextjs-portal { display: none !important; }" }))));
      await open(page, `stphone${width}`, STORY);
      for (const name of ["closed", "open"]) {
        if (name === "open") for (const n of [1, 2, 3, 4]) await opener(page, n).tap();
        await settle(page);
        expect(await sideways(page), name).toBeLessThanOrEqual(0);
        expect(await coveredControls(page), name).toEqual([]);
        expect(await smallPresses(page, `${READY} .xe-flow button, ${READY} .xe-frame[data-kind="flow"] .xe-title-add button, ${READY} .xe-insert .xe-plus`), name).toEqual([]);
        expect(await toolbarClashes(page), name).toEqual([]);
        expect(await plusClashes(page), name).toEqual([]);
        expect(await underSwitch(page), name).toEqual([]);
      }
      // The step just touched closes at a second tap.
      await opener(page, 4).tap();
      await expect(field(page, "flow.3.said")).toHaveCount(0);
      // One chip here, on or off, beside the "+".
      const chip = page.locator(`${READY} .xe-story-switch button`);
      await expect(chip).toHaveText("Story");
      await chip.tap();
      await expect(chip).toHaveAttribute("aria-pressed", "false");
      expect((await docNow(page)).story).toBeUndefined();
      await settle(page);
      expect(await smallPresses(page, `${READY} .xe-story-switch button, ${READY} .xe-frame[data-kind="flow"] .xe-title-add button`), "boxes").toEqual([]);
      expect(await toolbarClashes(page), "boxes").toEqual([]);
      expect(await plusClashes(page), "boxes").toEqual([]);
      expect(await underSwitch(page), "boxes").toEqual([]);
      // The "+" over the flowchart is still on the screen.
      expect(await smallPresses(page, `${READY} .xe-insert .xe-plus`), "boxes").toEqual([]);
      const plus = await page.locator(`${READY} .xe-insert .xe-plus`).evaluateAll((els) => els.map((e) => e.getBoundingClientRect().right));
      expect(Math.max(...plus)).toBeLessThanOrEqual(width);
      await chip.tap();
      expect(await docNow(page)).toEqual(STORY);
    });
  }

  test("a finger carries the turn by its grip after a short press", async ({ page }) => {
    await open(page, "stfinger", STORY);
    const grip = turnTool(page, "Drag the turn to move it");
    await grip.evaluate((el) => el.scrollIntoView({ block: "center" }));
    const a = (await grip.boundingBox())!;
    const to = (await page.locator(`${READY} [data-flow-step]`).nth(2).boundingBox())!;
    const f = await finger(page);
    const at = { x: a.x + a.width / 2, y: a.y + a.height / 2 };
    await f.down(at.x, at.y);
    await page.waitForTimeout(260);
    await f.slide(at, { x: at.x, y: to.y + to.height });
    await f.up();
    await expect.poll(() => turns(page)).toEqual(["", "", "The till broke", ""]);
  });
});

test.describe("On a tablet", () => {
  test.use({ ...PIXEL_7, viewport: { width: 810, height: 1080 } });
  test("the switch, Add a title, the turn's buttons and every + keep clear of one another and of the words", async ({ page }) => {
    await open(page, "sttablet", STORY);
    for (const name of ["closed", "open"]) {
      if (name === "open") for (const n of [1, 2, 3, 4]) await opener(page, n).tap();
      await settle(page);
      expect(await coveredControls(page), name).toEqual([]);
      expect(await smallPresses(page, `${READY} .xe-flow button`), name).toEqual([]);
      expect(await toolbarClashes(page), name).toEqual([]);
      expect(await plusClashes(page), name).toEqual([]);
      expect(await underSwitch(page), name).toEqual([]);
    }
  });
});

test.describe("the loading view", () => {
  for (const [name, use] of [["a laptop", {}], ["a phone", PIXEL_7]] as const) {
    test.describe(`on ${name}`, () => {
      test.use(use);
      for (const [what, doc] of [["the closed story", STORY], ["the boxes", BOXES]] as const) {
        test(`draws ${what} where the editor does`, async ({ page }) => {
          const username = freshName("stload");
          const res = await page.request.post("/dev/parity", { data: { username, slug: "load", doc: publicDoc(doc), working: doc } });
          const { id } = (await res.json()) as { id: string };
          const release = await holdBack(page, /EditorShell/);
          await page.goto(`/auth/dev?email=${username}@example.com&next=${encodeURIComponent(`/exhbts/${id}/edit`)}`);
          await expect(page.locator('[data-editor="page"][data-loading]')).toBeAttached();
          await settle(page);
          const loading = await boxes(page);
          await release();
          await waitReady(page);
          await waitLive(page);
          await settle(page);
          expect(differences(loading, await boxes(page))).toEqual([]);
        });
      }
    });
  }
});

test.describe("In the classic editor", () => {
  const openClassic = async (page: Page, tag: string, doc: ExhbtDoc) => {
    const username = freshName(tag);
    const res = await page.request.post("/dev/parity", { data: { username, slug: "classic", doc: publicDoc(doc), working: doc } });
    const { id } = (await res.json()) as { id: string };
    await page.goto(`/auth/dev?email=${username}@example.com&next=${encodeURIComponent(`/exhbts/${id}/edit?editor=classic`)}`);
    await expect(page.locator(classic.SEL.ready)).toBeAttached();
    return id;
  };
  const stored = async (page: Page, id: string) => (await readStored(page, id)).working;

  test("every field of a story can be changed, the turn moves with its sentence, and the switch keeps them all", async ({ page }) => {
    const id = await openClassic(page, "stclassic", STORY);
    await page.getByLabel("Box 1 sentence").fill("I counted people at the door.");
    await page.getByLabel("What changed").fill("The new till broke");
    await page.getByLabel("After", { exact: true }).selectOption({ label: "Box 3" });
    await page.getByLabel("Your result, in a few words").fill("Waits down to four minutes");
    const want: ExhbtDoc = {
      ...STORY,
      result: "Waits down to four minutes",
      flow: [{ ...BOXES.flow[0]!, said: "I counted people at the door." }, BOXES.flow[1]!, { ...BOXES.flow[2]!, turn: "The new till broke", turnSaid: STORY.flow[1]!.turnSaid }, BOXES.flow[3]!],
    };
    await expect.poll(() => stored(page, id)).toEqual(want);
    expect(await scan(page, "#card-flow")).toEqual([]);

    const how = page.getByRole("group", { name: "How the steps are drawn" });
    await how.getByRole("button", { name: "Boxes" }).click();
    await expect(page.getByLabel("Box 1 sentence")).toHaveCount(0);
    const plain: ExhbtDoc = { ...want };
    delete plain.story;
    await expect.poll(() => stored(page, id)).toEqual(plain);
    await how.getByRole("button", { name: "Story" }).click();
    await expect.poll(() => stored(page, id)).toEqual(want);
  });

  test("a turn typed where there was none goes after the last step, and emptied fields leave nothing", async ({ page }) => {
    const id = await openClassic(page, "stclassicnew", { ...BOXES, story: true });
    await page.getByLabel("What changed").fill("The till broke");
    await expect.poll(async () => (await stored(page, id)).flow[2]).toEqual({ step: "Timed it again", turn: "The till broke" });
    await page.getByLabel("What changed").fill("");
    await expect.poll(() => stored(page, id)).toEqual({ ...BOXES, story: true });
  });
});

test("a draft tells a story only where the switch is on, and leaves the words on its tile to the person", async ({ page }) => {
  await page.goto(`/auth/dev?email=${freshName("stdraft")}@example.com&next=/exhbts`);
  const res = await page.request.post("/api/exhbts/draft", { data: { text: KNOWN_FILE } });
  expect(res.status(), await res.text()).toBe(200);
  const { working } = await readStored(page, ((await res.json()) as { id: string }).id);
  expect(working.story).toBe(STORY_ON || undefined);
  expect(working.flow.some((s) => s.said ?? s.turn ?? s.turnSaid)).toBe(STORY_ON);
  if (STORY_ON) expect(working.flow.at(-2)).toMatchObject({ turn: "A clock-change bug" });
  expect([working.result, working.line]).toEqual([undefined, undefined]);
});
