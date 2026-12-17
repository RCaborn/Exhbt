import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { SkillRadar } from "@/components/charts/SkillRadar";
import type { SkillLevel } from "@/lib/ai/schemas";
import { SOURCING_LINE } from "@/lib/jobs/claim";
import { radarSkills } from "@/lib/roadmap/skills";
import { StartForm } from "./StartForm";

/**
 * Home page example of the skill radar, for the fictional demo graduate (Amara, junior data
 * analyst; lib/exhbt.ts). Fixed example data, labelled as such: no claim about real users.
 * It is the same single radar as a real roadmap, with the Now / After the projects switch, and
 * the after levels come from the same rule (lib/roadmap/skills.ts). The levels follow the scale in
 * lib/ai/roadmap.ts: SQL is the core skill for the job, so it asks the most and Amara is furthest
 * from it. Statistics is touched by no project, so it is still short after them.
 */
const AMARA: SkillLevel[] = [
  { skill: "SQL", needed: 4, current: 1, evidence: "" },
  { skill: "Data visualisation", needed: 3, current: 2, evidence: "" },
  { skill: "Statistics", needed: 3, current: 2, evidence: "" },
  { skill: "Excel", needed: 2, current: 2, evidence: "" },
  { skill: "Python", needed: 2, current: 3, evidence: "" },
  { skill: "Dashboards", needed: 2, current: 0, evidence: "" },
];

const AMARA_PROJECTS = {
  projects: [{ closesGaps: ["SQL"] }, { closesGaps: ["Dashboards", "Data visualisation"] }].map((p) => ({
    title: "",
    brief: "",
    deliverable: "",
    weeks: 3,
    ...p,
  })),
};

const NOTE = "Example: Amara is fictional.";

/**
 * "Not sure what to make? Build your roadmap." (decision 0033, beat six): the way in for someone with
 * nothing to show yet. The real radar beside the real way into the builder, the job field (StartForm).
 * Its button is ink: the page's one mint action is the hero's.
 */
export function SkillsGapExample() {
  return (
    <section aria-labelledby="gaps-example" className="border-t border-line bg-surface">
      <div className="mx-auto grid max-w-[72rem] gap-12 px-4 py-20 sm:px-8 lg:grid-cols-2 lg:items-center lg:gap-12 lg:py-28">
        <div>
          <Heading level={2} type="display-2" id="gaps-example">
            Not sure what to make? Build your roadmap.
          </Heading>
          <Text as="p" display="block" type="large" color="secondary" className="mt-5 max-w-[34rem]">
            Free. Say which job you want and see what it asks for and where you stand, with no account. For the
            project ideas that would close the gaps, we ask for your name and email.
          </Text>
          <Text as="p" display="block" color="secondary" className="mt-3 max-w-[34rem]">
            {SOURCING_LINE}
          </Text>
          <div className="mt-8">
            <StartForm id="start-roadmap" tone="band" />
          </div>
        </div>
        {/* A card that lies in the page: the satin finish's ground and soft shadow, read from the theme (decision 0034). */}
        <div className="min-w-0 rounded-[var(--radius)] border border-line bg-surface [background-image:var(--exhbt-finish-surface)] shadow-[var(--exhbt-shadow-rest)] p-5 sm:p-6">
          <SkillRadar title="Amara, against a junior data analyst job" skills={radarSkills(AMARA, AMARA_PROJECTS)} showAfter note={NOTE} />
        </div>
      </div>
    </section>
  );
}
