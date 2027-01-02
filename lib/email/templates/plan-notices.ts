/**
 * The three notices a paid plan has after it starts (decision 0066). The law says what each must hold (the Digital Markets,
 * Competition and Consumers Act 2024, sections 258, 259, 261 and 266 with Schedule 23, Part 3, and regulations 34 to 36 of
 * SI 2026/1275): its purpose plain at once, its facts above anything else, and nothing sold in it. lib/plan-notices.ts sends them.
 */
import { CONTACT_EMAIL, contactMailto, SELLER, sellerSaid, type Seller } from "@/lib/business";
import { PLAN_NAMES, billingPeriod, type Plan } from "@/lib/entitlements";
import { CHANGE_OF_MIND_DAYS, dayLabel } from "@/lib/legal";
import { BILLING_ADDRESS, daysEnd, lastDayToCancel, londonDay, money, plusDays, plusYear, type Fact, type PaidPlanName } from "@/lib/plan-facts";
import { planEmail, type PlanEmail, type PlanEmailLinks } from "./plan-email";

type Common = { plan: PaidPlanName; links: PlanEmailLinks; seller?: Seller | null };
/** The seller's name and address at the foot, once there are any (lib/business.ts). */
const from = (seller: Seller | null = SELLER) => (seller ? ` Sent by ${sellerSaid(seller)}` : "");

/** Before each renewal, twice a year: what they'll pay, when, and how to end the plan first. The numbers are Schedule 23's. */
export function planReminderEmail(o: Common & { renewsAt: string; pence: number; /** When the plan began (ISO). */ began?: string; /** What the last renewal came to, if there has been one. */ last?: { pence: number; at: string } | null }): PlanEmail {
  const name = PLAN_NAMES[o.plan];
  const day = londonDay(o.renewsAt);
  const [when, price] = [dayLabel(day), money(o.pence)];
  const more = o.last ? o.pence - o.last.pence : 0;
  const facts: Fact[] = [
    // 32 and 33
    ...(o.last ? [{ name: "Last time", said: `Your last renewal was ${money(o.last.pence)}, on ${dayLabel(londonDay(o.last.at))}.${more > 0 ? ` This one is ${money(more)} more.` : ""}` }] : []),
    // 39
    { name: "How to end your plan", said: `In Billing at ${BILLING_ADDRESS}, or by an email to ${CONTACT_EMAIL}. The last day to do it is ${dayLabel(plusDays(day, -1))}. Your plan then stays on until ${when} and nothing more is taken.` },
    // 37
    { name: "The least you’ll pay if you do nothing", said: `${price}.` },
    // 38
    { name: "The renewal after that", said: `${dayLabel(londonDay(plusYear(o.renewsAt, o.began)))}.` },
  ];
  return planEmail({
    // 31
    subject: `Your ${name} plan renews on ${when} for ${price}`,
    preheader: `You’ll be charged ${price} unless you end your plan first.`,
    heading: `Your ${name} plan renews on ${when} for ${price}`,
    parts: [
      // 30
      { is: "p", said: `You’ll be charged ${price} on ${when}, unless you end your plan before then.` },
      { is: "facts", facts },
      { is: "button", label: "Open Billing", href: o.links.billingUrl },
    ],
    links: o.links,
    reason: `You’re getting this because you have a paid plan on Exhbt. We send one like it twice before each renewal.${from(o.seller)}`,
  });
}

/** On the day a plan renews, in a message with nothing else in it: they have the same days again to change their mind. */
export function planRenewedEmail(o: Common & { renewedAt: string; pence: number; /** Paid from credit on their account, which a move to a smaller plan can leave. */ credit?: number; /** Their card was turned down that day. */ failed?: boolean; /** The day it goes, if that is a later one: the days then run on (regulation 6). */ told?: string }): PlanEmail {
  const name = PLAN_NAMES[o.plan];
  const day = londonDay(o.renewedAt);
  const [ends, price, credit] = [dayLabel(lastDayToCancel(day, o.told)), money(o.pence), o.credit ?? 0];
  return planEmail({
    subject: `Your ${name} plan has renewed. You can cancel it until ${ends}`,
    preheader: "Cancel in that time and you get everything back.",
    heading: `Your ${name} plan has renewed. You can cancel it until ${ends}`,
    parts: [
      { is: "p", said: `It renewed on ${dayLabel(day)} and goes on for another ${billingPeriod(o.plan)}. If you don’t want it, you have ${CHANGE_OF_MIND_DAYS} days to cancel it.` },
      {
        is: "facts",
        facts: [
          { name: `Your ${CHANGE_OF_MIND_DAYS} days`, said: `They began on ${dayLabel(day)}${daysEnd(day, o.told)}` },
          { name: "How to cancel", said: `Email ${CONTACT_EMAIL} and say so. Any clear message will do, and you don’t need a reason.` },
          o.pence === 0 && credit
            ? { name: "What you get back", said: `The whole ${money(credit)}, which came from credit on your account, within ${CHANGE_OF_MIND_DAYS} days of your message.` }
            : o.pence === 0
            ? { name: "What you get back", said: "This renewal cost you nothing, so there’s nothing to send back." }
            : o.failed
            ? { name: "What you get back", said: `Your payment of ${price} was turned down, so there’s nothing to send back yet. If it goes through later, you get all of it back, the way you paid, within ${CHANGE_OF_MIND_DAYS} days of your message. If you cancel first, you won’t owe it.` }
            : { name: "What you get back", said: `The whole ${price}, the way you paid it, within ${CHANGE_OF_MIND_DAYS} days of your message.${credit ? ` The ${money(credit)} that came from credit on your account comes back too.` : ""}` },
          { name: "Keeping this right", said: "Nothing you do on Exhbt takes it away or makes the refund smaller." },
        ],
      },
      { is: "button", label: "Cancel by email", href: contactMailto(`Cancel my ${name} plan`, "Please cancel my plan and refund the renewal.") },
    ],
    links: o.links,
    reason: `You’re getting this because your paid plan on Exhbt has renewed.${from(o.seller)}`,
    alone: true,
  });
}

/** Why a plan ended: they ended it, a renewal was never paid, they deleted their account, or Stripe gave another reason. */
export type EndedWhy = "asked" | "unpaid" | "account" | "other";
const WHY: Record<EndedWhy, string> = {
  asked: "You’ve ended it.",
  unpaid: "Your renewal payment didn’t go through, so your plan has ended.",
  account: "You deleted your account, which ended your plan.",
  other: "Your plan has ended.",
};

/** What becomes of the account then, by the plan it is on once this one is over (`next`). */
function afterwards(next: Plan, stopped: boolean, trial?: string): string {
  if (trial) return `You still have your free trial of ${PLAN_NAMES[next]}, which runs to the end of ${trial}. Nothing is deleted.`;
  if (next === "premium" || next === "max") return `This doesn’t change your other plan, ${PLAN_NAMES[next]}. Nothing is deleted.`;
  const until = "You keep everything in it until then. After that";
  return next === "institutional"
    ? `${stopped ? "Your university’s licence covers your account now" : `${until} your university’s licence covers your account`}, so there’s nothing to pay. Your page and your projects stay as they are.`
    : `${stopped ? "Your account is back on" : `${until} your account goes back to`} ${PLAN_NAMES.free}, so your page isn’t public. Nothing is deleted.`;
}

/** As soon as a plan is ended: the day it stops, before anything else. */
export function planEndedEmail(o: Common & { endsAt: string; /** The plan has stopped already. */ stopped: boolean; /** The plan they are on after it: Free, unless their university or another plan of theirs covers them. */ next?: Plan; /** `next` is theirs by a free trial (decision 0069): its last day. */ trial?: string; why?: EndedWhy; /** The last payment, while its days to change their mind still run. */ paidAt?: string | null; /** In pence, what came off that payment for the plan it took the place of (decision 0068): they get that back too. */ cameOff?: number; /** Their last payment was turned down, and Stripe is still trying it: until when they can say they won't pay it (a day in London), or null when that day has gone. */ owed?: { until: string | null } }): PlanEmail {
  const { why = "asked", stopped, next = "free" } = o;
  const name = PLAN_NAMES[o.plan];
  const when = dayLabel(londonDay(o.endsAt));
  const stops = `${stopped ? "stopped" : "stops"} on ${when}`;
  const after = why === "account" ? "Your page and your projects go with your account." : afterwards(next, stopped, o.trial);
  const nothing = o.owed ? "Your last payment was turned down, and Stripe may try it again. Nothing else will be taken." : "Nothing more will be taken.";
  return planEmail({
    subject: why === "unpaid" || why === "other" ? `Your ${name} plan has ended. It ${stops}` : `You’ve ended your ${name} plan. It ${stops}`,
    preheader: nothing,
    heading: `Your ${name} plan ${stops}`,
    parts: [
      { is: "p", said: `${WHY[why]} ${nothing}` },
      ...(o.owed?.until ? [{ is: "p" as const, said: `If you don’t want to pay it, email ${CONTACT_EMAIL} by the end of ${dayLabel(o.owed.until)} and say you’ve changed your mind. Your plan then ends straight away, and you won’t owe it.` }] : []),
      { is: "p", said: after },
      ...(o.paidAt
        ? [
            {
              is: "p" as const,
              said: `You paid on ${dayLabel(londonDay(o.paidAt))}, so you can still get all of that back${o.cameOff ? `, and the ${money(o.cameOff)} that came off for ${PLAN_NAMES.premium}` : ""}. Email ${CONTACT_EMAIL} by the end of ${dayLabel(lastDayToCancel(londonDay(o.paidAt)))} and say you’ve changed your mind. If you’ve told us already, there’s nothing more to do. The money comes back the way you paid, within ${CHANGE_OF_MIND_DAYS} days of your message.`,
            },
          ]
        : []),
    ],
    links: o.links,
    reason: `You’re getting this because your paid plan on Exhbt has ended.${from(o.seller)}`,
  });
}
