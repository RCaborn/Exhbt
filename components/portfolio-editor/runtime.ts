"use client";

import { createContext, useContext, useMemo } from "react";
import type { JobLinkPageEdit } from "@/app/(app)/job-links/actions";
import type { PortfolioData } from "@/app/(app)/portfolio/load";
import type { BuilderState } from "@/app/(app)/portfolio/steps";
import type { SaveStatus } from "@/app/(app)/portfolio/useBuilder";
import { useAtom, type Atom } from "@/components/exhbt-editor/atom";
import type { HomePath } from "@/components/portfolio/home-ctx";
import type { JobCard } from "@/lib/jobs/lines";
import type { JobLinkPick } from "@/lib/store";
import { triedDraft, tryingOf } from "./tiles/trying";

/*
 * What every part of the one-page portfolio editor reads and calls (decision 0031): the edited state
 * (`BuilderState`, the step builder's own), what the loader gave, the view (the open sheet, a look being
 * previewed, each field's problem) and the actions. The sections and tiles (F), the bar and its sheets
 * (G) and the phone's parts (I) are built on the four hooks below and nothing else of the editor's.
 *
 * The state is kept in an atom outside React, written in the same breath as the change itself, so a part
 * that reads one slice draws again only when that slice changes, and a field's words are back in it
 * before the browser paints the key. PortfolioEditor.tsx makes the runtime; saving is `useBuilder`'s.
 */

/** The menus, sheets and popovers a part can ask for by name. "jobs" is the picker of pages under the rail's width (jobs/JobRail.tsx); "intro" is Suggest an intro's popover, "aim" the sheet that asks for the job or industry (sheets/AimSheet.tsx), "refresh" the view a new look is tried on in (refresh/open.tsx). */
export type PortfolioSheet = "photo" | "look" | "address" | "job-links" | "team" | "links" | "reorder" | "item" | "jobs" | "intro" | "aim" | "refresh";

/**
 * One job link's page as it is being edited (decision 0031: "the job links are all sub portfolios"): the picks
 * in the order the employer sees them, each with its reason, and the intro, paragraphs a blank line apart. `lines` are the lines for
 * the job, which only the person sees (decision 0067): absent until they are written, or where this person hasn't got them.
 */
export type JobDraft = { picks: JobLinkPick[]; intro: string; lines?: JobCard[] };
/** Every job link's draft, by the link's id. Saved by its own `useBuilder`, as the portfolio's state is. */
export type JobDrafts = Record<string, JobDraft>;

export type PortfolioEditorApi = {
  /** Applies a change at once and saves it shortly after. `undo` is the past-tense phrase Undo names ("removed Experience"); typing passes none. */
  change(update: (s: BuilderState) => BuilderState, undo?: string): void;
  /** Writes one field by its path, with no undo entry (typing). */
  setAt(path: HomePath, value: unknown): void;
  /**
   * Opens a menu, sheet or popover by name; close() puts the focus back where it was. `trigger` is what was pressed to
   * open it (for a choice in a menu, the menu's button): it takes the focus first if it lacks it, as a pressed button
   * does everywhere but Safari, so the sheet gives the focus back to it when it closes. Without one (a field's "Show
   * me", the address's ?open=) the focus goes back to whatever had it.
   */
  open(sheet: PortfolioSheet, trigger?: HTMLElement | null): void;
  close(): void;
  /**
   * A sheet's dialog has closed and handed the focus back (ui/Sheet.tsx calls it with that dialog). If the focus ends
   * on the page's body, or on something no longer on the page, it goes back to what opened the sheet; anywhere else it
   * stays.
   */
  sheetClosed(sheet: PortfolioSheet, dialog: HTMLElement): void;
  /** Says something in the polite live region. */
  say(message: string): void;
  /** Scrolls to and focuses the field or anchor with this data-path, opening what it lives in first. */
  jumpTo(path: HomePath): void;
  /** Draws the page in another look without saving it (a locked look); null goes back to the saved one. */
  previewLook(themeId: string | null): void;
  /** "See as a visitor" on or off: the canvas draws the visitor's page (VisitorView.tsx) in place of the editing page. The bar's button calls it. */
  seeAsVisitor(on: boolean): void;
  /** Which page the canvas draws: a job link's page, by its id, or null for the portfolio itself (the rail and its picker call it). */
  showJob(id: string | null): void;
  /** The server turned this job link on, at its time `at`. */
  jobOn(id: string, at: string): void;
  /**
   * Applies a change to one job link's page at once and saves it shortly after, as `change` does the portfolio's.
   * `undo` names a change to its picks or its lines for Undo ("took out Library seats"); the intro's typing passes none.
   */
  changeJob(id: string, update: (d: JobDraft) => JobDraft, undo?: string): void;
};

/** The view: what is open, and what the page is being shown as. */
export type PortfolioUi = {
  /** The open sheet. */
  sheet: PortfolioSheet | null;
  /** The look being previewed (a locked look, never saved), or null. */
  previewing: string | null;
  /** Each path's problem: what stops a save, at the field it is about. */
  issues: Record<HomePath, string>;
  /** "See as a visitor" is on. */
  visitor: boolean;
  /** The address said `?full=1`: the Add tile gives the plan's reason in the alert tone. */
  full: boolean;
  /** The exhbt the address pointed at (`?at=`), marked for two seconds. */
  marked: string | null;
  /** The note after joining or leaving a team project (`?joined=1`, `?left=1`), for the Team sheet. */
  team: "joined" | "left" | null;
  /** The job link whose page the canvas draws, or null for the portfolio. */
  job: string | null;
  /** Job links whose save the server answered "gone" (deleted since the page was loaded): their pages say so, and are not sent again. */
  gone: string[];
  /** Job links turned on here (jobs/JobCanvas.tsx), each with the server's time of it: Live from then, whatever older data says. */
  on: Record<string, string>;
};

/** The save's state as the status line reads it. */
export type SaveView = {
  status: SaveStatus;
  /** The site was updated under this tab: its save action is gone, and only a reload carries on. */
  stale: boolean;
};

/**
 * The page as the server has it, by its own answers. `kept`: what it kept as it was, when something in the state could not
 * be stored. `lost`: a save has gone since and its answer never came, so nobody here can say what it has.
 */
export type Stored = { state: BuilderState; kept?: string; lost?: boolean };

/** A line's two halves as they are being typed, and the stored line they made (fields/TextField.tsx). */
export type LineDraft = { label: string; year: string; line: string };

/** What Undo would undo ("removed Experience"), or null. */
export type UndoView = { label: string | null };

/** The editor's working parts. Only the editor's own files read this; everything else uses the hooks below. */
export type Runtime = {
  state: Atom<BuilderState>;
  /** The job links' pages as they are being edited. */
  jobs: Atom<JobDrafts>;
  ui: Atom<PortfolioUi>;
  save: Atom<SaveView>;
  /** What the server has said it has. The save's status is of the job links' pages too, and comes a moment later. */
  stored: Atom<Stored>;
  undo: Atom<UndoView>;
  said: Atom<{ text: string; n: number }>;
  /** The lines of education and experience being typed, by path: each half as typed, while the stored line is still theirs. */
  lines: Atom<Record<HomePath, LineDraft>>;
  api: PortfolioEditorApi;
  /** Undoes the newest entry and says so. */
  undoLast(): void;
  /**
   * Puts these job links' drafts in, as they are stored: links made since the page was opened, and links changed
   * elsewhere (their own page, another tab) whose drafts have nothing waiting. No Undo step, and nothing to send.
   */
  adoptJobs(take: JobDrafts): void;
  /** Puts in what the server has stored of the page by another way than a save (refresh/answers.tsx). No Undo step, and nothing to send. */
  adopt(update: (s: BuilderState) => BuilderState): void;
  /** The server said this job link is not there to save to: its page says so (jobs/JobCanvas.tsx). */
  jobGone(id: string): void;
  /** Sends what is waiting now (the status line's Retry). */
  retry(): void;
  /**
   * Next is taking the person to another page (a link, a phone's More, Open), or to this page afresh (leaving.ts): a
   * save asked for until that is over waits for it. To this page, only while a save is on its way.
   */
  navigating(to: Going): void;
  /** This job link's draft as it is sent: only what this visit changed (editToSend, jobs/drafts.ts). Call it as it goes. */
  editOf(id: string, draft: JobDraft): JobLinkPageEdit;
  /** Whether the editor is still on the page: an answer that comes after it has gone waits for the next (jobs/ask-lines.ts). */
  here(): boolean;
};

/** Where a navigation the editor sees goes: another page of the app, or this page, fetched afresh. */
export type Going = "away" | "again";

export const RuntimeContext = createContext<Runtime | null>(null);
export const DataContext = createContext<PortfolioData | null>(null);

export function useRuntime(): Runtime {
  const rt = useContext(RuntimeContext);
  if (!rt) throw new Error("The portfolio editor's hooks need its runtime (components/portfolio-editor/PortfolioEditor.tsx).");
  return rt;
}

/** Stable for the editor's life: reading it never re-renders. */
export function usePortfolioApi(): PortfolioEditorApi {
  return useRuntime().api;
}

/** A slice of the edited state: re-renders only when the selected value changes (Object.is). */
export function usePortfolioState<T>(select: (s: BuilderState) => T): T {
  return useAtom(useRuntime().state, select);
}

/** What the loader gave, the newest after a refresh. */
export function usePortfolioData(): PortfolioData {
  const data = useContext(DataContext);
  if (!data) throw new Error("The portfolio editor's hooks need its data (components/portfolio-editor/PortfolioEditor.tsx).");
  return data;
}

/**
 * The open sheet, the look being previewed, and each path's problem. With `select`, one slice of it:
 * re-renders only when the selected value changes.
 */
export function usePortfolioUi(): PortfolioUi;
export function usePortfolioUi<T>(select: (u: PortfolioUi) => T): T;
export function usePortfolioUi<T>(select?: (u: PortfolioUi) => T): T | PortfolioUi {
  return useAtom(useRuntime().ui, select as (u: PortfolioUi) => T | PortfolioUi);
}

/** The save's state, for the status line. With `select`, one slice of it: re-renders only when the selected value changes. */
export function usePortfolioSave(): SaveView;
export function usePortfolioSave<T>(select: (s: SaveView) => T): T;
export function usePortfolioSave<T>(select?: (s: SaveView) => T): T | SaveView {
  return useAtom(useRuntime().save, select as (s: SaveView) => T | SaveView);
}

/**
 * Undo, for a part of the bar that offers it somewhere of its own (the folded menu on a narrow window):
 * the label of the step Undo would reverse ("removed Experience"), or null when there is none, and the
 * action. `undo` is the same function for the editor's life.
 */
export function usePortfolioUndo(): { label: string | null; undo(): void } {
  const rt = useRuntime();
  const label = useAtom(rt.undo, (u) => u.label);
  return { label, undo: rt.undoLast };
}

/**
 * One job link's page as it is being edited: its picks and its intro, and re-renders only when one of them changes. Its lines are no part
 * of the page, so a key typed in one draws nothing of it again (usePortfolioJobLines). Undefined for a link the visit does not hold.
 */
export function usePortfolioJob(id: string): Omit<JobDraft, "lines"> | undefined {
  const rt = useRuntime();
  const picks = useAtom(rt.jobs, (j) => j[id]?.picks);
  const intro = useAtom(rt.jobs, (j) => j[id]?.intro);
  const draft = useMemo(() => (picks && intro !== undefined ? { picks, intro } : undefined), [picks, intro]);
  // A tile being tried in another place is drawn there, and nothing is saved until the hand lets go (tiles/hand.ts).
  const trying = useAtom(tryingOf(rt), (t) => (t?.page === id ? t.order : null));
  return useMemo(() => (draft && trying ? triedDraft(draft, trying) : draft), [draft, trying]);
}

/** The lines for one job as they are being edited: undefined until they are written. */
export function usePortfolioJobLines(id: string): JobCard[] | undefined {
  return useAtom(useRuntime().jobs, (j) => j[id]?.lines);
}
