/**
 * Whether an error from Supabase Auth means it was busy or out of reach, not that what it was sent was wrong: a 429 (its
 * limits per network address, which every call from the live Worker shares, since they all come from one address), a
 * 5xx, or no status at all (auth-js gives a failed fetch status 0, and an answer it can't read keeps its status only if
 * it is a 5xx, so such an answer is busy whatever its status: a proxy's error page, say). After a 429 nothing was
 * checked: a password was not tried, and an emailed link is as it was before it was opened, which may be working or
 * already used, replaced or run out. After a 5xx or no answer that is very likely, not certain. Any other answer (a
 * 4xx: a link used, replaced or run out, or details that don't match) is about what was sent.
 *
 * Pure, so it is tested directly against auth-js's own errors (e2e/password-login.spec.ts). Used by the link landing
 * (app/auth/confirm/route.ts) and the password log-in (lib/password-auth.ts).
 */
export function supabaseBusy(error: { status?: number } | null | undefined): boolean {
  if (!error) return false;
  const status = error.status;
  return !status || status === 429 || status >= 500;
}

/**
 * What a save in the portfolio editor answers once the person is no longer logged in: the portfolio's own save and a job
 * link's page's (app/(app)/portfolio/actions.ts, app/(app)/job-links/actions.ts), in one sentence, so the status line
 * says the same whichever was sent. "Log in", the site's word for it everywhere.
 */
export const LOGGED_OUT_SAVE = "Your session has ended. Log in again to save.";
