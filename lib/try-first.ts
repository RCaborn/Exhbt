import { sign, verify } from "./signed";

/**
 * TRYING A NEW PART FIRST (decision 0054): an admin turns on a part that is switched off for everyone, in their own
 * browser, at /admin/try.
 *
 * This file is the rules and nothing else. It reads no request, so the tests run it exactly as it ships
 * (e2e/try-first-rules.spec.ts) and the middleware can ask it too. The request's side is lib/try-first-server.ts,
 * lib/start-switch-server.ts for the start and lib/home-here-server.ts for the new Home. All three are server only.
 *
 * To add a part: its word in OWN_PARTS, its row on the page (app/(app)/admin/try/page.tsx), and a reader beside its own
 * switch that also asks `tryingOut` (as themesHere does, lib/themes-here-server.ts).
 */

/** The parts an admin tries while logged in. */
export const OWN_PARTS = ["themes", "folder", "story", "tiles", "graphs", "refresh", "opened", "affiliates", "lines"] as const;
export type OwnPart = (typeof OWN_PARTS)[number];

/** Every part that can be tried, in the page's order. The start and Home are for people with no account, so they have a way of their own (below). */
export const TRY_PARTS = ["start", "home", "planets", ...OWN_PARTS] as const;
export type TryPart = (typeof TRY_PARTS)[number];

export const isTryPart = (v: unknown): v is TryPart => (TRY_PARTS as readonly unknown[]).includes(v);

/* ---------------- The parts tried while logged in ---------------- */

/** The parts this browser is trying, as their words joined by a full stop. It counts only while the person signed in is an admin. */
export const TRY_OWN_COOKIE = "exhbt-try-own";

/** The parts a cookie names, each once, in the order above. Anything else in it counts for nothing. */
export function partsIn(cookie: string | null | undefined): OwnPart[] {
  const words = (cookie ?? "").split(".");
  return OWN_PARTS.filter((part) => words.includes(part));
}

/** What the cookie becomes with a part turned on or off: "" when none is left. */
export function withPart(cookie: string | null | undefined, part: OwnPart, on: boolean): string {
  const had = partsIn(cookie);
  return OWN_PARTS.filter((p) => (p === part ? on : had.includes(p))).join(".");
}

/**
 * Whether this person is trying the part: their browser says so, and they are an admin now. `admin` is asked only when
 * the browser says so, because finding out is a call to the sign-in service on the live site.
 */
export async function triesOut(part: OwnPart, { own, admin }: { own: string | null | undefined; admin: () => Promise<boolean> }): Promise<boolean> {
  return partsIn(own).includes(part) && (await admin());
}

/* ---------------- The parts tried logged out ---------------- */

/**
 * The start, the new Home and its first screen of planets are for people with no account, so an admin has to be able to try them logged out. What opens
 * one is a pass: a cookie only this server can sign, good for a day. It says nothing about who asked for it, and logging out
 * doesn't end it. Each part has a cookie and a word of its own, so one part's pass never opens another.
 */
export const TRY_START_COOKIE = "exhbt-try-start";
export const TRY_HOME_COOKIE = "exhbt-try-home";
export const TRY_PLANETS_COOKIE = "exhbt-try-planets";
const PASS_COOKIES = { start: TRY_START_COOKIE, home: TRY_HOME_COOKIE, planets: TRY_PLANETS_COOKIE } as const;
export type PassPart = keyof typeof PASS_COOKIES;
export const PASS_SECONDS = 24 * 60 * 60;

export const isPassPart = (part: TryPart): part is PassPart => part in PASS_COOKIES;

/** The cookie as every place that sets it does. */
export const passCookie = (value: string, maxAge = PASS_SECONDS, part: PassPart = "start") =>
  ({ name: PASS_COOKIES[part], value, path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge }) as const;

/** A new pass to one part, from now. */
export const passFor = (part: PassPart, now = Date.now()): Promise<string> => sign(`try-${part}.${Math.floor(now / 1000) + PASS_SECONDS}`);

/** Whether this is a pass of ours to that part, and still good. With none there is nothing to work out. */
export async function passGood(part: PassPart, pass: string | null | undefined, now = Date.now()): Promise<boolean> {
  if (!pass) return false;
  const said = await verify(pass).catch(() => null);
  const [, word, until] = /^try-([a-z]+)\.(\d{10})$/.exec(said ?? "") ?? [];
  return word === part && Number(until) * 1000 > now;
}

export const startPass = (now = Date.now()): Promise<string> => passFor("start", now);
export const startPassGood = (pass: string | null | undefined, now = Date.now()): Promise<boolean> => passGood("start", pass, now);
