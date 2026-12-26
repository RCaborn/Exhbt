import "../lib/graphs/forms/all";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { standsOn, wholeQuote } from "../components/exhbt-editor/figures/graph/edit";
import type { PlotData } from "../lib/graphs/plot";
import type { Recipe } from "../lib/graphs/recipe";

// "Where its numbers came from" quotes the student's write-up. The engine keeps 60 letters either side of a number (lib/graphs/forms/kit.ts), so a quote could
// begin inside a word and run into the next sentence. The sheet now shows the sentence the number is in, or whole words with "…" where one was cut. No page is opened.

test("a cut piece becomes the sentence its number is in", () => {
  expect(wholeQuote("k it on the ones I'd kept. The people who later fell took 15.7 seconds, and the others took 11.2. That is a gap of fou", "15.7")).toBe("The people who later fell took 15.7 seconds, and the others took 11.2.");
  // A decimal point, and "p = 0.009", end no sentence.
  expect(wholeQuote("the induction group never fell to half in the time I could see. A log-rank test gave p = 0.009, which I took to mean the gap was real. The n", "0.009")).toBe("A log-rank test gave p = 0.009, which I took to mean the gap was real.");
  // Thousands with a comma are found, and never as part of a longer number.
  expect(wholeQuote("as it was. We sold 20,000 tickets in the first week. Then sa", "20000")).toBe("We sold 20,000 tickets in the first week.");
});

test("where a sentence itself was cut, it ends at a whole word and says there was more", () => {
  const out = wholeQuote("verage moved up and stayed there for the rest of the trial while the later average is 14 above the upper limit that the ward had set for itse", "14");
  expect(out).toBe("\u2026 moved up and stayed there for the rest of the trial while the later average is 14 above the upper limit that the ward had set for \u2026");
  expect(out).not.toMatch(/^verage|itse$/);
});

test("a whole sentence, a heading and a bare cell are left as they are", () => {
  for (const [q, n] of [["Tea drinkers took 158.8 seconds on average.", "158.8"], ["20,000", "20000"], ["Results for 2019", "2019"], ["moved up to 14", "14"], ["Why did it take 14 days?", "14"], ["", "3"]] as const) expect(wholeQuote(q, n)).toBe(q);
  expect(wholeQuote("Short and whole.", "99")).toBe("Short and whole.");
  // A number that is spelt out can't be found, so no sentence is taken away: only the cut ends go.
  expect(wholeQuote("tudy compared a fast start with an even pace over 2,000 m on a rowing ergometer. Twelve club rowers (7 men and 5 women) did one test with each strategy, a week", "12")).toBe(
    "\u2026 compared a fast start with an even pace over 2,000 m on a rowing ergometer. Twelve club rowers (7 men and 5 women) did one test with each strategy, a \u2026",
  );
});

test("no quote the sheet lists for the kept graphs begins inside a word or ends in one", () => {
  const dir = join(__dirname, "fixtures/graphs/kept");
  let quoted = 0, shorter = 0;
  for (const f of readdirSync(dir).filter((n) => /^\d+\.json$/.test(n))) {
    const kept = JSON.parse(readFileSync(join(dir, f), "utf8")) as Record<string, { recipe: Recipe; data: PlotData } | undefined>;
    for (const g of [kept.plain, kept.every])
      for (const q of g?.recipe ? standsOn(g.recipe, g.data) : []) {
        if (!q.quoted) continue;
        quoted++;
        const was = (g!.recipe.stated.find((s) => s.id === q.id)?.quote ?? "").trim();
        if (q.from !== was) shorter++;
        // What is shown is a part of what the engine kept, with nothing added but the mark that there was more.
        expect(was, f).toContain(q.from.replace(/^\u2026 | \u2026$/g, ""));
        // A piece cut at the engine's limit on either side no longer starts in the middle of a word, nor stops in one.
        if (was.length >= 115 && /^\p{Ll}/u.test(was)) expect(q.from, f).toMatch(/^(?:\u2026 |["\u201c(\[]?[\p{Lu}\d])/u);
        if (was.length >= 115 && /\p{Ll}$/u.test(was)) expect(q.from, f).toMatch(/(?: \u2026|[.!?]["\u201d\u2019)\]]?)$/u);
      }
  }
  expect(quoted).toBeGreaterThan(20);
  expect(shorter).toBeGreaterThan(2);
});
