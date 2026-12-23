/** Starts the worker. In a file of its own, loaded only when a folder has been chosen, because this line is one the bundler reads and Node can't run. */
export const startWorker = () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
