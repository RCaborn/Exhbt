/**
 * The new names (decision 0044), for someone who knew the old ones: a note under the exhbt editor's bar, there until they close
 * it (NamesView in components/portfolio-editor/bar/strip.tsx; closed, NAMES_COOKIE in bar/strip-cookie.ts). They knew them if a
 * project of theirs was made before the new ones went live, whatever they have changed since. After NOTE_ENDS nobody is
 * shown it: take it out then, with the cookie's line in the cookie policy.
 */
export const NAMES_LIVE = Date.UTC(2026, 11, 23, 14, 28);
export const NOTE_ENDS = Date.UTC(2027, 2, 1);

export const knewOldNames = (projects: readonly { createdAt: string }[], now = Date.now()): boolean =>
  now < NOTE_ENDS && projects.some((p) => Date.parse(p.createdAt) < NAMES_LIVE);
