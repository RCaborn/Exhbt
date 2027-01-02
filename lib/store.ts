import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { forgetDevPassword } from "./passwords";
import type { Project, Roadmap, RoadmapInput } from "./ai/schemas";
import { sweepIpHashes, updatesWithout, withoutKeys, type KeyedEvent } from "./event-keys";
import { liveDoc, normaliseDoc, publicDoc, validateForPublish, type ExhbtDoc } from "./exhbt/blocks";
import { isProtected } from "./exhbt/charts";
import { fileIdsIn, looksLikeFileId, rowsFilesIn, withoutFiles } from "./exhbt/doc-files";
import { thingsLeft } from "./exhbt/numbers";
import { devBlobs } from "./files";
import { checkGraphs, protectGraphs } from "./graph-check";
import { plainLeft } from "./graph-recipe";
// Every way of drawing, for whatever a server page draws of what is stored here.
import "./graphs/forms/all";
import type { PlotData } from "./graphs/recipe";
import { graphsOn } from "./graphs-switch";
import type { Plan } from "./entitlements";
import { cleanPick, keptAfter, linkOfRanking, rankingOf, reasonsAfter, reasonsOfRanking } from "./job-link-edit";
import { readCards } from "./jobs/cards";
import type { JobCard } from "./jobs/lines";
import type { PickExtras } from "./jobs/pick";
import { normaliseLayout, publicLayout, type PortfolioLayout, type PublicLayout } from "./portfolio-layout";
import { trialRunning, type PlanTrial, type TrialStanding } from "./trial-rules";
import { withRefresh, type RefreshNote } from "./refresh-note";
import type { Answered } from "./updates";
import { accountPlan, cleanQuery, VISITORS_EVENTS, type AdminAccountDetail, type AdminPublishNumbers, type AdminAccountRow, type AdminAccountsAsk, type AdminAccountsPage, type AdminRows, type AdminTable } from "./admin-types";
import { saysSomething } from "./board/people";
import { sbAdminAccount, sbAdminAccounts, sbAdminRows, sbIsAdmin, sbPublishNumbers } from "./admin-supabase";
import { claimOnce } from "./claim-once";
import { keptAt } from "./page-counts";
import { storableFetch } from "./storable";
import { trialSwitch } from "./trial-switch-server";

export type RoadmapRecord = {
  id: string;
  userId: string | null;
  /** Known once the person reaches the project-ideas gate, or at creation when signed in. */
  pendingEmail: string | null;
  pendingName: string | null;
  pendingLinkedin: string | null;
  input: RoadmapInput;
  inputHash: string;
  output: Roadmap | null;
  emailSentAt: string | null;
  projectsUnlockedAt: string | null;
  projectSwapsUsed: number;
  /** Set when they keep their plan, or use their last swap. */
  planConfirmedAt: string | null;
  /** When the plan's ideas were last started (docs/decisions/0019). Null: never. */
  ideasStartedAt: string | null;
  /** When the last try failed. Counts only if it is not before `ideasStartedAt`. */
  ideasFailedAt: string | null;
  /** How many times they've been started, for the retry limit. */
  ideasAttempts: number;
  createdAt: string;
};

/** How `claimIdeasRun` answered. */
export type IdeasClaim = "claimed" | "running" | "failed" | "limit";

export type NewRoadmap = {
  /** Null for a signed-out builder: the email is asked for at the project-ideas gate. */
  email: string | null;
  input: RoadmapInput;
  inputHash: string;
  ipHash: string;
};

/** What the project-ideas gate collects (docs/decisions/0004). */
export type UnlockDetails = { email: string; name: string; linkedin: string | null; marketingOptIn: boolean };

/** One of the three ideas in a roadmap's plan. Its own record, so a swap stays with this person. */
export type ProjectIdea = Project & {
  id: string;
  /** The slot in the plan, 0-2. */
  position: number;
  source: "roadmap" | "swap";
};

/** What each person can keep in their saved list. An abuse guard, not a plan figure. */
export const SAVED_IDEAS_CAP = 200;

/**
 * A project idea someone saved, as a copy: it keeps its words, the job it came from and (while
 * it exists) the roadmap, so a swap or a deleted roadmap never changes it.
 */
export type SavedIdea = Project & {
  id: string;
  userId: string;
  /** The roadmap it was saved from; null once that roadmap is gone. */
  roadmapId: string | null;
  /** The target job of that roadmap, as the person typed it. */
  targetRole: string;
  createdAt: string;
};

/** The profile fields a person sets themselves (the portfolio builder, decision 0016). */
export type PortfolioProfileField =
  | "name"
  | "headline"
  | "bio"
  | "photoFileId"
  | "linkedin"
  | "github"
  | "website"
  | "contactEmail"
  | "location"
  | "lookingFor"
  | "hideFromSearch"
  | "themeId";

/** The public face of a person: their portfolio header (docs/phase-2.md section 4). */
export type PortfolioProfile = {
  userId: string;
  username: string | null;
  name: string | null;
  /** One line, about 12 words. */
  headline: string | null;
  /** About 40 words. */
  bio: string | null;
  /** exhbt_files.id of the profile photo, or null for initials. */
  photoFileId: string | null;
  linkedin: string | null;
  hideFromSearch: boolean;
  /** Where they are, in their words ("Leeds", "London or remote"). */
  location: string | null;
  /** One line on what they want next. */
  lookingFor: string | null;
  /** An https github.com address. */
  github: string | null;
  /** An https address of their own site. */
  website: string | null;
  /** An email shown as text on the page (never a mailto). Not the sign-in address unless they type it. */
  contactEmail: string | null;
  /** The chosen portfolio look (lib/portfolio-themes.ts), kept even if the plan later drops it. Null: the default. */
  themeId: string | null;
  /** The exhbt shown first, as a wide tile (decision 0014). Null: none. */
  featuredExhbtId: string | null;
  /** How the at-a-glance page is arranged: where the extra tiles sit, their words, the header bits (lib/portfolio-layout.ts). */
  layout: PublicLayout;
};

/**
 * A profile as its owner's builder reads it: with the job or industry they told us they want ("" for none), which no one
 * else sees (lib/aim.ts), and what they last answered when they were offered a refresh, if they have (lib/refresh-note.ts).
 */
export type OwnPortfolioProfile = PortfolioProfile & { aim: string; refresh?: RefreshNote } & Joined;
/** When the account was made, for what a new account is offered (lib/themes-switch.ts). Null when nothing says. */
type Joined = { createdAt: string | null };
/** A profile as it is stored, the private aim and the refresh's note still in its layout. */
type StoredProfile = Omit<PortfolioProfile, "layout"> & { layout: PortfolioLayout } & Joined;
/** `shown`: the projects on their page, which is all a visitor's copy says of how they are hung. Read only for a page that has a hang. */
const forAnyone = ({ createdAt, ...p }: StoredProfile, shown?: Iterable<string>): PortfolioProfile => {
  void createdAt; // Theirs alone: the owner's pages have it (forOwner).
  return { ...p, layout: publicLayout(p.layout, shown) };
};
const forOwner = (p: StoredProfile): OwnPortfolioProfile => {
  const { hang, refresh } = p.layout;
  const open = forAnyone(p);
  return { ...open, layout: hang ? { ...open.layout, hang } : open.layout, aim: p.layout.aim ?? "", ...(refresh ? { refresh } : {}), createdAt: p.createdAt };
};

/**
 * An exhbt. `doc` is the working copy (always saved, may break limits); `published` is what
 * employers see, replaced only by a successful publish, so live pages never show half-finished edits.
 */
export type ExhbtRecord = {
  id: string;
  userId: string;
  doc: ExhbtDoc;
  published: ExhbtDoc | null;
  status: "draft" | "published";
  /** URL segment on the owner's portfolio, set on first publish. */
  slug: string | null;
  /** Order on the portfolio, lowest first. */
  position: number;
  confirmedAt: string | null;
  publishedAt: string | null;
  updatedAt: string;
  /** The day it was made. Nothing changes it. */
  createdAt: string;
  /** The team project this was made from, for a teammate's own exhbt (decision 0013). Null otherwise. */
  teamOf?: string | null;
  /** Left off the at-a-glance page by the person. Still live at its own link (decision 0014). Absent means false. */
  hiddenOnPortfolio?: boolean;
};

/** A stored file (exhbt_files): project material, evidence, an image on an exhbt, or a profile photo. */
export type StoredFile = {
  id: string;
  userId: string;
  bucket: "sources" | "evidence";
  path: string;
  mime: string;
  bytes: number;
  kind: "source" | "evidence" | "image" | "photo";
  /** SHA-256 of the bytes (hex), set once the upload has landed. Null before then, and for helper files. */
  sha256?: string | null;
};

/** A file with the same fingerprint on another account: which exhbt it's attached to, and when it was stored. */
export type HashedFile = { file: StoredFile; exhbtId: string; createdAt: string };

/** An accepted teammate on an exhbt (exhbt_members). A byline, not content: no words are counted. */
export type TeamMember = { exhbtId: string; userId: string; role: string; addedAt: string };

/** An invite to join an exhbt (exhbt_invites). Open while neither accepted nor cancelled; usable until it expires. */
export type TeamInvite = {
  id: string;
  exhbtId: string;
  email: string;
  role: string;
  /** SHA-256 of the signed token in the link; the token itself is never stored. */
  tokenHash: string;
  createdAt: string;
  expiresAt: string;
  acceptedAt: string | null;
  cancelledAt: string | null;
};

export type DuplicateOutcome = "shown" | "asked" | "approved" | "declined" | "mine" | "repeat";

/** One match between an upload and a file on another account's exhbt (duplicate_matches). Never public. */
export type DuplicateMatch = {
  id: string;
  sha256: string;
  uploaderId: string;
  uploaderFileId: string | null;
  ownerId: string;
  ownerFileId: string | null;
  ownerExhbtId: string | null;
  outcome: DuplicateOutcome;
  /** What the uploader said they did, when they asked to join. */
  role: string | null;
  createdAt: string;
  /** When the uploader answered (asked or mine). */
  answeredAt: string | null;
  /** When the owner answered (approved or declined). */
  decidedAt: string | null;
};

export type NewDuplicateMatch = Pick<DuplicateMatch, "sha256" | "uploaderId" | "uploaderFileId" | "ownerId" | "ownerFileId" | "ownerExhbtId" | "outcome">;

export type UsernameLookup = { userId: string; username: string } | { redirectTo: string } | null;

export type AICall = {
  userId: string | null;
  step: "roadmap" | "exhbt_draft" | "exhbt_rewrite" | "originality" | "link_ranking" | "project_ideas" | "cv_read" | "file_transcribe" | "portfolio_intro" | "figure_pick" | "graph_plan" | "graph_again" | "graph_eye" | "graph_main" | "graph_title";
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
};

export type EventName =
  | "signup_started"
  | "signup_completed"
  | "roadmap_completed"
  | "roadmap_failed"
  | "roadmap_emailed"
  | "upgrade_clicked"
  | "lead_submitted"
  | "waitlist_joined"
  | "unsubscribed"
  | "projects_gate_viewed"
  | "projects_unlocked"
  | "project_swapped"
  | "plan_kept"
  | "ideas_completed"
  | "ideas_failed"
  | "cv_read_ai"
  | "cv_read_failed"
  | "login_link_sent"
  | "login_attempt"
  // The log-in limits per connection and address (lib/login-limits.ts): one for each email let through, one for each
  // log-in try (Create account logs one of each before anything is looked up or sent). props.ipHash is an HMAC of the
  // connection's hash and the email's inbox, or the email or username typed for a try, never the address itself.
  | "login_link_sent_pair"
  | "login_attempt_pair"
  | "subscription_changed"
  // The tick on "Check your order" (app/(app)/account/billing/actions.ts): the person asked for their plan to start as soon as
  // they've paid, inside the days they have to change their mind (regulation 19(2)(b) of SI 2026/1275). props: plan, price (as
  // the page showed it), and the dates of the terms and of the facts they read there (LEGAL_UPDATED.terms and PLAN_FACTS_UPDATED).
  // A move from Premium to Max (decision 0068) adds left (pence, what came off for Premium) and replaces (Stripe's id for it).
  | "start_now_requested"
  // Stripe's page for that order was made (lib/open-payment.ts), so that a second isn't left open beside it. props: plan, price
  // (Stripe's id), facts (PLAN_FACTS_UPDATED) and session (the page, by Stripe's id); and left and replaces, as above, for a move.
  | "checkout_opened"
  // A free trial began (decision 0069, lib/trial-server.ts). props: plan, and ends (the moment it does). It is never a sale, and
  // nothing that counts money reads it. Beside it, with no user so that deleting an account doesn't start the count again, one for each
  // start from a connection. props: ipHash and claim.
  | "trial_started"
  | "trial_counted"
  | "username_claimed"
  /** A name somebody on Free was told they can't have (decision 0045). Counted by person, with no name in it. */
  | "username_refused"
  /** The start kept a file as an empty project: its id, and the build that asked. */
  | "build_saved_for_later"
  | "exhbt_drafted"
  | "file_uploaded"
  | "file_read_ai"
  | "figure_picked"
  | "figure_added"
  | "job_link_created"
  | "job_link_fetched"
  // The lines for a job were written (decision 0067, lib/job-lines.ts). Counted before the AI is asked and given back when nothing came. props: ipHash (the person, for the day's limit) and how many projects, never a word of them.
  | "job_lines_written"
  | "exhbt_rewritten"
  | "teammate_invited"
  | "teammate_joined"
  | "file_matched"
  | "intro_suggested"
  | "referral_recorded"
  | "referral_credited"
  // Under the affiliate, and nothing of the visitor (decision 0062): their link was opened, and the start was opened from it. No props.
  | "affiliate_opened"
  | "affiliate_started"
  // Under nobody: a new account came by one of our landing pages (decision 0070, lib/landing-signups.ts). props: page, by its name.
  | "landing_signup"
  // Never under a user: a page view, and a press that leads to our other host (decisions 0021 and 0061, lib/page-counts.ts).
  | "page_view"
  | "page_next"
  // A publish: n (how many of the person's exhbts have been published, this one included, counted as N1 and N2 count them:
  // published_at set, so one taken down still counts), republish, and nothing from the exhbt (lib/publish-follow-up.ts).
  | "exhbt_published"
  // The start at /build (decision 0045). Two counts by connection, logged with no user so deleting an account doesn't
  // reset them: the link names checked, and the drafts begun. props.ipHash only, never a name.
  | "build_link_checked"
  | "draft_started"
  // One draft at a time for each buildId (lib/start-draft.ts): claimed before the AI is asked, given back at the end.
  | "build_draft_held"
  // One draft at a time for each person (takeDraftPlace, lib/drafting.ts): logged before the AI is asked, given back at
  // the end. One left behind belongs to a request that was cut off. props: claim.
  | "exhbt_draft_running"
  // A graph for a draft (decision 0046, lib/graph-planning.ts): one of these for each of its three calls, with turn, the draft and
  // the step it is spent on; and a row held while a call runs, as a draft holds one. Never anything of what was sent.
  | "graph_asked"
  | "graph_running"
  | "graph_failed"
  // What a signed-in person did there, from /api/build/event: fixed words and counts only (lib/start-events.ts).
  | "build_account_done"
  | "build_started"
  | "build_done"
  | "build_failed"
  | "build_next"
  // Claimed once per person, before the first-publish email is built (claimEventOnce).
  | "first_publish_emailed"
  // Claimed once per subscription, just before the email confirming a new plan is sent, and given back when the send
  // fails or gives no answer in time (lib/plan-notices.ts, claimEventOnce with per "subscription"). props: plan,
  // subscription (Stripe's id) and claim; for a move from Premium, left and replaces too, as start_now_requested has them.
  | "plan_confirmation_emailed"
  // A confirmation of a new plan that wasn't sent (lib/plan-notices.ts). props: plan, subscription (Stripe's id) and
  // reason: "no address", "error" or "timeout", never the error's own words.
  | "plan_confirmation_failed"
  // The later emails about a plan that the law asks for, sent and missed in the same way (lib/plan-notices.ts, decision 0066): our
  // proof that each went. props: notice ("early reminder", "reminder", "renewed" or "ended"), plan, subscription (Stripe's id), day
  // (the renewal, or the day the plan stops), noticeKey (what is sent once) and claim; or, for one that didn't go, reason.
  | "plan_notice_emailed"
  | "plan_notice_failed"
  // A plan paid for once its account had gone, ended by the webhook (app/api/stripe/webhook/route.ts), with no user. props: plan and
  // subscription (Stripe's id), for the founders' refund. Kept for thirty days, as long as /admin shows it.
  | "paid_without_account"
  // One for each run of the reminders' job, with no user (lib/plan-reminders.ts). props: counts. Kept for two days.
  | "plan_reminders_ran"
  // Failed AI calls (lib/ai-failures.ts, decision 0029): feature, reason, status and tokens, never any text.
  | "exhbt_draft_failed"
  | "exhbt_rewrite_failed"
  | "figure_pick_failed"
  | "job_match_failed"
  | "intro_failed"
  | "swap_failed"
  | "file_read_failed"
  // Job links that show when they've been opened (decision 0059, lib/opened/). All are under the link's owner, and none says
  // anything of a visitor. A person had the page on their screen, and the owner pressed Copy link: props linkId, kept for a year.
  // When we began to keep times for this person: no props.
  | "job_link_opened"
  | "job_link_copied"
  | "job_link_times_began"
  // Resend turned an email away because the day's or the month's are used up (lib/email/send.ts). No user and no address: props reason.
  | "emails_used_up";

/** A Stripe subscription as we keep it (the `subscriptions` table). No amounts or card details. */
export type SubscriptionRecord = {
  userId: string;
  plan: Plan;
  /** Stripe's status: active, trialing, past_due, canceled, unpaid, incomplete, ... */
  status: string;
  customerId: string | null;
  subscriptionId: string;
  /** End of the current period (ISO), when it renews or, if cancelled, ends. */
  renewsAt: string | null;
  /**
   * When Stripe created the event this came from (ISO). Stripe may deliver events out of order,
   * so an event older than the one already applied is ignored. Null for writes not from an event.
   */
  lastEventAt?: string | null;
};

/** Somebody who is paid for the students they send (decision 0062; the rules are lib/affiliates.ts). */
export type Affiliate = {
  userId: string;
  /** In their link: /with/<name>. */
  name: string;
  joinedAt: string;
  /** The version of the terms they agreed to. */
  terms: string;
  closedAt: string | null;
  /** Closed by a founder. Which one isn't kept: a person can read all of their own row in the database. */
  paused: boolean;
};
/** An affiliate as the founders' list has them. */
export type AffiliatePerson = Affiliate & { email: string; person: string | null };

/** One row for each account somebody sent, ever: pending until its first year is paid for, then earned, then credited, which is paid out. */
export type Referral = {
  id: string;
  /** Null once the sender has deleted their account. */
  referrerId: string | null;
  /** Null once the student has deleted theirs. */
  referredId: string | null;
  status: "pending" | "earned" | "credited";
  createdAt: string;
  /** When the student paid. */
  earnedAt: string | null;
  /** When a founder pressed Paid, who, and the bank reference. */
  creditedAt: string | null;
  paidBy: string | null;
  creditRef: string | null;
  /** Stripe's customer, to ask about refunds. */
  customerId: string | null;
  /** What the student paid, and what the sender gets for it. */
  pence: number | null;
  reward: number | null;
  plan: "premium" | "max" | null;
  voidedAt: string | null;
  voidWhy: "refunded" | "disputed" | null;
  /** Voided after it was paid: the reference of the later payment it came out of. */
  takenOff: string | null;
};
export type Sale = { at: string; customerId: string; pence: number; reward: number; plan: "premium" | "max" };
/** One sale on a list that is marked paid: paid under `ref`, or, `off`, taken out of what `ref` pays. */
export type PaidRow = { id: string; ref: string; off: boolean };

/** Statuses that keep a paid plan. past_due keeps it while Stripe retries the card. */
export const LIVE_SUBSCRIPTION_STATUSES = ["active", "trialing", "past_due"];

export type WaitlistInterest = "premium" | "max" | "university";

/**
 * One exhbt picked for a job link, with the one-line reason it fits, which older pages print, and what a page made of
 * tiles adds (decision 0049): the match with the advert, the student's answer to it, and the tile's size and view.
 */
export type JobLinkPick = { exhbtId: string; reason: string } & PickExtras;

/**
 * A per-job link (curated_links; docs/phase-2.md section 8, decision 0008): a page on the
 * person's portfolio host for one job, showing their best-fitting exhbts in the order they chose.
 */
export type JobLink = {
  id: string;
  userId: string;
  company: string;
  roleTitle: string;
  /** The path after the person's host, unique among their exhbt and job-link slugs (lib/slugs.ts). */
  slug: string;
  slugStyle: "clean" | "suffix";
  intro: string;
  /** In the order shown, at most EXHBTS_PER_JOB_LINK. */
  picks: JobLinkPick[];
  /**
   * The reason this link has for each exhbt it shows or has shown, by the exhbt's id: a pick's, kept after the pick is
   * taken out, so it comes back with it (nextJobPicks in lib/job-link-edit.ts; never one a request sends). The owner's
   * only: the public page draws `picks`, and its loader leaves this out of what it hands the page (assemble in
   * lib/job-links.ts). Each store keeps it as a change to the picks leaves it (reasonsAfter); the Supabase store in
   * `ranking`, after the picks.
   */
  reasons: Record<string, string>;
  /** The match, answer, size and view kept for each exhbt taken out, as `reasons` keeps its reason (keptAfter). The owner's only. Absent when there is none. */
  kept?: Record<string, PickExtras>;
  /**
   * The projects in the order they were matched to the advert, closest first, which "Advert's order" puts back. A link that
   * has it is a page of tiles with the advert's own phrases (decision 0049); one without keeps the page it had, whatever the
   * switch (lib/tiles-switch.ts) says. Written when the link is made and never changed. The owner's only.
   */
  matched?: string[];
  /** One thing the advert asks for that no project of theirs shows. The owner's only: no visitor is ever sent it (assemble in lib/job-links.ts). Absent when there is none. */
  missing?: string;
  /**
   * The lines for this job, for the person's CV or a form (decision 0067): the AI's, as they have changed them, and their own. The
   * owner's only: no visitor is ever sent them (assemble in lib/job-links.ts). Absent until they are written; an empty list is an
   * answer with nothing in it.
   */
  lines?: JobCard[];
  listingText: string | null;
  listingUrl: string | null;
  status: "live" | "off";
  viewCount: number;
  createdAt: string;
};

/** A new link's reasons are its picks' own, so they are not given, and it keeps nothing for others yet. It is live unless it says otherwise. */
export type NewJobLink = Omit<JobLink, "id" | "status" | "viewCount" | "createdAt" | "reasons" | "kept"> & Partial<Pick<JobLink, "status">>;

export type JobLinkChanges = Partial<
  Pick<JobLink, "company" | "roleTitle" | "slug" | "slugStyle" | "intro" | "picks" | "lines" | "status" | "listingText" | "listingUrl">
>;

/** Whether the person saving gets the new graphs (graphsHere, lib/pages-here-server.ts). The store never reads who is asking: its caller says. Left out, it is what everyone gets. */
export type NewGraphs = { graphs?: boolean };

/**
 * Everything the app persists goes through this interface. Two implementations:
 * Supabase (production) and in-memory (local development, tests). Add a method here
 * first, then to both implementations.
 */
export interface Store {
  createRoadmap(r: NewRoadmap): Promise<string>;
  countRecentRoadmaps(email: string, hours: number): Promise<number>;
  countRecentByIpHash(ipHash: string, hours: number): Promise<number>;
  /**
   * Clears the IP hashes kept longer than `hours` (audit P17): a roadmap's creator_ip_hash, and props.ipHash on events
   * (an IP hash, or the user id or roadmap kept in its place). Nothing reads one older than 24 hours (lib/ip-hashes.ts).
   * The Supabase store clears events oldest first within a cap on requests (sweepIpHashes in lib/event-keys.ts), so a
   * backlog goes over a few runs and a hash goes some time after it turns `hours` old. Returns how many roadmaps and
   * events it cleared.
   */
  clearOldIpHashes(hours: number): Promise<{ roadmaps: number; events: number }>;
  claimPendingRoadmaps(email: string, userId: string): Promise<void>;
  /**
   * Gives a roadmap an email when it has none and no owner, so the next sign-in as that address claims it
   * (claimPendingRoadmaps). A roadmap with either is left as it is.
   */
  attachPendingEmail(id: string, email: string): Promise<void>;
  getRoadmap(id: string): Promise<RoadmapRecord | null>;
  latestRoadmapFor(userId: string): Promise<RoadmapRecord | null>;
  findCachedOutput(inputHash: string): Promise<Roadmap | null>;
  /**
   * Saves a roadmap's output if it has none yet. Returns false, and changes nothing, when another
   * generation saved one first (a reload or a second tab): the first result saved wins.
   */
  saveRoadmapOutput(id: string, output: Roadmap): Promise<boolean>;
  /** Atomically marks the roadmap email as sent. Returns false if it was already sent. */
  markEmailSent(id: string): Promise<boolean>;
  /** It was turned away, so the page doesn't say it went. */
  unmarkEmailSent(id: string): Promise<void>;
  setMarketingOptIn(email: string, optIn: boolean): Promise<void>;
  /** Records the gate's details. The email is set only if the roadmap has none yet. */
  unlockRoadmap(id: string, details: UnlockDetails): Promise<void>;
  /** A roadmap's plan ideas, in slot order. */
  listProjectIdeas(roadmapId: string): Promise<ProjectIdea[]>;
  /** Adds a roadmap's first ideas (up to three), once: does nothing if it already has some. */
  seedProjectIdeas(roadmapId: string, ideas: Project[]): Promise<void>;
  /**
   * Takes the one right to make a roadmap's ideas, so two requests racing never pay for two
   * calls. "running": another try started less than `staleMs` ago and hasn't failed. "failed": the
   * last try failed and `retry` is false. "limit": `maxAttempts` tries used. Otherwise "claimed".
   */
  claimIdeasRun(roadmapId: string, opts: { staleMs: number; maxAttempts: number; retry: boolean }): Promise<IdeasClaim>;
  /** Records that the try ended in failure (success needs no record: the ideas exist). */
  failIdeasRun(roadmapId: string): Promise<void>;
  /**
   * Replaces one idea in place and counts the swap. The last allowed swap also confirms the
   * plan. Returns false, changing nothing, when `limit` swaps have been used (or another swap
   * won a race).
   */
  swapProjectIdea(roadmapId: string, ideaId: string, idea: Project, limit: number): Promise<boolean>;
  /** Keeps the plan as it is: no more swaps. */
  confirmPlan(roadmapId: string): Promise<void>;
  logAICall(call: AICall): Promise<void>;
  logEvent(name: EventName, userId: string | null, props?: Record<string, unknown>): Promise<void>;
  /** How many events with this name carried this ipHash in their props in the last `hours`. For rate limits. */
  countRecentEvents(name: EventName, ipHash: string, hours: number): Promise<number>;
  createLead(lead: { name: string; email: string; institution: string; message: string }): Promise<void>;
  /** Idempotent: joining twice with the same email and interest is a no-op. */
  joinWaitlist(entry: { email: string; interest: WaitlistInterest; source: string }): Promise<void>;
  /** `email`: the account's address, so invites sent to it are included. */
  exportUserData(userId: string, email?: string): Promise<Record<string, unknown>>;
  /** `email`: the account's address, so open invites sent to it go too. */
  deleteUserData(userId: string, email?: string): Promise<void>;

  /* Phase 2: portfolios and exhbts (docs/phase-2.md) */
  /**
   * The plan that applies now: an active subscription, else an institution licence, else a free trial that is running (while
   * lib/trial-switch.ts is on), else free. With `once`, the one that will apply when that subscription (Stripe's id) is over, on
   * the day it stops. A database without the trials' table has no trials: it is logged, and nobody's page stops for it.
   */
  planFor(userId: string, once?: { subscription: string; at: string }): Promise<Plan>;
  /**
   * What decides whether somebody can have the free trial, and the one they've had (decision 0069), in one query. Null when the
   * database hasn't the trials' table yet, which is logged: then there is no trial to offer.
   */
  trialStanding(userId: string): Promise<TrialStanding | null>;
  /**
   * Starts their free trial. One for each account, ever: asked twice, or by two tabs at once, it gives back the first with the end
   * it always had, and `began` is false. It checks nothing else (startTrialFor in lib/trial-server.ts does). Null without the table.
   */
  startTrial(userId: string, trial: PlanTrial): Promise<{ trial: PlanTrial; began: boolean } | null>;
  /** A person's profile, for any page. Never their aim: a public page reads this. */
  getPortfolioProfile(userId: string): Promise<PortfolioProfile>;
  /** The same with their aim, for the owner's own builder only. Never call it for a page anyone else can open. */
  getOwnPortfolioProfile(userId: string): Promise<OwnPortfolioProfile>;
  /** A username to its owner, or to the name it now redirects to (for 30 days after a change). */
  lookupUsername(username: string): Promise<UsernameLookup>;
  /** The account email for a username, including one that still redirects. Null if nobody has that name. */
  loginEmailForUsername(username: string): Promise<string | null>;
  /** Sets or changes the username; the old one redirects for 30 days. "taken" if someone else has it. */
  claimUsername(userId: string, username: string): Promise<"ok" | "taken">;
  /**
   * Gives someone with no username their first one, for a plan that can't change it (canClaimLink, lib/link-rules.ts). The check and
   * the write are one step, so two tabs that ask for two names end with one: "has-one" when they already have a name,
   * "taken" when someone else has this one or it still redirects to them. Asking again for the name they have is "ok".
   */
  claimFirstUsername(userId: string, username: string): Promise<"ok" | "taken" | "has-one">;
  updatePortfolioProfile(
    userId: string,
    fields: Partial<Pick<PortfolioProfile, PortfolioProfileField>>,
  ): Promise<void>;
  /**
   * `createExhbt` and `saveExhbtDraft` are the only ways a doc is written, and both drop any image
   * or work file that isn't the person's own (stripped, never refused: see lib/exhbt/doc-files.ts). Both check a
   * graph's recipe against its rows (checkGraphs, decision 0046): one that doesn't hold up is taken out and its
   * plain chart stays. A recipe whose rows are in a file can only be saved into the project the file belongs to.
   * `teamOf`: the team project a teammate's own exhbt is made from (decision 0013).
   */
  createExhbt(userId: string, doc: ExhbtDoc, opts?: { teamOf?: string | null }): Promise<string>;
  getExhbt(id: string): Promise<ExhbtRecord | null>;
  /** All of a person's exhbts, drafts included, in portfolio order. */
  listExhbts(userId: string): Promise<ExhbtRecord[]>;
  /** Saves the working copy. Never blocked by limits. False if it isn't theirs. */
  saveExhbtDraft(id: string, userId: string, doc: ExhbtDoc, opts?: NewGraphs): Promise<boolean>;
  /**
   * Copies the working copy to the live one and marks it published with this slug.
   * The plan check happens before this is called (lib/plan.ts). The doc that is copied is checked here
   * (validateForPublish, and nothing left to check: thingsLeft, lib/exhbt/numbers.ts), whatever was checked before, so a save that lands
   * between the caller's check and this cannot slip past it: false, and nothing is published.
   * `unchecked` is for the development seeding routes (app/dev/*) only, which publish fixtures as they are.
   */
  publishExhbt(id: string, userId: string, slug: string, opts?: { unchecked?: boolean } & NewGraphs): Promise<boolean>;
  unpublishExhbt(id: string, userId: string): Promise<boolean>;
  /** Sets portfolio order to the order of `ids`. */
  reorderExhbts(userId: string, ids: string[]): Promise<void>;
  /**
   * Saves the customiser's arrangement in one go (decision 0014): the layout and the featured exhbt
   * on the profile, which of their exhbts are hidden, and the portfolio order (`order` is every one
   * of their exhbts' ids). The star and the order stay as they are stored when they are left out. The caller has
   * checked it all against the plan and ownership.
   */
  savePortfolioLayout(userId: string, change: { layout: PortfolioLayout; featuredExhbtId?: string | null; hiddenIds: string[]; order?: string[] }): Promise<void>;
  /**
   * Stores an answer to a refresh (decision 0055) and nothing else of the page. `next` is given the note and the look as
   * they are stored now, and says which note to store. Gives back the note the page has then: the one it had, if there is
   * no room for another.
   */
  answerRefresh(userId: string, next: (stored: Answered) => RefreshNote): Promise<RefreshNote | undefined>;
  deleteExhbt(id: string, userId: string): Promise<boolean>;
  getFile(id: string): Promise<StoredFile | null>;
  /** Which of these file ids are stored records belonging to this user. The one ownership question. */
  ownedFileIds(userId: string, ids: string[]): Promise<Set<string>>;

  /* billing */
  /**
   * Creates or updates the row for this Stripe subscription (keyed on its id). Safe to repeat.
   * With `lastEventAt`, an event older than the one already stored changes nothing. Returns
   * whether the row was written.
   */
  upsertSubscription(sub: SubscriptionRecord): Promise<boolean>;
  /** The person's current subscription (a live one first, else the latest), or null. */
  getSubscription(userId: string): Promise<SubscriptionRecord | null>;
  /**
   * Every subscription the person has, newest first (only rows with a subscription id). Deleting an account reads it
   * to cancel each one Stripe could still charge (lib/account-delete.ts).
   */
  listSubscriptions(userId: string): Promise<SubscriptionRecord[]>;
  /** Everybody's live Stripe subscriptions whose period ends from `from` and before `before` (ISO), soonest first, 1000 at most: for the reminders. */
  subscriptionsRenewing(from: string, before: string): Promise<SubscriptionRecord[]>;

  /* uploads and drafts */
  /** How many events with this name this user had in the last `hours`. For per-user limits (AI drafts). */
  countRecentEventsForUser(name: EventName, userId: string, hours: number): Promise<number>;
  /**
   * Takes back the one event of this user's that was logged with `claim` in its props. For a limit
   * that is counted before the work is done (a figure pick) and given back when the work never
   * happened. It names its own event by the claim, never "the latest", which with requests that
   * overlap is another request's. A failure is reported and leaves the event counted. Null for an event logged with no
   * user (a count by connection, lib/connection-limit.ts).
   */
  returnEvent(name: EventName, userId: string | null, claim: string): Promise<void>;
  /** When each of this user's events with this name was logged in the last `hours`, oldest first. */
  recentEventTimes(name: EventName, userId: string, hours: number): Promise<string[]>;
  /** This user's newest event with this name and this value of one of its props, or null. */
  latestEventWith(name: EventName, userId: string, prop: string, value: string): Promise<{ props: Record<string, unknown>; at: string } | null>;
  /** Every event of this user's with one of these names, oldest first. */
  eventsNamed(names: readonly EventName[], userId: string): Promise<{ name: EventName; props: Record<string, unknown>; at: string }[]>;
  /** Deletes everyone's events with one of these names that are older than `hours`. */
  clearOldEvents(names: readonly EventName[], hours: number): Promise<void>;
  /**
   * Logs an event only if this user has none with this name yet, and returns its claim token (also in the event's
   * props as `claim`) to the caller that logged it, null to every other. For a thing that must happen once per
   * person, ever (the first-publish email). At most one caller wins, never two.
   * In memory the check and the write are one step, so exactly one wins. On Supabase it writes its row, reads back,
   * and wins only if its row is the only one (lib/claim-once.ts), so of two callers at the same moment the one whose
   * read comes second sees the other's row. Both can back off, so a caller that backs off looks again, and if no row is
   * left it tries again after a short random pause, up to CLAIM_TRIES times: claims that overlap usually end with one
   * winner, and callers that meet on every try end with none, which means a missed email, never two. A unique index on
   * (user_id, name) for this event would make it exactly one (the 23505 branch is ready for it). A failure to reach
   * the database is null as well: the event is never logged twice, at the price of missing one.
   * With `per`, the name of one of `props`, it is once per person for each value of that prop instead: the email
   * confirming a new plan is claimed once per subscription (per "subscription"). The same rules hold for each value.
   */
  claimEventOnce(name: EventName, userId: string, props?: Record<string, unknown>, per?: string): Promise<string | null>;
  /** Records an uploaded (or about-to-be-uploaded) file. The id is chosen by the caller, as it is part of the path. */
  createFile(file: StoredFile & { exhbtId?: string | null }): Promise<void>;
  /** Bytes of every file this user has stored, for the plan's storage cap. */
  storageBytesUsed(userId: string): Promise<number>;
  /**
   * Keeps a long graph's rows as one private file of the project's (decision 0046), and returns its id. The caller has
   * checked them and the plan's storage (lib/graph-store.ts). The file is never changed: other rows are another file.
   * Counted, attached and deleted as every file is; the store itself deletes it once no copy of the project uses it.
   */
  putGraphRows(userId: string, exhbtId: string, rows: PlotData): Promise<string>;
  /** A project's rows file as it was written, or null when it is gone, isn't one, or isn't that project's. */
  getGraphRows(fileId: string, userId: string, exhbtId: string): Promise<PlotData | null>;
  /** Links the user's unattached files to one of their exhbts. Returns how many were attached. */
  attachFiles(userId: string, exhbtId: string, fileIds: string[]): Promise<number>;
  /** Removes the record, if it's theirs, and returns it so the caller can remove the stored object. */
  deleteFile(id: string, userId: string): Promise<StoredFile | null>;

  /* billing polish */
  /** A person's stored files; with `exhbtId`, only those attached to that exhbt. */
  listFiles(userId: string, exhbtId?: string): Promise<StoredFile[]>;

  /* draft tools */
  /** Events with this name for one exhbt (props.exhbtId), all time. Counts rewrites against the plan's limit. */
  countEventsForExhbt(name: EventName, userId: string, exhbtId: string): Promise<number>;

  /* job links */
  createJobLink(link: NewJobLink): Promise<string>;
  /** A person's job links, newest first. */
  listJobLinks(userId: string): Promise<JobLink[]>;
  getJobLink(id: string): Promise<JobLink | null>;
  getJobLinkBySlug(userId: string, slug: string): Promise<JobLink | null>;
  /** Changes the fields given. False if the link isn't theirs. */
  updateJobLink(id: string, userId: string, changes: JobLinkChanges): Promise<boolean>;
  /** Takes the times it was opened and copied with it (decision 0059), and any left behind when the link has gone already. False if there was no such link of theirs. */
  deleteJobLink(id: string, userId: string): Promise<boolean>;
  /** Links that are switched on, for the plan's jobLinksActive cap. */
  countActiveJobLinks(userId: string): Promise<number>;
  /** One more view of a live link. A count only: no cookie, no visitor record. */
  incrementJobLinkViews(id: string): Promise<void>;

  /* saved ideas */
  /** Every roadmap this person owns, newest first. */
  listRoadmapsFor(userId: string): Promise<RoadmapRecord[]>;
  /**
   * Keeps a copy of an idea. "already" if this roadmap's idea with the same title is saved,
   * "full" at SAVED_IDEAS_CAP; either way nothing is added.
   */
  saveIdea(
    userId: string,
    saved: { roadmapId: string | null; targetRole: string; idea: Project },
  ): Promise<"saved" | "already" | "full">;
  /** The person's saved ideas, newest first. */
  listSavedIdeas(userId: string): Promise<SavedIdea[]>;
  /** One saved idea, only if it is theirs. */
  getSavedIdea(id: string, userId: string): Promise<SavedIdea | null>;
  /** Which of a roadmap's ideas (by title) the person has saved: the batch lookup behind the stars. */
  savedTitlesForRoadmap(userId: string, roadmapId: string): Promise<string[]>;
  /** Removes a saved idea, only if it is theirs. */
  removeSavedIdea(id: string, userId: string): Promise<boolean>;

  /* teammates (decision 0013) */
  /** The account's email address, for team emails. Null if unknown. */
  emailFor(userId: string): Promise<string | null>;
  /** An exhbt's accepted teammates, earliest first. */
  listMembers(exhbtId: string): Promise<TeamMember[]>;
  /** The exhbts a person is a teammate on (not their own), earliest first. */
  listMembershipsFor(userId: string): Promise<TeamMember[]>;
  /** Adds a teammate. "already" if they're on it, changing nothing. The cap is checked by the caller (lib/team.ts). */
  addMember(m: Omit<TeamMember, "addedAt">): Promise<"added" | "already">;
  /**
   * Takes a teammate off an exhbt. Their own exhbts made from it stop pointing at it (team_of
   * cleared), so neither page shows the other. False if they weren't on it.
   */
  removeMember(exhbtId: string, userId: string): Promise<boolean>;
  /** Exhbts made from this team project by teammates (team_of = rootId). */
  listTeamVersions(rootId: string): Promise<ExhbtRecord[]>;
  /** Records an invite. The id is chosen by the caller, as the signed token carries it. */
  createInvite(i: Omit<TeamInvite, "createdAt" | "acceptedAt" | "cancelledAt">): Promise<void>;
  getInvite(id: string): Promise<TeamInvite | null>;
  /** An exhbt's open invites (neither accepted nor cancelled, expired included), newest first. */
  listInvites(exhbtId: string): Promise<TeamInvite[]>;
  /** A fresh token and expiry for an open invite ("Resend"). False if it isn't open or isn't on that exhbt. */
  renewInvite(id: string, exhbtId: string, tokenHash: string, expiresAt: string): Promise<boolean>;
  /** False if it isn't open or isn't on that exhbt. */
  cancelInvite(id: string, exhbtId: string): Promise<boolean>;
  /** Marks an open invite accepted, once: a second caller gets false. */
  markInviteAccepted(id: string): Promise<boolean>;

  /* private duplicate matching (decision 0013) */
  /** Stores the upload's fingerprint, if the file is theirs. */
  setFileHash(fileId: string, userId: string, sha256: string): Promise<void>;
  /** Files with this fingerprint on other accounts, attached to an exhbt, oldest first. */
  findFilesByHash(sha256: string, exceptUserId: string): Promise<HashedFile[]>;
  createDuplicateMatch(m: NewDuplicateMatch): Promise<string>;
  getDuplicateMatch(id: string): Promise<DuplicateMatch | null>;
  /** The most recent match between this uploader and this exhbt, if any. */
  latestDuplicateMatch(uploaderId: string, ownerExhbtId: string): Promise<DuplicateMatch | null>;
  /**
   * Moves a match on, only from the outcome given, so a double click or two tabs change it once.
   * Sets answered_at (asked, mine) or decided_at (approved, declined). False if it had moved on.
   */
  updateDuplicateMatch(id: string, from: DuplicateOutcome, to: DuplicateOutcome, role?: string | null): Promise<boolean>;
  /** Requests to join waiting on this owner (outcome asked), oldest first; with `exhbtId`, only that exhbt's. */
  listJoinRequests(ownerId: string, exhbtId?: string): Promise<DuplicateMatch[]>;

  /*
   * Affiliates (decision 0062). Each of these names columns that are new in 20261226000000_affiliates.sql, so nothing asks
   * one while the switch is off (lib/affiliates-switch.ts). Who may do what is lib/affiliates-server.ts's to decide.
   */
  getAffiliate(userId: string): Promise<Affiliate | null>;
  /** Whose link this name is in, closed or not. */
  findAffiliate(name: string): Promise<Affiliate | null>;
  listAffiliates(): Promise<AffiliatePerson[]>;
  /** "in" when they have joined already, whatever their name is. */
  joinAffiliates(userId: string, name: string, terms: string): Promise<"ok" | "taken" | "in">;
  /** They left, or a founder paused them, or with null open again. */
  closeAffiliate(userId: string, how: "left" | "paused" | null): Promise<void>;
  /** The row of the student sent. */
  getReferral(referredId: string): Promise<Referral | null>;
  /** Says who sent somebody, or with null that nobody did. False once they have paid: it can't change then. */
  setReferrer(referredId: string, referrerId: string | null): Promise<boolean>;
  /** Pending to earned, once: false for a second delivery of the same event, and when nobody sent them. */
  earnReferral(referredId: string, sale: Sale): Promise<boolean>;
  /** Everybody this person sent, oldest first, or everybody anybody sent. */
  listReferrals(referrerId?: string): Promise<Referral[]>;
  /** Refunded or disputed. The first reason stays. */
  voidReferral(id: string, why: "refunded" | "disputed"): Promise<void>;
  /** Every one of these rows, or none of them and false: somebody else has pressed Paid. `now` is for development, where it can be another day; the database goes by its own clock. */
  payAffiliates(by: string, rows: PaidRow[], now?: Date): Promise<boolean>;
  /** Undoes one payment, by its reference. False when there is none, or when one of its sales has come out of a later payment. */
  unpayAffiliate(ref: string): Promise<boolean>;

  /* admin (decision 0021). Every method re-checks that `actorId` is an exhbt_admin and throws "forbidden" if not. */
  /** Whether this account's profiles.role is exhbt_admin. */
  isAdmin(userId: string): Promise<boolean>;
  /** Lean rows of one table for the overview. `since` (ISO) narrows the tables that have a date, except the all-time ones (ALL_TIME_TABLES). */
  adminRows<T extends AdminTable>(actorId: string, table: T, since: string | null): Promise<AdminRows<T>>;
  /** The accounts table: newest first, searched by email or username, one page. */
  adminAccounts(actorId: string, opts: AdminAccountsAsk): Promise<AdminAccountsPage>;
  /** One account, read-only; null if there is none. */
  adminAccount(actorId: string, userId: string): Promise<AdminAccountDetail | null>;
  /**
   * N1 and N2 (decision 0033): of all accounts, how many have published a first exhbt and how many a second. Counted from
   * exhbts.published_at, not from the exhbt_published event, so it covers everything before the event existed. An exhbt
   * counts once it has been published, and unpublishing it later does not take it back out; a draft never published does not count.
   */
  adminPublishNumbers(actorId: string): Promise<AdminPublishNumbers>;
}

export const isSupabaseConfigured = () =>
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

export function getStore(): Store {
  return isSupabaseConfigured() ? supabaseStore() : memoryStore();
}

/* ---------------- Supabase (production) ---------------- */

export function supabaseAdmin(): SupabaseClient {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
    global: { fetch: storableFetch },
  });
}

type RoadmapRow = {
  id: string;
  user_id: string | null;
  pending_email: string | null;
  pending_name: string | null;
  pending_linkedin: string | null;
  input_json: RoadmapInput;
  input_hash: string;
  output_json: Roadmap | null;
  email_sent_at: string | null;
  projects_unlocked_at: string | null;
  project_swaps_used: number | null;
  plan_confirmed_at: string | null;
  ideas_started_at: string | null;
  ideas_failed_at: string | null;
  ideas_attempts: number | null;
  created_at: string;
};

/** The claim decision, shared by both stores: null means "go ahead and claim". */
function ideasClaimBlock(
  r: { ideasStartedAt: string | null; ideasFailedAt: string | null; ideasAttempts: number },
  o: { staleMs: number; maxAttempts: number; retry: boolean },
): Exclude<IdeasClaim, "claimed"> | null {
  const started = r.ideasStartedAt ? Date.parse(r.ideasStartedAt) : null;
  const failed = started !== null && r.ideasFailedAt !== null && Date.parse(r.ideasFailedAt) >= started;
  if (started !== null && !failed && Date.now() - started < o.staleMs) return "running";
  if (r.ideasAttempts >= o.maxAttempts) return "limit";
  if (failed && !o.retry) return "failed";
  return null;
}

const fromRow = (r: RoadmapRow): RoadmapRecord => ({
  id: r.id,
  userId: r.user_id,
  pendingEmail: r.pending_email,
  pendingName: r.pending_name ?? null,
  pendingLinkedin: r.pending_linkedin ?? null,
  input: r.input_json,
  inputHash: r.input_hash,
  output: r.output_json,
  emailSentAt: r.email_sent_at,
  projectsUnlockedAt: r.projects_unlocked_at ?? null,
  projectSwapsUsed: r.project_swaps_used ?? 0,
  planConfirmedAt: r.plan_confirmed_at ?? null,
  ideasStartedAt: r.ideas_started_at ?? null,
  ideasFailedAt: r.ideas_failed_at ?? null,
  ideasAttempts: r.ideas_attempts ?? 0,
  createdAt: r.created_at,
});

type IdeaRow = {
  id: string;
  position: number;
  title: string;
  brief: string;
  closes_gaps: string[];
  deliverable: string;
  weeks: number;
  source: "roadmap" | "swap";
};

const ideaFromRow = (r: IdeaRow): ProjectIdea => ({
  id: r.id,
  position: r.position,
  title: r.title,
  brief: r.brief,
  closesGaps: r.closes_gaps ?? [],
  deliverable: r.deliverable,
  weeks: r.weeks,
  source: r.source,
});

type SavedIdeaRow = {
  id: string;
  user_id: string;
  roadmap_id: string | null;
  target_role: string;
  title: string;
  brief: string;
  closes_gaps: string[];
  deliverable: string;
  weeks: number;
  created_at: string;
};

const savedFromRow = (r: SavedIdeaRow): SavedIdea => ({
  id: r.id,
  userId: r.user_id,
  roadmapId: r.roadmap_id,
  targetRole: r.target_role,
  title: r.title,
  brief: r.brief,
  closesGaps: r.closes_gaps ?? [],
  deliverable: r.deliverable,
  weeks: r.weeks,
  createdAt: r.created_at,
});

/** The plan has three slots. */
export const PLAN_SIZE = 3;

const ideaFields = (p: Project) => ({
  title: p.title.slice(0, 200),
  brief: p.brief.slice(0, 1000),
  closes_gaps: p.closesGaps,
  deliverable: p.deliverable.slice(0, 300),
  weeks: Math.min(12, Math.max(1, Math.round(p.weeks))),
});

/** What Postgres and PostgREST say of the free trials' table while it isn't there: of itself, and asked for along with a profile. */
const NO_TRIALS_TABLE = ["42P01", "PGRST205", "PGRST200"];
type TrialRow = { plan: PlanTrial["plan"]; started_at: string; ends_at: string };
const fromTrialRow = (r: TrialRow): PlanTrial => ({ plan: r.plan, startedAt: r.started_at, endsAt: r.ends_at });
/** What the database said, with its code, which tells one refusal from another (lib/affiliates-server.ts). */
const fault = ({ message, code }: { message: string; code?: string }) => Object.assign(new Error(message), { code });
/** Whether a live subscription couldn't be saved because its account has been deleted: the database's own word (23503, no such profile), and no other failure. */
export const accountGone = (e: unknown): boolean => (e as { code?: unknown } | null)?.code === "23503";
/** What was read, or undefined while the trials' table isn't there, which is logged. Any other fault is thrown, as `check` throws it. */
function orNoTrials<T>(res: { data: T; error: { message: string; code?: string } | null }): T | undefined {
  if (!res.error || !NO_TRIALS_TABLE.includes(res.error.code ?? "")) return check(res);
  console.error("plan_trials isn't in this database, so there are no free trials: apply supabase/migrations/20270102000000_plan_trials.sql.", res.error.message);
  return undefined;
}
function check<T>(res: { data: T; error: { message: string; code?: string } | null }): T {
  if (res.error) throw fault(res.error);
  return res.data;
}

/**
 * The keys in an event's props that point back to a person or to something of theirs (audit Z4): an IP hash (or the
 * user id or `roadmap:<id>` kept in its place), an exhbt, a file, a roadmap, a Stripe subscription (the emails about a
 * plan: plan_confirmation_* and plan_notice_*, by its id, in noticeKey, and as the one a move `replaces`), a payment page (session) and a start's buildId, which the
 * person's browser keeps too, a graph's turn (its project and draft, lib/graph-planning.ts) and a job link. Deleting an account takes them out of its events, which stay for the counts with no user.
 */
const IDENTIFYING_EVENT_KEYS = ["ipHash", "exhbtId", "fileId", "roadmapId", "subscription", "replaces", "noticeKey", "session", "buildId", "turn", "linkId"] as const;

/** What a job link's row in `events` is called. They go with the link, and with the account: each is about one link and says nothing else. */
const JOB_LINK_EVENTS: EventName[] = ["job_link_opened", "job_link_copied"];

type EventRow = { id: number; name: string; props: Record<string, unknown> | null; created_at: string };

/** Every event of this person, oldest first, a page at a time (PostgREST returns 1000 rows at most). */
async function sbEventsOf(db: SupabaseClient, userId: string): Promise<EventRow[]> {
  const rows: EventRow[] = [];
  for (let after = 0; ; ) {
    const page = check(
      await db.from("events").select("id, name, props, created_at").eq("user_id", userId).gt("id", after).order("id").limit(1000),
    ) as EventRow[];
    rows.push(...page);
    if (page.length < 1000) return rows;
    after = page[page.length - 1]!.id;
  }
}

type AiUsageRow = { step: string; model: string; input_tokens: number; output_tokens: number; created_at: string | null };

/** Every AI call made for this person, oldest first, a page at a time: the step, model and size, not the cost. */
async function sbAiUsageOf(db: SupabaseClient, userId: string): Promise<AiUsageRow[]> {
  const rows: AiUsageRow[] = [];
  for (let from = 0; ; from += 1000) {
    const page = check(
      await db
        .from("ai_call_logs")
        .select("step, model, input_tokens, output_tokens, created_at")
        .eq("user_id", userId)
        .order("created_at")
        .order("id")
        .range(from, from + 999),
    ) as AiUsageRow[];
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}

/**
 * Takes `keys` out of these events' props, in place: rows that come out the same share an update by id
 * (updatesWithout in lib/event-keys.ts), ten updates at a time. Returns how many rows were changed.
 */
async function sbStripEventKeys(db: SupabaseClient, rows: EventRow[], keys: readonly string[]): Promise<number> {
  const updates = updatesWithout(rows, keys);
  for (let i = 0; i < updates.length; i += 10) {
    await Promise.all(updates.slice(i, i + 10).map(async (u) => check(await db.from("events").update({ props: u.props }).in("id", u.ids))));
  }
  return updates.reduce((n, u) => n + u.ids.length, 0);
}

function supabaseStore(): Store {
  const db = supabaseAdmin();
  const ownedIds = async (userId: string, ids: string[]): Promise<Set<string>> => {
    const valid = ids.filter(looksLikeFileId);
    if (!valid.length) return new Set();
    const rows = check(await db.from("exhbt_files").select("id").eq("user_id", userId).in("id", valid)) as { id: string }[];
    return new Set(rows.map((r) => r.id));
  };
  /** The doc without any file that isn't theirs: the one place a write is checked. */
  const ownDocOnly = async (doc: ExhbtDoc, userId: string): Promise<ExhbtDoc> => {
    const ids = fileIdsIn(doc);
    return ids.length ? withoutFiles(doc, await ownedIds(userId, ids)) : doc;
  };
  const rowsIn = async (fileId: string, userId: string, exhbtId: string): Promise<PlotData | null> => {
    if (!looksLikeFileId(fileId)) return null;
    const r = check(await db.from("exhbt_files").select(FILE_COLS).eq("id", fileId).eq("user_id", userId).eq("exhbt_id", exhbtId).maybeSingle()) as FileRow | null;
    const file = r && fromFileRow(r);
    if (!file || !isGraphRowsFile(file)) return null;
    const { data, error } = await db.storage.from(file.bucket).download(file.path);
    return error || !data ? null : readRows(new Uint8Array(await data.arrayBuffer()));
  };
  /** Deletes the rows files the project has let go of. A failure is reported and leaves the file for next time: it never fails a save. */
  const sweepRows = async (userId: string, exhbtId: string, doc: ExhbtDoc, published: ExhbtDoc | null, keep: number) => {
    try {
      const rows = check(await db.from("exhbt_files").select(FILE_COLS).eq("user_id", userId).eq("exhbt_id", exhbtId).order("created_at", { ascending: true })) as FileRow[];
      const gone = spareRows(rows.map(fromFileRow), doc, published, keep);
      if (!gone.length) return;
      const { error } = await db.storage.from("evidence").remove(gone.map((f) => f.path));
      if (error) throw new Error(error.message);
      check(await db.from("exhbt_files").delete().eq("user_id", userId).in("id", gone.map((f) => f.id)));
    } catch (e) {
      console.error("graph rows not swept", (e as Error).message);
    }
  };
  const copiesOf = async (id: string, userId: string) => {
    const row = check(await db.from("exhbts").select("blocks, published_blocks").eq("id", id).eq("user_id", userId).maybeSingle()) as Pick<ExhbtRow, "blocks" | "published_blocks"> | null;
    return row && { doc: normaliseDoc(row.blocks), published: row.published_blocks ? liveDoc(normaliseDoc(row.published_blocks)) : null };
  };
  const storedProfile = async (userId: string): Promise<StoredProfile> => {
    const row = check(
      await db
        .from("profiles")
        .select(
          "id, username, name, headline, bio, photo_file_id, linkedin_url, hide_from_search, portfolio_theme, featured_exhbt_id, portfolio_layout, location, looking_for, github_url, website_url, contact_email, created_at",
        )
        .eq("id", userId)
        .maybeSingle(),
    ) as ProfileRow | null;
    return row ? fromProfileRow(row) : emptyProfile(userId);
  };
  const since = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
  return {
    async createRoadmap(r) {
      const row = check(
        await db
          .from("roadmaps")
          .insert({
            pending_email: r.email,
            input_json: r.input,
            input_hash: r.inputHash,
            creator_ip_hash: r.ipHash,
          })
          .select("id")
          .single(),
      );
      return (row as { id: string }).id;
    },
    async countRecentRoadmaps(email, hours) {
      const res = await db
        .from("roadmaps")
        .select("id", { count: "exact", head: true })
        .eq("pending_email", email)
        .gte("created_at", since(hours));
      if (res.error) throw new Error(res.error.message);
      return res.count ?? 0;
    },
    async countRecentByIpHash(ipHash, hours) {
      const res = await db
        .from("roadmaps")
        .select("id", { count: "exact", head: true })
        .eq("creator_ip_hash", ipHash)
        .gte("created_at", since(hours));
      if (res.error) throw new Error(res.error.message);
      return res.count ?? 0;
    },
    async clearOldIpHashes(hours) {
      const cutoff = since(hours);
      const cleared = await db.from("roadmaps").update({ creator_ip_hash: null }, { count: "exact" }).not("creator_ip_hash", "is", null).lt("created_at", cutoff);
      if (cleared.error) throw new Error(cleared.error.message);
      // Events oldest first, a batch at a time, within a cap on requests: this runs after a response, on a Worker that
      // caps the requests one visit may make. An update writes only to rows that still have a hash, so it never puts
      // back a key that deleting an account took out after the batch was read.
      const swept = await sweepIpHashes({
        select: async (after, limit) =>
          check(
            await db.from("events").select("id, props").lt("created_at", cutoff).not("props->>ipHash", "is", null).gt("id", after).order("id").limit(limit),
          ) as KeyedEvent[],
        update: async (u) => {
          check(await db.from("events").update({ props: u.props }).in("id", u.ids).not("props->>ipHash", "is", null));
        },
      });
      return { roadmaps: cleared.count ?? 0, events: swept.events };
    },
    async claimPendingRoadmaps(email, userId) {
      const pending = check(
        await db
          .from("roadmaps")
          .select("pending_marketing_opt_in, pending_name, pending_linkedin")
          .eq("pending_email", email)
          .is("user_id", null)
          .order("created_at", { ascending: false }),
      ) as { pending_marketing_opt_in: boolean; pending_name: string | null; pending_linkedin: string | null }[];
      check(await db.from("roadmaps").update({ user_id: userId }).eq("pending_email", email).is("user_id", null));
      if (pending.some((p) => p.pending_marketing_opt_in)) {
        check(
          await db
            .from("profiles")
            .update({ marketing_opt_in: true, marketing_opt_in_at: new Date().toISOString() })
            .eq("id", userId),
        );
      }
      // The newest name and LinkedIn from the gate fill the profile, without overwriting what's there.
      const name = pending.find((p) => p.pending_name)?.pending_name;
      const linkedin = pending.find((p) => p.pending_linkedin)?.pending_linkedin;
      if (name) check(await db.from("profiles").update({ name }).eq("id", userId).is("name", null));
      if (linkedin) check(await db.from("profiles").update({ linkedin_url: linkedin }).eq("id", userId).is("linkedin_url", null));
    },
    async attachPendingEmail(id, email) {
      // Conditional, as unlockRoadmap's email is: a roadmap that has an email or an owner is never changed.
      check(await db.from("roadmaps").update({ pending_email: email }).eq("id", id).is("pending_email", null).is("user_id", null));
    },
    async getRoadmap(id) {
      const row = check(await db.from("roadmaps").select("*").eq("id", id).maybeSingle()) as RoadmapRow | null;
      return row ? fromRow(row) : null;
    },
    async latestRoadmapFor(userId) {
      const row = check(
        await db
          .from("roadmaps")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ) as RoadmapRow | null;
      return row ? fromRow(row) : null;
    },
    async findCachedOutput(inputHash) {
      const res = await db
        .from("roadmaps")
        .select("output_json")
        .eq("input_hash", inputHash)
        .not("output_json", "is", null)
        .limit(1)
        .maybeSingle();
      return (check(res) as { output_json: Roadmap } | null)?.output_json ?? null;
    },
    async saveRoadmapOutput(id, output) {
      // Conditional update: only the first generation to finish saves its output.
      const rows = check(await db.from("roadmaps").update({ output_json: output }).eq("id", id).is("output_json", null).select("id")) as { id: string }[];
      return rows.length === 1;
    },
    async markEmailSent(id) {
      // Conditional update: only one caller wins, so the email is sent once.
      const rows = check(
        await db
          .from("roadmaps")
          .update({ email_sent_at: new Date().toISOString() })
          .eq("id", id)
          .is("email_sent_at", null)
          .select("id"),
      ) as { id: string }[];
      return rows.length === 1;
    },
    async unmarkEmailSent(id) {
      check(await db.from("roadmaps").update({ email_sent_at: null }).eq("id", id));
    },
    async setMarketingOptIn(email, optIn) {
      const at = optIn ? new Date().toISOString() : null;
      check(
        await db.from("profiles").update({ marketing_opt_in: optIn, marketing_opt_in_at: at }).eq("email", email),
      );
      check(
        await db.from("roadmaps").update({ pending_marketing_opt_in: optIn }).eq("pending_email", email).is("user_id", null),
      );
    },
    async unlockRoadmap(id, d) {
      check(
        await db
          .from("roadmaps")
          .update({
            pending_name: d.name,
            pending_linkedin: d.linkedin,
            pending_marketing_opt_in: d.marketingOptIn,
            projects_unlocked_at: new Date().toISOString(),
          })
          .eq("id", id),
      );
      check(await db.from("roadmaps").update({ pending_email: d.email }).eq("id", id).is("pending_email", null));
    },
    async listProjectIdeas(roadmapId) {
      const rows = check(
        await db.from("project_ideas").select("*").eq("roadmap_id", roadmapId).order("position"),
      ) as IdeaRow[];
      return rows.map(ideaFromRow);
    },
    async seedProjectIdeas(roadmapId, ideas) {
      const rows = ideas
        .slice(0, PLAN_SIZE)
        .map((p, i) => ({ roadmap_id: roadmapId, position: i, source: "roadmap", ...ideaFields(p) }));
      if (rows.length === 0) return;
      // Positions are unique per roadmap, so two first visits at once can't seed twice.
      check(await db.from("project_ideas").upsert(rows, { onConflict: "roadmap_id,position", ignoreDuplicates: true }));
    },
    async claimIdeasRun(roadmapId, opts) {
      const row = check(
        await db
          .from("roadmaps")
          .select("ideas_started_at, ideas_failed_at, ideas_attempts")
          .eq("id", roadmapId)
          .maybeSingle(),
      ) as Pick<RoadmapRow, "ideas_started_at" | "ideas_failed_at" | "ideas_attempts"> | null;
      if (!row) return "limit";
      const state = {
        ideasStartedAt: row.ideas_started_at,
        ideasFailedAt: row.ideas_failed_at,
        ideasAttempts: row.ideas_attempts ?? 0,
      };
      const blocked = ideasClaimBlock(state, opts);
      if (blocked) return blocked;
      // Compare-and-set on the attempt count, which only ever goes up: of two callers that read the
      // same row, only one update matches.
      const won = check(
        await db
          .from("roadmaps")
          .update({ ideas_started_at: new Date().toISOString(), ideas_failed_at: null, ideas_attempts: state.ideasAttempts + 1 })
          .eq("id", roadmapId)
          .eq("ideas_attempts", state.ideasAttempts)
          .select("id"),
      ) as { id: string }[];
      return won.length === 1 ? "claimed" : "running";
    },
    async failIdeasRun(roadmapId) {
      check(await db.from("roadmaps").update({ ideas_failed_at: new Date().toISOString() }).eq("id", roadmapId));
    },
    async swapProjectIdea(roadmapId, ideaId, idea, limit) {
      const row = check(
        await db.from("roadmaps").select("project_swaps_used, plan_confirmed_at").eq("id", roadmapId).maybeSingle(),
      ) as { project_swaps_used: number; plan_confirmed_at: string | null } | null;
      if (!row || row.plan_confirmed_at || row.project_swaps_used >= limit) return false;
      const used = row.project_swaps_used + 1;
      // Count the swap first, conditionally, so two at once can't both pass the limit.
      const won = check(
        await db
          .from("roadmaps")
          .update({ project_swaps_used: used, ...(used >= limit ? { plan_confirmed_at: new Date().toISOString() } : {}) })
          .eq("id", roadmapId)
          .eq("project_swaps_used", row.project_swaps_used)
          .select("id"),
      ) as { id: string }[];
      if (won.length !== 1) return false;
      check(
        await db
          .from("project_ideas")
          .update({ ...ideaFields(idea), source: "swap", updated_at: new Date().toISOString() })
          .eq("id", ideaId)
          .eq("roadmap_id", roadmapId),
      );
      return true;
    },
    async confirmPlan(roadmapId) {
      check(
        await db
          .from("roadmaps")
          .update({ plan_confirmed_at: new Date().toISOString() })
          .eq("id", roadmapId)
          .is("plan_confirmed_at", null),
      );
    },
    async logAICall(c) {
      check(
        await db.from("ai_call_logs").insert({
          user_id: c.userId,
          step: c.step,
          model: c.model,
          input_tokens: c.inputTokens,
          output_tokens: c.outputTokens,
          cost_usd: c.costUsd,
        }),
      );
    },
    async logEvent(name, userId, props = {}) {
      // Analytics must never break a user flow.
      const at = keptAt(name);
      const { error } = await db.from("events").insert({ name, user_id: userId, props, ...(at && { created_at: at }) });
      if (error) console.error("event log failed", error.message);
    },
    async countRecentEvents(name, ipHash, hours) {
      const res = await db
        .from("events")
        .select("id", { count: "exact", head: true })
        .eq("name", name)
        .eq("props->>ipHash", ipHash)
        .gte("created_at", since(hours));
      if (res.error) throw new Error(res.error.message);
      return res.count ?? 0;
    },
    async createLead(lead) {
      check(await db.from("leads").insert(lead));
    },
    async joinWaitlist(entry) {
      check(await db.from("waitlist").upsert(entry, { onConflict: "email,interest", ignoreDuplicates: true }));
    },
    async exportUserData(userId, email) {
      // Rows as stored. Profiles include the portfolio fields; exhbts carry both the working copy
      // (blocks) and the published one (published_blocks). Files are metadata only, never the bytes.
      // Subscriptions hold Stripe ids and status; card details never reach us. No IP hash anywhere.
      const [profile, roadmaps, exhbts, files, links, subs, saved, memberships] = await Promise.all([
        db.from("profiles").select("*").eq("id", userId).maybeSingle(),
        db.from("roadmaps").select("*").eq("user_id", userId),
        db.from("exhbts").select("*").eq("user_id", userId),
        db.from("exhbt_files").select("id, exhbt_id, bucket, path, mime, bytes, kind, sha256, created_at").eq("user_id", userId),
        db.from("curated_links").select("*").eq("user_id", userId),
        db.from("subscriptions").select("*").eq("user_id", userId),
        db.from("saved_ideas").select("*").eq("user_id", userId),
        db.from("exhbt_members").select("exhbt_id, role, added_at").eq("user_id", userId),
      ]);
      const roadmapIds = ((roadmaps.data ?? []) as { id: string }[]).map((r) => r.id);
      const exhbtIds = ((exhbts.data ?? []) as { id: string }[]).map((r) => r.id);
      const address = email ?? (profile.data as { email?: string } | null)?.email ?? null;
      const none = { data: [] };
      const [ideas, teammates, sent, received, uploads, owned] = await Promise.all([
        roadmapIds.length ? db.from("project_ideas").select("*").in("roadmap_id", roadmapIds) : none,
        exhbtIds.length ? db.from("exhbt_members").select("exhbt_id, user_id, role, added_at").in("exhbt_id", exhbtIds) : none,
        exhbtIds.length ? db.from("exhbt_invites").select(INVITE_EXPORT_COLS).in("exhbt_id", exhbtIds) : none,
        address ? db.from("exhbt_invites").select(INVITE_EXPORT_COLS).eq("email", address.toLowerCase()) : none,
        // File matches: only this person's side of each one, never who the other account is.
        db.from("duplicate_matches").select("sha256, uploader_file_id, outcome, role, created_at, answered_at, decided_at").eq("uploader_id", userId),
        db
          .from("duplicate_matches")
          .select("sha256, owner_file_id, owner_exhbt_id, outcome, created_at, decided_at")
          .eq("owner_id", userId)
          .in("outcome", ["asked", "approved", "declined"]),
      ]);
      // Referrals: only this person's side. Who they referred, and who referred them, stays out.
      const [referralsMade, referredBy, usage, ai, trial] = await Promise.all([
        db.from("referrals").select("*").eq("referrer_id", userId),
        db.from("referrals").select("status, created_at").eq("referred_id", userId).maybeSingle(),
        sbEventsOf(db, userId),
        sbAiUsageOf(db, userId),
        db.from("plan_trials").select("*").eq("user_id", userId).maybeSingle(),
      ]);
      return {
        exportedAt: new Date().toISOString(),
        profile: profile.data,
        referralsYouMade: ((referralsMade.data ?? []) as Record<string, unknown>[]).map(ownSide),
        referralOnYourAccount: referredBy.data,
        // Never an IP hash (audit P5): the hash of the connection a roadmap was built from stays out.
        roadmaps: ((roadmaps.data ?? []) as Record<string, unknown>[]).map((r) => withoutKeys(r, ["creator_ip_hash"]) ?? r),
        projectIdeas: ideas.data,
        exhbts: exhbts.data,
        files: files.data,
        curatedLinks: links.data,
        subscriptions: subs.data,
        freeTrial: trial.data,
        savedIdeas: saved.data,
        teamMemberships: memberships.data,
        teammatesOnYourExhbts: teammates.data,
        invitesYouSent: sent.data,
        invitesToYou: received.data,
        fileMatchesOnYourUploads: uploads.data,
        joinRequestsOnYourExhbts: owned.data,
        // What they did here and when, and each AI step run for them (audit P5): their own rows only, without the
        // IP hash an event may carry.
        usageEvents: usage.map((e) => ({ name: e.name, props: withoutKeys(e.props, ["ipHash"]) ?? e.props ?? {}, created_at: e.created_at })),
        aiUsage: ai,
      };
    },
    async deleteUserData(userId, email) {
      // Deleting the auth user cascades to profiles and everything owned by it: exhbts (with their
      // invites and teammates), memberships, and file matches on either side. Invites sent to this
      // address aren't owned by the account, so they go first. A teammate's own exhbt made from one
      // of theirs keeps its copied files and loses the link (team_of on delete set null).
      // Storage objects are removed first, by deleteAllFiles in lib/uploads.ts (app/api/account/delete).
      const address =
        email ?? (check(await db.from("profiles").select("email").eq("id", userId).maybeSingle()) as { email: string | null } | null)?.email;
      if (address) check(await db.from("exhbt_invites").delete().eq("email", address.toLowerCase()));
      // Referrals: one still waiting on this person's first payment goes with them. An earned or
      // credited one stays with the link to them cleared (referred_id on delete set null), so the
      // referrer keeps what they earned. So do the ones this person sent, which can no longer earn anybody anything.
      check(await db.from("referrals").delete().eq("referred_id", userId).eq("status", "pending"));
      check(await db.from("referrals").delete().eq("referrer_id", userId).eq("status", "pending"));
      // This person's usage events stay for the counts, with nothing in them that points back to them (audit Z4): the
      // keys naming an IP hash, an exhbt, a file, a roadmap or a Stripe subscription come out here (IDENTIFYING_EVENT_KEYS),
      // before the cascade clears user_id (on delete set null), after which they could not be found. AI calls keep only
      // the step, model, tokens and cost. Only events recorded under this account change: one recorded under another
      // account, or none, keeps any id it holds of this person's exhbts or roadmaps (a teammate's teammate_joined, a
      // roadmap's failures from before sign-in), and the privacy policy promises only the account's own.
      // The times a job link was opened and copied go with the link, as they do when it is deleted alone.
      check(await db.from("events").delete().eq("user_id", userId).in("name", JOB_LINK_EVENTS));
      await sbStripEventKeys(db, await sbEventsOf(db, userId), IDENTIFYING_EVENT_KEYS);
      const { error } = await db.auth.admin.deleteUser(userId);
      if (error) throw new Error(error.message);
      // An opening kept while the account was going has lost its user, as nothing else can make one do. None can come after: the user it names has gone.
      check(await db.from("events").delete().is("user_id", null).in("name", JOB_LINK_EVENTS));
    },

    async planFor(userId, once) {
      const live = db.from("subscriptions").select("plan").eq("user_id", userId).in("status", ["active", "trialing", "past_due"]);
      const sub = check(
        await (once ? live.neq("provider_subscription_id", once.subscription) : live)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ) as { plan: Plan } | null;
      if (sub?.plan) return sub.plan;
      const prof = check(
        await db.from("profiles").select("institution_id, institutions(licence_end)").eq("id", userId).maybeSingle(),
      ) as { institution_id: string | null; institutions: { licence_end: string | null } | null } | null;
      const at = once ? Date.parse(once.at) : Date.now();
      const end = prof?.institutions?.licence_end;
      if (prof?.institution_id && (!end || Date.parse(end) >= at)) return "institutional";
      if (!(await trialSwitch())) return "free";
      const trial = orNoTrials(await db.from("plan_trials").select("plan, started_at, ends_at").eq("user_id", userId).maybeSingle()) as TrialRow | null;
      return trial && trialRunning(fromTrialRow(trial), at) ? trial.plan : "free";
    },
    async trialStanding(userId) {
      const row = orNoTrials(
        await db
          .from("profiles")
          .select("institution_id, institutions(licence_end), subscriptions(status), plan_trials(plan, started_at, ends_at)")
          .eq("id", userId)
          .maybeSingle(),
      ) as
        | { institution_id: string | null; institutions: { licence_end: string | null } | null; subscriptions: { status: string }[]; plan_trials: TrialRow | TrialRow[] | null }
        | null
        | undefined;
      if (row === undefined) return null;
      const end = row?.institutions?.licence_end;
      // One for each profile, so PostgREST gives the row itself, and a list from a version that doesn't see that.
      const [trial] = [row?.plan_trials ?? []].flat();
      return {
        subscribed: Boolean(row?.subscriptions.length),
        paying: Boolean(row?.subscriptions.some((s) => LIVE_SUBSCRIPTION_STATUSES.includes(s.status))),
        licensed: Boolean(row?.institution_id) && (!end || Date.parse(end) >= Date.now()),
        trial: trial ? fromTrialRow(trial) : null,
      };
    },
    async startTrial(userId, { plan, startedAt, endsAt }) {
      // The table has one row for a person, so of two presses at once the database lets one in and refuses the other.
      const { error } = await db.from("plan_trials").insert({ user_id: userId, plan, started_at: startedAt, ends_at: endsAt });
      if (error && error.code !== "23505") return orNoTrials({ data: null, error }) ?? null;
      const row = check(await db.from("plan_trials").select("plan, started_at, ends_at").eq("user_id", userId).single()) as TrialRow;
      return { trial: fromTrialRow(row), began: !error };
    },
    async getPortfolioProfile(userId) {
      const p = await storedProfile(userId);
      if (!p.layout.hang) return forAnyone(p);
      const rows = check(
        await db.from("exhbts").select("id").eq("user_id", userId).eq("status", "published").eq("hidden_on_portfolio", false),
      ) as { id: string }[];
      return forAnyone(p, rows.map((r) => r.id));
    },
    async getOwnPortfolioProfile(userId) {
      return forOwner(await storedProfile(userId));
    },
    async lookupUsername(username) {
      const row = check(await db.from("profiles").select("id, username").eq("username", username).maybeSingle()) as
        | { id: string; username: string }
        | null;
      if (row) return { userId: row.id, username: row.username };
      const red = check(
        await db
          .from("username_redirects")
          .select("user_id, profiles(username)")
          .eq("old_username", username)
          .gt("expires_at", new Date().toISOString())
          .maybeSingle(),
      ) as { user_id: string; profiles: { username: string | null } | null } | null;
      return red?.profiles?.username ? { redirectTo: red.profiles.username } : null;
    },
    async loginEmailForUsername(username) {
      const row = check(await db.from("profiles").select("email").eq("username", username).maybeSingle()) as { email: string } | null;
      if (row?.email) return row.email;
      const red = check(
        await db
          .from("username_redirects")
          .select("user_id")
          .eq("old_username", username)
          .gt("expires_at", new Date().toISOString())
          .maybeSingle(),
      ) as { user_id: string } | null;
      if (!red) return null;
      const owner = check(await db.from("profiles").select("email").eq("id", red.user_id).maybeSingle()) as { email: string } | null;
      return owner?.email ?? null;
    },
    async claimUsername(userId, username) {
      const current = check(await db.from("profiles").select("username").eq("id", userId).maybeSingle()) as { username: string | null } | null;
      if (current?.username === username) return "ok";
      const res = await db.rpc("claim_username", { p_user: userId, p_username: username });
      if (res.error) {
        if (/taken|duplicate|unique/i.test(res.error.message)) return "taken";
        throw new Error(res.error.message);
      }
      return "ok";
    },
    async claimFirstUsername(userId, username) {
      const red = check(
        await db.from("username_redirects").select("user_id").eq("old_username", username).gt("expires_at", new Date().toISOString()).maybeSingle(),
      ) as { user_id: string } | null;
      if (red && red.user_id !== userId) return "taken";
      // `username is null` is in the update itself, so of two claims at once by one person the second changes no row; and
      // the column is unique, so of two people at once the second is refused (23505).
      const res = await db.from("profiles").update({ username }).eq("id", userId).is("username", null).select("id");
      if (res.error) {
        if (res.error.code === "23505") return "taken";
        throw new Error(res.error.message);
      }
      if (res.data.length) return "ok";
      const now = check(await db.from("profiles").select("username").eq("id", userId).maybeSingle()) as { username: string | null } | null;
      if (!now?.username) throw new Error("no profile to give a username to");
      return now.username === username ? "ok" : "has-one";
    },
    async updatePortfolioProfile(userId, f) {
      const row: Record<string, unknown> = {};
      if (f.name !== undefined) row.name = f.name;
      if (f.headline !== undefined) row.headline = f.headline;
      if (f.bio !== undefined) row.bio = f.bio;
      if (f.photoFileId !== undefined) row.photo_file_id = f.photoFileId;
      if (f.linkedin !== undefined) row.linkedin_url = f.linkedin;
      if (f.hideFromSearch !== undefined) row.hide_from_search = f.hideFromSearch;
      if (f.themeId !== undefined) row.portfolio_theme = f.themeId;
      if (f.location !== undefined) row.location = f.location;
      if (f.lookingFor !== undefined) row.looking_for = f.lookingFor;
      if (f.github !== undefined) row.github_url = f.github;
      if (f.website !== undefined) row.website_url = f.website;
      if (f.contactEmail !== undefined) row.contact_email = f.contactEmail;
      if (Object.keys(row).length) check(await db.from("profiles").update(row).eq("id", userId));
    },
    async createExhbt(userId, doc, opts) {
      const last = check(
        await db.from("exhbts").select("position").eq("user_id", userId).order("position", { ascending: false }).limit(1).maybeSingle(),
      ) as { position: number } | null;
      const row = check(
        await db
          .from("exhbts")
          .insert({
            user_id: userId,
            title: doc.title.slice(0, 80),
            blocks: await checkGraphs(mayHoldRecipes(await ownDocOnly(protectGraphs(doc), userId), undefined), null, async () => null),
            position: (last?.position ?? -1) + 1,
            team_of: opts?.teamOf ?? null,
          })
          .select("id")
          .single(),
      ) as { id: string };
      return row.id;
    },
    async getExhbt(id) {
      const row = check(await db.from("exhbts").select(EXHBT_COLS).eq("id", id).maybeSingle()) as ExhbtRow | null;
      return row ? fromExhbtRow(row) : null;
    },
    async listExhbts(userId) {
      const rows = check(
        await db.from("exhbts").select(EXHBT_COLS).eq("user_id", userId).order("position", { ascending: true }),
      ) as ExhbtRow[];
      return rows.map(fromExhbtRow);
    },
    async saveExhbtDraft(id, userId, doc, opts) {
      doc = await ownDocOnly(protectGraphs(doc), userId);
      const had = readsFirst(doc) ? await copiesOf(id, userId) : null;
      doc = await checkGraphs(mayHoldRecipes(doc, opts, had?.doc ?? null, had?.published ?? null), had?.doc, (file) => rowsIn(file, userId, id));
      const rows = check(
        await db
          .from("exhbts")
          .update({ blocks: doc, title: doc.title.slice(0, 80), updated_at: new Date().toISOString() })
          .eq("id", id)
          .eq("user_id", userId)
          .select("id"),
      ) as { id: string }[];
      if (rows.length && had && justProtected(had.doc, doc)) await sweepRows(userId, id, doc, had.published, 0);
      return rows.length > 0;
    },
    async publishExhbt(id, userId, slug, opts) {
      const cur = check(await db.from("exhbts").select("blocks, published_blocks").eq("id", id).eq("user_id", userId).maybeSingle()) as Pick<
        ExhbtRow,
        "blocks" | "published_blocks"
      > | null;
      if (!cur) return false;
      if (!opts?.unchecked && !publishable(cur.blocks)) return false;
      const now = new Date().toISOString(), live = publicDoc(cur.blocks), doc = normaliseDoc(cur.blocks);
      check(
        await db
          .from("exhbts")
          // The public copy: a graph with protected numbers keeps only its index (decision 0011).
          // publicDoc reads an old (pre-sections) doc as sections first (decision 0015).
          .update({ published_blocks: live, status: "published", public_slug: slug, confirmed_at: now, published_at: now })
          .eq("id", id)
          .eq("user_id", userId),
      );
      if (opts?.graphs || graphsOn() || holdsRecipe(doc) || (cur.published_blocks && holdsRecipe(normaliseDoc(cur.published_blocks)))) await sweepRows(userId, id, doc, live, holdsProtected(doc) ? 0 : ROWS_SPARE);
      return true;
    },
    async unpublishExhbt(id, userId) {
      const rows = check(
        await db.from("exhbts").update({ status: "draft" }).eq("id", id).eq("user_id", userId).select("id"),
      ) as { id: string }[];
      return rows.length > 0;
    },
    async reorderExhbts(userId, ids) {
      await Promise.all(ids.map((id, position) => db.from("exhbts").update({ position }).eq("id", id).eq("user_id", userId)));
    },
    async savePortfolioLayout(userId, c) {
      check(await db.from("profiles").update({ portfolio_layout: marked(c.layout), ...(c.featuredExhbtId === undefined ? {} : { featured_exhbt_id: c.featuredExhbtId }) }).eq("id", userId));
      // Unhide whatever is not in the list, then hide what is (never everything at once, so a reader never sees a gap).
      const unhide = db.from("exhbts").update({ hidden_on_portfolio: false }).eq("user_id", userId).eq("hidden_on_portfolio", true);
      check(c.hiddenIds.length ? await unhide.not("id", "in", `(${c.hiddenIds.join(",")})`) : await unhide);
      if (c.hiddenIds.length) check(await db.from("exhbts").update({ hidden_on_portfolio: true }).eq("user_id", userId).in("id", c.hiddenIds));
      await Promise.all((c.order ?? []).map((id, position) => db.from("exhbts").update({ position }).eq("id", id).eq("user_id", userId)));
    },
    async answerRefresh(userId, next) {
      let had: RefreshNote | undefined;
      // Written only over what was just read, so a save that lands in between is never lost to an answer. Then it is read again.
      for (let tries = 0; tries < 3; tries++) {
        const row = check(await db.from("profiles").select("portfolio_layout, portfolio_theme").eq("id", userId).maybeSingle()) as Pick<ProfileRow, "portfolio_layout" | "portfolio_theme"> | null;
        if (!row) return undefined;
        const { layout, mark, note } = answering(row.portfolio_layout);
        had = note;
        const after = next({ note, look: row.portfolio_theme });
        const both = withRefresh(layout, after);
        if (both === layout) return had;
        const mine = db.from("profiles").update({ portfolio_layout: marked(both) }).eq("id", userId);
        // The mark goes in the request's address, and nothing of the page does. One nobody has written since there were marks has none.
        const written = check(await (mark === undefined ? mine.is(MARK_AT, null) : mine.eq(MARK_AT, mark)).select("id")) as { id: string }[];
        if (written.length > 0) return after;
      }
      return had;
    },
    async deleteExhbt(id, userId) {
      const rows = check(await db.from("exhbts").delete().eq("id", id).eq("user_id", userId).select("id")) as { id: string }[];
      return rows.length > 0;
    },
    async ownedFileIds(userId, ids) {
      return ownedIds(userId, ids);
    },
    async getFile(id) {
      const r = check(await db.from("exhbt_files").select(FILE_COLS).eq("id", id).maybeSingle()) as FileRow | null;
      return r ? fromFileRow(r) : null;
    },

    /* billing */
    async upsertSubscription(sub) {
      const row = {
        user_id: sub.userId,
        plan: sub.plan,
        status: sub.status,
        provider_customer_id: sub.customerId,
        provider_subscription_id: sub.subscriptionId,
        renews_at: sub.renewsAt,
        ...(sub.lastEventAt ? { last_event_at: sub.lastEventAt } : {}),
      };
      if (!sub.lastEventAt) {
        check(await db.from("subscriptions").upsert(row, { onConflict: "provider_subscription_id" }));
        return true;
      }
      // Out-of-order events: update only when this event is as new as the stored one or newer.
      // One conditional update, so two deliveries racing can't let the older one win. A cancelled subscription is over for
      // good at Stripe (coming back makes a new one), so no event changes its row again, whatever its time says.
      const newer = async () =>
        (
          check(
            await db
              .from("subscriptions")
              .update(row)
              .eq("provider_subscription_id", sub.subscriptionId)
              .neq("status", "canceled")
              .or(`last_event_at.is.null,last_event_at.lte."${sub.lastEventAt}"`)
              .select("id"),
          ) as { id: string }[]
        ).length > 0;
      if (await newer()) return true;
      const exists = check(
        await db.from("subscriptions").select("id").eq("provider_subscription_id", sub.subscriptionId).maybeSingle(),
      ) as { id: string } | null;
      if (exists) return false; // a newer event has already been applied, or it is cancelled
      const ins = await db.from("subscriptions").insert(row);
      if (!ins.error) return true;
      // Another delivery inserted the row first: compare against it.
      if (ins.error.code === "23505") return newer();
      // The account is gone (23503: no profile for user_id). Deleting an account cancels its plan in Stripe first, and
      // its subscription rows go with it, so Stripe's later event saying that plan ended has nothing to update. A live
      // status says so by its code (accountGone), and the webhook ends that plan: it is still charging.
      if (ins.error.code === "23503" && !LIVE_SUBSCRIPTION_STATUSES.includes(sub.status)) return false;
      throw fault(ins.error);
    },
    async getSubscription(userId) {
      const rows = check(
        await db
          .from("subscriptions")
          .select("user_id, plan, status, provider_customer_id, provider_subscription_id, renews_at")
          .eq("user_id", userId)
          .order("created_at", { ascending: false }),
      ) as {
        user_id: string;
        plan: Plan;
        status: string;
        provider_customer_id: string | null;
        provider_subscription_id: string | null;
        renews_at: string | null;
      }[];
      const r = rows.find((x) => LIVE_SUBSCRIPTION_STATUSES.includes(x.status)) ?? rows[0];
      if (!r?.provider_subscription_id) return null;
      return {
        userId: r.user_id,
        plan: r.plan,
        status: r.status,
        customerId: r.provider_customer_id,
        subscriptionId: r.provider_subscription_id,
        renewsAt: r.renews_at,
      };
    },
    async listSubscriptions(userId) {
      const rows = check(
        await db
          .from("subscriptions")
          .select("user_id, plan, status, provider_customer_id, provider_subscription_id, renews_at")
          .eq("user_id", userId)
          .not("provider_subscription_id", "is", null)
          .order("created_at", { ascending: false }),
      ) as { user_id: string; plan: Plan; status: string; provider_customer_id: string | null; provider_subscription_id: string; renews_at: string | null }[];
      return rows.map((r) => ({
        userId: r.user_id,
        plan: r.plan,
        status: r.status,
        customerId: r.provider_customer_id,
        subscriptionId: r.provider_subscription_id,
        renewsAt: r.renews_at,
      }));
    },
    async subscriptionsRenewing(from, before) {
      const rows = check(
        await db
          .from("subscriptions")
          .select("user_id, plan, status, provider_customer_id, provider_subscription_id, renews_at")
          .in("status", LIVE_SUBSCRIPTION_STATUSES)
          .not("provider_subscription_id", "is", null)
          .gte("renews_at", from)
          .lt("renews_at", before)
          .order("renews_at")
          .limit(1000),
      ) as { user_id: string; plan: Plan; status: string; provider_customer_id: string | null; provider_subscription_id: string; renews_at: string }[];
      return rows
        .filter((r) => r.provider_subscription_id.startsWith("sub_"))
        .map((r) => ({ userId: r.user_id, plan: r.plan, status: r.status, customerId: r.provider_customer_id, subscriptionId: r.provider_subscription_id, renewsAt: r.renews_at }));
    },
    /* uploads and drafts */
    async countRecentEventsForUser(name, userId, hours) {
      const res = await db
        .from("events")
        .select("id", { count: "exact", head: true })
        .eq("name", name)
        .eq("user_id", userId)
        .gte("created_at", since(hours));
      if (res.error) throw new Error(res.error.message);
      return res.count ?? 0;
    },
    async returnEvent(name, userId, claim) {
      // As logEvent: it must never break a user flow.
      const named = db.from("events").delete().eq("name", name).eq("props->>claim", claim);
      const { error } = await (userId === null ? named.is("user_id", null) : named.eq("user_id", userId));
      if (error) console.error("event return failed", error.message);
    },
    async recentEventTimes(name, userId, hours) {
      const rows = check(
        await db.from("events").select("created_at").eq("name", name).eq("user_id", userId).gte("created_at", since(hours)).order("created_at"),
      ) as { created_at: string }[];
      return rows.map((r) => r.created_at);
    },
    async latestEventWith(name, userId, prop, value) {
      const row = check(
        await db
          .from("events")
          .select("props, created_at")
          .eq("name", name)
          .eq("user_id", userId)
          .eq(`props->>${prop}`, value)
          .order("id", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ) as { props: Record<string, unknown> | null; created_at: string } | null;
      return row ? { props: row.props ?? {}, at: row.created_at } : null;
    },
    async eventsNamed(names, userId) {
      const rows: { id: number; name: EventName; props: Record<string, unknown> | null; created_at: string }[] = [];
      // PostgREST returns 1000 rows at most.
      for (let after = 0; ; after = rows.at(-1)!.id) {
        const page = check(
          await db.from("events").select("id, name, props, created_at").eq("user_id", userId).in("name", [...names]).gt("id", after).order("id").limit(1000),
        ) as typeof rows;
        rows.push(...page);
        if (page.length < 1000) return rows.map((r) => ({ name: r.name, props: r.props ?? {}, at: r.created_at }));
      }
    },
    async clearOldEvents(names, hours) {
      check(await db.from("events").delete().in("name", [...names]).lt("created_at", since(hours)));
    },
    async claimEventOnce(name, userId, props = {}, per) {
      // "Only row wins", and a caller that backs off looks again (lib/claim-once.ts). Each try writes a row with the same
      // claim token; the rows of tries that lost are removed, so the token names the one row kept.
      const claim = crypto.randomUUID();
      const won = await claimOnce({
        add: async () => {
          const mine = await db.from("events").insert({ name, user_id: userId, props: { ...props, claim } }).select("id").single();
          // A unique index on (user_id, name) for this event, if the database gets one, answers 23505 to the loser.
          if (mine.error || !mine.data) {
            if (mine.error?.code !== "23505") console.error("event claim failed", mine.error?.message);
            return null;
          }
          return (mine.data as { id: number }).id;
        },
        ids: async (limit) => {
          let same = db.from("events").select("id").eq("name", name).eq("user_id", userId);
          if (per !== undefined) same = same.eq(`props->>${per}`, String(props[per]));
          const rows = await same.limit(limit);
          if (rows.error || !rows.data) {
            console.error("event claim check failed", rows.error?.message);
            return null;
          }
          return (rows.data as { id: number }[]).map((r) => r.id);
        },
        remove: async (id) => {
          const { error } = await db.from("events").delete().eq("id", id);
          if (error) console.error("event claim release failed", error.message);
        },
        pause: () => new Promise<void>((done) => setTimeout(done, 50 + Math.random() * 200)),
      });
      return won ? claim : null;
    },
    async createFile(f) {
      check(
        await db.from("exhbt_files").insert({
          id: f.id,
          user_id: f.userId,
          exhbt_id: f.exhbtId ?? null,
          bucket: f.bucket,
          path: f.path,
          mime: f.mime,
          bytes: f.bytes,
          kind: f.kind,
          sha256: f.sha256 ?? null,
        }),
      );
    },
    async storageBytesUsed(userId) {
      const rows = check(await db.from("exhbt_files").select("bytes").eq("user_id", userId)) as { bytes: number }[];
      return rows.reduce((n, r) => n + r.bytes, 0);
    },
    async putGraphRows(userId, exhbtId, rows) {
      const copies = await copiesOf(exhbtId, userId);
      if (!copies) throw new Error("No such project.");
      const { file, bytes } = newRowsFile(userId, rows);
      // The record first, so the storage total counts it at once, as an upload's is.
      await this.createFile({ ...file, exhbtId });
      const { error } = await db.storage.from(file.bucket).upload(file.path, bytes, { contentType: file.mime });
      if (error) {
        await this.deleteFile(file.id, userId);
        throw new Error(`storage upload failed: ${error.message}`);
      }
      await sweepRows(userId, exhbtId, copies.doc, copies.published, ROWS_SPARE);
      return file.id;
    },
    async getGraphRows(fileId, userId, exhbtId) {
      return rowsIn(fileId, userId, exhbtId);
    },
    async attachFiles(userId, exhbtId, fileIds) {
      if (!fileIds.length) return 0;
      const rows = check(
        await db
          .from("exhbt_files")
          .update({ exhbt_id: exhbtId })
          .in("id", fileIds)
          .eq("user_id", userId)
          .is("exhbt_id", null)
          .select("id"),
      ) as { id: string }[];
      return rows.length;
    },
    async deleteFile(id, userId) {
      const r = check(await db.from("exhbt_files").delete().eq("id", id).eq("user_id", userId).select(FILE_COLS).maybeSingle()) as FileRow | null;
      return r ? fromFileRow(r) : null;
    },

    /* billing polish */
    async listFiles(userId, exhbtId) {
      let q = db.from("exhbt_files").select(FILE_COLS).eq("user_id", userId);
      if (exhbtId) q = q.eq("exhbt_id", exhbtId);
      return (check(await q.order("created_at", { ascending: true })) as FileRow[]).map(fromFileRow);
    },

    /* draft tools */
    async countEventsForExhbt(name, userId, exhbtId) {
      const res = await db
        .from("events")
        .select("id", { count: "exact", head: true })
        .eq("name", name)
        .eq("user_id", userId)
        .eq("props->>exhbtId", exhbtId);
      if (res.error) throw new Error(res.error.message);
      return res.count ?? 0;
    },

    /* job links */
    async createJobLink(l) {
      const row = check(
        await db
          .from("curated_links")
          .insert({ user_id: l.userId, ...jobLinkColumns(l) })
          .select("id")
          .single(),
      ) as { id: string };
      return row.id;
    },
    async listJobLinks(userId) {
      const rows = check(
        await db.from("curated_links").select(JOB_LINK_COLS).eq("user_id", userId).order("created_at", { ascending: false }),
      ) as JobLinkRow[];
      return rows.map(fromJobLinkRow);
    },
    async getJobLink(id) {
      const row = check(await db.from("curated_links").select(JOB_LINK_COLS).eq("id", id).maybeSingle()) as JobLinkRow | null;
      return row ? fromJobLinkRow(row) : null;
    },
    async getJobLinkBySlug(userId, slug) {
      const row = check(
        await db.from("curated_links").select(JOB_LINK_COLS).eq("user_id", userId).eq("collection_slug", slug).maybeSingle(),
      ) as JobLinkRow | null;
      return row ? fromJobLinkRow(row) : null;
    },
    async updateJobLink(id, userId, changes) {
      const cur = check(
        await db.from("curated_links").select(JOB_LINK_COLS).eq("id", id).eq("user_id", userId).maybeSingle(),
      ) as JobLinkRow | null;
      if (!cur) return false;
      // The row's reasons come along (JobLinkChanges has none), so a pick these changes take out keeps its reason in `ranking`.
      const was = fromJobLinkRow(cur);
      const next = { ...was, ...Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined)), kept: keptAfter(was, changes.picks ?? was.picks) };
      const rows = check(
        await db.from("curated_links").update(jobLinkColumns(next)).eq("id", id).eq("user_id", userId).select("id"),
      ) as { id: string }[];
      return rows.length > 0;
    },
    async deleteJobLink(id, userId) {
      // Its times first: if they can't be deleted, nothing is, and pressing Delete again does both.
      check(await db.from("events").delete().eq("user_id", userId).in("name", JOB_LINK_EVENTS).eq("props->>linkId", id));
      const rows = check(await db.from("curated_links").delete().eq("id", id).eq("user_id", userId).select("id")) as { id: string }[];
      // And again, for an opening kept while the link was going. One kept later still is taken back where it is kept (lib/opened/server.ts).
      check(await db.from("events").delete().eq("user_id", userId).in("name", JOB_LINK_EVENTS).eq("props->>linkId", id));
      return rows.length > 0;
    },
    async countActiveJobLinks(userId) {
      const res = await db.from("curated_links").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "live");
      if (res.error) throw new Error(res.error.message);
      return res.count ?? 0;
    },
    async incrementJobLinkViews(id) {
      // Atomic in the database (20261116000000_job_links.sql). A failed count never breaks the page.
      const { error } = await db.rpc("increment_job_link_views", { link_id: id });
      if (error) console.error("job link view count failed", error.message);
    },

    /* saved ideas */
    async listRoadmapsFor(userId) {
      const rows = check(
        await db.from("roadmaps").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
      ) as RoadmapRow[];
      return rows.map(fromRow);
    },
    async saveIdea(userId, { roadmapId, targetRole, idea }) {
      const count = await db.from("saved_ideas").select("id", { count: "exact", head: true }).eq("user_id", userId);
      if (count.error) throw new Error(count.error.message);
      if ((count.count ?? 0) >= SAVED_IDEAS_CAP) return "full";
      // Unique on (user, roadmap, title): a double click saves once.
      const row = {
        user_id: userId,
        roadmap_id: roadmapId,
        target_role: targetRole.slice(0, 300),
        ...ideaFields(idea),
      };
      const res = check(
        await db
          .from("saved_ideas")
          .upsert(row, { onConflict: "user_id,roadmap_id,title", ignoreDuplicates: true })
          .select("id"),
      ) as { id: string }[];
      return res.length === 1 ? "saved" : "already";
    },
    async listSavedIdeas(userId) {
      const rows = check(
        await db.from("saved_ideas").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
      ) as SavedIdeaRow[];
      return rows.map(savedFromRow);
    },
    async getSavedIdea(id, userId) {
      const row = check(
        await db.from("saved_ideas").select("*").eq("id", id).eq("user_id", userId).maybeSingle(),
      ) as SavedIdeaRow | null;
      return row ? savedFromRow(row) : null;
    },
    async savedTitlesForRoadmap(userId, roadmapId) {
      const rows = check(
        await db.from("saved_ideas").select("title").eq("user_id", userId).eq("roadmap_id", roadmapId),
      ) as { title: string }[];
      return rows.map((r) => r.title);
    },
    async removeSavedIdea(id, userId) {
      const rows = check(
        await db.from("saved_ideas").delete().eq("id", id).eq("user_id", userId).select("id"),
      ) as { id: string }[];
      return rows.length === 1;
    },

    /* teammates */
    async emailFor(userId) {
      const row = check(await db.from("profiles").select("email").eq("id", userId).maybeSingle()) as { email: string | null } | null;
      return row?.email ?? null;
    },
    async listMembers(exhbtId) {
      const rows = check(
        await db.from("exhbt_members").select(MEMBER_COLS).eq("exhbt_id", exhbtId).order("added_at", { ascending: true }),
      ) as MemberRow[];
      return rows.map(fromMemberRow);
    },
    async listMembershipsFor(userId) {
      const rows = check(
        await db.from("exhbt_members").select(MEMBER_COLS).eq("user_id", userId).order("added_at", { ascending: true }),
      ) as MemberRow[];
      return rows.map(fromMemberRow);
    },
    async addMember(m) {
      const rows = check(
        await db
          .from("exhbt_members")
          .upsert({ exhbt_id: m.exhbtId, user_id: m.userId, role: m.role.slice(0, 40) }, { onConflict: "exhbt_id,user_id", ignoreDuplicates: true })
          .select("exhbt_id"),
      ) as { exhbt_id: string }[];
      return rows.length === 1 ? "added" : "already";
    },
    async removeMember(exhbtId, userId) {
      const rows = check(
        await db.from("exhbt_members").delete().eq("exhbt_id", exhbtId).eq("user_id", userId).select("exhbt_id"),
      ) as { exhbt_id: string }[];
      if (!rows.length) return false;
      check(await db.from("exhbts").update({ team_of: null }).eq("team_of", exhbtId).eq("user_id", userId));
      return true;
    },
    async listTeamVersions(rootId) {
      const rows = check(
        await db.from("exhbts").select(EXHBT_COLS).eq("team_of", rootId).order("created_at", { ascending: true }),
      ) as ExhbtRow[];
      return rows.map(fromExhbtRow);
    },
    async createInvite(i) {
      check(
        await db.from("exhbt_invites").insert({
          id: i.id,
          exhbt_id: i.exhbtId,
          email: i.email.toLowerCase(),
          role: i.role.slice(0, 40),
          token_hash: i.tokenHash,
          expires_at: i.expiresAt,
        }),
      );
    },
    async getInvite(id) {
      const row = check(await db.from("exhbt_invites").select(INVITE_COLS).eq("id", id).maybeSingle()) as InviteRow | null;
      return row ? fromInviteRow(row) : null;
    },
    async listInvites(exhbtId) {
      const rows = check(
        await db
          .from("exhbt_invites")
          .select(INVITE_COLS)
          .eq("exhbt_id", exhbtId)
          .is("accepted_at", null)
          .is("cancelled_at", null)
          .order("created_at", { ascending: false }),
      ) as InviteRow[];
      return rows.map(fromInviteRow);
    },
    async renewInvite(id, exhbtId, tokenHash, expiresAt) {
      const rows = check(
        await db
          .from("exhbt_invites")
          .update({ token_hash: tokenHash, expires_at: expiresAt })
          .eq("id", id)
          .eq("exhbt_id", exhbtId)
          .is("accepted_at", null)
          .is("cancelled_at", null)
          .select("id"),
      ) as { id: string }[];
      return rows.length === 1;
    },
    async cancelInvite(id, exhbtId) {
      const rows = check(
        await db
          .from("exhbt_invites")
          .update({ cancelled_at: new Date().toISOString() })
          .eq("id", id)
          .eq("exhbt_id", exhbtId)
          .is("accepted_at", null)
          .is("cancelled_at", null)
          .select("id"),
      ) as { id: string }[];
      return rows.length === 1;
    },
    async markInviteAccepted(id) {
      const rows = check(
        await db
          .from("exhbt_invites")
          .update({ accepted_at: new Date().toISOString() })
          .eq("id", id)
          .is("accepted_at", null)
          .is("cancelled_at", null)
          .select("id"),
      ) as { id: string }[];
      return rows.length === 1;
    },

    /* private duplicate matching */
    async setFileHash(fileId, userId, sha256) {
      check(await db.from("exhbt_files").update({ sha256 }).eq("id", fileId).eq("user_id", userId));
    },
    async findFilesByHash(sha256, exceptUserId) {
      const rows = check(
        await db
          .from("exhbt_files")
          .select(`${FILE_COLS}, exhbt_id, created_at`)
          .eq("sha256", sha256)
          .neq("user_id", exceptUserId)
          .not("exhbt_id", "is", null)
          .order("created_at", { ascending: true })
          .limit(20),
      ) as (FileRow & { exhbt_id: string; created_at: string })[];
      return rows.map((r) => ({ file: fromFileRow(r), exhbtId: r.exhbt_id, createdAt: r.created_at }));
    },
    async createDuplicateMatch(m) {
      const row = check(
        await db
          .from("duplicate_matches")
          .insert({
            sha256: m.sha256,
            uploader_id: m.uploaderId,
            uploader_file_id: m.uploaderFileId,
            owner_id: m.ownerId,
            owner_file_id: m.ownerFileId,
            owner_exhbt_id: m.ownerExhbtId,
            outcome: m.outcome,
          })
          .select("id")
          .single(),
      ) as { id: string };
      return row.id;
    },
    async getDuplicateMatch(id) {
      const row = check(await db.from("duplicate_matches").select("*").eq("id", id).maybeSingle()) as MatchRow | null;
      return row ? fromMatchRow(row) : null;
    },
    async latestDuplicateMatch(uploaderId, ownerExhbtId) {
      const row = check(
        await db
          .from("duplicate_matches")
          .select("*")
          .eq("uploader_id", uploaderId)
          .eq("owner_exhbt_id", ownerExhbtId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ) as MatchRow | null;
      return row ? fromMatchRow(row) : null;
    },
    async updateDuplicateMatch(id, from, to, role) {
      const now = new Date().toISOString();
      const rows = check(
        await db
          .from("duplicate_matches")
          .update({
            outcome: to,
            ...(to === "asked" || to === "mine" ? { answered_at: now } : { decided_at: now }),
            ...(role !== undefined ? { role: role ? role.slice(0, 40) : null } : {}),
          })
          .eq("id", id)
          .eq("outcome", from)
          .select("id"),
      ) as { id: string }[];
      return rows.length === 1;
    },
    async listJoinRequests(ownerId, exhbtId) {
      let q = db.from("duplicate_matches").select("*").eq("owner_id", ownerId).eq("outcome", "asked");
      if (exhbtId) q = q.eq("owner_exhbt_id", exhbtId);
      return (check(await q.order("answered_at", { ascending: true })) as MatchRow[]).map(fromMatchRow);
    },

    /* affiliates */
    async getAffiliate(userId) {
      const r = check(await db.from("profiles").select(AFFILIATE_COLS).eq("id", userId).maybeSingle()) as AffiliateRow | null;
      return r?.affiliate_name ? fromAffiliateRow(r) : null;
    },
    async findAffiliate(name) {
      const r = check(await db.from("profiles").select(AFFILIATE_COLS).eq("affiliate_name", name).maybeSingle()) as AffiliateRow | null;
      return r ? fromAffiliateRow(r) : null;
    },
    async listAffiliates() {
      const rows = await everyRow<AffiliateRow & { email: string; name: string | null }>((a, b) =>
        db.from("profiles").select(`${AFFILIATE_COLS}, email, name`).gte("affiliate_name", "").order("id").range(a, b),
      );
      return rows.map((r) => ({ ...fromAffiliateRow(r), email: r.email, person: r.name }));
    },
    async joinAffiliates(userId, name, terms) {
      const res = await db.from("profiles").update({ affiliate_name: name, affiliate_terms: terms, affiliate_at: new Date().toISOString() }).eq("id", userId).is("affiliate_name", null).select("id");
      if (res.error?.code === "23505") return "taken";
      return (check(res) as { id: string }[]).length ? "ok" : "in";
    },
    async closeAffiliate(userId, how) {
      check(await db.from("profiles").update({ affiliate_closed_at: how && new Date().toISOString(), affiliate_paused: how === "paused" }).eq("id", userId));
    },
    async getReferral(referredId) {
      const r = check(await db.from("referrals").select(REFERRAL_COLS).eq("referred_id", referredId).maybeSingle()) as ReferralRow | null;
      return r ? fromReferralRow(r) : null;
    },
    async setReferrer(referredId, referrerId) {
      if (referrerId === referredId) return false;
      if (referrerId === null) {
        check(await db.from("referrals").delete().eq("referred_id", referredId).eq("status", "pending"));
        return !(await this.getReferral(referredId));
      }
      const res = await db.from("referrals").insert({ referrer_id: referrerId, referred_id: referredId, status: "pending" });
      if (!res.error) return true;
      if (res.error.code !== "23505") throw fault(res.error);
      const rows = check(await db.from("referrals").update({ referrer_id: referrerId }).eq("referred_id", referredId).eq("status", "pending").select("id")) as { id: string }[];
      return rows.length > 0;
    },
    async earnReferral(referredId, { at, customerId, pence, reward, plan }) {
      // One conditional update: only a pending row moves, so two deliveries change it once.
      const rows = check(
        await db.from("referrals").update({ status: "earned", earned_at: at, customer_id: customerId, pence, reward, plan }).eq("referred_id", referredId).eq("status", "pending").select("id"),
      ) as { id: string }[];
      return rows.length > 0;
    },
    async listReferrals(referrerId) {
      const rows = await everyRow<ReferralRow>((a, b) => {
        const all = db.from("referrals").select(REFERRAL_COLS);
        return (referrerId ? all.eq("referrer_id", referrerId) : all).order("created_at").order("id").range(a, b);
      });
      return rows.map(fromReferralRow);
    },
    async voidReferral(id, why) {
      check(await db.from("referrals").update({ voided_at: new Date().toISOString(), void_why: why }).eq("id", id).is("voided_at", null));
    },
    async payAffiliates(by, rows) {
      const { error } = await db.rpc("pay_affiliates", { p_by: by, p_rows: rows });
      if (!error) return true;
      // Two presses at the same moment can also end with Postgres stopping one of them (40P01), which changed nothing either.
      if (error.message === "already paid" || error.code === "40P01") return false;
      throw fault(error);
    },
    async unpayAffiliate(ref) {
      const { error } = await db.rpc("unpay_affiliate", { p_ref: ref });
      if (!error) return true;
      if (error.message === "cannot undo" || error.code === "40P01") return false;
      throw fault(error);
    },

    /* admin */
    isAdmin: (userId) => sbIsAdmin(db, userId),
    async adminRows(actorId, table, since) {
      if (!(await sbIsAdmin(db, actorId))) throw new Error("forbidden");
      return sbAdminRows(db, table, since);
    },
    async adminAccounts(actorId, opts) {
      if (!(await sbIsAdmin(db, actorId))) throw new Error("forbidden");
      return sbAdminAccounts(db, opts, LIVE_SUBSCRIPTION_STATUSES);
    },
    async adminPublishNumbers(actorId) {
      if (!(await sbIsAdmin(db, actorId))) throw new Error("forbidden");
      return sbPublishNumbers(db);
    },
    async adminAccount(actorId, userId) {
      if (!(await sbIsAdmin(db, actorId))) throw new Error("forbidden");
      return sbAdminAccount(db, userId, LIVE_SUBSCRIPTION_STATUSES);
    },
  };
}

const AFFILIATE_COLS = "id, affiliate_name, affiliate_at, affiliate_terms, affiliate_closed_at, affiliate_paused";
type AffiliateRow = { id: string; affiliate_name: string; affiliate_at: string; affiliate_terms: string; affiliate_closed_at: string | null; affiliate_paused: boolean };
const fromAffiliateRow = (r: AffiliateRow): Affiliate => ({
  userId: r.id,
  name: r.affiliate_name,
  joinedAt: r.affiliate_at,
  terms: r.affiliate_terms,
  closedAt: r.affiliate_closed_at,
  paused: r.affiliate_paused,
});

const REFERRAL_COLS =
  "id, referrer_id, referred_id, status, created_at, earned_at, credited_at, paid_by, credit_ref, customer_id, pence, reward, plan, voided_at, void_why, taken_off";
type ReferralRow = {
  id: string;
  referrer_id: string | null;
  referred_id: string | null;
  status: Referral["status"];
  created_at: string;
  earned_at: string | null;
  credited_at: string | null;
  paid_by: string | null;
  credit_ref: string | null;
  customer_id: string | null;
  pence: number | null;
  reward: number | null;
  plan: Referral["plan"];
  voided_at: string | null;
  void_why: Referral["voidWhy"];
  taken_off: string | null;
};
const fromReferralRow = (r: ReferralRow): Referral => ({
  id: r.id,
  referrerId: r.referrer_id,
  referredId: r.referred_id,
  status: r.status,
  createdAt: r.created_at,
  earnedAt: r.earned_at,
  creditedAt: r.credited_at,
  paidBy: r.paid_by,
  creditRef: r.credit_ref,
  customerId: r.customer_id,
  pence: r.pence,
  reward: r.reward,
  plan: r.plan,
  voidedAt: r.voided_at,
  voidWhy: r.void_why,
  takenOff: r.taken_off,
});

/** What the export has of the students somebody sent: their own side of each, and never who. Asked for as *, so no new column is named before the database has it. */
const SALE_KEYS = ["status", "created_at", "earned_at", "credited_at", "credit_ref", "reward", "voided_at", "void_why", "taken_off"];
const ownSide = (r: Record<string, unknown>) => Object.fromEntries(SALE_KEYS.filter((k) => k in r).map((k) => [k, r[k]]));

/** Every row of a table, a page at a time: PostgREST hands over 1000 at most. */
async function everyRow<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const got = check(await page(rows.length, rows.length + 999)) as T[];
    rows.push(...got);
    if (got.length < 1000) return rows;
  }
}

const FILE_COLS = "id, user_id, bucket, path, mime, bytes, kind, sha256";
type FileRow = {
  id: string;
  user_id: string;
  bucket: StoredFile["bucket"];
  path: string;
  mime: string;
  bytes: number;
  kind: StoredFile["kind"];
  sha256: string | null;
};
const fromFileRow = (r: FileRow): StoredFile => ({
  id: r.id,
  userId: r.user_id,
  bucket: r.bucket,
  path: r.path,
  mime: r.mime,
  bytes: r.bytes,
  kind: r.kind,
  sha256: r.sha256 ?? null,
});

const MEMBER_COLS = "exhbt_id, user_id, role, added_at";
type MemberRow = { exhbt_id: string; user_id: string; role: string | null; added_at: string };
const fromMemberRow = (r: MemberRow): TeamMember => ({ exhbtId: r.exhbt_id, userId: r.user_id, role: r.role ?? "", addedAt: r.added_at });

const INVITE_COLS = "id, exhbt_id, email, role, token_hash, created_at, expires_at, accepted_at, cancelled_at";
/** What the account export shows of an invite: everything but the token's hash. */
const INVITE_EXPORT_COLS = "id, exhbt_id, email, role, created_at, expires_at, accepted_at, cancelled_at";
type InviteRow = {
  id: string;
  exhbt_id: string;
  email: string;
  role: string | null;
  token_hash: string;
  created_at: string;
  expires_at: string;
  accepted_at: string | null;
  cancelled_at: string | null;
};
const fromInviteRow = (r: InviteRow): TeamInvite => ({
  id: r.id,
  exhbtId: r.exhbt_id,
  email: r.email,
  role: r.role ?? "",
  tokenHash: r.token_hash,
  createdAt: r.created_at,
  expiresAt: r.expires_at,
  acceptedAt: r.accepted_at,
  cancelledAt: r.cancelled_at,
});

type MatchRow = {
  id: string;
  sha256: string;
  uploader_id: string;
  uploader_file_id: string | null;
  owner_id: string;
  owner_file_id: string | null;
  owner_exhbt_id: string | null;
  outcome: DuplicateOutcome;
  role: string | null;
  created_at: string;
  answered_at: string | null;
  decided_at: string | null;
};
const fromMatchRow = (r: MatchRow): DuplicateMatch => ({
  id: r.id,
  sha256: r.sha256,
  uploaderId: r.uploader_id,
  uploaderFileId: r.uploader_file_id,
  ownerId: r.owner_id,
  ownerFileId: r.owner_file_id,
  ownerExhbtId: r.owner_exhbt_id,
  outcome: r.outcome,
  role: r.role,
  createdAt: r.created_at,
  answeredAt: r.answered_at,
  decidedAt: r.decided_at,
});

type JobLinkRow = {
  id: string;
  user_id: string;
  company: string | null;
  role_title: string | null;
  collection_slug: string | null;
  slug_style: "clean" | "suffix";
  intro: string | null;
  exhbt_ids: string[] | null;
  ranking: unknown[] | null;
  job_listing_text: string | null;
  job_listing_url: string | null;
  status: "live" | "off";
  view_count: number | null;
  created_at: string;
};
const JOB_LINK_COLS =
  "id, user_id, company, role_title, collection_slug, slug_style, intro, exhbt_ids, ranking, job_listing_text, job_listing_url, status, view_count, created_at";

const fromJobLinkRow = (r: JobLinkRow): JobLink => {
  // `ranking` holds the picks with their reasons, then what is kept for exhbts taken out (rankingOf). exhbt_ids holds
  // the picks alone, in the same order, for the database's own check on how many a link shows. A row written before the
  // reasons were kept has only the picks in `ranking`, so its reasons are its picks' own.
  return {
    id: r.id,
    userId: r.user_id,
    company: r.company ?? "",
    roleTitle: r.role_title ?? "",
    slug: r.collection_slug ?? r.id,
    slugStyle: r.slug_style === "clean" ? "clean" : "suffix",
    intro: r.intro ?? "",
    ...linkOfRanking(r.exhbt_ids ?? [], r.ranking),
    reasons: reasonsOfRanking(r.ranking),
    listingText: r.job_listing_text,
    listingUrl: r.job_listing_url,
    status: r.status === "off" ? "off" : "live",
    viewCount: r.view_count ?? 0,
    createdAt: r.created_at,
  };
};

/**
 * A job link's fields as curated_links columns (everything but user_id). `reasons` are the link's as they were before
 * this write (updateJobLink reads them from the row), so a pick taken out keeps its reason in `ranking`; a new link has
 * none but its picks' own.
 */
function jobLinkColumns(l: Omit<NewJobLink, "userId"> & Partial<Pick<JobLink, "status" | "reasons" | "kept">>) {
  return {
    name: `${l.company} · ${l.roleTitle}`.slice(0, 250),
    company: l.company.slice(0, 120),
    role_title: l.roleTitle.slice(0, 120),
    collection_slug: l.slug,
    slug_style: l.slugStyle,
    intro: l.intro.slice(0, 400),
    exhbt_ids: l.picks.map((p) => p.exhbtId),
    ranking: rankingOf(l.picks, l.reasons ?? {}, l),
    job_listing_text: l.listingText,
    job_listing_url: l.listingUrl,
    ...(l.status ? { status: l.status } : {}),
  };
}

type ProfileRow = {
  id: string;
  username: string | null;
  name: string | null;
  headline: string | null;
  bio: string | null;
  photo_file_id: string | null;
  linkedin_url: string | null;
  hide_from_search: boolean | null;
  portfolio_theme: string | null;
  featured_exhbt_id: string | null;
  portfolio_layout: unknown;
  location?: string | null;
  looking_for?: string | null;
  github_url?: string | null;
  website_url?: string | null;
  contact_email?: string | null;
  created_at?: string | null;
};
/**
 * A stored arrangement's mark: eight letters, new with every write of it, so an answer to a refresh can be written over
 * the very arrangement it was made from and no other (`answerRefresh`). It is for the database alone: reading an
 * arrangement leaves it out (normaliseLayout), so no page, visitor or editor is given it.
 */
const MARK_AT = "portfolio_layout->>mark";
const marked = (layout: object): object => ({ ...layout, mark: Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => String.fromCharCode(97 + (n % 26))).join("") });
/** A stored arrangement, with whatever else is in it, its mark, and the note as it is read. */
const answering = (raw: unknown): { layout: object; mark: string | undefined; note: RefreshNote | undefined } => {
  const layout: { mark?: unknown } = typeof raw === "object" && raw !== null && !Array.isArray(raw) ? raw : {};
  return { layout, mark: typeof layout.mark === "string" ? layout.mark : undefined, note: normaliseLayout(raw).refresh };
};
const fromProfileRow = (r: ProfileRow): StoredProfile => ({
  userId: r.id,
  username: r.username,
  name: r.name,
  headline: r.headline,
  bio: r.bio,
  photoFileId: r.photo_file_id,
  linkedin: r.linkedin_url,
  hideFromSearch: Boolean(r.hide_from_search),
  themeId: r.portfolio_theme,
  featuredExhbtId: r.featured_exhbt_id ?? null,
  layout: normaliseLayout(r.portfolio_layout),
  location: r.location ?? null,
  lookingFor: r.looking_for ?? null,
  github: r.github_url ?? null,
  website: r.website_url ?? null,
  contactEmail: r.contact_email ?? null,
  createdAt: r.created_at ?? null,
});
const emptyProfile = (userId: string): StoredProfile => ({
  userId,
  username: null,
  name: null,
  headline: null,
  bio: null,
  photoFileId: null,
  linkedin: null,
  hideFromSearch: false,
  themeId: null,
  featuredExhbtId: null,
  layout: normaliseLayout(null),
  location: null,
  lookingFor: null,
  github: null,
  website: null,
  contactEmail: null,
  createdAt: null,
});

/** Whether a stored doc may be copied to the live page: it passes validateForPublish and has nothing left to check (thingsLeft, lib/exhbt/numbers.ts). */
const publishable = (stored: ExhbtDoc): boolean => {
  const doc = normaliseDoc(stored);
  const left = thingsLeft(doc);
  return validateForPublish(doc).length === 0 && !left.numbers && !left.read && !left.we;
};

/* ---------------- Graph rows (decision 0046) ---------------- */

const ROWS_NAME = "graph-rows.json";
const ROWS_MIME = "application/json";
/**
 * How many rows files a project keeps that neither copy uses. Two long graphs with their pairs make four before the
 * project is saved with them, and an undo in the editor may want four more.
 */
const ROWS_SPARE = 8;

/** A long graph's rows, written by the app itself. No upload can pass for one: JSON isn't a type anyone can upload (storedType in lib/uploads.ts). */
export const isGraphRowsFile = (f: StoredFile) => f.kind === "evidence" && f.mime === ROWS_MIME && f.path.endsWith(`/${ROWS_NAME}`);

/** The record and the bytes of a new rows file. In `evidence`, with the other files a published page shows. */
function newRowsFile(userId: string, rows: PlotData): { file: StoredFile; bytes: Uint8Array } {
  const id = crypto.randomUUID(), bytes = new TextEncoder().encode(JSON.stringify(rows));
  return { file: { id, userId, bucket: "evidence", path: `${userId}/${id}/${ROWS_NAME}`, mime: ROWS_MIME, bytes: bytes.length, kind: "evidence" }, bytes };
}
const readRows = (bytes: Uint8Array | null | undefined): PlotData | null => {
  try {
    return bytes ? (JSON.parse(new TextDecoder().decode(bytes)) as PlotData) : null;
  } catch {
    return null;
  }
};
const holdsRecipe = (doc: ExhbtDoc | null) => !!doc?.sections.some((s) => s.kind === "graph" && s.recipe);
const holdsProtected = (doc: ExhbtDoc) => doc.sections.some((s) => s.kind === "graph" && isProtected(s.chart));
/** Rows files to delete, oldest first: those neither copy uses, but for the newest `keep`. */
const spareRows = (files: StoredFile[], doc: ExhbtDoc, published: ExhbtDoc | null, keep: number) => {
  const used = new Set([...rowsFilesIn(doc), ...rowsFilesIn(published)]), spare = files.filter((f) => isGraphRowsFile(f) && !used.has(f.id));
  return spare.slice(0, Math.max(0, spare.length - keep));
};
/** Whether this save protects the numbers of a graph that was drawn from rows. Its rows go then, with no spare kept. */
const justProtected = (before: ExhbtDoc, after: ExhbtDoc) => after.sections.some((s) => s.kind === "graph" && isProtected(s.chart) && before.sections.some((b) => b.id === s.id && b.kind === "graph" && b.recipe));
/** Whether a save has to read the stored copies first. Only for a graph drawn from rows, or one that may have just been protected: every other save is one write, as it always was. */
const readsFirst = (doc: ExhbtDoc) => holdsRecipe(doc) || holdsProtected(doc);
/** With the switch off for this person (NewGraphs), no recipe gets into a project that has none. One that has them can go on being edited. */
const mayHoldRecipes = (doc: ExhbtDoc, opts: NewGraphs | undefined, ...stored: (ExhbtDoc | null)[]): ExhbtDoc =>
  !holdsRecipe(doc) || opts?.graphs || graphsOn() || stored.some(holdsRecipe) ? doc : { ...doc, sections: doc.sections.map((s) => (s.kind === "graph" ? plainLeft(s) : s)) };

const EXHBT_COLS = "id, user_id, blocks, published_blocks, status, public_slug, position, confirmed_at, published_at, updated_at, created_at, team_of, hidden_on_portfolio";
type ExhbtRow = {
  id: string;
  user_id: string;
  blocks: ExhbtDoc;
  published_blocks: ExhbtDoc | null;
  status: string;
  public_slug: string | null;
  position: number;
  confirmed_at: string | null;
  published_at: string | null;
  updated_at: string;
  created_at: string;
  team_of: string | null;
  hidden_on_portfolio: boolean | null;
};
/**
 * Both copies in the current shape: rows saved before sections (decision 0015) read as sections
 * here, so nothing after the store sees the old layout. The stored jsonb isn't changed. The published copy is what a
 * visitor may see, so a graph nobody has said is right never comes out in it (liveDoc).
 */
const fromExhbtRow = (r: ExhbtRow): ExhbtRecord => ({
  id: r.id,
  userId: r.user_id,
  doc: normaliseDoc(r.blocks),
  published: r.published_blocks ? liveDoc(normaliseDoc(r.published_blocks)) : null,
  status: r.status === "published" ? "published" : "draft",
  slug: r.public_slug,
  position: r.position,
  confirmedAt: r.confirmed_at,
  publishedAt: r.published_at,
  updatedAt: r.updated_at,
  createdAt: r.created_at,
  teamOf: r.team_of ?? null,
  hiddenOnPortfolio: Boolean(r.hidden_on_portfolio),
});

/* ---------------- In-memory (local development and tests only) ---------------- */

/** A copy of a stored exhbt with both copies in the current shape, as fromExhbtRow does for Supabase. */
const readCopies = (e: ExhbtRecord): ExhbtRecord => {
  const c = structuredClone(e);
  return { ...c, doc: normaliseDoc(c.doc), published: c.published ? liveDoc(normaliseDoc(c.published)) : null };
};

/** `ipHash` is cleared once the roadmap is older than IP_HASH_KEEP_HOURS (clearOldIpHashes). */
type MemRoadmap = RoadmapRecord & { ipHash: string | null; marketingOptIn: boolean };
type Mem = {
  roadmaps: Map<string, MemRoadmap>;
  ideas: Map<string, ProjectIdea[]>;
  optIns: Map<string, boolean>;
  aiCalls: (AICall & { at?: string })[];
  events: { name: string; userId: string | null; props: Record<string, unknown>; at: string }[];
  leads: unknown[];
  waitlist: { email: string; interest: WaitlistInterest; source: string; at?: string }[];
  profiles: Map<string, StoredProfile>;
  usernameRedirects: Map<string, { userId: string; expiresAt: number }>;
  exhbts: Map<string, ExhbtRecord>;
  files: Map<string, StoredFile>;
  /** Development and tests only: a plan per user, set from /dev/plan. */
  plans: Map<string, Plan>;
  /** Stripe subscriptions by subscription id (billing). */
  subscriptions: Map<string, SubscriptionRecord>;
  /** The free trial each person has had, by user id (decision 0069). */
  trials: Map<string, PlanTrial>;
  jobLinks: Map<string, JobLink>;
  savedIdeas: Map<string, SavedIdea>;
  /** Teammates, keyed `${exhbtId}:${userId}` (decision 0013). */
  members: Map<string, TeamMember>;
  invites: Map<string, TeamInvite>;
  matches: Map<string, DuplicateMatch>;
  /** Affiliates by user id, and who sent whom by the row's id (decision 0062). */
  affiliates: Map<string, Affiliate>;
  referrals: Map<string, Referral>;
  /** Development and tests only: accounts whose role is exhbt_admin (the Supabase profiles.role). Set from /dev/admin. */
  admins?: Set<string>;
};
/** In memory every account is as old as the server: before no day in the past, and after every day in the future. */
const MEMORY_SINCE = new Date().toISOString();
const newMem = (): Mem => ({
  roadmaps: new Map(),
  ideas: new Map(),
  optIns: new Map(),
  aiCalls: [],
  events: [],
  leads: [],
  waitlist: [],
  profiles: new Map(),
  usernameRedirects: new Map(),
  exhbts: new Map(),
  files: new Map(),
  plans: new Map(),
  subscriptions: new Map(),
  trials: new Map(),
  jobLinks: new Map(),
  savedIdeas: new Map(),
  members: new Map(),
  invites: new Map(),
  matches: new Map(),
  affiliates: new Map(),
  referrals: new Map(),
});
/** A file as the in-memory store keeps it: the record, the exhbt it's attached to, and when it was made. */
type MemFile = StoredFile & { exhbtId?: string | null; createdAt?: string };
const g = globalThis as unknown as { __exhbtMem?: Mem };

function emailFromDevUser(userId: string): string | null {
  if (!userId.startsWith("dev-") || !userId.includes("@")) return null;
  return userId.slice(4);
}

/**
 * A job link's reasons as the memory store has them. One stored before the reasons were kept (the store lives on
 * globalThis, so a development server's links outlast a change to this file) has none, and its picks' own stand in.
 */
const memJobReasons = (l: JobLink): JobLink["reasons"] => (l.reasons as JobLink["reasons"] | undefined) ?? reasonsAfter({}, l.picks);

/** A copy of a job link the memory store holds, with its reasons. */
function memJobLink(l: JobLink): JobLink {
  const copy = structuredClone(l);
  return { ...copy, reasons: memJobReasons(copy) };
}

function memoryStore(): Store {
  if (process.env.NODE_ENV === "production" && !process.env.EXHBT_ALLOW_MEMORY_STORE) {
    throw new Error("Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  }
  const m = (g.__exhbtMem ??= newMem());
  const ownedIds = async (userId: string, ids: string[]) => new Set(ids.filter((id) => m.files.get(id)?.userId === userId));
  const ownDocOnly = async (doc: ExhbtDoc, userId: string): Promise<ExhbtDoc> => {
    const ids = fileIdsIn(doc);
    return ids.length ? withoutFiles(doc, await ownedIds(userId, ids)) : doc;
  };
  const rowsIn = async (fileId: string, userId: string, exhbtId: string): Promise<PlotData | null> => {
    const file = m.files.get(fileId) as MemFile | undefined;
    return file && file.userId === userId && file.exhbtId === exhbtId && isGraphRowsFile(file) ? readRows(devBlobs().get(fileId)) : null;
  };
  /** Deletes the rows files the project has let go of. */
  const sweepRows = (exhbtId: string, doc: ExhbtDoc, published: ExhbtDoc | null, keep: number) => {
    for (const f of spareRows([...m.files.values()].filter((f) => (f as MemFile).exhbtId === exhbtId), doc, published, keep)) {
      devBlobs().delete(f.id);
      m.files.delete(f.id);
    }
  };
  m.ideas ??= new Map(); // a store created before ideas existed (hot reload in development)
  m.profiles ??= new Map();
  m.usernameRedirects ??= new Map();
  m.exhbts ??= new Map();
  m.files ??= new Map();
  m.plans ??= new Map();
  m.subscriptions ??= new Map();
  m.trials ??= new Map();
  m.jobLinks ??= new Map();
  m.savedIdeas ??= new Map();
  m.members ??= new Map();
  m.invites ??= new Map();
  m.matches ??= new Map();
  m.affiliates ??= new Map();
  m.referrals ??= new Map();
  const files = () => m.files as Map<string, MemFile>;
  const isOpen = (i: TeamInvite) => !i.acceptedAt && !i.cancelledAt;
  const liveSubscription = (userId: string, but?: string): SubscriptionRecord | null => {
    // Newest last in insertion order, so look from the end.
    const mine = [...m.subscriptions.values()].filter((x) => x.userId === userId && x.subscriptionId !== but).reverse();
    const s = mine.find((x) => LIVE_SUBSCRIPTION_STATUSES.includes(x.status)) ?? mine[0];
    return s ? { ...s } : null;
  };
  const profile = (userId: string) => m.profiles.get(userId) ?? { ...emptyProfile(userId), createdAt: MEMORY_SINCE };
  const own = (id: string, userId: string) => {
    const e = m.exhbts.get(id);
    return e && e.userId === userId ? e : null;
  };
  const recent = (hours: number, r: MemRoadmap) => Date.parse(r.createdAt) >= Date.now() - hours * 3_600_000;
  return {
    async createRoadmap(r) {
      const id = crypto.randomUUID();
      m.roadmaps.set(id, {
        id,
        userId: null,
        pendingEmail: r.email,
        pendingName: null,
        pendingLinkedin: null,
        input: r.input,
        inputHash: r.inputHash,
        output: null,
        emailSentAt: null,
        projectsUnlockedAt: null,
        projectSwapsUsed: 0,
        planConfirmedAt: null,
        ideasStartedAt: null,
        ideasFailedAt: null,
        ideasAttempts: 0,
        createdAt: new Date().toISOString(),
        ipHash: r.ipHash,
        marketingOptIn: false,
      });
      return id;
    },
    async countRecentRoadmaps(email, hours) {
      return [...m.roadmaps.values()].filter((r) => r.pendingEmail === email && recent(hours, r)).length;
    },
    async countRecentByIpHash(ipHash, hours) {
      return [...m.roadmaps.values()].filter((r) => r.ipHash === ipHash && recent(hours, r)).length;
    },
    async clearOldIpHashes(hours) {
      const before = Date.now() - hours * 3_600_000;
      let roadmaps = 0;
      let events = 0;
      for (const r of m.roadmaps.values()) {
        if (r.ipHash === null || Date.parse(r.createdAt) >= before) continue;
        r.ipHash = null;
        roadmaps++;
      }
      for (const e of m.events) {
        const props = Date.parse(e.at) < before ? withoutKeys(e.props, ["ipHash"]) : null;
        if (!props) continue;
        e.props = props;
        events++;
      }
      return { roadmaps, events };
    },
    async claimPendingRoadmaps(email, userId) {
      const claimed = [...m.roadmaps.values()].filter((r) => r.pendingEmail === email && !r.userId);
      for (const r of claimed) r.userId = userId;
      // As the Supabase store does: the newest name and LinkedIn from the gate fill the profile, without overwriting what's there.
      const newestFirst = [...claimed].sort((x, y) => y.createdAt.localeCompare(x.createdAt));
      const name = newestFirst.find((r) => r.pendingName)?.pendingName;
      const linkedin = newestFirst.find((r) => r.pendingLinkedin)?.pendingLinkedin;
      const mine = profile(userId);
      const fill = { ...(name && mine.name === null ? { name } : {}), ...(linkedin && mine.linkedin === null ? { linkedin } : {}) };
      if (Object.keys(fill).length) m.profiles.set(userId, { ...mine, ...fill });
    },
    async attachPendingEmail(id, email) {
      const r = m.roadmaps.get(id);
      if (r && !r.pendingEmail && !r.userId) r.pendingEmail = email;
    },
    async getRoadmap(id) {
      return m.roadmaps.get(id) ?? null;
    },
    async latestRoadmapFor(userId) {
      return (
        [...m.roadmaps.values()]
          .filter((r) => r.userId === userId)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null
      );
    },
    async findCachedOutput(inputHash) {
      return [...m.roadmaps.values()].find((r) => r.inputHash === inputHash && r.output)?.output ?? null;
    },
    async saveRoadmapOutput(id, output) {
      const r = m.roadmaps.get(id);
      if (!r || r.output) return false;
      r.output = output;
      return true;
    },
    async markEmailSent(id) {
      const r = m.roadmaps.get(id);
      if (!r || r.emailSentAt) return false;
      r.emailSentAt = new Date().toISOString();
      return true;
    },
    async unmarkEmailSent(id) {
      const r = m.roadmaps.get(id);
      if (r) r.emailSentAt = null;
    },
    async setMarketingOptIn(email, optIn) {
      m.optIns.set(email, optIn);
    },
    async unlockRoadmap(id, d) {
      const r = m.roadmaps.get(id);
      if (!r) return;
      r.pendingEmail ??= d.email;
      r.pendingName = d.name;
      r.pendingLinkedin = d.linkedin;
      r.marketingOptIn = d.marketingOptIn;
      r.projectsUnlockedAt = new Date().toISOString();
      if (d.marketingOptIn) m.optIns.set(d.email, true);
    },
    async listProjectIdeas(roadmapId) {
      return [...(m.ideas.get(roadmapId) ?? [])].sort((a, b) => a.position - b.position);
    },
    async seedProjectIdeas(roadmapId, ideas) {
      if (ideas.length === 0 || (m.ideas.get(roadmapId)?.length ?? 0) > 0) return;
      m.ideas.set(
        roadmapId,
        ideas.slice(0, PLAN_SIZE).map((p, i) => ({ ...p, id: crypto.randomUUID(), position: i, source: "roadmap" as const })),
      );
    },
    async claimIdeasRun(roadmapId, opts) {
      const r = m.roadmaps.get(roadmapId);
      if (!r) return "limit";
      const blocked = ideasClaimBlock(r, opts);
      if (blocked) return blocked;
      r.ideasStartedAt = new Date().toISOString();
      r.ideasFailedAt = null;
      r.ideasAttempts += 1;
      return "claimed";
    },
    async failIdeasRun(roadmapId) {
      const r = m.roadmaps.get(roadmapId);
      if (r) r.ideasFailedAt = new Date().toISOString();
    },
    async swapProjectIdea(roadmapId, ideaId, idea, limit) {
      const r = m.roadmaps.get(roadmapId);
      const list = m.ideas.get(roadmapId) ?? [];
      const i = list.findIndex((x) => x.id === ideaId);
      if (!r || r.planConfirmedAt || r.projectSwapsUsed >= limit || i === -1) return false;
      r.projectSwapsUsed += 1;
      if (r.projectSwapsUsed >= limit) r.planConfirmedAt = new Date().toISOString();
      list[i] = { ...idea, id: list[i].id, position: list[i].position, source: "swap" };
      return true;
    },
    async confirmPlan(roadmapId) {
      const r = m.roadmaps.get(roadmapId);
      if (r && !r.planConfirmedAt) r.planConfirmedAt = new Date().toISOString();
    },
    async logAICall(c) {
      m.aiCalls.push({ ...c, at: new Date().toISOString() });
    },
    async logEvent(name, userId, props = {}) {
      m.events.push({ name, userId, props, at: keptAt(name) ?? new Date().toISOString() });
    },
    async countRecentEvents(name, ipHash, hours) {
      const after = Date.now() - hours * 3_600_000;
      return m.events.filter((e) => e.name === name && e.props.ipHash === ipHash && Date.parse(e.at) >= after).length;
    },
    async createLead(lead) {
      m.leads.push({ ...lead, at: new Date().toISOString() });
    },
    async joinWaitlist(entry) {
      m.waitlist ??= [];
      if (!m.waitlist.some((w) => w.email === entry.email && w.interest === entry.interest)) m.waitlist.push({ ...entry, at: new Date().toISOString() });
    },
    async exportUserData(userId, email) {
      // The same parts as the Supabase export: profile (portfolio fields), exhbts with both copies,
      // file metadata (no bytes), subscriptions (no card data; we never hold any), and team data.
      const roadmaps = [...m.roadmaps.values()].filter((r) => r.userId === userId);
      const p = m.profiles.get(userId);
      const mine = new Set([...m.exhbts.values()].filter((e) => e.userId === userId).map((e) => e.id));
      const address = (email ?? (userId.startsWith("dev-") ? userId.slice(4) : "")).toLowerCase();
      // Everything but the token's hash, as the Supabase export.
      const inviteOut = (i: TeamInvite) => ({
        id: i.id,
        exhbtId: i.exhbtId,
        email: i.email,
        role: i.role,
        createdAt: i.createdAt,
        expiresAt: i.expiresAt,
        acceptedAt: i.acceptedAt,
        cancelledAt: i.cancelledAt,
      });
      const matches = [...m.matches.values()];
      const refs = [...m.referrals.values()];
      return {
        exportedAt: new Date().toISOString(),
        profile: p ? { ...p } : null,
        referralsYouMade: refs
          .filter((x) => x.referrerId === userId)
          .map((x) => ({ status: x.status, created_at: x.createdAt, earned_at: x.earnedAt, credited_at: x.creditedAt, credit_ref: x.creditRef, reward: x.reward, voided_at: x.voidedAt, void_why: x.voidWhy, taken_off: x.takenOff })),
        referralOnYourAccount: refs.filter((x) => x.referredId === userId).map((x) => ({ status: x.status, created_at: x.createdAt }))[0] ?? null,
        // Never an IP hash (audit P5), as the Supabase export.
        roadmaps: roadmaps.map((r) => withoutKeys(r, ["ipHash"]) ?? { ...r }),
        projectIdeas: roadmaps.flatMap((r) => m.ideas.get(r.id) ?? []),
        exhbts: [...m.exhbts.values()]
          .filter((e) => e.userId === userId)
          .sort((a, b) => a.position - b.position)
          .map((e) => structuredClone(e)),
        files: [...m.files.values()].filter((f) => f.userId === userId).map((f) => ({ ...f })),
        curatedLinks: [...m.jobLinks.values()].filter((l) => l.userId === userId).map((l) => structuredClone(l)),
        subscriptions: [...m.subscriptions.values()].filter((x) => x.userId === userId).map((x) => ({ ...x })),
        freeTrial: m.trials.has(userId) ? { ...m.trials.get(userId)! } : null,
        savedIdeas: [...m.savedIdeas.values()].filter((x) => x.userId === userId).map((x) => ({ ...x })),
        teamMemberships: [...m.members.values()].filter((x) => x.userId === userId).map((x) => ({ exhbtId: x.exhbtId, role: x.role, addedAt: x.addedAt })),
        teammatesOnYourExhbts: [...m.members.values()].filter((x) => mine.has(x.exhbtId)).map((x) => ({ ...x })),
        invitesYouSent: [...m.invites.values()].filter((i) => mine.has(i.exhbtId)).map(inviteOut),
        invitesToYou: address ? [...m.invites.values()].filter((i) => i.email.toLowerCase() === address).map(inviteOut) : [],
        // File matches: only this person's side of each one, never who the other account is.
        fileMatchesOnYourUploads: matches
          .filter((x) => x.uploaderId === userId)
          .map((x) => ({ sha256: x.sha256, uploaderFileId: x.uploaderFileId, outcome: x.outcome, role: x.role, createdAt: x.createdAt, answeredAt: x.answeredAt, decidedAt: x.decidedAt })),
        joinRequestsOnYourExhbts: matches
          .filter((x) => x.ownerId === userId && ["asked", "approved", "declined"].includes(x.outcome))
          .map((x) => ({ sha256: x.sha256, ownerFileId: x.ownerFileId, ownerExhbtId: x.ownerExhbtId, outcome: x.outcome, createdAt: x.createdAt, decidedAt: x.decidedAt })),
        // As the Supabase export: their own events and AI calls, in the same shape, without the IP hash an event may carry.
        usageEvents: m.events
          .filter((e) => e.userId === userId)
          .map((e) => ({ name: e.name, props: withoutKeys(e.props, ["ipHash"]) ?? { ...e.props }, created_at: e.at })),
        aiUsage: m.aiCalls
          .filter((c) => c.userId === userId)
          .map((c) => ({ step: c.step, model: c.model, input_tokens: c.inputTokens, output_tokens: c.outputTokens, created_at: c.at ?? null })),
      };
    },
    async deleteUserData(userId, email) {
      for (const [id, r] of m.roadmaps) {
        if (r.userId === userId) {
          m.roadmaps.delete(id);
          m.ideas.delete(id);
        }
      }
      const gone = new Set<string>();
      for (const [id, e] of m.exhbts) {
        if (e.userId === userId) {
          m.exhbts.delete(id);
          gone.add(id);
        }
      }
      for (const [id, l] of m.jobLinks) if (l.userId === userId) m.jobLinks.delete(id);
      // As the database cascade does: subscriptions and file records go with the account.
      for (const [id, s] of m.subscriptions) if (s.userId === userId) m.subscriptions.delete(id);
      for (const [id, f] of m.files) if (f.userId === userId) m.files.delete(id);
      for (const [id, x] of m.savedIdeas) if (x.userId === userId) m.savedIdeas.delete(id);
      // Teams: their memberships, the teammates and invites on their exhbts, invites sent to their
      // address, and matches on either side. Others' exhbts made from theirs lose the link only.
      const address = (email ?? (userId.startsWith("dev-") ? userId.slice(4) : "")).toLowerCase();
      for (const [k, x] of m.members) if (x.userId === userId || gone.has(x.exhbtId)) m.members.delete(k);
      for (const [k, i] of m.invites) if (gone.has(i.exhbtId) || (address && i.email.toLowerCase() === address)) m.invites.delete(k);
      for (const [k, x] of m.matches) if (x.uploaderId === userId || x.ownerId === userId) m.matches.delete(k);
      for (const e of m.exhbts.values()) if (e.teamOf && gone.has(e.teamOf)) e.teamOf = null;
      // Who sent whom: as the database does. A pending row goes with either side. An earned or paid one stays on record, with
      // no link to the one who has gone.
      for (const [k, x] of m.referrals) {
        if (x.referrerId !== userId && x.referredId !== userId && x.paidBy !== userId) continue;
        if (x.status === "pending") m.referrals.delete(k);
        if (x.referrerId === userId) x.referrerId = null;
        if (x.referredId === userId) x.referredId = null;
        if (x.paidBy === userId) x.paidBy = null;
      }
      m.affiliates.delete(userId);
      // As the Supabase store does: usage events stay for the counts with no user and without the keys that point back
      // to the person (audit Z4), and AI calls stay for the costs with no user (both user_id on delete set null).
      m.events = m.events.filter((e) => !(e.userId === userId && (JOB_LINK_EVENTS as string[]).includes(e.name)));
      for (const e of m.events) {
        if (e.userId !== userId) continue;
        e.userId = null;
        e.props = withoutKeys(e.props, IDENTIFYING_EVENT_KEYS) ?? e.props;
      }
      for (const c of m.aiCalls) if (c.userId === userId) c.userId = null;
      m.profiles.delete(userId);
      m.plans.delete(userId);
      m.trials.delete(userId);
      if (userId.startsWith("dev-") && userId.includes("@")) forgetDevPassword(userId.slice(4));
    },

    async planFor(userId, once) {
      // The development override wins, then a live subscription, then a free trial that is running, then free. Free is no plan to
      // win with: somebody put back on Free can start a trial as anybody on Free can.
      const dev = m.plans.get(userId);
      if (dev && dev !== "free") return dev;
      const sub = dev ? null : liveSubscription(userId, once?.subscription);
      if (sub && LIVE_SUBSCRIPTION_STATUSES.includes(sub.status)) return sub.plan;
      const trial = (await trialSwitch()) ? m.trials.get(userId) : undefined;
      return trial && trialRunning(trial, once ? Date.parse(once.at) : Date.now()) ? trial.plan : "free";
    },
    async trialStanding(userId) {
      const dev = m.plans.get(userId), trial = m.trials.get(userId);
      const mine = [...m.subscriptions.values()].filter((s) => s.userId === userId);
      const given = dev === "premium" || dev === "max";
      return {
        subscribed: given || mine.length > 0,
        paying: given || (!dev && mine.some((s) => LIVE_SUBSCRIPTION_STATUSES.includes(s.status))),
        licensed: dev === "institutional",
        trial: trial ? { ...trial } : null,
      };
    },
    async startTrial(userId, trial) {
      // No await between the look and the write: one JavaScript thread, so two presses at the same moment take turns.
      const had = m.trials.get(userId);
      if (!had) m.trials.set(userId, { ...trial });
      return { trial: { ...(had ?? trial) }, began: !had };
    },
    async getPortfolioProfile(userId) {
      const p = profile(userId);
      const shown = p.layout.hang ? [...m.exhbts.values()].filter((e) => e.userId === userId && e.status === "published" && !e.hiddenOnPortfolio).map((e) => e.id) : undefined;
      return forAnyone(p, shown);
    },
    async getOwnPortfolioProfile(userId) {
      return forOwner(profile(userId));
    },
    async lookupUsername(username) {
      for (const p of m.profiles.values()) if (p.username === username) return { userId: p.userId, username };
      const red = m.usernameRedirects.get(username);
      if (red && red.expiresAt > Date.now()) {
        const now = m.profiles.get(red.userId)?.username;
        if (now) return { redirectTo: now };
      }
      return null;
    },
    async loginEmailForUsername(username) {
      for (const p of m.profiles.values()) if (p.username === username) return emailFromDevUser(p.userId);
      const red = m.usernameRedirects.get(username);
      if (red && red.expiresAt > Date.now()) return emailFromDevUser(red.userId);
      return null;
    },
    async claimUsername(userId, username) {
      const mine = profile(userId);
      if (mine.username === username) return "ok";
      for (const p of m.profiles.values()) if (p.username === username) return "taken";
      const red = m.usernameRedirects.get(username);
      if (red && red.expiresAt > Date.now() && red.userId !== userId) return "taken";
      if (mine.username) m.usernameRedirects.set(mine.username, { userId, expiresAt: Date.now() + 30 * 86_400_000 });
      m.usernameRedirects.delete(username);
      m.profiles.set(userId, { ...mine, username });
      return "ok";
    },
    async claimFirstUsername(userId, username) {
      // No await between the checks and the write: one JavaScript thread, so claims at the same moment take turns.
      const mine = profile(userId);
      if (mine.username) return mine.username === username ? "ok" : "has-one";
      for (const p of m.profiles.values()) if (p.username === username) return "taken";
      const red = m.usernameRedirects.get(username);
      if (red && red.expiresAt > Date.now() && red.userId !== userId) return "taken";
      m.profiles.set(userId, { ...mine, username });
      return "ok";
    },
    async updatePortfolioProfile(userId, f) {
      const next = { ...profile(userId) };
      for (const [k, v] of Object.entries(f)) if (v !== undefined) (next as Record<string, unknown>)[k] = v;
      m.profiles.set(userId, next);
    },
    async createExhbt(userId, doc, opts) {
      doc = await checkGraphs(mayHoldRecipes(await ownDocOnly(protectGraphs(doc), userId), undefined), null, async () => null);
      const id = crypto.randomUUID();
      const mine = [...m.exhbts.values()].filter((e) => e.userId === userId);
      const now = new Date().toISOString();
      m.exhbts.set(id, {
        id,
        userId,
        doc: structuredClone(doc),
        published: null,
        status: "draft",
        slug: null,
        position: mine.length ? Math.max(...mine.map((e) => e.position)) + 1 : 0,
        confirmedAt: null,
        publishedAt: null,
        updatedAt: now,
        createdAt: now,
        teamOf: opts?.teamOf ?? null,
        hiddenOnPortfolio: false,
      });
      return id;
    },
    async getExhbt(id) {
      const e = m.exhbts.get(id);
      return e ? readCopies(e) : null;
    },
    async listExhbts(userId) {
      return [...m.exhbts.values()].filter((e) => e.userId === userId).sort((a, b) => a.position - b.position).map(readCopies);
    },
    async saveExhbtDraft(id, userId, doc, opts) {
      const e = own(id, userId);
      if (!e) return false;
      doc = await ownDocOnly(protectGraphs(doc), userId);
      const had = readsFirst(doc) ? readCopies(e) : null;
      doc = await checkGraphs(mayHoldRecipes(doc, opts, had?.doc ?? null, had?.published ?? null), had?.doc, (file) => rowsIn(file, userId, id));
      e.doc = structuredClone(doc);
      e.updatedAt = new Date().toISOString();
      if (had && justProtected(had.doc, doc)) sweepRows(id, doc, had.published, 0);
      return true;
    },
    async publishExhbt(id, userId, slug, opts) {
      const e = own(id, userId);
      if (!e) return false;
      if (!opts?.unchecked && !publishable(e.doc)) return false;
      const now = new Date().toISOString(), had = readCopies(e), live = publicDoc(structuredClone(e.doc));
      Object.assign(e, { published: live, status: "published", slug, confirmedAt: now, publishedAt: now });
      if (opts?.graphs || graphsOn() || holdsRecipe(had.doc) || holdsRecipe(had.published)) sweepRows(id, had.doc, live, holdsProtected(had.doc) ? 0 : ROWS_SPARE);
      return true;
    },
    async unpublishExhbt(id, userId) {
      const e = own(id, userId);
      if (!e) return false;
      e.status = "draft";
      return true;
    },
    async reorderExhbts(userId, ids) {
      ids.forEach((id, position) => {
        const e = own(id, userId);
        if (e) e.position = position;
      });
    },
    async savePortfolioLayout(userId, c) {
      m.profiles.set(userId, { ...profile(userId), layout: structuredClone(c.layout), ...(c.featuredExhbtId === undefined ? {} : { featuredExhbtId: c.featuredExhbtId }) });
      const hidden = new Set(c.hiddenIds);
      for (const e of m.exhbts.values()) if (e.userId === userId) e.hiddenOnPortfolio = hidden.has(e.id);
      c.order?.forEach((id, position) => {
        const e = own(id, userId);
        if (e) e.position = position;
      });
    },
    async answerRefresh(userId, next) {
      const p = profile(userId);
      const { note } = answering(p.layout);
      const after = next({ note, look: p.themeId });
      const both = withRefresh(p.layout, after);
      if (both === p.layout) return note;
      m.profiles.set(userId, { ...p, layout: structuredClone(both) });
      return after;
    },
    async deleteExhbt(id, userId) {
      if (!own(id, userId)) return false;
      m.exhbts.delete(id);
      // As the database does (on delete set null): the profile's featured exhbt clears.
      for (const p of m.profiles.values()) if (p.featuredExhbtId === id) p.featuredExhbtId = null;
      // As the database does: its teammates and invites go, teammates' own exhbts made from it
      // keep standing without the link, and file matches forget which exhbt it was.
      for (const [k, x] of m.members) if (x.exhbtId === id) m.members.delete(k);
      for (const [k, i] of m.invites) if (i.exhbtId === id) m.invites.delete(k);
      for (const e of m.exhbts.values()) if (e.teamOf === id) e.teamOf = null;
      for (const x of m.matches.values()) if (x.ownerExhbtId === id) x.ownerExhbtId = null;
      return true;
    },
    async ownedFileIds(userId, ids) {
      return ownedIds(userId, ids);
    },
    async getFile(id) {
      return m.files.get(id) ?? null;
    },

    /* billing */
    async upsertSubscription(sub) {
      const cur = m.subscriptions.get(sub.subscriptionId);
      // As the database does: nothing Stripe sends changes a cancelled subscription.
      if (sub.lastEventAt && cur?.status === "canceled") return false;
      if (cur?.lastEventAt && sub.lastEventAt && Date.parse(sub.lastEventAt) < Date.parse(cur.lastEventAt)) return false;
      m.subscriptions.set(sub.subscriptionId, { ...sub, lastEventAt: sub.lastEventAt ?? cur?.lastEventAt ?? null });
      return true;
    },
    async getSubscription(userId) {
      return liveSubscription(userId);
    },
    async listSubscriptions(userId) {
      // Newest last in insertion order, so newest first is the reverse.
      return [...m.subscriptions.values()]
        .filter((x) => x.userId === userId)
        .reverse()
        .map((x) => ({ ...x }));
    },
    async subscriptionsRenewing(from, before) {
      const [a, b] = [Date.parse(from), Date.parse(before)];
      return [...m.subscriptions.values()]
        .filter((x) => LIVE_SUBSCRIPTION_STATUSES.includes(x.status) && x.subscriptionId.startsWith("sub_") && x.renewsAt && Date.parse(x.renewsAt) >= a && Date.parse(x.renewsAt) < b)
        .sort((x, y) => Date.parse(x.renewsAt!) - Date.parse(y.renewsAt!))
        .map((x) => ({ ...x }));
    },
    /* uploads and drafts */
    async countRecentEventsForUser(name, userId, hours) {
      const after = Date.now() - hours * 3_600_000;
      return m.events.filter((e) => e.name === name && e.userId === userId && Date.parse(e.at) >= after).length;
    },
    async returnEvent(name, userId, claim) {
      const at = m.events.findIndex((e) => e.name === name && e.userId === userId && e.props.claim === claim);
      if (at >= 0) m.events.splice(at, 1);
    },
    async recentEventTimes(name, userId, hours) {
      const after = Date.now() - hours * 3_600_000;
      return m.events.filter((e) => e.name === name && e.userId === userId && Date.parse(e.at) >= after).map((e) => e.at).sort();
    },
    async latestEventWith(name, userId, prop, value) {
      const e = m.events.findLast((x) => x.name === name && x.userId === userId && String(x.props[prop]) === value);
      return e ? { props: { ...e.props }, at: e.at } : null;
    },
    async eventsNamed(names, userId) {
      return m.events.filter((e) => e.userId === userId && (names as readonly string[]).includes(e.name)).map((e) => ({ name: e.name as EventName, props: { ...e.props }, at: e.at })).sort((a, b) => a.at.localeCompare(b.at));
    },
    async clearOldEvents(names, hours) {
      const after = Date.now() - hours * 3_600_000;
      m.events = m.events.filter((e) => !(names as readonly string[]).includes(e.name) || Date.parse(e.at) >= after);
    },
    async claimEventOnce(name, userId, props = {}, per) {
      // No await between the check and the push: one JavaScript thread, so two callers cannot both pass the check.
      const sameValue = (e: { props: Record<string, unknown> }) => per === undefined || String(e.props[per]) === String(props[per]);
      if (m.events.some((e) => e.name === name && e.userId === userId && sameValue(e))) return null;
      const claim = crypto.randomUUID();
      m.events.push({ name, userId, props: { ...props, claim }, at: new Date().toISOString() });
      return claim;
    },
    async createFile(f) {
      files().set(f.id, { ...f, exhbtId: f.exhbtId ?? null, sha256: f.sha256 ?? null, createdAt: new Date().toISOString() });
    },
    async storageBytesUsed(userId) {
      return [...m.files.values()].filter((f) => f.userId === userId).reduce((n, f) => n + f.bytes, 0);
    },
    async putGraphRows(userId, exhbtId, rows) {
      const e = own(exhbtId, userId);
      if (!e) throw new Error("No such project.");
      const { file, bytes } = newRowsFile(userId, rows), copies = readCopies(e);
      devBlobs().set(file.id, bytes);
      await this.createFile({ ...file, exhbtId });
      sweepRows(exhbtId, copies.doc, copies.published, ROWS_SPARE);
      return file.id;
    },
    async getGraphRows(fileId, userId, exhbtId) {
      return rowsIn(fileId, userId, exhbtId);
    },
    async attachFiles(userId, exhbtId, fileIds) {
      let n = 0;
      for (const id of fileIds) {
        const f = m.files.get(id) as (StoredFile & { exhbtId?: string | null }) | undefined;
        if (f && f.userId === userId && !f.exhbtId) {
          f.exhbtId = exhbtId;
          n++;
        }
      }
      return n;
    },
    async deleteFile(id, userId) {
      const f = m.files.get(id);
      if (!f || f.userId !== userId) return null;
      m.files.delete(id);
      // As the database does (on delete set null): a match keeps its row and loses the file.
      for (const x of m.matches.values()) {
        if (x.uploaderFileId === id) x.uploaderFileId = null;
        if (x.ownerFileId === id) x.ownerFileId = null;
      }
      return f;
    },

    /* billing polish */
    async listFiles(userId, exhbtId) {
      return [...m.files.values()]
        .filter((f) => f.userId === userId && (!exhbtId || (f as StoredFile & { exhbtId?: string | null }).exhbtId === exhbtId))
        .map((f) => ({ ...f }));
    },

    /* draft tools */
    async countEventsForExhbt(name, userId, exhbtId) {
      return m.events.filter((e) => e.name === name && e.userId === userId && e.props.exhbtId === exhbtId).length;
    },

    /* job links */
    async createJobLink(l) {
      const id = crypto.randomUUID();
      m.jobLinks.set(id, { ...structuredClone(l), picks: l.picks.map(cleanPick), reasons: reasonsAfter({}, l.picks), ...(l.lines ? { lines: readCards(l.lines) } : {}), id, status: l.status ?? "live", viewCount: 0, createdAt: new Date().toISOString() });
      return id;
    },
    async listJobLinks(userId) {
      return [...m.jobLinks.values()]
        .filter((l) => l.userId === userId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map(memJobLink);
    },
    async getJobLink(id) {
      const l = m.jobLinks.get(id);
      return l ? memJobLink(l) : null;
    },
    async getJobLinkBySlug(userId, slug) {
      const l = [...m.jobLinks.values()].find((x) => x.userId === userId && x.slug === slug);
      return l ? memJobLink(l) : null;
    },
    async updateJobLink(id, userId, changes) {
      const l = m.jobLinks.get(id);
      if (!l || l.userId !== userId) return false;
      // The reasons before these changes, so a pick they take out keeps its reason (as the Supabase store keeps it in `ranking`).
      const before = memJobReasons(l);
      const kept = keptAfter(l, changes.picks ?? l.picks);
      for (const [k, v] of Object.entries(changes)) if (v !== undefined) (l as Record<string, unknown>)[k] = structuredClone(v);
      l.picks = l.picks.map(cleanPick);
      if (changes.lines) l.lines = readCards(changes.lines);
      if (changes.picks) l.reasons = reasonsAfter(before, l.picks);
      if (kept) l.kept = kept;
      else delete l.kept;
      return true;
    },
    async deleteJobLink(id, userId) {
      const l = m.jobLinks.get(id);
      if (l && l.userId !== userId) return false;
      m.events = m.events.filter((e) => !(e.userId === userId && (JOB_LINK_EVENTS as string[]).includes(e.name) && e.props.linkId === id));
      return m.jobLinks.delete(id);
    },
    async countActiveJobLinks(userId) {
      return [...m.jobLinks.values()].filter((l) => l.userId === userId && l.status === "live").length;
    },
    async incrementJobLinkViews(id) {
      const l = m.jobLinks.get(id);
      if (l && l.status === "live") l.viewCount += 1;
    },

    /* saved ideas */
    async listRoadmapsFor(userId) {
      return [...m.roadmaps.values()]
        .filter((r) => r.userId === userId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((r) => ({ ...r }));
    },
    async saveIdea(userId, { roadmapId, targetRole, idea }) {
      const mine = [...m.savedIdeas.values()].filter((x) => x.userId === userId);
      if (mine.some((x) => x.roadmapId === roadmapId && x.title === idea.title)) return "already";
      if (mine.length >= SAVED_IDEAS_CAP) return "full";
      const id = crypto.randomUUID();
      m.savedIdeas.set(id, {
        id,
        userId,
        roadmapId,
        targetRole: targetRole.slice(0, 300),
        title: idea.title,
        brief: idea.brief,
        closesGaps: [...idea.closesGaps],
        deliverable: idea.deliverable,
        weeks: idea.weeks,
        createdAt: new Date().toISOString(),
      });
      return "saved";
    },
    async listSavedIdeas(userId) {
      // Map keeps insertion order; newest first is that, reversed.
      return [...m.savedIdeas.values()]
        .filter((x) => x.userId === userId)
        .reverse()
        .map((x) => ({ ...x, closesGaps: [...x.closesGaps] }));
    },
    async getSavedIdea(id, userId) {
      const x = m.savedIdeas.get(id);
      return x && x.userId === userId ? { ...x, closesGaps: [...x.closesGaps] } : null;
    },
    async savedTitlesForRoadmap(userId, roadmapId) {
      return [...m.savedIdeas.values()].filter((x) => x.userId === userId && x.roadmapId === roadmapId).map((x) => x.title);
    },
    async removeSavedIdea(id, userId) {
      const x = m.savedIdeas.get(id);
      return x && x.userId === userId ? m.savedIdeas.delete(id) : false;
    },

    /* teammates */
    async emailFor(userId) {
      // Development sign-in ids are `dev-<email>` (app/auth/dev).
      return userId.startsWith("dev-") ? userId.slice(4) : null;
    },
    async listMembers(exhbtId) {
      return [...m.members.values()].filter((x) => x.exhbtId === exhbtId).map((x) => ({ ...x }));
    },
    async listMembershipsFor(userId) {
      return [...m.members.values()].filter((x) => x.userId === userId).map((x) => ({ ...x }));
    },
    async addMember(x) {
      const key = `${x.exhbtId}:${x.userId}`;
      if (m.members.has(key)) return "already";
      m.members.set(key, { exhbtId: x.exhbtId, userId: x.userId, role: x.role.slice(0, 40), addedAt: new Date().toISOString() });
      return "added";
    },
    async removeMember(exhbtId, userId) {
      if (!m.members.delete(`${exhbtId}:${userId}`)) return false;
      for (const e of m.exhbts.values()) if (e.teamOf === exhbtId && e.userId === userId) e.teamOf = null;
      return true;
    },
    async listTeamVersions(rootId) {
      return [...m.exhbts.values()].filter((e) => e.teamOf === rootId).map(readCopies);
    },
    async createInvite(i) {
      m.invites.set(i.id, { ...i, email: i.email.toLowerCase(), role: i.role.slice(0, 40), createdAt: new Date().toISOString(), acceptedAt: null, cancelledAt: null });
    },
    async getInvite(id) {
      const i = m.invites.get(id);
      return i ? { ...i } : null;
    },
    async listInvites(exhbtId) {
      return [...m.invites.values()]
        .filter((i) => i.exhbtId === exhbtId && isOpen(i))
        .reverse()
        .map((i) => ({ ...i }));
    },
    async renewInvite(id, exhbtId, tokenHash, expiresAt) {
      const i = m.invites.get(id);
      if (!i || i.exhbtId !== exhbtId || !isOpen(i)) return false;
      Object.assign(i, { tokenHash, expiresAt });
      return true;
    },
    async cancelInvite(id, exhbtId) {
      const i = m.invites.get(id);
      if (!i || i.exhbtId !== exhbtId || !isOpen(i)) return false;
      i.cancelledAt = new Date().toISOString();
      return true;
    },
    async markInviteAccepted(id) {
      const i = m.invites.get(id);
      if (!i || !isOpen(i)) return false;
      i.acceptedAt = new Date().toISOString();
      return true;
    },

    /* private duplicate matching */
    async setFileHash(fileId, userId, sha256) {
      const f = m.files.get(fileId);
      if (f && f.userId === userId) f.sha256 = sha256;
    },
    async findFilesByHash(sha256, exceptUserId) {
      // Map order is insertion order, so oldest first.
      return [...files().values()]
        .filter((f) => f.sha256 === sha256 && f.userId !== exceptUserId && f.exhbtId)
        .slice(0, 20)
        .map(({ exhbtId, createdAt, ...file }) => ({ file: { ...file }, exhbtId: exhbtId!, createdAt: createdAt ?? "" }));
    },
    async createDuplicateMatch(x) {
      const id = crypto.randomUUID();
      m.matches.set(id, { ...x, id, role: null, createdAt: new Date().toISOString(), answeredAt: null, decidedAt: null });
      return id;
    },
    async getDuplicateMatch(id) {
      const x = m.matches.get(id);
      return x ? { ...x } : null;
    },
    async latestDuplicateMatch(uploaderId, ownerExhbtId) {
      const all = [...m.matches.values()].filter((x) => x.uploaderId === uploaderId && x.ownerExhbtId === ownerExhbtId);
      const last = all[all.length - 1];
      return last ? { ...last } : null;
    },
    async updateDuplicateMatch(id, from, to, role) {
      const x = m.matches.get(id);
      if (!x || x.outcome !== from) return false;
      const now = new Date().toISOString();
      x.outcome = to;
      if (to === "asked" || to === "mine") x.answeredAt = now;
      else x.decidedAt = now;
      if (role !== undefined) x.role = role ? role.slice(0, 40) : null;
      return true;
    },
    async listJoinRequests(ownerId, exhbtId) {
      return [...m.matches.values()]
        .filter((x) => x.ownerId === ownerId && x.outcome === "asked" && (!exhbtId || x.ownerExhbtId === exhbtId))
        .map((x) => ({ ...x }));
    },

    /* affiliates */
    async getAffiliate(userId) {
      // Development's word for a database that hasn't had its change, so its pages can be looked at (e2e/affiliates-pages.spec.ts).
      if (userId.includes("nocolumns")) throw fault({ message: "column profiles.affiliate_name does not exist", code: "42703" });
      const a = m.affiliates.get(userId);
      return a ? { ...a } : null;
    },
    async findAffiliate(name) {
      const a = [...m.affiliates.values()].find((x) => x.name === name);
      return a ? { ...a } : null;
    },
    async listAffiliates() {
      return [...m.affiliates.values()].map((a) => ({ ...a, email: a.userId.replace(/^dev-/, ""), person: profile(a.userId).name }));
    },
    async joinAffiliates(userId, name, terms) {
      if (m.affiliates.has(userId)) return "in";
      if (await this.findAffiliate(name)) return "taken";
      m.affiliates.set(userId, { userId, name, terms, joinedAt: new Date().toISOString(), closedAt: null, paused: false });
      return "ok";
    },
    async closeAffiliate(userId, how) {
      const a = m.affiliates.get(userId);
      if (a) Object.assign(a, { closedAt: how && new Date().toISOString(), paused: how === "paused" });
    },
    async getReferral(referredId) {
      if (referredId.includes("nocolumns")) throw fault({ message: "column referrals.customer_id does not exist", code: "42703" });
      const r = [...m.referrals.values()].find((x) => x.referredId === referredId);
      return r ? { ...r } : null;
    },
    async setReferrer(referredId, referrerId) {
      if (referrerId === referredId) return false;
      const had = await this.getReferral(referredId);
      if (had && had.status !== "pending") return false;
      if (had) m.referrals.delete(had.id);
      if (referrerId === null) return true;
      const none = { earnedAt: null, creditedAt: null, paidBy: null, creditRef: null, customerId: null, pence: null, reward: null, plan: null, voidedAt: null, voidWhy: null, takenOff: null };
      const id = had?.id ?? crypto.randomUUID();
      m.referrals.set(id, { ...none, id, referrerId, referredId, status: "pending", createdAt: had?.createdAt ?? new Date().toISOString() });
      return true;
    },
    async earnReferral(referredId, { at, ...sale }) {
      const r = [...m.referrals.values()].find((x) => x.referredId === referredId && x.status === "pending");
      if (r) Object.assign(r, sale, { status: "earned", earnedAt: at });
      return !!r;
    },
    async listReferrals(referrerId) {
      return [...m.referrals.values()].filter((x) => !referrerId || x.referrerId === referrerId).map((x) => ({ ...x }));
    },
    async voidReferral(id, why) {
      const r = m.referrals.get(id);
      if (r && !r.voidedAt) Object.assign(r, { voidedAt: new Date().toISOString(), voidWhy: why });
    },
    async payAffiliates(by, rows, now = new Date()) {
      // As pay_affiliates does in the database: all of them, or none.
      const can = ({ id, off }: PaidRow) => {
        const r = m.referrals.get(id);
        return off ? r?.status === "credited" && !!r.voidedAt && !r.takenOff : r?.status === "earned";
      };
      if (!rows.some((r) => !r.off) || new Set(rows.map((r) => r.id)).size !== rows.length || !rows.every(can)) return false;
      const at = now.toISOString();
      for (const { id, ref, off } of rows) Object.assign(m.referrals.get(id)!, off ? { takenOff: ref } : { status: "credited", creditedAt: at, creditRef: ref, paidBy: by });
      return true;
    },
    async unpayAffiliate(ref) {
      // As unpay_affiliate does in the database.
      const all = [...m.referrals.values()], made = all.filter((r) => r.creditRef === ref);
      if (!made.length || made.some((r) => r.takenOff)) return false;
      for (const r of made) Object.assign(r, { status: "earned", creditedAt: null, creditRef: null, paidBy: null });
      for (const r of all) if (r.takenOff === ref) r.takenOff = null;
      return true;
    },

    /* admin */
    async isAdmin(userId) {
      return (m.admins ??= new Set()).has(userId);
    },
    async adminRows(actorId, table, since) {
      if (!(m.admins ??= new Set()).has(actorId)) throw new Error("forbidden");
      return memAdminRows(m, table, since) as AdminRows<typeof table>;
    },
    async adminAccounts(actorId, opts) {
      if (!(m.admins ??= new Set()).has(actorId)) throw new Error("forbidden");
      return memAdminAccounts(m, opts);
    },
    async adminPublishNumbers(actorId) {
      if (!(m.admins ??= new Set()).has(actorId)) throw new Error("forbidden");
      const perPerson = new Map<string, number>();
      for (const e of m.exhbts.values()) if (e.publishedAt) perPerson.set(e.userId, (perPerson.get(e.userId) ?? 0) + 1);
      const counts = [...perPerson.values()];
      return { accounts: memAccounts(m).length, first: counts.filter((c) => c >= 1).length, second: counts.filter((c) => c >= 2).length, partial: false };
    },
    async adminAccount(actorId, userId) {
      if (!(m.admins ??= new Set()).has(actorId)) throw new Error("forbidden");
      return memAdminAccount(m, userId);
    },
  };
}

/** Development and tests only: give a user a plan without Stripe (app/dev/plan). */
export function setPlanForDevelopment(userId: string, plan: Plan) {
  if (process.env.NODE_ENV === "production") throw new Error("Development only.");
  (g.__exhbtMem ??= newMem()).plans ??= new Map();
  g.__exhbtMem!.plans.set(userId, plan);
}

/**
 * Development only: sets an exhbt's two stored copies exactly as given, without reading them into
 * the current shape. app/dev/portfolio uses it to store an exhbt the way rows saved before
 * sections (decision 0015) sit in the database, so the path old exhbts take is seen and tested.
 */
export function setStoredCopiesForDevelopment(id: string, copies: { doc: unknown; published: unknown }) {
  if (process.env.NODE_ENV === "production") throw new Error("Development only.");
  const e = g.__exhbtMem?.exhbts.get(id);
  if (!e) throw new Error("No such project.");
  Object.assign(e, { doc: structuredClone(copies.doc), published: structuredClone(copies.published) });
}

/** Development and tests only: gives somebody a trial with these dates, in place of any they had, or takes it away (app/dev/trial). */
export function setTrialForDevelopment(userId: string, trial: PlanTrial | null) {
  if (process.env.NODE_ENV === "production") throw new Error("Development only.");
  const m = (g.__exhbtMem ??= newMem());
  m.trials ??= new Map();
  if (trial) m.trials.set(userId, trial);
  else m.trials.delete(userId);
}

/** Read-only view of the in-memory store, for the dev pages and tests. */
export function memorySnapshot() {
  return g.__exhbtMem;
}

/* admin: the in-memory reads (development and tests). The Supabase ones are lib/admin-supabase.ts. */

type MemAccount = { id: string; email: string; createdAt: string };

/** Every account the in-memory store has seen a trace of, with the earliest time it appears. */
function memAccounts(m: Mem): MemAccount[] {
  const first = new Map<string, string>();
  const see = (id: string | null | undefined, at: string | undefined) => {
    if (!id) return;
    const t = at ?? new Date().toISOString();
    const old = first.get(id);
    if (!old || t < old) first.set(id, t);
  };
  for (const id of m.profiles.keys()) see(id, undefined);
  for (const id of m.plans.keys()) see(id, undefined);
  for (const id of m.admins ?? []) see(id, undefined);
  for (const r of m.roadmaps.values()) see(r.userId, r.createdAt);
  for (const e of m.exhbts.values()) see(e.userId, e.updatedAt);
  for (const s of m.subscriptions.values()) see(s.userId, s.lastEventAt ?? undefined);
  for (const e of m.events) if (e.userId && !VISITORS_EVENTS.includes(e.name)) see(e.userId, e.at);
  return [...first.entries()].map(([id, createdAt]) => ({ id, email: emailFromDevUser(id) ?? id, createdAt }));
}

/** Subscriptions as admin sees them: the real ones, plus one per development plan override. */
function memSubs(m: Mem) {
  const subs = [...m.subscriptions.values()].map((s) => ({
    userId: s.userId,
    plan: s.plan,
    status: s.status,
    subscriptionId: s.subscriptionId as string | null,
    customerId: s.customerId,
    createdAt: s.lastEventAt ?? "1970-01-01T00:00:00.000Z",
  }));
  for (const [userId, plan] of m.plans) {
    if (plan !== "free") subs.push({ userId, plan, status: "active", subscriptionId: "dev-override", customerId: null, createdAt: new Date().toISOString() });
  }
  return subs;
}

function memAdminRows(m: Mem, table: AdminTable, since: string | null): AdminRows<AdminTable> {
  const after = (at: string | null | undefined) => !since || (at ?? "") >= since;
  const now = new Date().toISOString();
  const rows = ((): unknown[] => {
    switch (table) {
      case "profiles":
        return memAccounts(m).map((a) => ({ ...a, username: m.profiles.get(a.id)?.username ?? null, role: m.admins?.has(a.id) ? "exhbt_admin" : "user", institutionActive: false }));
      case "subscriptions":
        return memSubs(m);
      case "roadmaps":
        return [...m.roadmaps.values()]
          .filter((r) => after(r.createdAt))
          .map((r) => ({ id: r.id, userId: r.userId, createdAt: r.createdAt, ideasFailedAt: r.ideasFailedAt, swaps: r.projectSwapsUsed }));
      case "exhbts":
        // Its last save stands in for the day it was made, as it has since the store kept no such day.
        return [...m.exhbts.values()]
          .filter((e) => after(e.updatedAt) || after(e.publishedAt))
          .map((e) => ({ id: e.id, userId: e.userId, status: e.status, createdAt: e.updatedAt, publishedAt: e.publishedAt, format: e.doc.format ?? null }));
      case "events":
        return m.events
          .filter((e) => !VISITORS_EVENTS.includes(e.name) && after(e.at))
          .map((e) => ({
            name: e.name,
            userId: e.userId,
            at: e.at,
            cached: typeof e.props.cached === "boolean" ? e.props.cached : null,
            project: typeof e.props.project === "boolean" ? e.props.project : null,
            reason: typeof e.props.reason === "string" ? e.props.reason : null,
            subscription: typeof e.props.subscription === "string" ? e.props.subscription : null,
            inputTokens: typeof e.props.inputTokens === "number" ? e.props.inputTokens : null,
            outputTokens: typeof e.props.outputTokens === "number" ? e.props.outputTokens : null,
          }));
      case "pageViews":
        return m.events
          .filter((e) => e.name === "page_view" && after(e.at))
          .map((e) => ({ at: e.at, path: String(e.props.path ?? "/"), referrer: String(e.props.referrer ?? ""), isPortfolio: e.props.is_portfolio === true, from: typeof e.props.from === "string" ? e.props.from : null, via: String(e.props.via ?? ""), missing: e.props.missing === true }));
      case "pagePresses":
        return m.events.filter((e) => e.name === "page_next" && after(e.at)).map((e) => ({ at: e.at, from: String(e.props.from ?? ""), to: String(e.props.to ?? "") }));
      case "landingSignups":
        return m.events.filter((e) => e.name === "landing_signup" && after(e.at)).map((e) => ({ at: e.at, page: String(e.props.page ?? "") }));
      case "aiCalls":
        return m.aiCalls
          .filter((c) => after(c.at ?? now))
          .map((c) => ({ userId: c.userId, step: c.step, model: c.model, inputTokens: c.inputTokens, outputTokens: c.outputTokens, costUsd: c.costUsd, at: c.at ?? now }));
      case "ideas":
        return [...m.ideas.entries()]
          .flatMap(([roadmapId, list]) => list.map((i) => ({ at: m.roadmaps.get(roadmapId)?.createdAt ?? now, source: i.source })))
          .filter((i) => after(i.at));
      case "savedIdeas":
        return [...m.savedIdeas.values()].filter((i) => after(i.createdAt)).map((i) => ({ at: i.createdAt }));
      case "referrals":
        return [...m.referrals.values()]
          .filter((r) => after(r.createdAt))
          .map((r) => ({ id: r.id, referrerId: r.referrerId, referredId: r.referredId, status: r.status, createdAt: r.createdAt }));
      case "waitlist":
        return m.waitlist.filter((w) => after(w.at ?? now)).map((w) => ({ email: w.email, interest: w.interest, source: w.source, at: w.at ?? null }));
      case "leads":
        return (m.leads as { name: string; email: string; institution: string; at?: string }[])
          .filter((l) => after(l.at ?? now))
          .map((l) => ({ name: l.name, email: l.email, institution: l.institution, at: l.at ?? null }));
      case "jobLinks":
        return [...m.jobLinks.values()].map((l) => ({ userId: l.userId, status: l.status, views: l.viewCount, createdAt: l.createdAt }));
      case "members":
        return [...m.members.values()].map((x) => ({ exhbtId: x.exhbtId, userId: x.userId, addedAt: x.addedAt }));
      case "invites":
        return [...m.invites.values()].map((i) => ({ accepted: Boolean(i.acceptedAt), cancelled: Boolean(i.cancelledAt), createdAt: i.createdAt }));
      case "files":
        return [...m.files.values()].map((f) => ({ bucket: f.bucket, bytes: f.bytes }));
      case "matches":
        return [...m.matches.values()].filter((x) => after(x.createdAt)).map((x) => ({ id: x.id, outcome: x.outcome, createdAt: x.createdAt }));
      case "looks":
        return [...m.profiles.values()].map((p) => ({ themeId: p.themeId ?? null, refresh: p.layout?.refresh?.said ?? null }));
    }
  })();
  return { rows: rows as never, truncated: false };
}

function memAccountRow(m: Mem, a: MemAccount): AdminAccountRow {
  const mine = memSubs(m).filter((s) => s.userId === a.id).reverse();
  const { plan, comp } = accountPlan(mine, false, LIVE_SUBSCRIPTION_STATUSES);
  const roadmaps = [...m.roadmaps.values()].filter((r) => r.userId === a.id);
  const exhbts = [...m.exhbts.values()].filter((e) => e.userId === a.id);
  const times = [...roadmaps.map((r) => r.createdAt), ...exhbts.map((e) => e.updatedAt), ...m.events.filter((e) => e.userId === a.id && !VISITORS_EVENTS.includes(e.name)).map((e) => e.at)];
  return {
    id: a.id,
    email: a.email,
    createdAt: a.createdAt,
    plan,
    comp,
    username: m.profiles.get(a.id)?.username ?? null,
    roadmaps: roadmaps.length,
    exhbts: exhbts.length,
    published: exhbts.filter((e) => e.status === "published").length,
    lastEvent: m.events.filter((e) => e.userId === a.id && saysSomething(e.name)).sort((x, y) => x.at.localeCompare(y.at)).at(-1)?.name ?? null,
    lastActive: times.sort().at(-1) ?? null,
  };
}

function memAdminAccounts(m: Mem, opts: AdminAccountsAsk): AdminAccountsPage {
  const q = cleanQuery(opts.q);
  const all = memAccounts(m)
    .filter((a) => !opts.ids || opts.ids.includes(a.id))
    .filter((a) => !q || a.email.toLowerCase().includes(q) || (m.profiles.get(a.id)?.username ?? "").includes(q))
    .sort((x, y) => y.createdAt.localeCompare(x.createdAt) || x.id.localeCompare(y.id));
  const page = Math.max(1, opts.page);
  const slice = all.slice((page - 1) * opts.pageSize, page * opts.pageSize);
  return { rows: slice.map((a) => memAccountRow(m, a)), total: all.length, page, pageSize: opts.pageSize };
}

function memAdminAccount(m: Mem, userId: string): AdminAccountDetail | null {
  const a = memAccounts(m).find((x) => x.id === userId);
  if (!a) return null;
  const files = [...m.files.values()].filter((f) => f.userId === userId);
  const calls = m.aiCalls.filter((c) => c.userId === userId);
  return {
    ...memAccountRow(m, a),
    role: m.admins?.has(userId) ? "exhbt_admin" : "user",
    roadmapList: [...m.roadmaps.values()]
      .filter((r) => r.userId === userId)
      .map((r) => ({ id: r.id, createdAt: r.createdAt, ideasFailed: Boolean(r.ideasFailedAt) }))
      .sort((x, y) => y.createdAt.localeCompare(x.createdAt)),
    exhbtList: [...m.exhbts.values()].filter((e) => e.userId === userId).map((e) => ({ id: e.id, status: e.status, createdAt: e.updatedAt })),
    events: m.events
      .filter((e) => e.userId === userId && !VISITORS_EVENTS.includes(e.name))
      .map((e) => ({ name: e.name, at: e.at }))
      .sort((x, y) => y.at.localeCompare(x.at))
      .slice(0, 100),
    aiCalls: calls.length,
    aiCostUsd: calls.reduce((n, c) => n + c.costUsd, 0),
    files: files.length,
    fileBytes: files.reduce((n, f) => n + f.bytes, 0),
  };
}

/** Development and tests only: makes an account an exhbt_admin without touching the database (app/dev/admin). */
export function setAdminForDevelopment(userId: string, admin = true) {
  if (process.env.NODE_ENV === "production") throw new Error("Development only.");
  const mem = (g.__exhbtMem ??= newMem());
  mem.admins ??= new Set();
  if (admin) mem.admins.add(userId);
  else mem.admins.delete(userId);
}
