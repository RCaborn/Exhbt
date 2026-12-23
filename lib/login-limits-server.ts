import "server-only";
import { callerPairHashes } from "./access";
import { emailRefusal, limitsFor, othersThan } from "./login-limits";
import { getStore, type EventName } from "./store";

/**
 * The counting side of the log-in and email limits (lib/login-limits.ts), shared by the log-in pages' actions and the
 * start's emailed link (app/(start)/build/actions.ts). Tests raise the per-connection numbers with EXHBT_LOGINS_PER_HOUR;
 * production ignores that override.
 */
export const LIMITS = limitsFor({ NODE_ENV: process.env.NODE_ENV, EXHBT_LOGINS_PER_HOUR: process.env.EXHBT_LOGINS_PER_HOUR });

/** One count: the event name and the hash in its props.ipHash (a connection's, or a connection's with an address). */
type Count = { name: EventName; ipHash: string };

/**
 * Counts these over the last hour and asks `decide`; if it allows, logs one of each and asks again with this one's own
 * rows taken off (othersThan). Requests sent at the same moment all read the first counts before any is logged, so the
 * second look, which holds them, is what refuses those past the limit; their rows stay counted. A refusal at the first
 * look logs nothing, so refusals never use up the allowance. Gives the refusal, or null once this one is counted.
 */
export async function limited<R>(counts: Count[], decide: (counted: number[]) => R | null): Promise<R | null> {
  const store = getStore();
  const look = () => Promise.all(counts.map((c) => store.countRecentEvents(c.name, c.ipHash, 1)));
  const refused = decide(await look());
  if (refused) return refused;
  await Promise.all(counts.map((c) => store.logEvent(c.name, null, { ipHash: c.ipHash })));
  return decide(othersThan(await look()));
}

/**
 * An email to this address: counted from this connection, and from it to the address's inbox (a hash, never the
 * address). A link or a reset is counted as soon as it is allowed, before anything looks the address up.
 */
export async function emailLimits(address: string) {
  const { connection, pair } = await callerPairHashes("email", address);
  return limited(
    [{ name: "login_link_sent", ipHash: connection }, { name: "login_link_sent_pair", ipHash: pair }],
    ([fromConnection, toInbox]) => emailRefusal({ connection: fromConnection, pair: toInbox }, LIMITS),
  );
}
