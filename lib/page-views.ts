/**
 * Who and what isn't counted: the pages left out, robots, browsers that ask not to be tracked, and too many from one
 * connection (decisions 0021 and 0061). What is kept of a view that is counted is lib/page-counts.ts.
 */

/** Pages that are not counted: the admin panel, the API and the dev, auth and build routes. */
const SKIP = ["/admin", "/api", "/dev", "/auth", "/_next"];
export const isCountedPath = (path: string) => !SKIP.some((p) => path === p || path.startsWith(`${p}/`));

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
