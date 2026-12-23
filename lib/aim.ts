import { z } from "zod/v4";

/**
 * The job or industry a person is aiming for: their "aim" (decision 0042). It frames the lines "Suggest an intro"
 * offers, and it is private: it is kept with their portfolio's arrangement, the store leaves it out of the profile
 * every public page reads (`publicLayout`, lib/portfolio-layout.ts), and only `getOwnPortfolioProfile` gives it.
 * Pure, so the server, the editor and the tests share one answer.
 */

export const AIM_MAX_CHARS = 120;

/** What the field that asks for it is called, and the first-run strip's item. */
export const AIM_LABEL = "The job or industry you want";

const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

/** The aim as it is typed and saved: one line, "" for none. */
export const AimSchema = z
  .string()
  .transform(oneLine)
  .refine((s) => s.length <= AIM_MAX_CHARS, `Keep the job or industry to ${AIM_MAX_CHARS} characters or fewer.`);

/** Why an aim cannot be saved, or null. None sent is no problem. */
export function aimProblem(raw: string | undefined): string | null {
  const r = AimSchema.optional().safeParse(raw);
  return r.success ? null : (r.error.issues[0]?.message ?? null);
}

/** Where the aim came from: what they told us here, their newest roadmap, or their page's "Looking for" line. */
export type AimFrom = "you" | "roadmap" | "page";
export type Aim = { aim: string; from: AimFrom };

/** A longer answer as one line an aim can hold: a roadmap's job can be 300 characters. Cut between words. */
export function fitAim(raw: string): string {
  const line = oneLine(raw);
  if (line.length <= AIM_MAX_CHARS) return line;
  const cut = line.slice(0, AIM_MAX_CHARS - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > 0 ? cut.slice(0, space) : cut).replace(/[\s,;:]+$/, "")}…`;
}

/** What the person is aiming for: the first of the three that says anything, or null when none does and we have to ask. */
export function aimOf(known: { told?: string | null; targetRole?: string | null; lookingFor?: string | null }): Aim | null {
  const places: [AimFrom, string | null | undefined][] = [
    ["you", known.told],
    ["roadmap", known.targetRole],
    ["page", known.lookingFor],
  ];
  for (const [from, raw] of places) {
    const aim = fitAim(raw ?? "");
    if (aim) return { aim, from };
  }
  return null;
}

/** What the loader knew of the aim when the page was read. */
export type AimLoaded = { aimKnown: string; aimFrom: AimFrom | null };

/** The aim as the page stands now: what they have typed since it was read, else what the loader knew. */
export const aimNow = (loaded: AimLoaded, now: { told?: string; lookingFor: string }): Aim | null =>
  aimOf({ told: now.told, targetRole: loaded.aimFrom === "roadmap" ? loaded.aimKnown : null, lookingFor: now.lookingFor });

/** The aim a save stores. A tab opened before the aim existed sends none, and the stored one stays; "" clears it. */
export const nextAim = (stored: string, sent: string | undefined): string => (sent === undefined ? stored : sent);

/** The aim in a stored layout, or "" when there is none or it is damaged. */
export function storedAim(raw: unknown): string {
  const r = AimSchema.safeParse(raw);
  return r.success ? r.data : "";
}
