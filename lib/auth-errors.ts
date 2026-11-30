/**
 * Whether an error from Supabase Auth means it was busy or out of reach, not that what it was sent was wrong: a 429 (its
 * limits per network address, which every call from the live Worker shares, since they all come from one address), a
 * 5xx, or no status at all (auth-js gives a failed fetch status 0, and an answer it can't read none). After a 429
 * nothing was checked: an emailed link was not used and still works, and a password was not tried. After a 5xx or no
 * answer that is very likely, not certain. Any other answer (a 4xx: a link used, replaced or run out, or details that
 * don't match) is about what was sent.
 *
 * Pure, so it is tested directly against auth-js's own errors (e2e/password-login.spec.ts). Used by the link landing
 * (app/auth/confirm/route.ts) and the password log-in (lib/password-auth.ts).
 */
export function supabaseBusy(error: { status?: number } | null | undefined): boolean {
  if (!error) return false;
  const status = error.status;
  return !status || status === 429 || status >= 500;
}
