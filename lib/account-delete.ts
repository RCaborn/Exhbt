import type { SubscriptionRecord } from "./store";

/**
 * Deleting an account cancels, in Stripe, every plan Stripe could still charge for it, before anything is deleted
 * (app/api/account/delete). Once the account has gone nobody can open Billing to stop a renewal, so a plan that cannot
 * be cancelled stops the deletion: the caller deletes nothing and the account page says what to do.
 *
 * Pure (Stripe is passed in as `cancel`), so e2e/account-delete.spec.ts tests the decisions directly. The route passes
 * LIVE_SUBSCRIPTION_STATUSES (lib/store.ts), isStripeConfigured() and stripe().subscriptions.cancel (lib/stripe.ts), or in
 * the e2e tests the stand-in below.
 */

/** A Stripe subscription id. A complimentary plan's id starts comp_ (decision 0021): it lives in our table only. */
const STRIPE_SUBSCRIPTION = /^sub_/;

/** The subscriptions Stripe could still charge: a Stripe id in a live status. */
export function plansToCancel(subs: SubscriptionRecord[], liveStatuses: readonly string[]): SubscriptionRecord[] {
  return subs.filter((s) => STRIPE_SUBSCRIPTION.test(s.subscriptionId) && liveStatuses.includes(s.status));
}

export type PlansCancelled =
  | { ok: true; cancelled: string[] }
  /**
   * `failed` is the subscription that was not cancelled; `why` is Stripe's error, for the log only. `missing` is true
   * when Stripe answered that it has no such subscription (resource_missing): a webhook we missed, or a plan made under
   * other keys, such as test mode's after a switch to live ones. Trying again can't help with that one, so the account
   * page asks the person to email us. It still stops the deletion: the plan may live under keys this server doesn't use.
   */
  | { ok: false; failed: string; why: string; missing: boolean };

/**
 * Cancels each plan that plansToCancel finds, one at a time, and stops at the first that fails. With none to cancel it
 * calls nothing. With one to cancel and Stripe not set up here, nothing can cancel it, so that is a failure too.
 */
export async function cancelPlans(
  subs: SubscriptionRecord[],
  opts: { liveStatuses: readonly string[]; stripeReady: boolean; cancel: (subscriptionId: string) => Promise<unknown> },
): Promise<PlansCancelled> {
  const live = plansToCancel(subs, opts.liveStatuses);
  if (!live.length) return { ok: true, cancelled: [] };
  if (!opts.stripeReady) return { ok: false, failed: live[0]!.subscriptionId, why: "Stripe is not set up on this server", missing: false };
  const cancelled: string[] = [];
  for (const s of live) {
    try {
      await opts.cancel(s.subscriptionId);
      cancelled.push(s.subscriptionId);
    } catch (e) {
      return { ok: false, failed: s.subscriptionId, why: describe(e), missing: noSuchSubscription(e) };
    }
  }
  return { ok: true, cancelled };
}

/** Whether Stripe answered that it has no such subscription: Stripe's library puts the code resource_missing on the error. */
function noSuchSubscription(e: unknown): boolean {
  return typeof e === "object" && e !== null && (e as { code?: unknown }).code === "resource_missing";
}

/** A Stripe error's type and code with its message, e.g. "StripeConnectionError: An error occurred…". */
function describe(e: unknown): string {
  const err = (e ?? {}) as { type?: unknown; code?: unknown; message?: unknown; name?: unknown };
  const type = typeof err.type === "string" ? err.type : typeof err.name === "string" ? err.name : "Error";
  const code = typeof err.code === "string" ? ` (${err.code})` : "";
  const message = typeof err.message === "string" ? err.message : String(e);
  return `${type}${code}: ${message}`;
}

/**
 * Tests only: the e2e server sets EXHBT_STRIPE_CANCEL_TEST=1 (playwright.config.ts), and the route then cancels through
 * standInCancel instead of Stripe, so no test calls Stripe. Ignored in production and with Supabase, as the referrals'
 * stand-in is (lib/referrals.ts).
 */
export const cancelStandInOn = (supabaseConfigured: boolean) =>
  process.env.NODE_ENV !== "production" && process.env.EXHBT_STRIPE_CANCEL_TEST === "1" && !supabaseConfigured;

const stub = globalThis as unknown as { __exhbtCancelledPlans?: string[] };
/** The subscriptions the stand-in has cancelled since the server started (app/dev/plan-cancels reads them). */
export const standInCancelled = () => (stub.__exhbtCancelledPlans ??= []);

/**
 * Stripe's cancel, stood in for: a subscription id with "refuse" in it can't be cancelled (no connection), one with
 * "missing" in it is one Stripe has no record of (resource_missing, as Stripe's library throws it), and any other is
 * cancelled, and recorded.
 */
export async function standInCancel(subscriptionId: string): Promise<void> {
  if (subscriptionId.includes("refuse")) {
    throw Object.assign(new Error(`The stand-in for Stripe refuses ${subscriptionId}.`), { type: "StripeConnectionError" });
  }
  if (subscriptionId.includes("missing")) {
    throw Object.assign(new Error(`No such subscription: '${subscriptionId}'`), { type: "StripeInvalidRequestError", code: "resource_missing" });
  }
  standInCancelled().push(subscriptionId);
}
