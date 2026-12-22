import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { SkillRadar } from "@/components/charts/SkillRadar";
import type { SkillLevel } from "@/lib/ai/schemas";
import { SOURCING_LINE } from "@/lib/jobs/claim";
import { radarSkills } from "@/lib/roadmap/skills";
import { StartForm } from "./StartForm";

/**
 * Home page example of the skill radar, for the example portfolio's person (Alex McNeil; lib/exhbt.ts), against a
 * graduate data scientist job. Alex is real; the target job and the levels are made up, and the note under the radar
 * says so. No claim about real users. It is the same single radar as a real roadmap, with the Now / After the
 * projects switch, and the after levels come from the same rule (lib/roadmap/skills.ts). The levels follow the scale
 * in lib/ai/roadmap.ts, and each current level is the lowest the demo's exhbts support: machine learning and Python
 * are the job's core skills and the exhbts report results with them, while no exhbt shows SQL, A/B testing or cloud
 * tools. A/B testing is touched by no project, so it is still short after them.
 */
const ALEX: SkillLevel[] = [
  { skill: "Machine learning", needed: 3, current: 3, evidence: "" },
  { skill: "Python", needed: 3, current: 3, evidence: "" },
  { skill: "Statistics", needed: 2, current: 3, evidence: "" },
  { skill: "SQL", needed: 2, current: 0, evidence: "" },
  { skill: "A/B testing", needed: 2, current: 0, evidence: "" },
  { skill: "Cloud tools", needed: 1, current: 0, evidence: "" },
];

const ALEX_PROJECTS = {
  // Spelt exactly as the skills above.
  projects: [{ closesGaps: ["SQL"] }, { closesGaps: ["Cloud tools"] }].map((p) => ({
    title: "",
    brief: "",
    deliverable: "",
    weeks: 3,
    ...p,
  })),
};

const NOTE = "Example: Alex is real, but the target job and these levels are made up.";

const RADAR_TITLE = "Alex, against a graduate data scientist job";

/**
 * "Build your roadmap if you're not sure what to make." (decision 0033, beat six): the way in for someone with
 * nothing to show yet. The real radar beside the real way into the builder, the job field (StartForm).
 * Its button is ink: the page's one mint action is the hero's.
 */
export function SkillsGapExample() {
  return (
    <section aria-labelledby="gaps-example" className="border-t border-line bg-surface">
      <div className="mx-auto grid max-w-[72rem] gap-12 px-4 py-20 sm:px-8 lg:grid-cols-2 lg:items-center lg:gap-12 lg:py-28">
        <div>
          <Heading level={2} type="display-2" id="gaps-example">
            Build your roadmap if you&rsquo;re not sure what to make.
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
        {/* A card that lies in the page: the satin finish's ground and soft shadow, read from the theme (decision 0034).
            Kept out of search snippets, its note with it (decision 0038). */}
        <div data-nosnippet="" className="min-w-0 rounded-[var(--radius)] border border-line bg-surface [background-image:var(--exhbt-finish-surface)] shadow-[var(--exhbt-shadow-rest)] p-5 sm:p-6">
          <SkillRadar title={RADAR_TITLE} skills={radarSkills(ALEX, ALEX_PROJECTS)} showAfter note={NOTE} />
        </div>
      </div>
    </section>
  );
}
