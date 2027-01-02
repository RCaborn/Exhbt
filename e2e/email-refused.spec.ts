import { expect, test } from "@playwright/test";
import { emailsUsedUp } from "../lib/board/look";
import { EmailRefused, NO_EMAIL, usedUp } from "../lib/email/refused";

/* What we make of an email the provider refuses, and what is said of it. The pages are in e2e/emails-used-up.spec.ts. */

const said = (name: string, message = "…") => JSON.stringify({ statusCode: 429, name, message });

test("only a used-up allowance is one, and a rush or a fault isn't", () => {
  expect(new EmailRefused(429, said("daily_quota_exceeded")).usedUp).toBe("daily");
  expect(new EmailRefused(429, said("monthly_quota_exceeded")).usedUp).toBe("monthly");
  // Too many in one second passes in a second. So does a fault of theirs, or an answer that isn't theirs at all.
  for (const e of [new EmailRefused(429, said("rate_limit_exceeded")), new EmailRefused(500, said("internal_server_error")), new EmailRefused(429, "<html>"), new Error("fetch failed"), null]) expect(usedUp(e)).toBe(false);
  expect(usedUp(new EmailRefused(429, said("daily_quota_exceeded")))).toBe(true);
  expect(new EmailRefused(422, "no such address").message).toBe("Email provider error 422: no such address");
});

test("every sentence says what still works, Google only where it is offered, and promises no time", () => {
  for (const say of Object.values(NO_EMAIL)) {
    for (const google of [true, false]) {
      expect(say(google)).toMatch(/^(The invite is saved, but we|We) can’t send any more emails today\. /);
      expect(say(google)).not.toMatch(/minute|hour|tomorrow|midnight|try again/i);
    }
    expect(say(false)).not.toContain("Google");
  }
  expect(NO_EMAIL.link(true)).toContain("log in with Google, or with a password if you have one.");
  expect(NO_EMAIL.start(true)).toContain("You can still continue with Google.");
});

test("on the board: the newest of the last 24 hours, by the clock in London, and nothing once none was turned away", () => {
  const at = (iso: string, reason: string | null = "daily", name = "emails_used_up") => ({ name, userId: null, at: iso, cached: null, project: null, reason, subscription: null, inputTokens: null, outputTokens: null });
  const now = Date.parse("2026-07-10T18:00:00Z");
  expect(emailsUsedUp([], now)).toBeNull();
  expect(emailsUsedUp([at("2026-07-09T17:59:00Z"), at("2026-07-10T09:00:00Z", null, "roadmap_emailed")], now)).toBeNull();
  expect(emailsUsedUp([at("2026-07-10T14:00:00Z"), at("2026-07-10T13:05:00Z"), at("2026-07-08T09:00:00Z")], now)).toMatchObject({
    say: "2 emails weren’t sent, the last at 15:00 on 10 July",
    why: "We had used up the day’s emails at Resend. Until we can send again, nobody gets a log-in link or an invite.",
  });
  expect(emailsUsedUp([at("2026-07-10T13:05:00Z", "monthly")], now)).toMatchObject({ say: "1 email wasn’t sent, at 14:05 on 10 July", why: expect.stringContaining("the month’s emails") });
});
