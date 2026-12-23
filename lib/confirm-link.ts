/**
 * Asks Supabase for the link that confirms a new account's address (confirmLinkFor, lib/auth.ts, puts it in our email).
 * This file reads no settings and no request, and takes the client it asks with, so e2e/password-login.spec.ts tests it
 * directly. The test server has no Supabase, so nothing else there would notice the wrong kind of link being asked for.
 */
import type { AuthClient } from "@supabase/supabase-js";
import { supabaseBusy } from "./auth-errors";

/** What Supabase answers when nothing is waiting: the address was confirmed since, or it was never an account. */
const NOTHING_WAITING = new Set(["email_exists", "validation_failed"]);

/**
 * The token of a confirming link, or null when nothing is waiting to be confirmed. It has to be a "signup" link, the
 * only kind that keeps the password: when any other link is the first to confirm an address, Supabase clears the
 * password typed for it, as somebody else may have typed it (its release 2.198.0, 13 November 2026). `password`: the
 * one just typed, or "" when a new link is asked for later, which changes no password. Throws when Supabase is busy.
 */
export async function confirmToken(admin: Pick<InstanceType<typeof AuthClient>["admin"], "generateLink">, email: string, password: string): Promise<string | null> {
  const { data, error } = await admin.generateLink({ type: "signup", email, password });
  if (supabaseBusy(error)) throw new Error(error?.message ?? "Could not create confirmation link");
  if (error) {
    // An answer nobody expects may be a new rule of Supabase's. The person still gets a link, and the log says why.
    if (!NOTHING_WAITING.has(error.code ?? "")) console.error("confirm link refused", error.code ?? error.status);
    return null;
  }
  return data.properties?.hashed_token || null;
}
