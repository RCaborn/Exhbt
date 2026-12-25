import { expect, test } from "@playwright/test";
import type { PortfolioData } from "../app/(app)/portfolio/load";
import type { BuilderState } from "../app/(app)/portfolio/steps";
import { wear } from "../components/portfolio-editor/tiles/first";
import { afterLater, afterUse, UPDATES } from "../lib/updates";
import { THEMES_FROM } from "../lib/themes-switch";
import { STORES } from "./graphs-stores";
import { reached } from "./imports";
import { answerNext, jar, putNextBack, set, signIn } from "./signed-in";

/* A reviewer's own, thrown away after the run. */
/* eslint-disable @typescript-eslint/no-require-imports */
const { loadPortfolio, portfolioLook } = require("../lib/portfolio") as typeof import("../lib/portfolio");
/* eslint-enable @typescript-eslint/no-require-imports */

test.beforeAll(answerNext);
test.afterAll(putNextBack);
test.beforeEach(() => {
  jar.clear();
  set({ EXHBT_REFRESH: "on", EXHBT_THEMES: "on", EXHBT_TILES: "on" });
});
const DAY = UPDATES[0].from;
const use = (s: BuilderState, look: string, data: PortfolioData) => afterUse(s, wear(s, data.builder.newThemes.find((t) => t.id === look)!, data), DAY);

for (const which of STORES) {
  test(`${which}: Not now in a tab left open, after Use and new words on the phone`, async () => {
    const p = await signIn(which, { look: "classic", star: 1, profile: { headline: "Old words" } });
    const laptop = await p.open();
    const phone = await p.open();
    const used = use(phone.builder.initial, "plate", phone);
    expect(await p.save({ ...used, profile: { ...used.profile, headline: "Written on the phone" } })).toMatchObject({ ok: true });
    const seen = async () => ({ look: (await portfolioLook(p.username!)) as unknown, headline: ((await loadPortfolio(p.username!)) as unknown as { profile: { headline: string } }).profile.headline });
    const after = await seen();
    const row = p.stored();
    console.log(which, "live after the phone:", JSON.stringify(row.look), JSON.stringify(row.words), JSON.stringify(row.layout?.refresh), Object.keys(row.layout ?? {}));
    // The laptop is still on the page as it was, with the offer on it.
    expect(laptop.refresh?.id).toBe("looks");
    console.log(which, "Not now answers:", JSON.stringify(await p.save(afterLater(laptop.builder.initial, DAY))));
    const now = p.stored();
    console.log(which, "live after Not now on the laptop:", JSON.stringify(now.look), JSON.stringify(now.words), JSON.stringify(now.layout?.refresh), Object.keys(now.layout ?? {}));
    const last = await seen();
    console.log(which, "a visitor's headline:", after.headline, "->", last.headline);
    expect.soft(now.look, "Not now left the look alone").toBe("plate");
    expect.soft(last.headline, "Not now left their words alone").toBe("Written on the phone");
  });

  test(`${which}: a note made up by the browser lets in a look that isn't offered`, async () => {
    // Offered only the new looks.
    const p = await signIn(which, { look: "plate", made: `${THEMES_FROM}T08:00:00.000Z`, layout: null });
    const data = await p.open();
    console.log(which, "offered:", data.builder.lookSets, "in", data.builder.initial.arrangement.themeId, "note", data.builder.initial.arrangement.refresh);
    const s = data.builder.initial;
    const send = (now: Partial<BuilderState["arrangement"]>) => p.save({ ...s, arrangement: { ...s.arrangement, ...now } });
    console.log(which, "asked for plainly:", JSON.stringify(await send({ themeId: "mono" })), p.stored().look);
    console.log(which, "the note made up:", JSON.stringify(await send({ refresh: { on: DAY, said: "used", from: "mono", to: "plate" } })), JSON.stringify(p.stored().layout?.refresh));
    console.log(which, "then taken away:", JSON.stringify(await send({ themeId: "mono", refresh: null })), p.stored().look);
    expect.soft(p.stored().look, "an earlier look it was never offered").toBe("plate");
    // And any word at all as the look.
    await p.save(s);
    console.log(which, "a word that is no look:", JSON.stringify(await send({ themeId: "plate", refresh: { on: DAY, said: "used", from: "anything-at-all", to: "plate" } })), JSON.stringify(p.stored().layout?.refresh), p.stored().look);
    console.log(which, "then taken away:", JSON.stringify(await send({ themeId: "exhbt", refresh: null })), p.stored().look);
    expect.soft(p.stored().look, "no look at all").not.toBe("anything-at-all");
  });

  test(`${which}: on Free, a look of another plan by the same way`, async () => {
    const p = await signIn(which, { plan: "free", look: "exhbt2", projects: [{ title: "A draft", draft: true }] });
    const data = await p.open();
    const s = data.builder.initial;
    const send = (now: Partial<BuilderState["arrangement"]>) => p.save({ ...s, arrangement: { ...s.arrangement, ...now } });
    console.log(which, "free, asked plainly:", JSON.stringify(await send({ themeId: "gallery" })), p.stored().look);
    console.log(which, "free, made up:", JSON.stringify(await send({ refresh: { on: DAY, said: "used", from: "gallery", to: "exhbt2" } })), JSON.stringify(p.stored().layout?.refresh), p.stored().look);
    const drawn = (await p.open()).builder.initial.arrangement;
    console.log(which, "free, drawn note:", JSON.stringify(drawn.refresh), drawn.themeId);
    console.log(which, "free, taken away:", JSON.stringify(await send({ themeId: "exhbt2", refresh: null })), p.stored().look);
    console.log(which, "free, drawn after:", (await p.open()).builder.initial.arrangement.themeId);
  });
}

test("what every editor brings of it", () => {
  const files = (entry: string) => [...reached(entry).keys()].filter((f) => /portfolio-editor\/refresh|refresh-note|live-page|lib\/updates|css\/refresh/.test(f));
  console.log("PortfolioEditor.tsx:", files("components/portfolio-editor/PortfolioEditor.tsx"));
  console.log("PortfolioGate.tsx:", files("components/portfolio-editor/PortfolioGate.tsx"));
});
