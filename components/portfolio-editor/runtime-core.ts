import { issuesOf } from "@/app/(app)/portfolio/builder-state";
import type { BuilderState } from "@/app/(app)/portfolio/steps";
import { atom } from "@/components/exhbt-editor/atom";
import type { HomePath } from "@/components/portfolio/home-ctx";
import { jobIntroProblem } from "@/lib/job-link-edit";
import { cardKey, sameCards, takeBack } from "@/lib/jobs/cards";
import type { JobCard } from "@/lib/jobs/lines";
import type { JobLinkPick } from "@/lib/store";
import { J } from "./jobs/words";
import { AIM_PATH, LINK_PATHS, setAtPath } from "./paths";
import { notePending } from "./pending";
import type { Going, JobDraft, JobDrafts, LineDraft, PortfolioEditorApi, PortfolioSheet, PortfolioUi, Runtime, SaveView, Stored, UndoView } from "./runtime";
import { pointAt } from "./bar/point";
import { applyUndo, entryFor, subjectOf, UNDO_LIMIT, type UndoEntry } from "./undo";

/*
 * The portfolio editor's runtime, made once for a visit (decision 0031): the atoms the page reads and
 * the actions it calls. No React in it. The state's one writer is `change`, which hands the change to
 * `useBuilder` (the step builder's save hook, used as it is: it keeps the newest state, sends it shortly
 * after and owns the save status) and puts the same state in the atom in the same breath, so the page
 * shows a key before the browser paints it and the atom never differs from what will be saved.
 */

/** What the runtime needs of `useBuilder`, read each time: PortfolioEditor.tsx fills it in as it renders. */
export type Host = {
  /** useBuilder's `change`: applies `update` to its newest state, at once, and schedules the save. */
  change(update: (s: BuilderState) => BuilderState): void;
  /** The same, for the job links' pages: their own useBuilder's `change`. */
  changeJobs(update: (j: JobDrafts) => JobDrafts): void;
  /** Sends what is waiting now. */
  retry(): void;
  /** `after` differs from `before` only by what the server has stored by another way than a save. */
  adopted(before: BuilderState, after: BuilderState): void;
  /** A navigation the editor started is under way (leaving.ts): a save asked for until it is over waits for it. */
  navigating(to: Going): void;
  /** A job link's draft as this visit sends it, and whether the editor is still on the page (startVisit's). */
  editOf: Runtime["editOf"];
  here: Runtime["here"];
};

/** A field or anything else that takes the keyboard. */
const FIELDS = 'textarea, input:not([type=hidden]), [contenteditable]:not([contenteditable="false"]), [role=textbox]';
const PRESSABLE = "button, a[href], [tabindex]";

/** The editor's root on the page. */
const root = () => document.querySelector<HTMLElement>('[data-editor="portfolio"]');

/**
 * Gives `el` the focus, without scrolling, unless it has it already: what a press gives a button in every browser
 * but Safari. There a pressed button gets no focus, and the focus goes to the nearest thing round it that takes one
 * (the page's main region, #main) or nowhere. A sheet, a popover or a menu gives the focus back, when it closes, to
 * what had it as it opened, so whatever opens one takes the focus first (`open`, below; and the bar's popover
 * buttons, before Astryx's Popover reads where the focus is). Nothing happens to an element no longer on the page,
 * and a focus that cannot move (the rest of the page is inert under an open modal sheet) stays where it is.
 */
export function takeFocus(el: HTMLElement | null | undefined): void {
  if (el?.isConnected && document.activeElement !== el) el.focus({ preventScroll: true });
}

/** What gives a sheet's opener the focus back: the bar's heading, if the opener was the green button and that has made way for a change that isn't saved (bar/EditorBar.tsx). */
const backTo = (opener: HTMLElement): HTMLElement => (opener.closest("[hidden]") && document.getElementById("pe-heading")) || opener;

/** Where a job link's intro is, as a path: its problem is shown there, and "Show me" goes there. */
export const jobIntroPath = (id: string): HomePath => `job.${id}.intro`;

/** Where a line for a job is, as a path: the card's place in the list, and the line's in the card (jobs/JobLines.tsx). */
export const jobLinePath = (id: string, card: number, line: number): HomePath => `job.${id}.lines.${card}.${line}`;

/** Each job link's problem, at its intro's path: an intro too long to save. */
function jobIssuesOf(jobs: JobDrafts): Record<HomePath, string> {
  const out: Record<HomePath, string> = {};
  for (const [id, d] of Object.entries(jobs)) {
    const problem = jobIntroProblem(d.intro);
    if (problem) out[jobIntroPath(id)] = problem;
  }
  return out;
}

/**
 * An Undo step: the portfolio's (undo.ts), or one job link's page as it was before (`job`): its picks, its intro only when
 * that change changed it, and its lines on either side of a change to them, so what is typed in the others since stays (takeBack).
 */
type Step = UndoEntry & { job?: { id: string; picks: JobLinkPick[]; intro?: string; lines?: { before?: JobCard[]; after?: JobCard[] } } };

const sameIssues = (a: Record<string, string>, b: Record<string, string>) => {
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k, i) => k === kb[i] && a[k] === b[k]);
};

export function createRuntime(initial: BuilderState, host: Host, initialJobs: JobDrafts = {}): Runtime {
  const state = atom(initial);
  const jobs = atom<JobDrafts>(initialJobs);
  /** Each path's problem, the portfolio's and the job links', kept apart and shown together. */
  let pageIssues = issuesOf(initial);
  let jobIssues = jobIssuesOf(initialJobs);
  const ui = atom<PortfolioUi>({ sheet: null, previewing: null, issues: { ...pageIssues, ...jobIssues }, visitor: false, full: false, marked: null, team: null, job: null, gone: [], on: {} });
  const setIssues = () => {
    const issues = { ...pageIssues, ...jobIssues };
    ui.set((u) => (sameIssues(u.issues, issues) ? u : { ...u, issues }));
  };
  const save = atom<SaveView>({ status: { kind: "saved" }, stale: false });
  const stored = atom<Stored>({ state: initial });
  const undo = atom<UndoView>({ label: null });
  const said = atom({ text: "", n: 0 });
  const lines = atom<Record<HomePath, LineDraft>>({});

  /** What had the focus when a sheet was opened: where it goes back to. */
  let opener: HTMLElement | null = null;
  /** The sheet that was closed last, and its opener, until its dialog has closed (`sheetClosed`). */
  let closing: { sheet: PortfolioSheet; back: HTMLElement | null } | null = null;
  /** What Undo can take back, oldest first. It lasts for the visit. */
  const stack: Step[] = [];

  const say = (message: string) => said.set((s) => ({ text: message, n: s.n + 1 }));

  /** Applies a change through useBuilder and puts the same state in the atom. `label` makes it a step Undo can take back. */
  function change(update: (s: BuilderState) => BuilderState, label?: string): void {
    const seen: { before?: BuilderState; after?: BuilderState } = {};
    host.change((s) => {
      seen.before = s;
      seen.after = update(s);
      // Noted for the crash fallback before any part of the page is told (pending.ts).
      if (seen.after !== s) notePending(seen.after);
      return seen.after;
    });
    const { before, after } = seen;
    if (!before || !after || after === before) return;
    if (label) {
      // Only the keys this change touched, so typing done since is never lost to an Undo (undo.ts).
      const entry = entryFor(label, before, after);
      if (entry) {
        stack.push(entry);
        if (stack.length > UNDO_LIMIT) stack.shift();
        undo.set({ label: entry.label });
      }
    }
    state.set(after);
    pageIssues = issuesOf(after);
    setIssues();
  }

  /**
   * Applies a change to one job link's page through its useBuilder and puts the same pages in the atom. `label`
   * makes the change a step Undo can take back when it changes the picks, the intro or the lines: the picks as they were, and
   * the intro as it was only when that change changed it, which only Put back does (typing in the intro is never
   * labelled, JobCanvas.tsx). So Undo of a move keeps the intro typed since, and Undo after Put back takes back all
   * that it put back. Every change to the picks is such a step, so a step taken back last in, first out, puts them
   * back exactly.
   */
  function changeJob(id: string, update: (d: JobDraft) => JobDraft, label?: string): void {
    const seen: { before?: JobDraft; after?: JobDraft; all?: JobDrafts } = {};
    host.changeJobs((all) => {
      const d = all[id];
      if (!d) return all;
      const next = update(d);
      if (next === d) return all;
      seen.before = d;
      seen.after = next;
      seen.all = { ...all, [id]: next };
      return seen.all;
    });
    const { before, after, all } = seen;
    if (!before || !after || !all) return;
    if (label && (before.picks !== after.picks || before.intro !== after.intro || before.lines !== after.lines)) {
      stack.push({
        label,
        steps: [],
        job: { id, picks: before.picks, ...(before.intro !== after.intro ? { intro: before.intro } : {}), ...(before.lines !== after.lines ? { lines: { before: before.lines, after: after.lines } } : {}) },
      });
      if (stack.length > UNDO_LIMIT) stack.shift();
      undo.set({ label });
    }
    jobs.set(all);
    jobIssues = jobIssuesOf(all);
    setIssues();
  }

  /**
   * Takes back a step of a job link's page: its picks as they were, and its intro when the step holds one, on its own
   * page, with the focus on the pick it brought back or moved.
   */
  function undoJob(entry: Step & { job: NonNullable<Step["job"]> }): void {
    const { id, picks, intro, lines: cards } = entry.job;
    const now = jobs.get()[id]?.picks ?? [];
    const had = jobs.get()[id]?.lines ?? [];
    changeJob(id, (d) => ({ ...d, picks, ...(intro !== undefined ? { intro } : {}), ...(cards ? { lines: takeBack(d.lines, cards.before, cards.after) } : {}) }));
    undo.set({ label: stack[stack.length - 1]?.label ?? null });
    if (ui.get().job !== id || ui.get().visitor) ui.set((u) => ({ ...u, job: id, visitor: false }));
    say(`Undone: ${entry.label}.`);
    // A pick taken out comes back; a move goes back; a pick added goes again, and the focus goes to "Pick another exhbt".
    // A step that changed only the intro (Put back's) brings back, moves and takes out no pick: the focus stays where it
    // is, unless what had it has gone (then Undo, or the bar's heading), with no wait for a pick that is not coming.
    const subject = picks.find((p) => !now.some((n) => n.exhbtId === p.exhbtId))?.exhbtId ?? picks.find((p, i) => now[i]?.exhbtId !== p.exhbtId)?.exhbtId ?? null;
    const went = now.some((n) => !picks.some((p) => p.exhbtId === n.exhbtId));
    // One card changed among the lines: the line that came back in it. Not under a finger, where it would open the keyboard.
    const back = jobs.get()[id]?.lines ?? [];
    const differ = cards ? back.filter((c) => !sameCards([c], had.filter((h) => cardKey(h) === cardKey(c)))) : [];
    const was = differ.length === 1 ? had.find((h) => cardKey(h) === cardKey(differ[0]!))?.lines : undefined;
    const line = differ.length === 1 ? differ[0]!.lines.findIndex((l, i) => l.text !== was?.[i]?.text) : -1;
    const path = line < 0 || window.matchMedia("(pointer: coarse)").matches ? null : jobLinePath(id, back.indexOf(differ[0]!), line);
    let tries = 0;
    const elsewhere = () => {
      const a = document.activeElement;
      if (a && a !== document.body && a.isConnected) return;
      document.getElementById(stack.length ? "pe-undo" : "pe-heading")?.focus();
    };
    const go = () => {
      const field = path && root()?.querySelector<HTMLElement>(`[data-path="${CSS.escape(path)}"]`);
      if (field) return field.focus();
      if (!subject && !went) return elsewhere();
      const page = root();
      const target = subject
        ? page?.querySelector<HTMLElement>(`[data-pick-frame="${CSS.escape(subject)}"] [data-pe-tools] button`)
        : page?.querySelector<HTMLElement>('[data-pe-add="pick"] button');
      if (target) return target.focus();
      // The page may still be coming into view.
      if (++tries < 10) return void requestAnimationFrame(go);
      elsewhere();
    };
    requestAnimationFrame(go);
  }

  /** Takes back the newest step, says so, and puts the focus somewhere sensible. */
  function undoLast(): void {
    const entry = stack.pop();
    if (!entry) return;
    if (entry.job) return undoJob(entry as Step & { job: NonNullable<Step["job"]> });
    // A step of the portfolio's is taken back on the portfolio, where it can be seen.
    if (ui.get().job) ui.set((u) => ({ ...u, job: null }));
    const before = state.get();
    change((s) => applyUndo(s, entry));
    undo.set({ label: stack[stack.length - 1]?.label ?? null });
    say(`Undone: ${entry.label}.`);
    const subject = subjectOf(entry, before, state.get());
    requestAnimationFrame(() => {
      // To the section it brought back or moved: its first field, or under a finger its first button, so a
      // phone's keyboard does not open on its own. With none, the focus stays where it is unless what had it
      // has gone: then Undo keeps it while it can still be pressed, and the bar's heading takes it otherwise.
      const section = subject ? root()?.querySelector<HTMLElement>(`[data-section="${CSS.escape(subject)}"]`) : null;
      const finger = window.matchMedia("(pointer: coarse)").matches;
      const target = (finger ? null : section?.querySelector<HTMLElement>(FIELDS)) ?? section?.querySelector<HTMLElement>("button");
      if (target) return target.focus();
      const a = document.activeElement;
      if (a && a !== document.body && a.isConnected) return;
      document.getElementById(stack.length ? "pe-undo" : "pe-heading")?.focus();
    });
  }

  function open(sheet: PortfolioSheet, trigger?: HTMLElement | null): void {
    if (ui.get().sheet === sheet) return;
    // Before the sheet opens: Astryx's Drawer gives the focus back to what had it as it opened, and a pressed button
    // in Safari has none (takeFocus). Without a trigger (a field's "Show me", the address's ?open=) the focus goes
    // back to whatever had it.
    takeFocus(trigger);
    const a = document.activeElement;
    if (!ui.get().sheet) opener = trigger?.isConnected ? trigger : a instanceof HTMLElement && a !== document.body ? a : null;
    ui.set((u) => ({ ...u, sheet }));
  }

  function close(): void {
    const sheet = ui.get().sheet;
    if (!sheet) return;
    ui.set((u) => ({ ...u, sheet: null }));
    const back = opener;
    opener = null;
    closing = { sheet, back };
    // A sheet gives the focus back itself (it is a dialog). This is for what is not one: a menu or a popover
    // that leaves the focus on the page's body when it goes.
    requestAnimationFrame(() => {
      const a = document.activeElement;
      if (back?.isConnected && !ui.get().sheet && (!a || a === document.body)) backTo(back).focus();
    });
  }

  /**
   * A sheet's dialog has closed. Astryx's Drawer gives the focus back, as its slide-out ends, to what had it as the
   * sheet opened. Under a finger the bar's menu is a sheet of its own (EditorBar.tsx), and a choice in it opens its
   * sheet while the menu's sheet is still sliding away: the choice had the focus and lost it as the menu closed, the
   * menu's sheet still made the rest of the page inert, so the opener could not take it (`open`), and the new sheet
   * opened with the focus on the page's body and gives it back there. The menu's sheet, done sliding away under the new
   * one, could not give it to its button either. So the focus is lost, unless the new sheet is closed before the menu's
   * has gone (traced: Escape within about 150 ms). Then, and only then (the focus on the body, or on something no
   * longer on the page), it goes to the sheet's opener. A focus still on what the closed sheet held is the browser's to
   * move: it takes it off as it next draws the page, so that is waited for, a frame at a time, for ten frames at most.
   */
  function sheetClosed(sheet: PortfolioSheet, dialog: HTMLElement): void {
    if (closing?.sheet !== sheet) return;
    const { back } = closing;
    closing = null;
    if (!back) return;
    let frames = 0;
    const settle = () => {
      if (!back.isConnected || ui.get().sheet) return;
      const a = document.activeElement;
      if (!a || a === document.body || !a.isConnected) return takeFocus(backTo(back));
      if (dialog.contains(a) && ++frames <= 10) requestAnimationFrame(settle);
    };
    settle();
  }

  function jumpTo(path: HomePath): void {
    // The field is on the editing page, not the visitor's; and the links are in their popover.
    if (ui.get().visitor) ui.set((u) => ({ ...u, visitor: false }));
    // A job link's field is on that link's page; any other on the portfolio.
    const job = /^job\.([^.]+)\./.exec(path)?.[1] ?? null;
    if (ui.get().job !== job) ui.set((u) => ({ ...u, job }));
    if (LINK_PATHS.includes(path)) open("links");
    if (path === AIM_PATH) open("aim");
    let tries = 0;
    const go = () => {
      const page = root();
      // A line's own path first; failing that, its list (where the list's own problem is shown).
      const el = page?.querySelector<HTMLElement>(`[data-path="${CSS.escape(path)}"]`) ?? (/\.\d+$/.test(path) ? page?.querySelector<HTMLElement>(`[data-path="${CSS.escape(path.replace(/\.\d+$/, ""))}"]`) : null);
      if (!el) {
        // What it lives in may still be opening.
        if (++tries < 30) requestAnimationFrame(go);
        return;
      }
      const target = el.matches(FIELDS) ? el : (el.querySelector<HTMLElement>(FIELDS) ?? el.querySelector<HTMLElement>(PRESSABLE) ?? el);
      if (target === el && !el.matches(`${FIELDS}, ${PRESSABLE}`)) el.tabIndex = -1;
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      (target.closest<HTMLElement>("[data-para-box]") ?? target).scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
      target.focus({ preventScroll: true });
      pointAt(target);
    };
    requestAnimationFrame(go);
  }

  const api: PortfolioEditorApi = {
    change,
    setAt: (path, value) => change((s) => setAtPath(s, path, value)),
    open,
    close,
    sheetClosed,
    say,
    jumpTo,
    previewLook: (themeId) => ui.set((u) => ({ ...u, previewing: themeId })),
    seeAsVisitor: (on) => {
      if (ui.get().visitor === on) return;
      ui.set((u) => ({ ...u, visitor: on }));
      const job = ui.get().job !== null;
      say(on ? (job ? "This is the job link's page as the employer would see it." : "This is your exhbt as an employer would see it.") : job ? "Back to editing the job link's page." : "Back to editing your exhbt.");
    },
    showJob: (id) => {
      if (ui.get().job === id) return;
      ui.set((u) => ({ ...u, job: id }));
    },
    jobOn: (id, at) => ui.set((u) => ({ ...u, on: { ...u.on, [id]: at } })),
    changeJob,
  };

  /**
   * Puts these job links' drafts in as the server has them (the visit decides which: PortfolioEditor.tsx, startVisit's
   * adoptJobs): no Undo step, and nothing to send, since the server has them. The same objects go to useBuilder and to the
   * atom, so the visit can tell them for what the server has said it has. A link taken in takes its own Undo steps with
   * it (`forgetJobSteps`): each holds the page as it was before the server's copy, and taken back it would be saved over
   * that copy (a change made on the link's own page, or in another tab).
   */
  function adoptJobs(take: JobDrafts): void {
    const seen: { all?: JobDrafts; ids?: string[] } = {};
    host.changeJobs((cur) => {
      const ids = Object.keys(take).filter((id) => cur[id] !== take[id]);
      if (ids.length === 0) return cur;
      seen.ids = ids;
      seen.all = { ...cur, ...Object.fromEntries(ids.map((id) => [id, take[id]!])) };
      return seen.all;
    });
    if (!seen.all || !seen.ids) return;
    jobs.set(seen.all);
    jobIssues = jobIssuesOf(seen.all);
    setIssues();
    forgetJobSteps(seen.ids);
  }

  /** Takes every Undo step of these job links' pages off the stack, and names Undo for the step now on top, if any. */
  function forgetJobSteps(ids: readonly string[]): void {
    const kept = stack.filter((s) => !(s.job && ids.includes(s.job.id)));
    if (kept.length === stack.length) return;
    stack.splice(0, stack.length, ...kept);
    undo.set({ label: stack[stack.length - 1]?.label ?? null });
  }

  function adopt(update: (s: BuilderState) => BuilderState): void {
    const before = state.get();
    change(update);
    if (state.get() !== before) host.adopted(before, state.get());
  }

  /** The server said this job link is not there to save to (deleted since the page was loaded): its page says so, and so does the live region, once. */
  function jobGone(id: string): void {
    if (ui.get().gone.includes(id)) return;
    ui.set((u) => ({ ...u, gone: [...u.gone, id] }));
    say(J.linkGoneSaid);
  }

  return { state, jobs, ui, save, stored, undo, said, lines, api, undoLast, adoptJobs, adopt, jobGone, retry: () => host.retry(), navigating: (to) => host.navigating(to), editOf: (id, d) => host.editOf(id, d), here: () => host.here() };
}
