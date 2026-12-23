import "server-only";
import { cookies, headers } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { supabaseBusy } from "./auth-errors";
import { supabaseCookies } from "./google-login";
import { requestOrigin } from "./hosts";
import { isSupabaseConfigured } from "./store";

export type SessionUser = { id: string; email: string };

const DEV_COOKIE = "exhbt_dev_user";

/** Supabase's server client, over this request's cookies. Its cookie methods give a Google log-in's code verifiers an hour at most (lib/google-login.ts). */
export async function supabaseServer() {
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: supabaseCookies(await cookies()),
  });
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  if (isSupabaseConfigured()) {
    const sb = await supabaseServer();
    const { data } = await sb.auth.getUser();
    return data.user?.email ? { id: data.user.id, email: data.user.email } : null;
  }
  const email = (await cookies()).get(DEV_COOKIE)?.value;
  return email ? { id: `dev-${email}`, email } : null;
}

export async function siteOrigin() {
  // Production sets this to https://app.exhbt.co.uk so every email link lands on the tool host.
  // A workers.dev preview keeps its own URL: replacing it would point the link at production.
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  return requestOrigin(h.get("x-forwarded-host") ?? h.get("host"), h.get("x-forwarded-proto"));
}

/**
 * A sign-in link to put inside our own emails (e.g. the roadmap email), without
 * Supabase sending a separate email. Production: Supabase admin generateLink, whose
 * hashed token is verified by /auth/confirm. Development: the /auth/dev stand-in.
 */
export async function signInLinkFor(email: string, next: string, via = "roadmap_email"): Promise<string> {
  const origin = await siteOrigin();
  const n = encodeURIComponent(next);
  if (!isSupabaseConfigured()) return `${origin}/auth/dev?email=${encodeURIComponent(email)}&next=${n}`;
  const { supabaseAdmin } = await import("./store");
  const admin = supabaseAdmin().auth.admin;
  let res = await admin.generateLink({ type: "magiclink", email });
  if (res.error) {
    // First contact: the visitor has no account yet. Create one (unconfirmed; clicking
    // the link proves they own the address), then ask for the link again.
    await admin.createUser({ email, email_confirm: false });
    res = await admin.generateLink({ type: "magiclink", email });
  }
  const props = res.data?.properties;
  if (res.error || !props?.hashed_token) throw new Error(res.error?.message ?? "Could not create sign-in link");
  const type = props.verification_type ?? "magiclink";
  return `${origin}/auth/confirm?token_hash=${props.hashed_token}&type=${type}&next=${n}&via=${encodeURIComponent(via)}`;
}

/**
 * The link that confirms the address of an account made with a password (lib/password-auth.ts). It is Supabase's own
 * sign-up link, the only kind that keeps the password. When any other link is the first to confirm an address, Supabase
 * clears the password typed for it, as somebody else may have typed it (its release 2.198.0, 13 November 2026).
 * `password`: the one just typed, or "" when a new link is asked for later, which Supabase makes only for an account
 * that is there and waiting; it changes no password. Null when there is no such account: confirmed since, or never made.
 */
export async function confirmLinkFor(email: string, password: string, next: string): Promise<string | null> {
  const origin = await siteOrigin();
  const { supabaseAdmin } = await import("./store");
  const res = await supabaseAdmin().auth.admin.generateLink({ type: "signup", email, password });
  if (supabaseBusy(res.error)) throw new Error(res.error?.message ?? "Could not create confirmation link");
  const token = res.data?.properties?.hashed_token;
  if (res.error || !token) return null;
  return `${origin}/auth/confirm?${new URLSearchParams({ token_hash: token, type: "signup", next, via: "signup" })}`;
}

/**
 * Sends the "email me a link" sign-in email (the fallback beside the password). We build the link
 * ourselves (signInLinkFor) and send it through Resend, rather than Supabase's signInWithOtp: that one
 * is a PKCE link that only works in the browser that asked for it. Returns a dev-only link when
 * Supabase is not configured.
 */
export async function sendMagicLink(email: string, next: string): Promise<{ devLink?: string }> {
  if (isSupabaseConfigured()) {
    const origin = await siteOrigin();
    const { sendEmail } = await import("./email/send");
    const { signInEmail } = await import("./email/templates/sign-in");
    const content = signInEmail({
      signInUrl: await signInLinkFor(email, next, "login"),
      privacyUrl: `${origin}/legal/privacy`,
      logoUrl: `${origin}/brand/exhbt-mark.png`,
    });
    await sendEmail({ to: email, ...content });
    return {};
  }
  return { devLink: `/auth/dev?email=${encodeURIComponent(email)}&next=${encodeURIComponent(next)}` };
}

/**
 * Ends this browser's session, and only this one: Supabase's cookies (scope "local", so the person's other devices stay
 * logged in), or the development stand-in's cookie. For a server action or a route, where cookies can be set. Log in
 * never shows its form to someone logged in (app/(app)/login/page.tsx), so changing account starts here.
 */
export async function endSession(): Promise<void> {
  if (isSupabaseConfigured()) {
    await (await supabaseServer()).auth.signOut({ scope: "local" });
    return;
  }
  (await cookies()).delete(DEV_COOKIE);
}

export const DEV_USER_COOKIE = DEV_COOKIE;

// The check is pure, so it lives apart from this server-only file and is tested on its own (e2e/safe-next.spec.ts).
export { safeNext } from "./safe-next";
