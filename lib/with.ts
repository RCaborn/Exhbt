/**
 * Who sent a visitor, carried in the address and nowhere else (decision 0062): ?with=<name>, from /with/<name> to the account.
 * No cookie and nothing kept in the browser. Its own file, and this short, because every page's links read it
 * (components/site/SiteLink.tsx).
 *
 * Our own landing pages go the same way, as go-<page> (decision 0069, lib/landings.ts). No affiliate can have such a name.
 *
 *   NAME_MAX     the most letters a name has: as many as an exhbt's own address (lib/hosts.ts, USERNAME_RE)
 *   senderIn     the name in an address, or null
 *   asSender     the same, from the value by itself: a page's own query, a form's field
 *   carry        an address with the name in it, unless it has one
 *   dropSender   an address without it
 */
export const NAME_MAX = 30;
/** What the name of a landing page of ours starts with. */
export const LANDING_NAME = "go-";
const WITH = new RegExp(`([?&])with=([a-z0-9-]{3,${NAME_MAX}})(?=[&#]|$)&?`);

export const senderIn = (address: string | null | undefined): string | null => WITH.exec(address ?? "")?.[2] ?? null;

export const asSender = (said: unknown): string | null => (typeof said === "string" ? senderIn(`?with=${said}`) : null);

export function carry(to: string, sender: string | null): string {
  if (!sender || senderIn(to)) return to;
  const at = to.includes("#") ? to.indexOf("#") : to.length;
  const path = to.slice(0, at);
  return `${path}${path.includes("?") ? "&" : "?"}with=${sender}${to.slice(at)}`;
}

export const dropSender = (address: string): string => address.replace(WITH, "$1").replace(/[?&](?=#|$)/, "");
