import type { PortfolioPerson } from "@/components/portfolio/PortfolioPage";
import { aimProblem } from "@/lib/aim";
import { normaliseLinkedin } from "@/lib/cv-contact";
import { checkTiles } from "@/lib/portfolio-customise";
import { normaliseGithub, normaliseWebsite, TILE_KINDS, TilesSchema, tileKindsShownBy } from "@/lib/portfolio-layout";
import { profileProblems, type ProfileDraft } from "@/lib/portfolio-profile";
import type { BuilderState } from "./steps";

/*
 * What the step builder (Builder.tsx) and the one-page portfolio editor (components/portfolio-editor,
 * decision 0031) both work out from the state they share, `BuilderState`: the first thing stopping a
 * save, every problem with where it is, and the person as the page draws them. Pure, with no React in
 * it, so both can import it and the rules stay in one place.
 */

/** The first thing stopping a save, or null. */
export function problemOf(s: BuilderState): string | null {
  return Object.values(profileProblems(s.profile))[0] ?? Object.values(checkTiles(s.arrangement.tiles, tileKindsShownBy(s.arrangement.sections)).problems)[0] ?? aimProblem(s.arrangement.aim);
}

/** The person as the preview draws them: what's typed, with links only once they're real https addresses. */
export function personOf(p: ProfileDraft, username: string | null, photoUrl: string | null, showLinkedin: boolean): PortfolioPerson {
  const email = p.contactEmail.trim();
  return {
    username,
    name: p.name.trim() || username || "Your name",
    headline: p.headline.trim() || null,
    bio: p.bio.trim() || null,
    location: p.location.trim() || null,
    lookingFor: p.lookingFor.trim() || null,
    photoUrl,
    links: {
      linkedin: showLinkedin && p.linkedin ? normaliseLinkedin(p.linkedin) : null,
      github: p.github ? normaliseGithub(p.github) : null,
      website: p.website ? normaliseWebsite(p.website) : null,
      email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email.toLowerCase() : null,
    },
  };
}

/**
 * The person as the editing page draws them (decision 0031, "The adapter"): `personOf`, but with every
 * word exactly as it is typed. The fields on the page are the page's own words, so a name or a headline
 * that came back trimmed would take the space just typed out from under the cursor, and an empty name
 * shows its placeholder, never the address or "Your name" as if it had been typed. The links are the
 * visitor's (they are not typed on the page).
 */
export function editingPerson(p: ProfileDraft, username: string | null, photoUrl: string | null, showLinkedin: boolean): PortfolioPerson {
  return { ...personOf(p, username, photoUrl, showLinkedin), name: p.name, headline: p.headline, bio: p.bio, location: p.location, lookingFor: p.lookingFor };
}

/**
 * Every problem stopping a save, each at the path of the field it is about (decision 0031, "Fields, and
 * the path each one has"): `profileProblems` key `k` at `profile.k`; a tile's at the whole of its path in
 * the tiles, so a line that is too long is at its own line (`arrangement.tiles.education.lines.1`) and
 * only a list's own problem (too many lines) at the list's path; the aim's at `arrangement.aim`. The same schema and
 * the same order as `problemOf` (the profile, the tiles in `TILE_KINDS` order, then the aim), so the first entry is
 * the problem the status line names.
 */
export function issuesOf(s: BuilderState): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, message] of Object.entries(profileProblems(s.profile))) if (message) out[`profile.${k}`] = message;
  const shown = tileKindsShownBy(s.arrangement.sections);
  for (const kind of TILE_KINDS) {
    if (!shown.includes(kind)) continue;
    const one = TilesSchema.safeParse({ [kind]: s.arrangement.tiles[kind] });
    if (one.success) continue;
    for (const issue of one.error.issues) out[`arrangement.tiles.${issue.path.map(String).join(".")}`] ??= issue.message;
  }
  const aim = aimProblem(s.arrangement.aim);
  if (aim) out["arrangement.aim"] = aim;
  return out;
}
