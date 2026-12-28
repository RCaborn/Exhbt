import type { InFile } from "../graphs/read";
import { startWorker } from "./start-worker";
import type { Choice, Pictures, Reading, ToKeep } from "./steps";
import type { Asked, Told } from "./worker";

/** The steps of ./steps.ts, each answered later. `close` stops the work where it is. */
export type GraphBench = {
  paper(files: InFile[]): Promise<string | null>;
  pictures(answer: unknown): Promise<Pictures>;
  choose(answer: unknown): Promise<Choice>;
  last(): Promise<ToKeep | null>;
  title(): Promise<Reading | null>;
  retitle(answer: unknown): Promise<Reading | null>;
  pick(answer: unknown): Promise<ToKeep | null>;
  close(): void;
};

/** A worker that hasn't said it is up in this long won't start. */
const UP_MS = 15_000;
/** No step on any sample takes a tenth of this. A file that does is one the page goes on without. */
const STEP_MS = 60_000;

/** A place to make one project's graph: a worker, or the page itself where a worker won't start. Browser only. */
export async function openBench(): Promise<GraphBench> {
  const worker = await started();
  if (!worker) {
    const steps = (await import("./steps")).graphSteps();
    return {
      paper: steps.paper,
      pictures: steps.pictures,
      choose: async (a) => steps.choose(a),
      last: async () => steps.last(),
      title: async () => steps.title(),
      retitle: steps.retitle,
      pick: async (a) => steps.pick(a),
      close: () => undefined,
    };
  }
  const waiting = new Map<number, { done: (v: unknown) => void; fail: (e: Error) => void }>();
  let last = 0;
  const end = (why: string) => {
    worker.terminate();
    waiting.forEach((w) => w.fail(new Error(why)));
    waiting.clear();
  };
  worker.onmessage = ({ data }: MessageEvent<Told>) => {
    if (!("id" in data)) return;
    const w = waiting.get(data.id);
    waiting.delete(data.id);
    if ("failed" in data) w?.fail(new Error(data.failed));
    else w?.done(data.value);
  };
  worker.onerror = () => end("The graph's worker stopped.");
  const ask = <T>(step: Asked["step"], ...args: unknown[]) =>
    new Promise<T>((done, fail) => {
      const id = ++last, late = setTimeout(() => end("The graph took too long."), STEP_MS);
      waiting.set(id, { done: (v) => (clearTimeout(late), done(v as T)), fail: (e) => (clearTimeout(late), fail(e)) });
      worker.postMessage({ id, step, args } satisfies Asked);
    });
  return {
    paper: (f) => ask("paper", f),
    pictures: (a) => ask("pictures", a),
    choose: (a) => ask("choose", a),
    last: () => ask("last"),
    title: () => ask("title"),
    retitle: (a) => ask("retitle", a),
    pick: (a) => ask("pick", a),
    close: () => end("Closed."),
  };
}

function started(): Promise<Worker | null> {
  return new Promise((done) => {
    let worker: Worker;
    try {
      worker = startWorker();
    } catch {
      return done(null);
    }
    const no = () => {
      worker.terminate();
      done(null);
    };
    const late = setTimeout(no, UP_MS);
    worker.onerror = () => (clearTimeout(late), no());
    worker.onmessage = () => (clearTimeout(late), done(worker));
  });
}
