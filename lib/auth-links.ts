/**
 * The addresses of the pages that make an account or log in by email, built in one place so that `next` and an
 * email to fill in always travel the same way. The page each one opens runs `next` through safeNext (lib/auth.ts)
 * before it uses it, and an email only ever fills the form's field there (app/(app)/login/new/page.tsx,
 * app/(app)/login/link/page.tsx): nothing looks an address up, so none of these says whether it has an account.
 */

/** Create an account, coming back to `next`, with `email` filled in when there is one. */
export function signUpHref(next: string, email?: string | null): string {
  const q = new URLSearchParams({ next });
  if (email) q.set("email", email);
  return `/login/new?${q}`;
}

/**
 * "Email me a link", coming back to `next`, with `email` filled in when there is one. `confirming`: for somebody whose
 * account is waiting for its address to be confirmed, so the link sent is the one that keeps the password they chose
 * (sendConfirmAgain, lib/password-auth.ts).
 */
export function emailLinkHref(next: string, email?: string | null, confirming = false): string {
  const q = new URLSearchParams({ next });
  if (email) q.set("email", email);
  if (confirming) q.set("confirm", "1");
  return `/login/link?${q}`;
}

/**
 * "Check your email", after Create account (`confirm`), a new link for the same (`again`) or "Email me a link" (`link`). It carries the address it was
 * sent to and the `next` the email's link goes on to, so its own links back to the form keep both. `dev` is the
 * development server's stand-in for the email's link.
 */
export function checkEmailHref(email: string, kind: "confirm" | "again" | "link", next: string, dev?: string): string {
  const q = new URLSearchParams({ email, kind, next });
  if (dev) q.set("dev", dev);
  return `/check-email?${q}`;
}
