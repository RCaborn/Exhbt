import type { Job } from "./engine";
import { MAX_FOLDER_FILES } from "./limits";
import type { Material } from "./material";
import { extOf, isJunk, kindOf, repoFolders } from "./names";
import type { Handed } from "./read";
import type { FolderProblemCode, Picked, Sending, Sorted } from "./types";
import type { FromWorker, ToWorker } from "./worker";

/**
 * The page's side of the sort: hands the files to a worker, and asks it for a project's words when that project's turn
 * comes. Nothing here or in the worker sends, stores or logs a file, its name or how many there were.
 */

export class FolderProblem extends Error {
  constructor(
    readonly code: FolderProblemCode,
    readonly file?: string,
  ) {
    super(code);
    this.name = "FolderProblem";
  }
}

export interface FolderWork {
  /** `owner` is the name on their profile. It goes to the worker and nowhere else. Throws FolderProblem, or an AbortError after stop(). */
  sort(files: Picked[], owner: string | null, on: (done: number, total: number) => void): Promise<Sorted>;
  /** Reads these files whole and gives back what may be sent, already tidied: a text for each of `words`, then of `headings`. When `unread` names any, nothing is sent. */
  material(send: Sending): Promise<{ texts: { name: string; text: string }[]; words: number; unread: string[] }>;
  file(id: number): File;
  stop(): void;
}

/** How often a busy worker is asked if it is still there, and how many times in a row it may say nothing: 20 seconds in all. */
const ASK_MS = 2_000;
const MISSED = 10;
/** Files handed to the worker at a time. Handing over 3,000 at once held a page still for 0.4 seconds. */
const HAND_OVER = 100;
/** The page is told how far the reading is at most this often. */
const TELL_MS = 60;

/** The worker stopped. `crashed` when it fell over, and not when it went quiet. */
class WorkerDied extends Error {
  constructor(readonly crashed: boolean) {
    super("The worker stopped");
  }
}
/** It never started: blocked, or a browser that can't run it. */
class NoWorker extends Error {}

/** What is read, by the id used everywhere else: in order of path, so the same folder always gets the same numbers. */
export function handOut(picked: Picked[]): { files: Handed[]; repos: string[] } {
  // Everything inside one chosen folder starts with that folder's name, which says nothing.
  const root = picked[0]?.path.split("/", 1)[0] ?? "";
  const inOne = picked.every((p) => p.path.startsWith(`${root}/`));
  const all = inOne ? picked.map((p) => ({ ...p, path: p.path.slice(root.length + 1) })) : picked;
  const files = all
    .filter((p) => !isJunk(p.path))
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
    .map((p, id) => ({ id, path: p.path, file: p.file }));
  if (files.length > MAX_FOLDER_FILES) throw new FolderProblem("too-many");
  if (files.length && files.every((f) => /^(zip|rar|7z)$/.test(extOf(f.path)))) throw new FolderProblem("zip", files[0]!.file.name);
  if (files.every((f) => kindOf(f.path) === "closed")) throw new FolderProblem("nothing");
  return { files, repos: repoFolders(all.map((p) => p.path)) };
}

const canUnzip = () => {
  try {
    return Boolean(new DecompressionStream("deflate-raw"));
  } catch {
    return false;
  }
};
const stopped = () => new DOMException("Stopped", "AbortError");

/** Sorts in a worker, or on the page one file at a time when a worker won't start. */
export function openFolder(): FolderWork {
  let files: Handed[] = [];
  let worker: Worker | null = null;
  let onPage = typeof Worker === "undefined";
  let run = 0;
  /** The newest thing asked for. Stopping, or asking for something else, makes the one before it old. */
  let asked = 0;
  /** Ends the job under way, if there is one. */
  let end: ((why: Error) => void) | null = null;

  const letGo = () => {
    worker?.terminate();
    worker = null;
  };

  function inWorker(startWorker: () => Worker, job: Job, hear: (m: FromWorker) => void): Promise<unknown> {
    const mine = ++run;
    return new Promise((done, no) => {
      let started = worker !== null;
      let missed = 0;
      const over = (settle: () => void) => {
        clearInterval(asking);
        if (worker) worker.onmessage = worker.onerror = null;
        end = null;
        settle();
      };
      const died = (why: Error) => {
        over(() => no(why));
        letGo();
      };
      const say = (m: ToWorker) => worker?.postMessage(m);
      const asking = setInterval(() => {
        if (++missed > MISSED) died(started ? new WorkerDied(false) : new NoWorker());
        else if (started) say({ folder: "ping" });
      }, ASK_MS);
      end = died;
      try {
        worker ??= startWorker();
      } catch {
        return died(new NoWorker());
      }
      worker.onerror = (e) => {
        // Handled here. Left alone, the browser would report it as an error of the page's.
        e.preventDefault();
        died(started ? new WorkerDied(true) : new NoWorker());
      };
      worker.onmessage = ({ data }: MessageEvent<FromWorker | null>) => {
        if (!data?.folder) return; // the PDF reader's own
        missed = 0;
        if (data.folder === "hello") started = true;
        if (!("run" in data) || data.run !== mine) return;
        if (data.folder === "done") over(() => done(data.value));
        else if (data.folder === "failed") died(new FolderProblem("failed"));
        else hear(data);
      };
      void (async () => {
        try {
          for (let i = 0; i < job.files.length; i += HAND_OVER) {
            if (i) await new Promise((go) => setTimeout(go));
            if (end !== died) return;
            say({ folder: "files", run: mine, files: job.files.slice(i, i + HAND_OVER) });
          }
          say({ folder: "job", run: mine, job: { ...job, files: [] } });
        } catch {
          if (end === died) died(new NoWorker());
        }
      })();
    });
  }

  /** Does a job in a worker. When a file brings the worker down, a new one goes on without it. */
  async function ask(make: (lost: number[]) => Job, seen: (fact?: ArrayBuffer) => void): Promise<unknown> {
    const lost: number[] = [];
    const again = new Set<number>();
    const mine = ++asked;
    const start = onPage ? null : await import("./start-worker").catch(() => null);
    if (mine !== asked) throw stopped();
    if (!start) onPage = true;
    while (start && !onPage) {
      let now: number | null = null;
      try {
        return await inWorker(start.startWorker, make(lost), (m) => {
          if (m.folder === "now") now = m.id;
          if (m.folder === "seen") seen(m.fact);
        });
      } catch (e) {
        if (e instanceof NoWorker) onPage = true;
        else if (!(e instanceof WorkerDied) || now === null) throw e instanceof WorkerDied ? new FolderProblem("failed") : e;
        // A worker that fell over may only have been full, so its file gets a second try in an empty one. One that went quiet doesn't.
        else if (e.crashed && !again.has(now)) again.add(now);
        else lost.push(now);
      }
    }
    // No worker here. The same work on the page stops for breath between files, and in the middle of long sums.
    const check = () => {
      if (mine !== asked) throw stopped();
    };
    try {
      const { doJob } = await import("./engine");
      const value = await doJob(make(lost), { now: check, seen: () => seen() });
      check();
      return value;
    } catch (e) {
      throw e instanceof FolderProblem || (e as Error)?.name === "AbortError" ? e : new FolderProblem("failed");
    }
  }

  const work: FolderWork = {
    async sort(picked, owner, on) {
      work.stop();
      const handed = handOut(picked);
      files = handed.files;
      if (!canUnzip()) throw new FolderProblem("failed");
      const had: ArrayBuffer[] = [];
      let done = 0;
      let told = 0;
      const mine = asked;
      on(0, files.length);
      if (mine !== asked) throw stopped();
      const sorted = await ask(
        (lost) => ({ job: "sort", files, repos: handed.repos, owner, had, lost }),
        (fact) => {
          if (fact) had.push(fact);
          done++;
          if (Date.now() - told < TELL_MS && done < files.length) return;
          told = Date.now();
          on(done, files.length);
        },
      );
      return sorted as Sorted;
    },
    async material(send) {
      const wanted = [...send.words, ...send.headings].map((id) => files[id]!);
      return (await ask((lost) => ({ job: "read", files: wanted, lost }), () => {})) as Material;
    },
    file: (id) => files[id]!.file,
    stop() {
      asked++;
      end?.(stopped());
      letGo();
    },
  };
  return work;
}
