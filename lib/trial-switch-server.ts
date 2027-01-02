import "server-only";
import { unstable_rethrow } from "next/navigation";
import { told } from "./pages-told";
import { trialOn } from "./trial-switch";

/**
 * Whether the free trial is here. On its own, because the store asks it each time it works out a plan (planFor), which a job or the
 * webhook does too. In development one browser can be told otherwise (app/dev/pages), and with no browser asking there is only the variable.
 */
export async function trialSwitch(): Promise<boolean> {
  if (process.env.NODE_ENV === "production") return trialOn();
  try {
    return await told("trial", trialOn);
  } catch (e) {
    unstable_rethrow(e);
    return trialOn();
  }
}
