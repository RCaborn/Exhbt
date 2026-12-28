/**
 * WHAT SOMEBODY IS TOLD ABOUT A PAID PLAN (decision 0066): the page before they pay (app/(app)/account/billing/order), Stripe's
 * last button, every email about a plan (lib/email/templates/) and the job that sends the reminders (lib/plan-reminders.ts) all
 * read it here. Prices, days and addresses come from their own files, so a change there changes every sentence.
 *
 * The law is Part 4 Chapter 2 of the Digital Markets, Competition and Consumers Act 2024, from 1 January 2027, with the
 * Consumer Subscription Contracts (Cancellation and Information) Regulations 2026 (SI 2026/1275). The numbers beside each part
 * are the paragraphs of the Act's Schedule 23. e2e/plan-law-words.spec.ts has a check for each.
 *
 * Plain code: no server, no request. Change PLAN_FACTS_UPDATED (lib/legal.ts) when the words change.
 */
import { CONTACT_EMAIL, sellerSaid, type Seller } from "./business";
import { ENTITLEMENTS, PLAN_NAMES, PRICE_PENCE, billingPeriod, planFeatures } from "./entitlements";
import { APP_HOST } from "./hosts";
import { CHANGE_OF_MIND_DAYS, dayLabel } from "./legal";
import type { Left } from "./plan-move";

export type PaidPlanName = "premium" | "max";
/** A part of a page or an email: a short name, and what is said under it. `list`: its lines stand as a list. */
export type Fact = { name: string; said: string };
export type Detail = { name: string; said: string[]; list?: boolean };

/** The two reminders before each renewal, in days before it (s.259(3) and (6)). The sentence and the job read the same days. */
export const REMIND_EARLY = { from: 40, to: 30 } as const;
export const REMIND = { from: 14, to: 7 } as const;

/** Where a plan is ended, as it is printed. */
export const BILLING_ADDRESS = `${APP_HOST}/account/billing`;

/* ---------------- Money and days ---------------- */

/** 900 as "£9", 75 as "75p", 1650 as "£16.50". */
export const money = (pence: number): string => (pence > 0 && pence < 100 ? `${pence}p` : `£${pence % 100 === 0 ? pence / 100 : (pence / 100).toFixed(2)}`);

const DAY_MS = 86_400_000;
const inLondon = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" });
/** The day it is in London at a moment, as "2028-01-03". */
export const londonDay = (at: Date | string | number): string => inLondon.format(new Date(at));
export const plusDays = (day: string, days: number): string => new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
/**
 * The same day a year on, or the same moment ("2028-01-03T10:00:00.000Z"), which is how Stripe counts: where the clocks have changed
 * between, London can have the next day. 29 February becomes the 28th, and a plan `began` on the 29th has it back in a leap year.
 */
export function plusYear(at: string, began: string = at): string {
  const [y, day, time] = [Number(at.slice(0, 4)) + 1, at.slice(4, 10), at.slice(10)];
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const lastOfFebruary = day === "-02-29" || (day === "-02-28" && began.slice(4, 10) === "-02-29");
  return `${y}${lastOfFebruary ? (leap ? "-02-29" : "-02-28") : day}${time}`;
}
/**
 * The last of the days to change your mind, for a payment on `day`: they run to the end of the 14th day after it (s.265). An email
 * that owed them those days and went on a later day (`told`) starts them again from then (regulations 5 and 6).
 */
export const lastDayToCancel = (day: string, told: string = day): string => plusDays(told > day ? told : day, CHANGE_OF_MIND_DAYS);
/** When those days end, for an email, after it has said when they began. */
export const daysEnd = (day: string, told: string = day): string =>
  told > day ? `. We sent this on ${dayLabel(told)}, so they run on to the end of ${dayLabel(lastDayToCancel(day, told))}.` : ` and end at the end of ${dayLabel(lastDayToCancel(day))}.`;

/* ---------------- Moving from Premium to Max (decision 0068) ---------------- */

/** A move, for the words: what comes off for Premium. `pending`: ordered, and the money is still on its way (a way to pay that takes days). */
export type Moving = Left & { pending?: boolean };
const OLD = PLAN_NAMES.premium;

/** "£11.04 today: £20 for a year of Max, less £8.96 for the 363 days you have left of Premium", or why nothing comes off. `on`: the day they paid. */
function sumOf(plan: PaidPlanName, now: string, price: string, { left, days, paid }: Moving, on?: string): string {
  const [when, year] = [on ? `on ${dayLabel(on)}` : "today", `for a ${billingPeriod(plan)} of ${PLAN_NAMES[plan]}`];
  if (left > 0) return `${now} ${when}: ${price} ${year}, less ${money(left)} for the ${days === 1 ? "one day" : `${days} days`} you ${on ? "had" : "have"} left of ${OLD}`;
  const why = paid > 0 ? `${on ? "There was" : "There’s"} nothing left of ${OLD} to take off` : `${OLD} cost you nothing, so nothing ${on ? "came" : "comes"} off`;
  return `${now} ${when}, ${year}. ${why}`;
}
/** What becomes of Premium. Stripe says a payment went through a moment after it was made, or days after it for some ways to pay. */
export function oldPlanStops(move: Moving, over = false): string {
  if (move.pending) return `${OLD} stops when your payment goes through, and nothing more is taken for it after that. If the payment doesn’t go through, you keep ${OLD}.`;
  return over ? `${OLD} has stopped, and nothing more is taken for it.` : `${OLD} stops as soon as your payment goes through. It won’t renew, and nothing more is taken for it.`;
}

/** On Stripe's page and on the receipt, beside the sum that comes off (Stripe takes 40 letters). */
export const OFF_FOR_PREMIUM = `What’s left of ${OLD}`;
/** The form was sent with a sum that isn't today's any more, and nothing went to Stripe. */
export const SUM_CHANGED = "The sum has changed since you opened this page. Look at it again before you go on. Nothing was charged.";
/** Stripe didn't say what they paid for Premium, so there is no sum to show. */
export const SUM_UNKNOWN = {
  title: `We can’t say what you’d pay today, because Stripe didn’t tell us what you’ve paid for ${OLD}.`,
  more: `Nothing was charged. Try again in a minute. If it goes on, email ${CONTACT_EMAIL}.`,
};
/** The same, once the button had been pressed: by now Stripe has answered, and the page has a sum again. */
export const STRIPE_AWAY = "Stripe didn’t answer, so its payment page wasn’t opened. Nothing was charged. Please try again.";
/** Stripe refused the page, or what comes off. Its own words are for our log. */
export const MOVE_FAILED = `Stripe couldn’t open the payment page. Nothing was charged, and you still have ${OLD}. Please try again.`;

/* ---------------- The key facts (Schedule 23, Part 1) ---------------- */

/** What a plan costs in pence, by plan. Handed in only by a test that changes a price and looks at the words. */
type Pence = Readonly<Record<PaidPlanName, number>>;

/** "every year" */
const every = (plan: PaidPlanName) => `every ${billingPeriod(plan)}`;

function aMonth(plan: PaidPlanName, pence: number): string {
  if (billingPeriod(plan) !== "year") return "";
  const each = pence / 12;
  return ` That’s ${Number.isInteger(each) ? "" : "about "}${money(Math.round(each))} a month.`;
}

/**
 * All of them together, in the Act's order, for the page before the order and the email after it, which says what was `paid` and when.
 * With a `move`, the sum is what's left to pay today, and one more says what becomes of the plan they had.
 */
export function keyFacts(plan: PaidPlanName, pence: Pence = PRICE_PENCE, paid?: { day: string; pence: number }, move?: Moving): Fact[] {
  const price = money(pence[plan]);
  const period = billingPeriod(plan);
  const now = money(paid?.pence ?? pence[plan] - (move?.left ?? 0));
  // A discount code typed on Stripe's page. It can be for the first year or for more, which only Stripe knows.
  const discount = !move && paid && paid.pence < pence[plan];
  const pay = move
    ? `${sumOf(plan, now, price, move, paid?.day)}. Then ${price} ${every(plan)}.${aMonth(plan, pence[plan])}`
    : discount
    ? `${money(paid.pence)} on ${dayLabel(paid.day)}, with your discount. Then ${price} ${every(plan)}, less any discount you still have.`
    : `${price} ${paid ? `on ${dayLabel(paid.day)}` : "today"}, then ${price} ${every(plan)}.${aMonth(plan, pence[plan])}`;
  return [
    // 4 and 5
    { name: "What you pay", said: pay },
    ...(move ? [{ name: `Your ${OLD} plan`, said: oldPlanStops(move, !!paid) }] : []),
    // 2
    { name: "How long it lasts", said: "It goes on, and you go on paying, until you end it. There’s no minimum time." },
    // 6
    { name: "The least you’ll pay in all", said: move || discount ? now : price },
    // 7
    { name: "Price changes", said: "Our terms don’t let us change your price, or how often you pay, while your plan goes on." },
    // 8 and 9
    { name: "How to end it", said: `In Billing at ${BILLING_ADDRESS}, or by an email to ${CONTACT_EMAIL}. You don’t have to give notice, and your plan stays on until the end of the ${period} you’ve paid for.` },
    // 10
    { name: "Reminders", said: `We’ll email you ${REMIND_EARLY.to} to ${REMIND_EARLY.from} days before each renewal, and again ${REMIND.to} to ${REMIND.from} days before it.` },
    // 11
    {
      name: "Changing your mind",
      said: `${
        move?.left
          ? `You can cancel within ${CHANGE_OF_MIND_DAYS} days of paying and get back the ${now} and the ${money(move.left)} that came off for ${OLD}. After each renewal you have ${CHANGE_OF_MIND_DAYS} days to get the whole renewal back.`
          : `You can cancel within ${CHANGE_OF_MIND_DAYS} days of paying, and within ${CHANGE_OF_MIND_DAYS} days of each renewal, and get everything back.`
      } The full details below say how.`,
    },
  ];
}

/**
 * Beside Stripe's last button, where the press has to say that it means paying (s.257(2)): without that nobody is bound by it.
 * A discount code is typed on that page, so the first sum can be less. No code can be typed for a move,
 * so that sum is the whole of it. It doesn't name the button, whose word is Stripe's.
 */
export function paySentence(plan: PaidPlanName, pence: Pence = PRICE_PENCE, move?: Moving): string {
  const price = money(pence[plan]);
  if (move) return `When you press the button to pay, you agree to pay ${money(pence[plan] - move.left)} now and ${price} ${every(plan)} until you end your plan. ${OLD} stops as soon as your payment goes through.`;
  return `When you press the button to pay, you agree to pay ${price} now, less any discount shown here, and ${price} ${every(plan)} until you end your plan.`;
}

/* ---------------- The full details (Schedule 23, Part 2) ---------------- */

export type DetailOptions = {
  /** What the site's switches add to a plan's list (planFeatures). */
  features?: Parameters<typeof planFeatures>[1];
  /** The day they pay, or would if they paid now ("2027-01-03"). The first renewal and its days are worked out from it. */
  day: string;
  /** Already paid: the email, which says when the days began. */
  paid?: boolean;
  /** What they paid, once they have: a discount code can make it less than the price. */
  pence?: number | null;
  /** The day the email goes. */
  told?: string;
  /** When Stripe says the plan renews, once it has. */
  renews?: string | null;
  seller?: Seller | null;
  /** They move from Premium, and this is what comes off. */
  move?: Moving;
};

export function fullDetails(plan: PaidPlanName, { features, day, paid = false, pence, told, renews, seller, move }: DetailOptions): Detail[] {
  const price = money(PRICE_PENCE[plan]);
  const period = billingPeriod(plan);
  const e = ENTITLEMENTS[plan];
  const first = renews ?? plusYear(day);
  const [ends, laterEnds] = [dayLabel(lastDayToCancel(day)), dayLabel(lastDayToCancel(first))];
  const discount = !move && paid && typeof pence === "number" && pence < PRICE_PENCE[plan];
  const now = money(typeof pence === "number" ? pence : PRICE_PENCE[plan] - (move?.left ?? 0));
  return [
    // 14, and the limits of 27
    {
      name: "What you get",
      list: true,
      said: [...planFeatures(plan, features), `${e.draftsPer30Days} AI drafts a month`, `${e.storageMbTotal} MB for your files, up to ${e.uploadMbPerFile} MB each`],
    },
    // 15 and 16
    { name: "Who you’re buying from", said: [`${sellerSaid(seller)} Email us at ${CONTACT_EMAIL}.`] },
    // 18, 19 and 26
    {
      name: "Paying",
      said: [
        `${move?.pending ? `Your payment of ${now} is on its way, and your plan is on already.` : paid ? `You paid ${move || discount ? now : price} on Stripe’s page, and your plan started as soon as that went through.` : `You pay ${move ? now : price} on Stripe’s page, and your plan starts as soon as that goes through.`} Each ${period} on the day it renews, Stripe takes ${price}${discount ? ", less any discount you still have," : ""} the same way. There’s nothing else to pay.`,
        ...(move?.left
          ? [`The ${money(move.left)} that ${paid ? "came" : "comes"} off is what ${paid ? "was" : "is"} left of the ${money(move.paid)} you paid for ${paid ? "that" : "this"} ${period} of ${OLD}: ${move.days} of its ${move.of} days, counting ${paid ? "the day you ordered" : "today"}, rounded up to a whole penny.`]
          : []),
        ...(move ? [oldPlanStops(move, paid)] : []),
        "If a renewal payment fails, you keep your plan while Stripe tries again.",
      ],
    },
    // 21
    {
      name: `Your first ${CHANGE_OF_MIND_DAYS} days`,
      said: [
        paid
          ? `You can cancel and get everything back. Your ${CHANGE_OF_MIND_DAYS} days began on ${dayLabel(day)}, when you paid${told && told > day ? "" : ","}${daysEnd(day, told)}`
          : `You can cancel and get everything back. Your ${CHANGE_OF_MIND_DAYS} days begin on the day you pay. Pay today and they end at the end of ${ends}.`,
        `To cancel, email ${CONTACT_EMAIL} and say so. Any clear message will do, and you don’t need a reason.`,
        `You keep this right although your plan starts straight away. We send back ${move?.left ? `the ${now} and the ${money(move.left)} that came off for ${OLD}, the way you paid each` : "all of it, the way you paid"}, within ${CHANGE_OF_MIND_DAYS} days of your message, with nothing kept back for the days you’ve used.`,
        ...(move ? [`Once ${OLD} has stopped it doesn’t start again, so if you cancel, your account goes back to ${PLAN_NAMES.free}.`] : []),
      ],
    },
    // 22
    {
      name: "After each renewal",
      said: [
        `You get the same ${CHANGE_OF_MIND_DAYS} days again every time your plan renews. ${paid ? "It first renews on" : "Pay today and it first renews on"} ${dayLabel(first)}, and those days end at the end of ${laterEnds}. They come round every ${period} after that, starting on the day it renews.`,
        "You cancel in the same way, get the whole renewal back, and keep this right whatever you’ve used.",
      ],
    },
    {
      name: "Ending your plan",
      said: [
        `You can end it at any time. In Billing at ${BILLING_ADDRESS}, press “Manage billing” and cancel there, or email ${CONTACT_EMAIL}. We’ll email you to say it’s ended.`,
        `Nothing more is taken after that. Your plan stays on until the end of the ${period} you’ve paid for, and then your account goes back to ${PLAN_NAMES.free}. Your page stops being public, and nothing is deleted.`,
      ],
    },
    // 20 and 24
    { name: "If something’s wrong", said: [`Email ${CONTACT_EMAIL} and tell us what happened. Complaints and questions both go there.`] },
    // 23
    {
      name: "Your rights",
      said: ["Under the Consumer Rights Act 2015, what you buy has to be as we describe it, fit for its purpose and of satisfactory quality. If it isn’t, we have to put it right, or give you some or all of your money back."],
    },
    // 27
    { name: "What you need", said: ["An Exhbt account and an up-to-date web browser, on a phone or a computer. There’s nothing to install."] },
  ];
}
