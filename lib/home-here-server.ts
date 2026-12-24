import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { homeSwitchFor } from "./home-switch";
import { homeFacts } from "./home-switch-server";
import { passGood, TRY_HOME_COOKIE } from "./try-first";

/**
 * Whether this browser gets the new pages: the switch is on for everyone, or an admin's pass is good here (decision 0054).
 * Log in and Sign up ask it for their frame. It reads the request, so no public page may (e2e/try-first-rules.spec.ts).
 */
export const homeHere = cache(async (): Promise<boolean> => {
  const pass = await passGood("home", (await cookies()).get(TRY_HOME_COOKIE)?.value);
  return homeSwitchFor({ ...(await homeFacts()), pass }) === "on";
});
