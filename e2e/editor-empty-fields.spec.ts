import type { Page } from "@playwright/test";
import type { Section } from "../lib/exhbt/blocks";
import { FULL, fullFixture } from "./fixtures/portfolio-pages";
import { field as docField, freshName, openDoc, readStored, sampleDoc, waitSaved as docSaved } from "./page-editor";
import { expect, field, focusedPath, fresh, openEditor, test, textbox, valueAt, waitSaved } from "./portfolio-editor";

// A line set among other words ("Based in …", "Looking for …", who said a quote, a link's words) is an inline span the
// person types in. While it is empty, Safari's engine finds no place for the cursor in one: a press focused the field
// and every key was lost, on a new page most of all (24 December 2026). These press an empty one and type.

/** Presses the field once, as a person does, and types. Nothing is chosen or cleared first. */
async function pressAndType(page: Page, press: () => Promise<void>, words: string) {
  await press();
  await page.keyboard.type(words, { delay: 15 });
}

// Every new look sets the lines its own way (24 December: in Gallery the button for an intro lay over an empty "Looking for").
for (const look of [null, "exhbt2", "plate", "field", "drawing", "night2", "ledger2", "logbook", "gallery"] as const) {
  test(`an empty line among other words takes what is typed, in ${look ?? "an earlier look"}`, async ({ page }) => {
    const f = fresh(look ? fullFixture("pp-empties", look) : FULL, `empty${look ?? "old"}`);
    f.person = { ...f.person, location: undefined, lookingFor: undefined };
    f.layout = { ...(f.layout as Record<string, unknown>), tiles: { ...(f.layout as { tiles: Record<string, unknown> }).tiles, quote: { text: "Maya's queue trial changed how we staff the lunch rush.", name: "", role: "" } } } as typeof f.layout;
    await openEditor(page, f);
    const lines: [string, string][] = [["profile.location", "Leeds"], ["profile.lookingFor", "Data roles"], ["arrangement.tiles.quote.name", "Priya Shah"], ["arrangement.tiles.quote.role", "Network planner"]];
    // On a phone too, each shows its hint and there is something to tap (24 December: in Plate the hint for the place was hidden).
    const wide = page.viewportSize()!;
    await page.setViewportSize({ width: 390, height: 844 });
    for (const [path] of lines) {
      await expect(textbox(page, path), `${path} on a phone`).toBeVisible();
      expect(await textbox(page, path).evaluate((el) => el.getBoundingClientRect().width), `${path} on a phone`).toBeGreaterThan(24);
    }
    await page.setViewportSize(wide);
    for (const [path, words] of lines) {
      const box = field(page, path);
      await box.scrollIntoViewIfNeeded();
      await expect(textbox(page, path)).toHaveText("");
      await pressAndType(page, () => box.click(), words);
      await expect(textbox(page, path), path).toHaveText(words);
      expect(await focusedPath(page), `after typing in ${path}`).toBe(path);
    }
    for (const [path, words] of lines) expect(await valueAt(page, path), path).toBe(words);
    await waitSaved(page);
  });
}

test("an emptied line takes the next words typed, and shows its hint between them", async ({ page }) => {
  await openEditor(page, fresh(fullFixture("pp-emptied", "exhbt2"), "emptied"));
  const box = textbox(page, "profile.location");
  await box.click();
  for (let i = (await box.textContent())!.length; i > 0; i--) await page.keyboard.press("Backspace");
  await page.keyboard.press("End");
  for (let i = (await box.textContent())!.length; i > 0; i--) await page.keyboard.press("Backspace");
  await expect(box).toHaveText("");
  // Nothing at all is left in it (not even a <br>), which is what its hint needs to show.
  expect(await box.evaluate((el) => el.matches(":empty") && getComputedStyle(el, "::before").content !== "none")).toBe(true);
  await page.keyboard.type("Hull");
  await expect(box).toHaveText("Hull");
});

test("in a project, who said a quote, their role and a link's words are typed into when empty", async ({ page }) => {
  const doc = sampleDoc("case-study");
  const more: Section[] = [{ id: "quote-9", kind: "quote", text: "Lunch is calmer now.", name: "", role: "" }, { id: "link-9", kind: "link", href: "https://example.com/code", label: "", description: "" }];
  const at = doc.sections.length;
  const { id } = await openDoc(page, freshName("empties"), { ...doc, sections: [...doc.sections, ...more] });
  const lines: [string, string][] = [[`sections.${at}.name`, "Priya Shah"], [`sections.${at}.role`, "Manager"], [`sections.${at + 1}.label`, "The model code"]];
  for (const [path, words] of lines) {
    const box = docField(page, path);
    await box.scrollIntoViewIfNeeded();
    await pressAndType(page, () => box.click(), words);
    await expect(box, path).toHaveText(words);
  }
  await docSaved(page);
  const kept = (await readStored(page, id)).working.sections;
  expect(kept[at]).toMatchObject({ name: "Priya Shah", role: "Manager" });
  expect(kept[at + 1]).toMatchObject({ label: "The model code" });
});
