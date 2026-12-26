import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser, safeNext } from "@/lib/auth";
import { homeHere } from "@/lib/home-here-server";
import { landingAfterSignIn } from "@/lib/landing";
import { portfolioKindForEveryone } from "@/lib/portfolio-kind-server";
import { isPhase2Enabled } from "@/lib/site";
import { signUpLanding } from "@/lib/start-landing";
import { isSupabaseConfigured } from "@/lib/store";
import { carry, senderIn } from "@/lib/with";
import Link from "next/link";
import { AgreeLine } from "../AgreeLine";
import { AuthFrame } from "../AuthFrame";
import { GoogleOrEmail } from "../GoogleOrEmail";
import { SignupForm } from "./SignupForm";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };
// Drawn for each request, never at build time: whether Google is offered comes from Supabase on the live server (GoogleOrEmail).
export const dynamic = "force-dynamic";

/**
 * Create an account. Someone already logged in never sees the form: they go straight on to `next`, or to where a new
 * account lands. Pricing's "Start free" on the marketing host leads here though the person may be logged in (sign-in
 * cookies are host-only, lib/hosts.ts).
 */
export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string; email?: string; with?: string }> }) {
  const { next: rawNext, email, with: said } = await searchParams;
  // Whoever sent them goes on to the account in `next` (decision 0062).
  const sender = senderIn(`?with=${said}`);
  const next = carry(safeNext(rawNext, await signUpLanding()), sender);
  // Someone who has an account already goes where they always have: only a new one starts at /build.
  const known = safeNext(rawNext, landingAfterSignIn("sign-up", await portfolioKindForEveryone(), isPhase2Enabled()));
  if (await getCurrentUser()) redirect(known);
  const loginHref = `/login?next=${encodeURIComponent(carry(known, sender))}`;
  return (
    <AuthFrame
      front={await homeHere()}
      title="Create an account"
      lead={
        isSupabaseConfigured()
          ? "We'll email you once to confirm your address."
          : "Choose a password. On this development server you're signed in straight away."
      }
    >
      <GoogleOrEmail next={next} />
      <SignupForm next={next} email={email && email.length <= 254 ? email : undefined} />
      <AgreeLine />
      <p className="hint">
        Already have an account?{" "}
        <Link href={loginHref} className="link font-semibold">Log in</Link>
      </p>
    </AuthFrame>
  );
}
