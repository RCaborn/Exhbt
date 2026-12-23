"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Circle, FileText, Loader2 } from "lucide-react";
import { FileInput } from "@astryxdesign/core/FileInput";
import { DOC_ACCEPT, DocError, DocNeedsServer, countWords, extractTextInBrowser, readOnServerFull } from "@/lib/doc-readers";
import { filesBudget, keepStartAndEnd, LEFT_OUT, sharesOf } from "@/lib/material";
import { removeFile } from "@/components/editor/media";
import { UpgradePrompt } from "@/components/site/UpgradePrompt";
import { finishUpload } from "@/components/team/finish-upload";
import { Button } from "@/components/ui/Button";
import { TextAreaField, TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import type { Plan } from "@/lib/entitlements";
import { formatLimits } from "@/lib/exhbt/blocks";
import { FORMAT_RULES, isFormat } from "@/lib/exhbt/formats";
import { isLayoutReason, type FigureNews } from "@/lib/exhbt/drafted";
import type { PdfPages } from "@/lib/figures/pdf";
import { Tick } from "@/components/ui/Tick";
import "./add-exhbt.css";
import type { OfficeRead } from "@/lib/figures/office";
import {
  drawPages,
  officeCandidates,
  pdfCandidates,
  pictureCandidates,
  placeFigure,
  prepareFigure,
  readOffice,
  readPicture,
  withinCaps,
  type Candidate,
  type FigureOutcome,
  type FigureSource,
  type PictureSource,
  type ReadyFigure,
} from "./figure";

/**
 * The upload step: files are read on the device as they're added (scans and photos ask before
 * being sent to the AI reader), uploaded straight to Storage with a signed URL, then "Draft my
 * exhbt" sends the text, notes and link to /api/exhbts/draft and opens the editor. Each file is
 * read whole; the draft gets all of it while the files fit the material budget together, and
 * otherwise each file's share, the start and the end of a long one (lib/material.ts). Each file's
 * line says which.
 *
 * A PDF read on the device also has its first pages drawn small, and a Word or PowerPoint file has
 * its pictures read out of it. While the draft is written, the pages and pictures that may hold a
 * chart, diagram or photo go to /api/exhbts/figure-pick, with the PNG or JPEG files the person
 * uploaded and agreed to send; the figure picked is cut out, uploaded and put on the exhbt before
 * the editor opens, in place of the graph the draft drew when it is a graph itself (decisions 0017
 * and 0025, ./figure.ts). A scan's pages, and a picture file, are sent only once the person has
 * agreed. A layout that takes pictures (a gallery, a before and after, an event) also gets the
 * person's uploaded pictures, the lead first, up to its cap; an essay takes nothing. The editor then
 * says, once, which layout was chosen and why, and what came of looking for a figure.
 */

/** How long, after the draft is saved, the page waits for the figure before opening the editor without it. */
const FIGURE_WAIT_MS = 20_000;
const isPdfFile = (f: File) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
const isOfficeFile = (f: File) => /\.(docx|pptx)$/i.test(f.name);
/** A PNG or JPEG: the pictures a person's own upload can put on an exhbt. */
const isPlainPicture = (f: File) => f.type === "image/png" || f.type === "image/jpeg" || /\.(png|jpe?g)$/i.test(f.name);

type Item = {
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

/** A file from a team project to draft from (decision 0013), read in the browser like any other. */
export type PreloadFile = { fileId: string; name: string; mime: string; url: string };

/** What the drafting view says, and when (seconds after pressing the button) each step starts. The last stays until the answer arrives. */
const DRAFT_STEPS = [
  { label: "Reading your files", at: 0 },
  { label: "Finding the numbers", at: 6 },
  { label: "Writing up your project", at: 13 },
] as const;

const MB = 1024 * 1024;
/** Enough material to draft from; the server asks for the same. */
const MIN_WORDS = 20;
const isImage = (f: File) => f.type.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(f.name);

/** Counts from the files being drafted from, waiting at most two seconds for the PDF pages that are still being drawn. */
async function uploadSignals(files: Item[], pages: Map<string, Promise<PdfPages | null>>) {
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
const sizeLabel = (b: number) => (b < MB ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / MB).toFixed(1)} MB`);

/**
 * `into`: a teammate's own exhbt to draft into instead of starting a new one, with `preload`,
 * the team project's files they were given.
 */
export function DraftForm({ maxFileMb, into, preload = [] }: { maxFileMb: number; into?: string; preload?: PreloadFile[] }) {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [notes, setNotes] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; limit?: boolean; upgradeTo?: Plan } | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  // Drafting progress: which step is under way, and whether the answer has arrived (all done).
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);
  // Picking a figure from a PDF, beside the draft: not tried, under way, or finished (found or not).
  const [figure, setFigure] = useState<"none" | "working" | "done">("none");
  // Each PDF's pages, drawn once it has been read on the device (decision 0017).
  const pages = useRef(new Map<string, Promise<PdfPages | null>>());
  // Each Word or PowerPoint file's pictures, read once it has been read on the device (decision 0025).
  const office = useRef(new Map<string, Promise<{ kind: "docx" | "pptx"; read: OfficeRead } | null>>());
  // The picture files the person agreed to send to be read, and so to be looked at for the key figure.
  const agreed = useRef(new Set<string>());
  useEffect(() => {
    const drawn = pages.current;
    return () => drawn.forEach((p) => void p.then((x) => x?.pages.forEach((t) => URL.revokeObjectURL(t.url))));
  }, []);
  useEffect(() => {
    if (!busy) return;
    setStep(0);
    setDone(false);
    const timers = DRAFT_STEPS.slice(1).map((s, i) => setTimeout(() => setStep(i + 1), s.at * 1000));
    return () => timers.forEach(clearTimeout);
  }, [busy]);

  const patch = (key: string, p: Partial<Item>) => setItems((list) => list.map((it) => (it.key === key ? { ...it, ...p } : it)));

  async function upload(key: string, file: File) {
    patch(key, { upload: "uploading" });
    try {
      const res = await fetch("/api/files/upload-url", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: file.name, mime: file.type, bytes: file.size, kind: isImage(file) ? "image" : "source" }),
      });
      const data = (await res.json().catch(() => ({}))) as { fileId?: string; uploadUrl?: string; headers?: Record<string, string>; error?: string };
      if (!res.ok || !data.fileId || !data.uploadUrl) throw new DocError(data.error ?? "We couldn't upload that file.");
      const put = await fetch(data.uploadUrl, { method: "PUT", headers: data.headers, body: file });
      if (!put.ok) {
        await fetch(`/api/files/${data.fileId}`, { method: "DELETE" }).catch(() => undefined);
        throw new DocError("The upload didn't finish. Remove the file and try again.");
      }
      patch(key, { upload: "done", fileId: data.fileId });
      // Fingerprints the stored file; a match on someone else's exhbt raises the team prompt.
      void finishUpload(data.fileId, file.name);
    } catch (e) {
      patch(key, { upload: "failed", error: e instanceof DocError ? e.message : "We couldn't upload that file. Check your connection." });
    }
  }

  /** Reads a file on the device; then uploads it, unless it's already stored (a team file). */
  async function read(key: string, file: File, uploadAfter: boolean) {
    try {
      // The whole file, so its words can be counted and its end kept: what the draft reads of it is its share of the
      // budget, worked out below with the other files (lib/material.ts).
      const text = await extractTextInBrowser(file, { maxChars: Number.POSITIVE_INFINITY });
      patch(key, { status: "ready", text });
      if (uploadAfter) void upload(key, file);
      // Read on the device, so its pages can be drawn here for picking a figure. A scan's are drawn only once the person agrees to send it (readOnServerFor).
      if (isPdfFile(file)) pages.current.set(key, drawPages(file));
      if (isOfficeFile(file)) office.current.set(key, readOffice(file));
    } catch (e) {
      if (e instanceof DocNeedsServer) {
        patch(key, { status: "consent", needs: e.kind });
        if (uploadAfter) void upload(key, file);
      } else {
        patch(key, { status: "error", error: e instanceof DocError ? e.message : "We couldn't read that file." });
      }
    }
  }

  async function add(files: FileList | File[] | null) {
    setError(null);
    for (const file of Array.from(files ?? [])) {
      const key = `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`;
      if (file.size > maxFileMb * MB) {
        setItems((l) => [...l, { key, file, status: "error", text: "", upload: "none", error: `Over the ${maxFileMb} MB limit for each file on your plan.` }]);
        continue;
      }
      setItems((l) => [...l, { key, file, status: "reading", text: "", upload: "none" }]);
      await read(key, file, true);
    }
  }

  // A team project's files: fetched from storage and read here, like a file just chosen.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      for (const p of preload) {
        const key = `team-${p.fileId}`;
        let file: File;
        try {
          const res = await fetch(p.url);
          if (!res.ok) throw new Error(String(res.status));
          file = new File([await res.blob()], p.name, { type: p.mime });
        } catch {
          if (!cancelled) setItems((l) => [...l, { key, file: new File([], p.name), status: "error", text: "", upload: "none", kept: true, error: "We couldn't open this file. Reload the page to try again." }]);
          continue;
        }
        if (cancelled) return;
        setItems((l) => (l.some((x) => x.key === key) ? l : [...l, { key, file, status: "reading", text: "", upload: "done", fileId: p.fileId, kept: true }]));
        await read(key, file, false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  /** Lets a file's drawn pages go, so they can't be sent for a figure. */
  function forgetPages(key: string) {
    const drawn = pages.current.get(key);
    pages.current.delete(key);
    office.current.delete(key);
    agreed.current.delete(key);
    void drawn?.then((x) => x?.pages.forEach((t) => URL.revokeObjectURL(t.url)));
  }

  async function readOnServerFor(it: Item) {
    patch(it.key, { status: "transcribing", error: undefined });
    // They've agreed to send the scan, to be read and to be looked at for a figure (decision 0025).
    // Its pages are drawn here, on the device, and go with the draft like any other PDF's.
    if (it.needs === "scan" && !pages.current.has(it.key)) pages.current.set(it.key, drawPages(it.file));
    // A picture they agree to send to be read is looked at for the key figure too, as the card says.
    if (it.needs === "image" && isPlainPicture(it.file)) agreed.current.add(it.key);
    try {
      const { text, truncated } = await readOnServerFull(it.file, "/api/files/transcribe");
      patch(it.key, { status: "ready", text, truncated });
    } catch (e) {
      patch(it.key, { status: "consent", error: e instanceof DocError ? e.message : "We couldn't read that file." });
    }
  }

  async function remove(it: Item) {
    setItems((l) => l.filter((x) => x.key !== it.key));
    forgetPages(it.key);
    if (it.fileId && !it.kept) await fetch(`/api/files/${it.fileId}`, { method: "DELETE" }).catch(() => undefined);
  }

  const working = items.some((it) => it.status === "reading" || it.status === "transcribing" || it.upload === "uploading");
  const material = items.filter((it) => it.status === "ready" && it.text);
  // What the draft reads of each file (lib/material.ts): all of it while the files fit the budget together; otherwise each
  // file its share, the longest cut to their start and their end. Each file's line says which, and that is what is sent.
  const reading = useMemo(() => {
    const ready = items.filter((it) => it.status === "ready" && it.text);
    const shares = sharesOf(
      ready.map((it) => it.text.length),
      filesBudget(ready.map((it) => it.file.name)),
    );
    return new Map(ready.map((it, i) => [it.key, readingOf(it.text, shares[i]!)]));
  }, [items]);
  const totalWords = material.reduce((n, it) => n + (reading.get(it.key)?.keptWords ?? 0), 0) + countWords(notes);
  const canDraft = ready && !working && !busy && totalWords >= MIN_WORDS;

  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    if (!canDraft) return;
    setBusy(true);
    setError(null);
    // The figure, picked beside the draft from the PDFs whose pages were drawn on this device
    // (decision 0017): those read here, and scans the person agreed to send (decision 0025).
    const stop = new AbortController();
    const drawn = material.filter((it) => pages.current.has(it.key));
    const officeFiles = material.filter((it) => office.current.has(it.key));
    // The picture files they agreed to send, stored and read.
    const toSend = items.filter((it) => agreed.current.has(it.key) && it.status === "ready" && it.upload === "done" && it.fileId);
    const looking = drawn.length + officeFiles.length + toSend.length > 0;
    setFigure(looking ? "working" : "none");
    // Whether some pages or pictures went unlooked-at, so "no figure" is never said of what nobody saw: a PDF
    // longer than the pages drawn, pages past the caps on one pick, a file that couldn't be read, or pictures past the caps.
    let leftOut = false;
    // A chart drawn in Word or PowerPoint is not a picture and can't be lifted: said when nothing was picked.
    let chartFile = false;
    const figureJob: Promise<FigureOutcome> | null = looking
      ? (async (): Promise<FigureOutcome> => {
          const sources: FigureSource[] = [];
          for (const it of drawn) {
            const p = await pages.current.get(it.key);
            if (p) sources.push({ name: it.file.name, file: it.file, fileId: it.upload === "done" ? it.fileId : undefined, pages: p });
          }
          // A PDF's pages are labelled with its name; a picture from a Word or PowerPoint file, or one uploaded, with a number: "File 2, slide 3".
          let no = sources.length;
          const all: Candidate[] = sources.flatMap(pdfCandidates);
          let unread = drawn.length - sources.length;
          let capped = false;
          let readable = sources.length > 0;
          for (const it of officeFiles) {
            const o = await office.current.get(it.key);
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
    const ownPictures = items.filter((it) => it.status === "ready" || it.status === "consent").filter((it) => isPlainPicture(it.file) && it.upload === "done" && it.fileId).map((it) => it.fileId!);
    // Counts from the upload for the AI's choice of layout (decision 0024): picture files, PDF pages, and
    // pages with pictures on them. Never the pages. Waits at most two seconds and sends what is known.
    const signals = await uploadSignals(items.filter((it) => it.status === "ready"), pages.current);
    let placed = false;
    // Whatever happens to the draft, a figure that was uploaded but never placed is deleted.
    const dropUnplaced = () => {
      stop.abort();
      void figureJob?.then((f) => {
        // A picture they uploaded themselves is never deleted: it is theirs (it has no `picked`).
        if (f.status === "ready" && !placed && f.figure.picked) void removeFile(f.figure.fileId);
      });
    };
    try {
      const res = await fetch("/api/exhbts/draft", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          text: material.map((it) => `File: ${it.file.name}\n${reading.get(it.key)?.kept ?? it.text}`).join("\n\n"),
          notes,
          link: link.trim() || undefined,
          fileIds: items.filter((it) => it.upload === "done" && it.fileId).map((it) => it.fileId),
          signals,
          ...(into ? { into } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string; upgradeTo?: Plan | null; format?: string; formatReason?: string };
      if (!res.ok || !data.id) {
        // A plan limit (403/429) gets the upgrade offer; anything else is a plain error.
        const limit = res.status === 403 || res.status === 429;
        setError({ message: data.error ?? "We couldn't draft your write-up just now. Try again in a moment.", limit, upgradeTo: data.upgradeTo ?? undefined });
        dropUnplaced();
        setFigure("none");
        setBusy(false);
        return;
      }
      const format = isFormat(data.format) ? data.format : "case-study";
      // What the editor says about the figure when none goes on: none found, it couldn't look, or
      // there was no PDF to look in. A figure that does go on is read from the exhbt itself.
      let news: FigureNews | undefined;
      const takes = FORMAT_RULES[format].fromWork;
      if (takes === "none") {
        // The layout takes nothing from the work (decision 0025): the pick is dropped below, nothing is placed, nothing is said.
      } else {
        // The figure goes on before the editor opens, so the editor's first save already has it.
        // A pick that takes longer than the wait is one that couldn't look, not one that found nothing.
        const late = new Promise<FigureOutcome>((r) => setTimeout(() => r({ status: "failed" }), FIGURE_WAIT_MS));
        const fig: FigureOutcome | null = figureJob ? await Promise.race([figureJob, late]) : null;
        let lead: ReadyFigure | null = fig?.status === "ready" ? fig.figure : null;
        // A layout that takes pictures (a gallery, a before and after, an event) is made of the person's pictures: with none
        // chosen, the first uploaded leads, and they write its description.
        const own = takes === "pictures" ? ownPictures : [];
        if (!lead && own.length) lead = { fileId: own[0]!, kind: "other", alt: "", caption: "" };
        if (lead) {
          // The rest follow the lead, as many as the layout shows (FORMAT_LIMITS): the others stay among the exhbt's files.
          const room = Math.max(0, formatLimits(format).sections.image - 1);
          placed = await placeFigure(data.id, lead, own.filter((id) => id !== lead!.fileId).slice(0, room));
          if (!placed) news = "failed";
        } else if (!fig) {
          const files = items.filter((it) => it.status === "ready");
          if (files.length && !files.some((it) => isPdfFile(it.file) || isOfficeFile(it.file) || isPlainPicture(it.file))) news = "unread";
        } else if (fig.status === "none") news = chartFile ? "chart" : leftOut ? "partial" : "none";
        else if (fig.status === "failed") news = "failed";
      }
      dropUnplaced();
      setFigure((f) => (f === "none" ? f : "done"));
      setDone(true);
      // The editor says, once, which layout was chosen and why, and what came of looking for a figure
      // (lib/exhbt/drafted.ts). It reads these and takes them off the address.
      const said = new URLSearchParams({ drafted: format });
      if (isLayoutReason(data.formatReason)) said.set("why", data.formatReason);
      if (news) said.set("fig", news);
      // A beat to see every step ticked, then the editor.
      setTimeout(() => router.push(`/exhbts/${data.id}/edit?${said.toString()}`), 600);
    } catch {
      dropUnplaced();
      setFigure("none");
      setError({ message: "We couldn't reach the server. Check your connection and try again." });
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate data-ready={ready ? "true" : undefined} className="mt-8 space-y-6">
      {busy && <DraftingView step={step} done={done} words={totalWords} figure={figure} />}
      <div className={busy ? "hidden" : "space-y-6"}>
      <div>
        <FileInput
          id="files"
          mode="dropzone"
          label="Project files"
          description={`Reports and slides as PDF, Word or PowerPoint, text, CSV or Excel, and pictures. Up to ${maxFileMb} MB each.`}
          placeholder={items.length ? "Add more files" : "Choose or drop your project files"}
          accept={DOC_ACCEPT}
          isMultiple
          value={[]}
          onChange={(picked) => {
            const files = picked === null ? [] : Array.isArray(picked) ? picked : [picked];
            if (files.length) void add(files);
          }}
        />

        <ul id="file-list" aria-live="polite" className="mt-3 border-t border-line">
          {items.map((it) => (
            <li key={it.key} className="border-b border-line py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-semibold">
                    <FileText aria-hidden size={15} className="shrink-0" />
                    <span className="truncate">{it.file.name}</span>
                    <span className="shrink-0 text-sm font-normal text-graphite">{sizeLabel(it.file.size)}</span>
                  </p>
                  <p className="mt-0.5 text-sm" data-testid="file-status">
                    {statusText(it, reading.get(it.key))}
                  </p>
                  {it.truncated && (
                    <p className="mt-0.5 text-sm text-error" data-testid="file-truncated">
                      This file is too long for the AI reader: only the first part was read. Anything after that won&apos;t be in your draft, so add what matters to your notes.
                    </p>
                  )}
                  {it.error && <p className="mt-0.5 text-sm text-error">{it.error}</p>}
                </div>
                <Button size="sm" label={`Remove ${it.file.name}`} className="shrink-0" onClick={() => void remove(it)}>
                  Remove
                </Button>
              </div>

              {it.status === "consent" && (
                <div role="group" aria-label={`Read ${it.file.name}?`} className="mt-3 rounded-[12px] bg-mist p-4">
                  <p className="font-semibold">
                    {it.needs === "image" ? "That's a photo, so we can't read it on your device." : "That PDF looks like a scan, so we can't read it on your device."}
                  </p>
                  <p className="mt-1 text-sm text-graphite">
                    {it.needs === "image"
                      ? "We can send it to our AI reader, which turns it into text and checks whether it should be the main picture for your project. Only the text, a short description and a caption come back. The file stays private to you."
                      : "We can send it to our AI reader, which turns it into text and looks for a figure for your project, such as a graph. Only the text, where the figure is, a short description and a caption come back. The file stays private to you."}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-3">
                    <Button variant="primary" size="sm" onClick={() => void readOnServerFor(it)}>
                      Read it for me
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => {
                        // Not sent to be read, so not looked at for a figure either.
                        forgetPages(it.key);
                        patch(it.key, { status: "ready", text: "" });
                      }}
                    >
                      {it.needs === "image" ? "Keep it as a picture" : "Keep it without reading"}
                    </Button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>

      <TextAreaField
        id="notes"
        label="Notes (optional)"
        hint="What was the question, what did you do, what came of it? We draft only from your files and these notes."
        rows={5}
        value={notes}
        onChange={setNotes}
      />

      <TextField
        id="link"
        label="Link to the work (optional)"
        hint="A GitHub repository or a published report, starting https://"
        type="url"
        inputMode="url"
        value={link}
        onChange={setLink}
        placeholder="https://"
      />

      {error?.limit && <UpgradePrompt reason={error.message} upgradeTo={error.upgradeTo} tone="alert" />}
      {error && !error.limit && (
        <Notice
          status="error"
          title={error.message}
          action={
            <Button variant="primary" size="sm" label="Try again" disabled={!canDraft} onClick={() => void submit()}>
              Try again
            </Button>
          }
        >
          Your files and notes are still here.
        </Notice>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4 border-t border-line pt-6">
        <p className="text-sm text-graphite" aria-live="polite">
          {working ? "Reading and uploading your files…" : `${totalWords.toLocaleString("en-GB")} words to draft from`}
        </p>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <Button type="submit" variant="primary" size="lg" label="Draft my write-up" disabled={!canDraft}>
            Draft my write-up <ArrowRight aria-hidden size={18} strokeWidth={2.5} />
          </Button>
          {!canDraft && !working && totalWords < MIN_WORDS && (
            <p id="draft-hint" className="text-sm text-graphite">
              Add a file or a few sentences of notes to start.
            </p>
          )}
        </div>
      </div>
      </div>
    </form>
  );
}

/** What the draft reads of one file: the text it is sent, the file's words and the words sent, and whether that is all of it. */
type Reading = { kept: string; whole: boolean; words: number; keptWords: number };

function readingOf(text: string, share: number): Reading {
  const kept = keepStartAndEnd(text, share);
  const words = countWords(text);
  return kept === text ? { kept, whole: true, words, keptWords: words } : { kept, whole: false, words, keptWords: countWords(kept.replace(LEFT_OUT, "")) };
}

/** What the draft reads of a file, said plainly: all of it, its start and its end, or, for a scan the AI reader stopped part-way through, its first part. */
function whatWasRead(it: Item, r: Reading): string {
  const count = (x: number) => x.toLocaleString("en-GB");
  if (it.truncated) return `We read the first ${count(r.keptWords)} words`;
  return r.whole ? `We read all ${count(r.words)} words` : `We read ${count(r.keptWords)} of your ${count(r.words)} words: the start and the end`;
}

function statusText(it: Item, read: Reading | undefined): React.ReactNode {
  if (it.status === "reading") return "Reading…";
  if (it.status === "transcribing") return "Reading it with the AI reader. Scans can take up to 30 seconds…";
  if (it.status === "consent") return "Not read yet";
  if (it.status === "error") return null;
  const uploaded = it.kept ? " · from the team project" : it.upload === "uploading" ? " · uploading…" : it.upload === "done" ? " · uploaded" : "";
  return (
    <span className="inline-flex items-center gap-1.5">
      {read && read.keptWords > 0 && (
        <Tick size="xs" />
      )}
      {read && read.keptWords > 0 ? whatWasRead(it, read) : "Not read"}
      {uploaded}
    </span>
  );
}

/**
 * The wait, made calm (audit U1): three steps that advance on a timer and finish when the answer
 * arrives, with the usual time. The steps are a guide to what the draft does, not live progress.
 */
function DraftingView({ step, done, words, figure }: { step: number; done: boolean; words: number; figure: "none" | "working" | "done" }) {
  const current = done ? DRAFT_STEPS.length : step;
  type State = "done" | "active" | "waiting";
  const rows: { label: string; state: State; current: boolean }[] = DRAFT_STEPS.map((s, i) => ({
    label: s.label,
    state: i < current ? "done" : i === current ? "active" : "waiting",
    current: i === current,
  }));
  // Beside the draft, not after it: under way until the pick is in (decision 0017).
  if (figure !== "none") rows.push({ label: "Picking a figure from your report", state: figure === "done" ? "done" : "active", current: false });
  // The picture: an exhbt's outline that fills in as the steps pass (title and chart first, the writing last).
  const stage = done ? 3 : current;
  return (
    <section aria-labelledby="drafting-title" data-testid="drafting" className="drafting-view">
      <ExhbtOutline stage={stage} busy={!done} />
      <h2 id="drafting-title" className="text-[1.375rem]">
        {done ? "Your draft is ready" : "Drafting your write-up"}
      </h2>
      <p className="mt-1 text-graphite">
        Drafting from {words.toLocaleString("en-GB")} words. This usually takes about 20 seconds. Stay on this page.
      </p>
      <ol className="mt-5 space-y-2">
        {rows.map(({ label, state, current: now }) => {
          return (
            <li key={label} data-state={state} aria-current={now && state === "active" ? "step" : undefined} className={`flex items-center gap-2.5 ${state === "waiting" ? "text-graphite" : "font-semibold"}`}>
              {state === "done" ? (
                <Tick />
              ) : state === "active" ? (
                <Loader2 aria-hidden size={20} className="motion-safe:animate-spin" />
              ) : (
                <Circle aria-hidden size={20} strokeWidth={1.5} />
              )}
              <span>
                {label}
                <span className="sr-only">{state === "done" ? ", done" : state === "active" ? ", under way" : ", waiting"}</span>
              </span>
            </li>
          );
        })}
      </ol>
      <p role="status" aria-live="polite" className="sr-only">
        {done ? "Done. Opening your project." : `Step ${step + 1} of ${DRAFT_STEPS.length}: ${DRAFT_STEPS[step]!.label}`}
      </p>
    </section>
  );
}

/**
 * The wait's picture: the outline of an exhbt (a title, a chart, the writing) that fills in as the steps pass. Each part
 * is drawn in the theme's tokens and takes its fill when its step starts; under reduced motion nothing fades, the fill
 * just appears. The status is announced by the line under it, not by the picture, which is hidden from a screen reader.
 */
function ExhbtOutline({ stage, busy }: { stage: number; busy: boolean }) {
  const fill = (on: boolean) => (on ? "var(--color-success)" : "var(--color-background-muted)");
  return (
    <div role="progressbar" aria-label="Drafting your write-up" aria-busy={busy} className="drafting-outline" data-stage={stage}>
      <svg viewBox="0 0 160 120" width="160" height="120" aria-hidden focusable="false">
        <rect x="1.5" y="1.5" width="157" height="117" rx="10" fill="var(--color-background-surface)" stroke="var(--color-border)" strokeWidth="1.5" />
        <rect className="drafting-part" x="14" y="14" width="70" height="9" rx="4.5" fill={fill(stage >= 1)} />
        <rect className="drafting-part" x="14" y="30" width="46" height="5" rx="2.5" fill={fill(stage >= 1)} />
        <rect x="14" y="46" width="132" height="34" rx="6" fill="none" stroke="var(--color-border)" strokeWidth="1.5" strokeDasharray="4 3" />
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} className="drafting-part" x={24 + i * 28} y={72 - [10, 18, 13, 22][i]!} width="16" height={[10, 18, 13, 22][i]} rx="2" fill={fill(stage >= 2)} />
        ))}
        {[0, 1, 2].map((i) => (
          <rect key={i} className="drafting-part" x="14" y={90 + i * 9} width={[132, 118, 84][i]} height="4" rx="2" fill={fill(stage >= 3)} />
        ))}
      </svg>
    </div>
  );
}
