import type { Plan } from "./entitlements";
import type { LayoutReason } from "./exhbt/drafted";
import type { HomeProject } from "./portfolio-home";

/**
 * What the server and the start at /build say to each other (decision 0045). Types, one figure and one address, so the browser
 * can import it. Its server side is lib/start-account.ts, lib/start-draft.ts, app/api/build/* and app/(start)/build/server.ts.
 */

/** The most names one link check may hold. */
export const LINK_NAMES_MAX = 4;

/** Where signing in comes back to: the start, ready to build. `for` says which answers it was asked for, so nobody else's are taken for theirs. */
export const backToBuild = (buildId: string) => `/build?step=make&for=${buildId}`;

/**
 * One name's answer. "yours": the signed-in person has it, or had it and it still leads to them. "not-free" is all that
 * is said of a name someone holds, one we keep back and one that can't be a link, so nobody can tell which it is.
 */
export type LinkAnswer = "free" | "yours" | "not-free";
/** POST /api/build/link { names }: each different name once, trimmed and in lower case, in the order sent. */
export type LinkChecked = { names: { name: string; answer: LinkAnswer }[] };

/**
 * Why a draft can't be written now.
 *  - "used": this plan's drafts for the last 30 days are used. `freeAt` says when one frees up.
 *  - "room": the plan has no room for another project.
 *  - "connection": this connection has begun as many drafts as Free allows in a day (lib/connection-limit.ts).
 */
export type NoDraft = "used" | "room" | "connection";
/** `reason` is a sentence to show, already in the site's words. `freeAt` is an ISO time, for "used" only. */
export type DraftRoom = { ok: true } | { ok: false; why: NoDraft; reason: string; freeAt: string | null };

/** What a signed-in person's account holds: GET /api/build/state, and `account` on the page. */
export type StartAccount = {
  /** Whose it is, so the browser's copy can tell when somebody else has signed in. Never shown. */
  id: string;
  /** "" when they have none. */
  name: string;
  /** The lines under Education on their page. */
  studies: string[];
  /** The job or industry they want, as they told us. Private: draw it only on the owner's own screens. "" for none. */
  aim: string;
  hasPhoto: boolean;
  username: string | null;
  plan: Plan;
  /** Whether they can start the free trial (decision 0069). */
  trial: boolean;
  /** Whether they may claim a link now. */
  link: { ok: true } | { ok: false; reason: string };
  /** How many projects they have, drafts included, and the newest. `at` is an ISO time. */
  projects: number;
  newest: { id: string; title: string; at: string } | null;
  /** Room for another project, written by hand or by the AI. */
  room: { ok: true } | { ok: false; reason: string };
  draft: DraftRoom;
  storageLeftBytes: number;
  perFileBytes: number;
};

/** What became of a buildId: nothing made, a draft being written now, or the project it made. */
export type BuildFound = { state: "none" } | { state: "writing" } | { state: "done"; id: string };
/** GET /api/build/state, and with ?build=<buildId> what became of that build (else null). */
export type StartState = StartAccount & { build: BuildFound | null };

/** Everything /build hands components/start/Start.tsx. The page redirects nobody: the client decides once it has read the browser's copy. */
export type StartKnown = {
  /** Null when signed out. */
  account: StartAccount | null;
  /** Whether anyone can pay now (lib/stripe.ts). */
  paymentsOpen: boolean;
  /** Whether the free trial is here at all (lib/trial-switch.ts): a new account can have one. */
  trial: boolean;
  /** Whether Google can be offered (lib/google-login-server.ts). */
  google: boolean;
  /** The job of the roadmap they came from (/build?from=roadmap&roadmap=<id>), when this browser may open it. */
  roadmapJob: string | null;
};

/** Why POST /api/exhbts/draft was refused, beside its `error` sentence. On every refusal, whatever the switches say. */
export type DraftRefusal =
  | NoDraft
  /** This build is being written now, here or in another tab: ask GET /api/build/state?build=<buildId>. */
  | "writing"
  /** Another draft of theirs is being written now, so this one waits (takeDraftPlace, lib/drafting.ts). Nothing was used up. */
  | "running"
  /** Two different drafts crossed and neither was kept. Nothing was used up. */
  | "crossed"
  /** The AI failed, or took over two minutes. Nothing was used up. */
  | "ai"
  /** Too many failed calls today. */
  | "failures"
  /** Too little to write from: fewer than MIN_WORDS (lib/draft-limits.ts). */
  | "thin"
  /** Signed out. */
  | "session"
  /** A link that isn't https, a project that can't be drafted into, or a request that wasn't whole. */
  | "input";

/** The rest of the project, in plain words, for the small pieces beside the key figure and the lines under them. Empty parts are left out. */
export type StartWork = { steps: string[]; findings: string[]; next: string };

/** POST /api/exhbts/draft with a buildId. `home` is the project as PortfolioHome draws it. */
export type StartDraft = {
  id: string;
  unverified: string[];
  format: string;
  formatReason: LayoutReason;
  home: HomeProject;
  work: StartWork;
  /**
   * Counted by code: the different numbers in the write-up, how many of those aren't in the person's material, and how
   * many wait for the person to check (thingsLeft, lib/exhbt/numbers.ts), which the last screen has to say.
   */
  numbers: { found: number; flagged: number; toCheck: number };
  /** Whether this person gets the new graphs, so one is made from their files (decision 0046). Left out when they don't. */
  graphs?: true;
};
