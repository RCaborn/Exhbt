import { ENTITLEMENTS, PLAN_NAMES, roadmapLimitMessage, type Plan } from "./entitlements";
import { planForTheme, themeAllowedOn, type PortfolioTheme, type ThemeSet } from "./portfolio-themes";
import type { ExhbtRecord } from "./store";

/**
 * What a plan allows, as pure rules (no database), so pages, server actions and tests share them.
 * Figures come from lib/entitlements.ts. lib/plan.ts finds the plan; these decide.
 */

export const limitsFor = (plan: Plan) => ENTITLEMENTS[plan];

export type Verdict = { ok: true } | { ok: false; reason: string; upgradeTo?: Plan };

/** Can they start another exhbt? Free has one; paid plans have their count (drafts and live together). */
export function canCreateExhbt(plan: Plan, existing: ExhbtRecord[]): Verdict {
  const max = ENTITLEMENTS[plan].exhbts;
  if (existing.length < max) return { ok: true };
  const upgradeTo = nextPlan(plan);
  return {
    ok: false,
    reason: `Your plan holds ${max} ${max === 1 ? "project" : "projects"}. ${
      upgradeTo ? `Delete one, or move to ${PLAN_NAMES[upgradeTo]} for ${ENTITLEMENTS[upgradeTo].exhbts}.` : "Delete one to start another."
    }`,
    upgradeTo,
  };
}

/** Can this exhbt go live? Free can't publish; paid plans up to their count of live exhbts. */
export function canPublish(plan: Plan, existing: ExhbtRecord[], exhbtId: string): Verdict {
  const e = ENTITLEMENTS[plan];
  if (!e.publicPortfolio) {
    return { ok: false, reason: `Publishing to your address comes with ${PLAN_NAMES.premium}.`, upgradeTo: "premium" };
  }
  const live = existing.filter((x) => x.status === "published" && x.id !== exhbtId).length;
  if (live < e.exhbts) return { ok: true };
  const upgradeTo = nextPlan(plan);
  return {
    ok: false,
    reason: `You have ${live} live, the most your plan shows. Unpublish one first${upgradeTo ? `, or move to ${PLAN_NAMES[upgradeTo]}` : ""}.`,
    upgradeTo,
  };
}

/** The plan one step up, for an upgrade offer, or undefined at the top (Max, universities). */
export function nextPlan(plan: Plan): Plan | undefined {
  return plan === "free" ? "premium" : plan === "premium" ? "max" : undefined;
}

/** Per-job links are a Max feature. */
export function canMakeJobLinks(plan: Plan, activeLinks: number): Verdict {
  const e = ENTITLEMENTS[plan];
  if (!e.jobLinks) return { ok: false, reason: `Links for each job come with ${PLAN_NAMES.max}.`, upgradeTo: "max" };
  if (activeLinks >= e.jobLinksActive) return { ok: false, reason: "Turn off an old job link to make a new one." };
  return { ok: true };
}

/**
 * Which live exhbts a portfolio shows. After a downgrade, nothing is deleted: only the first
 * N (in the person's order) stay visible until they choose (docs/phase-2.md section 1).
 */
export function visibleOnPortfolio(plan: Plan, exhbts: ExhbtRecord[]): ExhbtRecord[] {
  const e = ENTITLEMENTS[plan];
  if (!e.publicPortfolio) return [];
  return exhbts
    .filter((x) => x.status === "published" && x.published && x.slug)
    .sort((a, b) => a.position - b.position)
    .slice(0, e.exhbts);
}

/**
 * What the at-a-glance page lists: the reachable exhbts (above) minus the ones the person has hidden.
 * A hidden exhbt is still live at its own link, still counts toward the plan's limit and can still
 * be picked for a job link; it only leaves the glance page and anything that lists the portfolio
 * (decision 0014).
 */
export function listedOnPortfolio(plan: Plan, exhbts: ExhbtRecord[]): ExhbtRecord[] {
  return visibleOnPortfolio(plan, exhbts).filter((x) => !x.hiddenOnPortfolio);
}

/**
 * The exhbts the customiser shows as tiles, in the person's order. Where a portfolio can go
 * public, the ones it shows (published, up to the plan's count); on Free (no public page) every
 * exhbt, so a person can try an arrangement on their drafts before they upgrade.
 */
export function customisableExhbts(plan: Plan, exhbts: ExhbtRecord[]): ExhbtRecord[] {
  return ENTITLEMENTS[plan].publicPortfolio ? visibleOnPortfolio(plan, exhbts) : [...exhbts].sort((a, b) => a.position - b.position);
}

/** Extra tiles (About me, Education, and the rest) come with the paid plans. */
export function canUseExtraTiles(plan: Plan): Verdict {
  if (ENTITLEMENTS[plan].extraTiles) return { ok: true };
  return { ok: false, reason: `Extra sections for your exhbt come with ${PLAN_NAMES.premium}.`, upgradeTo: "premium" };
}

/** Can they start another roadmap? `recent` is how many they made in the last 30 days. */
export function canStartRoadmap(plan: Plan, recent: number): Verdict {
  if (recent < ENTITLEMENTS[plan].roadmapsPer30Days) return { ok: true };
  return { ok: false, reason: roadmapLimitMessage(plan), upgradeTo: nextPlan(plan) };
}

/** Saved ideas (a list kept across roadmaps) come with the paid plans. */
export function canSaveIdeas(plan: Plan): Verdict {
  if (ENTITLEMENTS[plan].savedIdeas) return { ok: true };
  return { ok: false, reason: `Saving ideas to a list you keep comes with ${PLAN_NAMES.premium}.`, upgradeTo: "premium" };
}

/** Said for an id that isn't a look, and for a look they aren't offered. */
export const NOT_A_LOOK = "Choose one of the looks in the list.";

/** Said when everything else was saved and the look, which they aren't offered, was not. */
export const LOOK_NOT_SAVED = `Saved, but not the look. ${NOT_A_LOOK}`;

/**
 * Can they choose this portfolio look? The cheapest plan that has it is the upgrade offer. `sets` is what they are
 * offered (themesOffered in lib/themes-here-server.ts): the earlier looks alone while the new themes are off.
 */
export function canUseTheme(plan: Plan, theme: PortfolioTheme, sets: readonly ThemeSet[] = ["earlier"]): Verdict {
  if (!sets.includes(theme.set)) return { ok: false, reason: NOT_A_LOOK };
  if (themeAllowedOn(plan, theme)) return { ok: true };
  const upgradeTo = planForTheme(theme);
  return { ok: false, reason: `The ${theme.name} look comes with ${PLAN_NAMES[upgradeTo]}.`, upgradeTo };
}

/**
 * Can they claim (or change to) a username, the address of their portfolio? Only on a plan with a
 * public portfolio (`publicPortfolio` in lib/entitlements.ts): Free has no page to put at an address
 * (Rory and Alex, 16 Nov 2026). A username someone already has stays theirs after a downgrade.
 */
export function canClaimUsername(plan: Plan): Verdict {
  if (ENTITLEMENTS[plan].publicPortfolio) return { ok: true };
  return { ok: false, reason: `An address for your exhbt comes with ${PLAN_NAMES.premium}.`, upgradeTo: "premium" };
}

/** A free trial somebody has started (decision 0069): its plan, and the moments it began and ends (ISO). */
export type PlanTrial = { plan: "premium" | "max"; startedAt: string; endsAt: string };
/**
 * What decides whether somebody can have one. `subscribed`: they have, or have ever had, a subscription, one we gave them included;
 * `paying`: one counts now. `licensed`: a university's licence covers them today. `trial`: the one they've had, over or not.
 */
export type TrialStanding = { subscribed: boolean; paying: boolean; licensed: boolean; trial: PlanTrial | null };

/** Whether a trial counts at a moment. It ends by the clock, so nothing has to run for somebody to be back on Free. */
export const trialRunning = ({ startedAt, endsAt }: PlanTrial, at: number = Date.now()): boolean => Date.parse(startedAt) <= at && at < Date.parse(endsAt);

/** One for each account, ever, and only for somebody who has had no plan of any other kind. */
export function canStartTrial({ subscribed, licensed, trial }: TrialStanding): Verdict {
  if (licensed) return { ok: false, reason: "Your university’s licence covers you already, so there’s no trial to start." };
  if (subscribed) return { ok: false, reason: "The free trial is for accounts that haven’t had a paid plan." };
  if (trial) return { ok: false, reason: "This account has had its free trial." };
  return { ok: true };
}
