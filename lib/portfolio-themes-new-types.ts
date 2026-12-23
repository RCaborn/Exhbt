import type { FontKey, Palette, PortfolioTheme } from "./portfolio-themes";
import type { ThemeVar } from "./theme-vars";

/** The ids of the eight new themes (decision 0047). Three share a name with an earlier look, so theirs end in 2. */
export type NewThemeId = "exhbt2" | "plate" | "field" | "drawing" | "night2" | "ledger2" | "logbook" | "gallery";

/** A face for one kind of words on a graph. `size` is in pixels. */
export type WordFace = { face: FontKey; weight: number; size: number; italic?: true };

/** What changes in a theme somewhere else: on paper, or for a reader who asks for more contrast. */
export type Redress = { palette?: Partial<Palette>; vars?: Partial<Record<ThemeVar, string>> };

/** What a new theme has that an earlier look doesn't. */
export type NewThemeParts = {
  words: {
    /** The figures along an axis. */
    axis: WordFace;
    /** Notes on a graph. */
    note: WordFace;
    /** The names of areas on a graph. */
    area: WordFace;
    /** The second voice: Plate's italic; the body face in the rest. */
    second: FontKey;
    /** How wide the notes run against Inter at the same size, so a graph can place words before it can measure them. */
    noteWidth: number;
  };
  /** Every variable of lib/theme-vars.ts that isn't a face. */
  vars: Readonly<Record<ThemeVar, string>>;
  paper: Redress;
  contrast?: Redress;
};

/** One theme as lib/portfolio-themes-new.ts holds it. */
export type NewThemeEntry = Pick<PortfolioTheme, "name" | "plan" | "blurb" | "suits" | "palette" | "shape" | "type" | "treatment"> & { id: NewThemeId } & NewThemeParts;
