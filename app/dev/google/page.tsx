import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GoogleSignIn } from "@/app/(app)/login/GoogleSignIn";
import { safeNext } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/store";

export const metadata: Metadata = { title: "Google button", robots: { index: false } };
export const dynamic = "force-dynamic";

/**
 * Development only: the log-in pages' Google button on its own, for e2e/google-login.spec.ts. Log in shows it only when
 * Supabase says Google is on, and this server has no Supabase, so the test presses it here: it posts to /auth/google
 * as on Log in, which sends it back to Log in with `error=google`, `next` kept. Returns 404 in production and with
 * Supabase configured, like the other /dev pages.
 */
export default async function GoogleButtonPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (process.env.NODE_ENV === "production" || isSupabaseConfigured()) notFound();
  const { next } = await searchParams;
  return (
    <main id="main" className="mx-auto max-w-[26rem] px-4 py-12">
      <h1>Google button</h1>
      <div className="mt-6">
        <GoogleSignIn next={safeNext(next)} />
      </div>
    </main>
  );
}
