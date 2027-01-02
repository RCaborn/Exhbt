import "server-only";
import { headers } from "next/headers";
import { runInBackground } from "./background";
import { landingIn } from "./landings";
import { asksNotToBeCounted } from "./page-views";
import { getStore } from "./store";

/**
 * NEW ACCOUNTS FROM EACH LANDING PAGE (decision 0070). One is counted as somebody logs in for the first time, by the page's name
 * and the hour, under nobody. recordSender asks (lib/affiliates-server.ts), where sign-in's three roads meet, whether affiliates
 * are on or not.
 */

/**
 * A first log-in is the moment an account's address is confirmed: Supabase writes that down as it takes the link or Google's
 * answer, and the next thing that happens is this. Two minutes is room for a slow line and for two clocks. An affiliate has a day,
 * because their row can only be written once. Nothing here says that somebody was counted, so a later log-in must not look new.
 */
export const JUST_MADE_MS = 2 * 60_000;

/** The landing page to count, or null. `next` is where sign-in goes, and `newFor` how long ago the account was confirmed. */
export const signupFrom = (next: string, newFor: number): string | null => (newFor < JUST_MADE_MS ? landingIn(next) : null);

/** Nothing here may stop anybody signing in, or keep them waiting. */
export async function countLandingSignup(next: string, newFor: number): Promise<void> {
  try {
    const page = signupFrom(next, newFor);
    if (page && !asksNotToBeCounted(await headers())) runInBackground(getStore().logEvent("landing_signup", null, { page }));
  } catch (e) {
    console.error(`[landings] sign-up not counted: ${(e as Error).message}`);
  }
}
