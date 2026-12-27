/**
 * THE SWITCH for Home's first screen of 12,000 planets (decision 0060). This file is the rule and nothing else: it reads no
 * request, so the middleware can ask it and the tests run it as it ships (e2e/front-planets-rules.spec.ts).
 *
 * The runtime variable EXHBT_PLANETS is "on", or anything else, which is off. It is off everywhere.
 *   off   Home is what it was, byte for byte, and nothing of the planets is sent.
 *   on    everyone gets it, but only while the new Home and the new graphs (EXHBT_GRAPHS) are on for everyone too. It is a
 *         graph a hand can read, and no visitor is shown one that students can't make yet.
 * While it is off an admin can have it in one browser, with a pass of its own (lib/try-first.ts, decision 0054).
 */

/** Development only: stands in for the variable and what it waits for, in one browser (app/dev/home). Never read in production. */
export const PLANETS_COOKIE = "exhbt-planets";

/** Home with the planets has a page of its own, so the old one is sent none of its script (app/(front)/new/planets). */
export const PLANETS_PAGE = "/new/planets";

export type PlanetsFacts = {
  /** The runtime variable EXHBT_PLANETS as it is set, if it is. */
  variable: string | undefined;
  /** process.env.NODE_ENV is "production". */
  production: boolean;
  /** isPhase2Enabled(). */
  phase2: boolean;
  /** The new Home is on for everyone (homeSwitchFor, lib/home-switch.ts). */
  home: boolean;
  /** graphsOn(), lib/graphs-switch.ts. */
  graphs: boolean;
  /** The development cookie (PLANETS_COOKIE), if the browser sent one. */
  devCookie?: string;
  /** This browser holds an admin's pass to it. */
  pass?: boolean;
};

export function planetsOn({ variable, production, phase2, home, graphs, devCookie, pass }: PlanetsFacts): boolean {
  if (!phase2) return false;
  if (pass) return true;
  if (!production && (devCookie === "on" || devCookie === "off")) return devCookie === "on";
  return variable === "on" && home && graphs;
}
