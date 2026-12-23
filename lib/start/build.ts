import { isFormat } from "@/lib/exhbt/formats";
import type { StartState as Answer, StartDraft } from "@/lib/start-types";
import { aimFrom } from "./headings";
import { hasWork, usable, whoOf, type StartAction, type StartState } from "./state";
import { studyLine } from "./study-line";

/*
 * What the building screen does next (decision 0045), worked out from the state each time, so a refresh or a dead battery
 * picks up at the first thing that isn't done. The screen runs the job, dispatches what came of it, and asks again.
 * Each job's actions are named beside it.
 */

export type Job =
  /** GET /api/build/state?build=<build.id>, after `waitMs`. → askAnswer, or trouble "offline" */
  | { job: "ask"; waitMs: number }
  /** claimUsernameAction with `link`. → claimAnswer */
  | { job: "claim"; link: string }
  /** saveStartAction with answersOf. → saved, or trouble "save" */
  | { job: "save" }
  /** storeFile (lib/draft-intake.ts) for each. → stored, store-refused, or file-bad for one this browser no longer has */
  | { job: "store"; ids: string[] }
  /** Read a scan they agreed to send. → scan-read or scan-unread */
  | { job: "scan"; id: string }
  /** `drafting`, then POST /api/exhbts/draft with the build id. → draftAnswer, or lost */
  | { job: "draft" }
  /** The same route with the build id alone, which gives the project back and writes nothing. → home */
  | { job: "home" }
  /** Settle the hunt for a figure, or begin one from the kept files. → figured */
  | { job: "figure" }
  /** Ask for intro lines, where there is an aim. → introduced, with [] when there are none */
  | { job: "intro" }
  /** Nothing is left. → finished */
  | { job: "finish" };

/** How often the server is asked about a draft that somebody else is waiting for, or whose answer was lost. */
export const LOOK_EVERY_MS = 5_000;

/** The next thing to do, or null: they aren't building, something is wrong, they haven't said the answers are theirs, or this page is waiting for the draft. */
export function nextJob(s: StartState): Job | null {
  if (s.trouble || s.whose) return null;
  const { build } = s;
  // The finished page after a refresh: the project's tile has to be asked for again.
  if (s.step === "done") return build.project && s.homeWanted ? { job: "home" } : null;
  if (s.step !== "build" || s.sentHere) return null;
  if (!s.asked) return { job: "ask", waitMs: 0 };
  if (build.link === "todo" && s.link && !s.noLink && !s.who.link) return { job: "claim", link: s.link };
  if (!build.saved) return { job: "save" };
  if (!build.project && hasWork(s)) {
    if (build.sentAt !== null) return { job: "ask", waitMs: LOOK_EVERY_MS };
    if (!s.made) {
      const ids = usable(s).filter((f) => !f.fileId).map((f) => f.id);
      if (ids.length) return { job: "store", ids };
      const scan = usable(s).find((f) => f.status === "agreed");
      if (scan) return { job: "scan", id: scan.id };
    }
    return { job: "draft" };
  }
  if (build.project) {
    if (build.figure === "todo") return { job: "figure" };
    if (s.homeWanted) return { job: "home" };
    if (build.intros === null) return { job: "intro" };
  }
  return { job: "finish" };
}

/** What saveStartAction takes. It writes each only where the account has none. */
export const answersOf = (s: StartState) => ({ name: s.name.trim() || undefined, aim: aimFrom(s) || undefined, studyLine: (s.studying && studyLine(s.study)) || undefined });

/** What GET /api/build/state's answer means. `at`: the time now. */
export function askAnswer(status: number, body: unknown, at: number): StartAction {
  if (status === 401) return { do: "signed-out" };
  const b = body as Answer | null;
  if (status !== 200 || !b?.draft) return { do: "trouble", trouble: { kind: "offline" } };
  return { do: "who", who: whoOf(b), found: b.build, at };
}

/** What claimUsernameAction's answer means. The build goes on whatever it is. */
export const claimAnswer = (a: { saved?: boolean; why?: string } | undefined): StartAction => ({ do: "claimed", link: a?.saved ? "yours" : a?.why === "taken" ? "taken" : "refused" });

/** What the draft route's answer means. A request that never got an answer is `lost`. */
export function draftAnswer(status: number, body: unknown): StartAction {
  const b = (body ?? {}) as Partial<StartDraft> & { error?: unknown; why?: unknown };
  if (status === 200 && b.id && b.home && b.numbers && isFormat(b.format)) {
    return { do: "drafted", project: { id: b.id, title: b.home.title, format: b.format, found: b.numbers.found, flagged: b.numbers.flagged, toCheck: b.numbers.toCheck }, home: b.home };
  }
  if (status === 401) return { do: "signed-out" };
  if (b.why === "writing") return { do: "writing" };
  // An answer cut short: the project may have been made.
  if (status === 200) return { do: "lost" };
  const say = typeof b.error === "string" ? b.error : undefined;
  // Another draft of theirs is being written: it ends within minutes, so this one can be tried again.
  const canRetry = status >= 500 || b.why === "crossed" || b.why === "running";
  return { do: "not-drafted", trouble: { kind: canRetry ? "draft" : "refused", say } };
}
