import { NextResponse } from "next/server";
import { z } from "zod/v4";
import { getCurrentUser } from "@/lib/auth";
import { loadAiVersion, loadDraftSource, saveAiVersion } from "@/lib/draft-tools";
import { fitted } from "@/lib/ai/draft-fit";
import { draftTargets } from "@/lib/ai/draft-targets";
import { FIGURE_KINDS, FigureBoxSchema, normaliseDoc, type Section } from "@/lib/exhbt/blocks";
import { asDrafted, blocksOf, graphsAsDrafted, mergeUnverified } from "@/lib/exhbt/draft-blocks";
import { formatOf, fromWorkOf } from "@/lib/exhbt/formats";
import { withMoreImages, withWorkVisual } from "@/lib/exhbt/sections";
import { checkedAgainst, sourcesOf, withNewNumbers, withSources } from "@/lib/exhbt/numbers";
import { normaliseNumber, numbersIn } from "@/lib/exhbt/verify";
import { clampBox, fitAlt, fitCaption } from "@/lib/figures/rules";
import { isPhase2Enabled } from "@/lib/site";
import { getStore } from "@/lib/store";

/**
 * Puts the visual picked from the person's upload on the exhbt just drafted (decisions 0017 and
 * 0025): an image section where the layout wants its key figure, marked as picked, so publishing
 * waits for the person to tick that they may share it. The draft page calls this after
 * /api/exhbts/draft and /api/exhbts/figure-pick, and after uploading the cropped picture, and
 * only then opens the editor, so the editor's first save already has the figure.
 *
 * This is where the work's own graph takes the place of the one the draft drew (withWorkVisual):
 * the draft and the pick run side by side, so neither knows the other's answer until here. A
 * picked graph, chart or results table removes the drafted graph sections; another visual keeps
 * them while the layout has room. A layout that takes nothing from the work gets nothing.
 *
 * Body: { fileId, alt, caption, kind?, replaces?, picked: { from, sourceFileId?, page?, media?, box? } } → 204.
 * `kind` is "graph", "table" or "other". Without one it is "other": nothing is removed.
 *
 * Safe to call at any time (release 2 review, figure-1):
 *  - Drafted graphs are removed only while the exhbt is still the fresh draft: nothing is picked yet
 *    and every graph on it is one the draft drew (the AI version keeps them, `drafted`). On an edited
 *    exhbt the figure is placed beside what is there and nothing is removed.
 *  - An exhbt never ends with two picked figures. When one is there already the answer is 409, unless
 *    the request says `replaces: true`, which takes the old picked figure off and puts the new one on.
 *  - The same picture sent twice is left alone (204).
 */

const Body = z.object({
  fileId: z.string().max(64),
  alt: z.string().max(2_000),
  caption: z.string().max(1_000).default(""),
  kind: z.enum(FIGURE_KINDS).default("other"),
  /** True when the new figure takes the place of the one already picked from the work. */
  replaces: z.boolean().default(false),
  /**
   * Where it was picked from: a page of a PDF, or a picture inside a Word or PowerPoint file. Absent for a picture the person
   * uploaded themselves: that is placed like an image they added by hand, with no mark and no tick (decision 0025).
   */
  picked: z
    .object({
      from: z.string().max(200),
      sourceFileId: z.string().max(64).optional(),
      page: z.number().int().min(1).max(10_000).optional(),
      media: z.string().max(200).optional(),
      box: FigureBoxSchema.optional(),
    })
    .optional(),
  /** More of the person's own uploaded pictures, in the order uploaded: put after the lead where the layout takes pictures (a gallery, a before and after, an event). */
  more: z.array(z.string().max(64)).max(12).default([]),
});

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isPhase2Enabled()) return fail("Not found", 404);
  const user = await getCurrentUser();
  if (!user) return fail("Log in first.", 401);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("That request wasn't complete.", 400);
  const { fileId, alt, caption, picked, replaces, more } = parsed.data;
  // A picture the person uploaded (no `picked`) takes nothing off the exhbt: it is theirs, not the work's own graph.
  const kind = picked ? parsed.data.kind : "other";

  const store = getStore();
  const { id } = await params;
  const [exhbt, file] = await Promise.all([store.getExhbt(id), store.getFile(fileId)]);
  if (!exhbt || exhbt.userId !== user.id) return fail("Project not found.", 404);
  if (!file || file.userId !== user.id || file.kind !== "image") return fail("Picture not found.", 404);
  if (picked?.sourceFileId) {
    const source = await store.getFile(picked.sourceFileId);
    if (!source || source.userId !== user.id) return fail("Source file not found.", 404);
  }

  let doc = normaliseDoc(exhbt.doc);
  const isPicked = (s: Section) => s.kind === "image" && !!s.picked;
  // Sent twice: it is on the exhbt already, and nothing changes.
  if (doc.sections.some((s) => s.kind === "image" && s.fileId === fileId)) return new NextResponse(null, { status: 204 });
  if (doc.sections.some(isPicked)) {
    if (!replaces) return fail("This project already has a figure from your work.", 409);
    doc = { ...doc, sections: doc.sections.filter((s) => !isPicked(s)) };
  }
  // Fresh draft: no figure picked yet (just made sure) and every graph is one the draft drew. Otherwise any graph may be the person's.
  // Compared as graphs, not as JSON text: the database hands the exhbt back with its keys in another order (graphsAsDrafted).
  const ai = await loadAiVersion(user.id, id).catch(() => null);
  const fresh = !replaces && graphsAsDrafted(doc, ai?.drafted);
  // The AI's caption is cut to its target for the layout (decision 0030); withWorkVisual applies the rule and puts the picture where the layout wants it.
  const shown = fitCaption(caption, draftTargets(formatOf(doc)).captionWords);
  const result = withWorkVisual(doc, {
    fileId,
    kind,
    alt: fitAlt(alt),
    caption: shown,
    ...(picked
      ? {
          picked: {
            from: picked.from.trim() || "your file",
            ...(picked.sourceFileId ? { sourceFileId: picked.sourceFileId } : {}),
            ...(picked.page ? { page: picked.page } : {}),
            ...(picked.media ? { media: picked.media } : {}),
            ...(picked.box ? { box: clampBox(picked.box) } : {}),
            // Never ticked for them: publishing waits until they say they may share it.
            shareOk: false,
          },
        }
      : {}),
  }, { keepGraphs: !fresh });
  if (result.why === "already") return new NextResponse(null, { status: 204 });
  // The layout takes nothing from the work, or its images are full. The page deletes the picture it uploaded.
  if (result.why === "not-wanted") return fail("This layout doesn't take a figure from your files.", 409);
  if (!result.placed) return fail("There's no room for another image on this project.", 409);
  let next = result.doc;
  // A layout that takes pictures (a gallery, a before and after, an event) takes the person's other uploaded pictures too,
  // after the lead, in the order uploaded, as many as it shows (withMoreImages stops at its cap). Each must be their own image file.
  let extra: string[] = [];
  if (more.length && fromWorkOf(next) === "pictures") {
    const files = await Promise.all(more.map((f) => store.getFile(f)));
    const own = more.filter((f, i) => files[i]?.userId === user.id && files[i]?.kind === "image" && f !== fileId && more.indexOf(f) === i);
    next = withMoreImages(next, own);
    // Only those that went on are counted and attached here; the draft attached every uploaded file already.
    extra = own.filter((f) => next.sections.some((s) => s.kind === "image" && s.fileId === f));
  }
  // The caption can take a draft past the page's words again. What the AI wrote then gives way once more, and only while nobody has typed in it.
  const placed = next;
  if (asDrafted(doc, ai)) next = fitted(next);

  // The caption is the AI's words on the page, so its numbers get the draft's check
  // (lib/exhbt/verify.ts): any not in the person's material is flagged in the editor to confirm.
  const source = await loadDraftSource(user.id, id).catch(() => null);
  const words = checkedAgainst(doc, source ?? "");
  const known = new Set(numbersIn(words).map(normaliseNumber));
  // The alt text too: the model writes numbers into it that it read off the picture (decision 0025).
  const written = [...numbersIn(shown), ...numbersIn(fitAlt(alt))];
  const notFound = written.filter((n) => !known.has(normaliseNumber(n)));
  // On a project with `checks` the found ones wait too, each with its source (withNewNumbers, lib/exhbt/numbers.ts).
  const checked = doc.checks ? withNewNumbers(doc, { ...next, checks: doc.checks }, notFound) : { ...next, unverified: mergeUnverified(next.unverified ?? [], notFound) };
  const sources = doc.checks ? sourcesOf(written.filter((n) => known.has(normaliseNumber(n))), [], words) : [];
  if (!(await store.saveExhbtDraft(id, user.id, checked))) return fail("Project not found.", 404);
  // The graphs the figure took the place of are kept with the AI version, beside what is there, so the
  // editor can offer them back (decision 0026). Nothing reads them yet. A failure here loses nothing on the page.
  if (result.removed.length || sources.length || next !== placed) {
    try {
      const { unread, ...latest } = await loadAiVersion(user.id, id);
      const numbers = withSources(latest.numbers, sources, notFound);
      const graphs = [...(latest.graphs ?? []), ...result.removed.map((s) => s.chart)];
      // One that couldn't be read just now is left as it is: saved over, the rest of it would be lost.
      if (!unread) await saveAiVersion(user.id, id, { ...latest, ...(next !== placed ? { blocks: blocksOf(next) } : {}), ...(graphs.length ? { graphs } : {}), ...(numbers ? { numbers } : {}) });
    } catch (e) {
      console.error("ai version graphs save failed", (e as Error).message);
    }
  }
  await store.attachFiles(user.id, id, [fileId, ...extra]);
  await store.logEvent("figure_added", user.id, {
    exhbtId: id,
    from: !picked ? "picture" : picked.page ? "pdf" : "office",
    kind,
    graphsRemoved: result.removed.length,
    pictures: extra.length,
  });
  return new NextResponse(null, { status: 204 });
}
