# Launch checklist: private preview

This puts Exhbt live on a private Cloudflare address (`https://exhbt.<your-account>.workers.dev`), with the real database, AI and email. It stays **hidden from search engines** and shows a "Private preview" bar until you choose to go public (see the end).

About 30–45 minutes. You'll paste keys into each service's dashboard; **never paste keys into chat or commit them to GitHub.**

Dashboards change their wording from time to time. If a label below doesn't match exactly, look for the closest equivalent.

---

## 1. Anthropic (writes the roadmaps) · ~5 min

1. Go to **console.anthropic.com** and sign up.
2. **Billing:** add $5–10 of credit. A roadmap costs roughly $0.001, so this lasts a long time.
3. Optional: **Limits:** set a monthly spend limit (e.g. $10).
4. **API keys > Create key**, name it anything you like (e.g. `exhbt`). Copy it somewhere safe for step 4. → this is `ANTHROPIC_API_KEYS`

## 2. Supabase (database and sign-in) · ~10 min

1. Go to **supabase.com**, sign up, and create a **New project**:
   - Name: `exhbt`
   - **Region: the live project is in Paris (eu-west-3), in the EU, and the privacy policy says so. If you ever create a new live project, pick an EU region and keep the policy in step. The separate preview project is in London.**
   - Save the database password in your password manager. You won't need it for this checklist.
2. When the project is ready, open **SQL Editor > New query**:
   - Open `supabase/migrations/20261105000000_init.sql` in this repo on GitHub, copy all of it, paste it, and press **Run**. It should say "Success".
   - Do the same with each remaining file in that folder, **in date order**: `20261106000000_phase1.sql`, then `20261106120000_meeting_updates.sql`, then `20261106150000_tiers_and_methodology.sql`, then `20261110000000_project_ideas.sql`, then `20261112000000_cv_read.sql`.
   - If a file fails with `relation "roadmaps" does not exist`, an earlier file hasn't been run in this project: start again from `20261105000000_init.sql`. A failed file changes nothing, so it's safe to run again once fixed.
   - Optional, when you have it: load the UK jobs dataset (see `HANDOFF.md`). Until then a roadmap goes by the job's own advert, or by what the AI knows of the job.
3. **Project Settings > API (or API Keys)**. Copy three values:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` / publishable key → `NEXT_PUBLIC_SUPABASE_ANON_KEY` (safe to be public)
   - `service_role` / secret key → `SUPABASE_SERVICE_ROLE_KEY` (**keep secret**; it can read everything)

You'll come back to Supabase in step 5 once you know the site's address.

## 3. Resend (sends the roadmap emails) · ~5 min, plus domain setup

1. Go to **resend.com**, sign up, then **API Keys > Create**, with "Sending access". → `RESEND_API_KEY`
2. **Who can receive email:**
   - **Without your own domain**, Resend only delivers to the address you signed up with. Use `EMAIL_FROM` = `Exhbt <onboarding@resend.dev>`. Friends can still use the site and see their roadmap on screen; only their email copy won't arrive.
   - **To email anyone**, verify **exhbt.co.uk**: in Resend use **Domains > Add domain** and add the DNS records it shows you at your domain registrar or in Cloudflare DNS. The sender, `EMAIL_FROM` = `Exhbt <hello@exhbt.co.uk>`, is already set in `wrangler.jsonc`, so don't add it in Cloudflare.
   - **Google Workspace is fine alongside this.** Resend sends from a subdomain it gives you (e.g. `send.exhbt.co.uk`), so your Workspace inboxes and MX records are untouched. Make sure `hello@exhbt.co.uk` exists in Workspace, because the site tells people to email it.
3. Sign-in emails from `/login` go through Resend too, sent by the app, so Supabase's own SMTP settings aren't needed. Their links work on any device.

## 4. Cloudflare (hosting) · ~10 min

1. **Upgrade to Workers Paid ($5/month)** under Workers & Pages > Plans. The free plan's limit on processing time is too tight for this app: drawing a page takes up to three times what it allows, and a page over the limit can fail with error **1102**. If you upgrade after the first deploy, run the **Deploy** workflow again, because a version keeps the limit of the plan it was uploaded on.
2. **Workers & Pages > Create > Import a repository.** Connect GitHub and choose **`RCaborn/Exhbt`** (it was called `RCaborn/Terna` before the rename).
3. Settings on that screen:
   - Project name: **`exhbt`** (must match `"name"` in `wrangler.jsonc`)
   - Production branch: **`main`**
   - Build command: `npx opennextjs-cloudflare build` (**not** plain `npm run build` — OpenNext calls that itself for the Next step; pointing both at OpenNext recurses until the job is killed)
   - Deploy command: `npx opennextjs-cloudflare deploy`
   - If an existing Worker fails with "Could not find compiled Open Next config", fix the Build command under **Settings > Build**, then retry under **Deployments**.
   - Backup path: GitHub Actions workflow **Deploy** on `main` (builds the Worker, checks that every page has all the parts it uses, runs it there, asks it for every public page and reads its memory, and uploads it only when each one answers and the memory is within its limit). Repo secrets needed: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`. The Supabase URL is set in `wrangler.jsonc` and the keys are read at runtime from the Worker's secrets, and `keep_vars` stops a deploy from wiping variables set in the dashboard. Open `/api/health` after any deploy: it lists any setting that's missing. `npm run check:live` asks the live site for the same pages. Run it by hand after a deploy: Cloudflare turns GitHub's machines away with a 403, so it can't be a step there. Once in a long while Next leaves a part off a page's list, and that page then fails for everybody, so a build with a part missing is made once more by itself (`scripts/check-parts.mjs`).
4. Click **Deploy**. The first deploy will build but won't work yet (no keys). That's expected.
5. In the new Worker, open **Settings**:
   - **Build > Variables and secrets** (used while building): nothing to add. `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are no longer needed here: the server reads both while running, Google log-in included, and nothing in the browser's code reads them. If they are already there, they may be used in place of the running values, the URL in `wrangler.jsonc` and the key in the table below (Next.js can write a build variable whose name starts `NEXT_PUBLIC_` into the server's code too), so keep them the same as those, or delete them.
   - **Variables and Secrets** (used while running). Add each of these as type **Secret**:

     | Name | Value |
     |---|---|
     | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | from step 2 |
     | `SUPABASE_SERVICE_ROLE_KEY` | from step 2 |
     | `ANTHROPIC_API_KEYS` | from step 1 |
     | `RESEND_API_KEY` | from step 3 |
     | `EXHBT_COOKIE_SECRET` | a long random string, see below |

     For `EXHBT_COOKIE_SECRET`, on a Mac open Terminal and run `openssl rand -base64 32`, then paste the output. Or generate a 40+ character random password in your password manager.

     `NEXT_PUBLIC_SUPABASE_URL` isn't in the table because `wrangler.jsonc` sets it, under `vars`, so there's nothing to add for it here. If you made a new Supabase project in step 2, change it there to that project's URL, on a branch.
6. No rebuild is needed any more: this step used to rebuild the site with the build variables, which step 5 no longer adds. `/api/health` shows `false` beside any setting the running site can't see.
7. Note the address shown, e.g. `https://exhbt.yourname.workers.dev`.
8. Optional: add `NEXT_PUBLIC_SITE_URL` = that address as a secret, under **Variables and Secrets** as above. This makes links in emails use it exactly. Not as a build variable: only the server reads it, and a build value would be written into the server's code (see step 5) and used in place of the secret.

## 5. Back to Supabase · ~2 min

**Authentication > URL Configuration**:
- Site URL: your `workers.dev` address
- Redirect URLs: add `https://exhbt.yourname.workers.dev/**`. Google log-in comes back to `/auth/callback` with `?next=…` on the end, and Supabase checks the whole address against this list, query included, so an entry of the bare `/auth/callback` path doesn't cover it.

**Google log-in** (optional). The site starts Google on its own server (`app/auth/google/route.ts`) and asks Supabase whether Google is on, so nothing has to be set at build time and no deploy is needed. For the live site:

1. In Google Cloud, **APIs & Services > Credentials > Create credentials > OAuth client ID**, type **Web application**. Under **Authorised redirect URIs** add `https://<project-ref>.supabase.co/auth/v1/callback`, where `<project-ref>` is the part before `.supabase.co` in `NEXT_PUBLIC_SUPABASE_URL` in `wrangler.jsonc`. Keep the client id and secret it gives you. On the OAuth consent screen (in newer consoles, **Google Auth Platform > Audience**), the user type must be **External** and the app published (**In production**): while it is in **Testing**, only the test users listed there can log in, so your own Google log-in can work while students are turned away.
2. In Supabase, **Authentication > Sign In / Providers > Google**: switch it on and paste that client id and secret. The same email should stay one account: turn on automatic linking if Supabase offers it.
3. In Supabase, **Authentication > URL Configuration**: set the Site URL to `https://app.exhbt.co.uk`, and under Redirect URLs add `https://app.exhbt.co.uk/**`. Google comes back to `https://app.exhbt.co.uk/auth/callback?next=…`, and Supabase checks the whole address, query included, so an entry of just `https://app.exhbt.co.uk/auth/callback` doesn't cover it. (Supabase's own auth library says the query counts; how far `/**` reaches is Supabase's wildcard rule, which nothing in this repository checks.) If Google sends someone back to the home page without logging them in, this entry is missing.
4. Wait about 20 minutes. The Google button then shows by itself on `/login` and `/login/new`. Strangers may be handed a finished copy of those pages that is up to 10 minutes old (decision 0064), and each server keeps Supabase's answer for 10 minutes, or for 1 minute when Supabase didn't answer (no answer within 2.5 seconds, an error, or a reply it can't read), then asks again. `/api/health` says which: `"google": true` once it's offered. `"googleAnswer"` says what that server last heard: `"on"`; `"off"`, when Google is switched off in Supabase; or `"no answer"`, when Supabase didn't answer (that server asks again a minute later; a server with no Supabase settings says `"no answer"` too). Switching Google off in Supabase hides the button the same way, and email and password work throughout.
5. **To check (not confirmed):** Supabase's **Allow new users to sign up** setting should be on. With it off, a person's first Google log-in may be refused while `/api/health` still says `"google": true`. Email and password accounts may not show the problem: the site makes them through Supabase's admin API (`lib/password-auth.ts`), not through Supabase's own sign-up.

`"google": true` means only that the provider is switched on in Supabase, not that the client id, the secret, the redirect addresses or the sign-up setting above are right. To check those, log in once in a private window at `https://app.exhbt.co.uk/login`, with a Google account that has never logged in to Exhbt.

## 6. Try it

1. Open your address in a private window. You should see the **"Private preview" bar**.
2. Build a roadmap with **your own email**. You should get:
   - a real roadmap (not "Development preview: placeholder content")
   - an email titled "Your roadmap to …"
3. Open the email on your phone and press **See your full roadmap**. It should sign you in and open the same roadmap.
4. In Supabase **Table Editor > roadmaps**, your roadmap row should be there.

Then tell Claude the address. It can run a fuller automated check against the live site.

**If something's wrong:** in Cloudflare open the Worker's **Logs**. A missing key shows a clear message such as `ANTHROPIC_API_KEYS is not set.` The log holds errors and the lines our own code writes, for seven days. It has no line for each visit, because the privacy page says a page view is kept without an IP address (decision 0021).

---

## Stripe (payments, Phase 2) · ~20 min

Payments stay off until Phase 2 is switched on. With Phase 2 on they stay closed until both keys below are set and both price ids are real ones, not the `price_REPLACE…` placeholders: until then nothing on the site offers a price, and Billing, the plans on the home and pricing pages, and every upgrade note say "Payments aren't open yet." (`paymentsOpen()` in `lib/stripe.ts` decides). Do all of this in Stripe's **test mode** first (the toggle at the top of the dashboard), try it, then repeat in live mode with the live keys and ids.

1. Go to **stripe.com** and create an account for the business. Set the account's currency to **GBP**.
2. **Product catalogue > Add product**, twice:
   - **Premium**: one recurring price, **yearly**, £9 GBP.
   - **Max**: one recurring price, **yearly**, £20 GBP.
   Both are yearly (Rory, 25 Dec 2026; decision 0006). The site reads both from `PRICES` and `BILLING_PERIODS` in `lib/entitlements.ts`, and the code does not set an interval itself: Checkout charges whatever interval the Stripe price has.
   The amounts must match `PRICES` (that is what the site shows; Stripe is what actually charges). Copy the id on the price, which starts with `price_`. The id on the product starts with `prod_` and will not work in Checkout.
3. Open each price and copy its id (starts `price_`). In `wrangler.jsonc` under `vars`, set:
   - `STRIPE_PRICE_PREMIUM` = the Premium price id
   - `STRIPE_PRICE_MAX` = the Max price id
   The test-mode ids are already there. Commit any change on a branch. These ids aren't secret.
4. **Developers > API keys**: copy the **Secret key** (starts `sk_test_` in test mode).
5. **Developers > Webhooks > Add endpoint**:
   - URL: `https://app.exhbt.co.uk/api/stripe/webhook`
   - Events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`
   - The site needs all six: they save the plan, and they send the emails the law asks for when a plan starts, renews or ends (decision 0066). If one of those emails can't be sent the site answers 500, and Stripe sends the event again. **Developers > Webhooks** shows any that keep failing.
   - The live site and the preview site share one Stripe test mode, and Stripe sends each test event to every test endpoint. So have one test endpoint at a time, for the site you are trying. The other site doesn't know whoever paid, takes them for somebody who has deleted their account, and ends the plan.
   - After saving, reveal the **Signing secret** (starts `whsec_`).
6. Add both as Worker secrets, either in Cloudflare (Worker > **Settings > Variables and Secrets**, type **Secret**) or from a terminal:
   ```
   npx wrangler secret put STRIPE_SECRET_KEY
   npx wrangler secret put STRIPE_WEBHOOK_SECRET
   ```
   Never put either in `wrangler.jsonc` or in chat.
7. **Settings > Billing > Customer portal**: turn it on, and allow customers to update payment methods, see invoices and cancel. Leave **switch plans** off, for good: a move from Premium to Max is an order on our own page, which shows what the law asks for (decision 0068). The "Manage billing" button on `/account/billing` opens this page. Then three settings the site depends on, and four habits:
   - Set the portal to cancel **at the end of the paid period**. The terms promise that.
   - Set Stripe to **cancel the subscription** if all retries for a payment fail. This one isn't in the portal's settings: it is under **Billing > Revenue recovery > Retries**. If it is left past due, the plan and the address stay open for good.
   - Under **Settings > Payments > Checkout**, leave **limit customers to one subscription** off. With it on, Stripe opens no payment page for somebody on Premium, and nobody can move to Max. The site itself sees to it that nobody buys two plans.
   - To refund somebody, open their subscription in Stripe, cancel it **immediately**, and refund the last payment there. A refund alone leaves the plan and the address open. Do the same if a payment is disputed.
   - Somebody who moved from Premium to Max and changes their mind within 14 days gets two sums back, because what was left of Premium came off the price. In Stripe's dashboard, search for their email address and open the customer. Under **Subscriptions**, open Max and cancel it **immediately**. Under **Payments** there are two payments. Open the one for Max, press **Refund** and send back all of it. Its invoice has a line "What's left of Premium", with a sum. Then open the payment for Premium, press **Refund** and type that sum. If they paid for Premium less than 14 days before they wrote, send back all of that payment too, not only the sum. Last, look under **Subscriptions** that Premium says Canceled, and cancel it if it doesn't.
   - Look at `/admin` every working day. Two lines there ask you to send money back by hand, each with Stripe's number to search for. If a plan was paid for after its account had been deleted, the site has ended it already, so refund the payment and nothing else. If somebody pays for more than one plan, ask them which to keep, then cancel the other **immediately** and refund it. Somebody who moved from Premium to Max can show up there too, if Stripe couldn't end Premium: look for the line "What's left of Premium" on the first invoice for Max. Once that invoice is paid, cancel Premium **immediately** and refund nothing, because what was left of it has come off already.
   - Read hello@exhbt.co.uk every working day. Somebody may end or cancel a plan by writing there, and what counts is when they wrote. Do it in Stripe **within three working days**, because the site's email saying the plan has ended goes out only then, and the law gives us no longer (section 261). Send a refund **within 14 days** of their message.
8. Optional, for a new-joiner discount later: **Product catalogue > Coupons**, then add a **promotion code**. Checkout already shows a box for codes.
9. Open `/api/health`. Under `phase2`, every setting should be `true`, `stripe.ok` should be `true`, and so should `amount`, `currency` and `interval` for both plans under `stripe.prices`. Checkout doesn't stop at a wrong amount, so this is where you would see one. (This section doesn't change the overall `ok` until payments are meant to be live.)
10. Try it in test mode: sign in, open `/account/billing`, choose Premium, check the order, tick the box, press **Go to payment** and pay with card `4242 4242 4242 4242`, any future date and any CVC. Back on the billing page the plan should read Premium within a minute. **Manage billing** should open Stripe's page, where you can cancel; the plan then stays on until the year is over. To see the account go back to Free today, cancel the subscription **immediately** in Stripe's dashboard.
    The last button on Stripe's page should say **Pay**, with a sentence beside it that gives the price and says it is taken every year. An email called "Your Premium plan has started" should arrive, and one that says when it stops as soon as you cancel.
    Then try the deleted account: with a new account, open Stripe's page and leave it, delete the account in another tab, and try to pay. Stripe should say that the page has expired.
    Then try a move: on a new account buy Premium, press **Move to Max** on Billing, and pay. Before you pay, Stripe's page should say £20, a line "What's left of Premium" for £9 (all of it is left on the first day) and £11 to pay today. Afterwards Billing should read Max, Stripe should show Premium as canceled, and one email should have come, "Your Max plan has started", with none about Premium stopping. In **Developers > Webhooks**, no event should have failed.
11. **Before the live keys go in** (decision 0066):
    - The founders give the seller's legal name and an address that may be printed. They go in `SELLER` in `lib/business.ts`, which puts them on Check your order, in the emails and in the terms. Until then `/api/health?only=seller` says `missing`.
    - The hourly job runs. In Cloudflare, the Worker's **Settings > Trigger events** lists one cron trigger, and its past runs show as successful. It sends the two reminders before each renewal. Once the live keys are in, `/admin` says so if it stops for three hours.
    - The live key must be allowed to make **coupons**. The ordinary secret key (`sk_live_…`) is. A restricted one (`rk_live_…`) needs **write** on Coupons, Checkout Sessions, Customer portal, Customers, Subscriptions and Invoices, and **read** on Prices. Without Coupons nobody can move from Premium to Max: they are told that nothing was charged, and the Worker's log says why.
    - End every plan bought with the test keys, **immediately** and not at the end of its period, in Stripe's **test mode**, while those keys are still in: the webhook then takes it off the account. Once the live keys are in, Stripe doesn't know those plans, so they would stay on for good with nobody paying. A customer left over from test mode does no harm: Checkout starts them as a new one.
    - A solicitor reads the words: `lib/plan-facts.ts`, the emails (`/dev/plan-emails` in development shows each) and the terms.
12. **Affiliates stay off** until these are done, in this order (decision 0062). `supabase/migrations/20261226000000_affiliates.sql` is applied (done on 27 December 2026). The live Stripe key may read charges, and the live webhook is sent `checkout.session.async_payment_succeeded` too. Somebody who knows the law has read `/affiliates/terms`. The dates of the privacy and cookie pages and of the affiliate terms, in `lib/legal.ts`, are set to the day. If a price has changed, the kit's pictures are made again (decision 0063). An admin has been through it at `/admin/try`. Then `EXHBT_AFFILIATES` is set to `on` in `wrangler.jsonc`. On the 1st of each month, open `/admin/affiliates`, email whoever is listed for an account, make each transfer with the reference shown, and press the button beside that person.

---

## Preview site

A second Worker, `exhbt-preview`, runs the `phase-2` branch with Phase 2 switched on, so you can click through it before launch. It never touches the live site: `exhbt` still deploys from `main`.

- **Address:** `https://exhbt-preview.<your-workers-subdomain>.workers.dev`. The subdomain is the one in your Cloudflare account under **Workers & Pages > Overview** (the `.workers.dev` name shown there). The address also shows on the Worker's page once the first deploy has run.
- **Deploys itself** on every push to `phase-2` (`.github/workflows/deploy-preview.yml`, using the same two GitHub secrets as the live deploy). You can also run it by hand from the Actions tab.
- **Data:** it uses the separate preview Supabase project, not the live one. The project URL and anon key are in `wrangler.jsonc` under `env.preview`, because they aren't secret.
- **Limit:** a person's own address (`alex.exhbt.co.uk`) can't be tried here, because a `workers.dev` address has no subdomains. The `/p/<name>` routes and the app work.

Set these once, in Cloudflare: **Workers & Pages > `exhbt-preview` > Settings > Variables and Secrets > Add**, type **Secret**. The first deploy creates the Worker; add the secrets after it.

| Secret | Value |
| --- | --- |
| `SUPABASE_SERVICE_ROLE_KEY` | The preview project's service_role key: Supabase **Project Settings > API Keys**. |
| `ANTHROPIC_API_KEY` | Your Anthropic key (the same Default-workspace key is fine). |
| `RESEND_API_KEY` | Your Resend key. |
| `EXHBT_COOKIE_SECRET` | A new random value, not the live one. For example run `openssl rand -hex 32`. |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Later, from Stripe **test mode** (see the Stripe section). Put the test price ids in `env.preview.vars` in `wrangler.jsonc`. |

Then, in the **preview** Supabase project, **Authentication > URL Configuration**: set **Site URL** to the preview address, and add the same address (with `/**` on the end) under **Redirect URLs**. Sign-in links are built from the address you visit, so no `NEXT_PUBLIC_SITE_URL` is set on the preview.

Check it: open `/api/health` on the preview address. Every setting should read `true` once the secrets are in.

---

## Phase 2 launch day

Do this only when Rory says go, and in this order. Until step 6 the live site is still running `main`, so the Supabase steps must come first and the merge must follow straight after them: the migrations rename the plan keys and change the `exhbts` columns, and Phase 1 code on `main` won't read them.

Before the day: the Stripe section above done and tried in test mode, a full click-through on the preview site (Preview site, above), and the privacy policy and terms read through (they describe Phase 2).

**Phase 2 is live, without real payments.** Steps 1, 2, 3, 5 and 6 are done and stay here as the record. What is left is step 4, and then the parts of step 7 about paying.

1. **Back up.** In Supabase, **Database > Backups**, check last night's backup is there (or take one if your plan allows).
2. **Apply the migrations**, in the **live** project's Supabase **SQL Editor > New query**: paste the whole of `supabase/launch/apply-phase-2-live.sql` and press **Run**. It holds every Phase 2 migration (`20261113` to `20261120`) in date order, in one transaction, so it either all applies or nothing changes, and it records each one in the project's migration history. It was checked on 15 Nov 2026 against a copy of the live schema with sample rows: plan names convert (old "plus" becomes "premium", old "premium" becomes "max"), roadmaps and profiles are kept. If a migration is added to `supabase/migrations/` after that file, regenerate it or run the new file on its own afterwards. Never edit a migration that has been applied.
3. **Check Storage.** Under **Storage**, there should be two buckets, `sources` and `evidence`, both **private** (the `phase2_schema` migration creates them). If one is missing, run the `insert into storage.buckets` lines from `20261114000000_phase2_schema.sql` again; they're safe to repeat. Never make either bucket public.
4. **Stripe live mode.** Do step 11 of the Stripe section first. Then switch the Stripe dashboard to live mode and repeat steps 2–7 of the Stripe section with live products and prices:
   - replace `STRIPE_PRICE_PREMIUM` and `STRIPE_PRICE_MAX` in `wrangler.jsonc` with the **live** price ids, in the top `vars` and not under `env.preview`, on a branch, and merge it
   - set the Worker secrets `STRIPE_SECRET_KEY` (starts `sk_live_`) and `STRIPE_WEBHOOK_SECRET` (from the live webhook endpoint), one straight after the other, once that deploy is up. While the ids and the keys belong to different modes nobody can pay: pressing **Go to payment** brings back Stripe's error, and nothing is charged
   - open `/admin`: "Stripe is in test mode" should have gone from **Needs a look**, and no line about payments should have taken its place
5. **Phase 2 switches on with the merge.** `EXHBT_PHASE2` = `1` is set in `wrangler.jsonc` (production `vars`), so the deploy from `main` turns it on. Emergency off-switch: set it to `0` in the Worker's **Settings > Variables and Secrets**; that holds until the next deploy from `main`.
6. **Merge.** Open a pull request from `phase-2` into `main`, wait for CI to pass, and merge it. Cloudflare deploys `main` on its own; watch **Deployments** until it's live.
7. **Check it's working.**
   - Open `/api/health`. `ok` should be `true`, and under `phase2`: every setting `true`, `stripe.ok` `true`, everything under `stripe.prices` `true`, and `storage.ok` `true`. If a check is false, its `detail` says why.
   - On your own account, in **live mode**: sign up with a fresh email, upload a finished piece of work, draft a project from it, edit it and publish it, then pay for Premium with a real card. Check the plan reads Premium on `/account/billing`, the project shows on your exhbt, and the email about the plan came.
   - Take that payment back as you would a student's: in Stripe, cancel the subscription **immediately** and refund its payment. Cancelling from **Manage billing** would leave the plan on for the year. The account should read Free within a minute, and an email should say that the plan has stopped.
   - Delete the test account from `/account` if you don't want to keep it.

**If something goes wrong after the merge:** remove `EXHBT_PHASE2` (or set it to `0`) in Cloudflare. Phase 2 pages go back to 404 straight away, without a redeploy, while you look into it.

### Exhbt subdomains and DNS

Owned by the subdomain work, which is being built separately (decision 0001). That work will fill in this section: DNS records, Worker routes and the checks for exhbt addresses.

---

## Going public later

Do these first:
- have a solicitor review the privacy policy and terms (they're drafts)
- connect your own domain (Worker > Settings > Domains & Routes)
- verify it in Resend

The live site goes public with `EXHBT_PUBLIC` = `1`: it is in `wrangler.jsonc` (top-level `vars`), and the production build step in `.github/workflows/deploy.yml` must set it too, because pages are built with it (the value is read at build time). That removes the preview bar and lets search engines index the public pages. The preview Worker (`env.preview`) leaves it unset, so it keeps the bar and stays hidden. Without the flag a site always stays hidden.

## Before the new graphs go on for everyone

`EXHBT_GRAPHS` is off, and only the founders have it on. Before anyone else gets it:

- **The privacy policy needs a new sentence, and a founder has to say yes to it first.** Haiku now looks at each graph before the student sees it, and may reword its title. The proposed words, for the list of what we use Anthropic's Claude Haiku model for: "To make a graph we send the words of your files, the rows of your small tables, and for a long table its headings, its first row, up to twelve of the names in each column and figures worked out from it. We then send pictures of the finished graphs, up to four at a time, with the same words and tables, so it can check that a graph is right, shows what you found and has a title that says so." It isn't on the live policy yet.
- **The cookie policy needs one too, with the same yes.** Under "What your browser stores" it says the start keeps files "until you finish, clear them or log out". With the new graphs they can stay after someone has finished, while the graph is made. The proposed words, after that sentence: "If your graph isn't ready when you finish, this browser keeps the project's files until it is, and then the graph until you open the project's editor, for up to 7 days in all. Clearing your answers or logging out removes them." It isn't on the live policy yet either.
- **Apply `supabase/migrations/20261224000000_graph_plan.sql`** to the live database, so that the cost of each call is logged. The graphs work without it.
- **Run `npm run probe:ai` and `npm run measure:ai -- --only graph`** by hand. They are paid for, so say what they cost first (decision 0029).
- **"Is this your graph?" sends nothing to any AI today**, so the privacy policy needs no new sentence for it yet (decision 0058). A graph drawn in a PDF is read in the student's own browser from their stored report. The road for a picture that isn't a page of a PDF is not built. When it is, that one picture is sent to Haiku to be read, and the policy needs this sentence first, with a founder's yes, in the list of what we use Anthropic's Claude Haiku model for: "To redraw a graph from your report, we send that one picture again, so that it can be read." The cost of that call is to be logged as `graph_picture`, which `supabase/migrations/20261224000000_graph_plan.sql` does not name yet.

One change came with the new graphs and is not behind the switch, so every student has it. A plain table chart on a public page now breaks a heading or a cell only between words, keeps a number with its unit on one line, is set a little smaller when its words are long, and scrolls in its own box on a phone if it still doesn't fit (`components/charts/TableChart.tsx`, `components/charts/themed/ThemedChart.tsx`). Before, a long word broke in the middle.

## The free trial, in this order

The free trial of Premium (decision 0069) is `on` in `wrangler.jsonc`, so it goes live with the merge.

1. **Apply `supabase/migrations/20270102000000_plan_trials.sql`** to the live database first, in Supabase's SQL Editor. It makes one new table and changes nothing that is there.
2. **Then merge.** If the merge goes first nobody's page breaks, but the Pricing page offers a trial that nobody can start until the table is there.
3. **Check it** at `https://www.exhbt.co.uk/api/health?only=trial`, which should say `on`, and start one from Billing with an account on Free that has never had a plan.

The terms and the privacy policy get a paragraph and a line on it while it is on, both dated 2 January 2027.

To stop it, set `EXHBT_TRIAL` to `off` in the Worker's dashboard. That also pauses the trials in progress, so those pages stop opening. The preview site has it off, and needs the same migration before it goes on there.

## Turning on what is still off

Each of these is a runtime variable. To turn one on for everyone, add it as `on` to the top-level `vars` in `wrangler.jsonc` and merge. Until then a founder can try each at `/admin/try`.

- `EXHBT_GRAPHS`: the new graphs.
- `EXHBT_PLANETS`: Home opens on 12,000 planets. It waits for `EXHBT_GRAPHS`, so turn that on first or with it. Check it at `https://www.exhbt.co.uk/api/health?only=planets`.
- `EXHBT_LINES`: lines for a job (decision 0067). Check it at `https://www.exhbt.co.uk/api/health?only=lines`. Before it goes on:
  - **A founder says yes to the privacy policy's new words.** They come by themselves while it is on: that the words of every published project, and of the files and notes each was drafted from, go to Anthropic, what is taken out first, and what we keep. The terms get half a sentence on when. Both are in `app/(marketing)/legal/[doc]/page.tsx`, under `lines`. Set the date of each in `lib/legal.ts` to the day it goes on.
  - **Max's list on the Pricing page needs a line for it.** `planFeatures` in `lib/entitlements.ts` is the one place; the line about openings there shows how a line waits for its switch. It isn't written yet.
  - **Run `npm run probe:ai` and `npm run measure:ai -- --only "job lines"`** by hand. They are paid for, so say what they cost first (decision 0029).

## Search engines

Google may still show the old "We would like to show you a description here but the site won't allow us" line. It dates from the private preview, when robots.txt blocked everything. robots.txt is open now, and every public page has its own description, a canonical address and a link preview image. Google has to fetch the pages again to notice.

1. Open Google Search Console and add a **Domain** property for `exhbt.co.uk`. Search Console shows a TXT record: add it at Porkbun (DNS records for exhbt.co.uk, type TXT, host left blank) and press Verify. A Domain property covers www and every exhbt subdomain.
2. Under Sitemaps, submit `https://www.exhbt.co.uk/sitemap.xml`.
3. Under URL Inspection, paste `https://www.exhbt.co.uk`, then press Request indexing.
4. Optional: in Bing Webmaster Tools, sign in and choose Import from Google Search Console. It brings the site and the sitemap across.

A snippet takes days to refresh, sometimes a couple of weeks. Requesting indexing speeds it up but doesn't set the date.

Exhbts: each person's host serves its own `/sitemap.xml` and `/robots.txt` (the sitemap lists their live projects; "Hide my exhbt from search engines" makes the pages noindex and the sitemap empty). Google finds each sitemap through that host's robots.txt, so there is nothing more to submit. To check one, open `https://name.exhbt.co.uk/sitemap.xml`. Job links are never indexed and never listed.
