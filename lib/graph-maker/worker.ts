import { graphSteps, type GraphSteps } from "./steps";

/** Runs the steps away from the page, so typing never waits for a search through somebody's rows (./open.ts asks). One worker, one project. */
const steps = graphSteps();
export type Asked = { id: number; step: keyof GraphSteps; args: unknown[] };
export type Told = { up: true } | { id: number; value: unknown } | { id: number; failed: string };

self.onmessage = async ({ data: { id, step, args } }: MessageEvent<Asked>) => {
  try {
    self.postMessage({ id, value: await (steps[step] as (...a: unknown[]) => unknown)(...args) } satisfies Told);
  } catch (e) {
    self.postMessage({ id, failed: (e as Error)?.message ?? String(e) } satisfies Told);
  }
};
self.postMessage({ up: true } satisfies Told);
