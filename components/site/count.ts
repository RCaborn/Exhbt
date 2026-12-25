import { MARKETING_HOST, otherHostUrl, parseHost } from "@/lib/hosts";

/**
 * What a browser tells us of a page view, and nothing else (decisions 0021 and 0061). There is no cookie and nothing is
 * stored: `last` is a word in this page's memory, gone with it. Every page is sent this file, so it is kept short: which
 * pages count (not /admin), and what is kept of what it says, is the server's to decide (lib/page-counts.ts).
 *
 *   countPage     a page came up, or a step of the start, which is a page of its own in our counts
 *   countLeaving  somebody pressed a link or a button to `href`. Counted only when it leads to our other host, whose page can't tell where they came from
 */
/** The page that came up last. */
let last = "";
/** They have pressed on from it already: a double press is one. */
let gone = false;
/** The address as they arrived, before the page tidies it. */
const arrived = typeof location === "undefined" ? "" : location.search;

function send(what: object) {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.doNotTrack === "1" || nav.globalPrivacyControl) return;
  const { hostname, protocol, port } = location;
  let url = "/api/pv";
  // A person's own host serves no API, so its pages post to the main site.
  if (parseHost(hostname).kind === "portfolio") url = (hostname.endsWith(".localhost") ? `${protocol}//localhost:${port}` : `https://${MARKETING_HOST}`) + url;
  const body = JSON.stringify(what);
  // A string body goes as text/plain, which needs no cross-origin preflight.
  if (!nav.sendBeacon?.(url, body)) void fetch(url, { method: "POST", body, keepalive: true, mode: "no-cors" });
}

/** How somebody came to the first page of this document. The page before is known where a browser says it: from this same host. */
function arrival(path: string): object {
  // From a job link's page that is counted (decision 0059) nothing goes: beside the time it was opened, a name such as an employer's own mail would say who opened it.
  if (document.querySelector("[data-counted]")) return {};
  const query = new URLSearchParams(arrived);
  const how = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type;
  // Loaded again, so the page before was itself. The start's address says which of its screens was up.
  if (how === "reload") return { f: path === "/build" ? `${path}/${query.get("step")}` : path };
  // The browser's Back, from we don't know where.
  if (how === "back_forward") return { f: "?" };
  const from = (document.referrer && new URL(document.referrer)) as Partial<URL>;
  return from.origin === location.origin ? { f: from.pathname } : { r: from.hostname, v: query.get("via") };
}

export function countPage(path: string) {
  // Not twice for one showing: a step comes up again when something that was open over it closes.
  if (path === last) return;
  const before = last;
  last = path;
  gone = false;
  try {
    send({ p: path, m: +!!document.querySelector("[data-missing]"), ...(before ? { f: before } : arrival(path)) });
  } catch {
    // Counting never breaks a page.
  }
}

export function countLeaving(href: string) {
  const to = otherHostUrl(location, href);
  if (!to || gone) return;
  gone = true;
  send({ f: last, t: new URL(to).pathname });
}
