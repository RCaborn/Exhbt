/**
 * When each legal page last changed, as an ISO date. The one owner of these dates: the legal pages
 * print them and the sitemap reads them as `lastmod`. Change the date when the wording changes.
 */
export const LEGAL_UPDATED = {
  privacy: "2027-01-02",
  terms: "2026-12-28",
  cookies: "2026-12-28",
} as const;

export type LegalKey = keyof typeof LEGAL_UPDATED;

/** When the terms for affiliates last changed (/affiliates/terms, decision 0062). It is the version somebody agrees to as they join. */
export const AFFILIATE_TERMS = "2026-12-27";

/**
 * When the words somebody reads before they pay last changed (lib/plan-facts.ts, decision 0066). Kept with each order
 * (start_now_requested), so that we can say later which words they saw.
 */
export const PLAN_FACTS_UPDATED = "2026-12-28";

/**
 * The day the start's own lines joined two of the pages: the day it opened to everyone (decision 0045). They show only while
 * it is open, and the page then prints the later of its two dates. The folder import's lines (decision 0048) joined the
 * privacy page the same day.
 */
const START_LINES: Partial<Record<LegalKey, string>> = { privacy: "2026-12-24", cookies: "2026-12-24" };

/**
 * Days a buyer has to change their mind about a plan and get back everything they paid: from the first payment for a
 * plan, and from each renewal of a yearly one (the terms' "Cancelling and refunds"; the refund design the founder asked
 * for, 16 Dec 2026). The same 14 days as the law's (s.265 of the Digital Markets, Competition and Consumers Act 2024), which
 * would let us keep something back for the days used. We don't. Every page and email that gives the figure reads it here.
 */
export const CHANGE_OF_MIND_DAYS = 14;

/**
 * The tick on "Check your order": the express request to start a plan inside the days to change your mind (regulation 19(2)(b)
 * of the Consumer Subscription Contracts (Cancellation and Information) Regulations 2026, which took over from the Consumer
 * Contracts Regulations 2013 for plans like ours on 1 January 2027). Checkout is
 * not started without it (startCheckout in app/(app)/account/billing/actions.ts). It says "change my mind", not
 * "cancel": everywhere else "cancel" is Billing's cancel, which stops the renewal and refunds nothing, while the refund
 * is asked for by email (the terms' "Cancelling and refunds").
 */
export const START_NOW_REQUEST = `Start my plan as soon as I’ve paid. If I change my mind within ${CHANGE_OF_MIND_DAYS} days, I can still get a full refund.`;

/** What the order page says beside the tick when its button was pressed without it. */
export const START_NOW_NEEDED =
  "We can only start your plan straight away if you ask us to, so tick the box and go on. Nothing was charged.";

/** "16 December 2026" */
export const legalUpdatedLabel = (key: LegalKey, start = false) => dayLabel([LEGAL_UPDATED[key], (start && START_LINES[key]) || ""].sort().at(-1)!);
export const dayLabel = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
