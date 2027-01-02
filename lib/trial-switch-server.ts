import "server-only";
import { told } from "./pages-told";
import { trialOn } from "./trial-switch";

/**
 * Whether the free trial is here. On its own, because the store asks it each time it works out a plan (planFor), which a job or the
 * webhook does too. In development one browser can be told otherwise (app/dev/pages), and with no browser asking there is only the variable.
 * Nothing of next/navigation is imported here: lib/store.ts brings this file wherever it goes, outside Next too, where that can't load
 * (e2e/storable.spec.ts). Every page is drawn for each request (app/layout.tsx), so Next has no error of its own to be passed on.
 */
export async function trialSwitch(): Promise<boolean> {
  if (process.env.NODE_ENV === "production") return trialOn();
  try {
    return await told("trial", trialOn);
  } catch {
    return trialOn();
  }
}
