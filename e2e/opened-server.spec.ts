import { expect, test } from "@playwright/test";
import { createChunks, stringToBase64URL } from "@supabase/ssr";
import { NextRequest } from "next/server";
import { saysTheyAre } from "../lib/opened/visitor";
import type { NewJobLink, Store } from "../lib/store";
import { STORES, tables, type Which } from "./graphs-stores";
import { reached } from "./imports";
import { answerNext, jar, logOut, putNextBack, set, signIn, type Person } from "./signed-in";

/* Loaded here and not imported, because an import would run before graphs-stores.ts has answered for `server-only`. */
/* eslint-disable @typescript-eslint/no-require-imports */
const { POST } = require("../app/api/opened/route") as typeof import("../app/api/opened/route");
const { noteJobLinkCopied } = require("../app/(app)/job-links/actions") as typeof import("../app/(app)/job-links/actions");
const { loadJobLink, loadJobLinkPreview } = require("../lib/job-links") as typeof import("../lib/job-links");
const { openedOf } = require("../lib/opened/server") as typeof import("../lib/opened/server");
const storeModule = require("../lib/store") as { getStore: () => Store; memorySnapshot: (typeof import("../lib/store"))["memorySnapshot"] };
const { memorySnapshot } = storeModule;
/* eslint-enable @typescript-eslint/no-require-imports */

/*
 * Job links that show when they've been opened (decision 0059), the server's half with no page open: which requests are kept,
 * what is kept, whose links are counted, and how long. The server's own code runs on both stores (e2e/signed-in.ts).
 */

test.beforeAll(answerNext);
test.afterAll(putNextBack);
test.beforeEach(() => {
  jar.clear();
  set({ EXHBT_OPENED: "on", EXHBT_PHASE2: "1", EXHBT_OPENED_PER_MINUTE: undefined });
});

const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
const DB = "https://db.test";

/** Supabase's own log-in cookie, as its library writes it. */
function logIn(userId: string, { expired = false } = {}) {
  const part = (v: unknown) => stringToBase64URL(JSON.stringify(v));
  const exp = Math.floor(Date.now() / 1000) + (expired ? -86_400 : 3_600);
  const session = { access_token: `${part({ alg: "HS256" })}.${part({ sub: userId, exp })}.x`, refresh_token: "r", expires_at: exp, user: { id: userId, about: "é".repeat(3_000) } };
  return createChunks("sb-db-auth-token", `base64-${stringToBase64URL(JSON.stringify(session))}`);
}
const asHeader = (cookies: { name: string; value: string }[]) => cookies.map((c) => `${c.name}=${c.value}`).join("; ");

let connection = 0;
/** In the in-memory store the log-in is the signed-in person themselves (signed-in.ts); in the database's it is the cookie sent. */
/** What a browser sends from a page: its address on the live site. */
async function opens(username: string, slug: string, { headers = {}, body, loggedIn = false }: { headers?: Record<string, string | undefined>; body?: string; loggedIn?: boolean } = {}) {
  if (!loggedIn) logOut();
  const all: Record<string, string | undefined> = { host: "app.exhbt.co.uk", origin: `https://${username}.exhbt.co.uk`, "user-agent": CHROME, "sec-fetch-site": "same-site", "cf-connecting-ip": `10.0.0.${++connection}`, ...headers };
  const res = await POST(new NextRequest("https://app.exhbt.co.uk/api/opened", { method: "POST", headers: Object.fromEntries(Object.entries(all).flatMap(([k, v]) => (v === undefined ? [] : [[k, v]]))), body: body ?? JSON.stringify({ p: `/${slug}` }) }));
  expect([res.status, await res.text()]).toEqual([204, ""]);
  // It is kept after the answer has gone.
  await new Promise((done) => setTimeout(done, 60));
}

/** Rows put in by hand take numbers below any the stand-in gives out, as rows written earlier have. */
let early = 0;
type Kept = { name: string; userId: string | null; props: Record<string, unknown>; at: string };
/** The rows as stored, whichever store it is, and with nothing left out. */
const rows = (which: Which): Kept[] =>
  which === "supabase" ? (tables.get("events") ?? []).map((e) => ({ name: e.name as string, userId: e.user_id as string, props: e.props as Kept["props"], at: e.created_at as string })) : memorySnapshot()!.events;
function put(which: Which, name: string, userId: string, linkId: string, hoursAgo: number) {
  const at = new Date(Date.now() - hoursAgo * 3_600_000).toISOString();
  if (which === "supabase") tables.get("events")!.push({ id: ++early / 1_000_000, name, user_id: userId, props: { linkId }, created_at: at });
  else memorySnapshot()!.events.push({ name, userId, props: { linkId }, at });
}

async function withLink(which: Which, p: Person = {}, changes: Partial<NewJobLink> = {}) {
  if (which === "supabase" && !tables.get("events")) tables.set("events", []);
  const me = await signIn(which, p);
  const link: NewJobLink = { userId: me.userId, company: "Northgate Trust", roleTitle: "Staff nurse", slug: `ward-${connection}`, slugStyle: "clean", intro: "", picks: [{ exhbtId: me.ids[0]!, reason: "" }], listingText: "", listingUrl: null, ...changes };
  const id = await me.store.createJobLink(link);
  const opened = () => rows(which).filter((e) => e.name === "job_link_opened" && e.props.linkId === id);
  return { me, id, slug: link.slug, username: me.username!, opened, link: async () => (await me.store.getJobLink(id))! };
}

for (const which of STORES) {
  test.describe(which, () => {
    test("an employer's opening keeps the link and the time, under its owner, and nothing else", async () => {
      const l = await withLink(which);
      await opens(l.username, l.slug, { headers: { referer: "https://mail.example/inbox", "accept-language": "cy-GB" } });
      expect(l.opened()).toHaveLength(1);
      const { at, ...kept } = l.opened()[0]!;
      expect({ name: kept.name, userId: kept.userId, props: kept.props }).toEqual({ name: "job_link_opened", userId: l.me.userId, props: { linkId: l.id } });
      expect(Math.abs(Date.parse(at) - Date.now())).toBeLessThan(5_000);
    });

    test("the owner's own openings are left out while they are logged in, on an old log-in too", async () => {
      const l = await withLink(which);
      if (which === "supabase") {
        const cookie = asHeader(logIn(l.me.userId));
        expect(cookie).toContain("sb-db-auth-token.1=");
        await opens(l.username, l.slug, { headers: { cookie } });
        await opens(l.username, l.slug, { headers: { cookie: asHeader(logIn(l.me.userId, { expired: true })) } });
        expect(l.opened()).toHaveLength(0);
        // Somebody else who has an account here is an employer like any other.
        await opens(l.username, l.slug, { headers: { cookie: asHeader(logIn(crypto.randomUUID())) } });
      } else {
        await opens(l.username, l.slug, { loggedIn: true });
        expect(l.opened()).toHaveLength(0);
        // Somebody else who has an account here is an employer like any other.
        await signIn(which);
        await opens(l.username, l.slug, { loggedIn: true });
      }
      expect(l.opened()).toHaveLength(1);
    });

    test("a robot, another site, a page that isn't a link's and nonsense keep nothing", async () => {
      const l = await withLink(which);
      const them = l.username;
      for (const headers of [
        { "user-agent": "Slackbot-LinkExpanding 1.0" },
        { "user-agent": CHROME.replace("Chrome/", "HeadlessChrome/") },
        { "user-agent": undefined },
        { "sec-fetch-site": "cross-site" },
        // The page's script looks too. A browser or an add-on that sends only the header is caught here.
        { dnt: "1" },
        { "sec-gpc": "1" },
        { origin: undefined },
        { origin: "null" },
        { origin: "https://evil.example" },
        { origin: "https://www.exhbt.co.uk" },
        { origin: "https://nobody-here.exhbt.co.uk" },
      ]) await opens(them, l.slug, { headers });
      for (const body of ["", "{", "null", "[]", JSON.stringify({ p: 7 }), JSON.stringify({ p: "/" }), JSON.stringify({ p: "/project-0" }), JSON.stringify({ p: `/${l.slug}/more` }), JSON.stringify({ p: `/${"x".repeat(2_000)}` })]) await opens(them, l.slug, { body });
      expect(l.opened()).toHaveLength(0);
    });

    test("a link that is off, and one on a plan with no job links, keep nothing", async () => {
      const off = await withLink(which, {}, { status: "off" });
      await opens(off.username, off.slug);
      expect(off.opened()).toHaveLength(0);
      const down = await withLink(which);
      down.me.onPlan("premium");
      await opens(down.username, down.slug);
      expect(down.opened()).toHaveLength(0);
      down.me.onPlan("max");
      await opens(down.username, down.slug);
      expect(down.opened()).toHaveLength(1);
    });

    test("two openings within half an hour are one visit", async () => {
      const l = await withLink(which);
      put(which, "job_link_opened", l.me.userId, l.id, 29 / 60);
      await opens(l.username, l.slug);
      expect(l.opened()).toHaveLength(1);
      const later = await withLink(which);
      put(which, "job_link_opened", later.me.userId, later.id, 31 / 60);
      await opens(later.username, later.slug);
      expect(later.opened()).toHaveLength(2);
      // Two that got in together are read as one.
      put(which, "job_link_opened", later.me.userId, later.id, 0);
      expect((await openedOf(later.me.userId, [await later.link()]))[later.id]!.opened).toHaveLength(2);
    });

    test("more than ten a minute from one connection are not looked at", async () => {
      const busy = { "cf-connecting-ip": `busy-${which}` };
      const l = await withLink(which);
      for (let i = 0; i < 10; i++) await opens(l.username, "not-a-link", { headers: busy });
      await opens(l.username, l.slug, { headers: busy });
      expect(l.opened()).toHaveLength(0);
      await opens(l.username, l.slug);
      expect(l.opened()).toHaveLength(1);
    });

    test("while it is off for everyone only an admin's links are counted, whoever visits, and only their page says so", async () => {
      set({ EXHBT_OPENED: undefined });
      const l = await withLink(which);
      const before = await loadJobLink(l.username, l.slug);
      expect(before).not.toBeNull();
      expect("counted" in before!).toBe(false);
      expect("counted" in ((await loadJobLinkPreview(l.id, l.me.userId)) as object)).toBe(false);
      await opens(l.username, l.slug);
      expect(l.opened()).toHaveLength(0);

      if (which === "supabase") tables.get("profiles")!.find((r) => r.id === l.me.userId)!.role = "exhbt_admin";
      else l.me.makeAdmin();
      expect((await loadJobLink(l.username, l.slug))!.counted).toBe("Maya Clarke");
      await opens(l.username, l.slug);
      expect(l.opened()).toHaveLength(1);
      // The owner's preview shows the page as the employer gets it, with that line, and looking at it is no opening.
      expect(((await loadJobLinkPreview(l.id, l.me.userId)) as { counted?: string }).counted).toBe("Maya Clarke");
      expect(l.opened()).toHaveLength(1);
    });

    test("Copy link is kept once a day, for the owner alone, and only where the part is", async () => {
      const l = await withLink(which);
      const copies = () => rows(which).filter((e) => e.name === "job_link_copied" && e.props.linkId === l.id);
      put(which, "job_link_copied", l.me.userId, l.id, 30);
      await noteJobLinkCopied(l.id);
      await noteJobLinkCopied(l.id);
      expect(copies()).toHaveLength(2);
      await noteJobLinkCopied("not-an-id");
      set({ EXHBT_OPENED: undefined });
      const none = await withLink(which);
      await noteJobLinkCopied(none.id);
      // Somebody else's link: `none`'s owner is the one signed in now.
      set({ EXHBT_OPENED: "on" });
      await noteJobLinkCopied(l.id);
      expect(rows(which).filter((e) => e.name === "job_link_copied" && [l.id, none.id].includes(e.props.linkId as string))).toHaveLength(2);
    });

    test("a time goes after a year, with its link, and with the account", async () => {
      const [l, other] = [await withLink(which), await withLink(which)];
      const YEAR = 365 * 24;
      put(which, "job_link_opened", l.me.userId, l.id, YEAR + 1);
      put(which, "job_link_copied", l.me.userId, l.id, YEAR + 1);
      put(which, "job_link_opened", l.me.userId, l.id, YEAR - 1);
      // One too old is not shown, even before it is cleared.
      expect((await openedOf(l.me.userId, [await l.link()]))[l.id]).toMatchObject({ opened: [expect.any(String)], copied: [] });
      // Anybody's opening clears everybody's old ones, so a link nobody opens again keeps none for ever.
      await opens(other.username, other.slug);
      expect(rows(which).filter((e) => e.props.linkId === l.id)).toHaveLength(1);

      put(which, "job_link_copied", l.me.userId, l.id, 2);
      expect(await l.me.store.deleteJobLink(l.id, other.me.userId)).toBe(false);
      expect(rows(which).filter((e) => e.props.linkId === l.id)).toHaveLength(2);
      expect(await l.me.store.deleteJobLink(l.id, l.me.userId)).toBe(true);
      expect(rows(which).filter((e) => e.props.linkId === l.id)).toHaveLength(0);
      expect(other.opened()).toHaveLength(1);
      if (which === "memory") {
        await other.me.store.deleteUserData(other.me.userId);
        expect(other.opened()).toHaveLength(0);
      }
    });

    test("an opening that arrives while its link is being deleted leaves nothing behind", async () => {
      const l = await withLink(which);
      const { getStore } = storeModule;
      let raced = 0;
      // The link goes after it has been read and before the time is written.
      storeModule.getStore = () => {
        const store = getStore();
        const log = store.logEvent.bind(store);
        store.logEvent = async (...event) => {
          if (event[0] === "job_link_opened") raced += Number(await l.me.store.deleteJobLink(l.id, l.me.userId));
          return log(...event);
        };
        return store;
      };
      try {
        await opens(l.username, l.slug);
      } finally {
        storeModule.getStore = getStore;
      }
      expect(raced).toBe(1);
      expect(rows(which).filter((e) => e.props.linkId === l.id)).toEqual([]);
      // Nobody else can clear a link's times.
      const mine = await withLink(which);
      put(which, "job_link_opened", mine.me.userId, mine.id, 2);
      expect(await mine.me.store.deleteJobLink(mine.id, "somebody-else")).toBe(false);
      expect(mine.opened()).toHaveLength(1);
    });

    test("a link that is off, and one whose plan has lost its job links, are told apart", async () => {
      const [off, on] = [await withLink(which, {}, { status: "off" }), await withLink(which)];
      const shut = async (l: typeof on) => (await openedOf(l.me.userId, [await l.link()]))[l.id]!.shut;
      expect([await shut(off), await shut(on)]).toEqual(["off", null]);
      on.me.onPlan("premium");
      expect(await shut(on)).toBe("plan");
    });

    test("the first look marks when we began, once", async () => {
      const l = await withLink(which);
      const first = (await openedOf(l.me.userId, [await l.link()]))[l.id]!;
      expect(Date.parse(first.began)).toBeGreaterThan(Date.now() - 5_000);
      await new Promise((done) => setTimeout(done, 60));
      const again = (await openedOf(l.me.userId, [await l.link()]))[l.id]!;
      expect(Math.abs(Date.parse(again.began) - Date.parse(first.began))).toBeLessThan(1_000);
      expect(rows(which).filter((e) => e.name === "job_link_times_began" && e.userId === l.me.userId)).toHaveLength(1);
    });
  });
}

test("no more of a long message is read than shows it is one", async () => {
  let given = 0;
  const body = new ReadableStream({
    pull(c) {
      given += 1;
      c.enqueue(new Uint8Array(64 * 1024).fill(32));
    },
  });
  const res = await POST(new NextRequest("https://app.exhbt.co.uk/api/opened", { method: "POST", headers: { host: "app.exhbt.co.uk", origin: "https://sam.exhbt.co.uk", "user-agent": CHROME, "cf-connecting-ip": "long" }, body, duplex: "half" }));
  expect(res.status).toBe(204);
  expect(given).toBeLessThan(5);
});

test("who a browser says is logged in is read from this project's cookie alone, and a broken one says nobody", async () => {
  const id = crypto.randomUUID();
  expect(await saysTheyAre(logIn(id), DB)).toBe(id);
  expect(await saysTheyAre(logIn(id).slice(0, 1), DB)).toBeNull();
  expect(await saysTheyAre(logIn(id), "https://another.test")).toBeNull();
  for (const value of ["", "base64-", "base64-!!", "{}", JSON.stringify({ access_token: "a.b.c" })]) expect(await saysTheyAre([{ name: "sb-db-auth-token", value }], DB), value).toBeNull();
  expect(await saysTheyAre([], DB)).toBeNull();
});

test("the route reaches no server action, and the editor never the beacon", () => {
  const server = [...reached("app/api/opened/route.ts", "server").keys()];
  expect(server.filter((f) => /actions\.ts$|try-first-server/.test(f))).toEqual([]);
  expect([...reached("components/portfolio-editor/PortfolioEditor.tsx", "server").keys()].filter((f) => f === "components/portfolio/opened/Opened.tsx")).toEqual([]);
});
