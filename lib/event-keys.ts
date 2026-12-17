/**
 * Taking keys out of usage events' props, which is the only change ever made to an event: deleting an account takes out
 * the keys that point back to the person (audit Z4, deleteUserData in lib/store.ts), and IP hashes go once they are old
 * (audit P17, sweepIpHashes below). Pure: the Supabase store passes the database in, so e2e/ip-hashes.spec.ts tests the
 * batching with stand-ins for it, as e2e/account-delete.spec.ts tests cancelPlans.
 */

/** The props without `keys`, or null when they had none of them (so there is nothing to write). */
export function withoutKeys(props: Record<string, unknown> | null | undefined, keys: readonly string[]): Record<string, unknown> | null {
  if (!props || !keys.some((k) => Object.hasOwn(props, k))) return null;
  const out = { ...props };
  for (const k of keys) delete out[k];
  return out;
}

export type KeyedEvent = { id: number; props: Record<string, unknown> | null };
/** One write: these events' props become `props`. */
export type PropsUpdate = { props: Record<string, unknown>; ids: number[] };

/** The most events one update names. */
const IDS_PER_UPDATE = 200;

/**
 * The writes that take `keys` out of these events. Events is append-only (its id is generated always), so rows are
 * updated by id, and rows that come out the same share a write: most do (a log-in count keeps nothing else), so a
 * person's events take a few requests, not one each. Rows with none of the keys need no write.
 */
export function updatesWithout(rows: KeyedEvent[], keys: readonly string[]): PropsUpdate[] {
  const groups = new Map<string, PropsUpdate>();
  for (const r of rows) {
    const props = withoutKeys(r.props, keys);
    if (!props) continue;
    const key = JSON.stringify(props);
    const group = groups.get(key) ?? { props, ids: [] };
    group.ids.push(r.id);
    groups.set(key, group);
  }
  const updates: PropsUpdate[] = [];
  for (const { props, ids } of groups.values()) {
    for (let i = 0; i < ids.length; i += IDS_PER_UPDATE) updates.push({ props, ids: ids.slice(i, i + IDS_PER_UPDATE) });
  }
  return updates;
}

/** How sweepIpHashes reaches the events. */
export type SweepDb = {
  /** Up to `limit` events older than the cutoff that still carry props.ipHash, with ids above `after`, lowest id first. */
  select(after: number, limit: number): Promise<KeyedEvent[]>;
  /** Writes the update, to those of its events that still carry props.ipHash. */
  update(update: PropsUpdate): Promise<void>;
};

/** A run's limits: at most this many requests (each select and each write is one), reading this many events at a time. */
export const IP_SWEEP = { requests: 24, batch: 500 } as const;

/**
 * Takes props.ipHash out of the events the select finds, oldest first, a batch at a time, until a batch comes back short
 * or the run has made `requests` requests. It runs after a response, on a Worker that caps the requests one visit may
 * make, so a backlog goes over several runs and a hash goes some time after it turns old, not on the minute. Returns how
 * many events it wrote to, the requests it made, and whether it reached the last of them.
 */
export async function sweepIpHashes(db: SweepDb, limits: { requests: number; batch: number } = IP_SWEEP): Promise<{ events: number; requests: number; done: boolean }> {
  let events = 0;
  let requests = 0;
  for (let after = 0; requests < limits.requests; ) {
    const rows = await db.select(after, limits.batch);
    requests++;
    for (const update of updatesWithout(rows, ["ipHash"])) {
      if (requests >= limits.requests) return { events, requests, done: false };
      await db.update(update);
      requests++;
      events += update.ids.length;
    }
    if (rows.length < limits.batch) return { events, requests, done: true };
    after = rows[rows.length - 1]!.id;
  }
  return { events, requests, done: false };
}
