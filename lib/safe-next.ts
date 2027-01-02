/** Any origin will do for safeNext's check: what matters is whether `next` keeps to it. */
const SAME = "https://same.invalid";

/**
 * Only allow same-site relative redirects after login: a path that, read against this site's origin, stays
 * on it. A browser and `new URL` read "\\" as "/", so "/\\evil.com" is "//evil.com", another site; and
 * control characters (a tab, a newline) are dropped from a URL, which can join the same two slashes. So
 * neither is allowed at all, and what is left must resolve to the same origin.
 *
 * A page's query that gives `next` twice (?next=/a&next=/b) hands it over as a list: the first one counts, as
 * URLSearchParams.get reads it, and is checked like any other.
 */
export function safeNext(next: string | readonly string[] | null | undefined, fallback = "/roadmap") {
  const path = typeof next === "string" || next == null ? next : next[0];
  if (!path || !path.startsWith("/") || path.startsWith("//")) return fallback;
  if (/[\\\u0000-\u001f\u007f]/.test(path)) return fallback;
  try {
    return new URL(path, SAME).origin === SAME ? path : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Whether a post came from a page on this host. A browser sends Origin with every post; one from another site, or an
 * Origin that isn't an address ("null", sent from a sandboxed frame), is refused. A post with no Origin at all is not
 * from a page in a browser, so there is no other site to refuse.
 */
export function postedFromHere(origin: string | null, host: string): boolean {
  if (origin === null) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
