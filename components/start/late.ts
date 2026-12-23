import { useSyncExternalStore } from "react";

/*
 * The first question is small, and is on the screen before anything else of the start is asked for (decision 0045). Every
 * other screen, the pieces that hang on the page, the build and the toasts are one file (./rest.tsx), fetched once that
 * question is up and still, or at once by a browser that opens on another screen.
 */

type Rest = typeof import("./rest");
let rest: Rest | null = null;
let coming = false;
const heard = new Set<() => void>();

/** Asks for it, and again for as long as the connection drops it: after a second, then two, then every four. */
export async function loadRest(): Promise<void> {
  if (rest || coming) return;
  coming = true;
  for (let later = 1_000; !rest; later = Math.min(4_000, later * 2)) {
    try {
      rest = await import("./rest");
    } catch {
      await new Promise((r) => setTimeout(r, later));
    }
  }
  for (const f of [...heard]) f();
}

const subscribe = (f: () => void) => {
  heard.add(f);
  return () => void heard.delete(f);
};
/** It, or null until it is here. */
export const useRest = (): Rest | null => useSyncExternalStore(subscribe, () => rest, () => null);
