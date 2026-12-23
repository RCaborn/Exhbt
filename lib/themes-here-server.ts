import "server-only";
import type { ThemeSet } from "./portfolio-themes";
import { putOnNew, startsOnNewWhen } from "./start-page";
import { getStore } from "./store";
import { setsOffered, type ThemesNow } from "./themes-switch";
import { themesSwitch } from "./themes-switch-server";
import { tryingOut } from "./try-first-server";

/** What the person asking gets: what everyone gets, and on for an admin trying the themes in this browser (decision 0054). */
export async function themesHere(): Promise<ThemesNow> {
  const now = await themesSwitch();
  return now.on || !(await tryingOut("themes")) ? now : { ...now, on: true };
}

/** The sets this person can choose from. `createdAt` is the account's (OwnPortfolioProfile). */
export async function themesOffered(createdAt: string | null): Promise<readonly ThemeSet[]> {
  return setsOffered(await themesHere(), createdAt);
}

/** Whether a page starts on the new Exhbt: the switch on, a new account, no look stored and nothing made yet. */
export async function startsOnNew(p: { createdAt: string | null; themeId: string | null }, made: number): Promise<boolean> {
  return startsOnNewWhen(await themesHere(), p, made);
}

/**
 * Puts a new account's page on the new Exhbt when the person makes it: takes their address, or starts their first
 * project. Every place that makes a project for someone calls this just before. It is stored here, by something they
 * pressed: never a default in the database, and never on a page view. It never stops what they pressed (lib/start-page.ts).
 */
export async function startPageOnNew(userId: string): Promise<void> {
  await putOnNew(getStore(), userId, await themesHere());
}
