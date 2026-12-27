"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin";
import { matchExhbtsToJob } from "@/lib/ai/job-match";
import { getCurrentUser } from "@/lib/auth";
import { LOGGED_OUT_SAVE } from "@/lib/auth-errors";
import { EXHBTS_PER_JOB_LINK, PLAN_NAMES, type Plan } from "@/lib/entitlements";
import { cleanJobIntro, EDITOR_NOT_SERVED, jobIntroProblem, nextJobPicks, pickAgain } from "@/lib/job-link-edit";
import { isJobLinkId, pickableExhbts, toCandidate } from "@/lib/job-links";
import { fetchListing, urlProblem, type ListingResult } from "@/lib/jobs/fetch-listing";
import { readCards } from "@/lib/jobs/cards";
import type { JobCard } from "@/lib/jobs/lines";
import { MAX_LISTING_CHARS, listingTextProblem } from "@/lib/jobs/listing-text";
import { INTRO_MAX_CHARS } from "@/lib/jobs/limits";
import { editExtras, type PickEdit } from "@/lib/jobs/pick";
import { recordCopy } from "@/lib/opened/server";
import { linesHere, openedHere, tilesHere } from "@/lib/pages-here-server";
import { canMakeJobLinks, getPlan, limitsFor } from "@/lib/plan";
import { portfolioKind } from "@/lib/portfolio-kind-server";
import { isPhase2Enabled } from "@/lib/site";
import { jobLinkSlug, takenSlugs, type SlugStyle } from "@/lib/slugs";
import { getStore, type JobLink, type JobLinkPick } from "@/lib/store";
import { recordAIFailure, tooManyFailures, TOO_MANY_FAILURES } from "@/lib/ai-failures";

/**
 * Everything that changes a job link, from /job-links, /job-links/new and the edit page.
 * Every rule is checked here, on the server: the pages only show them.
 */

async function signedIn(next = "/job-links") {
  if (!isPhase2Enabled()) notFound();
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

/** Their link, or the list page when it isn't theirs (or is gone, or the id cannot be a link's: isJobLinkId). */
async function ownLink(id: string): Promise<{ userId: string; link: JobLink }> {
  const user = await signedIn(`/job-links/${id}`);
  if (!isJobLinkId(id)) redirect("/job-links");
  const link = await getStore().getJobLink(id);
  if (!link || link.userId !== user.id) redirect("/job-links");
  return { userId: user.id, link };
}

/** Changes need a plan with job links. Turning a link off and deleting it never do. */
async function requireJobLinks(userId: string, back: string) {
  if (!limitsFor(await getPlan(userId)).jobLinks) redirect(`${back}?error=plan`);
}

function done(id: string, flag?: string): never {
  revalidatePath("/job-links");
  revalidatePath(`/job-links/${id}`);
  redirect(`/job-links/${id}${flag ? `?${flag}` : ""}`);
}

/** "Use a link": reads the advert so the person can check the text before matching. */
export async function readListing(url: string): Promise<ListingResult> {
  const user = await signedIn("/job-links/new");
  if (!limitsFor(await getPlan(user.id)).jobLinks) return { ok: false, reason: "Job links come with Max." };
  const problem = urlProblem(String(url ?? ""));
  if (problem) return { ok: false, reason: problem };
  return fetchListing(String(url), user.id);
}

export type CreateJobLinkInput = {
  company: string;
  roleTitle: string;
  description: string;
  listingUrl?: string | null;
  slugStyle: SlugStyle;
};
/** `edit`: where to go next, when it isn't the link's own page. */
export type CreateJobLinkResult = { ok: true; id: string; edit?: string } | { ok: false; error: string; upgrade?: boolean };

const clean = (s: unknown, max: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/**
 * Matches the description against their live exhbts and saves the link, switched on. With tiles on (lib/pages-here-server.ts) the
 * link's page is one of tiles, whose matches the student checks before it goes out: it is saved off, and Copy link turns it
 * on (turnOnJobLink).
 */
export async function createJobLink(input: CreateJobLinkInput): Promise<CreateJobLinkResult> {
  const user = await signedIn("/job-links/new");
  const store = getStore();
  const company = clean(input.company, 120);
  const roleTitle = clean(input.roleTitle, 120);
  const description = String(input.description ?? "").trim().slice(0, MAX_LISTING_CHARS);
  const slugStyle: SlugStyle = input.slugStyle === "clean" ? "clean" : "suffix";
  const listingUrl = input.listingUrl && !urlProblem(input.listingUrl) ? input.listingUrl.trim().slice(0, 2000) : null;

  if (!company) return { ok: false, error: "Add the company's name." };
  if (!roleTitle) return { ok: false, error: "Add the role title." };
  if (listingTextProblem(description)) {
    return { ok: false, error: "Paste the whole job description: what the role involves and what they're looking for." };
  }

  const [plan, active] = await Promise.all([getPlan(user.id), store.countActiveJobLinks(user.id)]);
  const verdict = canMakeJobLinks(plan, active);
  if (!verdict.ok) return { ok: false, error: verdict.reason, upgrade: Boolean(verdict.upgradeTo) };

  const exhbts = await pickableExhbts(user.id);
  if (exhbts.length === 0) return { ok: false, error: "Publish a project first. A job link shows your live projects." };

  if (await tooManyFailures("job_match", { userId: user.id })) return { ok: false, error: TOO_MANY_FAILURES };
  const tiles = await tilesHere();
  let match;
  try {
    match = await matchExhbtsToJob({ company, roleTitle, description, candidates: exhbts.map((e) => toCandidate(e, tiles)), ...(tiles ? { tiles } : {}) });
  } catch (e) {
    await recordAIFailure("job_match", { userId: user.id }, e);
    return { ok: false, error: "We couldn't pick your projects just now. Try again in a moment." };
  }
  await store.logAICall({
    userId: user.id,
    step: "link_ranking",
    model: match.model,
    inputTokens: match.inputTokens,
    outputTokens: match.outputTokens,
    costUsd: match.costUsd,
  });

  const slug = jobLinkSlug(company, slugStyle, await takenSlugs(user.id));
  const id = await store.createJobLink({
    userId: user.id,
    company,
    roleTitle,
    slug,
    slugStyle,
    intro: match.intro.slice(0, INTRO_MAX_CHARS),
    picks: match.picks,
    listingText: description,
    listingUrl,
    ...(tiles ? { status: "off" as const, matched: match.picks.map((p) => p.exhbtId), ...(match.missing ? { missing: match.missing } : {}) } : {}),
  });
  await store.logEvent("job_link_created", user.id, { slugStyle, picks: match.picks.length, fromUrl: Boolean(listingUrl) });
  revalidatePath("/job-links");
  const page = tiles && (await portfolioKind(await isAdmin(user))) === "page";
  return { ok: true, id, ...(page ? { edit: `/portfolio?job=${id}` } : {}) };
}

/** Moves a pick one place up (-1) or down (1). */
export async function moveJobLinkPick(id: string, exhbtId: string, by: -1 | 1) {
  const { userId, link } = await ownLink(id);
  await requireJobLinks(userId, `/job-links/${id}`);
  const picks = [...link.picks];
  const i = picks.findIndex((p) => p.exhbtId === exhbtId);
  const j = i + by;
  if (i >= 0 && j >= 0 && j < picks.length) {
    [picks[i], picks[j]] = [picks[j]!, picks[i]!];
    await getStore().updateJobLink(id, userId, { picks });
  }
  done(id);
}

export async function removeJobLinkPick(id: string, exhbtId: string) {
  const { userId, link } = await ownLink(id);
  await requireJobLinks(userId, `/job-links/${id}`);
  await getStore().updateJobLink(id, userId, { picks: link.picks.filter((p) => p.exhbtId !== exhbtId) });
  done(id);
}

/**
 * Puts another live exhbt in a pick's place (from a form: `to`), or adds one when `from` is empty. It comes with the
 * reason this link had for it, and its match and its tile, if it was picked here before, else none; the pick it replaces
 * keeps its own too.
 */
export async function swapJobLinkPick(id: string, from: string | null, formData: FormData) {
  const { userId, link } = await ownLink(id);
  await requireJobLinks(userId, `/job-links/${id}`);
  const to = String(formData.get("to") ?? "");
  const live = new Set((await pickableExhbts(userId)).map((e) => e.id));
  if (!live.has(to) || link.picks.some((p) => p.exhbtId === to)) done(id);
  const added: JobLinkPick = pickAgain(link, to);
  let picks: JobLinkPick[];
  if (from) picks = link.picks.map((p) => (p.exhbtId === from ? added : p));
  else if (link.picks.length < EXHBTS_PER_JOB_LINK) picks = [...link.picks, added];
  else picks = link.picks;
  await getStore().updateJobLink(id, userId, { picks });
  done(id);
}

/** The intro from the link's own page, kept in paragraphs and held to the limit as the portfolio editor's save does (lib/job-link-edit.ts). */
export async function saveJobLinkIntro(id: string, formData: FormData) {
  const { userId } = await ownLink(id);
  await requireJobLinks(userId, `/job-links/${id}`);
  const raw = String(formData.get("intro") ?? "");
  if (jobIntroProblem(raw)) done(id, "error=intro");
  await getStore().updateJobLink(id, userId, { intro: cleanJobIntro(raw) });
  done(id, "saved=intro");
}

/** A new address in the other style: clean (`lloyds`) or suffixed (`lloyds-x7k2`). The old one stops working. */
export async function setJobLinkSlugStyle(id: string, style: SlugStyle) {
  const { userId, link } = await ownLink(id);
  await requireJobLinks(userId, `/job-links/${id}`);
  const slugStyle: SlugStyle = style === "clean" ? "clean" : "suffix";
  if (slugStyle !== link.slugStyle) {
    const slug = jobLinkSlug(link.company, slugStyle, await takenSlugs(userId, { exceptJobLinkId: id }));
    await getStore().updateJobLink(id, userId, { slug, slugStyle });
  }
  done(id, "saved=address");
}

/** Whether this link may go live: a plan with job links, and room for one more live. */
const mayTurnOn = async (userId: string) => canMakeJobLinks(await getPlan(userId), await getStore().countActiveJobLinks(userId));

export async function setJobLinkStatus(id: string, status: "live" | "off") {
  const { userId, link } = await ownLink(id);
  const store = getStore();
  if (status === "live" && link.status !== "live") {
    const verdict = await mayTurnOn(userId);
    if (!verdict.ok) done(id, verdict.upgradeTo ? "error=plan" : "error=limit");
  }
  await store.updateJobLink(id, userId, { status: status === "live" ? "live" : "off" });
  done(id);
}

/** What turning a link on says when their plan has no room for one more. */
const NO_ROOM = "You have as many live links as your plan allows. Turn another one off first.";
export type TurnOnResult = JobLinkPageResult | { ok: false; error: string; upgradeTo: Plan };
/**
 * The editor's Copy link, on a link that is off: stores its page as the editor has it, so nothing goes out that the student
 * has just cleared, then turns it on by the rule its own page's button has (mayTurnOn). It answers rather than redirecting,
 * so the editor stays where it is, and revalidates nothing (saveJobLinkPage, below, whose checks come first).
 */
export async function turnOnJobLink(id: string, edit: JobLinkPageEdit): Promise<TurnOnResult> {
  const saved = await saveJobLinkPage(id, edit);
  if (!saved.ok) return saved;
  const store = getStore();
  const link = await store.getJobLink(id);
  if (!link) return { ok: false, error: LINK_GONE, gone: true };
  if (link.status !== "live") {
    const verdict = await mayTurnOn(link.userId);
    if (!verdict.ok) return verdict.upgradeTo ? { ok: false, error: verdict.reason, upgradeTo: verdict.upgradeTo } : { ok: false, error: NO_ROOM };
    if (!(await store.updateJobLink(id, link.userId, { status: "live" }))) return { ok: false, error: LINK_GONE, gone: true };
  }
  return { ok: true, savedAt: new Date().toISOString() };
}

/**
 * The editor's Copy link has put this link's address on the clipboard (decision 0059). Kept once a day, only where they have
 * that part, and never awaited: it says nothing when it isn't kept.
 */
export async function noteJobLinkCopied(id: string): Promise<void> {
  const user = isPhase2Enabled() ? await getCurrentUser() : null;
  if (!user || !isJobLinkId(id) || !(await openedHere())) return;
  const link = await getStore().getJobLink(id);
  if (link?.userId === user.id) await recordCopy(link);
}

/** The student's answer to one match, from the link's own page: whether their project shows the advert's words. The page is read again where it stands. */
export async function answerJobMatch(id: string, exhbtId: string, yes: boolean) {
  const { userId, link } = await ownLink(id);
  await requireJobLinks(userId, `/job-links/${id}`);
  await getStore().updateJobLink(id, userId, { picks: link.picks.map((p) => (p.exhbtId === exhbtId ? { ...p, ...editExtras(p, { yes: yes === true }) } : p)) });
  revalidatePath(`/job-links/${id}`);
}

export async function deleteJobLink(id: string) {
  const user = await signedIn("/job-links");
  // An id that cannot be a link's gets ownLink's answer before the store is asked: the Supabase store throws on it.
  if (!isJobLinkId(id)) redirect("/job-links");
  await getStore().deleteJobLink(id, user.id);
  revalidatePath("/job-links");
  redirect("/portfolio#job-links");
}

/**
 * The editor's draft of a link's page. Each pick comes with its reason, which the save never reads: the link's own is stored
 * (nextJobPicks). It may also carry the student's answer to its match, its size and what its tile shows; one that isn't sent
 * keeps what is stored, so an editor that knows nothing of tiles loses none of it, and null takes it away. `lines` are the lines
 * for this job (decision 0067), the whole list of them: not sent, they stay as they are stored too.
 */
export type JobLinkPageEdit = { picks: ({ exhbtId: string; reason: string } & PickEdit)[]; intro: string; lines?: JobCard[] };
/**
 * `savedAt` is the server's time once the link is stored: the editor's gate will not open on data loaded before it.
 * `gone`: the link is not there to save to (deleted, in another tab or on its own page, or never this person's), so the
 * editor stops sending its page and carries on with the others.
 */
export type JobLinkPageResult = { ok: true; savedAt: string } | { ok: false; error: string; gone?: true };

/** The most a save may carry: far more than a page ever sends, so a forged one is turned away before it is read. */
const MOST_PICKS_SENT = 50;
const MOST_INTRO_SENT = 4000;
const MOST_REASON_SENT = 2000;
const MOST_CARDS_SENT = 60;

/** What the save says of a link that is not there: the same whether it was deleted or is someone else's, so it tells nobody which. */
const LINK_GONE = "This job link has gone. Reload the page to see your links.";

/**
 * The portfolio editor's save for one job link, its page edited where it sits (decision 0031): the picks in
 * their new order, with any taken out or picked, and the intro. It is the editor's alone, so it answers
 * EDITOR_NOT_SERVED to anyone the editor is not served to, by the check /portfolio makes to serve it, before
 * the link, or anything of it, is read (the session and the person's role are read first: that check needs
 * them): while the switch is at "steps", a request built by hand gets no further than that. The
 * editor sends it as it sends the portfolio, the newest whole state shortly after the last change, so the
 * rules are checked on the whole of it here: their own link, a plan with job links, an exhbt added only
 * while it is live, each once, at most EXHBTS_PER_JOB_LINK, a pick's reason the link's own, never the request's
 * (lib/job-link-edit.ts), the intro within INTRO_MAX_CHARS. It answers rather than redirecting, so the
 * editor stays on the page, and revalidates nothing, which would draw the editor's page again under the
 * cursor (the portfolio's own save skips it for the same reason).
 */
export async function saveJobLinkPage(id: string, edit: JobLinkPageEdit): Promise<JobLinkPageResult> {
  if (!isPhase2Enabled()) return { ok: false, error: "This isn't available yet." };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: LOGGED_OUT_SAVE };
  // The save is the editor's alone, so it is only for someone the editor is served to, by /portfolio's own check.
  if ((await portfolioKind(await isAdmin(user))) !== "page") return { ok: false, error: EDITOR_NOT_SERVED };
  if (!isJobLinkId(id)) return { ok: false, error: LINK_GONE, gone: true };
  const store = getStore();
  const link = await store.getJobLink(id);
  if (!link || link.userId !== user.id) return { ok: false, error: LINK_GONE, gone: true };
  if (!limitsFor(await getPlan(user.id)).jobLinks) return { ok: false, error: `Changing job links comes with ${PLAN_NAMES.max}.` };
  const picks = edit && Array.isArray(edit.picks) ? edit.picks : null;
  if (
    !picks ||
    picks.length > MOST_PICKS_SENT ||
    picks.some((p) => typeof p?.reason === "string" && p.reason.length > MOST_REASON_SENT) ||
    typeof edit.intro !== "string" ||
    edit.intro.length > MOST_INTRO_SENT ||
    (edit.lines !== undefined && (!Array.isArray(edit.lines) || edit.lines.length > MOST_CARDS_SENT))
  ) {
    return { ok: false, error: "That change could not be read. Reload the page and try again." };
  }
  const live = new Set((await pickableExhbts(user.id)).map((e) => e.id));
  // Of each pick its exhbt, the answer to its match, its size and its view are read: its reason and its match are the link's
  // own (nextJobPicks), whatever the request sends with it.
  const next = nextJobPicks(
    link.picks,
    link.reasons,
    picks.map((p) => ({ exhbtId: String(p?.exhbtId ?? ""), yes: p?.yes, size: p?.size, shows: p?.shows })),
    live,
    link.kept,
  );
  if (!next.ok) return next;
  const problem = jobIntroProblem(edit.intro);
  if (problem) return { ok: false, error: problem };
  // Someone who hasn't got the lines for a job changes none: what is stored stays. Only what a card may hold is kept of them (readCards).
  const lines = edit.lines && (await linesHere()) ? readCards(edit.lines) : undefined;
  // Owner-scoped in both stores: false when the link went between the read above and this write.
  if (!(await store.updateJobLink(link.id, user.id, { picks: next.picks, intro: cleanJobIntro(edit.intro), ...(lines ? { lines } : {}) }))) return { ok: false, error: LINK_GONE, gone: true };
  return { ok: true, savedAt: new Date().toISOString() };
}
