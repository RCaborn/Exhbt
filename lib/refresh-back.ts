import type { CustomiseState } from "./portfolio-customise";
import type { UsedNote } from "./refresh-note";

/**
 * Going back from a refresh (decision 0055): what "Go back to it", Undo and picking the old look by name each put on the
 * page again. Pure, so the server and the editor work from one set of rules. It is apart from lib/updates.ts because
 * every editor can go back, and only one that offers a refresh needs the rest.
 */

type Star = NonNullable<UsedNote["star"]>;
export type Page = { arrangement: CustomiseState };
export const arranged = <S extends Page>(s: S, now: Partial<CustomiseState>): S => ({ ...s, arrangement: { ...s.arrangement, ...now } });

/* ---------- The project that had the star ---------- */

/**
 * Hanging the projects takes the star off and puts the one that had it first of the ones on the page. A refresh does that
 * by moving that one project and no other, so nothing else is out of place when it goes back, whatever has been hidden,
 * published, taken down or deleted by then.
 */

/** The projects it is brought past: from the first one on the page (`off` says which aren't) up to its own place. */
export function passing(order: readonly string[], off: (id: string) => boolean, id: string): string[] {
  const at = order.indexOf(id);
  const before = at < 0 ? order : order.slice(0, at);
  const first = off(id) ? -1 : before.findIndex((k) => !off(k));
  return first < 0 ? [] : before.slice(first);
}

/** The order with it in front of the ones it is brought past. */
export function toFront(order: readonly string[], { id, past }: Star): string[] {
  if (past.length === 0) return [...order];
  const rest = order.filter((k) => k !== id);
  const at = rest.findIndex((k) => past.includes(k));
  return at < 0 ? [...order] : [...rest.slice(0, at), id, ...rest.slice(at)];
}

/**
 * The order with it back in its place: after the nearest of the ones it was brought past that is still there. The order
 * is left alone when none is, and when they have moved it, or any of those, since: then the order is their own.
 */
export function toItsPlace(order: readonly string[], { id, past }: Star): string[] {
  const left = past.filter((k) => order.includes(k));
  const now = order.filter((k) => k === id || left.includes(k));
  if (left.length === 0 || now.join() !== [id, ...left].join()) return [...order];
  const rest = order.filter((k) => k !== id);
  const at = rest.indexOf(left.at(-1)!) + 1;
  return [...rest.slice(0, at), id, ...rest.slice(at)];
}

/** The page with its star back, and that project back in its place. A star they have given another project since stays. */
export function starBack(a: Pick<CustomiseState, "featured" | "order" | "hidden">, star: Star): Partial<CustomiseState> {
  if (a.featured || !a.order.includes(star.id)) return {};
  const order = toItsPlace(a.order, star);
  return { ...(a.hidden.includes(star.id) ? {} : { featured: star.id }), ...(order.join() === a.order.join() ? {} : { order }) };
}

const same = (a: readonly string[], b: readonly string[]) => a.join() === b.join();
type Stored = {
  /** All their projects as they are stored, drafts too. */
  all: readonly string[];
  /** The ones a window's order has: those the plan lists. */
  listed: (id: string) => boolean;
  /** The ones this save hides. */
  hidden: (id: string) => boolean;
  /** The star in the note that is stored. */
  star: Star | undefined;
};

/**
 * All their projects in the order to store, from the one a window sends. A window's order has only the projects the plan
 * lists. They take the places the listed ones had, so every draft stays where it is.
 *
 * A refresh moves one project past the rest, and so does going back, and that is done here to the whole list. The project
 * then goes past the drafts as well, and each is still between the same two when one of them is published. `star` is the
 * sent note's, on a Use, and what comes back with the order is that star with the drafts in it. `back`: this save goes back.
 */
export function placed(order: readonly string[], { all, listed, hidden, star: had }: Stored, { star, back }: { star?: Star; back?: boolean }): { order: string[]; star?: Star } {
  const put = (these: readonly string[]) => {
    const queue = [...these];
    return all.map((id) => (listed(id) ? queue.shift()! : id));
  };
  if (back && had) {
    const home = toItsPlace(all, had);
    if (same(home.filter(listed), order)) return { order: home };
  }
  if (!star) return { order: put(order) };
  // The refresh is stored already: a second look on top of it, or a save sent again.
  if (had?.id === star.id && same(had.past.filter((id) => star.past.includes(id)), star.past)) return { order: put(order), star: had };
  const before = put(toItsPlace(order, star));
  const whole = { id: star.id, past: passing(before, (id) => !listed(id) || hidden(id), star.id) };
  const after = toFront(before, whole);
  // Not the same when they have moved some themselves since they pressed Use: then the order is theirs.
  return same(after.filter(listed), order) ? { order: after, star: whole } : { order: put(order), star };
}

/* ---------- The page ---------- */

/** What takes a page back to `look`. The tiles come down only while they are the ones the refresh hung: sizes pulled by hand since are kept. */
export function back(a: CustomiseState, look: string, note: UsedNote | null): Partial<CustomiseState> {
  const { hang } = a;
  const hung = note?.hung;
  // A project deleted since takes its size with it, so it is asked of the ones that are left.
  const asHung = hang && hung && Object.entries(hang.size).every(([id, size]) => hung[id] === size) && Object.keys(hang.shows).length === 0;
  return { themeId: look, ...(asHung ? { hang: note.hang ?? null } : {}), ...(note?.star ? starBack(a, note.star) : {}) };
}

/** The page once they press "Go back to it" in the Look menu, on any later day. It counts as their answer to that update, so it isn't offered again. */
export function goBack<S extends Page>(s: S): S {
  const { refresh } = s.arrangement;
  return refresh?.said === "used" ? arranged(s, { ...back(s.arrangement, refresh.from, refresh), refresh: { on: refresh.on, said: "later" } }) : s;
}

/** The page in a look they picked by name. `worn` is the page with that look on. The one a refresh took them from is going back. */
export function byName<S extends Page>(s: S, worn: S): S {
  const { refresh, themeId } = s.arrangement;
  const to = worn.arrangement.themeId;
  return refresh?.said === "used" && refresh.from === to && themeId !== to ? goBack(s) : worn;
}
