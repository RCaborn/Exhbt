/**
 * Files one screen hands to the next in memory: the folder page gives what it couldn't sort to the one-file form (decision
 * 0048). Nothing is stored, so a reload loses them, and that is meant. Browser only.
 */
let waiting: File[] = [];

export function handOver(files: File[]): void {
  waiting = files;
}

/** The files handed over, once. */
export function takeOver(): File[] {
  const files = waiting;
  waiting = [];
  return files;
}
