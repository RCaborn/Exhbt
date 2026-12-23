import { PLAN_NAMES, type Plan } from "./entitlements";
import { canClaimUsername, type Verdict } from "./plan-rules";

/** What someone on Free who has a link is told when they try to change it, while Free keeps one. */
export const FREE_KEEPS_ONE = `You can change your link once you're on ${PLAN_NAMES.premium}.`;

/**
 * Can they claim (or change to) a username? The plan's rule (canClaimUsername, lib/plan-rules.ts), and what the start at
 * /build adds to it while it is open (`open`: startOpen in lib/start-switch-server.ts, decision 0045): someone on Free with
 * no username yet (`current`) may claim a first one, which waits for them, and may not change it. A file of its own, so the
 * rules that visitors' pages are built from stay exactly as they were signed off.
 */
export function canClaimLink(plan: Plan, current: string | null, open: boolean): Verdict {
  const verdict = canClaimUsername(plan);
  if (verdict.ok || !open) return verdict;
  return current === null ? { ok: true } : { ok: false, reason: FREE_KEEPS_ONE, upgradeTo: "premium" };
}
