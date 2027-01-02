import { APEX, parseHost } from "./hosts";
import { NO_SUCH_PAGE, ourPage } from "./our-pages";
import { isCountedPath } from "./page-views";

/**
 * WHAT ONE PAGE VIEW KEEPS (decisions 0021 and 0061), worked out here from what a browser sends to /api/pv. Nothing is
 * believed as it comes: a page is one from our own list (./our-pages.ts), a site is a plain name, and a link's name is
 * one we gave. No cookie, address, browser, account or number for a visit is kept.
 *
 *   path         the page. A person's own page is "/" or "/:page" with is_portfolio, never under their name
 *   from         the page of ours they were on just before; "" for none, "?" when it was ours but we can't tell which
 *   referrer     the site that sent them, on a visit's first page
 *   via          the name in the link they pressed, where we gave it one (?via=poster-leeds), on a visit's first page
 *   missing      true for our "not found" page
 *
 * A press that leads to our other host keeps `from` and `to`, since the page it opens can't say where it came from.
 */
export type PageView = { path: string; is_portfolio: boolean; from: string; referrer: string; via?: string; missing?: true };
export type PagePress = { from: string; to: string };

/** What the browser sends: the page, the page before, the site that sent them, the link's name, whether the page was missing, and where a press leads. */
export type Sent = { p?: unknown; f?: unknown; r?: unknown; v?: unknown; m?: unknown; t?: unknown };

/** `from` for a page of ours we can't name. */
export const UNKNOWN_PAGE = "?";
/** `from` and `to` for a person's own page, whichever page of whoever's it was. */
export const PERSONS_PAGE = "portfolio";
export { NO_SUCH_PAGE };

/** The page as kept, or null when it isn't one to count. */
export function cleanPath(raw: unknown, portfolioHost: boolean): { path: string; isPortfolio: boolean } | null {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//")) return null;
  const pathname = raw.split(/[?#]/)[0]!.slice(0, 200);
  if (!isCountedPath(pathname)) return null;
  const segs = pathname.split("/").filter(Boolean);
  // On localhost and previews a portfolio is /p/<name>/<page>.
  const viaP = segs[0] === "p";
  if (portfolioHost || viaP) return { path: (viaP ? segs.length <= 2 : segs.length === 0) ? "/" : "/:page", isPortfolio: true };
  return { path: ourPage(pathname), isPortfolio: false };
}

/** A page as `from` and `to` name it. */
const nameOf = (page: { path: string; isPortfolio: boolean }): string => (page.isPortfolio ? PERSONS_PAGE : page.path);

const HOST_RE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;
const bareHost = (h: string): string => h.trim().toLowerCase().replace(/^www\./, "").slice(0, 100);
const isOurs = (h: string, ownHost?: string): boolean => h === APEX || h.endsWith(`.${APEX}`) || h.endsWith(".localhost") || h === bareHost(ownHost ?? "");

/** The referring site's name ("google.com"), or "" for none, ourselves, or anything that is not a plain hostname. */
export function cleanReferrerHost(raw: unknown, ownHost?: string): string {
  if (typeof raw !== "string") return "";
  const h = bareHost(raw);
  return HOST_RE.test(h) && !isOurs(h, ownHost) ? h : "";
}

/** Where we send somebody and they come back: logging in with Google, by way of Supabase, and paying. They were with us just before. */
const THERE_AND_BACK = /^(accounts\.google\.com|[a-z0-9]+\.supabase\.co|(checkout|billing)\.stripe\.com)$/;

/** The page before. A page of ours we can't name is "?", so it is never counted as somebody who came from outside. */
export function cleanFrom(from: unknown, referrer: unknown, portfolioHost: boolean, ownHost?: string): string {
  if (typeof from === "string" && from) {
    const page = cleanPath(from, portfolioHost);
    return page ? nameOf(page) : UNKNOWN_PAGE;
  }
  if (typeof referrer !== "string") return "";
  const h = bareHost(referrer);
  if (THERE_AND_BACK.test(h)) return UNKNOWN_PAGE;
  if (!isOurs(h, ownHost)) return "";
  return parseHost(h).kind === "portfolio" ? PERSONS_PAGE : UNKNOWN_PAGE;
}

/**
 * The names we have given links, as in ?via=poster-leeds. Add one here before its link goes out: small letters, digits and
 * hyphens, 24 at most, and never a person's name. Anybody can write a word after ?via=, so only these are kept.
 */
export const LINK_NAMES: readonly string[] = ["poster-leeds"];
export const cleanVia = (raw: unknown): string => (typeof raw === "string" && LINK_NAMES.includes(raw) ? raw : "");

/** Views, presses, the opening of an affiliate's link and a landing page's new account are kept by the hour, so a time can't be laid beside the moment somebody made an account. Both stores ask here. */
const BY_THE_HOUR = ["page_view", "page_next", "affiliate_opened", "affiliate_started", "landing_signup"];
export const hourOf = (at: string | number = Date.now()): string => `${new Date(at).toISOString().slice(0, 13)}:00:00.000Z`;
export const keptAt = (name: string): string | null => (BY_THE_HOUR.includes(name) ? hourOf() : null);

/** The view to keep, or null. `host` is the page's own, from the request's Origin. */
export function viewFrom(sent: Sent, host: string): PageView | null {
  const portfolio = parseHost(host).kind === "portfolio";
  const page = cleanPath(sent.p, portfolio);
  if (!page) return null;
  const from = cleanFrom(sent.f, sent.r, portfolio, host);
  const via = from ? "" : cleanVia(sent.v);
  return { path: page.path, is_portfolio: page.isPortfolio, from, referrer: cleanReferrerHost(sent.r, host), ...(via && { via }), ...(sent.m === 1 && { missing: true as const }) };
}

/** The press to our other host to keep, or null unless both of its pages are ones we count. */
export function pressFrom(sent: Sent, host: string): PagePress | null {
  const from = cleanPath(sent.f, parseHost(host).kind === "portfolio");
  const to = cleanPath(sent.t, false);
  return from && to ? { from: nameOf(from), to: nameOf(to) } : null;
}
