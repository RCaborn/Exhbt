"use server";

import { redirect } from "next/navigation";
import { forgetOwnedRoadmaps } from "@/lib/access";
import { endSession, getCurrentUser, safeNext } from "@/lib/auth";

/**
 * Logs this browser out, then goes to `next`, a path on this site only (safeNext), or Log in. Log in never shows its
 * form to someone logged in, so this is how a person changes account: the team invite's "Log out and log in with that address",
 * and Log out on Account. A server action, so a page elsewhere cannot log anyone out with a link.
 *
 * The roadmaps the account owns go from this browser's list too (lib/access.ts forgetOwnedRoadmaps): logged out, the
 * browser that made one could otherwise still open it.
 */
export async function logOut(next: string): Promise<void> {
  const user = await getCurrentUser();
  if (user) await forgetOwnedRoadmaps(user.id);
  await endSession();
  redirect(safeNext(next, "/login"));
}
