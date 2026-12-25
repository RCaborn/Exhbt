// No imports: the /portfolio server page and app/api/portfolio/put-away read the cookies' names and rules from here.

/**
 * What someone puts away under the bar is kept in a first-party cookie, not in browser storage, so the server knows
 * it: /portfolio reads it (page.tsx, as `PortfolioData.stripHidden` and `namesNote`), and neither the loading view nor
 * the editor draws it again, so nothing moves when the editor arrives. It holds the account's id, so another account
 * in the same browser still gets its own. Each is named in the cookie policy.
 */

/** "Hide this" on the first-minute strip. */
export const STRIP_COOKIE = "exhbt_strip_hidden";

/** The note about the new names, closed (lib/new-names.ts). Kept until after the note's own last day. */
export const NAMES_COOKIE = "exhbt_names_told";

/** A refresh, used or put away (lib/updates.ts, decision 0055). It says which update as well (`refreshTold`), so the next one is still offered. */
export const REFRESH_COOKIE = "exhbt_refresh_told";

const DAY = 60 * 60 * 24;
export const KEPT_SECONDS = { [STRIP_COOKIE]: DAY * 365, [NAMES_COOKIE]: DAY * 90, [REFRESH_COOKIE]: DAY * 365 };

type Kept = keyof typeof KEPT_SECONDS;
export const isKept = (name: unknown): name is Kept => name === STRIP_COOKIE || name === NAMES_COOKIE || name === REFRESH_COOKIE;

/** Whether the cookie's value says this account hid the strip, or closed the note (page.tsx reads the values from cookies()). */
export const stripHiddenFor = (value: string | undefined, owner: string) => value === owner;

/** What the refresh's cookie holds once this account has answered this update. */
export const refreshTold = (update: string, owner: string) => `${update}.${owner}`;

const cookieTail = () => `; Path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;

/** What the server has been asked to send and has not yet. "Show the guide" calls its own off, so a late answer can't hide the strip again. */
const asked: { [name in Kept]?: AbortController } = {};

/** The page writes the cookie itself, so what they put away counts at once. */
function write(name: Kept, value: string): void {
  try {
    document.cookie = `${name}=${encodeURIComponent(value)}${cookieTail()}; Max-Age=${KEPT_SECONDS[name]}`;
  } catch {
    // Kept for this visit only.
  }
}
/** Then the server sends the same one, because Safari drops a cookie a page wrote itself after seven days. Its answer, or null when there is none or it said no. */
function ask(name: Kept, also: Record<string, string> = {}): Promise<Response | null> {
  const { signal } = (asked[name] = new AbortController());
  return fetch("/api/portfolio/put-away", { method: "POST", body: new URLSearchParams({ name, ...also }), keepalive: true, signal }).then(
    (r) => (r.ok ? r : null),
    () => null,
  );
}
/** Keeps what this account put away, in this browser. */
function keep(name: Kept, value: string, also?: Record<string, string>): void {
  write(name, value);
  void ask(name, also);
}

/** Keeps "Hide this" for this account in this browser. */
export const writeStripHidden = (owner: string): void => keep(STRIP_COOKIE, owner);

/** Keeps that this account has closed the note about the new names. */
export const writeNamesTold = (owner: string): void => keep(NAMES_COOKIE, owner);

/** Keeps that this account has answered this update. What they answered is kept with their page too, for their other browsers (lib/refresh-note.ts): a look they used goes there with the page's own save. */
export const writeRefreshTold = (update: string, owner: string): void => keep(REFRESH_COOKIE, refreshTold(update, owner), { update });

/** "Not now", on the day `on`: kept here at once, and with their page by the server, once `ready`. Whether it is on the page: not when they have used a look in another window since. */
export async function sendRefreshLater(update: string, owner: string, on: string, ready: Promise<unknown>): Promise<boolean> {
  write(REFRESH_COOKIE, refreshTold(update, owner));
  await ready;
  const answer = await ask(REFRESH_COOKIE, { update, later: on });
  const said = (await answer?.json().catch(() => null)) as { refresh?: { said?: string } | null } | null | undefined;
  return said?.refresh?.said === "later";
}

/**
 * What this account has put away in this browser, as its cookies say now. `update` is the refresh the page would offer,
 * if any. Null on the server, which reads them for itself (page.tsx). The gate asks as it mounts, because the browser's
 * Back can hand it a page from before.
 */
export function putAwayHere(owner: string, update?: string): { strip: boolean; names: boolean; refresh: boolean } | null {
  try {
    const kept = document.cookie.split("; ");
    const has = (name: Kept, value = owner) => kept.includes(`${name}=${encodeURIComponent(value)}`);
    return { strip: has(STRIP_COOKIE), names: has(NAMES_COOKIE), refresh: update !== undefined && has(REFRESH_COOKIE, refreshTold(update, owner)) };
  } catch {
    return null;
  }
}

/** "Show the guide" clears the cookie, so the next visit draws the strip again. */
export function clearStripHidden(): void {
  asked[STRIP_COOKIE]?.abort();
  try {
    document.cookie = `${STRIP_COOKIE}=${cookieTail()}; Max-Age=0`;
  } catch {
    // This visit still shows it: FirstRun listens for SHOW_GUIDE.
  }
}

/** The menu asks for the strip. FirstRun listens, including while it is drawing nothing. */
export const SHOW_GUIDE = "exhbt:show-guide";

export function askForGuide(): void {
  clearStripHidden();
  window.dispatchEvent(new Event(SHOW_GUIDE));
}
