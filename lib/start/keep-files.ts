/*
 * The start's files in this browser (decision 0045): each file's bytes, the text read from it and its first page's
 * picture, in IndexedDB, since a file is too big for localStorage. The answers beside them are in ./keep.ts. A file is
 * kept as its bytes and its name, and made again when it is read: Safari can refuse to keep a File itself.
 *
 * Storage can be off, full or blocked, and Safari has been known never to answer. So every call here answers within a few
 * seconds and never throws: a write says whether it worked, and a read gives null. Each call opens the database and
 * closes it again, so no tab holds it open.
 */

export const KEEP_DB = "exhbt-build";
const STORES = ["files", "texts", "thumbs"] as const;
export type KeptStore = (typeof STORES)[number];
/** What each store holds, by the file's id. */
export type KeptValue = { files: File; texts: string; thumbs: Blob };

const PATIENCE_MS = 5_000;

const answered = <T>(p: Promise<T>): Promise<T | null> =>
  Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), PATIENCE_MS))]).catch(() => null);

/** `make`: false only looks, and leaves nothing behind in a browser that never used the start. */
function open(make: boolean): Promise<IDBDatabase | null> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(KEEP_DB, 1);
    req.onupgradeneeded = () => {
      if (make) for (const s of STORES) req.result.createObjectStore(s);
      else req.transaction!.abort();
    };
    req.onsuccess = () => {
      req.result.onversionchange = () => req.result.close();
      resolve(req.result);
    };
    req.onerror = () => (make ? reject(req.error) : resolve(null));
  });
}

/** A file or a picture as it lies in the database. */
type Lying = { bytes: ArrayBuffer; type: string; name?: string; modified?: number };
const lay = async (b: Blob): Promise<Lying> => ({ bytes: await b.arrayBuffer(), type: b.type, ...(b instanceof File ? { name: b.name, modified: b.lastModified } : {}) });
const raise = ({ bytes, type, name, modified }: Lying): Blob => (name === undefined ? new Blob([bytes], { type }) : new File([bytes], name, { type, lastModified: modified }));

const done = () => true;

/** Runs `work` in one transaction over every store. Null when there is no database, or on any failure. */
async function within<T>(mode: IDBTransactionMode, make: boolean, work: (tx: IDBTransaction) => () => T): Promise<T | null> {
  return answered(
    (async () => {
      const db = await open(make);
      if (!db) return null;
      try {
        return await new Promise<T>((resolve, reject) => {
          const tx = db.transaction(STORES, mode);
          const result = work(tx);
          tx.oncomplete = () => resolve(result());
          tx.onabort = tx.onerror = () => reject(tx.error);
        });
      } finally {
        db.close();
      }
    })(),
  );
}

/** Keeps one thing of a file's. False when it couldn't be kept. */
export async function putKept<S extends KeptStore>(store: S, id: string, value: KeptValue[S]): Promise<boolean> {
  try {
    // Read before the transaction begins, which ends by itself the moment it is kept waiting.
    const lying = typeof value === "string" ? value : await lay(value);
    const kept = await within("readwrite", true, (tx) => {
      tx.objectStore(store).put(lying, id);
      return done;
    });
    return kept ?? false;
  } catch {
    return false;
  }
}

/**
 * Whether this browser will hold a file at all: a byte is written, read back and taken out. It is put as it would lie,
 * and not read out of a File first: Safari stops reading one as its page begins to leave, which is no answer to this.
 */
export async function holdsFiles(): Promise<boolean> {
  const id = "try";
  const put = await within("readwrite", true, (tx) => {
    tx.objectStore("files").put({ bytes: new ArrayBuffer(1), type: "", name: "try.txt" } satisfies Lying, id);
    return done;
  });
  const held = !!put && (await getKept("files", id))?.size === 1;
  await dropKept(id);
  return held;
}

export async function getKept<S extends KeptStore>(store: S, id: string): Promise<KeptValue[S] | null> {
  const got = await within("readonly", false, (tx) => {
    const req = tx.objectStore(store).get(id);
    return () => req.result as string | Lying | undefined;
  });
  return (got === null || got === undefined ? null : typeof got === "string" ? got : raise(got)) as KeptValue[S] | null;
}

/** Takes out everything kept of one file. */
export async function dropKept(id: string): Promise<void> {
  await within("readwrite", false, (tx) => {
    for (const s of STORES) tx.objectStore(s).delete(id);
    return done;
  });
}

/**
 * Takes every file out, in one go, and returns how to put them back: for Delete account, when the server then says no.
 */
export function takeOutFiles(): () => Promise<void> {
  const taken = within("readwrite", false, (tx) => {
    const all = STORES.map((s) => {
      const store = tx.objectStore(s);
      const got = { s, keys: store.getAllKeys(), values: store.getAll() };
      store.clear();
      return got;
    });
    return () => all.map(({ s, keys, values }) => ({ s, keys: keys.result, values: values.result as unknown[] }));
  });
  return async () => {
    const all = await taken;
    if (!all?.some(({ keys }) => keys.length)) return;
    await within("readwrite", true, (tx) => {
      for (const { s, keys, values } of all) keys.forEach((k, i) => tx.objectStore(s).put(values[i], k));
      return done;
    });
  };
}
