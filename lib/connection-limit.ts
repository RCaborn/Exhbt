import "server-only";
import { callerIpHash } from "./access";
import { othersThan } from "./login-limits";
import { getStore, type EventName } from "./store";

/**
 * The start's limits by connection (decision 0045), and the free trial's, each over the hours beside it. A connection is a hash of the network
 * address (callerIpHash), which everyone on one Wi-Fi shares. The counts carry no user, so making another account, or
 * deleting one, doesn't start them again; the hash is cleared after about 48 hours (lib/ip-hashes.ts).
 *
 * They are for a full room: an affiliate stands up in a lecture and asks everybody to try it (decision 0063). Forty people, each
 * of whom looks at three names or so and is sent an email (emailsPerConnection, lib/login-limits.ts), all in the same hour.
 */
export const CONNECTION_LIMITS = {
  /** Requests to check link names. Each holds up to LINK_NAMES_MAX names (lib/start-types.ts). */
  build_link_checked: { most: 120, hours: 1 },
  /** Links claimed on Free. */
  username_claimed: { most: 40, hours: 24 },
  /** Drafts begun from the start on Free. */
  draft_started: { most: 40, hours: 24 },
  /**
   * Free trials begun (decision 0069), since each can put a page online without paying. A campus shares an address or two, so it is for
   * a few lecture rooms on one day.
   */
  trial_counted: { most: 200, hours: 24 },
} as const satisfies Partial<Record<EventName, { most: number; hours: number }>>;

type Limited = keyof typeof CONNECTION_LIMITS;

const countOf = (name: Limited, ipHash: string) => getStore().countRecentEvents(name, ipHash, CONNECTION_LIMITS[name].hours);

/** Whether this connection has reached the limit, counting nothing. */
export async function connectionFull(name: Limited): Promise<boolean> {
  return (await countOf(name, await callerIpHash())) >= CONNECTION_LIMITS[name].most;
}

/**
 * Counts one more from this connection. Null when that is past the limit; otherwise a claim, which `giveBack` takes to
 * uncount it. It looks twice, as the log-in limits do (app/(app)/login/actions.ts): requests sent together all read the
 * first count before any is logged, and the second look, which holds them all, refuses those past the limit.
 */
export async function countFromConnection(name: Limited): Promise<string | null> {
  const store = getStore();
  const ipHash = await callerIpHash();
  const { most } = CONNECTION_LIMITS[name];
  if ((await countOf(name, ipHash)) >= most) return null;
  const claim = crypto.randomUUID();
  await store.logEvent(name, null, { ipHash, claim });
  const [others] = othersThan([await countOf(name, ipHash)]);
  if (others! < most) return claim;
  await giveBack(name, claim);
  return null;
}

export const giveBack = (name: Limited, claim: string): Promise<void> => getStore().returnEvent(name, null, claim);
