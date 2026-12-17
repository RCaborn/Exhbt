/**
 * Facts about the business that the site prints, each typed once (AGENTS.md, "One owner per fact"). Only facts
 * already published belong here. Today that is the contact address; the trader's name, postal address and company
 * number are not settled, and come here when they are (audit T2), never into a page.
 */

/** The address people write to: the legal pages, the universities form's error, the account page and the sender of our emails. */
export const CONTACT_EMAIL = "hello@exhbt.co.uk";

/** A mailto link to CONTACT_EMAIL, with a subject and a body when given, each encoded for the address. */
export function contactMailto(subject?: string, body?: string): string {
  const fields = [subject && `subject=${encodeURIComponent(subject)}`, body && `body=${encodeURIComponent(body)}`].filter(Boolean);
  return `mailto:${CONTACT_EMAIL}${fields.length ? `?${fields.join("&")}` : ""}`;
}
