Status: accepted, and switched off (`EXHBT_AFFILIATES`, in no config file). The rules, the money and the roads are built. The pages are not, and the database change is applied nowhere
Date: 26 Dec 2026
Replaces: 0020 (referrals, which paid in account credit and never went on)

# Affiliates: cash for whoever sends a student who pays

## Decision

Somebody shares their link. When a new student they sent pays for a first year, of either plan, they are owed `AFFILIATE_PENCE` (`lib/entitlements.ts`), once for that student and never again for a renewal or a change of plan. A founder pays by bank transfer on the 1st and presses Paid. We use no payout service, and we keep nobody's bank details.

## The rules

They are in `lib/affiliates.ts`, whose top note says what each function is for.

- **Joining**: 18 or over, not on a UK Student visa, and they agree to say it's an ad. A name of 3 to 20 letters, digits and single hyphens. Ours, a few that would pass for us, and any that is taken can't be had.
- **A sale**: a first plan, paid for in real money, at the full price of that plan or up to a pound under it, within 90 days of making the account, by somebody other than the sender. What the sender gets for it is written on the row that day, so a later change of the figure changes nothing already earned.
- **Due** 30 days after the student paid. Paid once it comes to `LEAST_PENCE`, or whatever there is when they have left.
- **A refund or a dispute** voids the sale. Stripe is asked about each sale when the founders' list is drawn, and again for 130 days after it, since a bank can dispute a payment for about 120. A sale voided after it was paid comes off the next payment. We never ask for money back. A sale Stripe can't answer for waits for the next time. A cancelled plan is not a refund, and a dispute we win still voids.
- **Left or paused.** Somebody who leaves earns no more, and is paid what they have. Somebody a founder has paused goes on earning, and nothing is paid until a founder opens their link again. They can't leave to end a pause.
- **Paid** marks exactly the rows that were on the page, all of them or none, with who pressed and when (`pay_affiliates` in the database). Whoever presses second is told who was first.

## How a sender travels

`exhbt.co.uk/with/<name>` goes to Home with `?with=<name>` in the address. Every link of ours takes it along (`components/site/SiteLink.tsx`), as do the start's steps, both log-in pages and the emailed link, until the account is made and it is saved there (`recordSender`). Nothing is kept in the browser on the way, so nothing has to be asked first.

A press before a page's script has loaded loses the name, as does coming back another day. Two things mend that. Billing asks who sent them, until they pay. And one line on the page offers to remember for 30 days: only a Yes sets the cookie `exhbt_ref` (signed, httpOnly, `.exhbt.co.uk`), and No is as easy to press (`app/api/with`). Once the account is saved the cookie is taken out, with the domain it was set for.

An account counts as new for a day after it was made. The first sender stays, whatever link comes later, unless the student changes it at Billing.

The affiliate sees how many opened the link, started, made an account and paid. They never see who.

## The switch, and the database

`EXHBT_AFFILIATES=on` in the live Worker. The change to the database, `supabase/migrations/20261226000000_affiliates.sql`, goes in first. It adds columns to `profiles` and `referrals`, and stops with nothing changed if it has run before or if `referrals` isn't there.

- **Off**: links answer 404, nothing is saved at sign-up or at a payment, and nothing anywhere names a new column. `e2e/affiliates-stores.spec.ts` runs the live store on a database without them.
- **An admin trying it** (0054) has the pages for themselves. No sale is saved for anybody until it is on for everyone, because a visitor's roads ask the switch and nothing else.
- **On, with no columns**: the pages say the database isn't ready, and signing in, paying and deleting an account go on as before.

Turned off again later, it stops new sales from being saved. The rows stay.

## Before it goes on

The pages, the terms affiliates agree to, and the cookie and privacy pages, which say today that referrals aren't open. They have to name the cookie, the counts of a link, and the customer number we keep with a sale after the student has gone. In development `GET /dev/pages?set=affiliates` switches it on for one browser, and `GET /dev/affiliates` says how the person logged in stands.
