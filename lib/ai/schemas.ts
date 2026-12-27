import { z } from "zod/v4";

export const SITUATIONS = {
  at_university: "At university",
  recent_graduate: "Recently graduated",
  working_switching: "Working, and want to switch",
  other: "Something else",
} as const;
export type Situation = keyof typeof SITUATIONS;

/** A radar needs at least 3 axes to mean anything; more than 6 won't fit a phone with values printed. */
export const SKILL_MAP_MIN = 3;
export const SKILL_MAP_MAX = 6;

/**
 * What the four-step builder collects. Order (docs/decisions/0003-cv-step-and-skill-radar.md):
 * job, CV (skippable), situation with education and skills, email.
 */
/** The most the builder takes in each field (also the measuring script's heavy roadmap input). */
export const ROADMAP_INPUT_MAX = { targetRole: 300, advert: 8_000, cvText: 20_000, situationDetail: 200, education: 1_000, skills: 1_000 } as const;
type Limited = keyof typeof ROADMAP_INPUT_MAX;

const count = (n: number) => n.toLocaleString("en-GB");
/**
 * What the builder says of an answer over its limit, or null when it fits. The fields themselves never cut anything, so this
 * says by how much it is over (decision 0065). A line break is one character here, as it is in the field: a form posts it as two.
 */
export function tooLong(field: Limited, value: string): string | null {
  const max = ROADMAP_INPUT_MAX[field], over = value.trim().replace(/\r\n/g, "\n").length - max;
  if (over <= 0) return null;
  if (field === "cvText") return `Keep your CV to ${count(max)} characters or fewer. It’s ${count(over)} over, so keep the most relevant parts.`;
  return `Keep this to ${count(max)} characters or fewer. It’s ${count(over)} over${field === "advert" ? ", so leave out the parts about the company" : ""}.`;
}
/** Fewer characters than this beside a link are what an app shares of a job, its title and where it is, and no advert. */
const AN_ADVERT = 100;
/** What the builder says of an answer it can't take, or null: too long, or a link where the job or its advert should be, which nothing here opens. */
export function turnedDown(field: Limited, value: string): string | null {
  if (field === "targetRole" || field === "advert") {
    const said = value.trim(), words = said.replace(/(?:https?:\/\/|\bwww\.)\S+/gi, "").trim();
    if (words !== said && (field === "targetRole" || words.length < AN_ADVERT)) return `We can’t open a link. ${field === "advert" ? "Paste the advert’s words" : "Type the job"} instead.`;
  }
  return tooLong(field, value);
}
/** Text from a form. A paste from a PDF can bring the empty character, and the database takes no answer that has one. */
const typed = () => z.string().overwrite((v) => v.replaceAll("\u0000", "")).trim();
const checked = (field: Limited, text = typed()) => text.refine((v) => !turnedDown(field, v), { error: (issue) => turnedDown(field, String(issue.input)) ?? undefined });

export const RoadmapInputSchema = z
  .object({
    /** Step 1: the job they want, in their own words. */
    targetRole: checked("targetRole", typed().min(2, "Describe the job you want.")),
    /** Step 1: that job's advert, pasted whole, if they have one (decision 0065). */
    advert: checked("advert").default(""),
    /** Step 2: the CV. Preferred, but the step can be skipped. */
    cvText: checked("cvText").default(""),
    /** Step 3: where they are now, plus anything the CV doesn't cover. */
    situation: z.enum(Object.keys(SITUATIONS) as [Situation, ...Situation[]], {
      error: "Choose the option closest to where you are now.",
    }),
    situationDetail: checked("situationDetail").default(""),
    education: checked("education").default(""),
    skills: checked("skills").default(""),
  })
  .refine((v) => (v.education + v.skills + v.cvText).replace(/\s/g, "").length >= 20, {
    path: ["education"],
    message: "Add your education or skills, or go back and add your CV.",
  });
type Checked = z.infer<typeof RoadmapInputSchema>;
/** What a roadmap was made from. One made before 27 Dec 2026 has no `advert` in the database at all. */
export type RoadmapInput = Omit<Checked, "advert"> & Partial<Pick<Checked, "advert">>;

/** One suggested project. Also the shape the project-ideas regeneration returns (lib/ai/projects.ts). */
export const ProjectSchema = z.object({
  title: z.string(),
  brief: z.string().describe("Two sentences: what to build or study and for whom."),
  closesGaps: z.array(z.string()),
  deliverable: z.string().describe("The concrete thing that becomes the evidence."),
  weeks: z.number().int().min(1).max(12),
});
export type Project = z.infer<typeof ProjectSchema>;

/**
 * Model output. Every field may be empty: the prompt tells the model to leave a field
 * empty rather than guess, so the UI must handle empty arrays and strings.
 */
export const RoadmapSchema = z.object({
  targetRole: z.string(),
  summary: z.string().describe("At most two short sentences, written to the graduate as 'you': what they already have for this job, if their input shows any, then the main gap. Based only on the CV and inputs."),
  strengths: z
    .array(
      z.object({
        skill: z.string(),
        evidence: z.string().describe("Where in the CV this shows up, quoted or paraphrased."),
      }),
    )
    .max(6),
  gaps: z
    .array(
      z.object({
        skill: z.string(),
        whyItMatters: z.string().describe("One short sentence on what this job uses it for: the task, with no claim that it is important."),
        currentEvidence: z.enum(["none", "some"]),
      }),
    )
    .max(6),
  projects: z.array(ProjectSchema).max(4),
  skillMap: z
    .array(
      z.object({
        skill: z.string(),
        needed: z.number().int().min(0).max(4).describe("Level a junior hire in this job is expected to show, 0-4. Varies with how central the skill is: core skills 3-4, supporting skills 1-2."),
        current: z.number().int().min(0).max(4).describe("Level the graduate's own input shows, 0-4: 0 not shown, 1 studied, 2 used in a piece of work, 3 used to get a result they describe, 4 led, taught or used professionally."),
        evidence: z.string().describe("Where in their input the current level shows. Empty when current is 0."),
      }),
    )
    .max(SKILL_MAP_MAX)
    .describe("The skills this job asks for most, most important first."),
});

/**
 * What the roadmap call asks the model for: the same, without the projects. The project ideas are
 * their own, later call (lib/ai/projects.ts, docs/decisions/0019) so the roadmap comes back sooner.
 * Roadmaps stored before that split still carry their projects, so the stored shape keeps the field.
 */
export const RoadmapModelSchema = RoadmapSchema.omit({ projects: true });

/** The stored shape of a roadmap's output. */
export type GeneratedRoadmap = z.infer<typeof RoadmapSchema>;
export type SkillLevel = GeneratedRoadmap["skillMap"][number];

/**
 * A stored roadmap. Roadmaps saved before the skill map existed don't have one,
 * so the UI hides the chart when it's missing.
 */
export type Roadmap = Omit<GeneratedRoadmap, "skillMap"> & { skillMap?: SkillLevel[] };
