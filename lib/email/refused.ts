import { KEEP_MS } from "@/lib/start/keep";

/**
 * An email the provider (Resend) wouldn't send, and what we say of it. Pure, so e2e/email-refused.spec.ts can call it.
 *
 * It sends so many emails a day on its free plan, and so many a month. After that it refuses each one (a 429 that names the
 * allowance) until the allowance comes back, and nobody can say to the minute when that is. So nobody is told to try again in a
 * minute, and no time is promised.
 */
export class EmailRefused extends Error {
  /** Which allowance is used up. Null for any other refusal, such as too many in one second, which passes by itself. */
  readonly usedUp: "daily" | "monthly" | null;
  constructor(status: number, said: string) {
    super(`Email provider error ${status}: ${said}`);
    this.usedUp = (/\b(daily|monthly)_quota_exceeded\b/.exec(said)?.[1] as "daily" | "monthly" | undefined) ?? null;
  }
}
export const usedUp = (e: unknown): boolean => Boolean((e as Partial<EmailRefused> | null)?.usedUp);

/** In development nothing is sent, so an address with "+used-up" in it stands in for the refusal. */
export const usedUpHere = (to: string): EmailRefused | null => (/\+used-up@/i.test(to) ? new EmailRefused(429, "daily_quota_exceeded") : null);

const NONE = "We can’t send any more emails today.";
/** What somebody who waits for an email reads instead of "in a minute". `google`: whether Google can log them in here. */
export const NO_EMAIL = {
  /** "Email me a link". */
  link: (google: boolean) => `${NONE} Nothing you made is lost, and you can still log in with ${google ? "Google, or with " : ""}a password if you have one.`,
  /** An account with a password, waiting for its address to be confirmed. */
  confirm: (google: boolean) => `${NONE} Your account is saved, but we have to confirm your address before it opens. Log in another day and ask for the link.${google ? " You can still continue with Google." : ""}`,
  reset: (google: boolean) => `${NONE} Your account is safe. Ask for a new password another day.${google ? " You can still log in with Google." : ""}`,
  /** At the end of the start. */
  start: (google: boolean) => `${NONE}${google ? " You can still continue with Google." : ""} Your answers stay in this browser for ${KEEP_MS / 86_400_000} days, so you can come back and finish.`,
  /** To somebody who invites a teammate. */
  invite: () => "The invite is saved, but we can’t send any more emails today. Press Resend another day.",
};
