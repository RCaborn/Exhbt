import "server-only";
import { runInBackground } from "./background";
import { KEPT_DAYS, LINK_TIMES } from "./opened/visit";
import { getStore } from "./store";

/**
 * How long an IP hash is kept (audit P17): a roadmap's creator_ip_hash, and props.ipHash on events, where some events
 * keep the user id or a roadmap in its place. The hashes are only for the limits, and the furthest any limit looks back
 * is 24 hours: the log-in limits, username claims and the start's link checks count the last hour; roadmaps, CV and file
 * reads, intro suggestions, AI failures, and the start's drafts and claims by connection the last 24 hours (the
 * callers of countRecentEvents and countRecentByIpHash). Nothing else reads them. Twice that, and they go: a clearing
 * runs when a hash is made, and on Supabase it takes events a capped batch at a time (sweepIpHashes in
 * lib/event-keys.ts), so a hash goes some time after 48 hours. Say "about 48 hours", never exactly.
 */
export const IP_HASH_KEEP_HOURS = 48;

/** In production, one clearing per server instance in this many minutes at most; every time in development and tests. */
const EVERY_MINUTES = 10;
let lastRun = 0;

/**
 * Clears the hashes older than IP_HASH_KEEP_HOURS after the response, so the request it was called from doesn't wait.
 * Called each time a hash is made (callerIpHash in lib/access.ts), which is before every new one is written.
 */
export function clearOldIpHashesSoon(): void {
  const now = Date.now();
  if (process.env.NODE_ENV === "production" && now - lastRun < EVERY_MINUTES * 60_000) return;
  lastRun = now;
  runInBackground(getStore().clearOldIpHashes(IP_HASH_KEEP_HOURS));
  // And the times job links were opened, after their year (decision 0059): a link nobody opens again keeps none for ever.
  runInBackground(getStore().clearOldEvents(LINK_TIMES, KEPT_DAYS * 24));
}
