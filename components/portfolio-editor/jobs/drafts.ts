import type { JobLinkPageEdit } from "@/app/(app)/job-links/actions";
import type { JobPage, PortfolioData } from "@/app/(app)/portfolio/load";
import type { JobPageData } from "@/components/portfolio/JobLinkView";
import type { TileProject } from "@/components/portfolio/tiles/tile-ctx";
import { EXHBTS_PER_JOB_LINK } from "@/lib/entitlements";
import { cleanJobIntro, jobIntroProblem } from "@/lib/job-link-edit";
import { sameCards } from "@/lib/jobs/cards";
import type { JobPageAbout } from "@/lib/job-links";
import type { Shown } from "@/lib/jobs/phrase";
import { publicPicks } from "@/lib/jobs/pick";
import type { HomeProject } from "@/lib/portfolio-home";
import type { JobLinkPick } from "@/lib/store";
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
  return Object.fromEntries(links.map((l) => [l.id, { picks: l.picks, intro: l.intro, ...(l.lines ? { lines: l.lines } : {}) }]));
}

/**
 * Whether two drafts of one job link's page are the same as the server stores them (app/(app)/job-links/actions.ts,
 * saveJobLinkPage): the same exhbts in the same order, each with the same answer, size and view, and the same intro once
 * tidied (cleanJobIntro). A pick's reason and its match are not compared: the server stores the link's own, never the ones
 * it is sent (nextJobPicks). The lines for the job are compared as they would be kept (sameCards).
 */
export function sameAsStored(a: JobDraft, b: JobDraft): boolean {
  const same = (p: JobLinkPick, q: JobLinkPick) => p.exhbtId === q.exhbtId && EDITED.every((k) => p[k] === q[k]);
  return a.picks.length === b.picks.length && a.picks.every((p, i) => same(p, b.picks[i]!)) && cleanJobIntro(a.intro) === cleanJobIntro(b.intro) && sameCards(a.lines, b.lines);
}

/** What the editor may set on a pick, beside its place. */
const EDITED = ["yes", "size", "shows"] as const;
/**
 * A draft's picks as they are sent. An answer, a size or a view goes only when it isn't what this window last knew the
 * server to have (`known`: what the server said it has, and what was sent and never answered), and as null only when it
 * was taken away here. What isn't sent stays as it is stored (editExtras), so a window left open can't put back a match
 * the student cleared in another. A pick this window hasn't sent before goes with what it has.
 */
export function picksToSend(d: JobDraft, ...known: (JobDraft | undefined)[]): JobLinkPageEdit["picks"] {
  if (!d.picks.some((p) => EDITED.some((k) => p[k] !== undefined)) && !known.some((k) => k?.picks.some((p) => EDITED.some((e) => p[e] !== undefined)))) return d.picks;
  return d.picks.map((p) => {
    const was = known.flatMap((k) => k?.picks.filter((q) => q.exhbtId === p.exhbtId) ?? []);
    const changed = EDITED.filter((k) => (was.length ? was.some((q) => q[k] !== p[k]) : p[k] !== undefined));
    return { exhbtId: p.exhbtId, reason: p.reason, ...Object.fromEntries(changed.map((k) => [k, p[k] ?? null])) };
  });
}

/** A draft as it is sent. The lines for the job go only when they aren't what this window last knew the server to have, so one left open puts no older ones back. */
export function editToSend(d: JobDraft, ...known: (JobDraft | undefined)[]): JobLinkPageEdit {
  const was = known.filter((k) => k !== undefined);
  return { picks: picksToSend(d, ...known), intro: d.intro, ...(d.lines && (was.length === 0 || was.some((k) => !sameCards(k.lines, d.lines))) ? { lines: d.lines } : {}) };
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
 * The picks with a live exhbt added at the end, unless it is picked already or the page is full. `again` is the pick as
 * the link has it (pickAgain), which the server stores, so the page shows it whole at once.
 */
export function addPick(d: JobDraft, id: string, again: JobLinkPick = { exhbtId: id, reason: "" }): JobDraft {
  if (d.picks.some((p) => p.exhbtId === id) || d.picks.length >= EXHBTS_PER_JOB_LINK) return d;
  return { ...d, picks: [...d.picks, again] };
}

/** The picks with the student's answer to one match. */
export const answerPick = (d: JobDraft, id: string, yes: boolean): JobDraft => (d.picks.some((p) => p.exhbtId === id && p.yes !== yes) ? { ...d, picks: d.picks.map((p) => (p.exhbtId === id ? { ...p, yes } : p)) } : d);

/** The picks in the order they were matched to the advert, any picked since after them. */
function asMatched(picks: readonly JobLinkPick[], matched: readonly string[]): JobLinkPick[] {
  const at = (p: JobLinkPick) => (matched.includes(p.exhbtId) ? matched.indexOf(p.exhbtId) : matched.length);
  return [...picks].sort((a, b) => at(a) - at(b));
}
/** Whether the student has changed what the advert gave: the order, a size, or what a tile shows. A pick taken out or added isn't one. */
export const overruled = (d: JobDraft, matched: readonly string[] | undefined): boolean =>
  Boolean(matched) && (d.picks.some((p) => p.size !== undefined || p.shows !== undefined) || asMatched(d.picks, matched!).some((p, i) => p !== d.picks[i]));
/** The advert's order and sizes back. The answers to the matches stay. */
export const advertsOrder = (d: JobDraft, matched: readonly string[]): JobDraft => ({
  ...d,
  picks: asMatched(d.picks, matched).map((p) => {
    const next = { ...p };
    delete next.size;
    delete next.shows;
    return next;
  }),
});

/**
 * Each live exhbt's steps and skills, which its matches are held to (pairsNow in lib/jobs/phrase.ts), as the public page's loader takes
 * them: with each step's detail, which led some steps until 24 Dec 2026, so a match stored then may quote it (stepWords in lib/exhbt/story.ts).
 */
export function shownOf(data: PortfolioData): Record<string, Shown> {
  const steps = ({ tile }: PortfolioData["visitor"]["published"][number]) => (tile ? [...tile.work.steps, ...(tile.story?.steps ?? []).flatMap((s) => [s.beside, ...s.more]).filter(Boolean)] : []);
  return Object.fromEntries(data.visitor.published.map((p) => [p.id, { steps: steps(p), skills: p.home.skills ?? [] }]));
}

/** What a page of tiles is drawn from besides the picks: each live exhbt's tile, what its matches are held to, and what the page says of the person (visitorHome). */
export type Tiled = { tiles: Map<string, Omit<TileProject, "project">>; shown: Record<string, Shown>; about: JobPageAbout };
export const tilesOf = (data: PortfolioData): Tiled["tiles"] => new Map(data.visitor.published.flatMap((p) => (p.tile ? [[p.id, p.tile] as const] : [])));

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
export type CardCache = Map<string, { home: HomeProject; href: string | null; project: HomeProject; tile?: TileProject }>;

/**
 * The page as JobLinkView draws it. `cards` keeps each pick's card from one draw to the next while the exhbt
 * and the link's address are the same, so a key typed in the intro draws no card again (the card is memoised).
 */
export function jobPageOf(
  link: Pick<JobPage, "company" | "roleTitle" | "slug" | "matched" | "opened">,
  draft: JobDraft,
  live: Map<string, HomeProject>,
  person: { name: string; username: string | null; photoUrl: string | null; base: string },
  theme: PortfolioTheme,
  cards: CardCache,
  /** For a page of tiles (tiledOf). */
  tiled?: Tiled,
): JobPageData {
  // As the public page works them out: over the picks that are on the page (assemble in lib/job-links.ts).
  const tiles = link.matched && tiled ? publicPicks(draft.picks.filter((p) => live.has(p.exhbtId)), tiled.shown) : {};
  const items = draft.picks.flatMap((p) => {
    const home = live.get(p.exhbtId);
    if (!home) return [];
    const href = forLink(home.href, link.slug);
    let card = cards.get(p.exhbtId);
    if (!card || card.home !== home || card.href !== href) {
      const project = { ...home, href };
      const tile = tiled?.tiles.get(p.exhbtId);
      card = { home, href, project, ...(tile ? { tile: { ...tile, project } } : {}) };
      cards.set(p.exhbtId, card);
    }
    return [{ id: p.exhbtId, reason: p.reason, project: card.project, ...(card.tile ? { tile: card.tile } : {}), ...tiles[p.exhbtId] }];
  });
  const displayName = person.name.trim() || person.username || "";
  return {
    link: { company: link.company, roleTitle: link.roleTitle, intro: draft.intro },
    displayName,
    // The line at the foot that tells the employer, where their page has it (decision 0059).
    ...(link.opened ? { counted: displayName } : {}),
    photoUrl: person.photoUrl,
    theme,
    items,
    ...(link.matched && tiled ? { about: tiled.about } : {}),
    base: person.base,
  };
}

/** Picks whose exhbt is no longer live: the public page leaves them out, so only the owner sees them, to take out. */
export function goneOf(draft: JobDraft, live: Map<string, HomeProject>): string[] {
  return draft.picks.filter((p) => !live.has(p.exhbtId)).map((p) => p.exhbtId);
}
