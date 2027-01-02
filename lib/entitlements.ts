import { portfolioHost } from "@/lib/hosts";
import { isPhase2Enabled } from "@/lib/site";

/**
 * What each plan includes. This file is the only copy of the figures.
 * Free, Premium (the first paid tier) and Max; universities get Max.
 * Why these figures: docs/decisions/0006-plan-names-premium-max.md (and 0002 before it).
 */

export type Plan = "free" | "premium" | "max" | "institutional";

type Entitlements = {
  /** Roadmaps a person can build per rolling 30 days. */
  roadmapsPer30Days: number;
  /** How many exhbts a person can have. On Free they can be built and previewed, not published. */
  exhbts: number;
  /** A public portfolio at {username}.exhbt.co.uk. */
  publicPortfolio: boolean;
  /** Custom links per job: paste or link the description, we pick the best-fit exhbts. */
  jobLinks: boolean;
  /** Per-job links live at once. Placeholder (12 Nov 2026), to be confirmed. */
  jobLinksActive: number;
  /** The AI drafts an exhbt from what the person uploaded. */
  drafting: boolean;
  /** AI drafts per rolling 30 days. Placeholder (12 Nov 2026), to be confirmed. */
  draftsPer30Days: number;
  /** "Rewrite this block" turns per exhbt. Placeholder (12 Nov 2026), to be confirmed. */
  blockRegenerations: number;
  /** Largest file that can be uploaded, in MB. Placeholder (12 Nov 2026), to be confirmed. */
  uploadMbPerFile: number;
  /** All stored files together, in MB. Placeholder (12 Nov 2026), to be confirmed. */
  storageMbTotal: number;
  /**
   * An originality check when an exhbt is published. Part of Premium and Max; not built yet (Rory, 12 Nov 2026:
   * "will be there, just not sorting it now"). Until ORIGINALITY_CHECK_LIVE, no plan's list names it (audit H3:
   * nothing unbuilt in a list of what is bought), the home page's note says it isn't part of the plans yet, and no
   * exhbt shows the tick.
   */
  originalityCheck: boolean;
  /**
   * Swaps (regenerating one idea) in a roadmap's plan of three. Placeholder figures
   * (Rory, 9 Nov 2026: "will change later"); see docs/decisions/0004.
   */
  projectSwapsPerRoadmap: number;
  /**
   * A saved list of project ideas, kept across roadmaps and careers (decision 0010). Free people
   * see every idea in their roadmap; keeping them in a list is a paid feature.
   */
  savedIdeas: boolean;
  /**
   * How many of the portfolio looks in lib/portfolio-themes.ts the person can use: that many from
   * the start of the list, or "all". Free has the default (Exhbt) only; Premium Exhbt, Classic
   * professional, Notebook and Mono; Max all eight with their colourways (decision 0018).
   */
  portfolioThemes: number | "all";
  /**
   * The extra tiles around the project tiles on the portfolio page: About me, Education,
   * Experience, a featured quote, Links and contact (decision 0014). Free can arrange, hide and
   * feature its project tiles in the customiser, but has no public page to put tiles on.
   */
  extraTiles: boolean;
};

const MAX: Entitlements = {
  roadmapsPer30Days: 30,
  exhbts: 10,
  publicPortfolio: true,
  jobLinks: true,
  jobLinksActive: 20,
  drafting: true,
  draftsPer30Days: 20,
  blockRegenerations: 10,
  uploadMbPerFile: 20,
  storageMbTotal: 500,
  originalityCheck: true,
  projectSwapsPerRoadmap: 25,
  savedIdeas: true,
  portfolioThemes: "all",
  extraTiles: true,
};

export const ENTITLEMENTS: Record<Plan, Entitlements> = {
  free: {
    roadmapsPer30Days: 1,
    exhbts: 1,
    publicPortfolio: false,
    jobLinks: false,
    jobLinksActive: 0,
    drafting: true,
    draftsPer30Days: 1,
    blockRegenerations: 3,
    uploadMbPerFile: 10,
    storageMbTotal: 25,
    originalityCheck: false,
    projectSwapsPerRoadmap: 3,
    savedIdeas: false,
    portfolioThemes: 1,
    extraTiles: false,
  },
  premium: {
    roadmapsPer30Days: 8,
    exhbts: 4,
    publicPortfolio: true,
    jobLinks: false,
    jobLinksActive: 0,
    drafting: true,
    draftsPer30Days: 8,
    blockRegenerations: 10,
    uploadMbPerFile: 20,
    storageMbTotal: 200,
    originalityCheck: true,
    projectSwapsPerRoadmap: 10,
    savedIdeas: true,
    // Exhbt, Classic professional, Notebook and Mono (decision 0018).
    portfolioThemes: 4,
    extraTiles: true,
  },
  max: MAX,
  institutional: MAX,
};

/** Display names. The site reads these. */
export const PLAN_NAMES: Record<Plan, string> = {
  free: "Free",
  premium: "Premium",
  max: "Max",
  institutional: "Universities",
};

/** Flip to true once the originality check runs on publish. Until then it is in no plan's list (planFeatures). */
export const ORIGINALITY_CHECK_LIVE = false;

/**
 * Per-job links are built and their public page is connected (docs/phase-2.md section 8), so this is
 * true. Set it back to false to put "coming soon" on the Max line again while Phase 2
 * sells Max for real. With Phase 2 off the whole tier is a
 * waitlist marked "Coming soon", so the line stays as it was.
 */
export const JOB_LINKS_LIVE = true;

/** Exhbts picked for a job-specific link. */
export const EXHBTS_PER_JOB_LINK = 4;

/**
 * What somebody gets when a new student they sent pays for a first year: money, in pence and as shown. Off while the switch in
 * lib/affiliates-switch.ts is (decision 0062). A sale keeps what it was worth on its day, so a change here is for later ones.
 */
export const AFFILIATE_PENCE = 500;
export const AFFILIATE_REWARD = "£5";

/**
 * The free trial (decision 0069): which plan it is and for how many days. No card, and nothing is ever charged by it. It is there
 * while the switch in lib/trial-switch.ts is on. A trial somebody has started keeps the plan and the end it was given, so a
 * change here is for later ones.
 */
export const TRIAL_DAYS = 7;
export const TRIAL_PLAN = "premium" satisfies Plan;

/** Shown when a free account has used its roadmaps for the month (builder or project-ideas gate). */
export function freeRoadmapLimitMessage(): string {
  const n = ENTITLEMENTS.free.roadmapsPer30Days;
  return `You've used this month's ${n} free ${n === 1 ? "roadmap" : "roadmaps"}. ${PLAN_NAMES.premium} and ${PLAN_NAMES.max} include more: ${
    isPhase2Enabled() ? "compare plans on the pricing page" : "join the waitlist on the pricing page"
  }.`;
}

/** Shown when a paid plan has used its roadmaps for the month. Free has its own wording, above. */
export function roadmapLimitMessage(plan: Plan): string {
  if (plan === "free") return freeRoadmapLimitMessage();
  const n = ENTITLEMENTS[plan].roadmapsPer30Days;
  return `You've used this month's ${n} ${n === 1 ? "roadmap" : "roadmaps"}. A new one opens up as the oldest turns 30 days old.`;
}

/**
 * Prices: Premium £9 a year, Max £20 a year. Rory, 12 Nov 2026, set £9 and £15, and the founders made
 * both yearly on 16 Nov 2026. Max went to £20 a month on 11 Dec; Rory, 25 Dec 2026: the month was an
 * error, so it is £20 a year (decision 0006). A launch or new-joiner discount is a Stripe promotion
 * code on top of these, not a different figure here.
 */
export const PRICES: Partial<Record<Plan, string>> = { free: "£0", premium: "£9", max: "£20" };
/**
 * What Stripe should charge for each paid plan, in pence, and in which currency (Stripe's code): the same prices as
 * PRICES, for comparing with each Stripe price (priceAgreement in lib/payments.ts, reported by /api/health).
 * e2e/phase2-billing.spec.ts checks the two agree, so change them together.
 */
export const PRICE_PENCE = { premium: 900, max: 2000 } as const;
export const PRICE_CURRENCY = "gbp";
/**
 * How often each paid plan is charged: both once a year (Rory, 25 Dec 2026).
 * Every price on the site, in emails and in the terms reads this with PRICES. The Stripe price
 * for a plan uses this interval (LAUNCH.md). Checkout does not set an interval itself.
 * The roadmaps a plan includes are counted over a rolling 30 days: that is a usage limit, not the billing period.
 */
export type BillingPeriod = "month" | "year";
export const BILLING_PERIODS: Readonly<Record<"premium" | "max", BillingPeriod>> = { premium: "year", max: "year" };

export function billingPeriod(plan: "premium" | "max"): BillingPeriod {
  return BILLING_PERIODS[plan];
}

/** "£9 a year", "£20 a year", or "£0". Missing plans return nothing. */
export function priceEach(plan: Plan): string | undefined {
  const price = PRICES[plan];
  if (!price) return undefined;
  if (plan !== "premium" && plan !== "max") return price;
  return `${price} a ${BILLING_PERIODS[plan]}`;
}

/** How the paid plans are billed, for the end of a sentence: "Both are billed once a year", or each plan's own period when they differ. */
export function billedLine(periods = BILLING_PERIODS): string {
  return periods.premium === periods.max
    ? `Both are billed once a ${periods.max}`
    : `${PLAN_NAMES.premium} is billed once a ${periods.premium} and ${PLAN_NAMES.max} once a ${periods.max}`;
}

function roadmapsLine(n: number): string {
  return n === 1 ? "1 roadmap a month" : `${n} roadmaps a month`;
}

function exhbtCount(n: number, hosted: boolean): string {
  const noun = n === 1 ? "project" : "projects";
  const prefix = hosted ? "Up to " : "";
  return `${prefix}${n} ${noun}${hosted ? " hosted" : ""}`;
}

/** The new themes come in one colour each, so with them on the line doesn't promise more (decision 0047). */
function looksLine(n: number | "all", newThemes: boolean): string {
  if (n !== "all") return `A choice of ${n} looks for your exhbt`;
  return newThemes ? "Every look for your exhbt" : "Every look for your exhbt, in every colour";
}

const SAVED_IDEAS_LINE = "A saved list of project ideas from every roadmap";
/** The two that Free can't add: EXTRA_SECTIONS (lib/portfolio-layout.ts). About you, education and links are everyone's. */
const TILES_LINE = "Extra sections on your exhbt: experience and a quote";

function jobLinksLine(): string {
  const line = `A custom link for every job, and we pick your ${EXHBTS_PER_JOB_LINK} best fits`;
  return JOB_LINKS_LIVE || !isPhase2Enabled() ? line : `${line} (coming soon)`;
}

/** What each tier includes, as short checklist lines (pricing page and home summary). `newThemes`: the switch in lib/themes-switch.ts is on. `reserves`: Free may claim a first address, which is while the start is open (lib/link-rules.ts). `opened`: everyone is shown when a job link is opened (lib/opened-switch.ts). */
export function planFeatures(plan: "free" | "premium" | "max", { newThemes = false, reserves = false, opened = false } = {}): string[] {
  const e = ENTITLEMENTS[plan];
  const link = portfolioHost("you");
  switch (plan) {
    case "free":
      return [
        "Skills roadmap for the job you want",
        roadmapsLine(e.roadmapsPer30Days),
        `Build and preview ${exhbtCount(e.exhbts, false)}`,
        ...(reserves ? ["Your address reserved for you"] : []),
        "A copy of your roadmap by email",
      ];
    case "premium":
      return [
        `${exhbtCount(e.exhbts, true)} on ${link}`,
        ...(e.drafting ? ["Drafted for you from your files, then yours to edit"] : []),
        ...(e.originalityCheck && ORIGINALITY_CHECK_LIVE ? ["An originality check when you publish"] : []),
        roadmapsLine(e.roadmapsPer30Days),
        ...(e.savedIdeas ? [SAVED_IDEAS_LINE] : []),
        looksLine(e.portfolioThemes, newThemes),
        ...(e.extraTiles ? [TILES_LINE] : []),
      ];
    case "max":
      return [
        `${exhbtCount(e.exhbts, true)} on ${link}`,
        ...(e.jobLinks ? [jobLinksLine()] : []),
        ...(e.jobLinks && opened && JOB_LINKS_LIVE ? ["See when each link was opened"] : []),
        ...(e.drafting ? ["Drafted for you from your files, then yours to edit"] : []),
        ...(e.originalityCheck && ORIGINALITY_CHECK_LIVE ? ["An originality check when you publish"] : []),
        roadmapsLine(e.roadmapsPer30Days),
        ...(e.savedIdeas ? [SAVED_IDEAS_LINE] : []),
        looksLine(e.portfolioThemes, newThemes),
        ...(e.extraTiles ? [TILES_LINE] : []),
      ];
  }
}

/**
 * The same lines for the new Pricing page (decision 0051). The address is the reader's own, in words, and Max says
 * "Everything in Premium" and then only what it adds.
 */
export function planLines(plan: "free" | "premium" | "max", options: { newThemes?: boolean; reserves?: boolean; opened?: boolean } = {}): string[] {
  const own = (p: typeof plan) => planFeatures(p, options).map((line) => line.replace(` on ${portfolioHost("you")}`, " on your address"));
  if (plan !== "max") return own(plan);
  const premium = own("premium");
  return [`Everything in ${PLAN_NAMES.premium}`, ...own("max").filter((line) => !premium.includes(line))];
}
