"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { isPhase2Enabled } from "@/lib/site";
import { startTrialFor, type TrialAnswer } from "@/lib/trial-server";
import { TRIAL_OFF } from "@/lib/trial-words";

/**
 * The button that starts the free trial (decision 0069), from any page of the app: the page it was pressed on is read again, so what
 * the plan had stopped is there. `redraw` is false where the page is loaded anew instead (components/portfolio-editor).
 */
export async function startTrialAction(redraw = true): Promise<TrialAnswer> {
  if (!isPhase2Enabled()) return { ok: false, reason: TRIAL_OFF };
  const user = await getCurrentUser();
  if (!user) return { ok: false, reason: "You’ve been logged out. Log in again to start your trial." };
  const answer = await startTrialFor(user.id);
  if (redraw) revalidatePath("/", "layout");
  return answer;
}
