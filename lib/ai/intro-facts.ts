import { exhbtSummary, filledFlow, plain, type ExhbtDoc } from "../exhbt/blocks";
import { flowShown } from "../exhbt/formats";
import { storyOf } from "../exhbt/story";
import { PROFILE_LIMITS } from "../portfolio-profile";
import { aimWords, lineProblem, sameStem, tidyLine, wordsOf } from "./line-checks";

/**
 * What "Suggest an intro" may draw on, and the lines the stand-in makes of it (decision 0042). Pure, so the server,
 * the scripts and the tests share it. The request itself is ./portfolio-intro.ts.
 */

/** Everything a line may say. All of it was typed or uploaded by the person, and all of it is what they have done: what they want is the aim. */
export type IntroFacts = {
  name: string;
  headline: string;
  location: string;
  /** "Recently graduated" and similar, from the roadmap builder. */
  situation: string;
  education: string;
  skills: string;
  /** The start of their CV, as they gave it. */
  cv: string;
  /** The exhbts they have done the work for (introProjects). */
  projects: IntroProject[];
};
export type IntroProject = {
  title: string;
  context: string;
  summary: string;
  /** The line under its title, sent only for a published exhbt with no summary. */
  about?: string;
  /** What they did, step by step, without what it found: the page prints that itself, so a line about them starts here. */
  did?: string;
  /** Their own part, where others worked on it too. */
  part?: string;
  skills: string[];
};

/** How much of the CV goes in. The top of a CV carries the summary and the latest study and work. */
export const MAX_CV_CHARS = 4_000;
/** The most exhbts sent. */
const MAX_PROJECTS = 8;

/**
 * The exhbts that hold work the person has done, as the AI sees them: the live copy, else the working one. An
 * unpublished one with no summary (nothing written on what it found) is left out: an exhbt started from a roadmap idea
 * has a title, a brief and skills before any of the work is done, and sent as a project it would read as one.
 */
export function introProjects(exhbts: readonly { doc: ExhbtDoc; published: ExhbtDoc | null }[]): IntroProject[] {
  return exhbts
    .map(({ doc, published }) => {
      const d = published ?? doc;
      const summary = exhbtSummary(d);
      const about = published && !summary ? plain(d.gap).trim() : "";
      const flow = flowShown(d) ? filledFlow(d.flow) : [];
      const did = storyOf(flow)
        .steps.map(({ at }) => [flow[at]!.step.trim(), flow[at]!.detail?.trim()].filter(Boolean).join(", "))
        .join("; ");
      const part = (d.myRole ?? "").trim();
      return { live: published !== null, project: { title: d.title.trim(), context: d.context.trim(), summary, ...(about ? { about } : {}), ...(did ? { did } : {}), ...(part ? { part } : {}), skills: d.skills } };
    })
    .filter(({ live, project }) => project.title && (live || project.summary))
    .map(({ project }) => project)
    .slice(0, MAX_PROJECTS);
}

/** The facts as the AI reads them. The figure check reads the same text, so a line can only use a figure the AI was given. */
export function factsAsText(f: IntroFacts): string {
  const line = (label: string, v: string) => (v.trim() ? `${label}: ${v.trim()}` : null);
  return [
    line("Name", f.name),
    line("Headline", f.headline),
    line("Based in", f.location),
    line("Where they are now", f.situation),
    line("Education", f.education),
    line("Skills they listed", f.skills),
    f.projects.length
      ? `Projects:\n${f.projects
          .map((p) => [`- Title: ${p.title}`, line("  Context", p.context), line("  What it is about", p.about ?? ""), line("  What they did", p.did ?? ""), line("  Their own part, others did the rest", p.part ?? ""), line("  What it found", p.summary), line("  Skills", p.skills.join(", "))].filter(Boolean).join("\n"))
          .join("\n")}`
      : null,
    f.cv.trim() ? `CV (start):\n${f.cv.trim().slice(0, MAX_CV_CHARS)}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

/** True when there is enough to write from: something they have done, studied or can do. */
export function hasIntroFacts(f: IntroFacts): boolean {
  return Boolean(f.education || f.cv || f.skills || f.projects.length || f.headline);
}

const listed = (items: readonly string[]) => (items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

/**
 * The development and test stand-in: up to three lines put together from the facts, so the flow can be tried without
 * a key. The project that shares most words with the aim comes first, and each line leads with something else.
 */
export function standInLines(f: IntroFacts, aim: string): string[] {
  const rules = { facts: factsAsText(f), aim, words: PROFILE_LIMITS.suggestedIntroWords };
  const wanted = aimWords(aim);
  const nearness = (p: IntroProject) => {
    const words = wordsOf([p.title, p.context, p.about ?? "", p.summary, ...p.skills].join(" "));
    return wanted.filter((a) => words.some((w) => sameStem(w, a))).length;
  };
  const projects = f.projects.map((p, i) => ({ p, i, near: nearness(p) })).sort((a, b) => b.near - a.near || a.i - b.i);
  // What each project can say, best first: what it found, what it took, what it asked.
  const says = projects.map(({ p }) =>
    [
      p.summary,
      p.skills.length ? `I used ${listed(p.skills.slice(0, 3))} ${p.context ? `for my ${p.context}` : "in one project"}` : "",
      p.skills.length ? `I used ${listed(p.skills.slice(0, 2))} in one project` : "",
      `I wrote up “${p.title}”`,
    ]
      .map(tidyLine)
      .filter((line) => !lineProblem(line, rules)),
  );
  const skills = [...new Set(f.projects.flatMap((p) => p.skills))].slice(0, 3);
  const studied = f.education.split(/[.\n]/)[0]!.trim().replace(/^I studied /i, "");
  const others = [
    f.projects.length > 1 && skills.length ? `My projects use ${listed(skills)}` : "",
    studied ? `I studied ${studied}` : "",
    f.headline,
    f.skills ? `I know ${listed(f.skills.split(/[,\n]/).map((s) => s.trim()).filter(Boolean).slice(0, 3))}` : "",
  ];
  return [...says.map((s) => s[0] ?? ""), ...others, ...says.flatMap((s) => s.slice(1))].filter(Boolean);
}
