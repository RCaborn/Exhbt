/**
 * The email confirming a new plan (lib/email/templates/plan-started.ts), which reg 16 of the Consumer Contracts
 * Regulations 2013 asks for on a durable medium and before the service starts. The Stripe webhook sends it when Checkout
 * completes, for a live subscription of ours, before it saves the plan (app/api/stripe/webhook/route.ts), though an
 * invoice.paid that Stripe delivers first can save the plan a moment sooner.
 *
 * Once per subscription: the claim, keyed on the subscription, is taken just before the send, so an event Stripe sends
 * twice at once, or again later, sends no second. The claim is kept only for a send that answered. When the send fails
 * or gives no answer in time, the claim is given back, so the event, if it comes again (Stripe sends again after a 500,
 * and an event can be resent from its dashboard), tries again; and a plan_confirmation_failed record says which plan and
 * subscription, and why. After no answer in time the email may still have gone, so a second copy can follow. That is
 * the cheaper mistake: none at all leaves the buyer without the confirmation the law asks for.
 *
 * It never throws and waits at most `limitMs` for the send, so nothing here can stop the plan being saved. The store and
 * the sender are passed in, so app/dev/plan-confirmation can run it with a sender that fails or never answers.
 */
import type { Store } from "./store";
import { planStartedEmail } from "./email/templates/plan-started";
import { withinTime } from "./time-limit";

export type NewPlan = {
  userId: string;
  plan: "premium" | "max";
  /** Stripe's id for the subscription: the claim is once per subscription. */
  subscription: string;
  /** When the period paid for ends (ISO), for the renewal date in the email. */
  renewsAt: string | null;
};

/** Why a confirmation wasn't sent, as plan_confirmation_failed records it. Never the error's own words. */
export type MissedReason = "no address" | "error" | "timeout";

/** "already": another delivery of the event holds the claim, or the claim couldn't be taken (the store logs why). */
export type ConfirmationResult = "sent" | "already" | MissedReason;

export async function confirmNewPlan(
  deps: {
    store: Pick<Store, "emailFor" | "claimEventOnce" | "returnEvent" | "logEvent">;
    send: (email: { to: string; subject: string; html: string; text: string }) => Promise<unknown>;
    /** The site's origin, for the links in the email. */
    origin: () => Promise<string>;
    limitMs: number;
  },
  p: NewPlan,
): Promise<ConfirmationResult> {
  const { store } = deps;
  const key = { plan: p.plan, subscription: p.subscription };
  const missed = async (reason: MissedReason, detail: string): Promise<MissedReason> => {
    console.error(`[stripe] plan confirmation not sent: ${detail}`);
    try {
      await store.logEvent("plan_confirmation_failed", p.userId, { ...key, reason });
    } catch {
      // logEvent reports its own failures and never throws; this is only so that nothing here can.
    }
    return reason;
  };
  try {
    // Everything that can fail before the send comes before the claim, so a failure there leaves it unclaimed.
    const to = await store.emailFor(p.userId);
    if (!to) return await missed("no address", "the account has no email address");
    const origin = await deps.origin();
    const content = planStartedEmail({
      plan: p.plan,
      renewsAt: p.renewsAt,
      billingUrl: `${origin}/account/billing`,
      termsUrl: `${origin}/legal/terms#cancelling`,
      privacyUrl: `${origin}/legal/privacy`,
      logoUrl: `${origin}/brand/exhbt-mark.png`,
    });
    const claim = await store.claimEventOnce("plan_confirmation_emailed", p.userId, key, "subscription");
    if (!claim) return "already";
    const sent = await withinTime(() => deps.send({ to, ...content }), deps.limitMs);
    if (sent.ok) return "sent";
    // Not sent, or not known to have gone: give the claim back, so nothing says it was emailed and the event, if it comes
    // again, tries again.
    await store.returnEvent("plan_confirmation_emailed", p.userId, claim);
    if (sent.reason === "timeout") return await missed("timeout", "no answer in time");
    return await missed("error", sent.error instanceof Error ? sent.error.message : "unknown error");
  } catch (e) {
    return await missed("error", e instanceof Error ? e.message : "unknown error");
  }
}
