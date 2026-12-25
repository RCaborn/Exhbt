import { APEX } from "./hosts";

/**
 * Anonymous page views (decision 0021). A view is a path with nothing personal in it, the site
 * that sent the visitor, and whether it was a portfolio. No cookie, no IP, no user agent and no
 * signed-in user are stored. These helpers clean what the browser sends; /api/pv uses them and
 * nothing is trusted from the client.
 */

/** Pages that are not counted: the admin panel, the API and the dev, auth and build routes. */
const SKIP = ["/admin", "/api", "/dev", "/auth", "/_next"];
export const isCountedPath = (path: string) => !SKIP.some((p) => path === p || path.startsWith(`${p}/`));

/** A segment that is, or may be, someone's own id: a UUID, a number, or a short code with a digit in it. */
const idLike = (seg: string) => /^[0-9a-f]{8}-[0-9a-f-]{20,}$/i.test(seg) || /^\d+$/.test(seg) || (seg.length >= 8 && /\d/.test(seg) && /^[a-z0-9_-]+$/i.test(seg));

/**
 * The path as stored: pathname only, ids replaced with ":id" so a person's roadmap or exhbt link
 * never becomes a row. A portfolio is stored as "/" or "/:page", never under the person's name.
 * Null when the path should not be counted.
 */
export function cleanPath(raw: unknown, portfolioHost: boolean): { path: string; isPortfolio: boolean } | null {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//")) return null;
  const pathname = raw.split(/[?#]/)[0]!.slice(0, 200);
  if (!isCountedPath(pathname)) return null;
  const segs = pathname.split("/").filter(Boolean);
  // On localhost and previews a portfolio is /p/<name>/<page>.
  const viaP = segs[0] === "p";
  if (portfolioHost || viaP) {
    const rest = viaP ? segs.slice(2) : segs;
    return { path: rest.length === 0 ? "/" : "/:page", isPortfolio: true };
  }
  const out = segs.map((s, i) => (idLike(s) || (segs[0] === "r" && i === 1) ? ":id" : s.toLowerCase().slice(0, 60)));
  return { path: `/${out.join("/")}`, isPortfolio: false };
}

const HOST_RE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;

/** The referring site's name ("google.com"), or "" for none, ourselves, or anything that is not a plain hostname. */
export function cleanReferrerHost(raw: unknown, ownHost?: string): string {
  if (typeof raw !== "string") return "";
  const h = raw.trim().toLowerCase().replace(/^www\./, "").slice(0, 100);
  if (!HOST_RE.test(h)) return "";
  if (h === APEX || h.endsWith(`.${APEX}`) || h === (ownHost ?? "").replace(/^www\./, "")) return "";
  return h;
}

/** CUBOT makes phones. (Taken out first and not written as a look behind, which older Safari can't read: this file reaches the browser.) */
const PHONES = /cubot/gi;
/** Obvious robots and link-preview fetchers. A visitor with no user agent is skipped too. WhatsApp's preview starts with the
    app's own name; a browser opened from WhatsApp starts "Mozilla/5.0", as every browser does. */
const BOT = /bot|crawl|spider|preview|slurp|facebookexternalhit|lighthouse|pingdom|uptimerobot|monitor|^whatsapp\//i;
export const isBot = (ua: string | null) => !ua || BOT.test(ua.replace(PHONES, ""));

/** The browser asks not to be tracked. The page's own script looks too, but some browsers and add-ons send only the header. */
export const asksNotToBeCounted = (headers: Pick<Headers, "get">): boolean => headers.get("dnt") === "1" || headers.get("sec-gpc") === "1";

/**
 * Whether opening a job link's page is a visit to count (loadJobLink). These are not: a robot, or a chat drawing a preview
 * of a link that was only pasted; a page fetched before anybody pressed; and a move inside the site, such as going back
 * from a project, which is the same visit. A browser that says nothing of these is counted. Prerendering is counted: the
 * person has typed the address. Its owner opening the link is counted too, since nothing here says who is looking.
 */
export function isVisit(headers: Pick<Headers, "get">): boolean {
  if (isBot(headers.get("user-agent"))) return false;
  const fetched = headers.get("sec-fetch-dest"),
    ahead = headers.get("sec-purpose") ?? headers.get("purpose") ?? "";
  if (fetched && fetched !== "document") return false;
  return !/prefetch/i.test(ahead) || /prerender/i.test(ahead);
}

/**
 * A crude per-connection limit, kept in this process's memory only (nothing is written down), so
 * one connection cannot fill the table. Allows `limit` views a minute.
 */
const seen = new Map<string, { n: number; resetAt: number }>();
export function allowView(key: string, limit: number, now = Date.now()): boolean {
  if (seen.size > 5000) for (const [k, v] of seen) if (v.resetAt <= now) seen.delete(k);
  const cur = seen.get(key);
  if (!cur || cur.resetAt <= now) {
    seen.set(key, { n: 1, resetAt: now + 60_000 });
    return true;
  }
  cur.n += 1;
  return cur.n <= limit;
}
