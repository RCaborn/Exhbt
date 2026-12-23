"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { z } from "zod/v4";
import { canView } from "@/lib/access";
import { BUILD_IT_YOURSELF, LAYOUT_REFUSED } from "@/lib/add-exhbt";
import { isAdmin } from "@/lib/admin";
import { getCurrentUser, siteOrigin, type SessionUser } from "@/lib/auth";
import { runInBackground } from "@/lib/background";
import { editorKind } from "@/lib/editor-kind-server";
import { emptyDoc, ExhbtDocSchema, LIMITS, text, validateForPublish, withoutStrayLinks, type ExhbtDoc } from "@/lib/exhbt/blocks";
import { formatOf, isFormat, LAYOUT_NOT_OFFERED, mayCarryFormat, offeredIn } from "@/lib/exhbt/formats";
import { stepNames, withMarks } from "@/lib/exhbt/marks";
import { MAX_LISTED_NUMBERS, READ_FIRST, thingsLeft } from "@/lib/exhbt/numbers";
import { slugify, uniqueSlug } from "@/lib/exhbt/slug";
import { startingDoc } from "@/lib/exhbt/sections";
import { canCreateExhbt, canPublish, getPlan } from "@/lib/plan";
import { takenSlugs } from "@/lib/slugs";
import { portfolioHref } from "@/lib/portfolio-links";
import { portfolioKind } from "@/lib/portfolio-kind-server";
import { afterPublish } from "@/lib/publish-follow-up";
import { isPhase2Enabled } from "@/lib/site";
import { getStore } from "@/lib/store";
import { deleteExhbtWithFiles } from "@/lib/uploads";

/**
 * Everything that changes an exhbt from the list (/exhbts) and the editor (/exhbts/[id]/edit).
 * Every rule is checked here, on the server: the page only shows them.
 */

async function signedIn() {
  if (!isPhase2Enabled()) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/exhbts");
  return user;
}

/** The doc as sent by the page, checked for shape. Keeps the list of numbers still to check. */
function readDoc(raw: unknown): ExhbtDoc | null {
  if (JSON.stringify(raw ?? null).length > 60_000) return null;
  const parsed = ExhbtDocSchema.safeParse(raw);
  if (!parsed.success) return null;
  // A quote, a pull quote and a link's line take no links (decision 0032), whatever the request holds.
  const doc = withoutStrayLinks(parsed.data);
  const unverified = (raw as { unverified?: unknown }).unverified;
  return Array.isArray(unverified) && unverified.every((u) => typeof u === "string") ? ({ ...doc, unverified: unverified.slice(0, MAX_LISTED_NUMBERS) } as ExhbtDoc) : doc;
}

/**
 * Whether the layout a save or a publish names may be stored for this exhbt. The page only offers what
 * the person's editor can edit, but a request can be built by hand, so the server holds the line:
 *  - A layout name this code doesn't know is refused. Reading a stored doc, such a name is a case study
 *    (normaliseDoc); a request that asks for one would otherwise be stored as a case study and say nothing.
 *    So this looks at `raw`, the doc as it was sent.
 *  - The three the classic editor offers are let through for everyone, with nothing looked up.
 *  - One of the other four is let through for a person whose editor is the new one (decided as the edit
 *    page decides it), and for anyone when it is the layout the exhbt already has: an exhbt made in the
 *    new editor and opened in the classic one keeps its layout.
 */
async function layoutAllowed(id: string, user: SessionUser, raw: unknown, doc: ExhbtDoc): Promise<boolean> {
  const named = (raw as { format?: unknown } | null)?.format;
  if (named !== undefined && named !== null && !isFormat(named)) return false;
  const f = formatOf(doc);
  if (offeredIn("classic").includes(f)) return true;
  const offered = offeredIn(await editorKind(await isAdmin(user)));
  if (offered.includes(f)) return true;
  const stored = await getStore().getExhbt(id);
  return !!stored && stored.userId === user.id && mayCarryFormat(f, formatOf(stored.doc), offered);
}

/**
 * "Write it myself" on Add an exhbt (/exhbts/new): an empty exhbt in the layout chosen, if the plan has room.
 * The page lists the layouts the person's editor offers (offeredIn, decided as the edit page decides it), and
 * a form can be built by hand, so any other layout is refused here and sent back to choose again.
 * A form that names no layout at all (any "start from a blank page" button that isn't the layouts' own)
 * is sent to choose one, with nothing to apologise for: no exhbt is made without a layout the person picked.
 * It starts with the layout's own parts that can be there empty (startingDoc); a case study is stored exactly as an
 * empty doc always was.
 */
export async function createFromScratch(form: FormData) {
  const user = await signedIn();
  const layout = form.get("layout");
  if (layout === null || layout === "") redirect(BUILD_IT_YOURSELF);
  if (!isFormat(layout) || !offeredIn(await editorKind(await isAdmin(user))).includes(layout)) redirect(LAYOUT_REFUSED);
  const store = getStore();
  const verdict = canCreateExhbt(await getPlan(user.id), await store.listExhbts(user.id));
  if (!verdict.ok) redirect("/exhbts?full=1");
  const id = await store.createExhbt(user.id, startingDoc(layout));
  // Two quick clicks can both pass the check above; look again now this one exists (as drafting does).
  const after = canCreateExhbt(await getPlan(user.id), (await store.listExhbts(user.id)).filter((e) => e.id !== id));
  if (!after.ok) {
    await store.deleteExhbt(id, user.id);
    redirect("/exhbts?full=1");
  }
  revalidatePath("/portfolio");
  redirect(`/exhbts/${id}/edit`);
}

/** Skill boxes from a roadmap idea's gaps: a few words each, no repeats, no more than the limit. */
function skillsFromGaps(gaps: string[]): string[] {
  const out: string[] = [];
  for (const g of gaps) {
    const s = g.trim().split(/\s+/).slice(0, LIMITS.skills.wordsEach).join(" ").slice(0, LIMITS.skills.charsEach).trim();
    if (s && !out.some((k) => k.toLowerCase() === s.toLowerCase())) out.push(s);
    if (out.length >= LIMITS.skills.max) break;
  }
  return out;
}

/** An exhbt prefilled from an idea: its title, the brief as the question, the gaps as skills, three empty process boxes. */
function docFromIdea(idea: { title: string; brief: string; closesGaps: string[] }): ExhbtDoc {
  return {
    ...emptyDoc(),
    title: idea.title.slice(0, LIMITS.titleChars),
    context: "Project from my Exhbt roadmap",
    skills: skillsFromGaps(idea.closesGaps),
    gap: text(idea.brief),
  };
}

/**
 * "Build this as an exhbt" on a roadmap's Projects view: an exhbt prefilled from the idea
 * (title, the brief as the question, the gaps as skills, three empty process boxes), if the
 * plan has room. Reads the idea from the store, never from the page.
 */
export async function createFromIdea(roadmapId: string, ideaId: string) {
  if (!isPhase2Enabled()) notFound();
  const back = `/roadmap/${roadmapId}?view=projects`;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(back)}`);
  const store = getStore();
  const record = await store.getRoadmap(roadmapId);
  if (!record || !(await canView(record, user))) notFound();
  const idea = (await store.listProjectIdeas(roadmapId)).find((i) => i.id === ideaId);
  if (!idea) redirect(back);
  // Refused: the Projects page shows the reason and a link to billing.
  const before = await store.listExhbts(user.id);
  if (!canCreateExhbt(await getPlan(user.id), before).ok) redirect(back);
  const id = await store.createExhbt(user.id, docFromIdea(idea));
  revalidatePath("/portfolio");
  redirect(await ideaLanding(user, id, before.length === 0));
}

/** "Build this as an exhbt" on the saved list: the same prefill, from the saved copy. */
export async function createFromSavedIdea(savedId: string) {
  if (!isPhase2Enabled()) notFound();
  const back = "/roadmap/saved";
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(back)}`);
  const store = getStore();
  const idea = await store.getSavedIdea(savedId, user.id);
  if (!idea) redirect(back);
  // Refused: the saved page shows the reason and a link to billing.
  const before = await store.listExhbts(user.id);
  if (!canCreateExhbt(await getPlan(user.id), before).ok) redirect(back);
  const id = await store.createExhbt(user.id, docFromIdea(idea));
  revalidatePath("/portfolio");
  redirect(await ideaLanding(user, id, before.length === 0));
}

/**
 * Where an exhbt made from an idea opens. Portfolio first (decision 0031), a person's first exhbt lands on
 * the portfolio with its tile marked, so they see where it lives; anyone with exhbts already goes straight
 * to the editor, as at the other setting.
 */
async function ideaLanding(user: SessionUser, id: string, first: boolean): Promise<string> {
  if (first && (await portfolioKind(await isAdmin(user))) === "page") return `/portfolio?at=${encodeURIComponent(id)}`;
  return `/exhbts/${id}/edit`;
}

/** Moves an exhbt one place up (-1) or down (1) in the portfolio order. */
export async function moveExhbt(id: string, by: -1 | 1) {
  const user = await signedIn();
  const store = getStore();
  const ids = (await store.listExhbts(user.id)).map((e) => e.id);
  const i = ids.indexOf(id);
  const j = i + by;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j]!, ids[i]!];
  await store.reorderExhbts(user.id, ids);
  revalidatePath("/exhbts");
}

export async function deleteExhbt(id: string) {
  const user = await signedIn();
  // Its files too, records and stored objects (lib/uploads.ts).
  await deleteExhbtWithFiles(user.id, id);
  revalidatePath("/exhbts");
  revalidatePath("/portfolio");
  redirect("/exhbts");
}

export type SaveResult = { ok: true; savedAt: string } | { ok: false; error: string };

/** Autosave. Never blocked by the limits: drafts can run over. */
export async function saveDraft(id: string, raw: unknown): Promise<SaveResult> {
  const user = await signedIn();
  const doc = readDoc(raw);
  if (!doc) return { ok: false, error: "This couldn't be saved. Reload the page and try again." };
  if (!(await layoutAllowed(id, user, raw, doc))) return { ok: false, error: LAYOUT_NOT_OFFERED };
  const ok = await getStore().saveExhbtDraft(id, user.id, doc);
  return ok ? { ok: true, savedAt: new Date().toISOString() } : { ok: false, error: "This project isn't yours to edit." };
}

/** The person's own project, or null: getExhbt returns anyone's, so whose it is is asked here. Signed out is null too. */
async function ownProject(id: unknown) {
  const user = isPhase2Enabled() ? await getCurrentUser() : null;
  const project = user && typeof id === "string" ? await getStore().getExhbt(id) : null;
  return user && project?.userId === user.id ? { user, project } : null;
}

/** How many numbers still wait to be checked, for the drafting page (decision 0048). Null unless the project is theirs. */
export async function numbersLeft(id: string): Promise<number | null> {
  const mine = await ownProject(id);
  return mine && thingsLeft(mine.project.doc).numbers;
}

const Marks = z.object({ steps: z.array(z.string()).max(50), mine: z.array(z.number().int().min(0)).max(50) });
const MARKS_NOT_SAVED = "We couldn't save that. Try again.";

/**
 * Group work: marks the steps the person did, and unmarks the rest (lib/exhbt/marks.ts, decision 0048). `steps` is the
 * steps as the page showed them, so marks never land on steps that were changed in another tab since.
 */
export async function markSteps(id: string, steps: string[], mine: number[]): Promise<{ ok: true } | { ok: false; error: string }> {
  const sent = Marks.safeParse({ steps, mine });
  const own = await ownProject(id);
  if (!sent.success || !own) return { ok: false, error: MARKS_NOT_SAVED };
  const { doc } = own.project;
  const now = stepNames(doc);
  if (now.length !== sent.data.steps.length || now.some((s, i) => s !== sent.data.steps[i])) {
    return { ok: false, error: "These steps have changed. Open the project to mark yours." };
  }
  const saved = await getStore().saveExhbtDraft(id, own.user.id, withMarks(doc, sent.data.mine));
  return saved ? { ok: true } : { ok: false, error: MARKS_NOT_SAVED };
}

export type PublishResult = { ok: true; slug: string; publishedAt: string | null } | { ok: false; reasons: string[] };

/**
 * Saves the latest edits, then puts them live if everything passes: the limits, the plan,
 * the person's confirmation, nothing left to check, and a username to publish under.
 */
export async function publishExhbt(id: string, raw: unknown, confirmed: boolean): Promise<PublishResult> {
  const user = await signedIn();
  const store = getStore();
  const doc = readDoc(raw);
  if (!doc) return { ok: false, reasons: ["This couldn't be saved. Reload the page and try again."] };
  if (!(await layoutAllowed(id, user, raw, doc))) return { ok: false, reasons: [LAYOUT_NOT_OFFERED] };
  if (!(await store.saveExhbtDraft(id, user.id, doc))) return { ok: false, reasons: ["This project isn't yours to publish."] };

  const [plan, all, profile] = await Promise.all([getPlan(user.id), store.listExhbts(user.id), store.getPortfolioProfile(user.id)]);
  const reasons: string[] = [];
  const issues = validateForPublish(doc);
  if (issues.length) reasons.push(issues.length === 1 ? `Fix one thing first: ${issues[0]!.message}` : `Fix ${issues.length} things first; each is shown beside its part.`);
  const verdict = canPublish(plan, all, id);
  if (!verdict.ok) reasons.push(verdict.reason);
  const left = thingsLeft(doc);
  if (left.numbers) reasons.push(`Check ${left.numbers === 1 ? "the flagged number" : `the ${left.numbers} flagged numbers`} at the top, or take them out.`);
  else if (left.read || left.we) reasons.push(READ_FIRST);
  if (!confirmed) reasons.push("Tick the box to confirm this is your work and the numbers are true.");
  if (!profile.username) reasons.push("Choose your username first.");
  if (reasons.length) return { ok: false, reasons };

  const me = all.find((e) => e.id === id)!;
  // One slug space per person: a new exhbt slug also misses their job links (lib/slugs.ts).
  const slug = me.slug ?? uniqueSlug(slugify(doc.title), await takenSlugs(user.id, { exceptExhbtId: id }));
  if (!(await store.publishExhbt(id, user.id, slug))) return { ok: false, reasons: ["This project isn't yours to publish, or it changed while it was being published. Reload the page and try again."] };
  revalidatePath("/exhbts");
  revalidatePath("/portfolio");
  revalidatePath(`/exhbts/${id}/edit`);
  revalidatePath(`/p/${profile.username}`, "layout");
  // When it went live, as the public page dates its checks: the editor draws the same date (components/exhbt-editor/visitor-parts.tsx).
  const publishedAt = (await store.getExhbt(id))?.publishedAt ?? null;
  // The event and the first-publish email run after the response: neither can fail or slow the publish.
  try {
    const origin = await siteOrigin();
    const reqHeaders = await headers();
    // The same address the publish sheet shows: the person's subdomain on an exhbt.co.uk host, /p/<username> elsewhere.
    const rel = portfolioHref(profile.username!, reqHeaders.get("x-forwarded-host") ?? reqHeaders.get("host"));
    runInBackground(afterPublish({ userId: user.id, email: user.email, exhbtId: id, slug, portfolioBase: rel.startsWith("/") ? `${origin}${rel}` : rel, plan, before: all, origin }));
  } catch (e) {
    console.error("publish follow-up not started", (e as Error).message);
  }
  return { ok: true, slug, publishedAt };
}

export async function unpublishExhbt(id: string) {
  const user = await signedIn();
  const store = getStore();
  await store.unpublishExhbt(id, user.id);
  const { username } = await store.getPortfolioProfile(user.id);
  revalidatePath("/exhbts");
  revalidatePath("/portfolio");
  if (username) revalidatePath(`/p/${username}`, "layout");
  redirect(`/exhbts/${id}/edit`);
}
