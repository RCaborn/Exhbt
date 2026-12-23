import { drawPages, officeCandidates, pdfCandidates, pictureCandidates, placeFigure, prepareFigure, readOffice, readPicture, withinCaps, type Candidate, type FigureOutcome, type FigureSource, type PictureSource, type ReadyFigure } from "@/app/(app)/exhbts/new/figure";
import { removeFile } from "@/components/editor/media";
import { finishUpload } from "@/components/team/finish-upload";
import { DocError, DocNeedsServer, countWords, extractTextInBrowser } from "@/lib/doc-readers";
import { formatLimits } from "@/lib/exhbt/blocks";
import { MB } from "@/lib/draft-limits";
import type { FigureNews } from "@/lib/exhbt/drafted";
import { FORMAT_RULES, type Format } from "@/lib/exhbt/formats";
import type { OfficeRead } from "@/lib/figures/office";
import type { PdfPages } from "@/lib/figures/pdf";
import { filesBudget, keepStartAndEnd, LEFT_OUT, sharesOf } from "@/lib/material";

/**
 * What happens to a person's files between choosing them and asking for a draft: read on the device, counted, cut to
 * their share of the budget, stored, and looked through for a figure. The draft form (app/(app)/exhbts/new/DraftForm.tsx)
 * and the start (/build, decision 0045) both use it, so a file is read and cut in one way. `useDraftIntake`
 * (lib/use-draft-intake.ts) holds a list of files for a form; everything here is plain functions. Browser only.
 */

/** How long, after the draft is saved, the page waits for the figure before going on without it. */
const FIGURE_WAIT_MS = 20_000;

export const isPdfFile = (f: File) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
export const isOfficeFile = (f: File) => /\.(docx|pptx)$/i.test(f.name);
/** A PNG or JPEG: the pictures a person's own upload can put on an exhbt. */
export const isPlainPicture = (f: File) => f.type === "image/png" || f.type === "image/jpeg" || /\.(png|jpe?g)$/i.test(f.name);
export const isImage = (f: File) => f.type.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(f.name);

export const sizeLabel = (b: number) => (b < MB ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / MB).toFixed(1)} MB`);

export type IntakeItem = {
  key: string;
  file: File;
  /** reading → ready | consent (scan or photo) → transcribing → ready; or error. */
  status: "reading" | "consent" | "transcribing" | "ready" | "error";
  needs?: "scan" | "image";
  text: string;
  error?: string;
  upload: "uploading" | "done" | "failed" | "none";
  fileId?: string;
  /** A team project's file, already in this person's storage: taking it off the list doesn't delete it. */
  kept?: boolean;
  /** The AI reader stopped before the end of a long scan: only the first part was read (decision 0029). */
  truncated?: boolean;
};

/** What is held beside the list, by each file's key. */
export type Held = {
  /** Each PDF's pages, drawn once it has been read on the device (decision 0017). */
  pages: Map<string, Promise<PdfPages | null>>;
  /** Each Word or PowerPoint file's pictures, read once it has been read on the device (decision 0025). */
  office: Map<string, Promise<{ kind: "docx" | "pptx"; read: OfficeRead } | null>>;
  /** The picture files the person agreed to send to be read, and so to be looked at for the key figure. */
  agreed: Set<string>;
};
export const emptyHeld = (): Held => ({ pages: new Map(), office: new Map(), agreed: new Set() });

/** Lets a set of drawn pages go. */
export const releaseDrawn = (drawn: Promise<PdfPages | null> | undefined) => void drawn?.then((x) => x?.pages.forEach((t) => URL.revokeObjectURL(t.url)));

export type FileRead = { status: "ready"; text: string } | { status: "consent"; needs: "scan" | "image" } | { status: "error"; error: string };

/**
 * Reads a file on the device. The whole file, so its words can be counted and its end kept: what the draft reads of it
 * is its share of the budget, worked out with the other files (`readingsOf`).
 */
export async function readFile(file: File): Promise<FileRead> {
  try {
    return { status: "ready", text: await extractTextInBrowser(file, { maxChars: Number.POSITIVE_INFINITY }) };
  } catch (e) {
    if (e instanceof DocNeedsServer) return { status: "consent", needs: e.kind };
    return { status: "error", error: e instanceof DocError ? e.message : "We couldn't read that file." };
  }
}

/** Draws a PDF's pages, or takes the pictures out of a Word or PowerPoint file, for picking a figure. For a file read on the device; a scan's pages are drawn only once the person agrees to send it. */
export function drawFor(held: Held, key: string, file: File): void {
  if (isPdfFile(file)) held.pages.set(key, drawPages(file));
  if (isOfficeFile(file)) held.office.set(key, readOffice(file));
}

/** A file the server wouldn't store: a DocError to show, and the answer's status (413 is too big, or no storage left). */
export class NotStored extends DocError {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/**
 * Stores a file under the person's account and returns its id. Throws a DocError to show, NotStored when the server refused
 * the file. Signed in only. `signal` gives up on it, and then the record made for it goes. With `exhbtId`, one of their
 * projects, it belongs to that project from the start.
 */
export async function storeFile(file: File, { signal, exhbtId }: { signal?: AbortSignal; exhbtId?: string } = {}): Promise<string> {
  const res = await fetch("/api/files/upload-url", {
    method: "POST",
    signal,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: file.name, mime: file.type, bytes: file.size, kind: isImage(file) ? "image" : "source", ...(exhbtId ? { exhbtId } : {}) }),
  });
  const data = (await res.json().catch(() => ({}))) as { fileId?: string; uploadUrl?: string; headers?: Record<string, string>; error?: string };
  if (!res.ok || !data.fileId || !data.uploadUrl) throw new NotStored(data.error ?? "We couldn't upload that file.", res.status);
  const put = await fetch(data.uploadUrl, { method: "PUT", headers: data.headers, body: file, signal }).catch((e) => {
    if (signal) void fetch(`/api/files/${data.fileId}`, { method: "DELETE" }).catch(() => undefined);
    throw e;
  });
  if (!put.ok) {
    await fetch(`/api/files/${data.fileId}`, { method: "DELETE" }).catch(() => undefined);
    throw new DocError("The upload didn't finish. Remove the file and try again.");
  }
  // Fingerprints the stored file; a match on someone else's exhbt raises the team prompt.
  void finishUpload(data.fileId, file.name);
  return data.fileId;
}

/** What the draft reads of one file: the text it is sent, the file's words and the words sent, and whether that is all of it. */
export type Reading = { kept: string; whole: boolean; words: number; keptWords: number };

function readingOf(text: string, share: number): Reading {
  const kept = keepStartAndEnd(text, share);
  const words = countWords(text);
  return kept === text ? { kept, whole: true, words, keptWords: words } : { kept, whole: false, words, keptWords: countWords(kept.replace(LEFT_OUT, "")) };
}

/** The files that have words to draft from. */
export const materialOf = (items: IntakeItem[]): IntakeItem[] => items.filter((it) => it.status === "ready" && it.text);

/**
 * What the draft reads of each file (lib/material.ts), by key: all of it while the files fit the budget together;
 * otherwise each file its share, the longest cut to their start and their end. Each file's line says which, and that is
 * what is sent.
 */
export function readingsOf(items: IntakeItem[]): Map<string, Reading> {
  const ready = materialOf(items);
  const shares = sharesOf(
    ready.map((it) => it.text.length),
    filesBudget(ready.map((it) => it.file.name)),
  );
  return new Map(ready.map((it, i) => [it.key, readingOf(it.text, shares[i]!)]));
}

/** The files' text as the draft route takes it: each file's name over what is read of it. */
export const filesText = (items: IntakeItem[], readings: Map<string, Reading>): string =>
  materialOf(items)
    .map((it) => `File: ${it.file.name}\n${readings.get(it.key)?.kept ?? it.text}`)
    .join("\n\n");

/** What the draft reads of a file, said plainly: all of it, its start and its end, or, for a scan the AI reader stopped part-way through, its first part. */
export function whatWasRead(it: Pick<IntakeItem, "truncated">, r: Reading): string {
  const count = (x: number) => x.toLocaleString("en-GB");
  if (it.truncated) return `We read the first ${count(r.keptWords)} words`;
  return r.whole ? `We read all ${count(r.words)} words` : `We read ${count(r.keptWords)} of your ${count(r.words)} words: the start and the end`;
}

/**
 * Counts from the upload for the AI's choice of layout (decision 0024): picture files, PDF pages, and pages with
 * pictures on them. Never the pages. Waits at most two seconds for the pages still being drawn and sends what is known.
 */
export async function uploadSignals(items: IntakeItem[], pages: Held["pages"]) {
  const files = items.filter((it) => it.status === "ready");
  const imageFiles = files.filter((it) => isImage(it.file)).length;
  let pdfPages = 0;
  let pdfPicturePages = 0;
  const deadline = new Promise<null>((r) => setTimeout(() => r(null), 2000));
  await Promise.all(
    files.map(async (it) => {
      const p = pages.get(it.key);
      const read = p ? await Promise.race([p.catch(() => null), deadline]) : null;
      if (!read) return;
      pdfPages += read.pageCount;
      // Every page of a scan is a picture of a page, which says nothing about how visual the work is.
      if (it.needs !== "scan") pdfPicturePages += read.pages.filter((pg) => pg.marks.pictures > 0).length;
    }),
  );
  return { imageFiles: Math.min(50, imageFiles), pdfPages: Math.min(5000, pdfPages), pdfPicturePages: Math.min(5000, pdfPicturePages) };
}

export type FigureHunt = {
  /** False when nothing was given that a figure could be cut from. */
  looking: boolean;
  /**
   * Once the draft is saved: waits for the pick, puts it on the project, and says what came of it. `figure` is the one that
   * went on, or null; `news` is what the editor says when none did. A pick that comes to nothing is deleted.
   */
  settle: (exhbtId: string, format: Format) => Promise<{ figure: ReadyFigure | null; news?: FigureNews }>;
  /** Whatever happens to the draft: stops looking, and deletes a figure that was uploaded but never placed. */
  drop: () => void;
};

/**
 * Looks for the figure beside the draft, in the PDFs whose pages were drawn on this device (decision 0017), the pictures
 * in Word and PowerPoint files, and the picture files the person agreed to send (decision 0025).
 */
export function huntForFigure(items: IntakeItem[], held: Held): FigureHunt {
  const stop = new AbortController();
  const material = materialOf(items);
  const drawn = material.filter((it) => held.pages.has(it.key));
  const officeFiles = material.filter((it) => held.office.has(it.key));
  // The picture files they agreed to send, stored and read.
  const toSend = items.filter((it) => held.agreed.has(it.key) && it.status === "ready" && it.upload === "done" && it.fileId);
  const looking = drawn.length + officeFiles.length + toSend.length > 0;
  // Whether some pages or pictures went unlooked-at, so "no figure" is never said of what nobody saw: a PDF
  // longer than the pages drawn, pages past the caps on one pick, a file that couldn't be read, or pictures past the caps.
  let leftOut = false;
  // A chart drawn in Word or PowerPoint is not a picture and can't be lifted: said when nothing was picked.
  let chartFile = false;
  const job: Promise<FigureOutcome> | null = looking
    ? (async (): Promise<FigureOutcome> => {
        const sources: FigureSource[] = [];
        for (const it of drawn) {
          const p = await held.pages.get(it.key);
          if (p) sources.push({ name: it.file.name, file: it.file, fileId: it.upload === "done" ? it.fileId : undefined, pages: p });
        }
        // A PDF's pages are labelled with its name; a picture from a Word or PowerPoint file, or one uploaded, with a number: "File 2, slide 3".
        let no = sources.length;
        const all: Candidate[] = sources.flatMap(pdfCandidates);
        let unread = drawn.length - sources.length;
        let capped = false;
        let readable = sources.length > 0;
        for (const it of officeFiles) {
          const o = await held.office.get(it.key);
          no++;
          if (!o) {
            unread++;
            continue;
          }
          readable = true;
          if (o.read.nativeChart) chartFile = true;
          if (o.read.skipped > 0) capped = true;
          all.push(...(await officeCandidates({ name: it.file.name, file: it.file, fileId: it.upload === "done" ? it.fileId : undefined, read: o.read }, no)));
        }
        const pictures: PictureSource[] = [];
        for (const it of toSend) {
          const r = await readPicture(it.file);
          if (r) pictures.push({ name: it.file.name, file: it.file, fileId: it.fileId!, ...r });
          else unread++;
        }
        if (pictures.length) readable = true;
        all.push(...(await pictureCandidates(pictures, no + 1)));
        // Nothing that could be looked at could be read: that isn't "no figure".
        if (!readable) return { status: "failed" };
        const candidates = withinCaps(all);
        leftOut = unread > 0 || capped || candidates.length < all.length || sources.some((s) => s.pages.pageCount > s.pages.pages.length);
        return prepareFigure(candidates, stop.signal);
      })().catch((): FigureOutcome => ({ status: "failed" }))
    : null;
  // The person's own PNG and JPEG uploads, in the order uploaded, for a layout that takes pictures (decision 0025).
  const ownPictures = items.filter((it) => (it.status === "ready" || it.status === "consent") && isPlainPicture(it.file) && it.upload === "done" && it.fileId).map((it) => it.fileId!);

  let placed = false;
  let dropped = false;
  const drop = () => {
    if (dropped) return;
    dropped = true;
    stop.abort();
    void job?.then((f) => {
      // A picture they uploaded themselves is never deleted: it is theirs (it has no `picked`).
      if (f.status === "ready" && !placed && f.figure.picked) void removeFile(f.figure.fileId);
    });
  };

  const settle: FigureHunt["settle"] = async (exhbtId, format) => {
    try {
      const takes = FORMAT_RULES[format].fromWork;
      // The layout takes nothing from the work (decision 0025): the pick is dropped below, nothing is placed, nothing is said.
      if (takes === "none") return { figure: null };
      // A pick that takes longer than the wait is one that couldn't look, not one that found nothing.
      const late = new Promise<FigureOutcome>((r) => setTimeout(() => r({ status: "failed" }), FIGURE_WAIT_MS));
      const fig: FigureOutcome | null = job ? await Promise.race([job, late]) : null;
      let lead: ReadyFigure | null = fig?.status === "ready" ? fig.figure : null;
      // A layout that takes pictures (a gallery, a before and after, an event) is made of the person's pictures: with none
      // chosen, the first uploaded leads, and they write its description.
      const own = takes === "pictures" ? ownPictures : [];
      if (!lead && own.length) lead = { fileId: own[0]!, kind: "other", alt: "", caption: "" };
      if (lead) {
        // The rest follow the lead, as many as the layout shows (FORMAT_LIMITS): the others stay among the exhbt's files.
        const room = Math.max(0, formatLimits(format).sections.image - 1);
        placed = await placeFigure(exhbtId, lead, own.filter((id) => id !== lead!.fileId).slice(0, room));
        return placed ? { figure: lead } : { figure: null, news: "failed" };
      }
      if (!fig) {
        const files = items.filter((it) => it.status === "ready");
        const lookable = files.some((it) => isPdfFile(it.file) || isOfficeFile(it.file) || isPlainPicture(it.file));
        return files.length && !lookable ? { figure: null, news: "unread" } : { figure: null };
      }
      if (fig.status === "none") return { figure: null, news: chartFile ? "chart" : leftOut ? "partial" : "none" };
      return { figure: null, news: "failed" };
    } finally {
      drop();
    }
  };

  return { looking, settle, drop };
}
