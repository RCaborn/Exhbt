import { readWords } from "./read-file";

/** Reads a file away from the page, so nothing on it waits (./files.ts asks). */
self.onmessage = async ({ data }: MessageEvent<{ id: number; file: File }>) => {
  const { id, file } = data;
  const read = await readWords(file, (pages, at) => self.postMessage({ id, pages, at })).catch(() => ({ status: "error" as const, error: "We couldn’t read that file." }));
  self.postMessage({ id, read });
};
// It has started, so from here on a silence or an error is the file's doing.
self.postMessage({ up: true });
