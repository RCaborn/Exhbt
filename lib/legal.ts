/**
 * When each legal page last changed, as an ISO date. The one owner of these dates: the legal pages
 * print them and the sitemap reads them as `lastmod`. Change the date when the wording changes.
 */
export const LEGAL_UPDATED = {
  privacy: "2026-12-22",
  terms: "2026-12-17",
  cookies: "2026-12-17",
} as const;

export type LegalKey = keyof typeof LEGAL_UPDATED;

/**
 * The dates the pages print while the start at /build is open (decision 0045), when they carry its lines too. The
 * three above don't move for it. On the day EXHBT_START is first turned on, set these two to that day.
 * The folder import's lines (decision 0048) are on the privacy page alone: on the day EXHBT_FOLDER is first set to quiet or
 * on, set `privacy` to that day, here and above.
 */
const WITH_START: Record<LegalKey, string> = { ...LEGAL_UPDATED, privacy: "2026-12-22", cookies: "2026-12-22" };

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

/** What Billing says beside the tick when a plan button was pressed without it. */
export const START_NOW_NEEDED =
  "We can only start your plan straight away if you ask us to, so tick the box and choose your plan again. Nothing was charged.";

/** "16 December 2026" */
export const legalUpdatedLabel = (key: LegalKey, start = false) =>
  new Date(`${(start ? WITH_START : LEGAL_UPDATED)[key]}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
