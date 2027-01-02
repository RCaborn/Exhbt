import { NoCopy } from "@/components/site/NoCopy";
import { googleLoginOffered, googleLoginUnsure } from "@/lib/google-login-server";
import { GoogleSignIn } from "./GoogleSignIn";

/**
 * Google, then a divider, on Log in and Create an account, only when Supabase says the Google provider is on
 * (googleLoginOffered, lib/google-login-server.ts). The server decides as it draws the page, from Supabase's own settings,
 * so the button shows once Google is switched on, with no deploy, and never when it can't start. Hidden in local
 * development, which has no Supabase.
 */
export async function GoogleOrEmail({ next }: { next: string }) {
  if (!(await googleLoginOffered())) return (await googleLoginUnsure()) ? <NoCopy /> : null;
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
