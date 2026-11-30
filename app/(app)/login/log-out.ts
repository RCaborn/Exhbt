"use server";

import { redirect } from "next/navigation";
import { endSession, safeNext } from "@/lib/auth";

/**
 * Logs this browser out, then goes to `next`, a path on this site only (safeNext), or Log in. Log in never shows its
 * form to someone logged in, so this is how a person changes account: the team invite's "Log in with that address",
 * and Log out on Account. A server action, so a page elsewhere cannot log anyone out with a link.
 */
export async function logOut(next: string): Promise<void> {
  await endSession();
  redirect(safeNext(next, "/login"));
}
