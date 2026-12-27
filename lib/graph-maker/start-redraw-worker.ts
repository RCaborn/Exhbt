/** In a file of its own, because this line is one the bundler reads and Node can't run. */
export const startRedrawWorker = () => new Worker(new URL("./redraw-worker.ts", import.meta.url), { type: "module" });
