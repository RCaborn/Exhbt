import type { Page } from "@playwright/test";
import { FOLDER_COOKIE } from "../lib/folder/switch";
import { HOME_COOKIE } from "../lib/home-switch";
import { START_COOKIE } from "../lib/start-switch";
import { THEMES_COOKIE } from "../lib/themes-switch";

/*
 * The site as it was before 24 December 2026, in one browser: the seven parts that went on for everyone that day are off
 * (decision 0054). The tests' server has them on, as the live site has (playwright.config.ts), so a test of a page or a rule
 * they replaced says so with one of these two. It goes when the page it tests does.
 */

const OFF = [HOME_COOKIE, START_COOKIE, THEMES_COOKIE, FOLDER_COOKIE, "exhbt-dev-pages" /* PAGES_COOKIE, in a file only the server may read */].map((name) => ({
  name,
  value: "off",
  domain: "localhost",
  path: "/",
  expires: -1,
  httpOnly: false,
  secure: false,
  sameSite: "Lax" as const,
}));

/** For a whole file or describe: `test.use({ storageState: AS_IT_WAS })`. Every page, new context and request in it starts so. */
export const AS_IT_WAS = { cookies: OFF, origins: [] };
/** For one test, before it opens anything. */
export const asItWas = (page: Page) => page.context().addCookies(OFF);
