"use server";

import { redirect } from "next/navigation";
import { forgetOwnedRoadmaps } from "@/lib/access";
import { endSession, getCurrentUser, safeNext } from "@/lib/auth";
import { dropGraphAnswers } from "@/lib/draft-tools";

/**
 * Logs this browser out, then goes to `next`, a path on this site only (safeNext), or Log in. Log in never shows its
 * form to someone logged in, so this is how a person changes account: the team invite's "Log out and log in with that address",
 * and Log out on Account. A server action, so a page elsewhere cannot log anyone out with a link.
 *
 * The roadmaps the account owns go from this browser's list too (lib/access.ts forgetOwnedRoadmaps): logged out, the
 * browser that made one could otherwise still open it. So does what the AI has answered about a graph that isn't finished:
 * the browser takes out its half as it logs out (forgetBrowserCopies), and nothing could come of the answers without it (decision 0046).
 */
export async function logOut(next: string): Promise<void> {
  const user = await getCurrentUser();
  if (user) {
    await forgetOwnedRoadmaps(user.id);
    // Nothing may keep somebody logged in.
    await dropGraphAnswers(user.id).catch((e) => console.error("graph answers not dropped", (e as Error).message));
  }
  await endSession();
  redirect(safeNext(next, "/login"));
}
