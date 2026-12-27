import { expect, test } from "@playwright/test";
import { ROADMAP_INPUT_MAX, RoadmapInputSchema, tooLong } from "../lib/ai/schemas";
import { builderErrors } from "../lib/roadmap/builder-errors";

// What the builder's server action says when an answer fails the schema (app/(app)/roadmap/actions.ts): each problem
// under its own field, on that field's step, in plain words. The builder's own fields say the same as they are
// filled in, so a person meets this only when an answer gets past them.

const FINE = { targetRole: "Junior data analyst", situation: "recent_graduate", education: "BSc Data Science, University of Example, 2026." };

test("an answer over its limit is shown under its own field, on its own step, in plain words", () => {
  const cases = [
    { answer: "targetRole", field: "targetRole", step: 1 },
    { answer: "advert", field: "advert", step: 1 },
    { answer: "cvText", field: "cv", step: 2 },
    { answer: "situationDetail", field: "situationDetail", step: 3 },
    { answer: "education", field: "education", step: 3 },
    { answer: "skills", field: "skills", step: 3 },
  ] as const;
  for (const { answer, field, step } of cases) {
    const max = ROADMAP_INPUT_MAX[answer];
    const parsed = RoadmapInputSchema.safeParse({ ...FINE, [answer]: "x".repeat(max + 1) });
    expect(parsed.success, answer).toBe(false);
    const said = builderErrors(parsed.error!.issues);
    expect(Object.keys(said.fieldErrors), answer).toEqual([field]);
    expect(said.step, answer).toBe(step);
    // With how much it is over by, and the same words as the field's own (e2e/roadmap-advert-rules.spec.ts has them out in full).
    expect(said.fieldErrors[field], answer).toBe(tooLong(answer, "x".repeat(max + 1)));
    expect(said.fieldErrors[field], answer).toMatch(/^Keep (this|your CV) to [\d,]+ characters or fewer\. It’s 1 over/);
  }
});

test("at the limit an answer is fine", () => {
  for (const answer of ["targetRole", "advert", "situationDetail", "education", "skills"] as const) {
    expect(RoadmapInputSchema.safeParse({ ...FINE, [answer]: "x".repeat(ROADMAP_INPUT_MAX[answer]) }).success, answer).toBe(true);
  }
});

test("the first step with a problem is the one the builder goes back to, and the rule about some education stays under Education", () => {
  const parsed = RoadmapInputSchema.safeParse({ targetRole: "x", situation: "recent_graduate", skills: "y".repeat(ROADMAP_INPUT_MAX.skills + 1) });
  expect(parsed.success).toBe(false);
  const said = builderErrors(parsed.error!.issues);
  expect(said.step).toBe(1);
  expect(said.fieldErrors.targetRole).toBe("Describe the job you want.");
  expect(said.fieldErrors.skills).toBe(`Keep this to ${ROADMAP_INPUT_MAX.skills.toLocaleString("en-GB")} characters or fewer. It’s 1 over.`);

  const empty = RoadmapInputSchema.safeParse({ targetRole: "Junior data analyst", situation: "recent_graduate" });
  expect(empty.success).toBe(false);
  expect(builderErrors(empty.error!.issues)).toEqual({ fieldErrors: { education: "Add your education or skills, or go back and add your CV." }, step: 3 });
});
