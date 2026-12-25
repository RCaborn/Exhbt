import "server-only";
import { cookies } from "next/headers";
import { graphsOn } from "./graphs-switch";
import { HOME_COOKIE, homeSwitchFor, type HomeFacts, type HomeSwitch } from "./home-switch";
import { PLANETS_COOKIE, planetsOn } from "./planets-switch";
import { isPhase2Enabled } from "./site";

/**
 * What the switch for the new Home (lib/home-switch.ts) goes by for everyone. EXHBT_HOME is read each time, so changing it
 * in the Cloudflare dashboard needs no build. That lasts until the next deploy, which sets it to what wrangler.jsonc says.
 */
export async function homeFacts(): Promise<HomeFacts> {
  const production = process.env.NODE_ENV === "production";
  return {
    variable: process.env.EXHBT_HOME,
    production,
    phase2: isPhase2Enabled(),
    devCookie: production ? undefined : (await cookies()).get(HOME_COOKIE)?.value,
  };
}

/** Where the switch stands for everyone. /api/health and /admin/try ask this. The public pages ask nothing: the middleware sends each its own. */
export async function homeForEveryone(): Promise<HomeSwitch> {
  return homeSwitchFor(await homeFacts());
}

/** Whether everyone gets Home's first screen of planets (EXHBT_PLANETS, decision 0060). /api/health and /admin/try ask this. */
export async function planetsForEveryone(): Promise<boolean> {
  const { production, phase2 } = await homeFacts();
  return planetsOn({
    variable: process.env.EXHBT_PLANETS,
    production,
    phase2,
    home: (await homeForEveryone()) === "on",
    graphs: graphsOn(),
    devCookie: production ? undefined : (await cookies()).get(PLANETS_COOKIE)?.value,
  });
}
