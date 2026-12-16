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

/** "16 December 2026" */
export const legalUpdatedLabel = (key: LegalKey) =>
  new Date(`${LEGAL_UPDATED[key]}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
