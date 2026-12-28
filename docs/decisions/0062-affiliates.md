Status: accepted, and switched off (`EXHBT_AFFILIATES`, in no config file). The rules, the money and the pages are built. The database change has been on the live database since 27 December 2026
Date: 26 Dec 2026
Replaces: 0020 (referrals, which paid in account credit and never went on)

# Affiliates: cash for whoever sends a student who pays

## Decision

Somebody shares their link. When a new student they sent pays for a first year, of either plan, they are owed `AFFILIATE_PENCE` (`lib/entitlements.ts`), once for that student and never again for a renewal or a change of plan. A founder pays each of them by bank transfer on the 1st and presses the button beside them. We use no payout service, and we keep nobody's bank details.

## The rules

They are in `lib/affiliates.ts`, whose top note says what each function is for.

- **Joining**: 18 or over, not on a UK Student visa, and they agree to say it's an ad. A name of 3 to 30 letters, digits and single hyphens, as long as an exhbt's own address may be, so that "durham-physics-society" fits. Ours, a few that would pass for us, a university's own, the worst swear words, and any that is taken can't be had. It can't be changed later.
- **A sale**: a first plan, paid for in real money, at the full price of that plan or up to a pound under it, within 90 days of making the account, by somebody other than the sender. What the sender gets for it is written on the row that day, so a later change of the figure changes nothing already earned.
- **Processing** takes 7 days from the day the student paid (`DAYS_HELD`; it was 30 until 27 Dec 2026, when Rory made it shorter). What has been processed is paid on the 1st, once it comes to `LEAST_PENCE`, or whatever there is when they have left.
- **What can still be cancelled.** A student has 14 days to change their mind, so a sale can be paid for and then refunded. That comes off the next payment, as any refund does. From the 1st, the founders' list says how much of a payment is for students who still can, and until when (`stillOpen`), and one press leaves those sales for the 1st after. It leaves nothing of anybody who would then be paid nothing: somebody with four sales done and one that can be cancelled keeps all five on the list, and their row says why (`mayWait`). The affiliate's dashboard asks the same rule. From the day a payment has such a part it says how much of it may wait, and until which 1st, or longer when that part by itself is under `LEAST_PENCE`.
- **Which 1st.** A payment is made of what was ready on the 1st it belongs to (`nextPayment`). Until it is marked it stays that 1st's, late or not, and what has become ready since waits for the next. So a founder who opens the list again on the 4th sees the list of the 1st, and the affiliate's dashboard names the same day and the same sum. Once any part of a 1st's money is marked paid, on the day or weeks after it, what remains belongs to the next 1st, on both founders' lists and on the dashboard. No column keeps that: `nextPayment` sees that a sale of theirs was paid on or after that 1st. Undo makes all of it due again, or the next 1st's if they have had a later payment since. What is left can come to less than `LEAST_PENCE`, and then it waits for more, unless they have left.
- **A refund or a dispute** voids the sale. Stripe is asked about each sale when the founders' list is drawn, and again for 130 days after it, since a bank can dispute a payment for about 120. A sale voided after it was paid comes off the next payment, and the dashboard says so. We never ask for money back. A sale Stripe can't answer for waits for the next time. A cancelled plan is not a refund, and a dispute we win still voids.
- **Left or paused.** Somebody who leaves earns nothing from a payment made after that, and is paid what they have. Somebody a founder has paused goes on earning, and nothing is paid until a founder opens their link again. They can't leave to end a pause, and a founder can't pause somebody who has left: opening them again would open the link they closed, and hold their last small payment. Which founder paused them isn't kept, because a person can read all of their own row in the database.
- **Paid** marks exactly the rows that were on the page, all of them or none, with who pressed and when (`pay_affiliates` in the database). Whoever presses second is told who was first. By then both may have made the transfer, so the list asks the founders to agree first which of them is doing this month's. Undo takes one payment back by its reference (`unpay_affiliate`), unless a later payment has had money taken off for one of its sales.

## How a sender travels

`exhbt.co.uk/with/<name>` goes to Home with `?with=<name>` in the address. Every link of ours takes it along (`components/site/SiteLink.tsx`), as do the start's steps, the roadmap from its builder to its email (0065), both log-in pages and the emailed link, until the account is made and it is saved there (`recordSender`). Nothing is kept in the browser on the way, so nothing has to be asked first.

A press before a page's script has loaded loses the name, as does coming back another day. Billing mends both: it asks who sent them, until they pay. A cookie that kept the name for 30 days, after a Yes on the page, was built and taken out before it went live (27 Dec 2026). It needed a question over Home, which pushed the headline down a phone for the very people an affiliate sends.

An account counts as new for a day after its first log-in, when its address is confirmed. It is made earlier, when somebody first asks for a link, and they may open one days later. The first sender stays, whatever link comes later, unless the student changes it at Billing.

The affiliate sees how many opened the link, started, made an account and paid. They never see who. Since 27 Dec 2026 somebody who opens the roadmap's builder from the link counts as started too, because the link for a job advert leads there and not to the start.

## The switch, and the database

`EXHBT_AFFILIATES=on` in the live Worker. The change to the database, `supabase/migrations/20261226000000_affiliates.sql`, has been in since 27 December 2026. It added columns to `profiles` and `referrals`, and on any other database it stops with nothing changed if it has run before or if `referrals` isn't there.

- **Off**: links answer 404, nothing is saved at sign-up or at a payment, and nothing anywhere names a new column. `e2e/affiliates-stores.spec.ts` runs the live store on a database without them.
- **An admin trying it** (0054) has the pages for themselves. No sale is saved for anybody until it is on for everyone, because a visitor's roads ask the switch and nothing else.
- **On, with no columns**: the pages say the database isn't ready, and signing in, paying and deleting an account go on as before.

Turned off again later, it stops new sales from being saved. The rows stay.

## The pages

- **`/affiliates`** is for anybody: what they get, a sum that moves with a slider, how it works, and the rules. Both footers name it. **`/affiliates/terms`** is what they agree to as they join. Its date is `AFFILIATE_TERMS` in `lib/legal.ts`, and it is saved on the account of whoever agrees.
- **`/affiliates/join`** and **`/affiliates/dashboard`** need a log-in. The dashboard has what they have earned, their link, a QR code to save with "Ad" on it (`lib/qr.ts`), a few of the kit's pictures and the way to the rest (`/affiliates/kit`, decision 0063), the counts and the payments.
- **Over Home, Pricing and the roadmap's builder** (`components/affiliates/SentBy.tsx`): who sent the visitor, what that person gets, and that the price is the same. It asks nothing.
- **Billing** (`components/affiliates/Sender.tsx`): "Sent by Maya", with Change, or "Did somebody send you?", until the first plan is bought.
- **`/admin/affiliates`**: who to pay, for which 1st, how much, and the reference for each transfer. Each has a button of their own, which comes on the day and asks first. `?leave=1` is the same list without the sales that may wait. Somebody with two buyers on one card, or many in a month, stands apart with the reason and their sales, each with the account that paid. Payments marked in the last 40 days stand below, with Undo.

All of them sit in `app/(app)`, because an admin may try them there and a page made once for everybody can't ask who is reading (0054). So `/affiliates` isn't in `NEW_PAGES` (`lib/home-switch.ts`), and the line over Home shows only once it is on for everyone.

An affiliate's bank details are asked for by email when there is something to pay. The site has no field for them.

## Before it goes on

1. The database change is applied.
2. The live Stripe key may read charges, and the live webhook is sent `checkout.session.async_payment_succeeded` as well, for a payment that takes days.
3. The date in `lib/legal.ts` for the privacy page, and `AFFILIATE_TERMS`, are set to that day: with the switch on that page says more.
4. Somebody who knows the law has read the terms, and the tax and Student visa lines.

In development `GET /dev/pages?set=affiliates` switches it on for one browser. `GET /dev/affiliates` says how the person logged in stands, and can give them sales to look at. `?day=2027-02-01` makes it that day on the dashboard and the founders' list, for that browser.
