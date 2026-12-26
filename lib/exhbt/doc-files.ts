import type { ExhbtDoc } from "./blocks";
import { plainLeft, recipesIn, rowsFileOf, withoutMine, withoutOther } from "../graph-recipe";

/**
 * The stored files an exhbt doc points at: each image section's file, the picture a graph was read from and keeps for
 * its owner (decision 0058), the rows a long graph is drawn from (decision 0046) and the evidence file (links point at nothing we store). Pure, so the stores, the pages and the
 * tests share it.
 */
export function fileIdsIn(doc: Pick<ExhbtDoc, "sections" | "evidence">): string[] {
  const ids: string[] = [];
  for (const s of doc.sections) {
    if (s.kind === "image") ids.push(s.fileId);
    else if (s.kind === "graph" && s.mine) ids.push(s.mine.fileId);
  }
  ids.push(...rowsFilesIn(doc));
  if (doc.evidence?.kind === "file") ids.push(doc.evidence.fileId);
  return [...new Set(ids)];
}

/** The rows files alone, the other graph of a pair's included. */
export function rowsFilesIn(doc: Pick<ExhbtDoc, "sections"> | null | undefined): string[] {
  return (doc?.sections ?? []).flatMap((s) => (s.kind === "graph" ? recipesIn(s).flatMap((r) => rowsFileOf(r) ?? []) : []));
}

/**
 * The doc without any file the person doesn't own: an image section whose file isn't in `keep` is dropped, and so
 * is a file as the work. A graph whose rows aren't theirs keeps its section and its plain chart, and loses the
 * recipe. The other graph of a pair goes on its own, and so does the picture a graph was read from. The same object comes
 * back when nothing changes.
 */
export function withoutFiles<T extends Pick<ExhbtDoc, "sections" | "evidence">>(doc: T, keep: ReadonlySet<string>): T {
  const gone = (recipe: unknown) => {
    const id = rowsFileOf(recipe);
    return id !== null && !keep.has(id);
  };
  const sections = doc.sections
    .filter((s) => s.kind !== "image" || keep.has(s.fileId))
    .map((s) => (s.kind !== "graph" ? s : gone(s.recipe) ? plainLeft(s) : gone(s.other) ? withoutOther(s) : s))
    .map((s) => (s.kind === "graph" && s.mine && !keep.has(s.mine.fileId) ? withoutMine(s) : s));
  const evidenceGone = doc.evidence?.kind === "file" && !keep.has(doc.evidence.fileId);
  if (sections.length === doc.sections.length && sections.every((s, i) => s === doc.sections[i]) && !evidenceGone) return doc;
  const out = { ...doc, sections };
  if (evidenceGone) delete out.evidence;
  return out;
}

/** Stored file ids are UUIDs; anything else can't be ours (and must never reach a uuid column). */
export const looksLikeFileId = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
