"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Circle, FileText, Loader2 } from "lucide-react";
import { FileInput } from "@astryxdesign/core/FileInput";
import { DOC_ACCEPT, countWords } from "@/lib/doc-readers";
import { filesText, huntForFigure, sizeLabel, uploadSignals, whatWasRead, type IntakeItem, type Reading } from "@/lib/draft-intake";
import { MIN_WORDS } from "@/lib/draft-limits";
import { huntForGraph } from "@/lib/graph-making";
import { takeOver } from "@/lib/draft-handover";
import type { DraftRefused } from "@/lib/draft-wire";
import { useDraftIntake } from "@/lib/use-draft-intake";
import { UpgradePrompt } from "@/components/site/UpgradePrompt";
import { Button } from "@/components/ui/Button";
import { handFocus } from "@/components/ui/hand-focus";
import { TextAreaField, TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import type { Plan } from "@/lib/entitlements";
import { isFormat } from "@/lib/exhbt/formats";
import { isLayoutReason } from "@/lib/exhbt/drafted";
import { Tick } from "@/components/ui/Tick";
import "./add-exhbt.css";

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
 *
 * The reading, counting, cutting and picking are in lib/draft-intake.ts, which the start at /build shares.
 */

/** A file from a team project to draft from (decision 0013), read in the browser like any other. */
export type PreloadFile = { fileId: string; name: string; mime: string; url: string };

/** What the drafting view says, and when (seconds after pressing the button) each step starts. The last stays until the answer arrives. */
const DRAFT_STEPS = [
  { label: "Reading your files", at: 0 },
  { label: "Finding the numbers", at: 6 },
  { label: "Writing up your project", at: 13 },
] as const;

/**
 * `into`: a teammate's own exhbt to draft into instead of starting a new one, with `preload`,
 * the team project's files they were given.
 */
export function DraftForm({ maxFileMb, into, preload = [], graphs = false }: { maxFileMb: number; into?: string; preload?: PreloadFile[]; /** Whether this person gets the new graphs (decision 0046): one is made from the files once the draft is stored. */ graphs?: boolean }) {
  const router = useRouter();
  const { items, held, readings, words, working, put, add, read, readOnServer, keepUnread, remove } = useDraftIntake({ maxFileMb });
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
  useEffect(() => {
    if (!busy) return;
    setStep(0);
    setDone(false);
    const timers = DRAFT_STEPS.slice(1).map((s, i) => setTimeout(() => setStep(i + 1), s.at * 1000));
    return () => timers.forEach(clearTimeout);
  }, [busy]);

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
          if (!cancelled) put({ key, file: new File([], p.name), status: "error", text: "", upload: "none", kept: true, error: "We couldn't open this file. Reload the page to try again." });
          continue;
        }
        if (cancelled) return;
        put({ key, file, status: "reading", text: "", upload: "done", fileId: p.fileId, kept: true });
        await read(key, file, false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  // Files the folder page couldn't make a project of, handed over for this form to ask about (decision 0048).
  const handed = useRef(false);
  useEffect(() => {
    if (handed.current) return;
    handed.current = true;
    const files = takeOver();
    if (files.length) void add(files);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  const totalWords = words + countWords(notes);
  const canDraft = ready && !working && !busy && totalWords >= MIN_WORDS;

  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    if (!canDraft) return;
    setBusy(true);
    setError(null);
    // The figure, picked beside the draft.
    const hunt = huntForFigure(items, held.current);
    setFigure(hunt.looking ? "working" : "none");
    // The person's own readings, read beside it. The graph is made once there is a draft, and the editor doesn't wait for it.
    const graph = graphs ? huntForGraph(items, notes) : null;
    const signals = await uploadSignals(items, held.current.pages);
    try {
      const res = await fetch("/api/exhbts/draft", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          text: filesText(items, readings),
          notes,
          link: link.trim() || undefined,
          fileIds: items.filter((it) => it.upload === "done" && it.fileId).map((it) => it.fileId),
          signals,
          ...(into ? { into } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string; why?: DraftRefused["why"]; upgradeTo?: Plan | null; format?: string; formatReason?: string };
      if (!res.ok || !data.id) {
        // A plan limit gets the upgrade offer. Anything else, the day's limit on failures too, is a plain error.
        const limit = data.why === "used" || data.why === "room";
        setError({ message: data.error ?? "We couldn't draft your write-up just now. Try again in a moment.", limit, upgradeTo: data.upgradeTo ?? undefined });
        hunt.drop();
        graph?.drop();
        setFigure("none");
        setBusy(false);
        return;
      }
      const format = isFormat(data.format) ? data.format : "case-study";
      // The figure goes on before the editor opens, so the editor's first save already has it.
      const { news } = await hunt.settle(data.id, format);
      graph?.settle(data.id, format);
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
      hunt.drop();
      graph?.drop();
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
            if (!files.length) return;
            setError(null);
            void add(files);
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
                    {statusText(it, readings.get(it.key))}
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
                    <Button variant="primary" size="sm" onClick={() => void readOnServer(it)}>
                      Read it for me
                    </Button>
                    <Button size="sm" onClick={() => keepUnread(it)}>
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
            <Button
              variant="primary"
              size="sm"
              label="Try again"
              disabled={!canDraft}
              onClick={(e) => {
                // The button goes with its notice, and the focus would go with the button.
                handFocus(e, document.getElementById("main"));
                void submit();
              }}
            >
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

function statusText(it: IntakeItem, read: Reading | undefined): React.ReactNode {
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
