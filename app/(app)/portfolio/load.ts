import "server-only";
import { aimOf, type AimFrom } from "@/lib/aim";
import { joinRequestsFor } from "@/lib/duplicates";
import { ENTITLEMENTS, PLAN_NAMES, type Plan } from "@/lib/entitlements";
import { signedFileUrl } from "@/lib/files";
import { canClaimLink } from "@/lib/link-rules";
import {
  canMakeJobLinks,
  canPublish as publishVerdict,
  canUseExtraTiles,
  canUseTheme,
  customisableExhbts,
  getPlan,
  limitsFor,
  roomToStart,
  visibleOnPortfolio,
} from "@/lib/plan";
import { knewOldNames } from "@/lib/new-names";
import { linesHere, openedHere, refreshHere, tilesHere } from "@/lib/pages-here-server";
import { FREE_STAYS_PRIVATE } from "@/lib/payments";
import type { CustomiseState } from "@/lib/portfolio-customise";
import { folderHere } from "@/lib/folder-here-server";
import { openedOf } from "@/lib/opened/server";
import { saidShort } from "@/lib/opened/words";
import { portfolioHref } from "@/lib/portfolio-links";
import { homeProject, type HomeProject } from "@/lib/portfolio-home";
import { EXTRA_SECTIONS, sectionsOf, TILE_KINDS } from "@/lib/portfolio-layout";
import { draftFromProfile } from "@/lib/portfolio-profile";
import { NEW_DEFAULT_THEME, NEW_THEMES, themeById, themeFor, THEMES_IN } from "@/lib/every-theme";
import { startOpen } from "@/lib/start-switch-server";
import { startsOnNew, themesOffered } from "@/lib/themes-here-server";
import { getStore, type ExhbtRecord, type JobLink, type JobLinkPick } from "@/lib/store";
import { paymentsOpen } from "@/lib/stripe";
import { looksFor, updateFor, type Update } from "@/lib/updates";
import type { ExhbtDoc } from "@/lib/exhbt/blocks";
import { thingsLeft, type Left } from "@/lib/exhbt/numbers";
import type { TileProject } from "@/components/portfolio/tiles/tile-ctx";
import { tileOf } from "@/lib/tiles/tile";
import { rowsFileOf } from "@/lib/graph-recipe";
import type { BuilderProps } from "./Builder";
import type { BuilderProject, ThemeLock } from "./steps";

/*
 * Everything `/portfolio` loads for a person (decision 0031): what the step builder has always been
 * given (`builder`, built exactly as page.tsx built it), and what only the one-page editor draws (the
 * owner-only tiles, the Add tile's count, what "See as a visitor" shows, the team notice and the Job
 * links menu). page.tsx calls it for both, so the two builders can never be given different pages.
 * No figure is written here: every number comes from lib/entitlements.ts through the plan rules.
 */

/** On a paid plan, an exhbt the page does not arrange: a draft, or one over the plan's limit. Drawn from its working copy. Empty on Free, where every exhbt is arranged. */
export type OwnerOnlyExhbt = {
  id: string;
  title: string;
  home: HomeProject;
  why: "draft" | "over-limit";
  /** What an AI draft still has to have checked, as BuilderProject's `left`. */
  left: Left | null;
};

/**
 * The Add tile's words: how many exhbts the plan holds and whether there is room, as the person is told it now
 * (roomToStart in lib/plan.ts: while nobody can pay, a full plan's reason offers no bigger plan and has no `upgradeTo`).
 */
export type AddRoom =
  | { ok: true; used: number; limit: number; planName: string }
  | {
      ok: false;
      used: number;
      limit: number;
      planName: string;
      reason: string;
      upgradeTo?: Plan;
      /**
       * What the tile says while nobody has tried to start another, where that differs from `reason`: on Free at its
       * limit while nobody can pay, that only the person can see their exhbts (FREE_STAYS_PRIVATE), and not to delete the
       * one they have just made. The reason is given once a start is refused (`?full=1`), as the list of exhbts does it
       * (app/(app)/exhbts/page.tsx).
       */
      standing?: string;
    };

/** What "See as a visitor" draws from: the published copies a visitor's page would list (visibleOnPortfolio), before the person's order and hiding are applied. */
export type VisitorSource = {
  publicPlan: boolean;
  /** `tile`: what a wall of tiles draws besides `home` (tileOf, lib/tiles/tile.ts). Only where tiles are offered, or for someone with a job link whose page is one. */
  published: { id: string; home: HomeProject; tile?: Omit<TileProject, "project"> }[];
  /** The draft changed most recently (any exhbt not published), for "Open <title>" when nothing is live yet; its title is null when it has none. */
  newestDraft: { id: string; title: string | null } | null;
};

/** One of the person's job links, as the editor's job pages draw and change it: never the advert it was made from. */
export type JobPage = {
  id: string;
  company: string;
  roleTitle: string;
  slug: string;
  status: "live" | "off";
  viewCount: number;
  /** What the row says of its being opened, in place of its views, where this person has that part (decision 0059). Absent otherwise. */
  opened?: { said: string; ever: boolean };
  intro: string;
  /** In the order the employer sees them. */
  picks: JobLinkPick[];
  /**
   * The reason this link has for each exhbt it shows or has shown (JobLink's `reasons`): what an exhbt picked here again
   * comes back with, which the server stores whatever the editor sends. The owner's own, like everything here.
   */
  reasons: Record<string, string>;
  /** The match, answer, size and view kept for each exhbt taken out, and what no project shows (JobLink's `kept` and `missing`). Absent when there is none. */
  kept?: JobLink["kept"];
  /** The order they were matched in, on a link whose page is one of tiles (JobLink's `matched`). */
  matched?: string[];
  missing?: string;
  /** The lines for this job as they are stored (JobLink's `lines`, decision 0067). Absent until they are written, and wherever `forLines` is. */
  lines?: JobLink["lines"];
  /** Only where this person has the lines for a job: whether the link still has its advert, and whether it is new enough (NEW_DAYS) that they are still at it. */
  forLines?: { advert: boolean; young: boolean };
};

/** How many days a job link is new for: the lines for its job stand open that long, live or not (jobs/JobLines.tsx). */
const NEW_DAYS = 14;

/**
 * The job links the editor draws beside the portfolio (decision 0031: "the job links are all sub portfolios"),
 * newest first. What a job page may show is `visitor.published`: the live exhbts the plan shows, which is what
 * a job link may pick (pickableExhbts) and its public page draws. `room` is canMakeJobLinks with the live count,
 * so "New job link" or the reason it cannot be made; `left` and `limit` are the live links left, from the plan.
 */
export type JobPages = {
  links: JobPage[];
  room: { ok: true } | { ok: false; reason: string; upgradeTo?: Plan };
  left: number;
  limit: number;
};

export type PortfolioData = {
  /** The person's own id: what the editor keeps in the browser for them is kept under it, so it is never offered to anyone else. */
  owner: string;
  /** The server's time when this was read. The editor will not open on data read before its own newest save landed (components/portfolio-editor/pending.ts). */
  loadedAt: string;
  /** Exactly what page.tsx gives Builder today, but `step`. */
  builder: Omit<BuilderProps, "step">;
  /**
   * The job or industry the person wants, as far as we know it (lib/aim.ts aimOf): what they told us here, else their
   * newest roadmap's job, else their page's "Looking for" line. "" and null when none of them says. Only the owner's
   * builder is given it.
   */
  aimKnown: string;
  aimFrom: AimFrom | null;
  ownerOnly: OwnerOnlyExhbt[];
  addRoom: AddRoom;
  visitor: VisitorSource;
  /** Where the browser fetches the rows a tile's graph is drawn from, by their file, when they are too many to send with the page (tiles/rows.ts). Links that work for an hour. */
  graphRows?: Record<string, string>;
  /** How many people are waiting for an answer to join one of the person's exhbts (joinRequestsFor). */
  teamRequests: number;
  /** canMakeJobLinks(plan).ok, for the bar's Job links menu. */
  jobLinks: boolean;
  /** The job links and their room, for the editor's job pages; empty for the step builder. */
  jobPages: JobPages;
  /** Whether the person is an admin, as /admin recognises one: the bar's menu offers an admin the step builder for good (decision 0031, "The admin trial"). */
  admin: boolean;
  /** They had a project before the new names went live, so the old ones are the ones they know (lib/new-names.ts). */
  knewOldNames: boolean;
  /** Those people, until they close the note about it in this browser (its cookie, read by page.tsx; components/portfolio-editor/bar/strip.tsx). */
  namesNote?: boolean;
  /** The person hid the first-run strip in this browser (its cookie, read by page.tsx; components/portfolio-editor/bar/strip.tsx). */
  stripHidden?: boolean;
  /**
   * Whether anyone can pay now (lib/stripe.ts paymentsOpen), read by page.tsx for the editor, which is drawn in the
   * browser. While it is false Free cannot buy an address, so the bar's one green button is the next building step
   * (components/portfolio-editor/bar/EditorBar.tsx, usePrimary). Unset is taken as closed: nothing offers what cannot be bought.
   */
  paymentsOpen?: boolean;
  /** Whether an empty exhbt also offers to start from a folder: the folder import's switch is "on" (decision 0048). */
  folder: boolean;
  /**
   * The refresh to offer them (lib/updates.ts, decision 0055): null when there is none, or once this browser says they have
   * answered it (its cookie, read by page.tsx). Absent while "Refresh your page" is off for them, and then nothing of it is drawn.
   */
  refresh?: Update | null;
};

/** What is left to check on a draft the AI wrote under decision 0048; null for any other project, and for one that is live. */
const leftOf = (e: ExhbtRecord): Left | null => (e.status !== "published" && e.doc.checks ? thingsLeft(e.doc) : null);

/** An exhbt as the home page draws it, from `doc`, with its picture's address signed when its key figure is one. */
async function homeOf(
  e: ExhbtRecord,
  doc: ExhbtDoc,
  href: string | null,
): Promise<HomeProject> {
  const home = homeProject(e.id, doc, href);
  if (home.figure.kind === "image")
    home.imageUrl = await signedFileUrl(home.figure.fileId, e.userId);
  return home;
}

/**
 * How many people are waiting to join one of the person's exhbts. Only the editor's notice reads it, so a
 * failure here (a table the database lacks) is logged and counted as none: it must never cost anyone the page.
 */
async function waitingToJoin(userId: string): Promise<number> {
  try {
    return (await joinRequestsFor(userId)).length;
  } catch (e) {
    console.error(
      "portfolio: could not read the requests to join, so the notice is left out:",
      (e as Error).message,
    );
    return 0;
  }
}

/** The job their newest roadmap was built for, or "". A failure is logged and read as none: it must never cost anyone the page. */
async function roadmapJob(userId: string): Promise<string> {
  try {
    return (await getStore().latestRoadmapFor(userId))?.input.targetRole ?? "";
  } catch (e) {
    console.error("portfolio: could not read the newest roadmap, so its job is left out:", (e as Error).message);
    return "";
  }
}

/**
 * `admin` is isAdmin(user), checked on this request by the page, which decides the builder with it.
 * `editor`: whether the one-page editor is served. Without it (the step builder) only `builder` and the job they want
 * are read, and the editor's own parts are left empty: no requests to join are looked up, and no owner-only tile or
 * visitor's copy is drawn or has its picture signed.
 */
export async function loadPortfolioData(
  userId: string,
  host: string | null,
  admin = false,
  opts: { editor?: boolean } = {},
): Promise<PortfolioData> {
  const editor = opts.editor ?? true;
  const store = getStore();
  // Stamped before anything is read: a save that lands while this loads is then newer than it.
  const loadedAt = new Date().toISOString();
  const [plan, exhbts, profile, teamRequests, links, targetRole] = await Promise.all([
    getPlan(userId),
    store.listExhbts(userId),
    store.getOwnPortfolioProfile(userId),
    editor ? waitingToJoin(userId) : Promise.resolve(0),
    editor ? store.listJobLinks(userId) : Promise.resolve([]),
    roadmapJob(userId),
  ]);
  const goal = aimOf({ told: profile.aim, targetRole, lookingFor: profile.lookingFor });
  const photoUrl = await signedFileUrl(profile.photoFileId, userId);
  const isPublic = ENTITLEMENTS[plan].publicPortfolio;
  const tilesVerdict = canUseExtraTiles(plan);
  const held = isPublic ? null : publishVerdict(plan, exhbts, "");

  // The exhbts the portfolio lists (any exhbt on Free, which can't publish, so there is something to arrange).
  const candidates = customisableExhbts(plan, exhbts);
  // What a wall draws of each project (decision 0050), for the editor: where tiles are offered, and wherever a page of them is already stored.
  const offered = await tilesHere();
  const tiled = editor && (offered || Boolean(profile.layout.hang) || links.some((l) => l.matched));
  const tiles = new Map<ExhbtDoc, Omit<TileProject, "project">>();
  // The page and what a visitor sees are often one copy: it is sent once.
  const tileFor = (home: HomeProject, doc: ExhbtDoc) => {
    if (!tiled) return {};
    if (!tiles.has(doc)) {
      const tile: Partial<TileProject> = tileOf(home, doc);
      delete tile.project;
      tiles.set(doc, tile as Omit<TileProject, "project">);
    }
    return { tile: tiles.get(doc)! };
  };
  const projects: BuilderProject[] = await Promise.all(
    candidates.map(async (e) => {
      const doc = isPublic && e.published ? e.published : e.doc;
      const home = await homeOf(e, doc, "#");
      const published = e.status === "published";
      const live = isPublic && published;
      // The one-page editor marks a draft "Draft" (components/portfolio-editor/tiles/order.ts, arrangedOf's `live`: published,
      // on a public plan), and our checks run at a publish: on the same fact, its band says they will, not that they have
      // (HomeProject's `checked`). Not for the step builder, whose preview draws what it always drew.
      if (editor && !live) home.checked = false;
      return {
        id: e.id,
        title: home.title,
        home,
        published,
        live,
        left: leftOf(e),
        ...tileFor(home, doc),
      };
    }),
  );
  const listed = new Set(projects.map((p) => p.id));
  const unlisted = exhbts.filter((e) => !listed.has(e.id));
  const drafts = unlisted.map((e) => ({
    id: e.id,
    title: e.doc.title.trim() || "Untitled project",
    live: e.status === "published",
  }));

  // Experience and a quote are held, not deleted, when a plan doesn't have them: they come back with the plan.
  const storedSections = sectionsOf(profile.layout);
  const order = projects.map((p) => p.id);
  const sections = storedSections.filter(
    (k) => tilesVerdict.ok || !EXTRA_SECTIONS.includes(k),
  );
  const featured =
    profile.featuredExhbtId && listed.has(profile.featuredExhbtId)
      ? profile.featuredExhbtId
      : null;
  const hidden = candidates.filter((e) => e.hiddenOnPortfolio).map((e) => e.id);
  // A new account that has made nothing yet starts on the new Exhbt; what they press stores it (startPageOnNew).
  const shown = (await startsOnNew(profile, exhbts.length)) ? NEW_DEFAULT_THEME : themeFor(profile, plan);
  const stored = profile.layout.tiles;
  const stateTiles: CustomiseState["tiles"] = tilesVerdict.ok
    ? stored
    : { about: stored.about, education: stored.education, links: stored.links };
  const lookSets = await themesOffered(profile.createdAt);
  // "Refresh your page" is for the one-page editor alone, and there has to be a new look to put on.
  const refreshing = editor && lookSets.includes("new") && (await refreshHere());
  const note = profile.refresh;
  const arrangement: CustomiseState = {
    order,
    sections,
    hidden,
    featured: featured && !hidden.includes(featured) ? featured : null,
    themeId: shown.id,
    header: profile.layout.header,
    tiles: Object.fromEntries(
      TILE_KINDS.filter((k) => stateTiles[k]).map((k) => [k, stateTiles[k]]),
    ) as CustomiseState["tiles"],
    aim: profile.aim,
    // Null where tiles are offered and there is none yet, so Undo of the first size has something to go back to (nextHang).
    ...(profile.layout.hang || (editor && offered) ? { hang: profile.layout.hang ?? null } : {}),
    // The look they came from as their plan draws it, which is all the editor knows of a look. The save puts back what was stored (nextRefresh).
    ...(refreshing ? { refresh: note?.said === "used" ? { ...note, from: themeFor({ themeId: note.from }, plan).id } : (note ?? null) } : {}),
  };

  const locks: Record<string, ThemeLock> = {};
  // By look: a look's colourways come with it.
  for (const t of lookSets.flatMap((set) => THEMES_IN[set])) {
    const v = canUseTheme(plan, t, lookSets);
    if (!v.ok)
      locks[t.look] = {
        reason: v.reason,
        upgradeTo: v.upgradeTo,
        planName: PLAN_NAMES[v.upgradeTo ?? "max"],
      };
  }
  // The new themes this page may draw, all of them where they are offered: browser code has none of its own (lib/every-theme.ts).
  const newThemes = lookSets.includes("new") ? NEW_THEMES : shown.parts ? [shown] : [];
  const refresh = refreshing
    ? updateFor({
        earlier: shown.set === "earlier",
        looks: looksFor(newThemes, locks).length,
        projects: order.length - hidden.length,
        // One that is offered the earlier looks as well was made before the first update, so before any (setsOffered, lib/themes-switch.ts).
        made: lookSets.includes("earlier") ? null : profile.createdAt,
        answered: note?.on ?? null,
      })
    : undefined;
  const storedTheme = themeById(profile.themeId);
  const start = await startOpen();
  const address = canClaimLink(plan, profile.username, start);
  const viewHref = profile.username
    ? portfolioHref(profile.username, host)
    : null;

  // On a paid plan the page arranges only what can be live (customisableExhbts), so a draft or an exhbt
  // over the plan's limit is the owner's alone: drawn after the work from its working copy. On Free every
  // exhbt is arranged, so there is none.
  const ownerOnly: OwnerOnlyExhbt[] =
    editor && isPublic
      ? await Promise.all(
          [...unlisted]
            .sort((a, b) => a.position - b.position)
            .map(async (e) => {
              const home = await homeOf(e, e.doc, null);
              return {
                id: e.id,
                title: home.title,
                home,
                why:
                  e.status === "published"
                    ? ("over-limit" as const)
                    : ("draft" as const),
                left: leftOf(e),
              };
            }),
        )
      : [];

  const limit = limitsFor(plan).exhbts;
  const [room, open, folder] = await Promise.all([roomToStart(plan, exhbts), paymentsOpen(), folderHere()]);
  const count = { used: exhbts.length, limit, planName: PLAN_NAMES[plan] };
  const addRoom: AddRoom = room.ok
    ? { ok: true, ...count }
    : {
        ok: false,
        ...count,
        reason: room.reason,
        upgradeTo: room.upgradeTo,
        standing: !open && !isPublic && exhbts.length === limit ? FREE_STAYS_PRIVATE : undefined,
      };

  const newest = exhbts
    .filter((e) => e.status !== "published")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  const newestDraft =
    editor && newest
      ? { id: newest.id, title: newest.doc.title.trim() || null }
      : null;

  // What a visitor's page would list: the published copies, each linked to its own page as the public page links it.
  const published = !editor
    ? []
    : await Promise.all(
        visibleOnPortfolio(plan, exhbts).map(async (e) => {
          const home = await homeOf(e, e.published!, viewHref ? `${viewHref}/${e.slug}` : "#");
          return { id: e.id, home, ...tileFor(home, e.published!) };
        }),
      );

  const files = [...new Set([...tiles.values()].flatMap((t) => rowsFileOf(t.graph?.recipe) ?? []))];
  const graphRows = Object.fromEntries((await Promise.all(files.map(async (f) => [f, await signedFileUrl(f, userId)] as const))).flatMap(([f, url]) => (url ? [[f, url]] : [])));

  // The job links, with nothing of the advert they were made from (listingText): the editor needs only what their pages draw.
  const activeLinks = links.filter((l) => l.status === "live").length;
  const linkRoom = canMakeJobLinks(plan, activeLinks);
  const linkLimit = limitsFor(plan).jobLinksActive;
  const opened = editor && links.length > 0 && (await openedHere()) ? await openedOf(userId, links) : null;
  const forLines = editor && links.length > 0 && (await linesHere());
  const jobPages: JobPages = {
    links: links.map((l) => ({ id: l.id, company: l.company, roleTitle: l.roleTitle, slug: l.slug, status: l.status, viewCount: l.viewCount, ...(opened ? { opened: { said: saidShort(opened[l.id]!), ever: opened[l.id]!.opened.length > 0 } } : {}), intro: l.intro, picks: l.picks, reasons: l.reasons, ...(l.kept ? { kept: l.kept } : {}), ...(l.matched ? { matched: l.matched } : {}), ...(l.missing ? { missing: l.missing } : {}), ...(forLines ? { ...(l.lines ? { lines: l.lines } : {}), forLines: { advert: Boolean(l.listingText?.trim()), young: Date.now() - Date.parse(l.createdAt) < NEW_DAYS * 86_400_000 } } : {}) })),
    room: linkRoom.ok ? { ok: true } : { ok: false, reason: linkRoom.reason, upgradeTo: linkRoom.upgradeTo },
    left: Math.max(0, linkLimit - activeLinks),
    limit: linkLimit,
  };

  return {
    owner: userId,
    loadedAt,
    knewOldNames: knewOldNames(exhbts),
    builder: {
      initial: { profile: draftFromProfile(profile), arrangement },
      projects,
      drafts,
      photoUrl,
      username: profile.username,
      plan: {
        name: PLAN_NAMES[plan],
        isPublic,
        publishNote:
          held && !held.ok
            ? { reason: held.reason, upgradeTo: held.upgradeTo }
            : null,
        extraTiles: tilesVerdict.ok,
        extraTilesReason: tilesVerdict.ok ? null : tilesVerdict.reason,
        heldTiles:
          !tilesVerdict.ok &&
          storedSections.some((k) => EXTRA_SECTIONS.includes(k)),
        uploadMb: ENTITLEMENTS[plan].uploadMbPerFile,
      },
      addressBlocked: address.ok
        ? null
        : {
            // While Free reserves one address, the plan rule has its own words for someone who has one.
            reason: profile.username && !start
              ? `Changing your address comes with ${PLAN_NAMES.premium}.`
              : address.reason,
            upgradeTo: address.upgradeTo,
          },
      lookSets,
      newThemes,
      locks,
      savedButLocked:
        storedTheme && storedTheme.id !== shown.id ? storedTheme.name : null,
      viewHref,
    },
    aimKnown: goal?.aim ?? "",
    aimFrom: goal?.from ?? null,
    ownerOnly,
    addRoom,
    visitor: { publicPlan: isPublic, published, newestDraft },
    ...(files.length ? { graphRows } : {}),
    teamRequests,
    // Whether the plan has job links at all (the menu shows the links, or the upgrade line).
    jobLinks: canMakeJobLinks(plan, 0).ok,
    jobPages,
    admin,
    folder: folder === "on",
    ...(refresh !== undefined ? { refresh } : {}),
  };
}
