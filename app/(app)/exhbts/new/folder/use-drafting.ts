"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MIN_WORDS } from "@/lib/draft-limits";
import type { Plan } from "@/lib/entitlements";
import type { FolderWork } from "@/lib/folder/client";
import type { Sending } from "@/lib/folder/types";
import { draftOne, whenOnline, type DraftOneResult, type FigureLook, type NotKept } from "../draft-one";
import { END, PROJECTS, SAY, TROUBLE, type RowState } from "./words";

/** A project to draft: what its "Sends" line promised, and its pile as it was drawn (its top sheet's title, and how many files are behind it). */
export type Job = { id: string; name: string; send: Sending; title: string; behind: number };

export type Row = Job & {
  /** The same on every try, so a draft whose answer was lost is found and never made twice. */
  buildId: string;
  state: RowState;
  /** Why it couldn't be drafted. */
  why?: string;
  done?: { id: string; title: string; steps: string[]; toCheck: number; notKept: NotKept[] };
  look?: FigureLook;
};

/** Why the whole run stopped. `retry`: whether trying again now could help. */
export type Stopped =
  | { kind: "plan"; reason: string; upgradeTo?: Plan }
  | { kind: "notice"; reason: string; retry: boolean }
  | { kind: "session" };

const FAILS_IN_A_ROW = 2;
/** Reading quicker than this isn't said: the word would only flicker before "Writing". */
const READING_AFTER_MS = 300;

/**
 * Drafts the ticked projects one at a time (decision 0048). A project is read and sent only once the one before it has
 * finished, so closing the page half-way means the rest never leave the device. It is started by a press, never by the
 * page appearing.
 */
export function useDrafting({ maxFileMb, say }: { maxFileMb: number; say: (words: string) => void }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [running, setRunning] = useState(false);
  const [stopped, setStopped] = useState<Stopped | null>(null);
  const [stopping, setStopping] = useState(false);
  const [offline, setOffline] = useState(false);
  const held = useRef<Row[]>([]);
  const stopAfter = useRef(false);
  const left = useRef<AbortController | null>(null);

  useEffect(() => () => left.current?.abort(), []);

  const patch = useCallback((id: string, p: Partial<Row>) => {
    held.current = held.current.map((r) => (r.id === id ? { ...r, ...p } : r));
    setRows(held.current);
  }, []);

  const run = useCallback(
    async (work: FolderWork) => {
      const away = (left.current = new AbortController());
      stopAfter.current = false;
      setStopping(false);
      setStopped(null);
      setRunning(true);
      const todo = held.current.filter((r) => !r.done).map((r) => r.id);
      for (const id of todo) patch(id, { state: "waiting", why: undefined });

      let bad = 0;
      let stop: Stopped | null = null;
      let last = "";
      for (const id of todo) {
        if (stop || stopAfter.current || bad === FAILS_IN_A_ROW) {
          patch(id, { state: "not" });
          continue;
        }
        const row = held.current.find((r) => r.id === id)!;
        const got = await one(row, work, maxFileMb, (state) => patch(id, { state }), away.signal).catch((e): Outcome => {
          if (!away.signal.aborted) console.error("folder draft failed", e);
          return { why: TROUBLE.ai };
        });
        if (away.signal.aborted) return;
        if ("done" in got) {
          bad = 0;
          patch(id, { state: "drafted", done: got.done, look: undefined });
          last = SAY.drafted(row.name, got.done.toCheck);
        } else if ("stop" in got) {
          stop = got.stop;
          patch(id, { state: got.lost ? "failed" : "not", look: got.look });
          last = "";
        } else {
          bad++;
          patch(id, { state: "failed", why: got.why, look: got.look });
          last = SAY.notDrafted(row.name, got.why);
        }
        if (id !== todo.at(-1)) say(last);
      }
      const made = held.current.filter((r) => r.done).length;
      setStopped(stop);
      setRunning(false);
      say([last, made ? `${END.heading(made)}.` : ""].filter(Boolean).join(" "));
    },
    [maxFileMb, patch, say],
  );

  const start = useCallback(
    (jobs: Job[], work: FolderWork) => {
      held.current = jobs.map((j) => ({ ...j, buildId: crypto.randomUUID(), state: "waiting" }));
      setRows(held.current);
      void run(work);
    },
    [run],
  );

  // The browser asks before the page is left, only while a draft could be cut off. Next changes the page without telling
  // the browser, so a link pressed in the meantime is followed as an address typed would be, and the browser asks for that too.
  useEffect(() => {
    if (!running) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    const press = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (a.target && a.target !== "_self") || a.getAttribute("href")!.startsWith("#")) return;
      e.preventDefault();
      e.stopPropagation();
      window.location.assign(a.href);
    };
    window.addEventListener("beforeunload", warn);
    window.addEventListener("click", press, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("click", press, true);
    };
  }, [running]);

  useEffect(() => {
    if (!running) return;
    const look = () => setOffline(!navigator.onLine);
    look();
    window.addEventListener("online", look);
    window.addEventListener("offline", look);
    return () => {
      window.removeEventListener("online", look);
      window.removeEventListener("offline", look);
    };
  }, [running]);

  useAwake(running);

  return {
    rows,
    running,
    stopped,
    stopping,
    offline: running && offline,
    start,
    again: run,
    stopAfterThis: () => {
      stopAfter.current = true;
      setStopping(true);
      for (const r of held.current) if (r.state === "waiting") patch(r.id, { state: "not" });
    },
  };
}
export type Drafts = ReturnType<typeof useDrafting>;

type Outcome = { done: NonNullable<Row["done"]> } | { why: string; look?: FigureLook } | { stop: Stopped; lost?: boolean; look?: FigureLook };

/** One project: read whole on the device, then drafted. */
async function one(row: Row, work: FolderWork, maxFileMb: number, on: (state: RowState) => void, signal: AbortSignal): Promise<Outcome> {
  const { send } = row;
  let m: Awaited<ReturnType<FolderWork["material"]>> | null = null;
  // The reading is done here, but its own code may still have to come. One lost to the connection is read once it is back.
  do {
    await whenOnline(signal);
    const slow = setTimeout(() => on("reading"), READING_AFTER_MS);
    m = await work.material(send).catch(() => null);
    clearTimeout(slow);
    signal.throwIfAborted();
  } while (!m && !navigator.onLine);
  if (!m) return { why: TROUBLE.unread(row.name) };
  // The page said these files would be sent, so none is sent without them.
  if (m.unread.length) return { why: TROUBLE.unread(m.unread[0]!) };
  if (m.words < MIN_WORDS) return { why: PROJECTS.thin };
  const at = send.figure === null ? -1 : [...send.words, ...send.headings].indexOf(send.figure);
  const figure = send.figure === null ? null : work.file(send.figure);
  const copies = send.copies.map((id) => (id === send.figure ? figure! : work.file(id)));
  const got: DraftOneResult = await draftOne(
    { buildId: row.buildId, texts: m.texts, uploads: copies, figureFrom: figure && { file: figure, name: m.texts[at]?.name ?? "report" }, from: "folder", maxFileMb, look: row.look },
    on,
    signal,
  );
  if (got.ok) return { done: got };
  const { look, message } = got;
  switch (got.why) {
    case "used":
    case "room":
      return { stop: { kind: "plan", reason: message, upgradeTo: got.upgradeTo }, look };
    case "failures":
    case "connection":
      return { stop: { kind: "notice", reason: message, retry: false }, look };
    case "session":
      return { stop: { kind: "session" }, look };
    case "running":
      return { stop: { kind: "notice", reason: TROUBLE.running, retry: true }, look };
    case "network":
      return { stop: { kind: "notice", reason: "", retry: true }, lost: true, look };
    case "ai":
      return { why: TROUBLE.ai, look };
    case "thin":
      return { why: PROJECTS.thin, look };
    default:
      return { why: message || TROUBLE.ai, look };
  }
}

/** Keeps the screen awake while `on`, where the browser can: a phone that locks cuts the page off. Asked for again when the page is back in view. */
function useAwake(on: boolean) {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let over = false;
    const ask = async () => {
      if (document.visibilityState !== "visible") return;
      const got = await navigator.wakeLock.request("screen").catch(() => null);
      if (over) void got?.release();
      else lock = got;
    };
    void ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      over = true;
      document.removeEventListener("visibilitychange", ask);
      void lock?.release().catch(() => undefined);
    };
  }, [on]);
}
