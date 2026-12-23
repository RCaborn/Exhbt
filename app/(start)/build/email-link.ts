import "server-only";
import { cookies } from "next/headers";
import { z } from "zod/v4";
import { sendMagicLink } from "@/lib/auth";
import { emailLimits } from "@/lib/login-limits-server";
import { startForEveryone } from "@/lib/start-everyone-server";
import { startOpen } from "@/lib/start-switch-server";
import { TRY_START_COOKIE } from "@/lib/try-first";

/* What "Email me a link" does on the start. In a file of its own for the reason given in save-start.ts. */

const OFF = "This isn't available yet.";

/**
 * Where the emailed link comes back to: the start, ready to build. While only an admin's pass opens it (decision 0054) the
 * pass goes in the link too, because a phone may open the link in another browser, which has none.
 */
async function backToStart(): Promise<string> {
  const pass = (await startForEveryone()) === "off" ? (await cookies()).get(TRY_START_COOKIE)?.value : undefined;
  return `/build?${new URLSearchParams({ step: "make", ...(pass ? { pass } : {}) })}`;
}

/** `devLink`: in development only, where no email is sent, the link itself. */
export type StartEmailed = { ok: true; devLink?: string } | { ok: false; error: string };

/**
 * Emails a link to log in with that comes back to the start. The same email and the same limits as "Email me a link"
 * (requestLink, app/(app)/login/actions.ts), and the same answer whether or not the address has an account; but it
 * answers where it was asked instead of going to "Check your email", because the person's file is in this page.
 */
export async function emailStartLink(address: string): Promise<StartEmailed> {
  if (!(await startOpen())) return { ok: false, error: OFF };
  const email = z.email().safeParse(String(address ?? "").trim().toLowerCase());
  if (!email.success) return { ok: false, error: "Type an email address, like alex@example.com." };
  const refused = await emailLimits(email.data);
  if (refused) return { ok: false, error: refused.error };
  try {
    return { ok: true, ...(await sendMagicLink(email.data, await backToStart())) };
  } catch (e) {
    console.error("the start's sign-in email failed", (e as Error).message);
    return { ok: false, error: "We couldn't send the email just now. Your answers are safe in this browser. Try again in a minute." };
  }
}
