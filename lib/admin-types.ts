import type { Plan } from "./entitlements";

/**
 * The rows the admin panel reads (decision 0021). Each store hands back lean rows, with the
 * columns the panel needs and nothing else (no file contents, no event props beyond the few listed
 * here), and lib/admin.ts does the counting. Dates are ISO strings; days are bucketed in UTC.
 */

export type AdminTable =
  | "profiles"
  | "subscriptions"
  | "roadmaps"
  | "exhbts"
  | "events"
  | "pageViews"
  | "pagePresses"
  | "landingSignups"
  | "aiCalls"
  | "ideas"
  | "savedIdeas"
  | "referrals"
  | "waitlist"
  | "leads"
  | "jobLinks"
  | "members"
  | "invites"
  | "files"
  | "matches"
  | "looks";

/** Events a visitor makes, so no sign of what the account they are under did: a page view, a press to our other host (0061), an employer opening a job link (0059), and somebody opening an affiliate's link (0062). A new account that came by a landing page is one too (0070): it is under nobody. */
export const VISITORS_EVENTS: readonly string[] = ["page_view", "page_next", "job_link_opened", "affiliate_opened", "affiliate_started", "landing_signup"];

/** Tables that are read whole (totals and plan breakdowns need every row), whatever the date range. */
export const ALL_TIME_TABLES: AdminTable[] = ["profiles", "subscriptions", "jobLinks", "members", "invites", "files", "looks"];

/** N1 and N2: all accounts, and how many have published a first and a second exhbt (Store.adminPublishNumbers). `partial` when a table was too big to read whole. */
export type AdminPublishNumbers = { accounts: number; first: number; second: number; partial: boolean };

export type AdminRowMap = {
  profiles: { id: string; email: string; createdAt: string; username: string | null; role: string; institutionActive: boolean }[];
  subscriptions: { userId: string; plan: Plan; status: string; subscriptionId: string | null; customerId: string | null; createdAt: string }[];
  roadmaps: {
    id: string;
    userId: string | null;
    createdAt: string;
    /** Undefined when the database has no such column yet. */
    ideasFailedAt: string | null | undefined;
    swaps: number;
  }[];
  /** `format` is the project's layout, null for the one every project starts in (lib/exhbt/formats.ts). */
  exhbts: { id: string; userId: string; status: "draft" | "published"; createdAt: string; publishedAt: string | null; format: string | null }[];
  /** Named events except VISITORS_EVENTS. `cached` is only set on roadmap_completed, and `project` on build_done: whether there was one. `subscription` is Stripe's number for it, on the events about a plan. */
  events: { name: string; userId: string | null; at: string; cached: boolean | null; project: boolean | null; reason: string | null; subscription: string | null; inputTokens: number | null; outputTokens: number | null }[];
  /** `from` is null for a view kept before the counting began (26 Dec 2026): what came before it was never asked. lib/page-flow.ts reads them. */
  pageViews: { at: string; path: string; referrer: string; isPortfolio: boolean; from: string | null; via: string; missing: boolean }[];
  /** Presses that led to our other host (`page_next`). */
  pagePresses: { at: string; from: string; to: string }[];
  /** New accounts that came by a landing page of ours (`landing_signup`, decision 0070): which page, and never whose. */
  landingSignups: { at: string; page: string }[];
  aiCalls: { userId: string | null; step: string; model: string; inputTokens: number; outputTokens: number; costUsd: number; at: string }[];
  ideas: { at: string; source: "roadmap" | "swap" }[];
  savedIdeas: { at: string }[];
  referrals: { id: string; referrerId: string | null; referredId: string | null; status: "pending" | "earned" | "credited"; createdAt: string }[];
  waitlist: { email: string; interest: string; source: string; at: string | null }[];
  leads: { name: string; email: string; institution: string; at: string | null }[];
  jobLinks: { userId: string; status: string; views: number; createdAt: string }[];
  members: { exhbtId: string; userId: string; addedAt: string }[];
  invites: { accepted: boolean; cancelled: boolean; createdAt: string }[];
  files: { bucket: string; bytes: number }[];
  matches: { id: string; outcome: string; createdAt: string }[];
  /** For each account, the look it chose, if it ever did, and its last answer to a new look (decision 0055). Whose they are isn't asked. */
  looks: { themeId: string | null; refresh: "used" | "later" | null }[];
};

export type AdminRows<T extends AdminTable> = { rows: AdminRowMap[T]; truncated: boolean };

/** The most rows read from one table in one go. Past it the panel says the figures are partial. */
export const ADMIN_ROW_CAP = 100_000;

/**
 * The plan an account is on and whether it is a comp (a subscription we gave, whose id starts
 * "comp_"). The same order as `planFor` in lib/store.ts: a live subscription, then a university
 * licence, then Free. `subs` newest first; `live` is LIVE_SUBSCRIPTION_STATUSES.
 */
export function accountPlan(
  subs: { plan: Plan; status: string; subscriptionId: string | null }[],
  institutionActive: boolean,
  live: string[],
): { plan: Plan; comp: boolean } {
  const s = subs.find((x) => live.includes(x.status));
  if (s) return { plan: s.plan, comp: (s.subscriptionId ?? "").startsWith("comp_") };
  return { plan: institutionActive ? "institutional" : "free", comp: false };
}

/** Keeps a search box's text to characters that can sit in an email or a username. */
export function cleanQuery(q: string): string {
  return q.toLowerCase().replace(/[^a-z0-9@._+-]/g, "").slice(0, 60);
}

/** One line of the accounts table. */
export type AdminAccountRow = {
  id: string;
  email: string;
  createdAt: string;
  plan: Plan;
  comp: boolean;
  username: string | null;
  roadmaps: number;
  exhbts: number;
  /** Of those, how many are published. */
  published: number;
  /** The newest thing they did that has words (lib/board/people.ts). */
  lastEvent: string | null;
  lastActive: string | null;
};

/** What the accounts table shows: a search, one page of it, and only these people when `ids` is given. */
export type AdminAccountsAsk = { q: string; page: number; pageSize: number; ids?: readonly string[] };
export type AdminAccountsPage = { rows: AdminAccountRow[]; total: number; page: number; pageSize: number };

/** A read-only account page: counts and the person's own events (names and times, no props). */
export type AdminAccountDetail = AdminAccountRow & {
  role: string;
  /** ideasFailed is null where the database has no such column yet. */
  roadmapList: { id: string; createdAt: string; ideasFailed: boolean | null }[];
  exhbtList: { id: string; status: string; createdAt: string }[];
  events: { name: string; at: string }[];
  aiCalls: number;
  aiCostUsd: number;
  files: number;
  fileBytes: number;
};
