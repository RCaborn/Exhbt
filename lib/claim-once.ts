/**
 * How Store.claimEventOnce takes a claim on the database (supabaseStore in lib/store.ts), which has no unique index for
 * it. Each caller writes its own row, reads back, and wins only if its row is the only one: of two callers at the same
 * moment, whichever reads second sees the other's row, so two can never both win. ("Lowest id wins" could let both win,
 * since ids are handed out before the rows are committed.) Both can see each other's row and back off, though, and then
 * nobody wins. So a caller that backs off looks again once its own row is gone. If no row is left, nobody holds the
 * claim, and it tries again after a pause of random length, up to `tries` times in all. A winner's row stays, so every
 * later try sees it and backs off. A write or a read that fails ends it with no winner: nothing rather than twice.
 * Pure, with the rows passed in, so e2e/phase2-billing.spec.ts can run callers against one table in the worst order.
 */
export type ClaimRows = {
  /** Writes this caller's row and returns its id, or null when it could not be written. */
  add(): Promise<number | null>;
  /** The ids of the rows for this claim as they are now, `limit` at most, or null when they could not be read. */
  ids(limit: number): Promise<number[] | null>;
  /** Removes this caller's row. */
  remove(id: number): Promise<void>;
  /** Waits before another try, a short time of random length, so two callers that backed off together part. */
  pause(): Promise<void>;
};

/**
 * Whether something is on the record, for a write that says nothing when it fails (Store.logEvent). Written again once, and
 * only when it isn't there, so it is never there twice. A read that fails is no proof, so the answer is then no.
 */
export async function onRecord(write: () => Promise<unknown>, there: () => Promise<boolean>): Promise<boolean> {
  for (let attempt = 0; attempt < 2; attempt++) {
    await write();
    const found = await there().catch(() => null);
    if (found !== false) return found === true;
  }
  return false;
}

/** Tries in all. Two callers back off together again only if their random pauses end within one round trip. */
export const CLAIM_TRIES = 3;

/** Whether this caller won the claim (its row is the one kept). */
export async function claimOnce(rows: ClaimRows, tries = CLAIM_TRIES): Promise<boolean> {
  for (let attempt = 1; attempt <= tries; attempt++) {
    const own = await rows.add();
    if (own === null) return false;
    const seen = await rows.ids(2);
    if (seen && seen.length === 1 && seen[0] === own) return true;
    await rows.remove(own);
    if (!seen || attempt === tries) return false;
    // Someone else's row was there. If it is still there, they hold the claim or will look again themselves.
    const left = await rows.ids(1);
    if (!left || left.length > 0) return false;
    await rows.pause();
  }
  return false;
}
