# Guidance for AI coding tools (Cursor, Claude Code, others)

Exhbt (exhbt.co.uk) helps UK students and graduates get a free skills-gap roadmap for the job they want, then build an **exhbt**, an online portfolio of **projects** (short, checked write-ups with a key-result chart), to send to employers.

Read before changing things:
- `docs/MAP.md`: the current shape. Read this first.
- `HANDOFF.md`: how the app fits together and where everything lives.
- `DESIGN.md`: visual rules (tokens, type, banned patterns). Follow them; don't invent new colours or fonts.
- `CONTRIBUTING.md`: branches, commit messages, ownership.

Rules:
- **One owner per fact.** Plan figures live only in `lib/entitlements.ts`. Hosts live only in `lib/hosts.ts`. Decisions live in `docs/decisions/`. If prose disagrees with the code, the code wins. `docs/PLAN.md` is the old plan and is not current.
- **Builder order:** describe the job, the CV (preferred, skippable), where you are now with education and skills. No email in the builder: it's asked for at the gate before the project ideas, after the radar. The `STEPS` array in `RoadmapWizard.tsx` is the source (`docs/decisions/0003`, `0004`).
- **Words:** every word follows the writing guide in `.claude/skills/no-ai-slop/` (decision 0041): the site, the app, emails, what the AI writes, docs, commit messages and PRs. Read its `SKILL.md` before you write and check your words against its `eval.md`; write plain British English with no hype, and "exhbt" in lower case in running text. A person's whole page is their exhbt, and each piece of work on it is a project. `npm run check:words` fails on the guide's banned words and the patterns a script can catch, and `npm run check:docs` rejects the retired name and any plan count copied into prose.
- **Names** (decision 0044: the whole page is your exhbt). In anything a person reads:
  - **exhbt**, lower case even in a label, is a person's whole page at their address: "Your exhbt", "Alex's exhbt".
  - **project** is one piece of work on it: "Add a project", "Team projects". A plan's limit is a number of projects.
  - **Exhbt**, with a capital, is the company and its site only. "Checked by exhbt" and "Made with exhbt" are the wordmark and stay lower case.
  - **write-up** is a project's text, the part the AI drafts: "Draft my write-up".
  - **portfolio** is a describing word, about once on a public page or in a search description ("an online portfolio of your projects"). Never the name of the thing.
  - "Project ideas" on the roadmap keep their name.
- **The code keeps the older names.** In addresses, tables, files, components, settings and test ids, `portfolio` is the exhbt and `exhbt` is one project: `/exhbts/new` adds a project, `components/exhbt-editor/` is the project editor, `components/portfolio-editor/` edits the exhbt, and `exhbtCount` counts projects. Don't rename them in passing.
- **On Free an address is reserved:** nobody else can take it, and nothing opens at it until its owner is on Premium or Max (decision 0045). Never show somebody on Free "Share", "Copy link" or "Live" for it.
- `npm run check:labels` fails on "Add an exhbt" and "your portfolio" in the product.
- **Brand:** mint, jade, ink and white; Bricolage Grotesque and Inter. The colours are fixed (`DESIGN.md`, `docs/brand.md`). Buttons are Astryx Buttons through `components/ui/Button.tsx`; after changing `themes/exhbt/exhbtTheme.ts`, run `npm run theme`.
- **Astryx is the design guide** (Rory, 26 Nov 2026). Before building any UI, read `docs/design/astryx-agent-guide.md` and `npm run astryx -- docs principles`. Every new control is an Astryx component, read first with `npm run astryx -- component <Name>`; never hand-build one Astryx has. Colours, spacing, radii, shadows and motion come from its tokens through the Exhbt theme. The public project and exhbt pages are a person's own pages in their look (`--xp-*`, `--pf-*`); Astryx governs the app and the marketing pages, not those.
- **AI model:** Claude Haiku only, named once in `lib/ai/model.ts`. `npm run check:docs` fails if the app's code names any other model.
- **The exhbt is edited on the page, not in steps** (decision 0031): through `components/portfolio-editor/`, with `PortfolioHome` drawing it and taking `edit`. Which of the two a person gets is the one switch, `DEFAULT_PORTFOLIO` in `lib/portfolio-kind.ts` (`EXHBT_PORTFOLIO` overrides it). The step builder stays until that switch is on for everyone.
- **Data access** goes through the `Store` interface in `lib/store.ts`; add a method to the interface and both implementations.
- **The AI must only use facts the user supplied.** Keep that rule in prompts (`lib/ai/`).
- **Bios:** short, and framed to the job: the job description on a job link, else the job or industry the person wants. Never claim a fit or give them the title. What they want is private: no public page gets it (`docs/decisions/0042`).
- **Project layout (the case-study layout):** title, outcome, methodology flow (`MethodFlow`), key-result chart, skill boxes, the work, verification, reflection. There are seven layouts: the gallery and research layouts are in `docs/decisions/0024-exhbt-formats.md`, and build, essay, before and after, and event or performance in `0028`. The new editor offers all seven and the AI draft chooses among them there (`OFFERED_FORMATS`); the classic editor offers the first three, and a person whose editor it is gets drafted and saved only those (`CLASSIC_FORMATS`, `offeredIn`). The draft's answer must stay inside the API's size limit (decision 0029): count its fields before adding one. The flowchart's place among the sections is a marker (`{ id: "flow", kind: "flow" }`; its boxes stay in `flow`), and one engine, `lib/exhbt/layouts.ts`, gives every layout its order and its rows (decision 0027). A doc with no marker is drawn as it always was (`adopt`). In the editor the order is the person's: sections are moved, added and removed on the page (decision 0026), the first structural change writes the marker, and typing never does.
- **Charts:** one hue, two shades (`components/charts/series.ts`); values printed; a hidden data table (see `components/exhbt/BeforeAfterChart.tsx`). The skill radar (`components/charts/SkillRadar.tsx`, decision 0023) is the exception: no numbers on it. There is one radar per roadmap: the job is always the dark outline, and "You" is the light fill with a Now / After the projects switch (Now without JS), so never more than two series. Every axis carries a marker for the view shown (green tick if you meet the job, arrow-up if below), and `SkillHighlights` lists every skill in each group with no cap. Its levels are AI estimates on the anchored 0-4 scale in `lib/ai/roadmap.ts`; the hidden table keeps every level (now, after and the job's).
- **No marketing claims before they're true** (e.g. the jobs-data line is gated in `lib/jobs/claim.ts`).
- **Tests:** run `npm run check` before committing. Update the e2e tests in `e2e/` when you change a flow.
- **Never** commit secrets, edit applied migrations, or push straight to `main`.
