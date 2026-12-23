import "server-only";
import { cookies } from "next/headers";
import { portfolioKindForEveryone } from "./portfolio-kind-server";
import { isPhase2Enabled } from "./site";
import { START_COOKIE, startSwitchFor, type StartSwitch } from "./start-switch";

/**
 * The start's switch on this request (lib/start-switch.ts). EXHBT_START is read each time, so changing it in the
 * Cloudflare dashboard needs no build; it is not in wrangler.jsonc, whose vars are reset on every deploy.
 */
export async function startSwitch(): Promise<StartSwitch> {
  const production = process.env.NODE_ENV === "production";
  return startSwitchFor({
    variable: process.env.EXHBT_START,
    production,
    phase2: isPhase2Enabled(),
    devCookie: production ? undefined : (await cookies()).get(START_COOKIE)?.value,
  });
}

/** Whether /build works: the switch is "quiet" or "on". */
export async function startOpen(): Promise<boolean> {
  return (await startSwitch()) !== "off";
}

/**
 * Whether the site's own buttons lead to /build: the switch is "on", and everyone has the one-page editor, which is
 * where the start ends.
 */
export async function startWaysIn(): Promise<boolean> {
  return (await startSwitch()) === "on" && (await portfolioKindForEveryone()) === "page";
}
