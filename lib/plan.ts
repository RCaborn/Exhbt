import "server-only";
import { ENTITLEMENTS, type Plan } from "./entitlements";
import { fullWhileClosed } from "./payments";
import { canCreateExhbt, type Verdict } from "./plan-rules";
import { getStore, type ExhbtRecord } from "./store";
import { paymentsOpen } from "./stripe";

/**
 * The plan a person is on, and what it lets them do. Every limit is checked here, on the
 * server, never only in the page. Figures come from lib/entitlements.ts.
 */

/**
 * The plan that applies to this person now (theirs, never the viewer's). In development the
 * in-memory store's plan can be set from /dev/portfolio, so plans can be tried without Stripe.
 */
export async function getPlan(userId: string): Promise<Plan> {
  return getStore().planFor(userId);
}

/**
 * Whether there is room for another exhbt, as the person is told it now: the plan rule (canCreateExhbt), except that
 * while nobody can pay (lib/stripe.ts paymentsOpen) a full plan's reason offers no move to a bigger plan and there is
 * no `upgradeTo`, so no upgrade offer is drawn under it (fullWhileClosed, lib/payments.ts). For the screens that say
 * why another can't be started: the chooser's full screen, the upload form's refusal (lib/drafting.ts), the team
 * projects' alert and a roadmap idea's line.
 */
export async function roomToStart(plan: Plan, existing: ExhbtRecord[]): Promise<Verdict> {
  const room = canCreateExhbt(plan, existing);
  if (room.ok || (await paymentsOpen())) return room;
  return { ok: false, reason: fullWhileClosed(ENTITLEMENTS[plan].exhbts, existing.length) };
}

export * from "./plan-rules";
