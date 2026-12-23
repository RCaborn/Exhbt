import { planFeatures } from "@/lib/entitlements";
import { portfolioHost } from "@/lib/hosts";
import { themesSwitch } from "@/lib/themes-switch-server";

/**
 * A plan's checklist for the marketing pages (home and pricing), so both say the same thing.
 * The lines come from `planFeatures()`; the only change is the address placeholder, which reads
 * as a real address ("you.exhbt.co.uk") in the checklist, so it's spelled out here. Max's line about looks follows the
 * themes switch, which is read on each request, so a page that shows these is drawn per request.
 */
export async function marketingFeatures(plan: "free" | "premium" | "max"): Promise<string[]> {
  return planFeatures(plan, { newThemes: (await themesSwitch()).on }).map((line) => line.replace(portfolioHost("you"), `your address (${portfolioHost("name")})`));
}
