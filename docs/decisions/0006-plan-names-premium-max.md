Status: accepted
Date: 12 Nov 2026
Supersedes: 0002 (names, and Free's public portfolio)

# Free, Premium, Max

The paid tiers are renamed, and Free no longer gets a public page.

| Plan | Exhbts | Public portfolio (alex.exhbt.co.uk) | Per-job links |
|---|---|---|---|
| Free | 1, build and preview only | no | no |
| Premium (first paid tier, was Plus) | 4 | yes | no |
| Max (was Pro) | 10 | yes | yes, the best-fit set |
| Universities | as Max | yes | yes |

Why Free has no public page: the portfolio is what people pay for. Free still lets someone draft and preview one exhbt, so they see the product working before paying.

Stored keys follow the names: `free`, `premium`, `max`, `institutional`. Nobody had paid when this changed, so one migration remaps the old values (`premium` to `max`, then `plus` to `premium`). Roadmap refreshes and project swaps keep their figures under the new keys.

Prices are not set. Figures above are a record; the code wins (`lib/entitlements.ts`).

## Update, 16 Nov 2026: yearly billing

The founders set the prices: Premium £9 a year, Max £15 a year, one payment a year, renewing until cancelled. The figure and the period lived in `lib/entitlements.ts` (`PRICES`, and then a single `BILLING_PERIOD` of `"year"`). Checkout sets no interval of its own: the Stripe price carries it (`LAUNCH.md`). Roadmap refreshes remain a rolling 30-day allowance, which is a usage limit and not the billing period.

## Update, 11 Dec 2026: Max is monthly

Alex set Max at £20 a month. Premium stays £9 a year. `BILLING_PERIODS` in `lib/entitlements.ts` is the only copy of the two intervals. The Max Stripe price is a monthly recurring price; Premium stays yearly.

## Update, 25 Dec 2026: Max is £20 a year

Rory: the monthly price was an error. Max is £20 a year and Premium stays £9 a year, one payment a year each, renewing until cancelled. This replaces the update above. The price in Stripe has to be a yearly recurring one as well: `/api/health` says under `phase2.stripe.prices` whether each price's amount, currency and interval match `PRICE_PENCE` and `BILLING_PERIODS`. Where both plans are billed alike, the terms say so once (`billedLine`).
