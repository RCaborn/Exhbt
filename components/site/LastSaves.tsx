"use client";

/*
 * Keeps the editors' saves on every page of the app. Draws nothing.
 *
 * An editor sends its last change as the person leaves it, so Next posts that change to the page they have gone to. In a
 * production build a page runs only the server actions its own code holds; any other it passes on to the first page that
 * does, by a request of its own. When that request fails, the browser is handed an empty answer, nothing is logged, and
 * the change never lands. It failed twice over in December 2026: a route for tests had borrowed one of the portfolio's
 * actions and came first in line, and on Cloudflare a page with a gap in its address, /job-links/[id], can't be reached
 * that way at all. With the saves held here, the page someone has gone to runs them itself.
 *
 * scripts/check-actions.mjs reads the finished build to see that they are still held.
 */
import "@/app/(app)/exhbts/[id]/actions";
import "@/app/(app)/job-links/actions";
import "@/app/(app)/portfolio/actions";

export function LastSaves() {
  return null;
}
