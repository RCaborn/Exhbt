/** In a file of its own, because this line is one the bundler reads and Node can't run. */
export const startWorker = () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
