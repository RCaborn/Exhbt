import "server-only";
import { headers } from "next/headers";
import { findingsOf, plain, type ExhbtDoc } from "./exhbt/blocks";
import { looksLikeFileId } from "./exhbt/doc-files";
import { signedFileUrl } from "./files";
import type { TileProject } from "@/components/portfolio/tiles/tile-ctx";
import { tileOf } from "./tiles/tile";
import { parseHost } from "./hosts";
import { isCounted } from "./opened/counted";
import { isVisit } from "./page-views";
import { stepLines, stepWords } from "./exhbt/story";
import { publicPicks, type PublicPick } from "./jobs/pick";
import type { MatchCandidate } from "./jobs/rank";
import { canMakeJobLinks, visibleOnPortfolio } from "./plan-rules";
import { homeProject, type HomeProject } from "./portfolio-home";
import { ENTITLEMENTS } from "./entitlements";
import { personFrom, type PortfolioPerson } from "@/components/portfolio/PortfolioPage";
import { EXTRA_SECTIONS, publicLayout, sectionsOf, type PortfolioLayout, type SectionKey } from "./portfolio-layout";
import { themeFor } from "./every-theme";
import type { PortfolioTheme } from "./portfolio-themes";
import { getStore, type ExhbtRecord, type JobLink } from "./store";

/**
 * Per-job links (docs/phase-2.md section 8, decision 0008): what the matcher may pick from,
 * and everything the public page needs. The public page is always noindex, counts views
 * without cookies, and shows only published copies of exhbts the person's plan still shows.
 */

/** A picked exhbt as the job page shows it: its live copy, its address on the portfolio, and what its tile adds when the link has it (publicPicks). */
export type JobLinkItem = { id: string; slug: string; doc: ExhbtDoc; reason: string; project: HomeProject; tile?: TileProject } & PublicPick;

export type LoadedJobLink = {
  /**
   * The link without what is the owner's only: the advert it was made from, `reasons` and `kept`, which it holds for exhbts
   * it no longer shows, `matched`, `missing`, the `lines` for their CV, and each pick's match and answer (an item carries the match its page prints).
   * The page is handed the whole of this, and in development React writes a server component's props into the page it sends.
   */
  link: Omit<JobLink, "reasons" | "kept" | "missing" | "matched" | "lines" | "listingText" | "listingUrl">;
  username: string;
  displayName: string;
  photoUrl: string | null;
  /** The person's portfolio look, as the plan still allows it (decision 0016). */
  theme: PortfolioTheme;
  items: JobLinkItem[];
  /** Set when the page is one of tiles (JobLink's `matched`): the person as their own page has them, for the page's top, their words further down and the way to get in touch. */
  about?: JobPageAbout;
  /**
   * Set when the link's owner is shown that it is opened (decision 0059): the owner's name, for the line at the page's foot
   * that says so. The editor and the owner's preview have it too, because they show the page as the employer gets it. Only
   * the public page also carries what counts an opening (JobLinkPage).
   */
  counted?: string;
  /** Where portfolio links point: "" on alex.exhbt.co.uk, "/p/alex" in development and previews. */
  base: string;
};

/** What a job's page of tiles says of the person besides the work: only what their own page shows (decision 0049). */
export type JobPageAbout = { person: PortfolioPerson; sections: SectionKey[]; tiles: PortfolioLayout["tiles"] };

/**
 * Whether an id from a request or an address can be a job link's: a UUID, as every id the store makes is
 * (looksLikeFileId, the store's own check of that shape). Each read of a link by such an id asks this first and
 * gives anything else its answer for a link that isn't theirs, before the store is asked: the Supabase store
 * throws on it at the uuid column, where the stand-in only finds nothing.
 */
export const isJobLinkId = (id: unknown): id is string => typeof id === "string" && looksLikeFileId(id);

/** The person's exhbts a job link may show: live, and within what their plan shows. */
export async function pickableExhbts(userId: string): Promise<ExhbtRecord[]> {
  const store = getStore();
  const [plan, exhbts] = await Promise.all([store.planFor(userId), store.listExhbts(userId)]);
  return visibleOnPortfolio(plan, exhbts);
}

/** What the matcher sees of an exhbt: the published copy only, with its steps when the link's page is to be one of tiles. */
export function toCandidate(e: ExhbtRecord, tiles = false): MatchCandidate {
  const d = e.published ?? e.doc;
  return { id: e.id, title: d.title, context: d.context, skills: d.skills, findings: findingsOf(d).map(plain).filter(Boolean), ...(tiles ? { steps: stepLines(d) } : {}) };
}

async function basePath(username: string): Promise<string> {
  return parseHost((await headers()).get("host")).kind === "portfolio" ? "" : `/p/${username}`;
}

async function assemble(link: JobLink, username: string): Promise<LoadedJobLink | null> {
  const store = getStore();
  const [plan, base] = await Promise.all([store.planFor(link.userId), basePath(username)]);
  const visible = new Map(visibleOnPortfolio(plan, await store.listExhbts(link.userId)).map((e) => [e.id, e]));
  // A page of tiles prints no reason, so none is sent with it.
  const reasonOf = (p: JobLink["picks"][number]) => (link.matched ? "" : p.reason);
  const forParam = `?for=${encodeURIComponent(link.slug)}`;
  const on = link.picks.flatMap((p) => {
    const e = visible.get(p.exhbtId);
    return e?.published && e.slug ? [{ p, id: e.id, slug: e.slug, doc: e.published }] : [];
  });
  // Worked out over the projects on the page, so its first two are the first two a visitor sees.
  const tiles = publicPicks(on.map(({ p }) => p), Object.fromEntries(on.map(({ id, doc }) => [id, { steps: stepWords(doc), skills: doc.skills }])));
  const items = await Promise.all(
    on.map(async ({ p, id, slug, doc }): Promise<JobLinkItem> => {
      // The same card the portfolio home draws; each opens the project with ?for=<link>, so it can offer the way back.
      const card = homeProject(id, doc, `${base}/${slug}${forParam}`);
      const project = card.figure.kind === "image" ? { ...card, imageUrl: await signedFileUrl(card.figure.fileId, link.userId) } : card;
      return { id, slug, doc, reason: reasonOf(p), project, ...(link.matched ? { tile: tileOf(project, doc) } : {}), ...tiles[id] };
    }),
  );
  if (items.length === 0) return null;
  const profile = await store.getPortfolioProfile(link.userId);
  // Left out, so nothing kept for an exhbt taken off the link, no unanswered match, no advert, no line for their CV and not what is missing reaches a visitor's page.
  const shown: LoadedJobLink["link"] & Partial<JobLink> = { ...link, picks: link.picks.map((p) => ({ exhbtId: p.exhbtId, reason: reasonOf(p) })) };
  delete shown.reasons;
  delete shown.kept;
  delete shown.missing;
  delete shown.matched;
  delete shown.lines;
  delete shown.listingText;
  delete shown.listingUrl;
  const displayName = profile.name?.trim() || username;
  const photoUrl = await signedFileUrl(profile.photoFileId, link.userId);
  const layout = publicLayout(profile.layout);
  const about = link.matched && {
    // The words at the top are the link's own (decision 0042), so their page's are left out.
    person: { ...personFrom({ ...profile, username }, displayName, photoUrl, layout), headline: null, bio: null },
    sections: sectionsOf(layout).filter((k) => ENTITLEMENTS[plan].extraTiles || !EXTRA_SECTIONS.includes(k)),
    tiles: layout.tiles,
  };
  return { link: shown, username, displayName, photoUrl, theme: themeFor(profile, plan), items, ...(about ? { about } : {}), base };
}

/**
 * The public job page at <username>/<slug>, or null when there is none to show: no such
 * person or link, the link is off, their plan no longer includes job links, or none of its
 * exhbts is still live. Counts a person's visit (isVisit; a number only: no cookie, nothing about the visitor).
 */
export async function loadJobLink(username: string, slug: string): Promise<LoadedJobLink | null> {
  const found = await liveJobLink(username, slug);
  if (!found) return null;
  const loaded = await assemble(found.link, found.username);
  if (!loaded) return null;
  if (isVisit(await headers())) await getStore().incrementJobLinkViews(found.link.id);
  return withLine(loaded, found.link.userId);
}

/** The owner is shown when the link is opened (decision 0059), so the page says so. Nothing else on it changes. */
async function withLine(loaded: LoadedJobLink, ownerId: string): Promise<LoadedJobLink> {
  return (await isCounted(ownerId)) ? { ...loaded, counted: loaded.displayName } : loaded;
}

/**
 * The link at <username>/<slug> that a visitor could open, or null: no such person or link, it is off, or their plan no
 * longer includes job links. Whether anything on it is still live is `assemble`'s to say.
 */
export async function liveJobLink(username: string, slug: string): Promise<{ link: JobLink; username: string } | null> {
  const store = getStore();
  const found = await store.lookupUsername(username);
  if (!found || "redirectTo" in found) return null;
  const link = await store.getJobLinkBySlug(found.userId, slug);
  if (!link || link.status !== "live") return null;
  // The plan rule applies to the public read as well as to making a link: after a downgrade the page goes dark.
  if (!canMakeJobLinks(await store.planFor(found.userId), 0).ok) return null;
  return { link, username: found.username };
}

/**
 * The owner's preview of one of their links, on or off. No view is counted. Null when the id is not one of their
 * links (someone else's, gone, or one no link can have: isJobLinkId), which the preview answers as not found, as the
 * link's own page does; "empty" when the link is theirs but there is nothing to draw (none of its exhbts is live, or
 * they have no username yet, which publishing needs).
 */
export async function loadJobLinkPreview(id: string, userId: string): Promise<LoadedJobLink | "empty" | null> {
  if (!isJobLinkId(id)) return null;
  const store = getStore();
  const link = await store.getJobLink(id);
  if (!link || link.userId !== userId) return null;
  const { username } = await store.getPortfolioProfile(userId);
  if (!username) return "empty";
  const loaded = await assemble(link, username);
  return loaded ? withLine(loaded, userId) : "empty";
}

/**
 * The way back from a project page opened with `?for=<slug>`: the company and the job page's
 * address, only while that link is live, on a plan that includes job links, and has this exhbt
 * among its picks. Counts no view. Anything else gives null, so a made-up `?for=` shows nothing.
 */
export async function jobLinkBackTarget(username: string, forSlug: string, exhbtId: string): Promise<{ company: string; href: string } | null> {
  const store = getStore();
  const found = await store.lookupUsername(username);
  if (!found || "redirectTo" in found) return null;
  const link = await store.getJobLinkBySlug(found.userId, forSlug);
  if (!link || link.status !== "live" || !link.picks.some((p) => p.exhbtId === exhbtId)) return null;
  if (!canMakeJobLinks(await store.planFor(found.userId), 0).ok) return null;
  return { company: link.company, href: `${await basePath(found.username)}/${link.slug}` };
}
