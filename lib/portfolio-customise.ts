import { z } from "zod/v4";
import { AimSchema } from "./aim";
import type { Plan } from "./entitlements";
import { HangSchema, HeaderBitsSchema, RefreshSchema, SECTION_KEYS, TILE_KINDS, TilesSchema, type HeaderBits, type SectionKey, type Tiles } from "./portfolio-layout";
import type { RefreshNote } from "./refresh-note";
import type { Hang } from "./tiles/hang";

/**
 * What the portfolio builder's arrangement (app/(app)/portfolio, the Projects and Look steps) sends to be saved, and what the
 * server sends back. Pure, so the page, the action and the tests share one definition
 * (docs/decisions/0014). The server re-checks everything in the action; the client uses the same
 * schema to say what is wrong before it sends.
 */

/** The whole arrangement, as the page holds it. */
export type CustomiseState = {
  /** The person's exhbts in their order (hidden and featured ones keep their place). */
  order: string[];
  /** The home page's sections below the hero, top to bottom (decision 0016). */
  sections: SectionKey[];
  /** Exhbts left off the glance page. */
  hidden: string[];
  /** The wide first tile, or null. */
  featured: string | null;
  /** The look the person has chosen and saved. */
  themeId: string;
  header: HeaderBits;
  /** The words the sections show (About me, Experience, a quote). */
  tiles: Tiles;
  /** The job or industry they told us here, "" for none (lib/aim.ts). Only they see it. Missing from a tab opened before it existed: the save then keeps the stored one. */
  aim?: string;
  /**
   * Each project's size and what its tile shows (decision 0050). Null: they have none, and the page is drawn as it was
   * before tiles. Missing, from a tab opened before it existed or while tiles aren't offered: the save keeps the stored one.
   */
  hang?: Hang | null;
  /**
   * What they last answered when they were offered a refresh, and the way back (lib/refresh-note.ts, decision 0055), its
   * looks as they are drawn on their plan. Null: nothing yet. Missing, from a tab opened before it existed or while the
   * switch is off: the save keeps the stored one.
   */
  refresh?: RefreshNote | null;
};

/** The most keys an order can hold: every exhbt a plan allows and every extra tile, with room to spare. */
const MAX_KEYS = 40;
const Key = z.string().min(1).max(64);

export const CustomiseSchema = z.object({
  sections: z.array(z.enum(SECTION_KEYS)).max(SECTION_KEYS.length),
  hidden: z.array(Key).max(MAX_KEYS),
  header: HeaderBitsSchema,
  tiles: TilesSchema,
  aim: AimSchema.optional(),
  /*
   * Each of these is sent when this window has changed it (lib/portfolio-changes.ts), and left out it stays as it is
   * stored. A window opened before that rule sends the first three with every save.
   */
  order: z.array(Key).max(MAX_KEYS).optional(),
  featured: Key.nullable().optional(),
  themeId: z.string().max(40).optional(),
  hang: HangSchema.nullable().optional(),
  refresh: RefreshSchema.optional(),
  /** This save goes back from a refresh (decision 0055): `themeId` is the look it came from, as their plan draws it. */
  back: z.literal(true).optional(),
  /** The refresh and the sizes this window's new look goes on top of, where it isn't changing them. Each counts only where none is stored any more, and the order only where that refresh takes a star off. */
  worn: z.object({ order: z.array(Key).max(MAX_KEYS), refresh: RefreshSchema.optional(), hang: HangSchema.optional() }).optional(),
});

export type SaveResult = { ok: true; savedAt: string } | { ok: false; error: string; upgradeTo?: Plan };

/** Largest request the action reads, in characters of JSON. A full set of tiles is well under 3 000. */
export const MAX_REQUEST_CHARS = 20_000;

/** A problem in one field of one tile, for the tile's editor: "quote.text" and what to say. */
export type TileProblems = Record<string, string>;

/** Checks each tile on its own. `problems` is keyed "kind.field" ("education.lines" for a list); `clean` has the tiles that passed, normalised. */
export function checkTiles(tiles: Tiles, present: readonly string[]): { problems: TileProblems; clean: Tiles } {
  const problems: TileProblems = {};
  const clean: Tiles = {};
  for (const kind of TILE_KINDS) {
    if (!present.includes(kind)) continue;
    const one = TilesSchema.safeParse({ [kind]: tiles[kind] });
    if (one.success) {
      if (one.data[kind]) (clean as Record<string, unknown>)[kind] = one.data[kind];
      continue;
    }
    for (const issue of one.error.issues) {
      const field = issue.path.slice(1).find((p) => typeof p === "string") ?? "";
      const key = `${kind}.${String(field)}`;
      problems[key] ??= issue.message;
    }
  }
  return { problems, clean };
}
