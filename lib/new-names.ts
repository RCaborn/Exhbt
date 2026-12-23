/**
 * The new names (decision 0044), for someone who knew the old ones: a note under the exhbt editor's bar, there until they close
 * it (NamesView in components/portfolio-editor/bar/strip.tsx; closed, NAMES_COOKIE in bar/strip-cookie.ts). They knew them if a project of
 * theirs was last changed, or published, before the day the new ones went live. After NOTE_ENDS nobody is shown it: take
 * it out then, with the cookie's line in the cookie policy.
 */
export const NAMES_LIVE = Date.UTC(2026, 11, 23, 14, 28);
export const NOTE_ENDS = Date.UTC(2027, 2, 1);

export function knewOldNames(projects: readonly { updatedAt: string; publishedAt: string | null }[], now = Date.now()): boolean {
  const before = (time: string | null) => time !== null && Date.parse(time) < NAMES_LIVE;
  return now < NOTE_ENDS && projects.some((p) => before(p.updatedAt) || before(p.publishedAt));
}
