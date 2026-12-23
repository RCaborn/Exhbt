import { NextResponse } from "next/server";
import { z } from "zod/v4";
import { draftExhbt, materialText, MAX_MATERIAL_CHARS } from "@/lib/ai/exhbt-draft";
import { isAdmin } from "@/lib/admin";
import { neverAnswered } from "@/lib/ai/failure";
import { getCurrentUser, type SessionUser } from "@/lib/auth";
import { countFromConnection, giveBack } from "@/lib/connection-limit";
import { editorKind } from "@/lib/editor-kind-server";
import { saveAiVersion, saveDraftSource } from "@/lib/draft-tools";
import { signedFileUrl } from "@/lib/files";
import { draftVerdict } from "@/lib/drafting";
import { aiVersionOf } from "@/lib/exhbt/draft-blocks";
import { safeHref } from "@/lib/exhbt/blocks";
import { formatOf } from "@/lib/exhbt/formats";
import { misquoted, normaliseNumber, unverifiedNumbers } from "@/lib/exhbt/verify";
import { isPhase2Enabled } from "@/lib/site";
import { getStore } from "@/lib/store";
import { getPlan } from "@/lib/plan";
import { countsOnConnection, DRAFTS_FROM_CONNECTION } from "@/lib/start-account";
import { holdBuild, isBuildId, projectOf, releaseBuild, START_CALL, startDraft } from "@/lib/start-draft";
import { startOpen } from "@/lib/start-switch-server";
import type { DraftRefusal } from "@/lib/start-types";
import { startPageOnNew } from "@/lib/themes-here-server";
import { FAILURE_EVENT, recordAIFailure, tooManyFailures, TOO_MANY_FAILURES } from "@/lib/ai-failures";
import { canDraftInto } from "@/lib/team";

/**
 * Drafts an exhbt from the person's material and saves it as a new draft exhbt
 * (docs/phase-2.md section 6). Signed in, Phase 2 on. Order: plan checks (drafts left, room for
 * another exhbt), the AI draft, the number check, then save and attach the uploaded files.
 * Body: { text, notes?, link?, fileIds?, signals? } → { id, unverified, format, formatReason }. `signals` are counts from the
 * upload (picture files, PDF pages, pages with pictures), so the AI can choose a layout; never the pages.
 * `formatReason` is why that layout: one of a fixed set of signals, said once in the editor (lib/exhbt/drafted.ts).
 * Which layouts it may choose follows the person's editor (lib/editor-kind-server.ts): seven in the new one, three in the classic one.
 *
 * The start at /build (decision 0045) also sends `buildId`, read only while its switch isn't off. With one:
 *  - the project that id already made is the answer, and nothing is written or counted again (lib/start-draft.ts);
 *  - the answer has two more fields, `home` and `numbers` (StartDraft, lib/start-types.ts), and a refusal says `why`;
 *  - the AI gets two minutes and one try, and on Free the drafts begun from one connection in a day are counted.
 * Without one, everything is as it was.
 */

const Body = z.object({
  text: z.string().max(MAX_MATERIAL_CHARS * 2).default(""),
  notes: z.string().max(5_000).optional(),
  link: z.string().max(500).optional(),
  fileIds: z.array(z.string().max(64)).max(20).optional(),
  /** Draft into this exhbt instead of a new one: a teammate's own, still empty, exhbt (decision 0013). */
  into: z.string().max(64).optional(),
  /** Checked by hand below, so that with the switch off it is ignored as any unknown field is. */
  buildId: z.unknown().optional(),
  signals: z.object({ imageFiles: z.number().int().min(0).max(50), pdfPages: z.number().int().min(0).max(5000), pdfPicturePages: z.number().int().min(0).max(5000) }).optional(),
});

/** Too little to draft from: the AI would have nothing true to say. */
const MIN_WORDS = 20;

const fail = (error: string, status: number, extra: Record<string, unknown> = {}) => NextResponse.json({ error, ...extra }, { status });

export async function POST(req: Request) {
  if (!isPhase2Enabled()) return fail("Not found", 404);
  const user = await getCurrentUser();
  if (!user) return fail("Log in to add a project.", 401);

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("That request wasn't complete. Try again.", 400);
  const { buildId } = parsed.data;
  if (buildId === undefined || !(await startOpen())) return draft(parsed.data, user);
  if (!isBuildId(buildId)) return fail("That request wasn't complete. Try again.", 400, { why: "input" });

  const hold = await holdBuild(user.id, buildId);
  if (!hold) return fail("This project is still being written.", 409, { why: "writing" });
  try {
    // Asked with the hold in hand: a try that was still writing a moment ago has finished, or been given up.
    const made = await projectOf(user.id, buildId);
    if (made) {
      const said = startDraft(made.id, made.doc, made.formatReason);
      // By now the picture picked from their file may be its figure, and the page that asks again has to draw it.
      const { figure } = said.home;
      return NextResponse.json(figure.kind === "image" ? { ...said, home: { ...said.home, imageUrl: await signedFileUrl(figure.fileId, user.id) } } : said);
    }
    return await draft(parsed.data, user, buildId);
  } finally {
    await releaseBuild(user.id, hold);
  }
}

async function draft(body: z.infer<typeof Body>, user: SessionUser, buildId?: string): Promise<NextResponse> {
  const why = (w: DraftRefusal) => (buildId ? { why: w } : {});
  const { text, notes, fileIds = [] } = body;
  const link = body.link?.trim() ? (safeHref(body.link.trim()) ?? undefined) : undefined;
  if (body.link?.trim() && !link) return fail("Use a full https:// link, or leave the link out.", 400, why("input"));

  const source = materialText({ text, notes, link });
  if (source.split(/\s+/).filter(Boolean).length < MIN_WORDS) {
    return fail("Add a file or a few sentences of notes first, so there's something to draft from.", 400, why("input"));
  }

  const store = getStore();
  const { into } = body;
  const target = into ? await store.getExhbt(into) : null;
  if (into && !canDraftInto(target, user.id)) return fail("That project can't be drafted into. Open it and edit it instead.", 409, why("input"));
  const verdict = await draftVerdict(user.id, undefined, into);
  if (!verdict.ok) return fail(verdict.reason, verdict.status, { upgradeTo: verdict.upgradeTo ?? null, ...why(verdict.status === 429 ? "used" : "room") });

  if (await tooManyFailures("exhbt_draft", { userId: user.id })) return fail(TOO_MANY_FAILURES, 429, why("failures"));
  // Accounts are cheap to make, so on Free the start's drafts are counted by connection as well as by person.
  const begun = buildId && (await countsOnConnection(user.id, (await getPlan(user.id)) === "free")) ? await countFromConnection("draft_started") : undefined;
  if (begun === null) {
    return fail(`${DRAFTS_FROM_CONNECTION}${fileIds.length ? " Your file is saved." : ""} Try again tomorrow.`, 429, why("connection"));
  }
  // The draft chooses among the layouts this person's editor offers, decided as the edit page decides it: all seven
  // in the new editor, the three of decision 0024 in the classic one, which can't edit what the other four add.
  const layouts = (await editorKind(await isAdmin(user))) === "page" ? "seven" : "three";
  let result;
  try {
    result = await draftExhbt({ text, notes, link, signals: body.signals, layouts }, buildId ? START_CALL : undefined);
  } catch (e) {
    // Recorded with its reason and tokens; it doesn't use up a draft.
    await recordAIFailure("exhbt_draft", { userId: user.id }, e);
    if (begun && neverAnswered(e)) await giveBack("draft_started", begun);
    return fail("We couldn't draft your write-up just now. Your files are saved and it didn't use up a draft: try again in a moment.", 502, why("ai"));
  }
  await store.logAICall({
    userId: user.id,
    step: "exhbt_draft",
    model: result.model,
    inputTokens: result.inputTokens,
    outputTokens: result.outputTokens,
    costUsd: result.costUsd,
  });

  // Flag numbers missing from the material, and any the model listed with a quote that isn't there.
  const fromText = unverifiedNumbers(result.doc, source);
  const badQuotes = misquoted(result.numbers, source);
  const seen = new Set<string>();
  const unverified = [...fromText, ...badQuotes].filter((v) => {
    const key = normaliseNumber(v) ?? v;
    if (!v || seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const doc = {
    ...result.doc,
    ...(link ? { evidence: { kind: "link" as const, href: link, label: "See the work" } } : {}),
    unverified,
  };
  if (!target) await startPageOnNew(user.id);
  const id = target ? target.id : await store.createExhbt(user.id, doc);
  if (target) await store.saveExhbtDraft(id, user.id, doc);
  // The claim marks this request's own event, so that one, and never another request's, is what a refusal below gives back.
  const claim = crypto.randomUUID();
  await store.logEvent("exhbt_drafted", user.id, { exhbtId: id, model: result.model, unverified: unverified.length, files: fileIds.length, claim, ...(buildId ? { buildId, formatReason: result.formatReason } : {}) });

  // The draft limit race: two requests can both pass the check above while the AI works. Now
  // this draft is saved and counted, check again and, if it went over (drafts or exhbts), take
  // it back. Fail closed: when two race at the limit, both can be refused and the person tries
  // again. Files are attached only after this, so a refusal leaves their uploads for the retry.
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
    if (now.ok) return fail("Two drafts were being written at once, so neither was kept. It didn't use up a draft: try again.", 409, why("crossed"));
    return fail(after.reason, after.status, { upgradeTo: after.upgradeTo ?? null, ...why(after.status === 429 ? "used" : "room") });
  }
  if (fileIds.length) await store.attachFiles(user.id, id, fileIds);

  // Keep the source text and the AI's version with the exhbt, for "Rewrite" and "Back to the AI version".
  // Only now, after the limit re-check, so a refused draft leaves nothing behind. The draft is
  // already saved, so a failure here costs only those two helpers.
  try {
    await saveDraftSource(user.id, id, source);
    await saveAiVersion(user.id, id, aiVersionOf(result.doc, source, badQuotes));
  } catch (e) {
    console.error("draft source save failed", (e as Error).message);
  }

  if (buildId) return NextResponse.json(startDraft(id, doc, result.formatReason));
  return NextResponse.json({ id, unverified, format: formatOf(doc), formatReason: result.formatReason });
}
