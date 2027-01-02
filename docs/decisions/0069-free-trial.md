# A free trial of Premium for seven days

Status: accepted
Date: 2 Jan 2027

Nobody on Free can put a page online, and real payment isn't possible yet, because the live site is on Stripe's test prices. So a new student had no way at all to get what Exhbt is for. Rory decided the 7-day trial on 2 Jan 2027; that it covers Premium, needs no card and starts with a button were Claude's choices, open to change.

## The terms

- It covers Premium, for the days in `TRIAL_DAYS`. Both figures are in `lib/entitlements.ts`, and every sentence reads them through `lib/trial-words.ts`.
- It starts when somebody on Free presses a button, and not at sign-up, so the days aren't spent before they have anything to publish.
- It runs to midnight in London at the end of the seventh day after the day it starts (`lib/trial.ts`).
- There is no card and nothing at Stripe. It never turns into a paid plan.
- It is one for each account, ever. Somebody who has any row in `subscriptions`, past or present, or a plan we gave them, isn't offered one. Neither is somebody on a university's licence.
- They can buy a plan during it, and that plan then counts.

When it ends they're on Free by the clock. No job has to run. Their projects, address and published copies stay, and their page stops opening for strangers, as it does after a paid plan has lapsed. It opens again if they buy a plan.

## Kept apart from what people pay for

A trial is a row in `plan_trials`, and never one in `subscriptions`. Billing, affiliates, `/admin`'s numbers, the reminders and account deletion all read a live row there as somebody who pays. The table's primary key is the person, so two presses at once make one trial, and a second never moves its end.

`planFor` in `lib/store.ts` asks in this order: a live subscription, a university's licence, a running trial, Free. `canStartTrial` in `lib/trial-rules.ts` is the one rule for who can have one, and `startTrialFor` in `lib/trial-server.ts` asks it again on the server.

If the code arrives before the table does, a plan is worked out as if there were no trials, and the log says so. Nobody's page breaks, and starting one fails with a sentence. The offer isn't made either.

## The switch

`EXHBT_TRIAL` is `on` in `wrangler.jsonc` for the live site (`lib/trial-switch.ts`). The preview site doesn't have it, because its database has no such table.

**Turning it off also pauses the trials in progress.** With it off nothing asks the database about trials, so somebody in the middle of one is on Free at once and their page stops opening. The row stays. Turned on again before the end, the trial goes on, with the end it always had. To stop new trials and leave the running ones alone would mean a query for everybody on Free with the switch off, and this switch is also the way out if the table itself is the trouble.

## Where it shows

Anywhere the site says Premium is needed, the green button is the trial's and the paid one stands beside it. Payments needn't be open. An offer of Max has no trial in it. Billing puts it above the plans, and both Pricing pages say it on Premium.

In the project editor the trial starts in place: the words being typed stay and the sheet that refused now publishes. On `/portfolio` the page saves what was typed first and then loads again on the new plan.

While it runs, `/portfolio` has one line with its last day, because an employer may have the address already. We send no email before it ends.

## What it opens up

- **A public page without paying.** So at most 200 trials start from one connection in a day (`trial_counted` in `lib/connection-limit.ts`). A campus can share one address, so the figure is high.
- **Another account gets another trial.** Somebody who deletes their account and signs up again can have a second one. We keep nothing that would stop it, since deleting an account deletes what we know of them.
- **Limits that are for Free alone.** Somebody on a trial has Premium's limits, so the cap by connection on Free's AI drafts doesn't count them. Premium's own monthly number does.

Starting one leaves the event `trial_started`, which nothing counts as a sale.
