import { getKept, takeOutFiles } from "./keep-files";

/*
 * The start's answers in this browser, before there is an account and until the build is done (decision 0045). One JSON
 * object under one key, written on every change. The files themselves are in ./keep-files.ts. Nothing here is sent.
 *
 *  - Kept for 7 days from the last change, then taken out the next time /build is opened, or any page that calls
 *    `forgetStaleStart`.
 *  - It records the account once there is one, and someone else signing in takes it out. One written before anybody
 *    signed in is given to nobody by itself: `ours` says so, and the start asks whose it is (openStart, ./state.ts).
 *  - Every write carries a time and a tab. A tab never writes over a newer copy, or brings back one that was cleared:
 *    it is told which, and stops.
 *  - What is written is only what `clean` lets through (cleanStart, ./state.ts), so an email address never is.
 *  - Storage can be full, off or blocked, so every call is inside try and catch. A write says when it didn't work.
 *
 * Log out and Delete account clear it with everything else under "exhbt-" (forgetBrowserCopies, useAutosave.ts).
 */

export const KEEP_KEY = "exhbt-build-v1";
export const KEEP_MS = 7 * 24 * 60 * 60 * 1000;
const VERSION = 1;
const HERE_KEY = "exhbt-build-here";
const LOCK = "exhbt-build";
const LEASE_KEY = "exhbt-build-lease";
/** There while somebody is signed in on a page of the start. Logging out takes it with every "exhbt-" key, and the tabs still open hear it go. */
const IN_KEY = "exhbt-build-in";

type Copy = { v: typeof VERSION; at: number; tab: string; owner: string | null; state: unknown };

function stored(): Copy | null {
  try {
    const c = JSON.parse(window.localStorage.getItem(KEEP_KEY) ?? "null") as Partial<Copy> | null;
    return c && typeof c === "object" && c.v === VERSION && typeof c.at === "number" && typeof c.tab === "string" ? { v: VERSION, at: c.at, tab: c.tab, owner: typeof c.owner === "string" ? c.owner : null, state: c.state } : null;
  } catch {
    return null;
  }
}
/** Either way: a clock that was wrong when the copy was written, and has been put right, mustn't keep it for years. */
const stale = (c: Copy) => Math.abs(Date.now() - c.at) > KEEP_MS;

function clearAll(): void {
  for (const k of [KEEP_KEY, LEASE_KEY]) {
    try {
      window.localStorage.removeItem(k);
    } catch {
      // Storage blocked: there is nothing kept to take out.
    }
  }
  takeOutFiles();
}

/** The files of a project finished here earlier may still be waiting for its graph (decision 0046). Somebody who clears the start's files means those too. */
export const clearGraph = (): Promise<void> => import("../graph-waiting").then((m) => m.clearWaiting()).catch(() => undefined);

/** Takes the copy out if its 7 days have passed. Cheap when there is none, so any page of the app can call it. */
export function forgetStaleStart(): void {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEEP_KEY);
  } catch {
    // Storage blocked.
  }
  if (raw === null) return;
  const c = stored();
  if (!c || stale(c)) clearAll();
}

/** Whether this tab has been on the start before: a refresh goes straight back to the screen, a new visit says welcome back. */
export function seenThisVisit(): boolean {
  try {
    const seen = window.sessionStorage.getItem(HERE_KEY) !== null;
    window.sessionStorage.setItem(HERE_KEY, "1");
    return seen;
  } catch {
    return false;
  }
}

/** What came of a write. "moved": another tab has carried on. "cleared": the copy was taken out. "failed": not kept, and the start goes on from memory. */
export type Wrote = "kept" | "moved" | "cleared" | "failed";

export type Keep<S> = {
  /** The answers kept, or null. A copy that is old, damaged, or another account's is taken out. */
  read: () => S | null;
  /** Whether the copy says it is this account's. False for one written before anybody had signed in. */
  ours: () => boolean;
  /** After "moved" or "cleared" this tab writes nothing more until `takeOver`, or `read` to begin again. */
  write: (state: S) => Wrote;
  /** "Use this tab": the newest answers, with this tab the one that writes from now on. */
  takeOver: () => S | null;
  /** Start again, or finished: the answers and the files go, here and in every tab. */
  clear: () => void;
  /** Tells this tab when another one carries on, clears the copy, or logs out. Returns how to stop. */
  watch: (on: { moved: () => void; cleared: () => void; out: () => void }) => () => void;
  /** Whether the answers and every one of these files would survive leaving the page, as a trip to Google needs. */
  holds: (fileIds: string[]) => Promise<boolean>;
};

/** The same answers are written again after this long, so that a copy still in use doesn't grow old. */
const FRESH_MS = 3_600_000;

/** `owner`: the signed-in account's id, or null. */
export function openKeep<S>(clean: (raw: unknown) => S | null, owner: string | null): Keep<S> {
  const tab = Math.random().toString(36).slice(2);
  /** The time on the last copy this tab read or wrote; 0 before there is one. */
  let mine = 0;
  /** The last write didn't fit, so the copy is behind what is on the screen. */
  let behind = false;
  let stopped: "moved" | "cleared" | null = null;

  const put = (state: S, was: Copy | null, whose = owner ?? was?.owner ?? null): Wrote => {
    // Always later than the copy before it, whatever the clock does, so "newer" can be trusted.
    const at = Math.max(Date.now(), (was?.at ?? 0) + 1);
    try {
      window.localStorage.setItem(KEEP_KEY, JSON.stringify({ v: VERSION, at, tab, owner: whose, state: clean(state) } satisfies Copy));
    } catch {
      behind = true;
      return "failed";
    }
    behind = false;
    mine = at;
    return "kept";
  };

  const read = (): S | null => {
    stopped = null;
    try {
      if (owner) window.localStorage.setItem(IN_KEY, "1");
    } catch {
      // Storage blocked: the build asks the server who is signed in.
    }
    const c = stored();
    const state = c && !stale(c) && !(c.owner && owner && c.owner !== owner) ? clean(c.state) : null;
    if (c && state) {
      mine = c.at;
      return state;
    }
    // The files too, with or without a copy: a log-out that left the page may not have finished taking them out.
    mine = 0;
    clearAll();
    return null;
  };

  return {
    read,
    ours: () => owner !== null && stored()?.owner === owner,
    write(state) {
      if (stopped) return stopped;
      const c = stored();
      if (c && c.tab !== tab && c.at > mine) return (stopped = "moved");
      if (!c && mine) {
        // Gone since this tab last had it: cleared, unless the browser won't let us look at all.
        try {
          window.localStorage.getItem(KEEP_KEY);
        } catch {
          return "failed";
        }
        return (stopped = "cleared");
      }
      // The answers it already holds: a tab that was only opened, or is waiting on another one's build, hasn't carried on.
      if (c && Date.now() - c.at < FRESH_MS && c.owner === (owner ?? c.owner) && JSON.stringify(c.state) === JSON.stringify(clean(state))) {
        behind = false;
        mine = c.at;
        return "kept";
      }
      return put(state, c);
    },
    takeOver() {
      const state = read();
      const was = stored();
      if (state) put(state, was, was?.owner ?? null);
      return state;
    },
    clear() {
      stopped = null;
      mine = 0;
      clearAll();
    },
    watch({ moved, cleared, out }) {
      const heard = (e: StorageEvent) => {
        // `key` is null when the whole of storage is cleared.
        if (owner && (e.key === IN_KEY ? e.newValue === null : e.key === null)) return out();
        if (e.key !== KEEP_KEY && e.key !== null) return;
        const c = stored();
        if (!c) {
          if (!mine || stopped === "cleared") return;
          stopped = "cleared";
          cleared();
        } else if (stopped !== "moved" && c.tab !== tab && c.at > mine) {
          stopped = "moved";
          moved();
        }
      };
      window.addEventListener("storage", heard);
      return () => window.removeEventListener("storage", heard);
    },
    async holds(fileIds) {
      if (behind || !mine || stored()?.at !== mine) return false;
      return (await Promise.all(fileIds.map((id) => getKept("files", id)))).every(Boolean);
    },
  };
}

const LEASE_MS = 8_000;
const RENEW_MS = 2_000;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Runs the build in one tab only. "busy" when another tab of this browser is building. The browser's own lock decides
 * and lets go when the tab closes; where there is none, a note in storage does, renewed while the build runs and good for
 * a few seconds after it stops. An error in `run` comes out as itself.
 */
export async function holdBuild(run: () => Promise<void>): Promise<"ran" | "busy"> {
  let asked = false;
  try {
    if (navigator.locks) {
      return await navigator.locks.request(LOCK, { ifAvailable: true }, async (lock) => {
        asked = true;
        if (!lock) return "busy" as const;
        await run();
        return "ran" as const;
      });
    }
  } catch (e) {
    // The lock was given or refused, so this is the build's own error. Otherwise the browser won't lend one: the note below.
    if (asked) throw e;
  }

  const me = Math.random().toString(36).slice(2);
  const lease = (): { me: string; at: number } | null => {
    try {
      return JSON.parse(window.localStorage.getItem(LEASE_KEY) ?? "null") as { me: string; at: number } | null;
    } catch {
      return null;
    }
  };
  const renew = () => {
    try {
      window.localStorage.setItem(LEASE_KEY, JSON.stringify({ me, at: Date.now() }));
      return true;
    } catch {
      return false;
    }
  };
  const held = lease();
  if (held && held.me !== me && Math.abs(Date.now() - held.at) < LEASE_MS) return "busy";
  if (renew()) {
    // Two tabs can both find it free. The last to write has it, and the other sees that here.
    await wait(150);
    if (lease()?.me !== me) return "busy";
  }
  const beat = setInterval(renew, RENEW_MS);
  try {
    await run();
    return "ran";
  } finally {
    clearInterval(beat);
    try {
      if (lease()?.me === me) window.localStorage.removeItem(LEASE_KEY);
    } catch {
      // Storage blocked: the note runs out by itself.
    }
  }
}
