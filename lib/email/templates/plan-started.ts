/**
 * "Your <plan> plan has started": the record of the order that somebody can keep, sent as the plan starts, with everything the
 * page before the order said (s.257(9) of the Digital Markets, Competition and Consumers Act 2024: on a durable medium, before
 * the service starts). The Stripe webhook sends it once for each subscription, when Checkout completes (lib/plan-notices.ts).
 */
import { PLAN_NAMES, PRICE_PENCE, billingPeriod, priceEach } from "@/lib/entitlements";
import { dayLabel } from "@/lib/legal";
import { fullDetails, keyFacts, londonDay, oldPlanStops, type DetailOptions, type PaidPlanName } from "@/lib/plan-facts";
import { planEmail, type PlanEmail, type PlanEmailLinks } from "./plan-email";

export function planStartedEmail(o: {
  plan: PaidPlanName;
  /** When they paid: their first days to change their mind begin that day. */
  startedAt: string;
  /** When the period paid for ends and the plan renews (ISO), as the webhook stores it. Without it no date is given here. */
  renewsAt: string | null;
  /** What they paid, less any discount. Without it the plan's price stands. */
  pence?: number | null;
  /** The day it goes, when that isn't the day they paid: their days to change their mind then run on (regulation 5). */
  told?: string;
  features?: DetailOptions["features"];
  seller?: DetailOptions["seller"];
  /** They moved here from Premium (decision 0068), and this is what came off. */
  move?: DetailOptions["move"];
  links: PlanEmailLinks;
}): PlanEmail {
  const name = PLAN_NAMES[o.plan];
  const day = londonDay(o.startedAt);
  const renews = o.renewsAt && !Number.isNaN(Date.parse(o.renewsAt)) ? londonDay(o.renewsAt) : null;
  return planEmail({
    subject: `Your ${name} plan has started`,
    preheader: "What you’ve bought, how to end it, and how to get your money back if you change your mind.",
    heading: `Your ${name} plan has started`,
    parts: [
      { is: "p", said: `${name} is ${priceEach(o.plan)}, paid through Stripe. Your plan is on now. It renews automatically every ${billingPeriod(o.plan)} until you end it.${renews ? ` The next renewal is on ${dayLabel(renews)}.` : ""}` },
      ...(o.move ? [{ is: "p" as const, said: `${name} takes the place of ${PLAN_NAMES.premium}. ${oldPlanStops(o.move, true)}` }] : []),
      { is: "facts", facts: keyFacts(o.plan, undefined, { day, pence: o.pence ?? PRICE_PENCE[o.plan] - (o.move?.left ?? 0) }, o.move) },
      { is: "button", label: "Open Billing", href: o.links.billingUrl },
      { is: "title", said: "The full details" },
      { is: "details", details: fullDetails(o.plan, { day, paid: true, pence: o.pence, told: o.told, renews, features: o.features, seller: o.seller, move: o.move }) },
    ],
    links: o.links,
    reason: "You’re getting this because you started a paid plan on Exhbt. Keep it as your record of what you bought.",
  });
}
