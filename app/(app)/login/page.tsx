import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "./LoginForm";
import { GoogleOrEmail } from "./GoogleOrEmail";
import { AgreeLine } from "./AgreeLine";
import { AuthFrame } from "./AuthFrame";
import { Notice } from "@/components/ui/Notice";
import { getCurrentUser, safeNext } from "@/lib/auth";
import { emailLinkHref } from "@/lib/auth-links";
import { homeHere } from "@/lib/home-here-server";
import { landingAfterSignIn } from "@/lib/landing";
import { portfolioKindForEveryone } from "@/lib/portfolio-kind-server";
import { isPhase2Enabled } from "@/lib/site";
import { carry, senderIn } from "@/lib/with";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };
// Drawn for each request, never at build time: whether Google is offered comes from Supabase on the live server (GoogleOrEmail).
export const dynamic = "force-dynamic";

/**
 * Where a failed log-in comes back to, and what Log in says about it. `link`: a link from one of our emails that no
 * longer works (app/auth/confirm/route.ts), with `confirm=1` when it was a new account's, whose new link has to be
 * another of those to keep the password they chose. `google`: a Google log-in that didn't start (app/auth/google/route.ts) or
 * didn't finish (app/auth/callback/route.ts).
 * Both are true for someone with no password, and both offer a new link, coming back to the same `next`.
 * `busy`: a link from our emails that Supabase was too busy to check (app/auth/confirm/route.ts, lib/auth-errors.ts).
 * Whether it works isn't known: after a 429 nothing was checked, so it is as it was (working, or already used, replaced
 * or run out), and after a 5xx or no answer even that isn't certain. So the notice says only to open it again in a
 * minute, and offers no new link, which would stop this one if it still works.
 *
 * An account has one working link at a time, so a link opened from an older email (the roadmap email, after one of
 * its ideas' "Email me a link") lands here while a newer email already holds one that works: the notice points to it
 * before offering a third, which would stop that one too.
 */
const FAILED = {
  link: "That link has been used, replaced by a newer one, or run out. If we’ve emailed you since, use the link in the newest email; if not, we can email you a new one.",
  google: "Google didn’t log you in. Try again, or we can email you a link.",
  busy: "We couldn’t check that link just now. Wait a minute, then open it again from your email.",
};

/**
 * Log in. Someone already logged in never sees the form: they go straight on to `next`. The header's "Log in" on the
 * marketing host leads here though the person may be logged in (sign-in cookies are host-only, lib/hosts.ts).
 */
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; confirm?: string; with?: string }> }) {
  const { next: rawNext, error, confirm, with: sender } = await searchParams;
  const known = safeNext(rawNext, landingAfterSignIn("log-in", await portfolioKindForEveryone(), isPhase2Enabled()));
  if (await getCurrentUser()) redirect(known);
  // Google or an emailed link may make a new account here, and somebody may have sent them (decision 0062).
  const next = carry(known, senderIn(`?with=${sender}`));
  const create = `/login/new?next=${encodeURIComponent(next)}`;
  const failed = error === "link" || error === "google" || error === "busy" ? error : undefined;
  return (
    <AuthFrame front={await homeHere()} title="Log in" lead="Use your email and password, or we can email you a link.">
      {failed && (
        <Notice
          status="error"
          title={FAILED[failed]}
          action={failed === "busy" ? undefined : <Link href={emailLinkHref(next, null, confirm === "1")} className="link font-semibold">Email me a link</Link>}
        />
      )}
      <GoogleOrEmail next={next} />
      <LoginForm next={next} />
      <AgreeLine />
      <p className="hint">
        <Link href="/login/reset" className="link">Forgot your password?</Link>
        {" · "}
        <Link href={emailLinkHref(next, null, confirm === "1")} className="link">Email me a link</Link>
      </p>
      <p className="hint">
        New here?{" "}
        <Link href={create} className="link font-semibold">Create an account</Link>
      </p>
    </AuthFrame>
  );
}
