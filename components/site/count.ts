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
  if (!nav.sendBeacon?.(url, body)) void fetch(url, { method: "POST", body, keepalive: true, mode: "no-cors" }).catch(() => undefined);
}

/** How somebody came to the first page of this document, or null when only the start can say. The page before is known where a browser says it: from this same host. */
function arrival(path: string): object | null {
  // From a job link's page that is counted (decision 0059) nothing goes: beside the time it was opened, a name such as an employer's own mail would say who opened it.
  if (document.querySelector("[data-counted]")) return {};
  const query = new URLSearchParams(arrived);
  const how = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type;
  // Loaded again, so the page before was itself. The start knows which of its screens was up, and says so (components/start/Start.tsx).
  if (how === "reload") return path === "/build" ? null : { f: path };
  // The browser's Back, from we don't know where.
  if (how === "back_forward") return { f: "?" };
  const from = (document.referrer && new URL(document.referrer)) as Partial<URL>;
  if (from.origin === location.origin) return { f: from.pathname };
  // An address with a step in it is one we gave them, such as the link in our email: they are back, and not somebody new.
  return query.has("step") ? { f: "?" } : { r: from.hostname, v: query.get("via") };
}

/** `was`: the page before, from the start, for when it was loaded again. */
export function countPage(path: string, was?: string) {
  // Not twice for one showing: a step comes up again when something that was open over it closes.
  if (path === last) return;
  const before = last;
  last = path;
  gone = false;
  try {
    const from = before || was ? { f: before || was } : arrival(path);
    if (from) send({ p: path, m: +!!document.querySelector("[data-missing]"), ...from });
    else last = "";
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
