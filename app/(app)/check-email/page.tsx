import type { Metadata } from "next";
import Link from "next/link";
import { safeNext } from "@/lib/auth";
import { emailLinkHref, signUpHref } from "@/lib/auth-links";
import { CONFIRM_SUBJECT } from "@/lib/email/templates/account";
import { landingAfterSignIn } from "@/lib/landing";
import { portfolioKindForEveryone } from "@/lib/portfolio-kind-server";
import { isPhase2Enabled } from "@/lib/site";

export const metadata: Metadata = { title: "Check your email", robots: { index: false } };

/**
 * After Create account (`kind=confirm`, live only: the development server signs a new account in at once), after a new
 * link for the same (`kind=again`) or after "Email me a link" (`kind=link`). The address and `next` come in the query
 * (checkEmailHref, lib/auth-links.ts); nothing here looks the address up. "We can send a new link" opens "Email me a
 * link" with the address filled in and `next` kept, after any of them. After Create account it asks for the confirming
 * link again: that one keeps the password they chose, and an ordinary log-in link doesn't (confirmLinkFor, lib/auth.ts).
 * "Use a different address" goes back, empty, to the form the address was typed in, with `next` kept.
 */
export default async function CheckEmail({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; dev?: string; kind?: string; next?: string }>;
}) {
  const { email, dev, kind, next: rawNext } = await searchParams;
  const isLink = kind === "link";
  const next = safeNext(rawNext, landingAfterSignIn(isLink ? "log-in" : "sign-up", await portfolioKindForEveryone(), isPhase2Enabled()));
  // The form a different address is typed into: the one this address was.
  const form = isLink ? emailLinkHref : signUpHref;
  const address = email && email.length <= 254 ? email : undefined;
  return (
    // The page lies on the satin finish's hero ground, as the log-in pages do (AuthFrame.tsx, decision 0034).
    <div className="[background-image:var(--exhbt-finish-ground)]">
      <div className="mx-auto max-w-xl px-4 pt-16 pb-20 sm:px-8 lg:pt-24">
        <h1 className="">Check your email</h1>
        <p className="mt-4 text-lg text-graphite">
          We sent a link to <span className="text-ink">{email ?? "your inbox"}</span>.{" "}
          {kind === "confirm" ? "Open it to confirm your address." : "Open it to log in."} It works once, on any device, for an hour.
        </p>
        {/* A new link stops the older ones of its kind: the roadmap email's, after one of its ideas' "Email me a link",
            say. Not said of a new account's first link: there is none older. A log-in link and a confirming link don't
            stop each other, and the first one opened decides whether a password chosen at sign-up is kept
            (lib/confirm-link.ts), so a log-in link's page names the other email. It says so to everyone: nothing here
            looks the address up. */}
        {(isLink || kind === "again") && (
          <p className="mt-3 text-lg text-graphite" data-newest="">
            Each new link stops the ones before it, so use the newest email from us.
            {isLink && <> To keep a password you&rsquo;ve just chosen, open &ldquo;{CONFIRM_SUBJECT}&rdquo; instead.</>}
          </p>
        )}
        <p className="hint mt-6">
          If it hasn&rsquo;t arrived, check spam, or{" "}
          <Link href={emailLinkHref(next, address, !isLink)} className="link">we can send a new link</Link>.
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
