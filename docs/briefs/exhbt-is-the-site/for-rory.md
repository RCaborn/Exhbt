# The site is the Exhbt: labels still to change

For Rory's session, 17 Dec 2026. Read `docs/decisions/0035-the-site-is-the-exhbt.md` before this. It amends the names in 0031 and leaves the structure. `docs/MAP.md` points at it. If a sentence in the map or a label in the code still says portfolio or exhbt, do not copy it into new words a person reads.

The first-run strip already follows 0035 (`components/portfolio-editor/bar/strip.tsx`): Account, Your Exhbt, Your first project, plus "See it as an employer would" and "It saves as you type". Show the guide is in the bar's More menu. Do not put those words back.

## Change these labels

Do this pass, and the tests that assert the old strings, together. Stop after it. Emails, pricing, the chooser page at `/exhbts/new`, and the project editor are a later pass.

1. **The bar heading.** `BAR.heading` in `components/portfolio-editor/bar/EditorBar.tsx` is "Your portfolio". Make it "Your Exhbt". The toolbar's accessible name is that heading, so every `getByRole("toolbar", { name: "Your portfolio" })` in `e2e/` moves with it. The spoken lines in `seeAsVisitor` (`components/portfolio-editor/runtime-core.ts`) already say Exhbt.
2. **The page-mode nav.** In `components/site/app-nav.ts` the `page` branch is still `{ href: "/portfolio", label: "Your portfolio" }`. The comment above it says 0035 wants "Your Exhbt". Change the label. The `steps` branch already says Your Exhbt, Projects, Roadmaps. Tests: `PAGE_NAV` in `e2e/portfolio-switch.spec.ts`, the page row in `e2e/portfolio-landing.spec.ts`, and the account settings link for page mode in `e2e/portfolio-routes.spec.ts`.
3. **The chip.** `CHIP` in `EditorBar.tsx` still says "your portfolio" and "a published exhbt" in the text a screen reader hears. Say the Exhbt, and a published project.
4. **Add a project.** `W.addExhbt` and `W.visionAdd` in `components/portfolio-editor/sections/words.ts` are both "Add an exhbt". Make them "Add a project". The tests that click that name are in `e2e/portfolio-arrange.spec.ts`, `e2e/portfolio-bar.spec.ts`, `e2e/portfolio-leaving.spec.ts` and `e2e/portfolio-core.spec.ts`. Leave the function names (`addExhbt`, `visionAdd`) as they are.

## Leave these alone

- Routes (`/exhbts`, `/portfolio`, `/exhbts/new`), the `exhbts` table, plan rules, and anything in `lib/entitlements.ts`.
- The step id `"exhbt"` on the strip. Tests key the step on it. The label is already "Your first project".
- The lab mock at `components/lab/app/FirstRun.tsx`. It is not the product.
- Emails, including "Your first exhbt is live". A later pass.
- The chooser's heading "Add an exhbt to your portfolio", and the project editor's own words. A later pass, after the bar and the nav, so one review can see the builder by itself.
