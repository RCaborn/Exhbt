import "../lib/graphs/forms/all";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { luckWords } from "../components/graphs/luck-words";
import { saysOf } from "../lib/graphs/luck-says";
import { staged } from "./graphs-depths";

// "Could it be luck?" is answered in the engine's own words (lib/graphs/luck-says.ts). The site used to turn a card player's "deal" into a try, because an
// employer reads a business deal. The engine now says it that way itself, so the site's rewording is gone, and this says so if "deal" ever comes back.

test("the engine's question and answer reach a reader word for word, and neither speaks of a deal", () => {
  let asked = 0;
  for (const g of Object.values(staged)) {
    const says = saysOf(g), ours = luckWords(g);
    if (!says || !ours) continue;
    asked++;
    for (const t of [says.ask, says.found, says.check, says.scale]) expect(t, g.recipe.title).not.toMatch(/\bdeals?\b|\bdealt\b/i);
    expect(ours.ask).toBe(says.ask);
    expect(ours.found.endsWith(says.found), `${ours.found} | ${says.found}`).toBe(true);
    expect(ours.found.slice(0, -says.found.length)).toMatch(/^(?:|Luck alone rarely does this\. |Luck alone hardly ever does this\. )$/);
  }
  expect(asked).toBeGreaterThan(5);
});

test("the site has no rewording of its own left", () => {
  expect(readFileSync("components/graphs/luck-words.ts", "utf8")).not.toMatch(/\.replace\(\/\\bdeal/);
});
