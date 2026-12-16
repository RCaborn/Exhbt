import { expect, test } from "@playwright/test";
import { sweepIpHashes, updatesWithout, type KeyedEvent, type SweepDb } from "../lib/event-keys";

// IP hashes are cleared after about 48 hours (audit P17, lib/ip-hashes.ts): making a hash clears the older ones, on
// roadmaps and in usage events (where some events keep the user id or a roadmap in the hash's place). The furthest any
// limit looks back is 24 hours, so no limit loses what it counts. The in-memory store clears them all at once, tested
// first with rows tagged in it (app/dev/events). The Supabase store clears events a capped batch at a time, so a backlog
// can take a few runs: that loop is tested after, with a stand-in for the table.

const unique = (tag: string) => `${tag}-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
type Seen = { events: { name: string; props: Record<string, unknown> }[]; roadmaps: { ipHash: string | null }[] };

test("a log-in try clears the IP hashes older than 48 hours and keeps the newer ones", async ({ page }) => {
  const tag = unique("p17");
  const seeded = await page.request.post("/dev/events", {
    data: {
      tag,
      events: [
        { name: "login_attempt", hoursAgo: 49, props: { ipHash: `old-${tag}` } },
        { name: "cv_read_ai", hoursAgo: 72, props: { ipHash: `older-${tag}`, mediaType: "application/pdf", bytes: 2048 } },
        { name: "username_claimed", hoursAgo: 50, props: { ipHash: `dev-${tag}@example.com`, changed: false } },
        { name: "login_attempt", hoursAgo: 47, props: { ipHash: `recent-${tag}` } },
        { name: "intro_suggested", hoursAgo: 1, props: { ipHash: `new-${tag}`, model: "seeded" } },
      ],
      roadmaps: [
        { ipHash: `old-road-${tag}`, hoursAgo: 49 },
        { ipHash: `new-road-${tag}`, hoursAgo: 23 },
      ],
    },
  });
  expect(seeded.ok()).toBe(true);
  const seen = async () => (await (await page.request.get(`/dev/events?tag=${tag}`)).json()) as Seen;
  expect((await seen()).roadmaps.map((r) => r.ipHash)).toEqual([`old-road-${tag}`, `new-road-${tag}`]);

  // A log-in try makes a hash of this connection (callerIpHash in lib/access.ts).
  await page.goto("/login");
  await page.getByLabel("Email or username").fill(`${tag}@example.com`);
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("Those details don't match.")).toBeVisible();

  // The clearing runs after the response, so wait for it.
  await expect.poll(async () => (await seen()).roadmaps.map((r) => r.ipHash)).toEqual([null, `new-road-${tag}`]);
  expect((await seen()).events.map((e) => [e.name, e.props])).toEqual([
    ["login_attempt", { tag }],
    ["cv_read_ai", { mediaType: "application/pdf", bytes: 2048, tag }],
    ["username_claimed", { changed: false, tag }],
    ["login_attempt", { ipHash: `recent-${tag}`, tag }],
    ["intro_suggested", { ipHash: `new-${tag}`, model: "seeded", tag }],
  ]);
});

/** A stand-in for the events table: answers sweepIpHashes's select and update as the Supabase store's queries do. */
function eventsTable(rows: KeyedEvent[]) {
  const table = rows.map((r) => ({ id: r.id, props: r.props && { ...r.props } }));
  const calls: string[] = [];
  const hashed = (r: KeyedEvent) => r.props?.ipHash != null;
  const db: SweepDb = {
    async select(after, limit) {
      calls.push(`select after ${after}`);
      return table.filter((r) => r.id > after && hashed(r)).sort((a, b) => a.id - b.id).slice(0, limit).map((r) => ({ id: r.id, props: { ...r.props } }));
    },
    async update({ props, ids }) {
      calls.push(`update ${ids.join(",")}`);
      for (const r of table) if (ids.includes(r.id) && hashed(r)) r.props = { ...props };
    },
  };
  const stillHashed = () => table.filter(hashed).map((r) => r.id);
  return { table, calls, db, stillHashed };
}

const loginTries = (from: number, to: number): KeyedEvent[] =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ id: from + i, props: { ipHash: `hash-${from + i}`, source: `page-${from + i}` } }));

test.describe("Clearing IP hashes from Supabase events, a batch at a time (lib/event-keys.ts)", () => {
  test("goes oldest first, a batch at a time, until a batch comes back short, and keeps the other props", async () => {
    const events = eventsTable([
      { id: 1, props: { ipHash: "a", kind: "log-in" } },
      { id: 2, props: { ipHash: "b", kind: "cv" } },
      { id: 3, props: { ipHash: "c", kind: "log-in" } },
      { id: 4, props: { kind: "cv" } },
      { id: 5, props: { ipHash: "d", kind: "cv" } },
      { id: 6, props: { ipHash: "e", kind: "log-in" } },
      { id: 7, props: { ipHash: "f", kind: "log-in" } },
    ]);
    expect(await sweepIpHashes(events.db, { requests: 50, batch: 3 })).toEqual({ events: 6, requests: 7, done: true });
    // Rows that come out the same share one update; a full batch means there may be more, so it looks once more.
    expect(events.calls).toEqual(["select after 0", "update 1,3", "update 2", "select after 3", "update 5", "update 6,7", "select after 7"]);
    expect(events.table).toEqual([
      { id: 1, props: { kind: "log-in" } },
      { id: 2, props: { kind: "cv" } },
      { id: 3, props: { kind: "log-in" } },
      { id: 4, props: { kind: "cv" } },
      { id: 5, props: { kind: "cv" } },
      { id: 6, props: { kind: "log-in" } },
      { id: 7, props: { kind: "log-in" } },
    ]);
  });

  test("stops at its cap on requests with the oldest cleared, and the next run carries on from the oldest left", async () => {
    const events = eventsTable(loginTries(1, 10));
    expect(await sweepIpHashes(events.db, { requests: 4, batch: 4 })).toEqual({ events: 3, requests: 4, done: false });
    expect(events.stillHashed()).toEqual([4, 5, 6, 7, 8, 9, 10]);
    expect(await sweepIpHashes(events.db, { requests: 4, batch: 4 })).toEqual({ events: 3, requests: 4, done: false });
    expect(events.stillHashed()).toEqual([7, 8, 9, 10]);
    expect(await sweepIpHashes(events.db, { requests: 4, batch: 4 })).toEqual({ events: 3, requests: 4, done: false });
    expect(await sweepIpHashes(events.db, { requests: 4, batch: 4 })).toEqual({ events: 1, requests: 2, done: true });
    expect(events.stillHashed()).toEqual([]);
    // With nothing left, a run costs one request.
    expect(await sweepIpHashes(events.db, { requests: 4, batch: 4 })).toEqual({ events: 0, requests: 1, done: true });
  });

  test("a row the update can't change doesn't hold a run up, and one update names 200 events at most", async () => {
    const events = eventsTable(loginTries(1, 5));
    const stuck: SweepDb = { select: events.db.select, update: async () => {} };
    expect(await sweepIpHashes(stuck, { requests: 50, batch: 2 })).toEqual({ events: 5, requests: 8, done: true });
    expect(events.calls.filter((c) => c.startsWith("select"))).toEqual(["select after 0", "select after 2", "select after 4"]);

    const same = Array.from({ length: 450 }, (_, i): KeyedEvent => ({ id: i + 1, props: { ipHash: `hash-${i}`, kind: "log-in" } }));
    const updates = updatesWithout([...same, { id: 451, props: { ipHash: "x", kind: "cv" } }, { id: 452, props: { kind: "cv" } }], ["ipHash"]);
    expect(updates.map((u) => [u.props, u.ids.length, u.ids[0]])).toEqual([
      [{ kind: "log-in" }, 200, 1],
      [{ kind: "log-in" }, 200, 201],
      [{ kind: "log-in" }, 50, 401],
      [{ kind: "cv" }, 1, 451],
    ]);
  });
});
