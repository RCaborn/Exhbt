import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AgreeLine } from "../AgreeLine";
import { AuthFrame } from "../AuthFrame";
import { LinkForm } from "./LinkForm";
import { getCurrentUser, safeNext } from "@/lib/auth";
import { landingAfterSignIn } from "@/lib/landing";
import { portfolioKindForEveryone } from "@/lib/portfolio-kind-server";
import { isPhase2Enabled } from "@/lib/site";

export const metadata: Metadata = { title: "Email me a link", robots: { index: false } };

/** "Email me a link". Someone already logged in never sees the form: they go straight on to `next`. */
export default async function LinkPage({ searchParams }: { searchParams: Promise<{ next?: string; email?: string; confirm?: string }> }) {
  const { next: rawNext, email, confirm } = await searchParams;
  const next = safeNext(rawNext, landingAfterSignIn("log-in", await portfolioKindForEveryone(), isPhase2Enabled()));
  if (await getCurrentUser()) redirect(next);
  return (
    <AuthFrame title="Email me a link" lead="We’ll email you a link that logs you in." picture={false}>
      <LinkForm next={next} email={email && email.length <= 254 ? email : undefined} confirming={confirm === "1"} />
      <AgreeLine />
      <p className="hint">
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="link">Back to log in</Link>
      </p>
    </AuthFrame>
  );
}
