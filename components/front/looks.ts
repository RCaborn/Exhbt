import "server-only";
import { THEMES_IN } from "@/lib/every-theme";
import { foundersPreview } from "@/lib/front/preview";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import type { ThemesNow } from "@/lib/themes-switch";
import { themesSwitch } from "@/lib/themes-switch-server";

/** Where the new themes stand on these pages: on once everyone has them, and in the founders' preview. */
export async function frontThemes(): Promise<ThemesNow> {
  const now = await themesSwitch();
  return foundersPreview() ? { ...now, on: true } : now;
}

/** The eight looks everyone can choose from now, for the pictures on Pricing and For universities. An earlier look is in its first colour. */
export async function eightLooks(): Promise<readonly PortfolioTheme[]> {
  const all = THEMES_IN[(await frontThemes()).on ? "new" : "earlier"];
  return all.filter((t, i) => all.findIndex((o) => o.look === t.look) === i);
}

/** The look an address of the example asks for (?look=plate). One nobody is offered now, or none, is the first. */
export const chosenLook = (looks: readonly PortfolioTheme[], look: unknown): PortfolioTheme => looks.find((t) => t.id === look) ?? looks[0]!;

/** One look for each plan: the one everyone has, Premium's first and Max's Night. */
export async function planLooks(): Promise<Record<"free" | "premium" | "max", PortfolioTheme>> {
  const looks = await eightLooks();
  return { free: looks[0], premium: looks[1], max: looks.find((t) => t.name === "Night")! };
}
