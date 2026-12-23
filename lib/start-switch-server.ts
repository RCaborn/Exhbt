import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { startFacts } from "./start-everyone-server";
import { startSwitchFor } from "./start-switch";
import { startPassGood, TRY_START_COOKIE } from "./try-first";

/**
 * Whether /build works in this browser: the start's switch is "quiet" or "on" for everyone, or an admin's pass is good
 * here (lib/try-first.ts, decision 0054). It reads the request, so no public page may ask it: they ask
 * lib/start-everyone-server.ts (e2e/try-first-rules.spec.ts).
 */
export const startOpen = cache(async (): Promise<boolean> => {
  const pass = await startPassGood((await cookies()).get(TRY_START_COOKIE)?.value);
  return startSwitchFor({ ...(await startFacts()), pass }) !== "off";
});
