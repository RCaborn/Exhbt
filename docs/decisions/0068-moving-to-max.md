# Moving from Premium to Max is an order of its own

Status: accepted
Date: 27 Dec 2026

Somebody on Premium who wants Max presses "Move to Max" on Billing and gets "Check your order", as for a first plan. What is left of the year of Premium they paid for comes off the price of Max, a new year starts that day, and Premium stops once they have paid. Rory was told on 27 December that it would be so.

## Why not Stripe's own change of plan

Billing had a "Switch to Max" button that opened Stripe's page for changing plans. That page can't show the key facts, take our tick or carry our sentence about paying, and the law may count the change as a new order (decision 0066). So a move is a new order: the same page, the same tick, and a payment page of Stripe's that says today's sum and the yearly one. **switch plans** stays off in Stripe's Customer portal for good.

## The sum

`whatIsLeft` in `lib/plan-move.ts`: what they paid for the running year, times the days left, over the days in that year. The days are London's, and today is one of the days left. It is rounded up to a whole penny. What they paid is the total of Stripe's last invoice for the plan, so a year at half price takes off half as much, and a year that cost nothing takes off nothing.

It is worked out for the page and again when they press the button. The form carries the sum the page showed, only to be compared: if the day's sum is another one, nothing goes to Stripe and the page is shown again with a line that says so. If Stripe doesn't answer there is no sum, and so no form.

## A coupon, and a new subscription

The sum goes to Stripe as a coupon made for that one page: once, one use, out of date an hour after the page closes, named "What's left of Premium" on Stripe's page and on the receipt. The other ways were worse. Credit on the customer's balance stays there if they close the page, and pays for something else later. A lower price would need a price made for each sum, and the plan would renew at it.

Stripe takes a discount of ours or a box for codes, never both, so a move has no box. If Stripe refuses the coupon, no page opens. Neither of the two second goes in `openCheckout` leaves it out.

Within a day of Premium's own renewal the payment page closes as that year ends, so that nobody pays for a renewal and for Max. With under 35 minutes left there is no order, because Stripe keeps a page open for 30 at least. With 60 days of Premium left or fewer, the page takes cards only (`allowed_payment_method_types`): another way to pay can take days, and Stripe may go on trying it for two months. If that money came after Premium had renewed, ending Premium would throw away a year they had just paid for.

One payment page is open at a time, as for a first plan, and a move is stricter about it. The last page is looked at however old it is, so a webhook that is days late sells nobody Max twice. If Stripe doesn't say whether that page was paid, or doesn't close it, no other is opened and they read that nothing was charged. A first plan never stops for that.

If Premium ends in any other way while the page is open, the webhook closes the page. A founder may have sent the money for Premium back, and what was left of it mustn't come off Max as well.

## Ending Premium

The webhook does it, after Max is saved and only once the money has come. It cancels at once, without credit or a last invoice, because the student has had what was left already. The plan's number travels with the order, and the webhook looks at Stripe that it is this person's before it ends it. If Premium is still running after that, the answer is 500 and Stripe sends the event again. If that goes on failing, `/admin` lists the person among those who pay for more than one plan, with what to do.

Some ways to pay take days. Until the money comes both plans are on and Max counts. The email says that Premium stops when the payment goes through, and that they keep it if the payment doesn't. A payment that is turned down and comes when Stripe tries again has no event of its own for the order, so Max's first invoice ends Premium too, as it is paid (`invoice.paid`).

There is one email, "Your Max plan has started", which says what came off and that Premium has stopped. Stripe also tells us that Premium ended. The cancellation carries a comment, `Moved to Max: sub_…`, by which we know it, and no second email goes.

## Changing their mind

Within 14 days they get back today's payment and what came off for Premium. The page, the email and the terms say so. Premium doesn't start again, so the account goes back to Free. A founder does it by hand (`LAUNCH.md`, Stripe, step 7).

## Who can't move

- Somebody whose last payment for Premium hasn't come: Billing says that Max comes after it.
- Somebody on Max. To go to Premium they end Max, and choose Premium when it stops.
- Somebody on a plan we gave, or on a university's licence.

A move earns nobody a second £5 and takes none away (decision 0062): the first payment stays as it was.

## Not tried

Nothing here has met the real Stripe. Tests hold what is sent and what is done with Stripe's events, against a stand-in. Still to be seen in test mode (`LAUNCH.md`, Stripe, step 10): that the page shows £20, the line for Premium and today's sum; that it takes the coupon together with an hour for closing; that it shows only cards when we ask for that; that the comment comes back with the event; and that a customer with credit on their balance is charged what our page said.
