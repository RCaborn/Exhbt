import { sameJson } from "./json";
import type { CustomiseState } from "./portfolio-customise";
import type { UsedNote } from "./refresh-note";
import type { Hang } from "./tiles/hang";

/**
 * A window says only what it has changed (decision 0055). A page can be open in two windows, or on a laptop and a phone,
 * and each has it as it was when that window was opened. So of the things below, a save sends each one only when this
 * window has changed it since the server last said what it has. What isn't sent stays as it is stored, and a word typed in
 * one window never puts back the look, the star or the order that another has changed since. Pure, so the two editors and
 * the tests share it.
 */

/** What a refresh moves. Each is sent by itself. The words, the sections and what is hidden go with every save, as they did. */
export const MOVED = ["themeId", "refresh", "featured", "order", "hang"] as const;
export type Moved = (typeof MOVED)[number];
/**
 * An arrangement as it is sent. `back`: this save goes back from a refresh, so the look to store is the one its note leads to.
 * `worn`: what this window's new look goes on top of and has not changed, for a page that another window has taken it off since.
 */
export type SentArrangement = Omit<CustomiseState, Moved> & Partial<Pick<CustomiseState, Moved>> & { back?: true; worn?: { order: string[]; refresh?: UsedNote; hang?: Hang } };

type Page = { arrangement: CustomiseState };
type Answer = { ok: true; note?: string } | { ok: false };

/**
 * This window's saves, each holding what it has changed. `loaded` is the page as the server gave it. `never` knows the
 * error of a save that can't have reached anything: the site was updated, and there is no such save any more.
 */
export function savingChanges<S extends Page, R extends Answer>(loaded: S, send: (state: Omit<S, "arrangement"> & { arrangement: SentArrangement }) => Promise<R>, never: (e: unknown) => boolean = () => false) {
  /** What the server has, by its own answers. */
  let has = loaded.arrangement;
  /** Sent, and never confirmed: the answer was lost, or it said the look was kept as it was. The server may or may not have it, so it goes with every save until one is confirmed, back as it was or not. */
  const unsure = new Set<Moved>();
  /** The refreshes in those saves: any of them may be the one that is stored. */
  let maybe: UsedNote[] = [];
  /** A save's answer was lost, and none has come since that says what is stored. */
  let lost = false;

  const changed = (now: CustomiseState): Moved[] => MOVED.filter((k) => unsure.has(k) || !sameJson(now[k] ?? null, has[k] ?? null));
  const sent = (now: CustomiseState): SentArrangement => {
    const keys = changed(now);
    const out: SentArrangement = { ...now };
    for (const k of MOVED) if (!keys.includes(k)) delete out[k];
    // The look a refresh took them from, with its note gone. Any look they have picked since is a choice like any other.
    const leaving = now.refresh?.said === "used" ? [] : [has.refresh, ...maybe];
    if (leaving.some((n) => n?.said === "used" && n.from === now.themeId)) Object.assign(out, { back: true, themeId: now.themeId });
    else if (out.themeId !== undefined) {
      const refresh = out.refresh === undefined && now.refresh?.said === "used" ? { refresh: now.refresh } : {};
      const hang = out.hang === undefined && now.hang ? { hang: now.hang } : {};
      if (refresh.refresh || hang.hang) out.worn = { order: now.order, ...refresh, ...hang };
    }
    return out;
  };
  const doubt = (now: CustomiseState): void => {
    for (const k of changed(now)) unsure.add(k);
    if (now.refresh?.said === "used") maybe.push(now.refresh);
  };

  return {
    /** Whether nobody here can say what the server has: a save was sent and its answer never came. */
    lost: (): boolean => lost,
    /** Which of them this window has changed, for a page kept in the browser (components/portfolio-editor/keep.ts). */
    changed: (state: S): Moved[] => changed(state.arrangement),
    /** The server has stored this answer to a refresh by another way than a save (lib/store.ts, answerRefresh). */
    stored(refresh: CustomiseState["refresh"]): void {
      has = { ...has, refresh };
    },
    async save(state: S): Promise<R> {
      const now = state.arrangement;
      let r: R;
      try {
        r = await send({ ...state, arrangement: sent(now) });
      } catch (e) {
        if (!never(e)) {
          doubt(now);
          lost = true;
        }
        throw e;
      }
      // A refusal is known to have stored nothing. What an earlier save did is as unknown as it was.
      if (r.ok) lost = false;
      if (r.ok && r.note === undefined) {
        has = now;
        unsure.clear();
        maybe = [];
      } else if (r.ok) doubt(now);
      return r;
    },
  };
}

/**
 * A page this browser kept, put on the page as it is now: its words, and of what a refresh moves only what that window
 * had changed. `changed` is missing from one kept before there was a list: all of it goes on, as it did.
 */
export function putBackOn<S extends Page>(now: S, kept: S, changed: readonly string[] | undefined): S {
  if (!changed) return kept;
  const arrangement = { ...kept.arrangement };
  for (const k of MOVED) {
    if (changed.includes(k)) continue;
    delete arrangement[k];
    if (now.arrangement[k] !== undefined) Object.assign(arrangement, { [k]: now.arrangement[k] });
  }
  return { ...kept, arrangement };
}
