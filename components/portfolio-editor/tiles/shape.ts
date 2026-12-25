import type { BuilderState } from "@/app/(app)/portfolio/steps";
import type { Hang, TileShows, TileSize } from "@/lib/tiles/hang";
import { bands, canShow, capFor, deals, kindOf, phone, showing, sizesOf } from "@/lib/tiles/lay";
import type { JobDraft } from "../runtime";
import { fullOrder } from "../sections/arrange";
import { inPlace } from "./trying";

/*
 * Shaping a wall of tiles by hand (decision 0050), with no React and no page in it, so its rules can be checked
 * in-process (e2e/tiles-shape.spec.ts). Everything here answers with a new wall, or the same one when nothing changes, so
 * a press that does nothing leaves no Undo step. A size, a place or a view a student chose is only ever changed by the
 * thing they press: a tile that makes room changes its shape, never its size.
 */

/** A wall as it is shaped: the projects on it in order, the sizes given and the views chosen. */
export type Shaped = { order: readonly string[]; size: Readonly<Record<string, TileSize>>; shows: Readonly<Record<string, TileShows>> };
/** What a wall knows of its projects: what each has to show, how many steps it tells, and whether it is a page for a job, where place decides a size until the student does. */
export type Known = { has(id: string): readonly TileShows[]; steps?(id: string): number; job: boolean };
/** The largest a project can be. */
export const capOf = (k: Known, id: string): TileSize => capFor(k.has(id), k.steps?.(id));

const own = <T>(of: Readonly<Record<string, T>>, id: string): T | undefined => (Object.prototype.hasOwnProperty.call(of, id) ? of[id] : undefined);

/** Each tile's size as it is drawn, in order. */
export const sizesNow = (w: Shaped, k: Known): TileSize[] => sizesOf(w.order, w.size, k.job, (id) => capOf(k, id));
export const sizeNow = (w: Shaped, k: Known, id: string): TileSize => sizesNow(w, k)[w.order.indexOf(id)] ?? 2;
export const showsNow = (w: Shaped, k: Known, id: string, z: TileSize = sizeNow(w, k, id)): TileShows => showing(k.has(id), z, own(w.shows, id));

/** The size stands, or why it can't be: it is that already, it is past an end, or the project has only words. */
export type Sizing = "small" | "large" | "words" | "same" | "ok";
export function sizing(w: Shaped, k: Known, id: string, z: number): Sizing {
  if (z < 1) return "small";
  if (z > 4) return "large";
  if (z > capOf(k, id)) return "words";
  return z === sizeNow(w, k, id) ? "same" : "ok";
}
export const resized = (w: Shaped, k: Known, id: string, z: number): Shaped => (sizing(w, k, id, z) === "ok" ? { ...w, size: { ...w.size, [id]: z as TileSize } } : w);

/** The order with one tile at `to`. */
export function movedTo(w: Shaped, id: string, to: number): Shaped {
  const from = w.order.indexOf(id);
  if (from < 0 || to < 0 || to >= w.order.length || to === from) return w;
  const order = w.order.filter((k) => k !== id);
  order.splice(to, 0, id);
  return { ...w, order };
}

/** What this tile would show next, or null when it has one thing at this size. */
export function nextView(w: Shaped, k: Known, id: string): TileShows | null {
  const z = sizeNow(w, k, id);
  const can = canShow(k.has(id), z);
  return can.length < 2 ? null : can[(can.indexOf(showsNow(w, k, id, z)) + 1) % can.length]!;
}
export const viewing = (w: Shaped, id: string, see: TileShows): Shaped => (own(w.shows, id) === see ? w : { ...w, shows: { ...w.shows, [id]: see } });

/** The arrangements that suit these projects in this order, best first. */
const dealt = (w: Shaped, k: Known): TileSize[][] => deals(w.order.map((id) => kindOf(k.has(id), own(w.shows, id), k.steps?.(id))));
const withSizes = (w: Shaped, sizes: readonly TileSize[]): Shaped => ({ ...w, size: { ...w.size, ...Object.fromEntries(w.order.map((id, i) => [id, sizes[i]!])) } });

/**
 * Rehang: the next set of sizes that suits these projects, the order and what each shows left as they are. It goes round
 * the sets it knows, so pressing on comes back to where it began. The same wall when there is no other.
 */
export function rehung(w: Shaped, k: Known): Shaped {
  const all = dealt(w, k);
  const now = sizesNow(w, k).join();
  const at = all.findIndex((s) => s.join() === now);
  const next = all[(at + 1) % Math.max(1, all.length)];
  return !next || next.join() === now ? w : withSizes(w, next);
}

/** The first arrangement of a page that has none: the starred project first, and every size written down, so nothing decides them again. */
export function firstWall(order: readonly string[], k: Known, starred: string | null): Shaped {
  const w: Shaped = { order: starred && order.includes(starred) ? [starred, ...order.filter((id) => id !== starred)] : [...order], size: {}, shows: {} };
  const best = dealt(w, k)[0];
  return best ? withSizes(w, best) : w;
}

/** Each tile's shape, "8x4", by its project. */
export function shapesOf(w: Shaped, k: Known, wide: boolean): Map<string, string> {
  const lay = (wide ? bands : phone)(sizesNow(w, k));
  return new Map(w.order.map((id, i) => [id, `${lay[i]!.w}x${lay[i]!.h}`]));
}
/** The tiles besides `id` whose shape is not what it was. */
export function reshaped(before: Shaped, after: Shaped, k: Known, wide: boolean, id?: string): number {
  const was = shapesOf(before, k, wide);
  return [...shapesOf(after, k, wide)].filter(([q, s]) => q !== id && was.get(q) !== s).length;
}

/* ---------- where it is kept: the person's page, and a page for a job ---------- */

const kept = <T extends string | number>(of: Readonly<Record<string, T>>): Record<string, T> => Object.fromEntries(Object.entries(of).filter(([, v]) => v !== undefined));

/** The person's page with this wall on it. `known` is every project it arranges. The first time, the star goes: the wall's own order says which project comes first. */
export function pageWith(s: BuilderState, known: readonly string[], w: Shaped): BuilderState {
  const a = s.arrangement;
  const before = fullOrder(a.order, known);
  const next = inPlace(before, w.order);
  const order = next.join() === before.join() ? a.order : next;
  const hang: Hang = { size: kept(w.size), shows: kept(w.shows) };
  const first = !a.hang;
  if (!first && order === a.order && same(a.hang!, hang)) return s;
  return { ...s, arrangement: { ...a, order, hang, ...(first ? { featured: null } : {}) } };
}
const same = (a: Hang, b: Hang) => JSON.stringify([sorted(a.size), sorted(a.shows)]) === JSON.stringify([sorted(b.size), sorted(b.shows)]);
const sorted = (of: Record<string, unknown>) => Object.entries(of).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1));

/** A job's page with this wall on it. A pick that is not on the wall (its project is no longer live) keeps its place. */
export function draftWith(d: JobDraft, w: Shaped): JobDraft {
  const byId = new Map(d.picks.map((p) => [p.exhbtId, p]));
  const order = inPlace(d.picks.map((p) => p.exhbtId), w.order);
  const picks = order.map((id) => {
    const p = byId.get(id)!;
    const size = own(w.size, id);
    const shows = own(w.shows, id);
    if (p.size === size && p.shows === shows) return p;
    const next = { ...p, size, shows };
    if (size === undefined) delete next.size;
    if (shows === undefined) delete next.shows;
    return next;
  });
  return picks.every((p, i) => p === d.picks[i]) ? d : { ...d, picks };
}
/** The wall a draft's picks make, of the ones `on` it. */
export function wallOfDraft(d: JobDraft, on: (id: string) => boolean): Shaped {
  const picks = d.picks.filter((p) => on(p.exhbtId));
  return {
    order: picks.map((p) => p.exhbtId),
    size: Object.fromEntries(picks.flatMap((p) => (p.size ? [[p.exhbtId, p.size]] : []))),
    shows: Object.fromEntries(picks.flatMap((p) => (p.shows ? [[p.exhbtId, p.shows]] : []))),
  };
}
