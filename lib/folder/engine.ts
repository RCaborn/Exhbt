import { fitted, readWhole, type Material, type Whole } from "./material";
import { blank, factsOf, inTime, type Facts, type Handed } from "./read";
import { breather, lookAtNames, sortFacts } from "./sort";
import type { Sorted } from "./types";

/**
 * The two jobs lib/folder/client.ts asks for, one file at a time. They run in the worker, or on the page when a worker won't
 * start, and a new worker can take over from one that a file brought down: what was read already comes with the job.
 */

export type Job = {
  files: Handed[];
  /** Files that brought a worker down. They are named to the person and not opened again. */
  lost: number[];
} & ({ job: "sort"; owner: string | null; repos: string[]; had: ArrayBuffer[] } | { job: "read" });

export interface Hooks {
  /** The file about to be opened, or null once all are read. If nothing is heard after this, that file is why. */
  now(id: number | null): void;
  /** One file looked at. */
  seen(f: Facts): void;
}

/** Longest wait for one file to be read whole. */
const READ_MS = 180_000;

export const packed = (f: Facts): ArrayBuffer => new TextEncoder().encode(JSON.stringify(f)).buffer as ArrayBuffer;
const unpacked = (b: ArrayBuffer) => JSON.parse(new TextDecoder().decode(b)) as Facts;

export async function doJob(job: Job, on: Hooks): Promise<Sorted | Material> {
  return job.job === "sort" ? sortFolder(job, on) : readProject(job, on);
}

async function sortFolder({ files, lost, owner, repos, had }: Extract<Job, { job: "sort" }>, on: Hooks): Promise<Sorted> {
  const breathe = breather();
  const { study, skip } = lookAtNames(files);
  const facts = had.map(unpacked);
  const known = new Set(facts.map((f) => f.id));
  for (const f of files) {
    if (known.has(f.id)) continue;
    let fact: Facts;
    if (lost.includes(f.id)) fact = { ...blank(f, study), state: "closed", aside: "closed" };
    else {
      on.now(f.id);
      fact = await factsOf(f, study, skip);
    }
    facts.push(fact);
    on.seen(fact);
    await breathe();
  }
  on.now(null);
  return sortFacts(facts, { owner, repos });
}

async function readProject({ files, lost }: Extract<Job, { job: "read" }>, on: Hooks): Promise<Material> {
  const breathe = breather();
  const read: Whole[] = [];
  const unread: string[] = [];
  for (const f of files) {
    // One that won't open is enough: nothing of this project is sent, so the rest isn't read.
    if (unread.length) break;
    if (lost.includes(f.id)) {
      unread.push(f.file.name);
      continue;
    }
    on.now(f.id);
    try {
      read.push(await inTime(readWhole(f.path, f.file), READ_MS));
    } catch {
      unread.push(f.file.name);
    }
    await breathe();
  }
  on.now(null);
  return unread.length ? { texts: [], words: 0, unread } : { ...fitted(read), unread };
}
