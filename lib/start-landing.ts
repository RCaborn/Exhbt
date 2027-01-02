import "server-only";
import { landingAfterSignIn } from "./landing";
import { portfolioKindForEveryone } from "./portfolio-kind-server";
import { isPhase2Enabled } from "./site";
import { startWaysIn } from "./start-everyone-server";
import { startOpen } from "./start-switch-server";
import { getStore } from "./store";
import { carry, senderIn } from "./with";

/** Signing up and logging in, to and from the start at /build (decision 0045). With its switch off, each answers as it always has. */

/** Where Create account goes when no `next` says otherwise: the start while the ways in lead to it, else landingAfterSignIn's place. */
export async function signUpLanding(): Promise<string> {
  return (await startWaysIn()) ? "/build" : landingAfterSignIn("sign-up", await portfolioKindForEveryone(), isPhase2Enabled());
}

/** An account this young was made by the log-in it has just finished: an emailed link works for an hour. */
const NEW_FOR_MS = 60 * 60 * 1000;

/**
 * Where to go once Google or an emailed link has logged someone in. Either may have just made the account, and only the
 * account's age says so. A new one with no project, that was going to `landing`, where a log-in goes with nothing else
 * asked for, starts at /build instead.
 */
export async function afterLogIn(next: string, landing: string, user: { id: string; created_at?: string }): Promise<string> {
  const isNew = user.created_at !== undefined && Date.now() - Date.parse(user.created_at) < NEW_FOR_MS;
  if (next !== landing || !isNew || !(await startWaysIn())) return next;
  return (await getStore().listExhbts(user.id)).length ? next : "/build";
}

/** Where a Google log-in that didn't work goes: back to the start's account screen for someone who left from there, else Log in, whose notice says so. */
export async function googleFailedPath(next: string): Promise<string> {
  if (/^\/build(?:[/?#]|$)/.test(next) && (await startOpen())) return carry("/build?step=make&error=google", senderIn(next));
  return `/login?${new URLSearchParams({ error: "google", next })}`;
}
