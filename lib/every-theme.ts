import type { Plan } from "./entitlements";
import { DEFAULT_THEME, NEW_DEFAULT_ID, PORTFOLIO_THEMES, themeAllowedOn, themeAmong, type PortfolioTheme, type ThemeSet } from "./portfolio-themes";
import { NEW_THEME_ENTRIES } from "./portfolio-themes-new";

/*
 * Every look there is, both sets (decision 0047), and what a stored choice shows. For the server, the tests and the lab.
 *
 * It carries the new themes' data, which is large, so nothing a visitor or an editor downloads may import it: a page with
 * the switch off would grow by all eight. Browser code is given the themes it may draw by the server and looks an id up
 * with `themeAmong` (lib/portfolio-themes.ts). e2e/themes-weight.spec.ts holds that.
 */

const WHITE = "#ffffff";

/** The eight new themes (decision 0047), in the order a picker shows them. */
export const NEW_THEMES: readonly PortfolioTheme[] = NEW_THEME_ENTRIES.map(({ words, vars, paper, contrast, ...t }) => {
  const p = t.palette;
  // The theme in brief: its ground, or its band where the ground is white and would say nothing.
  const sig = p.ground === WHITE ? { bg: p.band, text: p.bandInk, soft: p.bandSoft, accent: p.bandAccent } : { bg: p.ground, text: p.heading, soft: p.soft, accent: p.link };
  // Every one has a round picture (Rory, 22 Dec 2026).
  return { ...t, look: t.id, set: "new", photo: "round", ...sig, edge: p.line, initials: { bg: p.avatar, text: p.avatarInk }, face: t.type.display, parts: { words, vars, paper, contrast } };
});

/** The new theme everyone has: a new account's page starts on it, and it stands in for one a plan no longer has. */
export const NEW_DEFAULT_THEME: PortfolioTheme = NEW_THEMES.find((t) => t.id === NEW_DEFAULT_ID)!;

/** What each set lists. */
export const THEMES_IN: Readonly<Record<ThemeSet, readonly PortfolioTheme[]>> = { new: NEW_THEMES, earlier: PORTFOLIO_THEMES };

/**
 * The look a portfolio shows: the one the person chose if their plan has it, else the one everyone has from the same
 * set (new Exhbt for a new theme, today's Exhbt for an earlier look). Nothing chosen is today's Exhbt.
 * The stored choice is never changed here, so a person who upgrades again gets their look back. It doesn't ask the
 * switch: a page with a new theme stored keeps drawing it with the switch off.
 */
export function themeFor(profile: { themeId?: string | null }, plan: Plan): PortfolioTheme {
  const chosen = themeById(profile.themeId);
  if (!chosen) return DEFAULT_THEME;
  if (themeAllowedOn(plan, chosen)) return chosen;
  return chosen.set === "new" ? NEW_DEFAULT_THEME : DEFAULT_THEME;
}

/** How many looks of a set a plan has. */
export function themeAllowance(plan: Plan, set: ThemeSet = "earlier"): number {
  return THEMES_IN[set].filter((t) => themeAllowedOn(plan, t)).length;
}

/** A stored id as a look, of either set. */
export const themeById = (id: string | null | undefined): PortfolioTheme | undefined => themeAmong(NEW_THEMES, id);
