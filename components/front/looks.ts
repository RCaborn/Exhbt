import "server-only";
import { THEMES_IN } from "@/lib/every-theme";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { themesSwitch } from "@/lib/themes-switch-server";

/** The eight looks everyone can choose from now, for the pictures on Pricing and For universities. An earlier look is in its first colour. */
export async function eightLooks(): Promise<readonly PortfolioTheme[]> {
  const all = THEMES_IN[(await themesSwitch()).on ? "new" : "earlier"];
  return all.filter((t, i) => all.findIndex((o) => o.look === t.look) === i);
}

/** One look for each plan: the one everyone has, Premium's first and Max's Night. */
export async function planLooks(): Promise<Record<"free" | "premium" | "max", PortfolioTheme>> {
  const looks = await eightLooks();
  return { free: looks[0], premium: looks[1], max: looks.find((t) => t.name === "Night")! };
}
