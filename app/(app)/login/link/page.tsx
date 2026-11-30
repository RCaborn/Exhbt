import type { Metadata } from "next";
import Link from "next/link";
import { AuthFrame } from "../AuthFrame";
import { LinkForm } from "./LinkForm";
import { safeNext } from "@/lib/auth";
import { landingAfterSignIn } from "@/lib/landing";
import { portfolioKindForEveryone } from "@/lib/portfolio-kind-server";
import { isPhase2Enabled } from "@/lib/site";

export const metadata: Metadata = { title: "Email me a link", robots: { index: false } };

export default async function LinkPage({ searchParams }: { searchParams: Promise<{ next?: string; email?: string }> }) {
  const { next: rawNext, email } = await searchParams;
  const next = safeNext(rawNext, landingAfterSignIn("log-in", await portfolioKindForEveryone(), isPhase2Enabled()));
  return (
    <AuthFrame title="Email me a link" lead="We’ll email you a link that logs you in. No password needed." picture={false}>
      <LinkForm next={next} email={email && email.length <= 254 ? email : undefined} />
      <p className="hint">
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="link">Back to log in</Link>
      </p>
    </AuthFrame>
  );
}
