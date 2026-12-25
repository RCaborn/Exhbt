import type { ReactNode } from "react";
import { PLAN_NAMES, priceEach } from "@/lib/entitlements";
import { liveLine } from "@/lib/exhbt/publish-words";
import { portfolioHost } from "@/lib/hosts";

/**
 * What the finish says and points at (decision 0033, the fourth of the six). The caller works every fact out
 * where the product keeps it and hands it over; the finish states nothing of its own about the person.
 */

/** The link as LinkedIn, WhatsApp or an email shows it once pasted. */
export type FinishPreview = {
  /** The exhbt's preview.png. */
  src: string;
  /** What the picture shows, in words. */
  alt: string;
  /** As the exhbt page's metadata gives them to those apps (generateMetadata on the exhbt's page). */
  title: string;
  description: string;
  /** The host those apps print under the picture: the person's address. */
  host: string;
};

/** A publish on a plan with an address: the exhbt is out. */
export type LiveFinish = {
  kind: "live";
  /** The exhbt's title, for the line a screen reader hears. */
  title: string;
  /** The first line, from liveLine in lib/exhbt/publish-words.ts (see liveHeadline below). */
  headline: string;
  /** The name in the person's address (name.exhbt.co.uk). */
  username: string;
  /** The exhbt's link after the address: "/gp-reminders". */
  path: string;
  /** What Copy link copies: the exhbt's whole link. */
  url: string;
  /** Where View it goes. */
  viewHref: string;
  /** The checks that are true of this exhbt, in the page's own words (liveChecks below). Each gets a tick. */
  checks: string[];
  preview: FinishPreview;
  /** The one next step. */
  next: { label: string; href: string };
  /**
   * The person's portfolio, for the quiet link under the address: its home page, which PublishSheet takes from `liveBase`,
   * as "See your exhbt" does. Whether this one is listed there is in the first line (liveHeadline).
   */
  portfolio: { href: string };
};

/** On Free an exhbt can't go out: it is saved as a draft only its owner can see. */
export type FreeFinish = {
  kind: "free";
  /** The plan that publishes, by name (PLAN_NAMES in lib/entitlements.ts). */
  plan: string;
  /** An address as it would look, so "your address" means something to a person who has none. */
  exampleHost: string;
  /** The address reserved for them, if they have one. */
  host?: string;
  /** The one green button. Null while payments aren't open (lib/stripe.ts paymentsOpen): nothing to buy, so no price. */
  upgrade: { label: string; href: string } | null;
  /** The quiet second: back to the person's portfolio. The one button when there is no upgrade. */
  portfolioHref: string;
  /** The person's own page with the draft on it, if the caller has it to show (decision 0033). */
  page?: ReactNode;
};

export type FinishWords = LiveFinish | FreeFinish;

/** The first line. A hidden exhbt is live at its link and not on the portfolio's home page, and the line says so. */
export const liveHeadline = (hidden: boolean): string => liveLine(false, hidden);

/**
 * The checks as a published exhbt's own page prints them (ProjectView): confirmed by its author, its file if it has
 * one, and our checks, which run at every publish. Only for an exhbt that has just been published. The eight new
 * looks say what was confirmed and leave our own checks to the guide; the earlier ones keep the words they have.
 */
export function liveChecks(firstName: string, hasSource: boolean, newLook = false, hasNumbers = true): string[] {
  const source = hasSource ? ["Source attached"] : [];
  if (newLook) return [hasNumbers ? `${firstName} confirmed every number` : `Confirmed by ${firstName}`, ...source];
  return [`Confirmed by ${firstName}`, ...source, "Checked by exhbt"];
}

/**
 * Free's offer, with the plan's name and price read from lib/entitlements.ts. With `paymentsOpen` false (lib/stripe.ts
 * paymentsOpen, passed by the caller) there is no price and no upgrade: the panel says payments aren't open instead.
 */
export function freeFinish({
  portfolioHref,
  upgradeHref = "/account/billing",
  page,
  paymentsOpen = true,
  host,
}: {
  portfolioHref: string;
  upgradeHref?: string;
  page?: ReactNode;
  paymentsOpen?: boolean;
  host?: string;
}): FreeFinish {
  const plan = PLAN_NAMES.premium;
  const price = priceEach("premium");
  return {
    kind: "free",
    plan,
    exampleHost: portfolioHost("name"),
    host,
    upgrade: paymentsOpen ? { label: `Upgrade to ${plan}${price ? ` (${price})` : ""}`, href: upgradeHref } : null,
    portfolioHref,
    page,
  };
}
