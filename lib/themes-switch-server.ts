import "server-only";
import { cookies } from "next/headers";
import { NEW_DEFAULT_THEME, type ThemeSet } from "./portfolio-themes";
import { getStore } from "./store";
import { isNewAccount, setsOffered, THEMES_COOKIE, THEMES_FROM, themesNow, type ThemesNow } from "./themes-switch";

/*
 * The request's side of the themes switch: what lib/themes-switch.ts decides from. EXHBT_THEMES is read on each request,
 * so changing it in the Cloudflare dashboard takes effect without a build (as EXHBT_PORTFOLIO, lib/portfolio-kind-server.ts).
 */
export async function themesSwitch(): Promise<ThemesNow> {
  const production = process.env.NODE_ENV === "production";
  return themesNow({
    variable: process.env.EXHBT_THEMES,
    from: THEMES_FROM,
    production,
    devCookie: production ? undefined : (await cookies()).get(THEMES_COOKIE)?.value,
  });
}

/** The sets this person can choose from. `createdAt` is the account's (OwnPortfolioProfile). */
export async function themesOffered(createdAt: string | null): Promise<readonly ThemeSet[]> {
  return setsOffered(await themesSwitch(), createdAt);
}

/** Whether a page starts on the new Exhbt: the switch on, a new account, no look stored and nothing made yet. */
export async function startsOnNew(p: { createdAt: string | null; themeId: string | null }, made: number): Promise<boolean> {
  if (p.themeId || made > 0) return false;
  const now = await themesSwitch();
  return now.on && isNewAccount(p.createdAt, now.from);
}

/**
 * Puts a new account's page on the new Exhbt when the person makes it: takes their address, or starts their first
 * project. Every place that makes a project for someone calls this just before. It is stored here, by something they
 * pressed: never a default in the database, and never on a page view.
 */
export async function startPageOnNew(userId: string): Promise<void> {
  if (!(await themesSwitch()).on) return;
  const store = getStore();
  const [profile, made] = await Promise.all([store.getOwnPortfolioProfile(userId), store.listExhbts(userId)]);
  if (await startsOnNew(profile, made.length)) await store.updatePortfolioProfile(userId, { themeId: NEW_DEFAULT_THEME.id });
}
