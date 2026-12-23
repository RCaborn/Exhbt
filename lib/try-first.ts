import { sign, verify } from "./signed";

/**
 * TRYING A NEW PART FIRST (decision 0054): an admin opens a part that is switched off for everyone, in their own
 * browser, at /admin/try.
 *
 * This file is the rule and nothing else. It reads no request, so the tests run it exactly as it ships
 * (e2e/try-first-rules.spec.ts) and the middleware can ask it too.
 *
 * To add a part: its word here, its row on the page (app/(app)/admin/try/page.tsx), and a question beside its own switch
 * (as startSwitch asks in lib/start-switch-server.ts).
 */

/** The parts that can be tried. */
export const TRY_PARTS = ["start"] as const;
export type TryPart = (typeof TRY_PARTS)[number];

export const isTryPart = (v: unknown): v is TryPart => (TRY_PARTS as readonly unknown[]).includes(v);

/**
 * The start is for people with no account, so an admin has to be able to try it logged out. What opens it is a pass: a
 * cookie only this server can sign, good for a day. It says nothing about who asked for it, and logging out doesn't end it.
 */
export const TRY_START_COOKIE = "exhbt-try-start";
export const PASS_SECONDS = 24 * 60 * 60;

/** The cookie as every place that sets it does. */
export const passCookie = (value: string, maxAge = PASS_SECONDS) =>
  ({ name: TRY_START_COOKIE, value, path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge }) as const;

/** A new pass, from now. */
export const startPass = (now = Date.now()): Promise<string> => sign(`try-start.${Math.floor(now / 1000) + PASS_SECONDS}`);

/** Whether this is a pass of ours, and still good. With none there is nothing to work out. */
export async function startPassGood(pass: string | null | undefined, now = Date.now()): Promise<boolean> {
  if (!pass) return false;
  const said = await verify(pass).catch(() => null);
  const until = /^try-start\.(\d{10})$/.exec(said ?? "")?.[1];
  return until !== undefined && Number(until) * 1000 > now;
}
