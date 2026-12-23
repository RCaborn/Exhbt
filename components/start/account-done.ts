import type { StartEvent } from "@/lib/start-events";
import type { KeptStart } from "@/lib/start/state";
import type { StartStore } from "./store";

/*
 * Counts that somebody has an account, once, as their build begins (lib/start-events.ts). Nothing is sent before then:
 * the event's route answers nobody who is signed out.
 */

/** Set in this tab as they leave for Google, and nowhere else. */
const VIA = "exhbt-build-google";

export function leftForGoogle() {
  try {
    sessionStorage.setItem(VIA, "1");
  } catch {
    // Storage blocked: it is counted as the email's.
  }
}
function cameFromGoogle(): boolean {
  try {
    const yes = sessionStorage.getItem(VIA) !== null;
    sessionStorage.removeItem(VIA);
    return yes;
  } catch {
    return false;
  }
}

const tell = (event: StartEvent) => void fetch("/api/build/event", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(event), keepalive: true }).catch(() => {});

/**
 * Watches for the build to begin. `saved` is the browser's copy as it was before this page opened: one that had got to
 * the account screen says they have just signed in. `elsewhere`: they came by an emailed link to a browser with no copy.
 */
export function countAccount(store: StartStore, saved: KeptStart | null, elsewhere: boolean) {
  if (!store.get().who.signedIn || saved?.build.begun) return;
  const how = saved?.step === "account" ? (cameFromGoogle() ? "google" : "email") : elsewhere ? "email" : "already";
  let done = false;
  const look = () => {
    if (done || !store.get().build.begun) return;
    done = true;
    stop();
    tell({ name: "build_account_done", how });
  };
  const stop = store.subscribe(look);
  look();
}
