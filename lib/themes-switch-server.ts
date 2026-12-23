import "server-only";
import { cookies } from "next/headers";
import { THEMES_COOKIE, THEMES_FROM, themesNow, type ThemesNow } from "./themes-switch";

/*
 * The request's side of the themes switch: what lib/themes-switch.ts decides from. EXHBT_THEMES is read on each request,
 * so changing it in the Cloudflare dashboard takes effect without a build (as EXHBT_PORTFOLIO, lib/portfolio-kind-server.ts).
 *
 * There are two readers:
 *   themesSwitch (here)                            what everyone gets. Home, the plan lists and /api/health ask this one.
 *   themesHere (lib/themes-here-server.ts)         the same, and on for an admin trying the themes. The signed-in pages
 *                                                  ask that one, and no public page may.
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
