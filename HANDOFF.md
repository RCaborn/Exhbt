# Exhbt: developer handoff (Phase 1)

Phase 1 is everything up to a student or graduate receiving their free roadmap, plus the Premium waitlist. It is complete and tested with **no external services connected**: every service has a working local stand-in, and connecting the real one is a matter of setting environment variables (below).

The current shape is [docs/MAP.md](docs/MAP.md). Plan figures are `lib/entitlements.ts`. Hosts are `lib/hosts.ts`. In short:
- Domain **exhbt.co.uk**. A person's whole page is their **exhbt**, and each piece of work on it is a **project**. The code still calls them `portfolio` and `exhbt` (`docs/MAP.md`).
- Builder order: job, CV (skippable), situation with education & skills. The email is asked for at the gate before the project ideas (decision 0004).
- The paid plans are Premium and Max (decision 0006). They can be bought while Stripe is set up (`paymentsOpen()` in `lib/stripe.ts`). On Free an address is reserved and opens nothing (decision 0045).
- Universities pay; employers are always free.
- An exhbt is a subdomain of the apex (`lib/hosts.ts`). That split is decided and not routed yet.

## What Phase 1 does

```
Organic traffic:  Home "Describe the job you want" ─► /roadmap/new?role=…  (starts at step 2)
Directed traffic: /start (ads, social, QR): search bar only ─► /roadmap/new?role=… (+ utm_*)

Builder, one question per screen (/roadmap/new?step=1..3)
  1 Describe the job, paste its advert (optional) ─► 2 CV (skippable) ─► 3 Situation, education & skills
  └─ submit (server action startRoadmap)
       ├─ validate; a per-connection daily cap; the Free monthly limit only if signed in (lib/entitlements.ts)
       ├─ store the roadmap request
       ├─ set a signed cookie: "this browser may view roadmap X"
       └─ redirect to /roadmap/[id]

/roadmap/[id]
  ├─ no output yet ─► "Building your roadmap" screen
  │     └─ POST /api/roadmap/[id]/generate  (idempotent)
  │           ├─ match the job to the UK jobs dataset (lib/jobs) for its required skills
  │           ├─ cache hit for identical input, or call the AI (cost logged)
  │           └─ signed in only: send the "Your roadmap to {role}" email once (copy + sign-in link)
  └─ output ready ─► five click-through views (?view=)
        overview ─► gaps (radar) ─► strengths ─► projects ─► next (Premium waitlist)
        projects, no email yet ─► gate: name, email, LinkedIn (optional), prefilled from the CV
          └─ server action unlockProjects: Free monthly limit, store the details, send the email once
        projects, unlocked ─► the plan: three ideas, Swap each (AI, cost logged), "Keep this plan"
          └─ swaps run out or kept ─► "Your plan"

Email "See your full roadmap" ─► sign-in link ─► signed in on that device, roadmap claimed to the account
```

Who can view a roadmap: its signed-in owner, or the browser that created it (`lib/access.ts`). Anyone else is sent to log in (or gets a 404 if signed in as someone else).

## Run it

```bash
npm install
npm run dev            # http://localhost:3000
npm run check          # docs, theme, design, wording and motion checks + typecheck + lint + build + all e2e tests
npm run test:e2e       # e2e only (starts its own server on :3200)
npm run test:e2e:built # the same against a finished build, as CI runs them: slower to start, quicker for the whole suite
```

Useful dev-only pages:
- **`/dev/emails`**: every email the app sent while no email provider is configured. Use it to see and restyle emails.
- **`/dev/figure-eval`**: the page the figure eval drives. It runs the draft page's own code on a PDF (draw the pages, choose which to send, ask the pick, cut the answer out). Start it with `npm run eval:figures`, not by hand (`evals/figure-pick/README.md`).
- The roadmap you get locally is a labelled placeholder until `ANTHROPIC_API_KEYS` is set.

## Where things live

| You want to change… | Go to |
|---|---|
| Colours, fonts, radius, focus ring | `app/globals.css` (`@theme` tokens) and the rules in `DESIGN.md` |
| Home page | `app/(marketing)/page.tsx`; its sections in `components/home/` (`HowItWorks`, `LookPreview`, `SkillsGapExample`, `CvBeside`, `AddressBand`, `Faq`, `ExampleParts`; the Max plan card carries the job links). Product pictures are the real components in `components/home/Preview.tsx`, never copies |
| Big "describe the job" field + button | `components/home/StartForm.tsx` |
| Search-only page for ads and links (`/start`, linked as "Quick start" in the footer) | `app/start/page.tsx` |
| Builder questions, hints, step order | `app/(app)/roadmap/new/RoadmapWizard.tsx` (`STEPS` at the top) |
| Which box a pasted advert goes to, and the sentence that says so | `lib/roadmap/advert.ts` |
| What the tab keeps of the roadmap form until the roadmap is made | `lib/roadmap/keep.ts` |
| What somebody reads when the day's emails are used up | `lib/email/refused.ts` |
| Builder validation and rate limits (server) | `app/(app)/roadmap/actions.ts` |
| Log-in and email limits: per connection, and per connection and inbox or account (Create account counts in both); their numbers and words | `lib/login-limits.ts`, counted in `app/(app)/login/actions.ts` |
| CV reading (in the browser) | `lib/cv-client.ts` |
| "Building your roadmap" screen | `components/roadmap/Generating.tsx` |
| Roadmap result screens | `components/roadmap/RoadmapViews.tsx` (`VIEWS` at the top) |
| AI prompt and output shape | `lib/ai/roadmap.ts`, `lib/ai/schemas.ts` |
| Generation + email orchestration | `lib/roadmap-service.ts` |
| Email template | `lib/email/templates/roadmap-ready.ts` (sending: `lib/email/send.ts`); the one at a person's first publish is `lib/email/templates/first-exhbt-live.ts`, sent from `lib/publish-follow-up.ts`; the ones about a paid plan (it has started, renews soon, has renewed, has ended) are `lib/email/templates/plan-started.ts` and `plan-notices.ts`, sent once each through `lib/plan-notices.ts` ([decision 0066](docs/decisions/0066-plans-that-renew.md)). `/dev/plan-emails` shows each in development |
| Database access | `lib/store.ts` (one interface, Supabase + in-memory implementations) |
| Database schema | `supabase/migrations/` |
| Sign-in | `lib/auth.ts`, `app/auth/*` |
| Project tiles, and an exhbt's header (what employers scan first) | `components/exhbt/ExhbtTile.tsx`, `components/exhbt/PortfolioHeader.tsx` |
| Logo, seal, "made with exhbt" sign-off and the Privacy and Report this page links after it, catalogue numbers | `components/brand/` (`Logo.tsx`, `Seal.tsx`, `MadeWith.tsx`, `FootLinks.tsx`), `catalogueNo()` in `lib/exhbt.ts`; rules in `docs/brand.md` |
| Demo exhbt (`/demo`, 4 projects), also pictured on Home and the universities page. Its person, Alex McNeil, is real: the name and a first-class degree in physics from the University of St Andrews. The projects, numbers and checks are made up (decision 0038) | `app/(front)/new/demo/` while the new Home is on, where the look a visitor picks follows onto each project (decision 0051), and `app/(marketing)/demo/` while it is off; both are drawn by the real `PortfolioHome` and `ProjectView`; data in `lib/exhbt.ts` (`demoOwner`, `demoExhbts` in the new project shape, `demoPortfolio`), kept within the product's limits by `e2e/home.spec.ts`. The notes that say what is made up are `demoNotes`, passed only by the demo's own places (`checksNote` beside every set of ticks), word for word in `e2e/example-notes.spec.ts`; those places also pass `sidebarLabels="plain"`, so the project page's sidebar names Alex only in approved words. The demo pages are noindex and out of the sitemap (`lib/seo.ts`), and the address `alex-mcneil` is reserved (`lib/hosts.ts`). The design lab and `/dev/finish` keep a made-up person (`lib/exhbt/fictional.ts`) |
| Tier checklists (pricing page, home) | `planFeatures()` in `lib/entitlements.ts`, rendered by `components/site/FeatureList.tsx` |
| The project card (methodology flow, chart, skills) | `components/exhbt/Exhbt.tsx`, `MethodFlow.tsx`, `BeforeAfterChart.tsx`; data shape and example in `lib/exhbt.ts` |
| A graph drawn from the person's own rows, and the two buttons under it ("How it was done", "Could it be luck?") | `components/graphs/Graph.tsx`, `depths.ts` and `depths-press.ts`; its sheet in the editor is `components/exhbt-editor/figures/graph/`; the engine is `lib/graphs/` and `components/graphs/draw/`. Decisions 0046 and 0057; the full list of files is in `docs/MAP.md` |
| "Is this your graph?": a graph in the student's report drawn again in our style, beside theirs, and put on the page on their yes | `components/exhbt-editor/figures/redraw/` (the sheet, "Draw it in our style", "Use my picture again"), `lib/graph-redraw.ts` (the rules), `lib/graph-maker/redraw.ts` (the reading, in a worker). Decision 0058 |
| The skill radar (the roadmap's Gaps view, home example) | `components/charts/SkillRadar.tsx`; the Now / After switch is in the same component; the rules (markers, lists) in `lib/roadmap/radar.ts`; the after-projects rule in `lib/roadmap/skills.ts`; the level scale in `lib/ai/roadmap.ts`; home data in `components/home/SkillsGapExample.tsx` |
| Plans and limits (Free, Premium, Max, Universities), tier names | `lib/entitlements.ts`; pricing page `app/(marketing)/pricing/page.tsx` |
| "We've read N UK job profiles" line | `lib/jobs/claim.ts` (shows only when `NEXT_PUBLIC_JOBS_DATASET_ROLES` ≥ 1,000) |
| Premium waitlist (interest value `premium`) | `components/waitlist/` (form + server action), `waitlist` table |
| UK jobs data (skills per role) | `lib/jobs/`; importer `scripts/import-jobs.mjs` |
| Legal text (drafts, need a solicitor) | `app/(marketing)/legal/[doc]/page.tsx` |

Copy lives next to the component that shows it. Every word follows the writing guide, `.claude/skills/no-ai-slop/SKILL.md` (decision 0041), and `npm run check:words` catches part of it.

## Connecting the real services

Each service switches on when its environment variables are set; until then the stand-in is used. Full list in `.env.example`.

| Service | Variables | Without it |
|---|---|---|
| **Supabase** (database, sign-in, files), EU (Paris, eu-west-3) live; the preview project is London | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | In-memory store (lost on restart), a password kept in memory for `/login`, and a dev sign-in link. **Production refuses to start without it.** |
| **Anthropic** (roadmap generation, `claude-haiku-5-5`) | `ANTHROPIC_API_KEYS` | Labelled placeholder roadmap |
| **Resend** (roadmap email) | `RESEND_API_KEY`, `EMAIL_FROM` | Emails go to `/dev/emails` |
| Cookie and link signing | `EXHBT_COOKIE_SECRET` | Dev default; **required in production** |
| Public URL (used in email links) | `NEXT_PUBLIC_SITE_URL` | Taken from the request |

Supabase setup:
1. Create a project in an EU region (live is Paris, eu-west-3; the preview project is London, eu-west-2) and run every file in `supabase/migrations/` in date order.
2. Under Auth, enable the email provider (password sign-in), set the Site URL, and add `https://<domain>/**` as a redirect URL: Google log-in comes back to `/auth/callback` with `?next=…` on the end, and Supabase checks the query too (`LAUNCH.md`).
3. `/login` is an email or username plus a password (`lib/password-auth.ts`), with a button to create an account. Google appears above the form on Log in and Create an account only when Supabase's own settings say the Google provider is on: the server asks Supabase's `/auth/v1/settings` and keeps the answer for 10 minutes, a failure for 1 (`lib/google-login-server.ts`), strangers may get a finished copy of the page that is up to 10 minutes old (decision 0064), and `/api/health` reports it as `google`. The button is a plain form that posts to `/auth/google`, which starts Google on the server, so it needs nothing at build time (the deploy builds without the public Supabase values). Google comes back to `/auth/callback`; a Google log-in that doesn't start or doesn't finish lands on `/login?error=google` with `next` kept (a post from another site's page keeps nothing). The cookies that hold its one-time code (Supabase's code verifiers, which the cookie policy names) last an hour at most, and `/auth/callback` deletes them all on every way out, whether Google logged the person in or not (`supabaseCookies` and `forgetCodeVerifiers` in `lib/google-login.ts`). `LAUNCH.md` has the set-up. A new account gets one confirmation email, and setting a password on an older account gets one reset email. Both are sent by the app through Resend, not by Supabase's SMTP, and their links go to `/auth/confirm` so they work on any device. The roadmap email still includes its own sign-in link (`signInLinkFor` in `lib/auth.ts`); for an address given at the gate, its "Add a project" is that same link with only `next` changed, because an account has one working link at a time. A link that doesn't verify (used, replaced or run out) goes on to `next` when the browser already has a session, and otherwise to `/login?error=link` with `next` kept, whose notice points to the newest email first and then offers a new link; Check your email after Email me a link says the same, since each new link stops the ones before it. When Supabase is busy or out of reach (a 429, a 5xx or no answer: `supabaseBusy` in `lib/auth-errors.ts`), whether the link works isn't known (after a 429 nothing was checked, so it is as it was; after a 5xx or no answer even that isn't certain): someone logged in goes on to `next`, anyone else to `/login?error=busy`, whose notice says to open the link again in a minute, without saying it still works, and offers no new link, which would stop it if it does; a password log-in then says to try again in a minute, not that the details don't match. A logged-in person never sees a log-in form: `/login`, `/login/new` and `/login/link` send them on to `next`, so changing account starts with Log out on Account (`app/(app)/login/log-out.ts`), which also takes the roadmaps that account owns off this browser's list (`forgetOwnedRoadmaps` in `lib/access.ts`), so a shared computer doesn't keep them open, and takes every copy kept in this browser out of it, everything under `exhbt-`, as Delete account does (`forgetBrowserCopies`, through `app/(app)/login/LogOutForm.tsx`). After the gate, logged out, an idea's button and What next's "Add a project" send the "Email me a link" email in one press (`components/roadmap/EmailLinkButton.tsx`, through `requestLink` and its limits), and the link comes back to the idea chosen, in view and marked (`lib/roadmap/chosen.ts`).
4. Verify your sending domain (exhbt.co.uk) in Resend.
5. When the UK jobs dataset is available, load it with `node scripts/import-jobs.mjs path/to/jobs.csv` (needs the Supabase URL and service-role key in the environment; see the header of the script for the expected columns). Until then a roadmap goes by the job's own advert, or by what the AI knows of the job. The sample roles in `lib/jobs/seed.ts` are for development only.

Then deploy. The intended route is Cloudflare building from GitHub on every push to `main`; **[LAUNCH.md](LAUNCH.md)** has the click-by-click steps. Manual alternative: `npm run deploy`, with secrets set via `npx wrangler secret put <NAME>`.

**Private preview vs public:** the site is private by default: `noindex` everywhere, `robots.txt` disallows all, and a preview bar shows. It only goes public when built with `EXHBT_PUBLIC=1` (`lib/site.ts`, `next.config.ts`). Production sets it in `wrangler.jsonc` `vars` (and the production build step must too); the preview Worker does not. In production a missing `ANTHROPIC_API_KEYS` or `RESEND_API_KEY` fails loudly (logged); it never falls back to placeholder roadmaps or the dev outbox.

## Phase 2: services and settings

Phase 2 (exhbts, the project editor, uploads and AI drafts, paid plans) is on the `phase-2` branch; the plan is `docs/phase-2.md` and the shape is in `docs/MAP.md`. Like Phase 1, it runs locally with nothing connected.

| Service | Settings | Without it |
|---|---|---|
| **Phase 2 switch** | `EXHBT_PHASE2=1`, a runtime variable (not a build one) | Always on in development and tests. In production, Phase 2 pages return 404 until it's set, so turning it off hides them without a redeploy |
| **Stripe** (checkout, billing portal, webhook) | Secrets `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`. Price ids `STRIPE_PRICE_PREMIUM`, `STRIPE_PRICE_MAX` in `wrangler.jsonc` `vars` (not secret) | Billing page can't take payments, and nothing on the site offers a price: it says "Payments aren't open yet." (`paymentsOpen()` in `lib/stripe.ts`, which counts the `price_REPLACE…` placeholders as missing). A full plan's reason offers no move to a bigger plan then: `roomToStart` in `lib/plan.ts` gives `fullWhileClosed` (`lib/payments.ts`) in its place on the chooser, the upload form, the team projects' alert and a roadmap idea's line. The e2e suite sets test values in `playwright.config.ts`; `/dev/payments?state=closed` closes payments for one browser in development |
| **Supabase Storage** | Buckets `sources` and `evidence`, both private, created by `supabase/migrations/20261114000000_phase2_schema.sql`. Uses the Supabase keys above | Uploads go to an in-memory stand-in (`/dev/upload`, `/dev/files`) |
| **The editor switch** | `EXHBT_EDITOR`, a runtime variable set in the Cloudflare dashboard, never in `wrangler.jsonc` or `next.config.ts`: `page` or `classic`, for everyone | `DEFAULT_EDITOR` in `lib/editor-kind.ts` decides: the new editor, `page` (below, "The editor switch") |
| **The exhbt switch** | `EXHBT_PORTFOLIO`, a runtime variable on the Worker, never in `wrangler.jsonc` or `next.config.ts`: `page` or `steps`, for everyone. On live it is a secret, `page` since 15 Dec 2026 | `DEFAULT_PORTFOLIO` in `lib/portfolio-kind.ts` decides: `steps`, the step builder and its nav (below, "The exhbt switch") |
| **The start's switch** | `EXHBT_START`: `quiet` or `on` (decision 0045). `on` on live | Off: `/build` is 404 and nothing else changes. An admin can open it for themselves for a day, at `/admin/try` (decision 0054) |
| **The new Home and public pages** | `EXHBT_HOME`: `on` (decision 0051). `on` on live | Off: every public page, Log in and Sign up are as they were. An admin can open them for themselves for a day, at `/admin/try` (decision 0054) |
| **Home with 12,000 planets** | `EXHBT_PLANETS`: `on` (decision 0060). Not set anywhere. It does nothing until `EXHBT_HOME` and `EXHBT_GRAPHS` are both `on` | Off: Home is as it was, and is sent nothing of it. An admin can open it for themselves for a day, at `/admin/try` (decision 0054) |
| **The new themes** | `EXHBT_THEMES`: `on` (decision 0047). `on` on live | Off: nobody is offered a new theme, and a page that has one keeps it. An admin can still turn them on for themselves, in their own browser, at `/admin/try` (decision 0054) |
| **The folder import's switch** | `EXHBT_FOLDER`: `quiet` or `on` (decision 0048). `on` on live | Off: nothing anyone sees changes. An admin can turn it on for themselves, in their own browser, at `/admin/try` (decision 0054) |
| **Projects as stories** | `EXHBT_STORY`: `on` (decision 0053). `on` on live | Off: no draft is asked for a story and no editor offers one. A project already saved as one is still drawn as one. An admin can turn it on for themselves at `/admin/try` (decision 0054) |
| **Tiles, and a page for each job** | `EXHBT_TILES`: `on` (decisions 0050 and 0049). `on` on live. Tiles need one of the new themes, so `EXHBT_THEMES` has to be on too | Off: nothing anyone sees changes, and tiles somebody has already shaped are still drawn. An admin can turn it on for themselves at `/admin/try` (decision 0054) |
| **Job links that show when they've been opened** | `EXHBT_OPENED`: `on` (decision 0059). `on` on live since 26 Dec 2026 | Off: nobody but an admin has their links' openings kept, and everyone sees views as before. An admin's links are counted, and their pages say so, whatever they have chosen at `/admin/try`. Before turning it on a second time, delete the rows decision 0059 names |
| **Affiliates** | `EXHBT_AFFILIATES`: `on` (decision 0062). In no config file, so off | Off: `/affiliates`, its kit (decision 0063) and `/with/<name>` answer 404, no footer names them, no sender is saved and no sale is counted, and the privacy and cookie pages say referrals aren't open. `LAUNCH.md` has what comes before it is turned on. An admin can try it at `/admin/try`; no sale is saved for anybody until it is on for everyone |
| **Lines for a job** | `EXHBT_LINES`: `on` (decision 0067). In no config file, so off | Off: nobody is shown or offered a line, none is written, and those already written stay with their link. `LAUNCH.md` says what goes with turning it on. An admin can turn it on for themselves at `/admin/try` (decision 0054) |
| **Refresh your page** | `EXHBT_REFRESH`: `on` (decision 0055). `on` on live since 26 Dec 2026 | Off: nobody with an earlier look is offered a new one, and a page that took one keeps it. An admin can turn it on for themselves at `/admin/try` (decision 0054) |
| **The free trial** | `EXHBT_TRIAL`: `on` (decision 0069). `on` in `wrangler.jsonc` for live, and not on the preview site, whose database has no `plan_trials` table | Off: no page mentions it, none can start, and a trial in progress is paused, so its page stops opening |

**The parts marked `on` on live went on for everyone on 24 Dec 2026, and job links that show when they've been opened and "Refresh your page" on 26 Dec.** The free trial came on 2 Jan 2027, and needs its migration applied first (`LAUNCH.md`). They are in `vars` in `wrangler.jsonc`, so every deploy from `main` sets them. To turn one off in a hurry, set it to `off` in the Worker's dashboard, which holds until the next deploy. To turn it off for good, take its line out and merge. No page that somebody has made breaks either way. `e2e/live-switches.spec.ts` pins the list and opens a finished build with exactly those settings. `EXHBT_GRAPHS`, `EXHBT_PLANETS`, `EXHBT_AFFILIATES` and `EXHBT_LINES` aren't in it: the new graphs (decision 0046), Home with 12,000 planets (decision 0060), affiliates (decision 0062) and the lines for a job (decision 0067) are for an admin who turns them on at `/admin/try` (decision 0054).

`/api/health` reports these under `phase2`: each Stripe setting (present or not, never the value), whether the Stripe key and both price ids work, whether each price's amount, currency and interval match `PRICE_PENCE`, `PRICE_CURRENCY` and `BILLING_PERIODS` in `lib/entitlements.ts` (true or false only), and whether both buckets exist and are private. None of it changes the overall `ok` yet. Fold it in when payments are meant to be live.

Prices and limits are `lib/entitlements.ts`. The Stripe dashboard steps are in `LAUNCH.md`.

Development pages for Phase 2 (all 404 in production and when Supabase is connected):
- **`/dev/portfolio?username=amara-okafor&plan=premium&count=2`**: makes a fictional exhbt with published projects and opens it. The owner is the dev sign-in user `<username>@example.com`, so sign in with that address (`/auth/dev?email=amara-okafor@example.com`) to edit the same exhbt. Add `look=night` (any look or colourway id, decision 0018), `rich=1` (every profile field and section filled in), `name=` (try a long one), `graphs=none` and `with=open-banking` to see every look with real-world content. `with` is a comma list: `with=gallery` publishes a gallery at `/p/<username>/freshers-campaign`, `with=research` a research poster at `/p/<username>/walk-and-recall`, and `with=formats` both (decision 0024).
- **`/dev/plan?plan=max&next=/exhbts`**: puts the signed-in dev user on a plan without Stripe.
- **`/dev/upload/<id>`** and **`/dev/files/<id>`**: the in-memory stand-in for Storage. Uploads PUT to the first; exhbt pages read from the second. Files are gone when the server restarts.
- **`/dev/editor?kind=page`**: stands in for `EXHBT_EDITOR` in this browser alone. `kind=classic` and `kind=default` (the variable not set) are the other settings, and an empty `kind=` clears it.
- **`/dev/portfolio-kind?kind=page`**: stands in for `EXHBT_PORTFOLIO` in this browser alone, then opens `/portfolio`. `kind=steps` and `kind=default` are the other settings.
- **`/dev/start?switch=quiet`**: stands in for `EXHBT_START` in this browser alone, then opens `/build`. `switch=on` and `switch=off` are the other settings.
- **`/dev/folder?set=on`**: stands in for `EXHBT_FOLDER` in this browser alone. `set=quiet` and `set=off` are the other settings, and `next=` says where to go.
- **`/dev/home?switch=on`**: stands in for `EXHBT_HOME` in this browser alone, then opens Home. `switch=off` is the other setting. `planets=on` and `planets=off` do the same for `EXHBT_PLANETS`. **`/dev/front`** shows the new pages' shared parts on one page. **`/dev/front/home`** draws Home under its first screen (`?story=off`, `?graphs=off`), and **`/dev/front/how`** and **`/dev/front/what`** draw the two reading pages with their project told as a story, whatever the switches say.
- **`/dev/measure`**: `?events=<name>` reads the signed-in person's events back, `?seed=<tag>` adds publishers for the admin's N1 and N2, `?gate=<plan>&tag=<tag>` runs the after-publish step for a new person on a plan, `?race=<tag>` runs it twice at once for one person, `?claim=<tag>` makes ten simultaneous first-publish claims (development only, in-memory store).
- **`/dev/admin?role=admin`**: makes the signed-in dev user an admin (`role=user` takes it back), for `/admin`, the admin's own editor switch and "Try what's next" at `/admin/try`.

### The editor switch

The edit-on-page editor (decision 0026) is the default for everyone. It was switched on for everyone on 26 Nov 2026; setting `EXHBT_EDITOR=classic` on the Worker (named "exhbt" in Cloudflare) puts everyone back without a deploy. Rory had decided on 24 Nov 2026 to launch it switched off, because three iPhone behaviours cannot be tested without a real iPhone. The rule and its one constant are `lib/editor-kind.ts`; decision 0026 has the detail, under "The classic editor: the switch, the fallback, the escape" and "Going live: switched off, then on".

- **Switched on by default.** `DEFAULT_EDITOR` in `lib/editor-kind.ts` is `"page"` (it was `"classic"` until 26 Nov 2026). `/api/health` reports what an ordinary person gets, as `editor`.
- **An admin's own switch.** An admin can turn the new editor on for themselves. On a phone:
  1. Log in with your own account, and stay on the host the address bar then shows (`www.exhbt.co.uk`, or `app.exhbt.co.uk` once `EXHBT_TOOL_HOST` has moved the tool there). Sign-in and this choice are both kept per host.
  2. Open `/admin` on that host. If the board opens, the account is an admin there; if the page is not found, it is not, and the button will not be there.
  3. Open "Your projects" (on a phone it is under Menu in the site's header, or go to `/exhbts`) and open any project. It opens in the classic editor.
  4. Near the top of the page, under the site's header and the teammates line and above "Edit project", is a line that starts "Admins only". Press "Try the new editor" in it.
  5. That project, and every one opened in that browser afterwards, is in the new editor.
  6. To go back: the three dots at the end of the editor's own bar (not Menu in the site's header), then "Use the classic editor", the last item. That is remembered too.

  Nobody who is not an admin is sent the button, and the cookie that remembers the choice counts for nothing in their browser: whether the person signed in is an admin is checked on every request.
- **On for everyone.** Done on 26 Nov 2026 in the code: `DEFAULT_EDITOR` is `"page"` and `SHIPPED_DEFAULT` at the top of `e2e/editor-admin-switch.spec.ts` matches it (the one test that pins the default). `EXHBT_EDITOR=page` on the live Worker in the Cloudflare dashboard would do the same with no deploy. `keep_vars` in `wrangler.jsonc` keeps a variable set there through a deploy; read `editor` in `/api/health` after a deploy.
- **Everyone back to the classic editor.** Set `EXHBT_EDITOR` to `classic`. It needs no deploy and works after either way of switching on. An admin's own choice still comes first.

`npm run dev` serves the classic editor, as the live site does. To work on the new one, put `EXHBT_EDITOR=page` in `.env.local`, or open `/dev/editor?kind=page` once in the browser.

Where Phase 2 lives:

| You want to change… | Go to |
|---|---|
| Blocks, limits, word count | `lib/exhbt/blocks.ts` (decisions 0007 and 0009) |
| How a project looks | `components/portfolio/ProjectView.tsx` |
| A project's layout (case study, gallery, research) | `lib/exhbt/formats.ts`, `lib/exhbt/layouts.ts` (the order and rows), `components/portfolio/LayoutMain.tsx` with `layout-rows.ts` (the renderer), `components/editor/LayoutPicker.tsx` (decision 0024) |
| The editor | `app/(app)/exhbts/[id]/edit/`, `components/exhbt-editor/` (the page itself, decision 0026; `css/` holds each owner's styles), `components/editor/` (the classic editor, for one release) |
| Which editor a person gets | `lib/editor-kind.ts` (the rule and `DEFAULT_EDITOR`), `lib/editor-kind-server.ts`, `app/api/exhbts/editor/route.ts` (an admin's own choice) |
| Adding a project: the two ways to start and the layouts | `app/(app)/exhbts/new/` (`Chooser.tsx`, `LayoutGallery.tsx`), `lib/add-exhbt.ts` |
| Uploads and AI drafts | `app/(app)/exhbts/new/` (`DraftForm.tsx`, at `?start=draft`), `lib/uploads.ts`, `lib/files.ts`, `lib/ai/exhbt-draft.ts`, `lib/exhbt/verify.ts` |
| A folder of projects into drafts (off) | `app/(app)/exhbts/new/folder/`, `lib/folder/` (decision 0048) |
| The step builder, at `steps` (profile, look, projects, address) | `app/(app)/portfolio/` (decision 0016); its state and saving are also what the editor below uses |
| The exhbt editor at `page` (the page itself, edited where it sits) | `components/portfolio-editor/` (decision 0031): `runtime.ts` (state, saving, Undo, sheets), `adapter.tsx` (what the page's slots draw), `bar/`, `sheets/`, `sections/`, `tiles/`, `phone/`, `css/` |
| Which structure a person gets, the nav, where sign-in lands | `lib/portfolio-kind.ts` (the rule and `DEFAULT_PORTFOLIO`), `lib/portfolio-kind-server.ts`, `lib/landing.ts`, `components/site/app-nav.ts`, `app/api/portfolio/editor/route.ts` (an admin's own choice) |
| Exhbt pages | `app/(portfolio)/` (hosts: decision 0001; the subdomain routing is being built separately) |
| Billing, and "Check your order" before somebody pays | `app/(app)/account/billing/`, `lib/plan-facts.ts` (every word about what a plan costs, how it renews and how to end it), `lib/plan-move.ts` and `lib/plan-move-server.ts` (moving from Premium to Max, [decision 0068](docs/decisions/0068-moving-to-max.md)), `lib/stripe.ts`, `app/api/stripe/webhook/route.ts` |
| The reminders before a plan renews | the hourly job: `triggers` in `wrangler.jsonc`, `worker.mjs`, `lib/clock.ts`, `app/api/plan-reminders/route.ts`, `lib/plan-reminders.ts` |
| Which plan someone is on | `lib/plan.ts` (`getPlan`), rules in `lib/plan-rules.ts` |

### The exhbt switch

One switch carries the one-page exhbt editor and the new structure together (decision 0031), so both reach people on the same day and one change takes both back. It is `DEFAULT_PORTFOLIO` in `lib/portfolio-kind.ts`, which is still `"steps"`; on live, `EXHBT_PORTFOLIO` has been `page` since 15 Dec 2026, so everyone there gets the one-page editor (below, "Switched on"). `EXHBT_PORTFOLIO` (`page` or `steps`) on the Worker overrides it for everyone with no deploy; anything else, or nothing, leaves the constant to decide. `SHIPPED_DEFAULT` at the top of `e2e/portfolio-switch.spec.ts` pins the constant: change both in one commit. `/api/health` reports what an ordinary person gets, as `portfolio`.

What each setting means:

| | `steps` (the constant) | `page` (live since 15 Dec 2026) |
|---|---|---|
| `/portfolio` | The step builder (You, Your look, Your exhbt, Publish) | The page itself, edited where it sits (`components/portfolio-editor/`) |
| Signed-in nav | Your exhbt, Projects, Roadmaps | Your exhbt, Roadmaps |
| After sign-in | `/roadmap` for log-in, `/account` for sign-up and password | `/portfolio` for all three, unless `next` says otherwise |
| `/exhbts` | The list | Redirects to `/portfolio`, query kept |
| `/exhbts/new` | The chooser | "Add a project to your exhbt", with "Your exhbt" as the way back |
| Project editor's way back | The projects list | Your exhbt, and a first publish returns there |
| Job links and the team | A section of the step builder, and a panel on the projects list | Opened from the editor's bar; a person with a job link also has each link's page beside the exhbt, edited where it sits (`components/portfolio-editor/jobs/`) |

Visitors' pages are the same at both settings.

- **An admin's own switch.** An admin sees "Try the new editor" on the step builder; it is remembered in their browser (a cookie, honoured only while the signed-in person is an admin, checked on every request). In the editor's menu, "Use the step builder" is for this visit (`?builder=steps`, also where the editor's crash fallback reloads to), and an admin also gets "Go back to the step builder for good" for this browser.
- **In development.** `/dev/portfolio-kind?kind=page` stands in for `EXHBT_PORTFOLIO` in this browser alone (`kind=steps`, or `kind=default` for the variable not set). Then sign in as the dev user and open `/portfolio`; `/dev/portfolio?username=amara-okafor&plan=premium&count=2` makes an exhbt with projects to arrange.
- **Switched on.** On 15 Dec 2026 at 10:13 UTC the switch went on for everyone on live: `EXHBT_PORTFOLIO=page`, set as a secret-type variable on the live Worker through Cloudflare's API (live Worker version 67cdb5ce; the version before it is 733fc89a). The founder waived the trial under R3 in `docs/briefs/portfolio-first/README.md` ("live for everyone to see, no questions"). R3's steps 2 and 3 were not done before it either: the preview's database was paused, and no fresh test account was made on live (the README records each step). A deploy from `main` keeps the secret, and `/api/health` says `"portfolio": "page"`. To make `page` the default in the code, change the constant and `SHIPPED_DEFAULT` together. Back to the step builder for everyone, with no deploy: set that secret to `steps`, or delete it (the constant is `steps`).
- **The first-run strip** (`components/portfolio-editor/bar/strip.tsx`, decision 0035; the note about the new names takes its place until it is closed, decision 0044) calls the page the person's exhbt and the work on it a project. "Hide this" is kept in a first-party cookie, `exhbt_strip_hidden`, named in the cookie policy. The page writes it and the server sends it again (`POST /api/portfolio/put-away`), because Safari drops a cookie a page wrote after seven days. "Show the guide" in the bar's More menu clears that cookie and draws the strip again. The offer of a new look (decision 0055) stands in the same place, and waits until the strip and the note are gone. Its "Not now" goes to the same address, which stores the answer on the page too.

## Known limits and decisions

- **Page views say what came before them** (decision 0061, since 26 Dec 2026). Each keeps the page of ours before it, the name in our link (`?via=poster-leeds`) and whether the page was missing, and each step of the start is a page of its own. A press to our other host is a row called `page_next`. Rows are kept by the hour and hold no number for a visit or a person, and nobody's name can be in one: every path comes from the list in `lib/our-pages.ts`. **Add a page there when you add one to `app/`**, or `e2e/page-counts-rules.spec.ts` fails. A script that sends somebody to the other host calls `countLeaving(href)` first (`components/site/count.ts`). Read the rows with `lib/page-flow.ts`, never by hand: it knows what "?" means and which rows are too old to ask. **A link's name counts only once it is in `LINK_NAMES`** (`lib/page-counts.ts`), so add it there before the link goes out, and never a person's.
- **Hosting plan:** the site needs **Workers Paid ($5/month)**. Cloudflare's free plan gives a request 10 ms of processor time, and drawing one of our pages takes 14 to 31 (measured on 28 Dec 2026, [decision 0064](docs/decisions/0064-copies-at-the-edge.md)). A page over the limit can fail with "Error 1102". A version keeps the limit of the plan it was uploaded on, so run the **Deploy** workflow once after moving. CV parsing already happens in the browser to keep server work light.
- **The Worker's memory:** Cloudflare gives it 128 MB, and starts it afresh past that. Three things keep it below. The text of the program is held at one byte a letter (`scripts/one-byte.mjs`). No page is made by the build and kept by Next, because each time the live site made one again some of the memory was gone for good (`dynamic` in `app/layout.tsx`). And strangers get finished copies of the public pages from Cloudflare's edge, a minute old at most on a busy page (`worker.mjs`, `lib/edge-copies.ts`, [decision 0064](docs/decisions/0064-copies-at-the-edge.md)); a change is seen after the next deploy at once, and `EXHBT_COPIES` set to `off` in the Worker's dashboard draws every page again. A new public page needs its address in `PAGES` there. The deploy reads the memory after asking for every page (`npm run check:built`).
- **The size of the program:** it is 8.1 MB zipped and 38 not zipped (26 Dec 2026); the deploy's log gives both as "Total Upload". Cloudflare takes 64 MB, not zipped, but the text lies in the Worker's memory, so ours stops at less. Next builds the server's code three times over, so `next.config.ts` keeps one copy of the graph engine for all three and leaves out what runs only in a browser: the readers of PDF and Word files, and the half of the engine that makes a graph from them. A server file that asked for one would get an empty module (`e2e/graphs-switch.spec.ts` holds that none does). `check:parts` weighs every build and stops one that is too heavy. For the same reason the engine keeps its question about the finished pictures in `lib/graphs/eye-ask.ts`, which loads nothing but zod; the server reads that file and never `lib/graphs/eye.ts` (`e2e/graphs-calls.spec.ts`). Next also gives a file another loader for each kind of asker, which would make a second copy inside the one: all of the engine goes through one loader, and a build that still holds a file of it twice stops with that file's name.
- **Email links expire** (Supabase default: 1 hour). After that, the email tells people to open the roadmap URL and log in with their email, which works.
- **Marketing consent** is an unticked opt-in at the project-ideas gate, stored as `pending_marketing_opt_in` on the roadmap and copied to the profile on sign-in. Every email has an unsubscribe link (`/api/email/unsubscribe`, signed token, also one-click). Have the privacy policy reviewed before sending any marketing.
- **Fake emails are accepted** (the roadmap shows without verifying the address). That was a product decision; rate limits contain abuse.
- **Scanned-image PDFs** have no text to read; the builder asks people to paste instead. There's no OCR.
- **JavaScript is required** for the builder (steps and CV reading are client-side). Server-side file parsing was removed to keep the Worker small and fast.
- **Phase 1 has no checkout:** the pricing page and the roadmap's last screen collect a waitlist for Premium (`waitlist` table). With Phase 2 on, they point to the plans and checkout instead.
- **The jobs seed is illustrative.** Its skills are placeholders, so only development reads it (`lib/jobs/index.ts`); confirm the dataset's licence allows this use before importing.
- **Per-employer links** are a path on the person's host, with a short random suffix so the company name cannot be guessed. See `lib/hosts.ts`.

## Tests

`e2e/` (Playwright, run by CI in `.github/workflows/ci.yml`):
- `phase1.spec.ts`:
  - job pre-fill, `/start` entry, per-step validation, Back keeps answers
  - jobs data shapes the gaps; Premium waitlist
  - instant result through the free views to the project-ideas gate, then the plan
  - the gate's CV prefill and validation; swapping ideas until it's your plan
  - email in the outbox, with a working sign-in link
  - other-browser protection
  - email sent once
  - Free monthly limit, unsubscribe
- `password-login.spec.ts`: create an account, log in with the email or the username, and set a new password from the reset link; Log in's notices for a link that no longer works, a link Supabase was too busy to check, and a Google log-in that didn't finish; an old link with and without a session; no log-in form for someone logged in; Log out, and the account's roadmaps going with it; the API's "Log in" answers; the log-in and email limits, decided directly and on the forms; when Supabase counts as busy, decided directly and on auth-js's own errors
- `google-login.spec.ts`: whether Google is offered (Supabase's own setting, decided directly; the server's question to Supabase with a stand-in: the anon key, the 2.5 second limit, an answer kept 10 minutes and a failure 1); `/auth/google` without Supabase (`next` kept or replaced, a post from another site refused); the button pressed with and without the page's script (`/dev/google`); no Google on either log-in page here; and `/api/health`'s `google`
- `ways-in.spec.ts`: the ways into an account a new person meets ("Build your exhbt", a roadmap idea's one press after the gate and the way back to that idea, What next's, the roadmap email's "Add a project", Check your email), each with the address filled in and the way back kept; an idea's press past the email limit, refused beside it; on the desktop and, by touch, on the `touch` project
- `roadmap-advert.spec.ts`: a job's advert pasted into the builder reaches the AI whole, nothing over a limit is cut, and an affiliate's name goes from their link through the roadmap and its email to Billing. `roadmap-advert-rules.spec.ts` has the same rules without a page.
- `a11y.spec.ts`: axe WCAG 2.1 AA on every public page, every builder step and every result view.
- `responsive.spec.ts`: the home CTA is above the fold on desktop and phone; no sideways scrolling.
- `preview.spec.ts`: private-preview noindex, robots and banner.

- Phase 2: `phase2-account.spec.ts` (usernames, profile), `phase2-portfolio.spec.ts` (blocks, plan rules, exhbt pages), `phase2-draft.spec.ts` (uploads, AI draft), `auto-figure.spec.ts` (the figure picked from an uploaded PDF: the work's own graph taking the place of the drafted one, scans, and the line the editor says after a draft), `phase2-editor.spec.ts` (editor, publish), `phase2-billing.spec.ts` (Stripe), `phase2-hardening.spec.ts` (account export, privacy and terms), `key-order.spec.ts` and `r2-fixes.spec.ts` (both below). A graph from a person's own files: `graphs-planning.spec.ts` (each call and each way it can fail, with no page), `graphs-making.spec.ts` (from the form to the editor) and `graphs-start.spec.ts` (from the start, and on after its page is left).
- The edit-on-page editor (decision 0026): `editor-inplace.spec.ts` (every field typed in place and stored at its path, the jump to each kind of issue path, Undo, files, publishing in order, the editing page against the visitor's box for box in every look, axe), `editor-smooth.spec.ts` (the smoothness checks that gate CI: one render per key, nothing moving on focus), `editor-classic.spec.ts` (the switch, the escape and the crash fallback), `editor-admin-switch.spec.ts` (the new editor switched off for everyone, an admin's own switch, `EXHBT_EDITOR` both ways, and what `/api/health` reports). The suite's server runs with `EXHBT_EDITOR=page` (`playwright.config.ts`), so every spec tests the new editor, which everyone gets, and `editor-admin-switch.spec.ts` sets the switched-off state for its own browser. Their page object is `e2e/page-editor.ts`, which holds `EDIT_ONLY_IN_FLOW`, the one list of what is in the flow in the editor only. `/dev/editor-timing` draws the editor on a sample with no sign-in, for the box tests and the timing script.

Tests run with no services connected, in the build folder `.next-e2e`, so they can run while `npm run dev` is up. By default they start a dev server. With `E2E_BUILT=1` they build the site first and test that, which is what CI does: the build is made like the live one, except that the app's own files read `NODE_ENV` as `test`, so the `/dev` routes and the stand-ins answer (`next.config.ts`). Before a test starts, `scripts/check-parts.mjs` checks that every page of that build has all its parts, and makes the build once more if not. A dev server compiles pages while a test waits and holds every server action on every page, so it can hide a fault that people meet on the live site.

**The test server starts with what the live site has.** `playwright.config.ts` reads the parts that are on for everyone from `vars` in `wrangler.jsonc` (`liveParts` in `e2e/live-vars.ts`), so a test meets the pages people meet, and turning a part on or off there changes what the tests run against. A test of a page or a rule that one of those parts replaced says so with `AS_IT_WAS` (a whole file or describe) or `asItWas(page)` (one test), from `e2e/as-it-was.ts`. Both set the development cookies, which win over the variables, so call `asItWas(page)` again after `clearCookies()`. When an old page goes, its tests go with it. To run the suite with a part off, set its variable yourself: `EXHBT_TILES=off npx playwright test`.

**The in-memory store keeps a doc's keys in the order they were written; the live database does not.** A project is kept in a jsonb column, and Postgres hands each object's keys back shortest first, then by their bytes. So never compare a stored doc, or part of one, with something built or kept another way as JSON text (`JSON.stringify(a) === JSON.stringify(b)`): it passes every test here and is always false on the live site. That is how the figure route came to leave the drawn graph beside the work's own (decision 0025, second review). Compare by what the two hold: `sameJson` in `lib/json.ts`, `sameChart` for graphs, `sameBlock` for a drafted block. `e2e/key-order.spec.ts` covers each such comparison with the stored doc in the database's key order (`jsonbOrder` in `e2e/jsonb.ts`; seed it through `/dev/parity`, which stores a doc exactly as given). One of its tests puts docs through a real jsonb column in a throwaway Postgres, and checks that `jsonbOrder` matches it; it is skipped, with the reason printed, on a machine with no Postgres server installed.

`r2-fixes.spec.ts` covers the other fixes from the two reviews of release 2 (decision 0025), and two of them are easy to undo by accident. A new figure's caption is cut to the layout's word limit, and back to an earlier sentence or clause end only when that keeps two thirds of the limit: the rule and what doesn't count as an end are at the top of `lib/figures/caption.ts`, and it never runs on a caption already stored. `/api/exhbts/figure-pick` counts a pick before the AI call, because counted afterwards every request that overlapped got through, and gives it back only when the call failed before the service answered (`neverAnswered` in `lib/ai/failure.ts`, which is true of an `AIFailure` whose reason is `service`; `returnEvent` in `lib/store.ts`). So that the tests can see what is counted, the stand-in reads the file's name: `pick-fails` fails as an unanswered call does, `pick-unusable` as an answered one with nothing usable, and `pick-slow` takes two seconds so that requests overlap.

The e2e tests use the stand-in for every AI call, so they say nothing about how well the model does. Two evals measure that with the real model, and never run on a push because each run is paid for: the draft eval (`npm run eval:drafts`, `evals/exhbt-draft/README.md`) and the figure eval (`npm run eval:figures`, `evals/figure-pick/README.md`). Both run from the Actions workflow "Exhbt draft eval", which asks which suite to run.

To run the suite beside another one (a second worktree, or a dev server on the default port), give it its own port and keep it to one browser at a time:

```bash
E2E_PORT=3236 npx playwright test --workers=1
```

**AI request shapes are checked against the real API, not by these tests.** Every AI call asks for a structured answer: the API compiles its JSON schema into a grammar first, and refuses a schema that is too large with a 400. The tests use the stand-in AI, which never sends a request, so they can't see a refusal; that is how drafting broke on 17 Nov unseen (decision 0029: the shapes the API accepts today imply drafts failed from 17 Nov; that has not been checked against the live log). `scripts/probe-ai-shapes.ts` (`npm run probe:ai`) sends each module's own `output_config` with a one-line prompt and a tiny `max_tokens`, and fails if any is refused. It also checks "draft with planned growth", the draft with the fields already built for later releases, so a release can't take the draft over the limit unseen. Nothing starts it automatically: `.github/workflows/ai-shapes.yml` runs it only when a person starts that workflow by hand (Actions tab > "AI request shapes" > Run workflow), and the draft eval, also started by hand, runs it first. Automatic runs were switched off on 23 Nov 2026 at the owner's request (Rory), after test runs used up the key's monthly allowance; before that the workflow was set to run on every push or pull request that changed `lib/ai/`, the layout or graph lists, the probe or the lockfile, and weekly. Run it before a release that changes anything under `lib/ai/` or a schema it uses, such as the layout and graph lists, and only with Rory's say-so, having said the cost first; the key answers only what nothing else can (decision 0029). One run uses the `ANTHROPIC_API_KEY` secret and starts both of the workflow's jobs: the probe, at a fraction of a penny, and the token-room check below, whose cost is at the top of its script. Name the calls you changed in the run's "only" box and it measures those alone, for a penny or two. `npm run probe:ai -- --dry` prints each schema's size with no key; `--explore` adds the measuring ladders. When you add a field to an AI answer, keep it non-null (empty string, empty list or false) and check the count `--dry` prints against the limit in decision 0029; that makes no API call, and the probe itself runs before the release, as above.

**Each call's `max_tokens` must hold the model's thinking as well as its answer.** `scripts/measure-ai-room.ts` (`npm run measure:ai`) sends each call's own request (the `...Request` builder beside it) with a typical and a heavy input, three times, and prints the cap, the stop reasons and the tokens used. It reads each answer the way the app does (`structuredCall`, below) and fails if one couldn't be read: cut off, the wrong shape, refused or a service error. The same workflow runs it, by hand only and under the same rule (the calls and what they cost are at the top of the script); its weekly run was switched off with the others on 23 Nov 2026. A longer prompt makes the model think for longer, so measure a call again whenever its prompt changes: the job match was cut off half the time for a day because nobody had (decision 0029). When you change a prompt or a cap, keep each cap at least three times the largest total measured, but never above `SDK_NONSTREAMING_MAX_TOKENS` in `lib/ai/model.ts` (about 21,333 with SDK 1.6.0, the most a call that doesn't stream may ask for); the draft's 21,000 is just under three times its largest for that reason (decision 0029). Have the workflow run before the release to check that still holds; `npm run measure:ai -- --dry` prints each request's cap and size with no API call.

**Failed AI calls are visible.** Every structured call goes through `structuredCall` (`lib/ai/call.ts`), which repairs what the API couldn't enforce and throws an `AIFailure` (feature, reason, tokens) when it fails. Callers log it with `recordAIFailure` (`lib/ai-failures.ts`) as a failure event with no text from the person or the model; the admin panel's "Failed AI calls" shows each feature's failures, why, and the tokens and cost they spent, and a person gets at most 5 failed calls a day of a draft, a rewrite, an intro, an idea swap, a job match or a roadmap (decision 0029, "Failing softly and visibly"). Only failures the service answered, or that nobody foresaw, count towards that: a call the service never answered (the key out of credit, the API down) is recorded without the key the limit counts by (`recordAIFailure`), so the panel shows it and nobody is locked out by an outage. File reads and project ideas were already bounded another way, and so is a figure pick: it is counted before the call and given back only when the service never answered (the paragraph on `r2-fixes.spec.ts` above), and its failures are recorded like the rest. The reason `service` means that and nothing else: `structuredCall` gives it only to the request itself failing, and anything else the SDK throws is recorded as `error`, with its cause in the Worker's log. In development, "stand-in: fail" in a draft's notes plays a cut-off draft, "stand-in: unanswered" a draft the service never answered, the cues at the top of `lib/ai/graph-stand-in.ts` each way a graph can go wrong (its four calls are in decision 0046), and "long-scan" in a scanned file's name plays a cut-off read.

On a machine with Chromium already installed (Claude Code cloud), add `PW_CHROMIUM_PATH=<path to chrome>`. The full suite takes about an hour and a half on one machine; CI splits it over six. If the dev server adds a `.next-*/types` line to `tsconfig.json` while it runs, don't commit it.

## What comes next

Phase 2 is above. Per-job links on Max are built and their public page is connected (`JOB_LINKS_LIVE`). Still to come: the subdomain routing (being built separately; decision 0001), and the originality check, which no plan lists until `ORIGINALITY_CHECK_LIVE` is true in `lib/entitlements.ts` (until then the home page notes that it isn't part of the plans yet). The decisions are in `docs/decisions/`.
