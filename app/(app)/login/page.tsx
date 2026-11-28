import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./LoginForm";
import { GoogleOrEmail } from "./GoogleOrEmail";
import { AuthFrame } from "./AuthFrame";
import { Notice } from "@/components/ui/Notice";
import { safeNext } from "@/lib/auth";
import { landingAfterSignIn } from "@/lib/landing";
import { portfolioKindForEveryone } from "@/lib/portfolio-kind-server";
import { isPhase2Enabled } from "@/lib/site";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next: rawNext, error } = await searchParams;
  const next = safeNext(rawNext, landingAfterSignIn("log-in", await portfolioKindForEveryone(), isPhase2Enabled()));
  const create = `/login/new?next=${encodeURIComponent(next)}`;
  return (
    <AuthFrame title="Log in" lead="Use the email and password on your account. New here? Create one first.">
      {error === "link" && <Notice status="error" title="That sign-in didn’t finish. Try again, or log in with your password." />}
      <GoogleOrEmail next={next} />
      <LoginForm next={next} />
      <p className="hint">
        <Link href="/login/reset" className="link">Forgot your password?</Link>
        {" · "}
        <Link href={`/login/link?next=${encodeURIComponent(next)}`} className="link">Email me a link</Link>
      </p>
      <p className="hint">
        New here?{" "}
        <Link href={create} className="link font-semibold">Create an account</Link>
      </p>
    </AuthFrame>
  );
}
