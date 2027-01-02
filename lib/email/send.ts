import "server-only";
import { CONTACT_EMAIL } from "@/lib/business";
import { EmailRefused, usedUpHere } from "./refused";

export type Email = {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Adds a List-Unsubscribe header (marketing-capable mail). */
  unsubscribeUrl?: string;
  /** Resend sends one email for each key in 24 hours: for one that is tried again when nobody knows whether it went. */
  key?: string;
};

export type OutboxEntry = Email & { id: string; sentAt: string; via: "resend" | "outbox" };

const g = globalThis as unknown as { __exhbtOutbox?: OutboxEntry[] };

export const isEmailConfigured = () => Boolean(process.env.RESEND_API_KEY);

/** A refusal on its way to whoever asked. One for a used-up allowance is kept for the board, with nobody's address in it. */
export async function noted(e: EmailRefused): Promise<EmailRefused> {
  if (e.usedUp) await (await import("@/lib/store")).getStore().logEvent("emails_used_up", null, { reason: e.usedUp });
  return e;
}

/**
 * Sends one email. With RESEND_API_KEY set it uses Resend's HTTP API; otherwise the
 * message goes to an in-memory outbox you can read at /dev/emails (development only).
 * Throws on a provider error (an EmailRefused) so callers can decide whether that should fail the flow.
 */
export async function sendEmail(email: Email): Promise<OutboxEntry> {
  const entry: OutboxEntry = {
    ...email,
    id: crypto.randomUUID(),
    sentAt: new Date().toISOString(),
    via: isEmailConfigured() ? "resend" : "outbox",
  };

  if (!isEmailConfigured()) {
    // A live site must not pretend to send email.
    if (process.env.NODE_ENV === "production") throw new Error("RESEND_API_KEY is not set.");
    const no = usedUpHere(email.to);
    if (no) throw await noted(no);
    (g.__exhbtOutbox ??= []).unshift(entry);
    console.info(`[email:outbox] to=${email.to} subject="${email.subject}" (view at /dev/emails)`);
    return entry;
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      ...(email.key ? { "Idempotency-Key": email.key } : {}),
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM ?? `Exhbt <${CONTACT_EMAIL}>`,
      to: [email.to],
      subject: email.subject,
      html: email.html,
      text: email.text,
      headers: email.unsubscribeUrl
        ? { "List-Unsubscribe": `<${email.unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" }
        : undefined,
    }),
  });
  if (!res.ok) throw await noted(new EmailRefused(res.status, await res.text()));
  return entry;
}

/** Development outbox, newest first. Empty in production. */
export function outbox(): OutboxEntry[] {
  return g.__exhbtOutbox ?? [];
}
