import type { FigureBox } from "../exhbt/blocks";
import type { InFile } from "../graphs/read";
import { CANT, redrawPdf, type TheirsCant, type TheirsRead } from "./redraw";

/** Reads a student's own graph away from the page (decision 0058; ./redraw-open.ts asks). The readers load here, on the press, and never with the editor. One worker, one graph. */
export type RedrawAsked = { id: number; file: InFile; at: { page: number; box?: FigureBox }; titles: string[] };
export type RedrawTold = { up: true } | { id: number; value: TheirsRead | TheirsCant };

self.onmessage = async ({ data: { id, file, at, titles } }: MessageEvent<RedrawAsked>) => {
  let value: TheirsRead | TheirsCant;
  try {
    value = await redrawPdf(file, at, titles);
  } catch (e) {
    console.error("the graph wasn't read", (e as Error)?.message);
    value = { cant: CANT.broke };
  }
  self.postMessage({ id, value } satisfies RedrawTold);
};
self.postMessage({ up: true } satisfies RedrawTold);
