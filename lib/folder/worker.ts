import { doJob, packed, type Job } from "./engine";
import type { Handed } from "./read";

/**
 * The folder import's worker (decision 0048): every file is opened, read and tidied here, off the page's own thread. It is
 * told which files to read and answers with piles or with tidied words. It asks the network for nothing but its own code.
 */

/** `folder` marks a message as ours: the PDF reader talks on the same line. */
export type ToWorker = { folder: "ping" } | { folder: "files"; run: number; files: Handed[] } | { folder: "job"; run: number; job: Job };
export type FromWorker =
  | { folder: "hello" }
  | { folder: "pong" }
  | { folder: "now"; run: number; id: number | null }
  | { folder: "seen"; run: number; fact: ArrayBuffer }
  | { folder: "done"; run: number; value: unknown }
  | { folder: "failed"; run: number };

const line = self as unknown as { postMessage(m: FromWorker, give?: Transferable[]): void; addEventListener(type: "message", hear: (e: MessageEvent<ToWorker | null>) => void): void };

/** A job's files come first, some at a time, and the job after them. */
let given: { run: number; files: Handed[] } = { run: 0, files: [] };

line.addEventListener("message", ({ data }) => {
  if (data?.folder === "ping") line.postMessage({ folder: "pong" });
  if (data?.folder === "files") {
    if (data.run !== given.run) given = { run: data.run, files: [] };
    given.files.push(...data.files);
  }
  if (data?.folder !== "job") return;
  const { run } = data;
  const files = given.run === run ? given.files : [];
  given = { run: 0, files: [] };
  doJob({ ...data.job, files }, {
    now: (id) => line.postMessage({ folder: "now", run, id }),
    seen: (f) => {
      const fact = packed(f);
      line.postMessage({ folder: "seen", run, fact }, [fact]);
    },
  }).then(
    (value) => line.postMessage({ folder: "done", run, value }),
    () => line.postMessage({ folder: "failed", run }),
  );
});
line.postMessage({ folder: "hello" });
