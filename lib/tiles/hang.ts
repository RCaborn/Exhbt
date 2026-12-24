/**
 * How a person hung their projects on their page (decision 0050): each tile's size, and what it shows. Stored as
 * `hang` in `profiles.portfolio_layout`, beside the rest of the arrangement (lib/portfolio-layout.ts). The order
 * stays in `exhbts.position`. Pure, so the stores, the editor, the public page and the tests read one definition.
 *
 *   { "size": { "<project id>": 3 }, "shows": { "<project id>": "number" } }
 *
 * A page with no `hang` is drawn as it was before tiles. An empty one, `{ size: {}, shows: {} }`, is a wall whose
 * tiles are all Medium and show what they have.
 */

export const TILE_SIZES = [1, 2, 3, 4] as const;
/** 1 Small, 2 Medium, 3 Large, 4 Full. */
export type TileSize = (typeof TILE_SIZES)[number];
export const SIZE_NAMES: Record<TileSize, string> = { 1: "Small", 2: "Medium", 3: "Large", 4: "Full" };
/** The size of a tile nobody has sized. */
export const MEDIUM: TileSize = 2;
export const isTileSize = (v: unknown): v is TileSize => (TILE_SIZES as readonly unknown[]).includes(v);

export const TILE_SHOWS = ["graph", "picture", "number", "quote", "words"] as const;
/** What a tile shows of its project. */
export type TileShows = (typeof TILE_SHOWS)[number];
export const isTileShows = (v: unknown): v is TileShows => (TILE_SHOWS as readonly unknown[]).includes(v);

export type Hang = { size: Record<string, TileSize>; shows: Record<string, TileShows> };

/** The most projects a hang holds: every one a plan allows, with room to spare. */
const MOST = 40;
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function known<T>(raw: unknown, ok: (v: unknown) => v is T): Record<string, T> {
  if (!isObject(raw)) return {};
  const out: [string, T][] = [];
  for (const [id, v] of Object.entries(raw)) {
    if (out.length === MOST) break;
    if (id.length > 0 && id.length <= 64 && ok(v)) out.push([id, v]);
  }
  return Object.fromEntries(out);
}

/**
 * Whatever is stored or sent, as a hang, or undefined when it is not one. It never throws and never refuses: a size
 * or a kind this code does not know (written by a later release) is left out on its own, and that tile is Medium.
 */
export function readHang(raw: unknown): Hang | undefined {
  return isObject(raw) ? { size: known(raw.size, isTileSize), shows: known(raw.shows, isTileShows) } : undefined;
}

/** The hang for these projects alone: a visitor's page gets no word of a hidden project or a draft. */
export function hangFor(hang: Hang, ids: Iterable<string>): Hang {
  const keep = new Set(ids);
  const only = <T>(of: Record<string, T>) => Object.fromEntries(Object.entries(of).filter(([id]) => keep.has(id)));
  return { size: only(hang.size), shows: only(hang.shows) };
}

const own = <T>(of: Record<string, T>, id: string): T | undefined => (Object.prototype.hasOwnProperty.call(of, id) ? of[id] : undefined);
export const sizeOf = (hang: Hang | undefined, id: string): TileSize => (hang && own(hang.size, id)) || MEDIUM;
/** What the person chose for a tile to show, or undefined when they have not. */
export const showsOf = (hang: Hang | undefined, id: string): TileShows | undefined => hang && own(hang.shows, id);

/**
 * The hang a save stores. One that sends none (a tab opened before there was one) keeps the stored one, as the aim
 * does; `null` takes it away, which is what Undo of the first size does; and one sent is held to `ids`, the
 * person's own projects.
 */
export const nextHang = (stored: Hang | undefined, sent: Hang | null | undefined, ids: Iterable<string>): Hang | undefined =>
  sent === undefined ? stored : sent === null ? undefined : hangFor(sent, ids);
