/**
 * Whether someone can pay: the rule and nothing else. lib/stripe.ts paymentsOpen() reads the settings and the
 * request and asks this, and everything that offers a price asks paymentsOpen(). Like lib/portfolio-kind.ts, it reads
 * no request and no setting itself, so the tests run it exactly as it ships (e2e/payments-closed.spec.ts).
 *
 * Open only when Stripe's two keys are set and both price ids are real ones. wrangler.jsonc ships the price ids as
 * placeholders ("price_REPLACE_WITH_PREMIUM"), which nobody can buy, so with them payments are closed even once the
 * keys are set.
 *
 * It also owns the sentences the site says in place of a price while nobody can pay.
 */

import { PLAN_NAMES, PRICE_CURRENCY, PRICE_PENCE, billingPeriod } from "./entitlements";

/** What the site says, plainly, where it would otherwise offer a price or a plan to choose while nobody can pay. */
export const PAYMENTS_NOT_OPEN = "Payments aren’t open yet.";

/**
 * What is true of Free's exhbts while nobody can pay, in the chooser's words (FreePrivateLine in
 * app/(app)/exhbts/new/Chooser.tsx): said by the chooser and the upload form, and by the list of exhbts and Billing
 * where they would otherwise offer Premium. With payments open the chooser adds how that changes.
 */
export const FREE_STAYS_PRIVATE = `On ${PLAN_NAMES.free}, an exhbt stays private: only you can see it.`;

/**
 * A full plan while nobody can pay: how many exhbts it holds and how to make room, with no move to a bigger plan (the
 * plan rule's own reason offers one, lib/plan-rules.ts canCreateExhbt, and nobody can take it). Its last words are the
 * rule's own for the biggest plan. The figure is the plan's (lib/entitlements.ts); over it, after a move to a smaller
 * plan, it says how many to delete. Every screen that would give the rule's reason gives this in its place
 * (roomToStart, lib/plan.ts), and the list of exhbts says it under the list.
 */
export function fullWhileClosed(max: number, count: number): string {
  const over = count - max + 1;
  return `Your plan holds ${max} ${max === 1 ? "exhbt" : "exhbts"}. Delete ${over > 1 ? over : count === 1 ? "it" : "one"} to start another.`;
}

/** The four Stripe settings (docs/phase-2.md section 2), as they are set, if they are. */
export type PaymentSettings = {
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  STRIPE_PRICE_PREMIUM?: string;
  STRIPE_PRICE_MAX?: string;
};

/**
 * Development only: closes payments for one browser (/dev/payments?state=closed sets it), so the tests can see the
 * site as it is while nobody can pay, though the test server's Stripe settings are set. It can only close them,
 * never open them, and it is never read in production.
 */
export const PAYMENTS_DEV_COOKIE = "exhbt-payments";

/** What decides, all of it. */
export type PaymentFacts = {
  settings: PaymentSettings;
  /** process.env.NODE_ENV is "production". */
  production: boolean;
  /** The development cookie (PAYMENTS_DEV_COOKIE), if the browser sent one. */
  devCookie?: string;
};

/** A price id wrangler.jsonc ships as a stand-in for the real one. */
export const isPlaceholderPrice = (id: string) => id.startsWith("price_REPLACE");

const realPrice = (id: string | undefined) => Boolean(id) && !isPlaceholderPrice(id!);

/** The part of a Stripe price Checkout needs, and nothing else. */
export type CheckoutPrice = {
  active: boolean;
  /** Stripe's `price.type`: "recurring" or "one_time". */
  type: string;
  /** Stripe's `recurring.interval` and `recurring.interval_count`: a price on "month" with a count of 3 renews every 3 months. */
  recurring: { interval: string; intervalCount: number } | null;
};

/**
 * Why this Stripe price cannot be sold for the plan, or null when Checkout can use it.
 * It has to renew once every billingPeriod (lib/entitlements.ts), so the interval has to match and its count be 1:
 * Checkout charges whatever the price says, and the site and the terms say the other.
 */
export function checkoutPriceProblem(plan: "premium" | "max", price: CheckoutPrice): string | null {
  if (!price.active) return "That price is switched off in Stripe. Nothing was charged.";
  if (price.type !== "recurring" || !price.recurring) {
    return "That Stripe price is a one-off charge. This plan needs a recurring price. Nothing was charged.";
  }
  const want = billingPeriod(plan);
  const { interval, intervalCount } = price.recurring;
  if (interval !== want || intervalCount !== 1) {
    const every = intervalCount === 1 ? interval : `${intervalCount} ${interval}s`;
    return `That Stripe price renews every ${every}. This plan renews every ${want}. Nothing was charged.`;
  }
  return null;
}

/** What a Stripe price charges: the amount in the currency's smallest unit (pence), the currency, and how often. */
export type ChargedPrice = { unitAmount: number | null; currency: string; interval: string | null; intervalCount: number | null };

/** Whether each part of a Stripe price agrees with what the site says the plan costs. */
export type PriceAgreement = { amount: boolean; currency: boolean; interval: boolean };

/**
 * Whether a Stripe price charges what the site says for the plan: PRICE_PENCE, in PRICE_CURRENCY, once every
 * billingPeriod (lib/entitlements.ts). /api/health reports it as true or false only. Checkout never refuses on it
 * (checkoutPriceProblem is what Checkout asks): a wrong figure is put right in Stripe's dashboard.
 */
export function priceAgreement(plan: "premium" | "max", price: ChargedPrice): PriceAgreement {
  return {
    amount: price.unitAmount === PRICE_PENCE[plan],
    currency: price.currency.toLowerCase() === PRICE_CURRENCY,
    interval: price.interval === billingPeriod(plan) && price.intervalCount === 1,
  };
}

/** A Stripe sentence safe to show on Billing. Secrets and control characters are dropped. */
export function publicStripeReason(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const clean = raw
    .replace(/sk_(?:live|test)_[A-Za-z0-9]+/g, "")
    .replace(/whsec_[A-Za-z0-9]+/g, "")
    .replace(/[\u0000-\u001f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return undefined;
  return clean.length > 200 ? `${clean.slice(0, 197)}…` : clean;
}

export function paymentsOpenFor({ settings: s, production, devCookie }: PaymentFacts): boolean {
  const keys = Boolean(s.STRIPE_SECRET_KEY && s.STRIPE_WEBHOOK_SECRET);
  const prices = realPrice(s.STRIPE_PRICE_PREMIUM) && realPrice(s.STRIPE_PRICE_MAX);
  // One way only: the development cookie can close payments for one browser, never open them.
  const closedHere = !production && devCookie === "closed";
  return keys && prices && !closedHere;
}
