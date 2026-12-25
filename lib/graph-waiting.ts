import type { SectionOf } from "./exhbt/blocks";
import type { InFile } from "./graphs/read";

/*
 * A graph that is still being made as its page is left (decision 0046). The start at /build goes to the next page by a full
 * page load, which ends everything it was doing, so the project's files wait here, in this browser's IndexedDB, and the next
 * page of the app goes on with them (goOnWithGraph, ./graph-making.ts). Once the graph is made the files go and the graph waits
 * instead, for the project's editor to take it in. One at a time: the start makes one project.
 *
 * It is apart from the start's own files (./start/keep-files.ts), which go as soon as the start is finished with. This goes
 * after 7 days, and with everything else when the person logs out or deletes their account (forgetBrowserCopies). Storage can be
 * off, full or blocked, so nothing here throws: the graph then ends with the page, and the project keeps the chart its draft gave it.
 */

/** `at`: when it was begun. `tries`: how many pages have gone on with it and lost the connection. */
export type WaitingGraph = { exhbtId: string; at: number; tries?: number } & ({ files: InFile[] } | { section: SectionOf<"graph"> });

const DB = "exhbt-graph", STORE = "one", KEY = "one";
/** There while a graph waits, so that a page can tell without opening the database. */
const FLAG = "exhbt-graph-waiting";
const KEEP_MS = 7 * 24 * 60 * 60 * 1000;
const PATIENCE_MS = 5_000;

/** Whether one may be waiting. */
export function graphWaits(): boolean {
  try {
    return window.localStorage.getItem(FLAG) !== null;
  } catch {
    return false;
  }
}
const flag = (on: boolean) => {
  try {
    if (on) window.localStorage.setItem(FLAG, "1");
    else window.localStorage.removeItem(FLAG);
  } catch {
    // Storage blocked: nothing waits.
  }
};

/** One request in a transaction of its own, or null on any failure and after a few seconds: Safari has been known never to answer. */
function within<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const asked = new Promise<T>((done, fail) => {
    const open = window.indexedDB.open(DB, 1);
    open.onupgradeneeded = () => void open.result.createObjectStore(STORE);
    open.onerror = () => fail(open.error);
    open.onsuccess = () => {
      const db = open.result, tx = db.transaction(STORE, mode), got = work(tx.objectStore(STORE));
      db.onversionchange = () => db.close();
      tx.oncomplete = () => (db.close(), done(got.result));
      tx.onabort = tx.onerror = () => (db.close(), fail(tx.error));
    };
  });
  return Promise.race([asked, new Promise<null>((r) => setTimeout(() => r(null), PATIENCE_MS))]).catch(() => null);
}

/** Whether it is there now. */
export async function keepWaiting(w: WaitingGraph): Promise<boolean> {
  // The flag is last, so that whoever sees it finds the graph there.
  const there = (await within("readwrite", (s) => s.put(w, KEY))) !== null;
  if (there) flag(true);
  return there;
}
export async function readWaiting(): Promise<WaitingGraph | null> {
  if (!graphWaits()) return null;
  const w = (await within("readonly", (s) => s.get(KEY))) as WaitingGraph | null | undefined;
  if (w && Math.abs(Date.now() - w.at) < KEEP_MS) return w;
  if (w) await dropWaiting();
  return null;
}
export async function dropWaiting(): Promise<void> {
  flag(false);
  await within("readwrite", (s) => s.delete(KEY));
}

/** Takes it out for somebody who clears the start's answers and files, with what the server keeps for it. */
export async function clearWaiting(): Promise<void> {
  if (!graphWaits()) return;
  const w = await readWaiting();
  await dropWaiting();
  if (w) void fetch(`/api/exhbts/${w.exhbtId}/graph/plan`, { method: "DELETE", keepalive: true }).catch(() => undefined);
}

/** Takes it out for somebody who is logging out, and returns how to put it back, for a delete that the server then refuses. */
export function takeOutWaiting(): () => void {
  if (!graphWaits()) return () => undefined;
  const had = readWaiting().then(async (w) => (await dropWaiting(), w));
  return () => void had.then((w) => w && keepWaiting(w));
}
