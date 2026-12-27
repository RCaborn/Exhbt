/**
 * Where the roadmap builder (app/(app)/roadmap/new/RoadmapWizard.tsx) shows a problem with an answer, and the step that
 * is on: the job with its advert, the CV, then where they are now. Each answer's problem goes under its own field, the CV's text under
 * the CV, and the rule that some education, skills or CV is needed (its path is "education") under Education.
 * Pure, so its spec (e2e/roadmap-input.spec.ts) can call it.
 */
export const STEP_OF = { targetRole: 1, advert: 1, cv: 2, situation: 3, situationDetail: 3, education: 3, skills: 3 } as const;
export type BuilderField = keyof typeof STEP_OF;

/** The schema's name for each answer (lib/ai/schemas.ts), and the field it is shown under. */
const FIELD_OF = new Map<PropertyKey, BuilderField>([
  ["targetRole", "targetRole"],
  ["advert", "advert"],
  ["cvText", "cv"],
  ["situation", "situation"],
  ["situationDetail", "situationDetail"],
  ["education", "education"],
  ["skills", "skills"],
]);

/** The first message for each field, and the first step with one, for the builder to go back to. */
export function builderErrors(issues: readonly { path: readonly PropertyKey[]; message: string }[]): {
  fieldErrors: Partial<Record<BuilderField, string>>;
  step: number;
} {
  const fieldErrors: Partial<Record<BuilderField, string>> = {};
  for (const issue of issues) fieldErrors[FIELD_OF.get(issue.path[0] ?? "") ?? "education"] ??= issue.message;
  const step = Math.min(...(Object.keys(fieldErrors) as BuilderField[]).map((f) => STEP_OF[f]));
  return { fieldErrors, step };
}
