import type { FigureBox } from "../exhbt/blocks";
import type { InFile } from "../graphs/read";
import type { TheirsCant, TheirsRead } from "./redraw";
import type { RedrawAsked, RedrawTold } from "./redraw-worker";
import { startRedrawWorker } from "./start-redraw-worker";

/** A worker that hasn't said it is up in this long won't start. */
const UP_MS = 15_000;
/** The longest report of the samples is read in a twentieth of this. A file that takes longer is one the page goes on without. */
const READ_MS = 60_000;

export type RedrawBench = {
  /** The graph on this page of the PDF, read and drawn again; or why not. It never throws. */
  pdf(file: InFile, at: { page: number; box?: FigureBox }, titles: string[]): Promise<TheirsRead | TheirsCant>;
  close(): void;
};
const SLOW: TheirsCant = { cant: "Reading it took too long, so we stopped." };
const BROKE: TheirsCant = { cant: "Something went wrong while we read it." };

/** A place to read one graph: a worker, or the page itself where a worker won't start. Browser only (decision 0058). */
export async function openRedraw(): Promise<RedrawBench> {
  const worker = await started();
  if (!worker) {
    const { redrawPdf } = await import("./redraw");
    return { pdf: (file, at, titles) => redrawPdf(file, at, titles).catch(() => BROKE), close: () => undefined };
  }
  const waiting = new Map<number, (v: TheirsRead | TheirsCant) => void>();
  let last = 0;
  const end = (with_: TheirsCant) => {
    worker.terminate();
    waiting.forEach((done) => done(with_));
    waiting.clear();
  };
  worker.onmessage = ({ data }: MessageEvent<RedrawTold>) => {
    if (!("id" in data)) return;
    waiting.get(data.id)?.(data.value);
    waiting.delete(data.id);
  };
  worker.onerror = () => end(BROKE);
  return {
    pdf: (file, at, titles) =>
      new Promise((done) => {
        const id = ++last, late = setTimeout(() => end(SLOW), READ_MS);
        waiting.set(id, (v) => (clearTimeout(late), done(v)));
        worker.postMessage({ id, file, at, titles } satisfies RedrawAsked);
      }),
    close: () => end(BROKE),
  };
}

function started(): Promise<Worker | null> {
  return new Promise((done) => {
    let worker: Worker;
    try {
      worker = startRedrawWorker();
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
