import { NextResponse } from "next/server";
import { z } from "zod/v4";
import { draftExhbt, materialText, MAX_MATERIAL_CHARS } from "@/lib/ai/exhbt-draft";
import { isAdmin } from "@/lib/admin";
import { neverAnswered } from "@/lib/ai/failure";
import { FAILURE_EVENT, recordAIFailure, tooManyFailures, TOO_MANY_FAILURES } from "@/lib/ai-failures";
import { getCurrentUser, type SessionUser } from "@/lib/auth";
import { onRecord } from "@/lib/claim-once";
import { countFromConnection, giveBack } from "@/lib/connection-limit";
import { MIN_WORDS } from "@/lib/draft-limits";
import { loadAiVersion, saveAiVersion, saveDraftSource } from "@/lib/draft-tools";
import type { DraftAnswer, DraftRefusal, DraftRefused } from "@/lib/draft-wire";
import { DRAFT_CALL, draftVerdict, leaveDraftPlace, takeDraftPlace, type DraftVerdict } from "@/lib/drafting";
import { editorKind } from "@/lib/editor-kind-server";
import { signedFileUrl } from "@/lib/files";
import { safeHref, type ExhbtDoc } from "@/lib/exhbt/blocks";
import { aiVersionOf } from "@/lib/exhbt/draft-blocks";
import { formatOf } from "@/lib/exhbt/formats";
import { stepNames } from "@/lib/exhbt/marks";
import { aiNumbers, checkedAgainst, notFoundLeft, thingsLeft } from "@/lib/exhbt/numbers";
import { misquoted } from "@/lib/exhbt/verify";
import { folderHere } from "@/lib/folder-here-server";
import { getsChecks } from "@/lib/folder/switch";
import { graphsHere, storyHere } from "@/lib/pages-here-server";
import { getPlan } from "@/lib/plan";
import { isPhase2Enabled } from "@/lib/site";
import { countsOnConnection, DRAFTS_FROM_CONNECTION } from "@/lib/start-account";
import { holdBuild, isBuildId, projectOf, releaseBuild, START_CALL, startDraft } from "@/lib/start-draft";
import { startOpen } from "@/lib/start-switch-server";
import { getStore } from "@/lib/store";
import { canDraftInto } from "@/lib/team";
import { startPageOnNew } from "@/lib/themes-here-server";
import { hangFirst } from "@/lib/tiles/first-hang";

/**
 * Drafts an exhbt from the person's material and saves it as a new draft exhbt
 * (docs/phase-2.md section 6). Signed in, Phase 2 on. Order: the person's one place to draft, plan checks (drafts left,
 * room for another exhbt), the AI draft, the number check, then save and attach the uploaded files.
 * Body: { text, notes?, link?, fileIds?, signals? } → { id, unverified, format, formatReason }. `signals` are counts from the
 * upload (picture files, PDF pages, pages with pictures), so the AI can choose a layout; never the pages.
 * `formatReason` is why that layout: one of a fixed set of signals, said once in the editor (lib/exhbt/drafted.ts).
 * Which layouts it may choose follows the person's editor (lib/editor-kind-server.ts): seven in the new one, three in the classic one.
 * It is written as a story where EXHBT_STORY is on, and given a tile's result and line where EXHBT_TILES is.
 *
 * For everyone, whatever the switches say:
 *  - every refusal is a DraftRefused (lib/draft-wire.ts): a sentence to show, and `why`;
 *  - one draft is written at a time for each person (takeDraftPlace, lib/drafting.ts);
 *  - the AI gets two minutes in all. Past that it is a failure of the day (`timed_out`) and no draft is used.
 *
 * The start at /build (decision 0045) and the folder import (decision 0048) also send `buildId`, read only while the switch
 * of either isn't off, and never with `into`, which names a project already. With one:
 *  - the project that id already made is the answer, and nothing is written or counted again (lib/start-draft.ts);
 *  - on Free the accounts that begin a draft from one connection in a day are counted.
 * The start's answer has two more fields, `home` and `numbers` (StartDraft, lib/start-types.ts), and `graphs` for a person
 * who gets the new graphs. Its AI call is tried once.
 * The folder import says `from: "folder"`. While its switch isn't off the answer is a DraftAnswer (`title`, `steps`, `toCheck`),
 * and getsChecks says whether the draft carries `checks`.
 */

const Body = z.object({
  text: z.string().max(MAX_MATERIAL_CHARS * 2).default(""),
  notes: z.string().max(5_000).optional(),
  link: z.string().max(500).optional(),
  fileIds: z.array(z.string().max(64)).max(20).optional(),
  /** Draft into this exhbt instead of a new one: a teammate's own, still empty, exhbt (decision 0013). */
  into: z.string().max(64).optional(),
  /** These two are checked by hand below, so that with the switches off they are ignored as any unknown field is. */
  buildId: z.unknown().optional(),
  from: z.unknown().optional(),
  signals: z.object({ imageFiles: z.number().int().min(0).max(50), pdfPages: z.number().int().min(0).max(5000), pdfPicturePages: z.number().int().min(0).max(5000) }).optional(),
});

/** Where a request comes from, once the switches have been read. */
type Asked = {
  buildId?: string;
  /** From the folder page. */
  from?: "folder";
  /** The start's own answer: a buildId, its switch not off, and not from the folder page. */
  start: boolean;
  /** The folder switch isn't off, so the answer says the title, the steps and how many numbers wait. */
  folder: boolean;
  checks: boolean;
  /** The story is on for this person, so the draft is asked for what it needs (decision 0053). */
  story: boolean;
};

const fail = (error: string, status: number, why: DraftRefusal, extra: Pick<DraftRefused, "upgradeTo"> = {}) => NextResponse.json({ error, ...extra, why } satisfies DraftRefused, { status });
/** A plan's limit, in its own words, with the plan that would lift it. */
const overPlan = (v: Extract<DraftVerdict, { ok: false }>) => fail(v.reason, v.status, v.status === 429 ? "used" : "room", { upgradeTo: v.upgradeTo ?? null });

const NOT_WHOLE = "That request wasn't complete. Try again.";
const NO_ACCOUNT = "Log in to add a project.";
const NOT_DRAFTED = "We couldn't draft your write-up just now. Your files are saved and it didn't use up a draft: try again in a moment.";
const RUNNING = "You started another draft in the last few minutes. Let it finish, then try again.";

/** What a finished draft is told, and a repeat of it. `unverified`: the numbers we couldn't find that nobody has checked yet. */
async function answer(userId: string, id: string, doc: ExhbtDoc, unverified: string[], formatReason: unknown, asked: Asked): Promise<NextResponse> {
  const base = asked.start ? startDraft(id, doc, unverified, formatReason) : { id, unverified, format: formatOf(doc), formatReason: formatReason as string };
  // On a repeat, the picture picked from their file may be its figure by now, and the page that asks again has to draw it.
  if ("home" in base && base.home.figure.kind === "image") base.home.imageUrl = await signedFileUrl(base.home.figure.fileId, userId);
  const graphs = asked.start && (await graphsHere()) ? { graphs: true } : {};
  if (!asked.folder) return NextResponse.json({ ...base, ...graphs });
  return NextResponse.json({ ...base, ...graphs, title: doc.title, steps: stepNames(doc), toCheck: thingsLeft(doc).numbers } satisfies DraftAnswer);
}

export async function POST(req: Request) {
  if (!isPhase2Enabled()) return fail("Not found", 404, "input");
  const user = await getCurrentUser();
  if (!user) return fail(NO_ACCOUNT, 401, "session");

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(NOT_WHOLE, 400, "input");
  const body = parsed.data;
  const [folder, start, story] = await Promise.all([folderHere(), startOpen(), storyHere()]);
  const from = folder !== "off" && body.from === "folder" ? "folder" : undefined;
  const asked: Asked = { from, start: false, folder: folder !== "off", checks: getsChecks(folder, from), story };
  const { buildId } = body;
  if (buildId === undefined || body.into || (folder === "off" && !start)) return draft(body, user, asked);
  if (!isBuildId(buildId)) return fail(NOT_WHOLE, 400, "input");
  asked.buildId = buildId;
  asked.start = start && !from;

  const hold = await holdBuild(user.id, buildId);
  if (!hold) return fail("This project is still being written.", 409, "writing");
  try {
    // Asked with the hold in hand: a try that was still writing a moment ago has finished, or been given up.
    const made = await projectOf(user.id, buildId);
    if (!made) return await draft(body, user, asked);
    // In case the first try stopped before its files were attached. One already on a project is left where it is.
    if (body.fileIds?.length) await getStore().attachFiles(user.id, made.id, body.fileIds);
    // On a draft with `checks` the list holds the found ones too, so its sources say which are which.
    const kept = made.doc.checks ? await loadAiVersion(user.id, made.id).catch(() => null) : null;
    return await answer(user.id, made.id, made.doc, notFoundLeft(made.doc, kept?.numbers ?? null), made.formatReason, asked);
  } finally {
    await releaseBuild(user.id, hold);
  }
}

/** The checks that cost nothing, then the draft itself while this request holds the person's one place. */
async function draft(body: z.infer<typeof Body>, user: SessionUser, asked: Asked): Promise<NextResponse> {
  const { text, notes, into } = body;
  const link = body.link?.trim() ? (safeHref(body.link.trim()) ?? undefined) : undefined;
  if (body.link?.trim() && !link) return fail("Use a full https:// link, or leave the link out.", 400, "input");

  // With too little to draft from, the AI would have nothing true to say.
  const source = materialText({ text, notes, link });
  if (source.split(/\s+/).filter(Boolean).length < MIN_WORDS) {
    return fail("Add a file or a few sentences of notes first, so there's something to draft from.", 400, "thin");
  }

  const target = into ? await getStore().getExhbt(into) : null;
  if (into && !canDraftInto(target, user.id)) return fail("That project can't be drafted into. Open it and edit it instead.", 409, "input");

  const place = await takeDraftPlace(user.id);
  if (place === "running") return fail(RUNNING, 409, "running");
  if (place === "failures") return fail(TOO_MANY_FAILURES, 429, "failures");
  // The place is this person's own row, and deleting the account takes their name off it. The AI takes long enough for that.
  const gone = async () => (await getStore().latestEventWith("exhbt_draft_running", user.id, "claim", place.claim)) === null;
  try {
    return await write(body, user, asked, { link, source, target, gone });
  } catch (e) {
    // The database takes nothing more for an account deleted in the middle of the saving.
    if (await gone().catch(() => false)) return fail(NO_ACCOUNT, 401, "session");
    throw e;
  } finally {
    await leaveDraftPlace(user.id, place.claim);
  }
}

type Ready = { link: string | undefined; source: string; target: Awaited<ReturnType<ReturnType<typeof getStore>["getExhbt"]>>; gone: () => Promise<boolean> };

async function write(body: z.infer<typeof Body>, user: SessionUser, asked: Asked, { link, source, target, gone }: Ready): Promise<NextResponse> {
  const store = getStore();
  const { text, notes, fileIds = [], into } = body;
  const { buildId, from } = asked;
  const verdict = await draftVerdict(user.id, undefined, into);
  if (!verdict.ok) return overPlan(verdict);

  if (await tooManyFailures("exhbt_draft", { userId: user.id })) return fail(TOO_MANY_FAILURES, 429, "failures");
  // Accounts are cheap to make, so on Free those that begin a draft are counted by connection as well as by person.
  const begun = buildId && (await countsOnConnection(user.id, (await getPlan(user.id)) === "free")) ? await countFromConnection("draft_started") : undefined;
  if (begun === null) {
    return fail(`${DRAFTS_FROM_CONNECTION}${fileIds.length ? " Your file is saved." : ""} Try again tomorrow.`, 429, "connection");
  }
  // The draft chooses among the layouts this person's editor offers, decided as the edit page decides it: all seven
  // in the new editor, the three of decision 0024 in the classic one, which can't edit what the other four add.
  const layouts = (await editorKind(await isAdmin(user))) === "page" ? "seven" : "three";
  let result;
  try {
    result = await draftExhbt(
      { text, notes, link, signals: body.signals, layouts, story: asked.story },
      asked.start ? START_CALL : DRAFT_CALL,
    );
  } catch (e) {
    // Recorded with its reason and tokens; it doesn't use up a draft.
    await recordAIFailure("exhbt_draft", { userId: user.id }, e);
    if (begun && neverAnswered(e)) await giveBack("draft_started", begun);
    return fail(NOT_DRAFTED, 502, "ai");
  }
  // Deleted while the AI wrote: what it cost is kept with no name on it, as deleting an account leaves the others, and nothing else is.
  const deleted = await gone();
  await store.logAICall({
    userId: deleted ? null : user.id,
    step: "exhbt_draft",
    model: result.model,
    inputTokens: result.inputTokens,
    outputTokens: result.outputTokens,
    costUsd: result.costUsd,
  });

  if (deleted) return fail(NO_ACCOUNT, 401, "session");

  // Numbers missing from the material, and any the model listed with a quote that isn't there. With checks, every other
  // number in it waits too (lib/exhbt/numbers.ts).
  const written: ExhbtDoc = asked.checks ? { ...result.doc, checks: {} } : result.doc;
  const { toCheck, notFound, sources } = aiNumbers(written, result.numbers, source);

  const doc: ExhbtDoc = {
    ...result.doc,
    ...(link ? { evidence: { kind: "link" as const, href: link, label: "See the work" } } : {}),
    unverified: toCheck,
    // Nothing to check still has to be read (decision 0048).
    ...(asked.checks ? { checks: toCheck.length ? {} : { read: true as const } } : {}),
  };
  if (!target) await startPageOnNew(user.id);
  const id = target ? target.id : await store.createExhbt(user.id, doc);
  if (target) await store.saveExhbtDraft(id, user.id, doc);
  // The claim marks this request's own event, so that one, and never another request's, is what a refusal below gives back.
  const claim = crypto.randomUUID();
  const record = () => store.logEvent("exhbt_drafted", user.id, { exhbtId: id, model: result.model, unverified: notFound.length, files: fileIds.length, claim, ...(from ? { from } : {}), ...(buildId ? { buildId, formatReason: result.formatReason } : {}) });
  // With a buildId the event is also the only way another try finds this project, so without it the project isn't kept: the
  // try after this one would make a second.
  if (!buildId) await record();
  else if (!(await onRecord(record, async () => (await store.latestEventWith("exhbt_drafted", user.id, "claim", claim)) !== null))) {
    await store.deleteExhbt(id, user.id);
    await store.returnEvent("exhbt_drafted", user.id, claim);
    return fail(NOT_DRAFTED, 502, "ai");
  }

  // The limits, once more. One draft is written at a time for each person, but a project written by hand can be made while
  // the AI works, and so can a second draft when the first took longer than its place is held. Now this draft is saved and
  // counted, check again and, if it went over (drafts or exhbts), take it back. Fail closed: when two race at the limit,
  // both can be refused and the person tries again. Files are attached only after this, so a refusal leaves their uploads for the retry.
  const after = await draftVerdict(user.id, id, into);
  if (!after.ok) {
    // Drafting into an existing exhbt puts back what it held; a new one is taken back.
    if (target) await store.saveExhbtDraft(id, user.id, target.doc);
    else await store.deleteExhbt(id, user.id);
    // Nothing was kept, so it isn't counted: left on the record, two requests that crossed used up Free's one draft and
    // left the person with none. The AI had answered, so it counts towards the day's limit on calls that came to nothing.
    await store.returnEvent("exhbt_drafted", user.id, claim);
    await store.logEvent(FAILURE_EVENT.exhbt_draft, user.id, { feature: "exhbt_draft", reason: "crossed", inputTokens: 0, outputTokens: 0, ipHash: user.id });
    const now = await draftVerdict(user.id, undefined, into);
    if (now.ok) return fail("Two drafts were being written at once, so neither was kept. It didn't use up a draft: try again.", 409, "crossed");
    return overPlan(after);
  }
  if (!target) await hangFirst(user.id, id);
  if (fileIds.length) await store.attachFiles(user.id, id, fileIds);

  // Keep the source text and the AI's version with the exhbt, for "Rewrite" and "Back to the AI version".
  // Only now, after the limit re-check, so a refused draft leaves nothing behind. The draft is
  // already saved, so a failure here costs only those two helpers, and what the editor says of where a number came from:
  // every number still waits.
  const words = checkedAgainst(written, source);
  try {
    await saveDraftSource(user.id, id, source);
    await saveAiVersion(user.id, id, { ...aiVersionOf(result.doc, words, misquoted(result.numbers, words)), ...(asked.checks ? { numbers: sources } : {}) });
  } catch (e) {
    console.error("draft source save failed", (e as Error).message);
  }

  return answer(user.id, id, doc, notFound, result.formatReason, asked);
}
