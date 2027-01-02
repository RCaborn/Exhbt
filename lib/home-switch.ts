import { frontGraphs } from "@/lib/front/preview";
import { GO_PAGES } from "@/lib/landings";

/**
 * THE SWITCH for the new Home and public pages (decision 0051), and the addresses they stand at. This file is the rule and
 * nothing else: it reads no request, so the middleware can ask it and the tests run it as it ships (e2e/front-rules.spec.ts).
 *
 * The runtime variable EXHBT_HOME is "on", or anything else, which is off. On live it is on, from wrangler.jsonc.
 *   off   every public page, Log in and Sign up are as they were.
 *   on    everyone gets the new ones, at the same addresses.
 * While it is off an admin can have them in one browser, with a pass (lib/try-first.ts, decision 0054).
 */

/** Development only: stands in for EXHBT_HOME, for one browser (app/dev/home). Never read in production. */
export const HOME_COOKIE = "exhbt-home";

export type HomeSwitch = "off" | "on";
export const isHomeSwitch = (v: unknown): v is HomeSwitch => v === "off" || v === "on";

export type HomeFacts = {
  /** The runtime variable EXHBT_HOME as it is set, if it is. */
  variable: string | undefined;
  /** process.env.NODE_ENV is "production". */
  production: boolean;
  /** isPhase2Enabled(). The new pages offer an address and paid plans, so without Phase 2 they are off whatever the variable says. */
  phase2: boolean;
  /** The development cookie (HOME_COOKIE), if the browser sent one. */
  devCookie?: string;
  /** This browser holds an admin's pass to the new Home. */
  pass?: boolean;
};

export function homeSwitchFor({ variable, production, phase2, devCookie, pass }: HomeFacts): HomeSwitch {
  if (!phase2) return "off";
  const said = !production && isHomeSwitch(devCookie) ? devCookie : variable;
  return said === "on" || pass ? "on" : "off";
}

/**
 * Each public address, and the new page that stands in for it (app/(front)/new). The middleware rewrites the first to the
 * second and the address stays as it was. Nobody can type the second (isNewPath). The example's projects have one too, which
 * newPageAt adds, as it does the landing pages (lib/landings.ts), which have no page while the switch is off. Everything else
 * under these addresses is today's.
 */
export const NEW_PAGES = {
  "/": "/new",
  "/pricing": "/new/pricing",
  "/what-is-an-exhbt": "/new/what-is-an-exhbt",
  "/how-to-read-an-exhbt": "/new/how-to-read-an-exhbt",
  "/universities": "/new/universities",
  "/demo": "/new/demo",
  "/start": "/new/start",
} as const;

/** A project of the example. Which slugs there are is the page's to say: any other is its 404, as on today's page. */
const EXAMPLE_PROJECT = /^\/demo\/[a-z0-9-]+$/;

/** A project's page is one of two. The one with the graph engine's script is sent only while those graphs are on. */
export function newPageAt(pathname: string, graphs = frontGraphs()): string | undefined {
  if (Object.hasOwn(NEW_PAGES, pathname)) return NEW_PAGES[pathname as keyof typeof NEW_PAGES];
  if (GO_PAGES.some((l) => l.path === pathname)) return `/new${pathname}`;
  return EXAMPLE_PROJECT.test(pathname) ? `/new${pathname}${graphs ? "/graph" : ""}` : undefined;
}

/**
 * The ads page once the site's buttons lead to the start: a name to type, where NEW_PAGES' own asks for a job. `forRoadmap`
 * is somebody who pressed "Build your own roadmap" at the foot of a person's page, which comes here too: they are asked
 * for the job.
 */
export const adsPageAt = (page: string, startWaysIn: boolean, forRoadmap = false): string => (page === NEW_PAGES["/start"] && startWaysIn && !forRoadmap ? "/new/start/own" : page);

/** Whether an address is a new page's own, however it is spelt: it answers as an address that isn't there. */
export function isNewPath(pathname: string): boolean {
  let path = pathname;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    // Not an address Next can read either.
  }
  return /^\/+new(\/|$)/.test(path);
}
