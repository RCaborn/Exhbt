/**
 * When a job link's page has been on somebody's screen for long enough (decision 0059): the browser's half of the rules
 * (components/portfolio/opened/OpenedBeacon.tsx). It imports nothing, and neither may what uses it: a module other pages
 * share would be put in a file of its own, and every job page would then name that file, counted or not.
 */

/** How long the page has to be on the screen: with a sign that somebody is there, and without one. */
export const WITH_SIGN_MS = 2_000;
export const WITHOUT_SIGN_MS = 10_000;

/** What only a person does. Never `scroll`: a page can scroll itself, and the browser does on the way back. */
export const SIGNS = ["pointermove", "pointerdown", "touchstart", "wheel", "keydown"] as const;

/** `shown`: how long it had been on the screen before now. `since`: when it last came onto the screen, or null while it isn't there. */
export type Watch = { shown: number; since: number | null; sign: boolean };
export const NOT_SEEN: Watch = { shown: 0, since: null, sign: false };

/** The page came onto the screen, or left it. Time it isn't there doesn't count. */
export function turned(w: Watch, onScreen: boolean, now: number): Watch {
  if (onScreen) return w.since === null ? { ...w, since: now } : w;
  return w.since === null ? w : { ...w, shown: w.shown + (now - w.since), since: null };
}

/** How much longer it has to stay before it counts as opened: 0 when it does, null while it isn't on the screen. */
export function stillToWait(w: Watch, now: number): number | null {
  if (w.since === null) return null;
  return Math.max(0, (w.sign ? WITH_SIGN_MS : WITHOUT_SIGN_MS) - w.shown - (now - w.since));
}
