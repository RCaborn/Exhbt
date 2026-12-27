import { APEX, parseHost } from "../hosts";
import { isBot } from "../page-views";

/**
 * WHEN A JOB LINK HAS BEEN OPENED (decision 0059): the server's rules and nothing else (./server.ts). The browser's
 * are in public/opened.js. No request is read here, so the tests run them as they ship.
 *
 * "Opened" means a person had the page on their screen. Whoever can't be told from a person is in the decision's list.
 */

/** A robot, or a browser that says nobody is looking at it. */
export const isMachine = (ua: string | null): boolean => isBot(ua) || /headless|phantomjs/i.test(ua!);

/**
 * Whose link a request is about, from the page it came from: its origin, which the browser writes, and its path. Null for a
 * page that can't be a job link's. `host` is our own, as the request has it. A person's page is at their own address on
 * the live site, and at /p/<name> on our own origin where names have no address of their own (tests, development, previews).
 */
export function linkFrom(origin: string | null, host: string | null, path: unknown): { username: string; slug: string } | null {
  if (typeof path !== "string" || path.length > 300) return null;
  let from: URL, segs: string[];
  try {
    from = new URL(origin ?? "");
    segs = path.split(/[?#]/)[0]!.split("/").filter(Boolean).map(decodeURIComponent);
  } catch {
    return null;
  }
  const at = parseHost(from.host);
  if (at.kind === "portfolio") return segs.length === 1 ? { username: at.username, slug: segs[0]! } : null;
  const bare = from.hostname.toLowerCase();
  const ours = from.host.toLowerCase() === (host ?? "").toLowerCase() && bare !== APEX && !bare.endsWith(`.${APEX}`);
  return ours && segs.length === 3 && segs[0] === "p" ? { username: segs[1]!, slug: segs[2]! } : null;
}

/* ---------------- What is kept ---------------- */

/** Openings closer together than this are one visit: a reload, a way back from a project, two presses at once. */
export const SAME_VISIT_MS = 30 * 60_000;
export const sameVisit = (last: string, at: string): boolean => Date.parse(at) - Date.parse(last) < SAME_VISIT_MS;

/** Openings as visits, oldest first: one too close to the last one kept is left out, as the server leaves it out (two at once can both get in). */
export function visitsOf(times: readonly string[]): string[] {
  const kept: string[] = [];
  for (const t of [...times].sort((a, b) => Date.parse(a) - Date.parse(b))) if (!kept.length || !sameVisit(kept.at(-1)!, t)) kept.push(t);
  return kept;
}

/** How long a time is kept, in days. The privacy page says a year. */
export const KEPT_DAYS = 365;

/** The two things kept of a link, each with its time (lib/store.ts, EventName). */
export const LINK_TIMES = ["job_link_opened", "job_link_copied"] as const;
