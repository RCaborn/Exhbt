import { PLAN_FACTS_UPDATED } from "./legal";
import type { Store } from "./store";
import { stripe, type PaidPlan, type Stripe } from "./stripe";
import { isLive } from "./subscription";

/**
 * ONE PAYMENT PAGE AT A TIME (decision 0066). Stripe's page stays open for a day and can be paid all that time, so a second one, from
 * another tab or from Back and Choose again, could give one person two plans and two bills. So before a page is made, the last one we
 * opened for them is looked at: the same order goes back to it, a different order closes it first, and somebody who has just paid on
 * it isn't asked to pay again while Stripe's word about it (the webhook) is still on its way.
 * If it can't be looked at, a new one is made: this never stops anybody paying.
 *
 * For a move from Premium to Max (decision 0068) the order is also the plan it `replaces` and what is `left` of it, in pence, so a page
 * with another sum on it is another order. The plan they are leaving is no reason to stop: somebody who bought it an hour ago may move.
 * A move is stricter in two ways, because they have a plan already and lose nothing by waiting. The last page is looked at however old it
 * is, so that a webhook days late sells nobody Max twice. And where Stripe doesn't say, or doesn't close it, no other is opened: "away".
 */
type Order = { plan: PaidPlan; price: string; replaces?: string; left?: number };
const SAME = ["plan", "price", "replaces", "left"] as const;

/** How long Stripe leaves a page open, and how much of that has to be left to send somebody back to it. */
const OPEN_MS = 24 * 3_600_000, LEFT_MS = 30 * 60_000;

export async function paymentPageOpen(store: Store, userId: string, order: Order): Promise<{ url: string } | "paid" | "away" | null> {
  try {
    const last = (await store.eventsNamed(["checkout_opened"], userId)).at(-1);
    if (!last || (!order.replaces && Date.now() - Date.parse(last.at) > OPEN_MS)) return null;
    const { sessions } = stripe().checkout, id = String(last.props.session);
    const look = () => sessions.retrieve(id, { expand: ["subscription"] });
    let page = await look();
    if (page.status === "open") {
      const same = SAME.every((part) => last.props[part] === order[part]) && last.props.facts === PLAN_FACTS_UPDATED;
      if (same && page.url && page.expires_at * 1000 - Date.now() > LEFT_MS) return { url: page.url };
      // Paid at this very moment, it can't be closed any more. Asked again, it says so.
      page = await sessions.expire(id).catch(look);
      if (order.replaces && page.status === "open") return "away";
    }
    // A plan that began there and has ended since is no reason not to sell them another.
    const sub = page.status === "complete" ? page.subscription : null;
    return sub && typeof sub !== "string" && isLive(sub) && sub.id !== order.replaces ? "paid" : null;
  } catch (e) {
    console.error("startCheckout: the last payment page couldn't be looked at", e instanceof Error ? e.message : "unknown");
    // A page Stripe has never heard of, from its test mode, can't be paid on.
    return order.replaces && (e as { code?: unknown } | null)?.code !== "resource_missing" ? "away" : null;
  }
}

/**
 * Before an account is deleted: closes the payment pages it still has open, so that nobody pays for an account that has gone. Gives back
 * a plan bought there that Stripe may not have told us about yet, to be ended with the rest. If Stripe doesn't answer, the
 * deletion goes on: a plan paid for after it is ended by the webhook.
 *
 * With `replaces`, only the pages for a move from that Premium: it has ended by itself, perhaps with its money sent back, so what was
 * left of it mustn't come off Max any more.
 */
export async function closePaymentPages(store: Store, userId: string, replaces?: string): Promise<Stripe.Subscription[]> {
  const boughtOn = async (id: string): Promise<Stripe.Subscription[]> => {
    const { sessions } = stripe().checkout, quick = { timeout: 10_000, maxNetworkRetries: 0 };
    try {
      await sessions.expire(id, undefined, quick);
      return [];
    } catch (e) {
      // Stripe refuses to close one that is closed already, or paid. Any other failure is Stripe not answering.
      if ((e as { type?: unknown }).type !== "StripeInvalidRequestError") throw e;
      const { subscription: sub } = await sessions.retrieve(id, { expand: ["subscription"] }, quick);
      return sub && typeof sub !== "string" && isLive(sub) ? [sub] : [];
    }
  };
  const opened = (await store.eventsNamed(["checkout_opened"], userId)).filter((e) => Date.now() - Date.parse(e.at) < OPEN_MS && (!replaces || e.props.replaces === replaces));
  // One is open at a time, unless Stripe or the database didn't answer when the next was made, so the last three are enough.
  const bought = opened.slice(-3).map((e) =>
    boughtOn(String(e.props.session)).catch((e) => {
      console.error("[plans] a payment page that should be closed may still be open:", e instanceof Error ? e.message : "unknown");
      return [];
    }),
  );
  return (await Promise.all(bought)).flat();
}

/** Remembers the page just made, for the next time. */
export const rememberPaymentPage = (store: Store, userId: string, order: Order, session: string): Promise<void> =>
  store.logEvent("checkout_opened", userId, { ...order, facts: PLAN_FACTS_UPDATED, session });
