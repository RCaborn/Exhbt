import { NextResponse, type NextRequest } from "next/server";
import { safeNext, supabaseServer } from "@/lib/auth";
import { startGoogleLogin } from "@/lib/google-login";
import { googleLoginOffered } from "@/lib/google-login-server";
import { landingAfterSignIn } from "@/lib/landing";
import { portfolioKindForEveryone } from "@/lib/portfolio-kind-server";
import { isPhase2Enabled } from "@/lib/site";
import { googleFailedPath } from "@/lib/start-landing";
import { isSupabaseConfigured } from "@/lib/store";

/**
 * Starts a Google log-in on the server. The log-in pages' Google button is a plain form that posts here
 * (app/(app)/login/GoogleSignIn.tsx), so it works before the page's script has loaded, and nothing depends on values
 * written into the browser's code at build time: the deploy builds without the public Supabase values.
 *
 * Supabase's server client keeps the PKCE code verifier in cookies on this answer (@supabase/ssr writes a key ending
 * "-code-verifier" through setAll at once). Google comes back to /auth/callback on this same host, the request's own
 * origin, which reads them and exchanges the code (app/auth/callback/route.ts). Sign-in cookies are host-only, and in
 * production Log in is served only on the app host (lib/hosts.ts), so the form posts there.
 *
 * A post from a page on another site goes back to Log in with nothing from it kept. Without Supabase, or with Google
 * not switched on in Supabase (lib/google-login-server.ts), or if Supabase gives no address to send the person to,
 * Log in says Google didn't log them in, with `next` kept (`error=google`). Someone on their way to the start goes back
 * to it instead, where their answers are (googleFailedPath).
 */
export async function POST(req: NextRequest) {
  const own = new URL(req.url);
  const to = (path: string) => NextResponse.redirect(new URL(path, own.origin), 303);
  if (!postedFromHere(req.headers.get("origin"), own.host)) return to(`/login?${new URLSearchParams({ error: "google" })}`);

  const form = await req.formData().catch(() => null);
  const raw = form?.get("next");
  const next = safeNext(typeof raw === "string" ? raw : null, landingAfterSignIn("log-in", await portfolioKindForEveryone(), isPhase2Enabled()));
  const failed = async () => to(await googleFailedPath(next));
  if (!isSupabaseConfigured() || !(await googleLoginOffered())) return failed();

  try {
    // Google comes back to /auth/callback on this request's own origin (lib/google-login.ts).
    const url = await startGoogleLogin(await supabaseServer(), own.origin, next);
    return url ? NextResponse.redirect(url, 303) : failed();
  } catch {
    return failed();
  }
}

/**
 * Whether a post came from a page on this host. A browser sends Origin with every post; one from another site, or an
 * Origin that isn't an address ("null", sent from a sandboxed frame), is refused. A post with no Origin at all is not
 * from a page in a browser, so there is no other site to refuse.
 */
function postedFromHere(origin: string | null, host: string): boolean {
  if (origin === null) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
