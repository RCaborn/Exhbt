// No imports: the /portfolio server page and app/api/portfolio/put-away read the cookies' names and rules from here.

/**
 * What someone puts away under the bar is kept in a first-party cookie, not in browser storage, so the server knows
 * it: /portfolio reads it (page.tsx, as `PortfolioData.stripHidden` and `namesNote`), and neither the loading view nor
 * the editor draws it again, so nothing moves when the editor arrives. It holds the account's id, so another account
 * in the same browser still gets its own. Both are named in the cookie policy.
 */

/** "Hide this" on the first-minute strip. */
export const STRIP_COOKIE = "exhbt_strip_hidden";

/** The note about the new names, closed (lib/new-names.ts). Kept until after the note's own last day. */
export const NAMES_COOKIE = "exhbt_names_told";

const DAY = 60 * 60 * 24;
export const KEPT_SECONDS = { [STRIP_COOKIE]: DAY * 365, [NAMES_COOKIE]: DAY * 90 };

type Kept = keyof typeof KEPT_SECONDS;
export const isKept = (name: unknown): name is Kept => name === STRIP_COOKIE || name === NAMES_COOKIE;

/** Whether the cookie's value says this account hid the strip, or closed the note (page.tsx reads the values from cookies()). */
export const stripHiddenFor = (value: string | undefined, owner: string) => value === owner;

const cookieTail = () => `; Path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;

/** What the server has been asked to send and has not yet. "Show the guide" calls its own off, so a late answer can't hide the strip again. */
const asked: { [name in Kept]?: AbortController } = {};

/**
 * Keeps what this account put away, in this browser. The page writes the cookie, so it counts at once. Then the server
 * sends the same one, because Safari drops a cookie a page wrote itself after seven days.
 */
function keep(name: Kept, owner: string): void {
  try {
    document.cookie = `${name}=${encodeURIComponent(owner)}${cookieTail()}; Max-Age=${KEPT_SECONDS[name]}`;
  } catch {
    // Kept for this visit only.
  }
  const { signal } = (asked[name] = new AbortController());
  void fetch("/api/portfolio/put-away", { method: "POST", body: new URLSearchParams({ name }), keepalive: true, signal }).catch(() => {});
}

/** Keeps "Hide this" for this account in this browser. */
export const writeStripHidden = (owner: string): void => keep(STRIP_COOKIE, owner);

/** Keeps that this account has closed the note about the new names. */
export const writeNamesTold = (owner: string): void => keep(NAMES_COOKIE, owner);

/**
 * What this account has put away in this browser, as its cookies say now. Null on the server, which reads them for
 * itself (page.tsx). The gate asks as it mounts, because the browser's Back can hand it a page from before.
 */
export function putAwayHere(owner: string): { strip: boolean; names: boolean } | null {
  try {
    const kept = document.cookie.split("; ");
    const has = (name: Kept) => kept.includes(`${name}=${encodeURIComponent(owner)}`);
    return { strip: has(STRIP_COOKIE), names: has(NAMES_COOKIE) };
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
