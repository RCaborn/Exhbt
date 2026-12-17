"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";

/**
 * Starts Google log-in: a plain form that posts to /auth/google, which starts it on the server
 * (app/auth/google/route.ts), so it works before the page's script has loaded. When Google can't start, the server
 * sends the person to Log in, whose notice says so (`error=google`). Shown only when Supabase says Google is on
 * (GoogleOrEmail).
 *
 * Once pressed, the button shows the Astryx Button's loading state until the browser leaves for Google: a spinner over
 * its words, which are hidden, while its name stays "Continue with Google" and its status line says "Loading". It keeps
 * its own state: useFormStatus only follows a form whose action is a function, and this one posts to an address. A
 * browser that keeps the page as it was shows it ready again when the person comes back from Google's page.
 */
export function GoogleSignIn({ next }: { next: string }) {
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const shown = (e: PageTransitionEvent) => {
      if (e.persisted) setPending(false);
    };
    window.addEventListener("pageshow", shown);
    return () => window.removeEventListener("pageshow", shown);
  }, []);

  return (
    <form method="post" action="/auth/google" onSubmit={() => setPending(true)}>
      <input type="hidden" name="next" value={next} />
      <Button type="submit" variant="secondary" loading={pending} className="w-full">
        Continue with Google
      </Button>
    </form>
  );
}
