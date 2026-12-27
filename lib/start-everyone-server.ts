import "server-only";
import { cookies } from "next/headers";
import { portfolioKindForEveryone } from "./portfolio-kind-server";
import { isPhase2Enabled } from "./site";
import { START_COOKIE, startSwitchFor, type StartFacts, type StartSwitch } from "./start-switch";

/**
 * What the start's switch (lib/start-switch.ts) goes by for everyone. EXHBT_START is read each time, so changing it in the
 * Cloudflare dashboard needs no build. That lasts until the next deploy, which sets it to what wrangler.jsonc says.
 */
export async function startFacts(): Promise<StartFacts> {
  const production = process.env.NODE_ENV === "production";
  return {
    variable: process.env.EXHBT_START,
    production,
    phase2: isPhase2Enabled(),
    devCookie: production ? undefined : (await cookies()).get(START_COOKIE)?.value,
  };
}

/**
 * Where the switch stands for everyone. Public pages ask this: on the live site it reads nothing of the request, because
 * strangers get finished copies of those pages (decision 0064). Whether /build works in this browser is startOpen, in
 * lib/start-switch-server.ts.
 */
export async function startForEveryone(): Promise<StartSwitch> {
  return startSwitchFor(await startFacts());
}

/**
 * Whether Home and Pricing say that Free reserves an address: once the switch is "on". While it is "quiet" the rule already
 * holds for whoever finds /build, and those pages stay as they are (e2e/start-switch.spec.ts).
 */
export async function saysReserved(): Promise<boolean> {
  return (await startForEveryone()) === "on";
}

/**
 * Whether the site's own buttons lead to /build: the switch is "on", and everyone has the one-page editor, which is
 * where the start ends.
 */
export async function startWaysIn(): Promise<boolean> {
  return (await startForEveryone()) === "on" && (await portfolioKindForEveryone()) === "page";
}
