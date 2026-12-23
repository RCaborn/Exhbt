import { NEW_DEFAULT_THEME } from "./every-theme";
import { isNewAccount, type ThemesNow } from "./themes-switch";

/*
 * A new account's page starts on the new Exhbt (decision 0047). The rule and the write, with the switch and the store
 * passed in, so the tests run them exactly as they ship (e2e/themes-new.spec.ts). The request's side is
 * lib/themes-switch-server.ts.
 */

/** Whether a page starts on the new Exhbt: the switch on, a new account, no look stored and nothing made yet. */
export function startsOnNewWhen(now: ThemesNow, p: { createdAt: string | null; themeId: string | null }, made: number): boolean {
  return now.on && !p.themeId && made === 0 && isNewAccount(p.createdAt, now.from);
}

/** What it needs of the store (lib/store.ts). */
type PageStore = {
  getOwnPortfolioProfile(userId: string): Promise<{ createdAt: string | null; themeId: string | null }>;
  listExhbts(userId: string): Promise<readonly unknown[]>;
  updatePortfolioProfile(userId: string, patch: { themeId: string }): Promise<unknown>;
};

/**
 * Stores the new Exhbt for a page that starts on it, and never throws. It runs just before someone's first project is
 * made, and a look is no reason to lose the project: if the store can't be read or written, the project is still made
 * and the page starts on today's Exhbt, which they can change under Look.
 */
export async function putOnNew(store: PageStore, userId: string, now: ThemesNow): Promise<void> {
  if (!now.on) return;
  try {
    const [profile, made] = await Promise.all([store.getOwnPortfolioProfile(userId), store.listExhbts(userId)]);
    if (startsOnNewWhen(now, profile, made.length)) await store.updatePortfolioProfile(userId, { themeId: NEW_DEFAULT_THEME.id });
  } catch (e) {
    console.error("themes: could not start this page on the new Exhbt, so it starts on today's:", (e as Error)?.message ?? String(e));
  }
}
