import { SkillRadar } from "@/components/charts/SkillRadar";
import type { Project } from "@/lib/ai/schemas";
import { GAP_LEVELS, GAPS_NOTE, GAPS_TITLE } from "@/lib/front/gaps-example";
import { radarSkills } from "@/lib/roadmap/skills";

/**
 * The example's radar on its card: the same single radar as a real roadmap, with the Now / After the projects switch, and the
 * after levels by the same rule (lib/roadmap/skills.ts). `ideas` are the projects After counts as done.
 *
 * The card lies in the page: the satin finish's ground and soft shadow, read from the theme (decision 0034). Kept out of search
 * snippets, its note with it (decision 0038).
 */
export function ExampleRadar({ ideas }: { ideas: Project[] }) {
  return (
    <div data-nosnippet="" className="min-w-0 rounded-[var(--radius)] border border-line bg-surface [background-image:var(--exhbt-finish-surface)] shadow-[var(--exhbt-shadow-rest)] p-5 sm:p-6">
      <SkillRadar title={GAPS_TITLE} skills={radarSkills(GAP_LEVELS, { projects: ideas })} showAfter note={GAPS_NOTE} />
    </div>
  );
}
