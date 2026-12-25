import type { ThemeSet } from "./portfolio-themes";

/**
 * THE SWITCH for the eight new themes (decision 0047), and who is offered which set.
 *
 * This file is the rule and nothing else. It reads no request, so the tests run it exactly as it ships
 * (e2e/themes-new.spec.ts). What the server says (the variable, the day, the development cookie) is read in
 * lib/themes-switch-server.ts, which is server only.
 *
 * The runtime variable EXHBT_THEMES is "on", or anything else, which is off. On live it is on, from wrangler.jsonc.
 *   off   every picker, page and plan line is as it was, and nobody can save a new theme.
 *   on    everyone is offered the new eight, and an account from before THEMES_FROM keeps the earlier looks beside
 *         them. A new account's page starts on the new Exhbt.
 * Neither changes what a stored choice draws (themeFor in lib/every-theme.ts), so switching off breaks no page.
 */

/**
 * The day the new themes started for everyone (from midnight, UTC). An account made on or after it is a new account, and is
 * offered the new eight only. Don't move it: a later day would give accounts made since the earlier looks as well.
 */
export const THEMES_FROM: string = "2026-12-24";

/**
 * Development only: stands in for EXHBT_THEMES and THEMES_FROM, for one browser (app/dev/themes), so each browser test
 * has its own setting. "on", "off", or "on 2020-01-01" to give the day as well. Never read in production.
 */
export const THEMES_COOKIE = "exhbt-themes";

/** What decides, all of it. */
export type ThemesFacts = {
  /** The runtime variable EXHBT_THEMES as it is set, if it is. */
  variable: string | undefined;
  /** THEMES_FROM. */
  from: string;
  /** process.env.NODE_ENV is "production". */
  production: boolean;
  /** The development cookie (THEMES_COOKIE), if the browser sent one. */
  devCookie?: string;
};

/** Whether the new themes are on, and the day they started ("" for no day yet). */
export type ThemesNow = { on: boolean; from: string };

export function themesNow({ variable, from, production, devCookie }: ThemesFacts): ThemesNow {
  const [said, day] = !production && devCookie ? devCookie.split(" ") : [variable, from];
  return { on: said === "on", from: day ?? from };
}

/** Whether an account was made on or after the day. With no day, or no date for the account, it is an existing one. */
export function isNewAccount(createdAt: string | null, from: string): boolean {
  return Boolean(from && createdAt) && Date.parse(createdAt!) >= Date.parse(from);
}

/** The sets a person can choose from, in the order a picker shows them. */
export function setsOffered({ on, from }: ThemesNow, createdAt: string | null): readonly ThemeSet[] {
  if (!on) return ["earlier"];
  return isNewAccount(createdAt, from) ? ["new"] : ["new", "earlier"];
}
