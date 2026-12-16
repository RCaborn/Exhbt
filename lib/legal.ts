/**
 * When each legal page last changed, as an ISO date. The one owner of these dates: the legal pages
 * print them and the sitemap reads them as `lastmod`. Change the date when the wording changes.
 */
export const LEGAL_UPDATED = {
  privacy: "2026-12-16",
  terms: "2026-12-16",
  cookies: "2026-12-16",
} as const;

export type LegalKey = keyof typeof LEGAL_UPDATED;

/**
 * Days a buyer has to change their mind about a plan and get back everything they paid: from the first payment for a
 * plan, and from each renewal of a yearly one (the terms' "Cancelling and refunds"; the refund design the founder asked
 * for, 16 Dec 2026, on the Consumer Contracts Regulations 2013). Every page and email that gives the figure reads it here.
 */
export const CHANGE_OF_MIND_DAYS = 14;

/**
 * The tick on Billing directly above the plan buttons: the express request to start a plan inside the days to change
 * your mind, which reg 36(1) of the Consumer Contracts Regulations 2013 asks for before a service starts. Checkout is
 * not started without it (startCheckout in app/(app)/account/billing/actions.ts). It says "change my mind", not
 * "cancel": everywhere else "cancel" is Billing's cancel, which stops the renewal and refunds nothing, while the refund
 * is asked for by email (the terms' "Cancelling and refunds").
 */
export const START_NOW_REQUEST = `Start my plan as soon as I’ve paid. If I change my mind within ${CHANGE_OF_MIND_DAYS} days, I can still get a full refund.`;

/**
 * The address people write to for questions, their rights, refunds and reports. The one owner of it here: the legal
 * pages, Billing's refund line and the email confirming a new plan (lib/email/templates/plan-started.ts) read it.
 */
export const CONTACT_EMAIL = "hello@exhbt.co.uk";

/** What Billing says beside the tick when a plan button was pressed without it. */
export const START_NOW_NEEDED =
  "We can only start your plan straight away if you ask us to, so tick the box and choose your plan again. Nothing was charged.";

/** "16 December 2026" */
export const legalUpdatedLabel = (key: LegalKey) =>
  new Date(`${LEGAL_UPDATED[key]}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
