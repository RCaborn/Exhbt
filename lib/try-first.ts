/**
 * TRYING A NEW PART FIRST (decision 0054): an admin turns on a part that is switched off for everyone, in their own
 * browser, at /admin/try.
 *
 * This file is the rule and nothing else. It reads no request, so the tests run it exactly as it ships
 * (e2e/try-first-rules.spec.ts). The request's side is lib/try-first-server.ts, which is server only.
 *
 * To add a part: its word here, its row on the page (app/(app)/admin/try/page.tsx), and a reader beside its own switch
 * that also asks `tryingOut` (as themesHere does, lib/themes-here-server.ts).
 */

/** The parts that can be tried. */
export const TRY_PARTS = ["themes"] as const;
export type TryPart = (typeof TRY_PARTS)[number];

/** The parts this browser is trying, as their words joined by a full stop. It counts only while the person signed in is an admin. */
export const TRY_OWN_COOKIE = "exhbt-try-own";

export const isTryPart = (v: unknown): v is TryPart => (TRY_PARTS as readonly unknown[]).includes(v);

/** The parts a cookie names, each once, in the order above. Anything else in it counts for nothing. */
export function partsIn(cookie: string | null | undefined): TryPart[] {
  const words = (cookie ?? "").split(".");
  return TRY_PARTS.filter((part) => words.includes(part));
}

/** What the cookie becomes with a part turned on or off: "" when none is left. */
export function withPart(cookie: string | null | undefined, part: TryPart, on: boolean): string {
  const had = partsIn(cookie);
  return TRY_PARTS.filter((p) => (p === part ? on : had.includes(p))).join(".");
}

/**
 * Whether this person is trying the part: their browser says so, and they are an admin now. `admin` is asked only when
 * the browser says so, because finding out is a call to the sign-in service on the live site.
 */
export async function triesOut(part: TryPart, { own, admin }: { own: string | null | undefined; admin: () => Promise<boolean> }): Promise<boolean> {
  return partsIn(own).includes(part) && (await admin());
}
