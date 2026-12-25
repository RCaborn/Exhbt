import type { TileProject } from "@/components/portfolio/tiles/tile-ctx";
import type { Plan } from "@/lib/entitlements";
import type { Left } from "@/lib/exhbt/numbers";
import type { CustomiseState } from "@/lib/portfolio-customise";
import type { HomeProject } from "@/lib/portfolio-home";
import type { ProfileDraft } from "@/lib/portfolio-profile";
import type { PortfolioTheme } from "@/lib/portfolio-themes";

/** The builder's steps, in order (decision 0016). `?step=` holds the id. */
export const STEPS = [
  { id: "you", label: "You" },
  { id: "look", label: "Your look" },
  { id: "projects", label: "Your projects" },
  { id: "publish", label: "Publish" },
] as const;
export type Step = (typeof STEPS)[number]["id"];

export const isStep = (s: unknown): s is Step => STEPS.some((x) => x.id === s);

/** Everything the builder autosaves, in one object. */
export type BuilderState = { profile: ProfileDraft; arrangement: CustomiseState };

/**
 * One of the person's exhbts as a tile on their page. `left` is what an AI draft still has to have checked (thingsLeft,
 * decision 0048): null once it is published, and for work written by hand or drafted before then. `tile` is what a wall of
 * tiles draws besides `home` (decision 0050), sent to the one-page editor where there can be one. `published` is what they
 * did; `live` is that and a plan that opens it, so on Free a project can be published and not live.
 */
export type BuilderProject = { id: string; title: string; home: HomeProject; published: boolean; live: boolean; left: Left | null; tile?: Omit<TileProject, "project"> };

/** Why a look is locked for this person, and which plan opens it (from canUseTheme on the server). */
export type ThemeLock = { reason: string; upgradeTo?: Plan; planName: string };

export type BuilderPlan = {
  name: string;
  isPublic: boolean;
  publishNote: { reason: string; upgradeTo?: Plan } | null;
  extraTiles: boolean;
  extraTilesReason: string | null;
  heldTiles: boolean;
  uploadMb: number;
};

/** Said over a list that doesn't hold the look they are on, in both builders. */
export const onUnlisted = (t: Pick<PortfolioTheme, "name">) => `Your exhbt is on ${t.name}. It isn't in this list now, so if you change, you can't come back to it.`;
