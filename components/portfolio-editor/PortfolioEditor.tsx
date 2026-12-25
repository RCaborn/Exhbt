"use client";

import "@/components/exhbt-editor/css/core.css";
import "./css/core.css";
import { memo, useEffect, useState, type ReactNode } from "react";
import { unstable_isUnrecognizedActionError, useRouter } from "next/navigation";
import { saveJobLinkPage, type JobLinkPageResult } from "@/app/(app)/job-links/actions";
import { savePortfolioAction } from "@/app/(app)/portfolio/actions";
import { problemOf } from "@/app/(app)/portfolio/builder-state";
import type { PortfolioData } from "@/app/(app)/portfolio/load";
import type { BuilderState } from "@/app/(app)/portfolio/steps";
import { useBuilder, type SaveStatus as BuilderSaveStatus } from "@/app/(app)/portfolio/useBuilder";
import { useAtom } from "@/components/exhbt-editor/atom";
import { ToastViewport } from "@astryxdesign/core/Toast";
import { GrowContext } from "@/components/exhbt-editor/fields/InlineText";
import { useNoZoomOnFocus } from "@/components/exhbt-editor/phone/noZoom";
import { Said } from "@/components/exhbt-editor/ui/Said";
import { Address } from "./Address";
import { EditorBar } from "./bar/EditorBar";
import { FirstRun } from "./bar/FirstRun";
import { Canvas } from "./Canvas";
import { forgetUnsaved, forgetUnsavedJobs, keepUnsaved, keepUnsavedJobs, type KeptWhy } from "./keep";
import { watchLeaving } from "./leaving";
import { Notices } from "./Notices";
import { behind, FRESH_MS, hasPending, marginLeft, noteEditor, noteSaved, noteSavedAt, noteSending, registerSender, settledSaves } from "./pending";
import { jobDraftsOf, jobsProblemOf, picksToSend, sameAsStored } from "./jobs/drafts";
import { Workspace } from "./jobs/Workspace";
import { TryLooks } from "./refresh/editor";
import { useTileRows } from "./tiles/rows";
import { JobCanvas } from "./jobs/JobCanvas";
import {
  DataContext,
  RuntimeContext,
  usePortfolioState,
  usePortfolioUi,
  useRuntime,
  type PortfolioEditorApi,
  type Going,
  type JobDraft,
  type JobDrafts,
  type PortfolioUi,
  type Runtime,
  type SaveView,
} from "./runtime";
import { createRuntime, type Host } from "./runtime-core";
import { STALE_EDITOR } from "./ui/SaveStatus";
import { VisitorView } from "./VisitorView";

/*
 * The one-page portfolio editor (decision 0031): the person's own page, in their look, with every word
 * typed where it sits. Loaded only in the browser, inside the gate's error boundary (PortfolioGate.tsx),
 * so a throw here reloads the page into the step builder.
 *
 * Saving is the step builder's own (`useBuilder`, used and never changed): a change shows at once, is
 * sent 0.6s after the last one and when the tab is hidden, and a state the rules refuse is not sent.
 * This component is the only one that renders on every change, and it draws nothing itself: everything
 * under it reads the runtime (runtime.ts) and draws again only when its own slice changes.
 *
 * Development only: `?crash=render` throws whenever it draws, `?crash=change` on the render after the
 * first change (e2e/portfolio-core.spec.ts); `?save=stale` makes every save fail as a stale tab's does,
 * `?save=fail` as a refused one does; `?grow=mirror` makes the fields grow by their hidden mirror, as
 * they do in a browser with no `field-sizing`.
 */

declare global {
  interface Window {
    /** Development only: the editor's state, view and actions, for e2e/portfolio-editor.ts. */
    __portfolioEditor?: {
      state(): BuilderState;
      ui(): PortfolioUi;
      save(): SaveView;
      undoLabel(): string | null;
      /** Whether a change is still waiting for the server to have it: the portfolio's, or a job link's page's. */
      waiting(): boolean;
      /** The job links' pages as they are being edited. */
      jobs(): JobDrafts;
      /** Takes job links' drafts in as if the server had sent them (startVisit's adoptJobs): for the tests of what the server refuses. */
      adoptJobs(jobs: JobDrafts): void;
      api: PortfolioEditorApi;
    };
  }
}

export type PortfolioEditorProps = {
  data: PortfolioData;
  /** The Team sheet's contents, drawn on the server so its buttons keep their own actions. */
  team: ReactNode;
  /** The Job links menu's contents, drawn on the server. */
  jobLinks: ReactNode;
};

const devParam = (key: string) =>
  process.env.NODE_ENV !== "production" && typeof window !== "undefined"
    ? new URLSearchParams(window.location.search).get(key)
    : null;

/** Next's words for an action it does not have: its error's, and the body it sends when a proxy drops its header (as components/exhbt-editor/Autosave.tsx reads them). */
const NO_SUCH_ACTION =
  /Server Action ".*" was not found on the server|Failed to find Server Action|^Server action not found/i;
const isStale = (e: unknown) =>
  unstable_isUnrecognizedActionError(e) ||
  (e instanceof Error &&
    (e.name === "UnrecognizedActionError" || NO_SUCH_ACTION.test(e.message)));

type SaveResult = { ok: true; note?: string } | { ok: false; error: string };

/**
 * How long the tab must have been out of sight for coming back to it to ask for the page's data again (`PortfolioEditor`,
 * below): a glance at another tab asks for nothing, and a job link changed meanwhile on its own page or in another tab is
 * taken in.
 */
const HIDDEN_MS = 2000;

type Visit = {
  rt: Runtime;
  host: Host;
  /** The state and the person the editor was opened with: what the server had then. */
  loaded: BuilderState;
  /** The job links' pages as the editor was opened with them. */
  loadedJobs: JobDrafts;
  owner: string;
  /** The save `useBuilder` calls. */
  save(state: BuilderState): Promise<SaveResult>;
  /** The job links' pages' save, which their own `useBuilder` calls. */
  saveJobs(jobs: JobDrafts): Promise<SaveResult>;
  /** Whether a change to a job link's page is still waiting for the server to have it. */
  jobsWaiting(): boolean;
  /**
   * New data for the page has come, read by the server at `loadedAt`: job links made since the visit started are taken
   * in, and so is a link changed elsewhere (its own page, another tab) whose draft here has nothing waiting, as the server
   * has them. A link taken in leaves Undo with none of its earlier steps (runtime-core's adoptJobs).
   */
  adoptJobs(jobs: JobDrafts, loadedAt: string): void;
  /** The page is going for good (leaving.ts, `pagehide`): the job links' drafts the server has not said it has are kept in this browser. */
  keepJobs(): void;
  /** The crash fallback's own send, through the same action. */
  send(state: BuilderState): Promise<boolean>;
  /** The editor is on the page. */
  here(): void;
  /** The editor has been taken off the page (a link inside the app): what the server has not got is kept for the next visit (leftBehind). */
  left(): void;
  /**
   * A navigation the editor started is over and the editor is still on the page: new data for the page has come (a
   * navigation that came back here).
   */
  stayed(): void;
  /**
   * The browser asked "Leave site?" and the page stayed: the navigation is over, unless a save asked for now could still
   * be dropped (startVisit's `asked`).
   */
  asked(): void;
  /**
   * Whether the page's data can be asked for again with nothing lost to it: the editor is on the page, no navigation it
   * started is under way, no save of the visit's is on its way, held or waiting to be sent, and the data last asked for
   * has come (startVisit's `refreshing`).
   */
  idle(): boolean;
  /** The page's data has just been asked for again (the person came back to the tab): until it comes, see startVisit's `refreshing`. */
  refreshed(): void;
};

function startVisit(loaded: BuilderState, owner: string, loadedJobs: JobDrafts): Visit {
  const host: Host = { change: () => {}, changeJobs: () => {}, retry: () => {}, adopted: (before, after) => adopted(before, after), navigating: (to) => navigating(to), picksOf: (id, d) => picksOf(id, d) };
  const rt = createRuntime(loaded, host, loadedJobs);
  /** What the server has said it has, for this visit alone (pending.ts's notes are the document's, and a later visit's). */
  let confirmed = loaded;
  /** Whether this visit knows of a wall on the page: one it loaded or has sent, until the server says it is gone. */
  let hung = Boolean(loaded.arrangement.hang);
  /** The same, of what they answered to a refresh (lib/refresh-note.ts). */
  let noted = Boolean(loaded.arrangement.refresh);
  /**
   * What the server has stored of the page by another way than a save, now in the state too (the answer to a refresh,
   * lib/store.ts's answerRefresh). Where the server had the rest already, it has this state, and nothing is sent.
   */
  function adopted(before: BuilderState, after: BuilderState): void {
    if (after.arrangement.refresh) noted = true;
    if (before !== confirmed) return;
    confirmed = after;
    noteSaved(after);
    rt.stored.set({ state: after });
    host.retry();
  }
  /** Set once the editor has been taken off the page: from then on its state cannot change. */
  let gone = false;
  /** Set just after that, once the work of that moment is done (useBuilder's own send as the editor goes): see `save`. */
  let closed = false;
  /** Keeps the newest state in this browser, for the next visit to offer back, unless the server has it. */
  const keepNewest = () => {
    const newest = rt.state.get();
    if (newest !== confirmed) keepUnsaved(owner, newest, rt.save.get().stale ? "stale" : "left");
  };

  /**
   * A navigation the editor started (a press on a link out of the page, a phone's More, Open: leaving.ts), from its
   * start until it is over: the editor is off the page, or it is still here (`stayed`, `asked`). Next runs one router
   * action at a time, and a navigation goes ahead of the one that is running. When it does, an action asked for before
   * the navigation is over can be dropped: the end of Next's queue is left at the action the navigation went ahead of,
   * and one added after it is never run (next 15.5's app-router-instance.js, dispatchAction). A save dropped there never
   * leaves the browser and never answers. One that is not dropped runs once the navigation is over. So a save asked for
   * in that time waits until then (`tracked`) and goes, with the newest words, which costs it nothing, and the gate can
   * wait for every save, however long it takes, without waiting for one that will never come: it never opens on words
   * that an older save on its way can still overwrite.
   */
  let underWay = false;
  /**
   * The navigation under way went ahead of something Next had not finished: a save of this visit's that Next had not
   * answered, a navigation the editor started a moment before that was still under way (a second link pressed while
   * the first page was coming), or the page's data asked for again as the person came back to the tab (`refreshing`).
   * Until it is over, a save asked for can be dropped. Without any of them the navigation is the last thing in Next's
   * queue, a save asked for runs after it, and nothing is dropped. (Only this visit's saves are counted, the one kind a
   * person makes all the time: a sheet's own action, a claim or a photo, on its way at a press is not, and the hold
   * does not wait for it.)
   */
  let mayDrop = false;
  /** This visit's saves that Next has been handed and has not answered. */
  let onItsWay = 0;
  /** The saves asked for while it is under way, each sent when it is over: at once, in that moment, before anything else is asked of Next. */
  const waiting: (() => void)[] = [];
  /**
   * The page's data has been asked for again (`refreshed`: the person came back to the tab) and has not come yet. A link
   * pressed meanwhile goes ahead of it as it goes ahead of a save on its way: Next drops the refresh and leaves the end of
   * its queue there, so a save handed to Next before that navigation is over is never run. Over when new data comes
   * (`navigationOver`), or after FRESH_MS at most.
   */
  let refreshing = false;
  let refreshTimer: ReturnType<typeof setTimeout> | undefined;
  function navigating(to: Going): void {
    // Next runs a navigation at once, ahead of whatever it is running: a save on its way, the navigation already under
    // way, or the page's data asked for again. Each leaves the end of Next's queue behind, and a save handed to Next
    // before this one is over can be dropped, so Stay on a reload must not send what waits (`asked`). Before the early
    // return below: a press on a link to this same page goes ahead of a navigation under way just the same.
    if (underWay || onItsWay > 0 || refreshing) mayDrop = true;
    // To this page afresh with nothing on its way, a save asked for runs after Next's navigation and none is dropped,
    // and the page's new data, which ends a hold, may not come (a page Next has kept): nothing more is held. Not while
    // the page's data asked for again is coming: the navigation goes ahead of that, and a save asked for before it is
    // over would be dropped, so it waits for the navigation's new data (Next fetches this page afresh for a link to it).
    if (to === "again" && onItsWay === 0 && !refreshing) return;
    underWay = true;
  }
  function navigationOver(): void {
    underWay = false;
    mayDrop = false;
    refreshing = false;
    clearTimeout(refreshTimer);
    for (const go of waiting.splice(0)) go();
  }
  /**
   * "Leave site?" was answered Stay. Next asks it when it gives up on a navigation (a page it could not fetch, which it
   * then loads afresh), and the navigation is over then. A reload asks it too, while the navigation is still under way,
   * and the two cannot be told apart from here: so the hold ends only when no save can be dropped (`mayDrop`), and
   * otherwise it lasts until the editor goes or new data comes. Left over: a save on its way at the press, or a second
   * link pressed while the first page was coming, then a next page Next cannot fetch, and Stay. The saves then wait
   * until the person leaves by a link, or the page goes for good (`pagehide` keeps the words, leaving.ts), and the
   * status says Saving all the while.
   */
  function asked(): void {
    if (!mayDrop) navigationOver();
  }

  async function send(state: BuilderState): Promise<SaveResult> {
    // Once the site has been updated under this tab nothing more can be saved from it: every later state
    // follows the first into the browser, to be offered back after the reload (keep.ts, Notices.tsx).
    if (rt.save.get().stale) {
      keepUnsaved(owner, state);
      return { ok: false, error: STALE_EDITOR };
    }
    try {
      if (devParam("save") === "stale")
        throw Object.assign(
          new Error(
            'Server Action "dev" was not found on the server. (?save=stale, development only)',
          ),
          { name: "UnrecognizedActionError" },
        );
      if (devParam("save") === "fail")
        return {
          ok: false,
          error: "The save was told to fail (?save=fail, development only).",
        };
      onItsWay++;
      const { hang, refresh } = state.arrangement;
      if (hang) hung = true;
      if (refresh) noted = true;
      // "None" takes a wall away, or the refresh's note, which is Undo's to say. A tab that never had one leaves out what it
      // doesn't know: the person's first project may have been hung since (lib/tiles/first-hang.ts), or a refresh answered elsewhere.
      const arrangement = { ...state.arrangement };
      if (hang === null && !hung) delete arrangement.hang;
      if (refresh === null && !noted) delete arrangement.refresh;
      const r = await savePortfolioAction({ ...state, arrangement }).finally(() => {
        onItsWay--;
      });
      if (!r.ok) return { ok: false, error: r.error };
      // The server has it, as of its own clock: noted for the crash fallback and for the gate (pending.ts).
      noteSaved(state, r.savedAt);
      confirmed = state;
      rt.stored.set({ state, kept: r.note });
      if (hang === null) hung = false;
      if (refresh === null) noted = false;
      return { ok: true, note: r.note };
    } catch (e) {
      // Anything else is thrown on to useBuilder, which says the server could not be reached.
      if (!isStale(e)) throw e;
      console.error(
        "The server has no such action: this page is older than the site.",
        e,
      );
      rt.save.set((v) => ({ ...v, stale: true }));
      keepUnsaved(owner, state);
      return { ok: false, error: STALE_EDITOR };
    }
  }
  /**
   * Sends a state, noted while it is on its way and until it is answered: the gate and the crash fallback wait for it
   * (pending.ts), however long it takes, because a save that has left the browser can still land. One asked for while a
   * navigation the editor started is under way is sent once that is over (`underWay`), with the newest state in its
   * place: useBuilder asks for one save at a time, so words typed while the next page was coming would otherwise wait
   * behind it, for a save that is never sent once the editor has gone (`save`). Not a state the rules refuse, which
   * useBuilder never sends: then the one it asked for goes. Once the editor has gone nothing sends again a save that
   * fails, so the newest words are kept for the next visit (again: a stale answer has just kept the older words it
   * carried); one that lands with the newest words takes back what was kept.
   */
  const tracked = (state: BuilderState): Promise<SaveResult> => {
    let sent = state;
    const run = underWay
      ? new Promise<SaveResult>((done, fail) =>
          waiting.push(() => {
            const newest = rt.state.get();
            if (newest !== state && !problemOf(newest)) sent = newest;
            void send(sent).then(done, fail);
          }),
        )
      : send(state);
    noteSending(run);
    void run.then(
      (r) => {
        if (!gone) return;
        if (!r.ok) keepNewest();
        else if (sent === rt.state.get()) forgetUnsaved(owner, sent);
      },
      () => {
        if (gone) keepNewest();
      },
    );
    return run;
  };

  /**
   * The save useBuilder calls. Once the editor has gone, useBuilder asks again only when a save that was on its way has
   * answered and newer words were waiting behind it, at a moment nothing here chooses or sees: the next page may have
   * a navigation of its own under way (one the person started there, or Next's), which can drop it, and a save that
   * never answers would keep the gate waiting. Not sent, then: those words were kept in this browser as the editor
   * went (leftBehind), and the next visit offers them back. The save useBuilder sends in the moment the editor goes is
   * sent. A state the server has said it has (it went in an older one's place: `tracked`) is not sent again.
   */
  const save = (state: BuilderState): Promise<SaveResult> => {
    if (state === confirmed) return Promise.resolve({ ok: true });
    if (!closed) return tracked(state);
    keepNewest();
    return Promise.resolve({ ok: false, error: "The editor has closed: these changes were kept in this browser." });
  };

  /** What the server has said it has of each job link's page, for this visit. */
  let jobsConfirmed = loadedJobs;
  /** Each job link's draft as it was last sent, until the server says it has it: an answer that never came may still have been stored. */
  const jobsSent = new Map<string, JobDraft>();
  /** A draft's picks as this visit sends them (picksToSend). */
  const picksOf = (id: string, d: JobDraft) => {
    const picks = picksToSend(d, jobsConfirmed[id], jobsSent.get(id));
    jobsSent.set(id, d);
    return picks;
  };
  /** Job links the server said are not there to save to (deleted since the page was loaded): never sent again. */
  const goneJobs = new Set<string>();
  /** Each job link's draft the server has not said it has. */
  const unsentJobs = (): JobDrafts => {
    const now = rt.jobs.get();
    return Object.fromEntries(Object.keys(now).filter((id) => now[id] !== jobsConfirmed[id] && !goneJobs.has(id)).map((id) => [id, now[id]!]));
  };
  const jobsWaiting = () => Object.keys(unsentJobs()).length > 0;
  const idle = () => !gone && !underWay && !refreshing && onItsWay === 0 && waiting.length === 0 && !hasPending() && !jobsWaiting();
  function refreshed(): void {
    refreshing = true;
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      refreshing = false;
    }, FRESH_MS);
  }
  /**
   * Keeps the job links' drafts the server has not said it has in this browser, for the next visit to offer back with the
   * portfolio's (keep.ts, Notices.tsx), as `keepNewest` keeps the portfolio's state. Nothing when it has them all.
   */
  const keepNewestJobs = (why: KeptWhy = rt.save.get().stale ? "stale" : "left") => keepUnsavedJobs(owner, unsentJobs(), why);
  /**
   * Sends each job link's page that has changed since the server last had it, one after another, through the
   * job link's own action (saveJobLinkPage: the rules of its page, on the server). Counted as this visit's
   * saves while on their way, so a navigation the editor started holds them as it holds the portfolio's. A link the
   * server says has gone is not sent again, and the others' pages carry on. A link the server refuses does not stop the
   * others either: it stays unsaved, so it goes again with the next save, and the status says why it was refused (the
   * first refusal's reason). Once the site has been updated under this tab nothing more can be sent, and the drafts
   * follow the portfolio's state into the browser, to be offered back after the reload (`send`).
   */
  async function sendJobs(all: JobDrafts): Promise<SaveResult> {
    if (rt.save.get().stale) {
      keepNewestJobs("stale");
      return { ok: false, error: STALE_EDITOR };
    }
    if (devParam("save") === "fail") return { ok: false, error: "The save was told to fail (?save=fail, development only)." };
    let refused: string | null = null;
    for (const id of Object.keys(all)) {
      const d = all[id]!;
      if (d === jobsConfirmed[id] || goneJobs.has(id)) continue;
      onItsWay++;
      let r: JobLinkPageResult;
      try {
        if (devParam("save") === "stale")
          throw Object.assign(new Error('Server Action "dev" was not found on the server. (?save=stale, development only)'), { name: "UnrecognizedActionError" });
        r = await saveJobLinkPage(id, { picks: picksOf(id, d), intro: d.intro });
      } catch (e) {
        if (!isStale(e)) throw e;
        console.error("The server has no such action: this page is older than the site.", e);
        rt.save.set((v) => ({ ...v, stale: true }));
        keepNewestJobs("stale");
        return { ok: false, error: STALE_EDITOR };
      } finally {
        onItsWay--;
      }
      if (!r.ok) {
        // Deleted since the page was loaded (in another tab, or on its own page): there is nothing to save its page to.
        // Its page says so, and the links after it are still sent.
        if (r.gone) {
          goneJobs.add(id);
          rt.jobGone(id);
          continue;
        }
        // Refused: not confirmed, so it is sent again with the next save, and the links after it are still sent.
        refused ??= r.error;
        continue;
      }
      // The server's time of it, for the gate: after the browser's Back, data loaded before it is asked for again.
      noteSavedAt(r.savedAt);
      jobsConfirmed = { ...jobsConfirmed, [id]: d };
      if (jobsSent.get(id) === d) jobsSent.delete(id);
    }
    return refused === null ? { ok: true } : { ok: false, error: refused };
  }
  /**
   * Sends the job links' pages as `tracked` sends the portfolio's state: one asked for while a navigation the editor
   * started is under way waits until it is over and goes then, with the newest drafts in its place (words typed while the
   * next page was coming would otherwise wait behind it, for a save that is never sent once the editor has gone), unless
   * the rules refuse them; noted while on its way, so the gate waits for it. Once the editor has gone, what the server has
   * not said it has is kept in this browser, and taken back when a save lands with the newest drafts.
   */
  const trackedJobs = (all: JobDrafts): Promise<SaveResult> => {
    const run = underWay
      ? new Promise<SaveResult>((done, fail) =>
          waiting.push(() => {
            const newest = rt.jobs.get();
            void sendJobs(newest !== all && !jobsProblemOf(newest) ? newest : all).then(done, fail);
          }),
        )
      : sendJobs(all);
    noteSending(run);
    void run.then(
      (r) => {
        if (!gone) return;
        if (!r.ok || jobsWaiting()) keepNewestJobs();
        else forgetUnsavedJobs(owner);
      },
      () => {
        if (gone) keepNewestJobs();
      },
    );
    return run;
  };
  /**
   * The job links' save, which their useBuilder calls (`save` is the portfolio's). Once the editor has gone nothing more
   * is sent: the drafts were kept in this browser as it went (leftBehind) and are kept again now, for the next visit to
   * offer back. The save useBuilder sends in the moment the editor goes is sent.
   */
  const saveJobs = (all: JobDrafts): Promise<SaveResult> => {
    if (!closed) return trackedJobs(all);
    keepNewestJobs();
    return Promise.resolve({ ok: false, error: "The editor has closed: these changes were kept in this browser." });
  };

  /**
   * The editor has been taken off the page by a link inside the app (leaving.ts), and its state cannot change now. The
   * navigation that took it off is over, so a save that waited for it goes now. What the server has not said it has is
   * kept in this browser at once, for the next visit to offer back unless the server has it by then: a save refused or
   * failed is sent again by nobody, and a tab closed before the save on its way lands drops it. A save that lands takes
   * the kept words back (tracked).
   */
  function leftBehind(): void {
    gone = true;
    queueMicrotask(() => {
      if (gone) closed = true;
    });
    navigationOver();
    // The job links' pages, as the portfolio's state below.
    keepNewestJobs();
    if (rt.state.get() === confirmed) return;
    keepNewest();
  }
  /** On the page (again): React's development checks take an editor off the page and put it back as it mounts. */
  function here(): void {
    gone = false;
    closed = false;
  }

  return {
    rt,
    host,
    loaded,
    loadedJobs,
    owner,
    save,
    saveJobs,
    jobsWaiting,
    adoptJobs: (server, loadedAt) => {
      const now = rt.jobs.get();
      // A link already here is taken as the server has it only while its draft has nothing waiting, and only from data read
      // after this document's newest save landed, with none on its way (pending.ts, behind): data read before a save of
      // ours landed would put the older picks back.
      const trusted = behind(owner, loadedAt) === "fresh";
      const take: JobDrafts = Object.fromEntries(
        Object.keys(server)
          .filter((id) => !(id in now) || (trusted && !goneJobs.has(id) && now[id] === jobsConfirmed[id] && !sameAsStored(now[id]!, server[id]!)))
          .map((id) => [id, server[id]!]),
      );
      if (Object.keys(take).length === 0) return;
      jobsConfirmed = { ...jobsConfirmed, ...take };
      rt.adoptJobs(take);
    },
    keepJobs: () => keepNewestJobs(),
    send: async (state) =>
      (await tracked(state).catch(() => ({ ok: false as const }))).ok,
    here,
    left: leftBehind,
    stayed: navigationOver,
    asked,
    idle,
    refreshed,
  };
}

export function PortfolioEditor({
  data,
  team,
  jobLinks,
}: PortfolioEditorProps): ReactNode {
  if (devParam("crash") === "render")
    throw new Error(
      "The portfolio editor was told to fail (?crash=render, development only).",
    );
  // The visit starts from the page as it was loaded. A later refresh brings new data (a photo, an address,
  // a publish in another tab) and never resets what the person has typed.
  const [visit] = useState(() => startVisit(data.builder.initial, data.owner, jobDraftsOf(data.jobPages.links)));
  const { rt } = visit;
  const builder = useBuilder<BuilderState>(visit.loaded, visit.save, problemOf);
  // The job links' pages are saved by the same hook, as their own state: the same pause, the same one save at a
  // time of the newest, the same refusal of what the rules refuse, and one status in the bar for both.
  const jobsBuilder = useBuilder<JobDrafts>(visit.loadedJobs, visit.saveJobs, jobsProblemOf);
  // The runtime's one way to change the state and to send it: useBuilder's own.
  visit.host.change = builder.change;
  visit.host.changeJobs = jobsBuilder.change;
  visit.host.retry = () => {
    builder.retry();
    jobsBuilder.retry();
  };
  const [ready, setReady] = useState(false);
  // An iPhone zooms in on a field under 16px, and much of the page's own type is under it.
  useNoZoomOnFocus();

  // What useBuilder says of the saves, for the status line: the one that most needs saying.
  const status = worse(builder.status, jobsBuilder.status);
  useEffect(() => {
    rt.save.set((v) => ({ ...v, status }));
  }, [rt, status]);

  useEffect(() => {
    setReady(true);
    // Development only: the browser tests read the editor's state and call its actions (e2e/portfolio-editor.ts).
    if (process.env.NODE_ENV !== "production")
      window.__portfolioEditor = {
        state: rt.state.get,
        ui: rt.ui.get,
        save: rt.save.get,
        undoLabel: () => rt.undo.get().label,
        waiting: () => hasPending() || visit.jobsWaiting(),
        jobs: rt.jobs.get,
        adoptJobs: (jobs) => visit.adoptJobs(jobs, new Date().toISOString()),
        api: rt.api,
      };
    // The crash fallback sends the newest state through the same action. Registered once, with what the
    // server had when the editor opened: a refresh must not make it forget a change that is still waiting.
    return registerSender({ send: visit.send }, visit.owner, visit.loaded);
  }, [rt, visit]);

  // The browser's Back, bringing this document back whole from its own cache: its editor holds the state of
  // when it was left, and the server may have newer words since (the step builder's, another tab's, another
  // page's). Saved over them, they would be lost, so the page is loaded afresh. Nothing is lost by it:
  // anything that was waiting was sent as the page was left (useBuilder sends when the tab is hidden), and
  // kept in this browser if the server had not said it had it (leaving.ts), to be offered back.
  useEffect(() => {
    const shown = (e: PageTransitionEvent) => {
      if (e.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", shown);
    return () => window.removeEventListener("pageshow", shown);
  }, []);

  // Leaving by a link inside the app (a tile, the Add link, the header): words no save will get to the server (a
  // save refused or failed) reach no server, and the next visit's editor starts from what the server has. So they
  // are kept in this browser and offered back on the next visits until they are put back or left out (startVisit's
  // leftBehind, keep.ts, Notices.tsx).
  // The document is told the editor is on the page, and that it has gone only after this (pending.ts, noteEditor): both
  // useBuilder hooks above have asked for their saves as it goes by then, and leftBehind has sent those that waited.
  useEffect(() => {
    visit.here();
    noteEditor(true);
    return () => {
      visit.left();
      noteEditor(false);
    };
  }, [visit]);

  // A navigation the editor started is over, and the editor is still here (startVisit's `underWay`): new data for the
  // page has come (the person came back to it before the next page did, or a link to this page has fetched it). Or the
  // browser was asked to leave the page and it stayed: Next turns a navigation whose page it cannot fetch into a full
  // page load, and the browser asks "Leave site?" when a change is waiting, so a person who stays carries on editing and
  // their saves go again, unless a reload may be what asked while the navigation is still under way (startVisit's
  // `asked`). The check runs once the question is answered; a page that does go never runs it.
  useEffect(() => visit.stayed(), [visit, data]);
  // A job link made since the page was opened (in another tab) comes with new data: its page joins the visit's. So does a
  // link changed on its own page (/job-links/<id>) or in another tab, when nothing of the visit's is waiting for it: the
  // next change to it is then made to what the server has, and never saves the older picks over it, and nor does Undo,
  // which has none of that link's steps from before.
  useEffect(() => visit.adoptJobs(jobDraftsOf(data.jobPages.links), data.loadedAt), [visit, data]);
  // Coming back to this tab after HIDDEN_MS or more away: a job link changed meanwhile on its own page or in another tab
  // is taken in only when the page's data comes again (above), so it is asked for. It is asked for once every save of
  // the visit's has landed and the clocks' margin has passed, so the server reads it after them, and only when nothing of
  // the visit's is waiting (`idle`). Only for someone with a job link on a plan that has them: nobody else has anything
  // to take in, and each fetch draws the whole page again, with its pictures' addresses signed anew. Not while the
  // browser says it is offline: Next turns a fetch that fails into a load of the whole page.
  const router = useRouter();
  const takeIn = data.jobLinks && data.jobPages.links.length > 0;
  useEffect(() => {
    if (!takeIn) return;
    let live = true;
    let hiddenAt: number | null = null;
    const seen = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt ??= Date.now();
        return;
      }
      const away = hiddenAt === null ? 0 : Date.now() - hiddenAt;
      hiddenAt = null;
      if (away < HIDDEN_MS) return;
      void settledSaves()
        .then(() => new Promise((done) => setTimeout(done, marginLeft())))
        .then(() => {
          if (!live || document.visibilityState !== "visible" || !navigator.onLine || !visit.idle()) return;
          visit.refreshed();
          router.refresh();
        });
    };
    document.addEventListener("visibilitychange", seen);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", seen);
    };
  }, [visit, router, takeIn]);
  useEffect(() => {
    const asked = () => void setTimeout(visit.asked, 0);
    window.addEventListener("beforeunload", asked);
    return () => window.removeEventListener("beforeunload", asked);
  }, [visit]);

  // A press on a link out of the editor holds what is waiting until the editor goes, and a page that goes for good keeps
  // what the server has not said it has (leaving.ts).
  useEffect(() => watchLeaving(rt, visit.owner, visit.keepJobs), [rt, visit]);

  const drawn = useTileRows(data);
  return (
    <RuntimeContext value={rt}>
      <DataContext value={drawn}>
        <Shell ready={ready} team={team} jobLinks={jobLinks} />
      </DataContext>
    </RuntimeContext>
  );
}

/**
 * Everything the editor draws. Memoised: its props are the same from one key to the next, so the root's
 * own render (useBuilder's) stops here.
 */
const Shell = memo(function Shell({
  ready,
  team,
  jobLinks,
}: {
  ready: boolean;
  team: ReactNode;
  jobLinks: ReactNode;
}): ReactNode {
  const grow = devParam("grow") === "mirror" ? "mirror" : null;
  return (
    // Astryx's toasts (the note after ?at=) are drawn in this viewport, inside the app's theme.
    <ToastViewport position="bottomEnd">
      <GrowContext value={grow}>
        <div data-editor="portfolio" data-ready={ready ? "true" : undefined}>
          <EditorBar team={team} jobLinks={jobLinks} />
          <Notices />
          <FirstRun />
          <Body />
          <TryLooks />
          <UndoKeys />
          <LiveRegion />
          {ready && <Address />}
          {devParam("crash") === "change" && <CrashOnChange />}
        </div>
      </GrowContext>
    </ToastViewport>
  );
});

/**
 * The editing page, or "See as a visitor" in its place (the bar's button, `seeAsVisitor`); or a job link's page,
 * chosen in the rail beside it (jobs/Workspace.tsx), edited or as the employer sees it.
 */
function Body(): ReactNode {
  const visitor = usePortfolioUi((u) => u.visitor);
  const job = usePortfolioUi((u) => u.job);
  return <Workspace>{job ? <JobCanvas id={job} visitor={visitor} /> : visitor ? <VisitorView /> : <Canvas />}</Workspace>;
}

/** How much each save state needs saying, the least first. */
const NEED: Record<BuilderSaveStatus["kind"], number> = { saved: 0, pending: 1, saving: 2, invalid: 3, error: 4 };

/** Of two saves' states, the one that most needs saying (the first when they are level). */
const worse = (a: BuilderSaveStatus, b: BuilderSaveStatus): BuilderSaveStatus => (NEED[b.kind] > NEED[a.kind] ? b : a);

/** Inside a text field Ctrl or Cmd and Z is the field's own undo; nothing of the editor's takes it there. */
const inField = (el: Element | null) =>
  Boolean(
    el?.closest(
      'textarea, input, select, [contenteditable]:not([contenteditable="false"])',
    ),
  );

/**
 * Ctrl or Cmd and Z outside a text field: the editor's Undo, as the bar's button does it (decision 0031,
 * "Undo"). Shift or Alt with it is left to the browser, and so is the key when there is nothing to undo.
 */
function UndoKeys(): ReactNode {
  const rt = useRuntime();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        !(e.ctrlKey || e.metaKey) ||
        e.shiftKey ||
        e.altKey ||
        e.key.toLowerCase() !== "z"
      )
        return;
      // Over the page while a look is tried on, there is nothing of the page's to take back (refresh/Compare.tsx).
      if (inField(document.activeElement) || !rt.undo.get().label || rt.ui.get().sheet === "refresh") return;
      e.preventDefault();
      rt.undoLast();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [rt]);
  return null;
}

/** The one polite live region: what `say` says. */
function LiveRegion(): ReactNode {
  const said = useAtom(useRuntime().said);
  return <Said text={said.text} n={said.n} data-said={said.n} />;
}

/** Development only (`?crash=change`): throws on the render after the first change, for the crash fallback's test. */
function CrashOnChange(): ReactNode {
  const state = usePortfolioState((s) => s);
  const [first] = useState(state);
  if (state !== first)
    throw new Error(
      "The portfolio editor was told to fail after a change (?crash=change, development only).",
    );
  return null;
}
