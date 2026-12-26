import "server-only";
import { cache } from "react";
import { runInBackground } from "../background";
import { liveJobLink } from "../job-links";
import { canMakeJobLinks } from "../plan-rules";
import { getStore, type JobLink } from "../store";
import { isCounted } from "./counted";
import { KEPT_DAYS, LINK_TIMES, sameVisit, visitsOf } from "./visit";
import { ukDay, type Opened } from "./words";

/**
 * WHAT IS KEPT WHEN A JOB LINK IS OPENED (decision 0059): that it was, and when. Nothing of the visitor comes in here but
 * whether they are the link's owner, and that isn't kept. app/api/opened/route.ts asks this, and so do the owner's pages.
 */

/** Somebody has had this link's page on their screen. `visitor`: who is logged in there, if anyone. */
export async function recordOpening({ username, slug }: { username: string; slug: string }, visitor: string | null, now = new Date()): Promise<void> {
  const link = (await liveJobLink(username, slug))?.link;
  if (!link || link.userId === visitor || !(await isCounted(link.userId))) return;
  const store = getStore();
  const last = await store.latestEventWith("job_link_opened", link.userId, "linkId", link.id);
  if (last && sameVisit(last.at, now.toISOString())) return;
  await keep("job_link_opened", link);
  await store.clearOldEvents(LINK_TIMES, KEPT_DAYS * 24);
}

/** Keeps the time, and takes it back if the link has gone since it was read: a time goes with its link, and with the account. */
async function keep(name: (typeof LINK_TIMES)[number], link: JobLink): Promise<void> {
  const store = getStore();
  await store.logEvent(name, link.userId, { linkId: link.id });
  if (!(await store.getJobLink(link.id))) await store.deleteJobLink(link.id, link.userId);
}

/** The owner pressed Copy link. Kept once a day for each link. */
export async function recordCopy(link: JobLink, now = new Date()): Promise<void> {
  const store = getStore();
  const last = await store.latestEventWith("job_link_copied", link.userId, "linkId", link.id);
  if (last && ukDay(last.at) === ukDay(now)) return;
  await keep("job_link_copied", link);
}

/** This person's times, asked for once for each page drawn. */
const timesOf = cache(async (userId: string) => {
  const store = getStore();
  const events = (await store.eventsNamed([...LINK_TIMES, "job_link_times_began"], userId)).map((e) => ({ ...e, at: new Date(e.at).toISOString() }));
  // The first time they are shown this is the first day we can be sure of: an older link may have been opened before it.
  const began = events.find((e) => e.name === "job_link_times_began")?.at;
  if (!began) runInBackground(store.logEvent("job_link_times_began", userId));
  const kept = new Date(Date.now() - KEPT_DAYS * 86_400_000).toISOString();
  return { events: events.filter((e) => e.at >= kept), began: began ?? new Date().toISOString() };
});

/** What is known of each of these links, all this one person's, by id. */
export async function openedOf(userId: string, links: readonly JobLink[]): Promise<Record<string, Opened>> {
  const [{ events, began }, plan] = await Promise.all([timesOf(userId), getStore().planFor(userId)]);
  const open = canMakeJobLinks(plan, 0).ok;
  const times = (name: (typeof LINK_TIMES)[number], id: string) => events.filter((e) => e.name === name && e.props.linkId === id).map((e) => e.at).sort();
  return Object.fromEntries(
    links.map((l) => [l.id, { opened: visitsOf(times("job_link_opened", l.id)), copied: times("job_link_copied", l.id), made: new Date(l.createdAt).toISOString(), shut: l.status !== "live" ? "off" : open ? null : "plan", asked: l.viewCount, began }]),
  );
}
