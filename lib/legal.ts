/**
 * When each legal page last changed, as an ISO date. The one owner of these dates: the legal pages
 * print them and the sitemap reads them as `lastmod`. Change the date when the wording changes.
 */
export const LEGAL_UPDATED = {
  privacy: "2026-12-23",
  terms: "2026-12-23",
  cookies: "2026-12-23",
} as const;

export type LegalKey = keyof typeof LEGAL_UPDATED;

/**
 * The day the start's own lines joined two of the pages. They show only while /build is open to everyone (decision 0045),
 * and the page then prints the later of its two dates. On the day EXHBT_START is first turned on, set these to that day.
 * The folder import's lines (decision 0048) are on the privacy page alone: on the day EXHBT_FOLDER is first set to quiet or
 * on, set `privacy` to that day, here and above.
 */
const START_LINES: Partial<Record<LegalKey, string>> = { privacy: "2026-12-23", cookies: "2026-12-23" };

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
export const legalUpdatedLabel = (key: LegalKey, start = false) => {
  const day = [LEGAL_UPDATED[key], (start && START_LINES[key]) || ""].sort().at(-1);
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
};
