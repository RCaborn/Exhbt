/**
 * The switch for the start at /build (decision 0045), and the places that ask it. This file is the rule and nothing
 * else, as lib/portfolio-kind.ts is for the portfolio: lib/start-everyone-server.ts and lib/start-switch-server.ts read the
 * request, and the tests run this as it ships (e2e/start-switch.spec.ts).
 *
 *  - "off": /build and /api/build/* answer 404 and nothing else on the site changes. What anything but the two words
 *    below gives, and no variable at all.
 *  - "quiet": /build works for anyone who has its address. Nothing links to it. The privacy and cookie pages say what
 *    it keeps, and Free reserves one address (lib/link-rules.ts).
 *  - "on": the same, and the ways in point at it (startWaysIn). On live since 24 Dec 2026, from wrangler.jsonc.
 */
export type StartSwitch = "off" | "quiet" | "on";

/**
 * Development only: stands in for the variable EXHBT_START, for one browser (app/dev/start), so each browser test has
 * its own setting. Never read in production.
 */
export const START_COOKIE = "exhbt-start";

export const isStartSwitch = (v: unknown): v is StartSwitch => v === "off" || v === "quiet" || v === "on";

export type StartFacts = {
  /** The runtime variable EXHBT_START as it is set, if it is. */
  variable: string | undefined;
  /** process.env.NODE_ENV is "production". */
  production: boolean;
  /** isPhase2Enabled(). The start makes projects, so without Phase 2 it is off whatever the variable says. */
  phase2: boolean;
  /** The development cookie (START_COOKIE), if the browser sent one. */
  devCookie?: string;
  /** This browser holds an admin's pass (lib/try-first.ts, decision 0054). */
  pass?: boolean;
};

export function startSwitchFor({ variable, production, phase2, devCookie, pass }: StartFacts): StartSwitch {
  if (!phase2) return "off";
  const said = !production && isStartSwitch(devCookie) ? devCookie : variable;
  const now = isStartSwitch(said) ? said : "off";
  // Never "on": the ways in are on pages that everyone is sent.
  return now === "off" && pass ? "quiet" : now;
}
