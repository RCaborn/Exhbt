/**
 * Whether the log-in pages offer Google (app/(app)/login/GoogleOrEmail.tsx): only when the browser's own build has both
 * public Supabase values, which GoogleSignIn needs to start. Next.js writes those into the browser's code when the site
 * is built, so a server that has them at run time says nothing about the browser; without them the button can only
 * fail. Pure, so e2e/google-login.spec.ts tests it directly.
 */
export function googleLoginReady(url: string | undefined, anonKey: string | undefined): boolean {
  return Boolean(url && anonKey);
}
