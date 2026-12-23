import "server-only";
import { AimSchema, aimOf, nextAim, type AimFrom } from "@/lib/aim";
import { recordAIFailure, tooManyFailures, TOO_MANY_FAILURES } from "@/lib/ai-failures";
import { hasIntroFacts, introProjects, type IntroFacts } from "@/lib/ai/intro-facts";
import { suggestIntros } from "@/lib/ai/portfolio-intro";
import { SITUATIONS } from "@/lib/ai/schemas";
import { getCurrentUser } from "@/lib/auth";
import { LOGGED_OUT_SAVE } from "@/lib/auth-errors";
import { ProfileDraftSchema } from "@/lib/portfolio-profile";
import { isPhase2Enabled } from "@/lib/site";
import { startOpen } from "@/lib/start-switch-server";
import { getStore } from "@/lib/store";

/*
 * What "Suggest an intro" does. Its server action (suggestIntroAction in actions.ts) and the tests' own route
 * (/dev/intro) both call it here: a route must never import a file of server actions (scripts/check-actions.mjs).
 */

/** "Suggest an intro" requests a person can make in a day. */
const INTRO_SUGGESTIONS_PER_DAY = 10;

export type IntroSuggestion =
  /** One to three lines, best first, and what they were framed for. */
  | { ok: true; intros: string[]; aim: string; aimFrom: AimFrom }
  /** `needAim`: ask for the job or industry they want, then try again with it. `stop`: trying again now gets the same answer. */
  | { ok: false; error: string; needAim?: true; stop?: true };

/**
 * Offers up to three lines to open the portfolio with (decision 0042), framed for the job or industry the person is
 * aiming for and written from what they have done: their newest roadmap's answers and CV, the exhbts they have
 * written up, and the "You" fields as they are on screen (`draft`, checked here). `aim` is what they have typed for
 * the job or industry, saved or not; without it, the saved one is read. Nothing is saved: a line fills the field once
 * the person picks it, then autosave keeps it.
 */
export async function suggestIntro(draft: unknown, aim?: string): Promise<IntroSuggestion> {
  if (!isPhase2Enabled()) return { ok: false, error: "This isn't available yet." };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: LOGGED_OUT_SAVE };
  const store = getStore();
  if ((await store.countRecentEvents("intro_suggested", user.id, 24)) >= INTRO_SUGGESTIONS_PER_DAY) {
    return { ok: false, stop: true, error: "That's all the intro suggestions for today. Write it in your own words, or try again tomorrow." };
  }
  const typed = AimSchema.optional().safeParse(aim);
  if (!typed.success) return { ok: false, needAim: true, error: typed.error.issues[0]?.message ?? "We couldn't read that." };
  const p = ProfileDraftSchema.partial().safeParse(draft ?? {});
  const now = p.success ? p.data : {};
  const [profile, roadmap, exhbts] = await Promise.all([store.getOwnPortfolioProfile(user.id), store.latestRoadmapFor(user.id), store.listExhbts(user.id)]);
  const input = roadmap?.input;
  // Someone from the start may have no roadmap, so while it is open their studies are read from their page too.
  const onPage = (await startOpen()) ? (profile.layout.tiles.education?.lines ?? []) : [];
  const facts: IntroFacts = {
    name: now.name || profile.name || "",
    headline: now.headline || profile.headline || "",
    location: now.location || profile.location || "",
    situation: (input && SITUATIONS[input.situation]) || "",
    education: [...new Set([input?.education ?? "", ...onPage])].filter(Boolean).join("\n"),
    skills: input?.skills ?? "",
    cv: input?.cvText ?? "",
    projects: introProjects(exhbts),
  };
  if (!hasIntroFacts(facts)) {
    return { ok: false, stop: true, error: "There isn't enough to go on yet. Add a line about you, build a roadmap with your CV, or write up a project, then try again." };
  }
  const goal = aimOf({ told: nextAim(profile.aim, typed.data), targetRole: input?.targetRole, lookingFor: now.lookingFor ?? profile.lookingFor });
  if (!goal) return { ok: false, needAim: true, error: "Tell us the job or industry you want, then try again." };
  if (await tooManyFailures("portfolio_intro", { userId: user.id })) return { ok: false, error: TOO_MANY_FAILURES };
  let result;
  try {
    result = await suggestIntros(facts, goal.aim);
  } catch (e) {
    await recordAIFailure("portfolio_intro", { userId: user.id }, e);
    return { ok: false, error: "We couldn't write a suggestion just now. Try again in a moment." };
  }
  await store.logAICall({ userId: user.id, step: "portfolio_intro", model: result.model, inputTokens: result.inputTokens, outputTokens: result.outputTokens, costUsd: result.costUsd });
  await store.logEvent("intro_suggested", user.id, { ipHash: user.id, model: result.model });
  if (result.intros.length === 0) return { ok: false, error: "None of the lines we wrote passed our checks. Try again." };
  return { ok: true, intros: result.intros, aim: goal.aim, aimFrom: goal.from };
}
