"use client";

import { googleLoginReady } from "@/lib/google-login";
import { useHydrated } from "@/lib/use-hydrated";
import { GoogleSignIn } from "./GoogleSignIn";

// Named in full, so the build writes this browser build's own values here, as it does in GoogleSignIn.
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/**
 * Google, then a divider, only when this browser's build has the public Supabase keys (lib/google-login.ts). The browser
 * decides once the page has loaded, so a server that has the keys can't show a button the browser can't start. Hidden
 * in local development without them.
 */
export function GoogleOrEmail({ next }: { next: string }) {
  const hydrated = useHydrated();
  if (!hydrated || !googleLoginReady(SUPABASE_URL, SUPABASE_ANON_KEY)) return null;
  return (
    <div className="flex flex-col gap-6">
      <GoogleSignIn next={next} />
      <p className="flex items-center gap-3 text-sm text-graphite">
        <span className="h-px flex-1 bg-line" aria-hidden />
        or
        <span className="h-px flex-1 bg-line" aria-hidden />
      </p>
    </div>
  );
}
