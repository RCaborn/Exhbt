import { atom, type Atom } from "@/components/exhbt-editor/atom";
import type { JobDraft, Runtime } from "../runtime";

/*
 * The order a wall of tiles is drawn in while one is being tried in another place (decision 0050). It is only drawn:
 * nothing is saved until the hand lets go (hand.ts). Kept in a file of its own, as the page's own hooks read it (home.ts,
 * runtime.ts) and they need none of the hand's code.
 */

/** The page a wall is on: a job link's id, or null for the person's own. */
export type WallPage = string | null;
export type Trying = { page: WallPage; order: readonly string[] } | null;

const atoms = new WeakMap<Runtime, Atom<Trying>>();
export function tryingOf(rt: Runtime): Atom<Trying> {
  const a = atoms.get(rt) ?? atom<Trying>(null);
  atoms.set(rt, a);
  return a;
}

/** `drawn` in a new order, written into an order that holds more than it: a hidden project keeps its place. */
export function inPlace(all: readonly string[], drawn: readonly string[]): string[] {
  const on = new Set(drawn);
  let i = 0;
  return all.map((id) => (on.has(id) ? drawn[i++]! : id));
}

/** A job's page with its picks in the order being tried. */
export function triedDraft(d: JobDraft, order: readonly string[]): JobDraft {
  const byId = new Map(d.picks.map((p) => [p.exhbtId, p]));
  if (!order.every((id) => byId.has(id))) return d;
  return { ...d, picks: inPlace([...byId.keys()], order).map((id) => byId.get(id)!) };
}
