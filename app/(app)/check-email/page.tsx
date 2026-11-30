import type { Metadata } from "next";
import Link from "next/link";
import { safeNext } from "@/lib/auth";
import { emailLinkHref, signUpHref } from "@/lib/auth-links";
import { landingAfterSignIn } from "@/lib/landing";
import { portfolioKindForEveryone } from "@/lib/portfolio-kind-server";
import { isPhase2Enabled } from "@/lib/site";

export const metadata: Metadata = { title: "Check your email", robots: { index: false } };

/**
 * After Create account (`kind=confirm`, live only: the development server signs a new account in at once) or "Email me
 * a link" (`kind=link`). The address and `next` come in the query (checkEmailHref, lib/auth-links.ts); nothing here
 * looks the address up. Both links go back to the form the address was typed in, with `next` kept: one with the
 * address filled in, because sending that form again sends a new link (Create account with the same password,
 * lib/password-auth.ts; "Email me a link" each time), and one empty, for a different address.
 */
export default async function CheckEmail({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; dev?: string; kind?: string; next?: string }>;
}) {
  const { email, dev, kind, next: rawNext } = await searchParams;
  const isLink = kind === "link";
  const next = safeNext(rawNext, landingAfterSignIn(isLink ? "log-in" : "sign-up", await portfolioKindForEveryone(), isPhase2Enabled()));
  const form = isLink ? emailLinkHref : signUpHref;
  const address = email && email.length <= 254 ? email : undefined;
  return (
    // The page lies on the satin finish's hero ground, as the log-in pages do (AuthFrame.tsx, decision 0034).
    <div className="[background-image:var(--exhbt-finish-ground)]">
      <div className="mx-auto max-w-xl px-4 pt-16 pb-20 sm:px-8 lg:pt-24">
        <h1 className="">Check your email</h1>
        <p className="mt-4 text-lg text-graphite">
          {isLink ? (
            <>
              We sent a sign-in link to <span className="text-ink">{email ?? "your inbox"}</span>. Open it to log in. It
              works on any device, once, for one hour.
            </>
          ) : (
            <>
              We sent a link to <span className="text-ink">{email ?? "your inbox"}</span>. Open it to confirm your
              address. It works on any device, for one hour. After that, log in with your password.
            </>
          )}
        </p>
        <p className="hint mt-6">
          Didn&rsquo;t get it? Check spam, or{" "}
          {isLink ? (
            <>
              <Link href={form(next, address)} className="link">ask for a new link</Link>.
            </>
          ) : (
            <>
              <Link href={form(next, address)} className="link">create your account again</Link> with the same password
              and we&rsquo;ll send a new link.
            </>
          )}
        </p>
        <p className="hint mt-3">
          <Link href={form(next)} className="link font-semibold">Use a different address</Link>
        </p>
        {dev && dev.startsWith("/auth/dev") && (
          <p className="mt-10 rounded border border-dashed border-line p-4 text-sm">
            Development mode: email is not configured.{" "}
            <a className="link font-medium" href={dev}>
              {isLink ? "Open the sign-in link" : "Open the confirmation link"}
            </a>
          </p>
        )}
      </div>
    </div>
  );
}
