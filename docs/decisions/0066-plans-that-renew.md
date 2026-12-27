# Paid plans keep the subscription law of 1 January 2027

Status: accepted
Date: 27 Dec 2026

Premium and Max renew by themselves every year. From 1 January 2027 a plan like that falls under Part 4, Chapter 2 of the Digital Markets, Competition and Consumers Act 2024, with the details in Schedule 23 and in SI 2026/1275. It covers plans bought from that day. For those, Parts 2 and 3 of the Consumer Contracts Regulations 2013 no longer apply. This is our reading of it. Nobody here is a solicitor, and one should read the words before real payments open.

## One owner of the words

`lib/plan-facts.ts` works out everything somebody is told about a plan from the prices in `lib/entitlements.ts`, the days in `lib/legal.ts` and the names in `lib/business.ts`. "Check your order", the emails and the sentence beside Stripe's last button all read it, and the reminders' job reads its days. When its words change, `PLAN_FACTS_UPDATED` in `lib/legal.ts` changes with them. Each order keeps that date.

## A page before Stripe

The key facts have to stand together, apart from anything else, close to the order, with nothing to press to read them. So "Choose Premium" on Billing leads to `/account/billing/order`. Its card holds the plan's name and the key facts alone. The tick, the terms and one button follow, and then the full details, open. Billing keeps the choice of plan.

Stripe's last button says "Pay" (`submit_type`), and a sentence beside it says what they agree to pay, now and each year. If Stripe refuses the button's word, the order goes once more without it, because a label mustn't stop anybody paying. The same goes for a customer number Stripe doesn't know, from its test mode or deleted in its dashboard: they pay as a new customer.

A payment page stays open at Stripe for a day, and each one can be paid by itself. So one person has one of them open at a time (`lib/open-payment.ts`): the same order goes back to the page that is open, an order for the other plan closes it first, and somebody who has just paid there is told so while Stripe's message is still on its way. Otherwise two tabs could have bought one person two plans.

## Emails

| Email | When | From |
|---|---|---|
| Your plan has started, with everything the page said | Checkout completes | the webhook |
| It renews on this day for this much | 40 to 30 days before, and again 14 to 7 days before | the hourly job |
| It has renewed, and you can cancel until this day | the renewal's first invoice, paid or turned down | the webhook |
| It stops on this day | as soon as it is ended, and again if they undo that and end it once more | the webhook, or deleting the account |

They go through `lib/plan-notices.ts`, once each. Each leaves an event that says which email, for which plan and day, and when, because it is for us to show that it was sent. One that fails is recorded too, and tried again: the webhook answers 500, with the plan already saved, and Stripe sends its event once more; the job runs again within the hour. An email whose answer came too late may have gone, so each carries a key (`Idempotency-Key`) by which Resend knows it again for 24 hours and doesn't send it twice. The work is finished even if Stripe has stopped waiting for our answer. One that goes on a later day than the payment or the renewal it is about gives the 14 days again from then, as the regulations have it (5 and 6). After an account is deleted the events stay without the person or Stripe's number.

## The hourly job

Cloudflare calls `scheduled` in `worker.mjs` once an hour. That asks the site inside the same Worker, with a value made at random in its memory, so there is no address a stranger can call and no secret to keep. `lib/plan-reminders.ts` looks in our table for plans that renew in a reminder's window, in London's days, and asks Stripe about 20 of them at most in a run: whether the plan is set to end, what the next payment is with any discount, and what the last renewal came to. A subscription Stripe doesn't know stops nobody else's.

A reminder that couldn't go in its window goes late, up to the day before the renewal: the job may have stopped, or somebody ended their plan and took it back with days to go. Late breaks what we said, but the student still hears before they are charged.

**How it is watched.** Each run logs one line that starts `[plans] reminders:`, with its counts, and leaves an event for two days. A run that fails shows as failed under the Worker's cron triggers in Cloudflare. `/admin` says so when the job hasn't run for three hours, once the live Stripe key is in, and names anybody whose email didn't go. The preview site has no job.

## Left as it is

- The refund stays better than the law asks: everything back within 14 days of the first payment and of each renewal.
- The terms give us no right to raise the price of a plan somebody has, so the page says it can't change. If that is ever wanted, the terms, the key facts and the reminder have to change first.
- Moving between Premium and Max happens on Stripe's own page, without the key facts. Whether that is a new order in the law's eyes is a question for the solicitor (`LAUNCH.md`, Stripe, step 11).
- `SELLER` in `lib/business.ts` is empty until the founders give a name and an address that may be printed. Until then the page and the terms say "Exhbt", and `/api/health` says `seller: "missing"`.
