import type { StartKnown } from "@/lib/start-types";
import { newStart, startReducer, whoOf, type StartAction, type StartState } from "@/lib/start/state";

/** What is on the screen but isn't an answer, so it is never kept. */
export type Look = {
  /** Why Continue didn't go on, and the field it is about. Gone at the next answer. */
  problem: { field: string; say: string } | null;
  /** On the finished screen: what to do next is open over the page. */
  open: boolean;
  /** This browser holds their file while they are away. When it won't, the tab they are in is the only one that has it. */
  holds: boolean;
  /** Their photo, as an address the page can draw. */
  photo: string | null;
  /** The first state has been worked out from the browser's copy, and can be shown. */
  ready: boolean;
};
export type Shown = { s: StartState; look: Look };

/** A key was typed: the field paints first, and the page behind follows after. */
const TYPED: ReadonlySet<StartAction["do"]> = new Set(["name", "job", "study", "link"]);
/** Doesn't answer anything, so what is said under the question stays. */
const QUIET: ReadonlySet<StartAction["do"]> = new Set(["next", "link-said", "file-read", "file", "left"]);

/**
 * The start's state (lib/start/state.ts) where `get` is right at once: the build reads the newest answers between two
 * requests, and a press needs to know which screen it led to. Screens read it through React (./Start.tsx).
 */
export function createStartStore(known: StartKnown) {
  let now: Shown = { s: newStart(whoOf(known.account), ""), look: { problem: null, open: false, holds: true, photo: null, ready: false } };
  const heard = new Set<(typed: boolean) => void>();
  const tell = (next: Shown, typed = false) => {
    if (next.s === now.s && next.look === now.look) return;
    now = next;
    for (const f of [...heard]) f(typed);
  };

  // Work that a key sets off is done once the key has painted: the page behind, the dots, the suggestions. A newer job of
  // the same name takes the older one's place.
  const jobs = new Map<string, () => void>();
  let turn = 0;
  const flush = () => {
    cancelAnimationFrame(turn);
    turn = 0;
    const list = [...jobs.values()];
    jobs.clear();
    for (const f of list) f();
  };

  return {
    get: () => now.s,
    shown: () => now,
    subscribe(f: (typed: boolean) => void) {
      heard.add(f);
      return () => void heard.delete(f);
    },
    dispatch(a: StartAction, typed = TYPED.has(a.do)): StartState {
      const s = startReducer(now.s, a);
      const mended = now.look.problem && s !== now.s && !QUIET.has(a.do) ? { ...now.look, problem: null } : now.look;
      tell({ s, look: s.step !== now.s.step && mended.open ? { ...mended, open: false } : mended }, typed);
      return s;
    },
    /** Another state altogether: the browser's copy, or a new start. */
    replace: (s: StartState) => tell({ s, look: { ...now.look, problem: null, open: false } }),
    look: (p: Partial<Look>) => tell({ s: now.s, look: { ...now.look, ...p } }),
    later(name: string, f: () => void) {
      jobs.set(name, f);
      turn ||= requestAnimationFrame(() => setTimeout(flush, 0));
    },
    flush,
  };
}
export type StartStore = ReturnType<typeof createStartStore>;
