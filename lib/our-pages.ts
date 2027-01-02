import { GO_PAGES } from "./landings";
import { STEPS } from "./start/steps";

/**
 * EVERY ADDRESS A PAGE VIEW CAN BE KEPT UNDER (decision 0061). A row says one of these and nothing else, so no name, id or
 * address somebody typed can be in one, whatever a browser sends. "*" stands for an id, or for a word the page doesn't know.
 *
 * Add a page here when you add one to app/: e2e/page-counts-rules.spec.ts reads the folder and fails until you do. Left out
 * on purpose: /admin and the routes isCountedPath skips, /lab, and people's own pages, which are only ever "portfolio".
 */
export const OUR_PAGES: readonly string[] = [
  "/", "/what-is-an-exhbt", "/how-to-read-an-exhbt", "/pricing", "/universities", "/unsubscribed", "/start", ...GO_PAGES.map((l) => l.path),
  "/demo", "/demo/small-planets", "/demo/power-demand", "/demo/galaxy-distances", "/demo/volunteer-rota",
  "/legal/privacy", "/legal/terms", "/legal/cookies",
  "/affiliates", "/affiliates/terms", "/affiliates/kit", "/affiliates/join", "/affiliates/dashboard",
  "/build", ...STEPS.map((step) => `/build/${step}`),
  "/login", "/login/new", "/login/link", "/login/password", "/login/reset", "/check-email",
  "/roadmap", "/roadmap/new", "/roadmap/saved", "/roadmap/*",
  "/exhbts", "/exhbts/new", "/exhbts/*", "/exhbts/*/edit", "/exhbts/*/team", "/team/accept",
  "/portfolio", "/portfolio/customise",
  "/job-links", "/job-links/new", "/job-links/opened", "/job-links/*", "/job-links/*/preview",
  "/account", "/account/billing", "/account/billing/order", "/account/portfolio",
];

/** An address that isn't one of ours: a link gone wrong, or something typed. */
export const NO_SUCH_PAGE = "/:other";

/** One of our pages for what a browser says its address is, an id as ":id". */
export function ourPage(pathname: string): string {
  const segs = pathname.toLowerCase().split("/").filter(Boolean);
  const path = `/${segs.join("/")}`;
  if (OUR_PAGES.includes(path) && !path.includes("*")) return path;
  // A step the start doesn't have is still the start.
  if (segs[0] === "build" && segs.length === 2) return "/build";
  const like = OUR_PAGES.find((p) => {
    const ours = p.split("/").filter(Boolean);
    return p.includes("*") && ours.length === segs.length && ours.every((s, i) => s === "*" || s === segs[i]);
  });
  return like ? like.replaceAll("*", ":id") : NO_SUCH_PAGE;
}
