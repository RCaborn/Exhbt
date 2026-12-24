import { planFeatures } from "@/lib/entitlements";
import { portfolioHost } from "@/lib/hosts";
import { startForEveryone } from "@/lib/start-everyone-server";
import { themesSwitch } from "@/lib/themes-switch-server";

/**
 * A plan's checklist for the marketing pages (home and pricing), so both say the same thing.
 * The lines come from `planFeatures()`; the only change is the address placeholder, which reads
 * as a real address ("you.exhbt.co.uk") in the checklist, so it's spelled out here. Max's line about looks follows the
 * themes switch and Free's about its address the start's, both read on each request, so a page that shows these is drawn per request.
 */
export async function marketingFeatures(plan: "free" | "premium" | "max"): Promise<string[]> {
  const [themes, start] = await Promise.all([themesSwitch(), startForEveryone()]);
  return planFeatures(plan, { newThemes: themes.on, reserves: start !== "off" }).map((line) => line.replace(portfolioHost("you"), `your address (${portfolioHost("name")})`));
}
