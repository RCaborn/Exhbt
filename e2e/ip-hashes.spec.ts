import { expect, test } from "@playwright/test";

// IP hashes are kept 48 hours (audit P17, lib/ip-hashes.ts): making a hash clears the older ones, on roadmaps and in
// usage events (where some events keep the user id or a roadmap in the hash's place). The furthest any limit looks
// back is 24 hours, so no limit loses what it counts. The rows are tagged in the shared in-memory store (app/dev/events).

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
