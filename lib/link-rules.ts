import { PLAN_NAMES, type Plan } from "./entitlements";
import { portfolioHost } from "./hosts";
import { canClaimUsername, type Verdict } from "./plan-rules";

/** What someone on Free who has an address is told when they try to change it. */
export const FREE_KEEPS_ONE = `You can change your address once you’re on ${PLAN_NAMES.premium}.`;

/** What somebody whose plan opens no page is told of the address they have (decision 0045). */
export const reservedFor = (username: string): string =>
  `${portfolioHost(username)} is reserved for you. Nobody else can take it, and nothing opens at it until you’re on ${PLAN_NAMES.premium}.`;

/** Said of projects taken off their exhbt, on a plan with no public page: no link of theirs opens either. */
export const HIDDEN_PRIVATE = "Only you can see these. Show puts one back on your exhbt.";

/** A job link on a plan that has none, whether they turned it off or not: nothing opens at it. */
export const JOB_LINK_CLOSED = "Employers get “not found” on your plan.";

/** What a job link's chip says. `on`: they have it turned on. `open`: their plan has job links. */
export const jobLinkState = (on: boolean, open: boolean): "Live" | "Off" | "Not open" => (!on ? "Off" : open ? "Live" : "Not open");

/**
 * Can they claim (or change to) a username? The plan's rule (canClaimUsername, lib/plan-rules.ts), and what the start at
 * /build adds to it while it is open (`open`: startOpen in lib/start-switch-server.ts, decision 0045): someone on Free with
 * no username yet (`current`) may claim a first one, which is reserved for them, and may not change it. Nothing opens at it until they are on a paid plan. A file of its own, so the
 * rules that visitors' pages are built from stay exactly as they were signed off.
 */
export function canClaimLink(plan: Plan, current: string | null, open: boolean): Verdict {
  const verdict = canClaimUsername(plan);
  if (verdict.ok || !open) return verdict;
  return current === null ? { ok: true } : { ok: false, reason: FREE_KEEPS_ONE, upgradeTo: "premium" };
}
