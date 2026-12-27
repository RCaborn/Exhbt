import { PLAN_FACTS_UPDATED } from "./legal";
import type { Store } from "./store";
import { stripe, type PaidPlan } from "./stripe";
import { isLive } from "./subscription";

/**
 * ONE PAYMENT PAGE AT A TIME (decision 0066). Stripe's page stays open for a day and can be paid all that time, so a second one, from
 * another tab or from Back and Choose again, could give one person two plans and two bills. So before a page is made, the last one we
 * opened for them is looked at: the same order goes back to it, a different order closes it first, and somebody who has just paid on
 * it isn't asked to pay again while Stripe's word about it (the webhook) is still on its way.
 * If it can't be looked at, a new one is made: this never stops anybody paying.
 */
type Order = { plan: PaidPlan; price: string };

/** How long Stripe leaves a page open, and how much of that has to be left to send somebody back to it. */
const OPEN_MS = 24 * 3_600_000, LEFT_MS = 30 * 60_000;

export async function paymentPageOpen(store: Store, userId: string, order: Order): Promise<{ url: string } | "paid" | null> {
  try {
    const last = (await store.eventsNamed(["checkout_opened"], userId)).at(-1);
    if (!last || Date.now() - Date.parse(last.at) > OPEN_MS) return null;
    const { sessions } = stripe().checkout, id = String(last.props.session);
    const look = () => sessions.retrieve(id, { expand: ["subscription"] });
    let page = await look();
    if (page.status === "open") {
      const same = last.props.plan === order.plan && last.props.price === order.price && last.props.facts === PLAN_FACTS_UPDATED;
      if (same && page.url && page.expires_at * 1000 - Date.now() > LEFT_MS) return { url: page.url };
      // Paid at this very moment, it can't be closed any more. Asked again, it says so.
      page = await sessions.expire(id).catch(look);
    }
    // A plan that began there and has ended since is no reason not to sell them another.
    const sub = page.status === "complete" ? page.subscription : null;
    return sub && typeof sub !== "string" && isLive(sub) ? "paid" : null;
  } catch (e) {
    console.error("startCheckout: the last payment page couldn't be looked at", e instanceof Error ? e.message : "unknown");
    return null;
  }
}

/** Remembers the page just made, for the next time. */
export const rememberPaymentPage = (store: Store, userId: string, order: Order, session: string): Promise<void> =>
  store.logEvent("checkout_opened", userId, { ...order, facts: PLAN_FACTS_UPDATED, session });
