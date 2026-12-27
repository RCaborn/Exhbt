/**
 * Facts about the business that the site prints, each typed once (AGENTS.md, "One owner per fact"). Only facts
 * already published belong here. Today that is the contact address; the trader's name and postal address are not settled,
 * and come here when they are (SELLER, audit T2), never into a page.
 */

/**
 * The address people write to, typed only here: the legal pages, Billing's refund line, the email confirming a new
 * plan, the universities form's error, the account page, the sender of our emails and "Report this page".
 */
export const CONTACT_EMAIL = "hello@exhbt.co.uk";

/** Who sells the plans: the trader's own name, and the address it does business at. */
export type Seller = { name: string; address: string };
/**
 * Null until the founders give both, which they have to before anybody pays with real money (LAUNCH.md): a subscription's
 * details must say them (the Digital Markets, Competition and Consumers Act 2024, Schedule 23, paragraphs 15 and 16). Filled in
 * here, they stand on the page before the order, in the emails about a plan and in the terms. /api/health says which it is.
 */
export const SELLER: Seller | null = null;

/** Who the plans are bought from, as a sentence. */
export const sellerSaid = (seller: Seller | null = SELLER): string => (seller ? `${seller.name}, trading as Exhbt, ${seller.address}.` : "Exhbt.");

/** A mailto link to CONTACT_EMAIL, with a subject and a body when given, each encoded for the address. */
export function contactMailto(subject?: string, body?: string): string {
  const fields = [subject && `subject=${encodeURIComponent(subject)}`, body && `body=${encodeURIComponent(body)}`].filter(Boolean);
  return `mailto:${CONTACT_EMAIL}${fields.length ? `?${fields.join("&")}` : ""}`;
}

/**
 * "Report this page", at the foot of every public portfolio, exhbt and job-link page (audit P8, X3, H11, L9): an
 * email to us with the subject "Report a page" and the page's public address in the body, so the report names the
 * page. With no address (a picture of a page, or an editor) the body is left empty.
 */
export function reportPageMailto(pageUrl?: string | null): string {
  return contactMailto("Report a page", pageUrl || undefined);
}
