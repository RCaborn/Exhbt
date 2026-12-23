import type { JobPageData } from "@/components/portfolio/JobLinkView";
import { demoHomeProjects, demoOwner } from "@/lib/exhbt";

/** The lab's job link: the demo's person, with a made-up employer, intro and reasons. The lab page says so above it. */
export function sampleJob(photoUrl: string | null, base: string): Omit<JobPageData, "theme"> {
  const picks: Record<string, string> = {
    "small-planets": "The job asks for someone who can pull a faint signal out of noisy readings.",
    "power-demand": "Their forecasts are made a day ahead, as these are.",
    "galaxy-distances": "It checks a model on galaxies it had never seen, as the advert asks.",
  };
  const projects = demoHomeProjects();
  const chosen = projects.filter((p) => picks[p.id]);
  return {
    displayName: demoOwner.name,
    photoUrl,
    base,
    link: { company: "Harbour Weather", roleTitle: "Junior data scientist", intro: "I test a model on readings it hasn't seen before I trust it. These projects show how." },
    items: (chosen.length ? chosen : projects.slice(0, 3)).map((project) => ({ id: project.id, project, reason: picks[project.id] ?? "It uses the methods the advert lists." })),
  };
}
