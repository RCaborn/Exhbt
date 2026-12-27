"use server";

import { redirect, unstable_rethrow } from "next/navigation";
import { RoadmapInputSchema, turnedDown } from "@/lib/ai/schemas";
import { getStore } from "@/lib/store";
import { getCurrentUser } from "@/lib/auth";
import type { Plan } from "@/lib/entitlements";
import { builderErrors, type BuilderField } from "@/lib/roadmap/builder-errors";
import { createRoadmapFor } from "@/lib/roadmap-create";
import { asSender, carry } from "@/lib/with";

export type FormState = { error?: string; fieldErrors?: Partial<Record<BuilderField, string>>; step?: number } | undefined;

/**
 * The builder's steps: job, CV, then situation with education and skills (lib/roadmap/builder-errors.ts says which
 * field is on which). The email is asked for later, at the project-ideas gate (docs/decisions/0004).
 */
const LAST_STEP = 3;

/**
 * The single submit for the roadmap builder. Creates the roadmap, remembers this
 * browser as allowed to view it, and sends the visitor straight to the result.
 * Generation and the roadmap email happen on the result page (/api/roadmap/[id]/generate).
 */
export async function startRoadmap(_prev: FormState, form: FormData): Promise<FormState> {
  // CV files are read in the browser (lib/cv-client.ts); only the extracted text arrives here.
  // Parsing files on the server was removed: it doubled the Worker size and its CPU use.
  const parsed = RoadmapInputSchema.safeParse({
    targetRole: form.get("targetRole") ?? "",
    advert: form.get("advert") ?? "",
    situation: form.get("situation") ?? undefined,
    situationDetail: form.get("situationDetail") ?? "",
    education: form.get("education") ?? "",
    skills: form.get("skills") ?? "",
    cvText: form.get("cvText") ?? "",
  });
  const user = await getCurrentUser();

  // Each problem under its own field, and the visitor back to the first step with one.
  if (!parsed.success) return builderErrors(parsed.error.issues);

  try {
    const made = await createRoadmapFor(parsed.data, user);
    if (!made.ok) return { error: made.error, step: LAST_STEP };
    redirect(carry(`/roadmap/${made.id}`, asSender(form.get("with"))));
  } catch (e) {
    unstable_rethrow(e); // redirect() / notFound()
    console.error("startRoadmap failed", e);
    return { error: "That didn't work. Please try again in a moment.", step: LAST_STEP };
  }
}

export type NewJobState = { error?: string; limit?: { upgradeTo?: Plan }; fieldError?: string } | undefined;

/**
 * "New roadmap for a different job" on My roadmaps: only the job is asked for. Everything else
 * (situation, education, skills, CV) is copied from the person's newest roadmap, but for the advert, which was another job's, and the same
 * checks as the builder apply (the plan's roadmaps per 30 days, the per-connection guard).
 */
export async function startRoadmapForJob(_prev: NewJobState, form: FormData): Promise<NewJobState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/roadmap");
  const targetRole = String(form.get("targetRole") ?? "").trim();
  if (targetRole.length < 2) return { fieldError: "Describe the job you want." };
  const problem = turnedDown("targetRole", targetRole);
  if (problem) return { fieldError: problem };

  try {
    const latest = await getStore().latestRoadmapFor(user.id);
    if (!latest) redirect("/roadmap/new");
    const parsed = RoadmapInputSchema.safeParse({ ...latest.input, targetRole, advert: "" });
    if (!parsed.success) redirect(`/roadmap/new?from=${latest.id}&role=${encodeURIComponent(targetRole)}`);
    const made = await createRoadmapFor(parsed.data, user);
    if (!made.ok) return { error: made.error, limit: made.limit };
    redirect(`/roadmap/${made.id}`);
  } catch (e) {
    unstable_rethrow(e);
    console.error("startRoadmapForJob failed", e);
    return { error: "That didn't work. Please try again in a moment." };
  }
}
