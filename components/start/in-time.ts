/**
 * An answer from the server, or an error after `ms`. A phone that loses its signal half way can leave a request out for
 * minutes, and nobody is kept looking at a page that is waiting for one. The server may still have done what was asked,
 * so whatever tries again asks first (lib/start/build.ts).
 */
export function inTime<T>(answer: Promise<T>, ms: number): Promise<T> {
  let late = 0;
  const no = new Promise<never>((_, refuse) => (late = window.setTimeout(() => refuse(new Error("no answer in time")), ms)));
  return Promise.race([answer, no]).finally(() => clearTimeout(late));
}
