import type { JobPage, PortfolioData } from "@/app/(app)/portfolio/load";
import type { JobPageData } from "@/components/portfolio/JobLinkView";
import { EXHBTS_PER_JOB_LINK } from "@/lib/entitlements";
import { cleanJobIntro, jobIntroProblem } from "@/lib/job-link-edit";
import type { HomeProject } from "@/lib/portfolio-home";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import type { JobDraft, JobDrafts } from "../runtime";

/*
 * A job link's page in the editor, worked out from its draft and what the loader gave (decision 0031: a job
 * link is a version of the portfolio for one job). Pure, with no React in it. The page is drawn by the job
 * page's own renderer (JobLinkView), from exactly what its public page is drawn from: the picks that are live
 * on the portfolio, in the person's order for this job, each as the portfolio's card from its published copy.
 */

/** Each link's draft, as the server has it. */
export function jobDraftsOf(links: readonly JobPage[]): JobDrafts {
  return Object.fromEntries(links.map((l) => [l.id, { picks: l.picks, intro: l.intro }]));
}

/**
 * Whether two drafts of one job link's page are the same as the server stores them (app/(app)/job-links/actions.ts,
 * saveJobLinkPage): the same exhbts in the same order, and the same intro once tidied (cleanJobIntro). A pick's reason
 * is not compared: the server stores the link's own, never the one it is sent (nextJobPicks).
 */
export function sameAsStored(a: JobDraft, b: JobDraft): boolean {
  return a.picks.length === b.picks.length && a.picks.every((p, i) => p.exhbtId === b.picks[i]!.exhbtId) && cleanJobIntro(a.intro) === cleanJobIntro(b.intro);
}

/** What stops the job links' pages being saved (an intro too long), or null: as `problemOf` does for the portfolio. */
export function jobsProblemOf(jobs: JobDrafts): string | null {
  for (const d of Object.values(jobs)) {
    const problem = jobIntroProblem(d.intro);
    if (problem) return problem;
  }
  return null;
}

/** "Northfield Foods · Graduate Operations Analyst": the link's name, as its page and the menu write it. */
export const jobName = (l: Pick<JobPage, "company" | "roleTitle">): string => [l.company, l.roleTitle].map((s) => s.trim()).filter(Boolean).join(" · ");

/** The picks with one moved to `to`; the same draft when it does not move. */
export function movePick(d: JobDraft, id: string, to: number): JobDraft {
  const from = d.picks.findIndex((p) => p.exhbtId === id);
  if (from < 0 || to < 0 || to >= d.picks.length || to === from) return d;
  const picks = [...d.picks];
  const [p] = picks.splice(from, 1);
  picks.splice(to, 0, p!);
  return { ...d, picks };
}

/** The picks without one. */
export function removePick(d: JobDraft, id: string): JobDraft {
  return d.picks.some((p) => p.exhbtId === id) ? { ...d, picks: d.picks.filter((p) => p.exhbtId !== id) } : d;
}

/**
 * The picks with a live exhbt added at the end, unless it is picked already or the page is full. `reason` is the one
 * the link has for it (keptReason), which the server stores, so the page shows it at once.
 */
export function addPick(d: JobDraft, id: string, reason = ""): JobDraft {
  if (d.picks.some((p) => p.exhbtId === id) || d.picks.length >= EXHBTS_PER_JOB_LINK) return d;
  return { ...d, picks: [...d.picks, { exhbtId: id, reason }] };
}

/** Where a pick's card links: its page on the portfolio with `?for=<the link's address>`, as the public job page links it. */
const forLink = (href: string | null, slug: string) => (href && href !== "#" ? `${href}?for=${encodeURIComponent(slug)}` : href);

/**
 * The live exhbts a job link may show, by id: the published copies a visitor's portfolio lists (the loader's
 * `visitor.published`, visibleOnPortfolio), which is what a job link may pick and its public page draws.
 */
export function liveExhbts(data: PortfolioData): Map<string, HomeProject> {
  return new Map(data.visitor.published.map((p) => [p.id, p.home]));
}

/** Each pick's card as last drawn, with what it was made from. */
export type CardCache = Map<string, { home: HomeProject; href: string | null; project: HomeProject }>;

/**
 * The page as JobLinkView draws it. `cards` keeps each pick's card from one draw to the next while the exhbt
 * and the link's address are the same, so a key typed in the intro draws no card again (the card is memoised).
 */
export function jobPageOf(
  link: Pick<JobPage, "company" | "roleTitle" | "slug">,
  draft: JobDraft,
  live: Map<string, HomeProject>,
  person: { name: string; username: string | null; photoUrl: string | null; base: string },
  theme: PortfolioTheme,
  cards: CardCache,
): JobPageData {
  const items = draft.picks.flatMap((p) => {
    const home = live.get(p.exhbtId);
    if (!home) return [];
    const href = forLink(home.href, link.slug);
    let card = cards.get(p.exhbtId);
    if (!card || card.home !== home || card.href !== href) {
      card = { home, href, project: { ...home, href } };
      cards.set(p.exhbtId, card);
    }
    return [{ id: p.exhbtId, reason: p.reason, project: card.project }];
  });
  return {
    link: { company: link.company, roleTitle: link.roleTitle, intro: draft.intro },
    displayName: person.name.trim() || person.username || "",
    photoUrl: person.photoUrl,
    theme,
    items,
    base: person.base,
  };
}

/** Picks whose exhbt is no longer live: the public page leaves them out, so only the owner sees them, to take out. */
export function goneOf(draft: JobDraft, live: Map<string, HomeProject>): string[] {
  return draft.picks.filter((p) => !live.has(p.exhbtId)).map((p) => p.exhbtId);
}
