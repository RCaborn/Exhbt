/**
 * Public hostnames. One deployment serves every host; the split is the decision in
 * docs/decisions/0001-portfolio-subdomains.md, not a second codebase.
 * Plan counts do not belong here. They live in lib/entitlements.ts.
 */

export const APEX = "exhbt.co.uk";

/** Marketing, pricing, universities, legal. */
export const MARKETING_HOST = `www.${APEX}`;

/** The tool: roadmap, account, building exhbts. */
export const APP_HOST = `app.${APEX}`;

/** A person's public portfolio: alex.exhbt.co.uk */
export function portfolioHost(username: string): string {
  return `${username}.${APEX}`;
}

/**
 * Employer (per-job) links are a path on that host, not a further subdomain.
 * The person chooses a clean slug or one with a short random suffix (decision 0008).
 */
export function portfolioUrl(username: string, collection?: string): string {
  const host = portfolioHost(username);
  return collection ? `${host}/${collection}` : host;
}

/**
 * Names that can never be a username: they are, or may become, our own hosts or mail names
 * (decision 0001). Add to it, never remove.
 */
export const RESERVED_USERNAMES = new Set([
  "www", "app", "api", "mail", "send", "admin", "auth", "login", "static", "demo", "dev", "status",
  "help", "support", "blog", "docs", "assets", "cdn", "media", "files", "img", "images", "email",
  "smtp", "imap", "pop", "mx", "ns", "ns1", "ns2", "dashboard", "account", "billing", "pay", "stripe",
  "careers", "jobs", "employers", "universities", "pricing", "privacy", "legal", "terms", "security",
  "exhbt", "exhbts", "hello", "team", "staff", "root", "test", "staging", "preview", "beta", "new",
]);

/**
 * Names a new claim can't take (usernameClaimProblem), though hosts and the log-in field still go by them, so
 * nobody who may already hold one loses their address or their username log-in without warning. Not checked
 * against the live database: once the founder has checked that nobody holds one, or has told and renamed anyone
 * who does, they can move to RESERVED_USERNAMES.
 */
export const CLAIM_RESERVED_USERNAMES = new Set([
  // The made-up addresses the site prints (amara.exhbt.co.uk, name.exhbt.co.uk and the rest): no real
  // person's page may sit behind one (audit H10).
  "amara", "name", "you", "yourname", "your-name", "username", "example",
  // The example portfolio's address, alex-mcneil.exhbt.co.uk (Alex McNeil is real; the portfolio is an example):
  // no stranger's page may sit behind it.
  "alex-mcneil",
  // The made-up people's addresses in the affiliate kit's pictures and films (decision 0063). They are drawn in, so they
  // stay out there for good.
  "ella-marsh", "joshpenrose",
  // Names that look like the service's own log-in, payment or support pages, or its mail (audit Y2).
  "signin", "sign-in", "signup", "sign-up", "log-in", "logout", "log-out", "secure", "verify", "checkout",
  "payments", "password", "reset", "accounts", "official", "contact", "abuse", "report", "info",
  "postmaster", "webmaster", "noreply", "no-reply",
]);

/**
 * Other organisations' names, which an address must not pass itself off as (audit L8): public bodies,
 * banks and payment firms, large employers, universities and our own suppliers. Short on purpose and
 * matched whole. A first list: the founder signs it off, and may cut or add names before it goes live.
 * Refused when a name is claimed (usernameClaimProblem).
 */
export const PROTECTED_USERNAMES = new Set([
  "gov", "govuk", "gov-uk", "hmrc", "nhs", "dvla", "dwp", "police", "ucas", "studentfinance", "student-finance",
  "barclays", "hsbc", "lloyds", "natwest", "santander", "nationwide", "halifax", "monzo", "revolut", "paypal",
  "visa", "mastercard",
  "google", "apple", "microsoft", "amazon", "linkedin", "indeed", "deloitte", "pwc", "kpmg",
  "oxford", "cambridge", "ucl", "lse",
  "supabase", "cloudflare", "resend", "anthropic",
]);

/** The shape profiles.username allows (same regex as the database check). */
export const USERNAME_RE = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/;

/**
 * A name nobody can have: ours, or another organisation's. And all that somebody on Free is told of any name they can't
 * have while the start is open (decision 0045), whoever has it. "Reserved" is said only of a person's own address.
 */
export const NOT_FREE = "That name isn’t available. Try another.";

/**
 * Why a username can't be used, or null when it can (taken-ness is checked in the store): its shape and
 * RESERVED_USERNAMES. Hosts, the log-in field and the dev seeds go by this alone. A new claim also has to
 * pass usernameClaimProblem.
 */
export function usernameProblem(name: string): string | null {
  if (!USERNAME_RE.test(name)) return "Use 3 to 30 lower-case letters, numbers or hyphens, starting and ending with a letter or number.";
  if (name.includes("--")) return "Use single hyphens only.";
  if (RESERVED_USERNAMES.has(name)) return NOT_FREE;
  return null;
}

/**
 * Why a name can't be claimed, or null when it can: the claim, its live check and the username form
 * use this. usernameProblem first, then CLAIM_RESERVED_USERNAMES, any name with ours in it, which would
 * pass as us (exhbt-support, audit Y2 and L8), and the protected names. These rules stop a new claim;
 * they don't change how a host routes or who can log in.
 */
export function usernameClaimProblem(name: string): string | null {
  const claimOnly = CLAIM_RESERVED_USERNAMES.has(name) || name.includes("exhbt") || PROTECTED_USERNAMES.has(name);
  return usernameProblem(name) ?? (claimOnly ? NOT_FREE : null);
}
/** Whether a name has the right shape and is one we keep back. */
export const isKeptBack = (name: string): boolean => usernameClaimProblem(name) === NOT_FREE;

export type HostKind =
  | { kind: "marketing" }
  | { kind: "app" }
  | { kind: "portfolio"; username: string }
  /** A name under the apex that is reserved or malformed: not a portfolio, not ours. */
  | { kind: "unknown" };

/**
 * Production sets EXHBT_TOOL_HOST=1 in wrangler.jsonc. Sign-in cookies are host-only, so the
 * first deploy with it on signs everyone out once. app.exhbt.co.uk is already attached to the
 * Worker. Tests and local dev leave the variable unset. Localhost and workers.dev never move.
 */
export function toolHostEnabled(): boolean {
  return process.env.EXHBT_TOOL_HOST === "1";
}

/**
 * Paths that belong on the app host: sign-in, roadmaps, exhbts, the portfolio, job links, team invites and the account.
 * /auth is included too: the sign-in cookie is host-only, so a confirm link opened on www
 * would set it there and the next page would open on app without a session.
 * /start stays on www: it is an ad landing page, not the tool. So does /affiliates itself, which is for a stranger to read
 * (decision 0062); joining and the dashboard under it need a session.
 */
const TOOL_PATHS = ["/login", "/roadmap", "/auth", "/account", "/exhbts", "/portfolio", "/job-links", "/team", "/affiliates/join", "/affiliates/dashboard"];

/** The start's page, a tool path only while its switch isn't off (lib/start-switch.ts): off, www answers 404 for it as it always has. */
const START_PATHS = ["/build"];

/**
 * Where www and the apex should send a tool path, or null when the request stays put.
 * Only those two hosts move. Localhost and *.workers.dev are one origin in development
 * and on preview builds; sending them to the production app host would break both.
 */
/**
 * The origin for links we build (emails, Stripe's return URLs). The first forwarded host wins.
 * A real domain is https when the proto header is missing or repeated, so Checkout is not handed
 * an http URL or a comma-joined host.
 */
export function requestOrigin(
  hostHeader: string | null | undefined,
  protoHeader: string | null | undefined,
  toolHost = toolHostEnabled(),
): string {
  const host = (hostHeader ?? "localhost:3000").split(",")[0]?.trim() || "localhost:3000";
  const bare = host.toLowerCase().replace(/:\d+$/, "");
  if (toolHost && (bare === APEX || bare === MARKETING_HOST)) return `https://${APP_HOST}`;
  const proto = (protoHeader ?? "").split(",")[0]?.trim().toLowerCase();
  const local = bare === "localhost" || bare.endsWith(".localhost");
  const scheme = proto === "http" || proto === "https" ? proto : local ? "http" : "https";
  return `${scheme}://${host}`;
}

export function toolRedirectUrl(
  rawHost: string | null | undefined,
  pathname: string,
  search = "",
  enabled = toolHostEnabled(),
  startOpen = false,
): string | null {
  if (!enabled) return null;
  const host = (rawHost ?? "").toLowerCase().replace(/:\d+$/, "");
  if (host !== APEX && host !== MARKETING_HOST) return null;
  const paths = startOpen ? [...TOOL_PATHS, ...START_PATHS] : TOOL_PATHS;
  if (!paths.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;
  return `https://${APP_HOST}${pathname}${search}`;
}

/**
 * The app host's front door is the information site. The header mark links to `/`,
 * so this is where that click goes once the tool lives on app. Only the exact root
 * moves. Tool paths stay. Localhost and previews stay one origin.
 */
export function appRootRedirectUrl(
  rawHost: string | null | undefined,
  pathname: string,
  search = "",
  enabled = toolHostEnabled(),
): string | null {
  if (!enabled || pathname !== "/") return null;
  if (parseHost(rawHost).kind !== "app") return null;
  return `https://${MARKETING_HOST}/${search}`;
}

/**
 * For a link pressed in the browser: the address on our other host that the redirects above would send it to, or null
 * when this host has the page and Next can open it in place (components/site/SiteLink.tsx). It asks the redirects
 * themselves, so the two can't disagree. `here` is window.location. The start's page counts whatever its switch says, which
 * a browser can't know: www never has it, and nothing links to it until it is open.
 */
export function otherHostUrl(here: { href: string; origin: string; hostname: string }, href: string): string | null {
  let to: URL;
  try {
    to = new URL(href, here.href);
  } catch {
    return null;
  }
  if (to.origin !== here.origin) return null;
  const rest = `${to.search}${to.hash}`;
  return toolRedirectUrl(here.hostname, to.pathname, rest, true, true) ?? appRootRedirectUrl(here.hostname, to.pathname, rest, true);
}

/**
 * Where a request on the bare apex should go, or null when it stays put. Only the exact apex
 * moves: www, app, portfolio subdomains, localhost and workers.dev previews are untouched.
 * Sign-in cookies are host-only, so serving both exhbt.co.uk and www would give two sessions.
 */
export function canonicalRedirectUrl(
  rawHost: string | null | undefined,
  pathname: string,
  search = "",
): string | null {
  const host = (rawHost ?? "").toLowerCase().replace(/:\d+$/, "");
  if (host !== APEX) return null;
  return `https://${MARKETING_HOST}${pathname}${search}`;
}

/**
 * What a request's host is. Local development and previews (localhost, *.workers.dev) are
 * treated as one origin serving marketing and the app, except `name.localhost`, which
 * is a portfolio so subdomains can be tested locally.
 */
export function parseHost(rawHost: string | null | undefined): HostKind {
  const host = (rawHost ?? "").toLowerCase().replace(/:\d+$/, "");
  if (host === APEX || host === MARKETING_HOST) return { kind: "marketing" };
  if (host === APP_HOST) return { kind: "app" };
  const sub = host.endsWith(`.${APEX}`) ? host.slice(0, -(APEX.length + 1)) : host.endsWith(".localhost") ? host.slice(0, -".localhost".length) : null;
  if (sub === null) return { kind: "marketing" }; // localhost, workers.dev previews, anything else
  if (sub === "www") return { kind: "marketing" };
  if (sub === "app") return { kind: "app" };
  if (sub.includes(".") || usernameProblem(sub)) return { kind: "unknown" };
  return { kind: "portfolio", username: sub };
}

/**
 * Whether an address is on a person's own page: name.exhbt.co.uk, or /p/<name> where names have no address of their own
 * (tests and development). A browser tells the next site no more than the address's front, which is enough for the first.
 */
export function isPersonsPage(address: string | null | undefined): boolean {
  if (!address) return false;
  try {
    const url = new URL(address);
    return parseHost(url.host).kind === "portfolio" || url.pathname.startsWith("/p/");
  } catch {
    return false;
  }
}
