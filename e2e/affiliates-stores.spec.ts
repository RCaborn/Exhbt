import { expect, test } from "@playwright/test";
import Stripe from "stripe";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Payments, States } from "../components/affiliates/Dashboard";
import { DAYS_HELD, LEAST_PENCE, type Charge } from "../lib/affiliates";
import { AFFILIATE_PENCE, PRICE_PENCE } from "../lib/entitlements";
import { calls, functions, lacking, on, STORES, tables, type Which } from "./graphs-stores";

const pounds = (n: number) => `£${(n * AFFILIATE_PENCE) / 100}`, LEAST = `£${LEAST_PENCE / 100}`;

/*
 * Affiliates (decision 0062) on both stores: the memory one, and the live one over the stand-in for the database
 * (./graphs-stores.ts), with and without the columns 20261226000000_affiliates.sql adds. It opens no page, and Stripe is
 * a function handed in. The rules by themselves are e2e/affiliates-rules.spec.ts.
 */

/** The request these run in: its cookies, and the headers it came with. */
const jar = new Map<string, { value: string; domain?: string; maxAge?: number }>();
const sent = new Headers();
const asked = {
  headers: async () => sent,
  cookies: async () => ({
    get: (name: string) => jar.get(name),
    has: (name: string) => jar.has(name),
    set: ({ name, ...c }: { name: string; value: string; domain?: string; maxAge?: number }) => void jar.set(name, c),
  }),
};
/* eslint-disable @typescript-eslint/no-require-imports */
const request = require("next/headers") as Record<string, unknown>;
const site = require("../lib/affiliates-server") as typeof import("../lib/affiliates-server");
const { memorySnapshot } = require("../lib/store") as typeof import("../lib/store");
const webhook = require("../app/api/stripe/webhook/route") as { POST(req: Request): Promise<Response> };
/* eslint-enable @typescript-eslint/no-require-imports */

const real = { ...request };

/** As pay_affiliates does, whose own SQL was run on a real Postgres before it was written here. */
functions.set("pay_affiliates", ({ p_by, p_rows }) => {
  const rows = p_rows as { id: string; ref: string; off: boolean }[], all = tables.get("referrals")!;
  const hit = rows.map((t) => [t, all.find((r) => r.id === t.id && (t.off ? r.status === "credited" && r.voided_at && !r.taken_off : r.status === "earned"))] as const);
  if (hit.some(([, r]) => !r) || !rows.some((t) => !t.off)) throw new Error("already paid");
  for (const [t, r] of hit) Object.assign(r!, t.off ? { taken_off: t.ref } : { status: "credited", credited_at: new Date().toISOString(), credit_ref: t.ref, paid_by: p_by });
});

/** As unpay_affiliate does. */
functions.set("unpay_affiliate", ({ p_ref }) => {
  const all = tables.get("referrals")!, made = all.filter((r) => r.credit_ref === p_ref);
  if (!made.length || made.some((r) => r.taken_off)) throw new Error("cannot undo");
  for (const r of made) Object.assign(r, { status: "earned", credited_at: null, credit_ref: null, paid_by: null });
  for (const r of all) if (r.taken_off === p_ref) r.taken_off = null;
});

/** Every column the change adds. */
const NEW = [
  ...["affiliate_at", "affiliate_terms", "affiliate_name", "affiliate_closed_at", "affiliate_paused"].map((c) => `profiles.${c}`),
  ...["customer_id", "pence", "reward", "plan", "voided_at", "void_why", "paid_by", "taken_off"].map((c) => `referrals.${c}`),
];

/** What Stripe's Checkout sends us, signed, to the route itself. The subscription comes with it, so nothing is asked of Stripe. */
async function stripeSays(type: string, o: { userId: string; bought: "premium" | "max"; now?: "premium" | "max"; pence: number; paid?: boolean }) {
  Object.assign(process.env, { STRIPE_WEBHOOK_SECRET: "whsec_x", STRIPE_PRICE_PREMIUM: "price_p", STRIPE_PRICE_MAX: "price_m" });
  const created = Math.floor(Date.now() / 1000), metadata = { user_id: o.userId, plan: o.bought };
  const subscription = { id: `sub_${o.userId}`, object: "subscription", customer: `cus_${o.userId}`, status: "active", metadata, items: { data: [{ price: { id: o.now === "max" ? "price_m" : "price_p" }, current_period_end: created + 365 * 86_400 }] } };
  const session = { id: "cs_1", object: "checkout.session", mode: "subscription", client_reference_id: o.userId, metadata, payment_status: o.paid === false ? "unpaid" : "paid", amount_total: o.pence, currency: "gbp", subscription };
  const payload = JSON.stringify({ id: `evt_${crypto.randomUUID()}`, object: "event", type, created, livemode: false, data: { object: session } });
  const res = await webhook.POST(new Request("https://app.test/api/stripe/webhook", { method: "POST", body: payload, headers: { "stripe-signature": Stripe.webhooks.generateTestHeaderString({ payload, secret: "whsec_x" }) } }));
  expect(res.status).toBe(200);
}

/** What a dashboard says of somebody's money, in words. The test runner gives JSX a form of its own, so React's elements are made of it here. */
function says(mine: NonNullable<Awaited<ReturnType<typeof site.myAffiliate>>>): string {
  const real = (n: unknown): ReactNode => {
    if (Array.isArray(n)) return n.map(real);
    if (!n || typeof n !== "object") return n as ReactNode;
    const { type, props, key } = n as { type: unknown; props: { children?: unknown }; key?: string };
    return typeof type === "function" ? real(type(props)) : createElement(typeof type === "string" ? type : "p", { ...props, key }, ...[props.children].flat().map(real));
  };
  const html = [States({ ...mine }), Payments({ mine })].map((part) => renderToStaticMarkup(real(part))).join(" ");
  return html.replace(/<\/(li|h2)>/g, "|").replace(/<\/b><span>|<\/span><(b|span)>/g, ", ").replace(/<[^>]+>/g, "").replaceAll("&#x27;", "'");
}

const DAY = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY);
/** The next 1st. What is ready by then is what the next payment is made of. */
const THE_1ST = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() + 1, 1));
/** Runs `work` on another day: everything here, the database's own clock too, reads this one. */
async function onDay<T>(when: string, work: () => Promise<T>): Promise<T> {
  const Real = Date, at = Real.parse(when);
  globalThis.Date = class extends Real {
    constructor(...of: unknown[]) {
      super(...((of.length ? of : [at]) as [number]));
    }
    static now = () => at;
  } as DateConstructor;
  try {
    return await work();
  } finally {
    globalThis.Date = Real;
  }
}
const good = async (): Promise<Charge> => ({ pence: PRICE_PENCE.premium, refunded: 0, disputed: false, card: null });

let n = 0;
/** A store with nobody of these in it but whom a test makes. Each name is new, so tests never meet. */
function world(which: Which) {
  const { store } = on(which);
  const made = (id: string, days: number) => {
    if (which === "supabase") return void tables.set("profiles", [...(tables.get("profiles") ?? []), { id, email: `${id}@x.test`, name: id, created_at: ago(days).toISOString(), affiliate_at: null, affiliate_name: null, affiliate_closed_at: null, affiliate_paused: false }]);
    memorySnapshot()!.profiles.set(id, { userId: id, name: id, createdAt: ago(days).toISOString(), layout: {} } as never);
  };
  const person = (word: string, days = 1) => {
    const id = `${word}-${++n}`;
    made(id, days);
    return id;
  };
  const affiliate = async (word = "maya") => {
    const id = person(word, 400);
    expect(await site.join(id, { name: id, adult: true, ad: true, visa: false })).toEqual({ ok: true });
    return id;
  };
  const founder = (word = "founder") => {
    const id = person(word, 400);
    if (which === "supabase") tables.get("profiles")!.find((p) => p.id === id)!.role = "exhbt_admin";
    else (memorySnapshot()!.admins ??= new Set()).add(id);
    return id;
  };
  type Pay = Partial<Parameters<typeof site.recordSale>[0]>;
  /** What the webhook does once the plan is saved. */
  const pays = async (userId: string, over: Pay = {}) => {
    const subscriptionId = over.subscriptionId ?? `sub_${userId}`;
    await store.upsertSubscription({ userId, plan: over.plan ?? "premium", status: "active", customerId: `cus_${userId}`, subscriptionId, renewsAt: null, lastEventAt: null });
    await site.recordSale({ userId, livemode: false, paid: true, pence: PRICE_PENCE.premium, currency: "gbp", plan: "premium", customerId: `cus_${userId}`, subscriptionId, at: new Date(), ...over });
  };
  /** A student this person sent, who paid so many days ago. */
  const sold = async (sender: string, days: number, over: Pay = {}) => {
    const id = person("sam", days + 1);
    expect(await store.setReferrer(id, sender)).toBe(true);
    await pays(id, { at: ago(days), ...over });
    return id;
  };
  const row = async (id: string) => (await store.getReferral(id))!;
  /** Takes away the sales of the tests before, for one that reads the sum of everybody's. */
  const alone = () => void (which === "supabase" ? tables.set("referrals", []) : memorySnapshot()!.referrals.clear());
  return { store, person, affiliate, founder, pays, sold, row, alone };
}

test.beforeEach(() => {
  Object.assign(request, asked);
  process.env.EXHBT_AFFILIATES = "on";
  jar.clear();
  calls.length = 0;
  lacking.clear();
  for (const k of [...sent.keys()]) sent.delete(k);
});
test.afterAll(() => {
  // For a spec that runs after this one in the same process.
  Object.assign(request, { headers: real.headers, cookies: real.cookies });
  functions.clear();
  lacking.clear();
  delete process.env.EXHBT_AFFILIATES;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
});

for (const which of STORES)
  test.describe(`On the ${which} store`, () => {
    test("joining takes a name once, for one person", async () => {
      const w = world(which);
      const maya = await w.affiliate();
      const theo = w.person("theo");
      const said = { adult: true, ad: true, visa: false };
      expect(await site.join(theo, { ...said, name: maya })).toEqual({ ok: false, error: "Somebody has that one" });
      expect(await site.nameTaken(maya)).toBe("Somebody has that one");
      expect(await site.nameTaken(theo)).toBeNull();
      expect(await site.join(theo, { ...said, visa: true, name: theo })).toMatchObject({ ok: false });
      expect(await w.store.getAffiliate(theo)).toBeNull();
      expect(await site.join(theo, { ...said, name: ` ${theo.toUpperCase()} ` })).toEqual({ ok: true });
      expect(await site.join(theo, { ...said, name: `${theo}b` })).toEqual({ ok: false, error: "You have a link already." });
      expect(await w.store.getAffiliate(theo)).toMatchObject({ name: theo, terms: expect.stringMatching(/^\d{4}-\d\d-\d\d$/), closedAt: null });
      expect(await w.store.findAffiliate(theo)).toMatchObject({ userId: theo });
    });

    test("a new account is saved with whoever sent it, once, and the address is tidy after", async () => {
      const w = world(which);
      const [maya, theo] = [await w.affiliate(), await w.affiliate("theo")];
      const sam = w.person("sam");
      const at = new Date().toISOString();
      expect(await site.recordSender({ id: sam, created_at: at }, `/build?step=make&for=1&with=${maya}`)).toBe("/build?step=make&for=1");
      expect(await w.row(sam)).toMatchObject({ referrerId: maya, status: "pending" });
      // Their second visit, by somebody else's link.
      expect(await site.recordSender({ id: sam, created_at: at }, `/build?with=${theo}`)).toBe("/build");
      expect((await w.row(sam)).referrerId).toBe(maya);
    });

    test("an account is new until a day after its first log-in, however long the first link waited", async () => {
      const w = world(which);
      const maya = await w.affiliate();
      const [late, old] = [w.person("sam", 9), w.person("old", 9)];
      const now = new Date().toISOString();
      await site.recordSender({ id: late, created_at: ago(9).toISOString(), email_confirmed_at: now }, `/build?with=${maya}`);
      expect((await w.row(late)).referrerId).toBe(maya);
      await site.recordSender({ id: old, created_at: ago(9).toISOString(), email_confirmed_at: ago(8).toISOString() }, `/build?with=${maya}`);
      expect(await w.store.getReferral(old)).toBeNull();
    });

    test("nobody is saved for an old account, one's own link, a name nobody has or a closed one", async () => {
      const w = world(which);
      const [maya, theo, gone] = [await w.affiliate(), await w.affiliate("theo"), await w.affiliate("gone")];
      const founder = w.founder();
      await site.pause(founder, theo);
      expect(await site.leave(gone)).toEqual({ ok: true });
      const now = new Date().toISOString();
      const cases: [id: string, madeAt: string, name: string][] = [
        [w.person("old"), ago(2).toISOString(), maya],
        [maya, now, maya],
        [w.person("sam"), now, "nobody-has-this"],
        [w.person("sam"), now, theo],
        [w.person("sam"), now, gone],
      ];
      for (const [id, madeAt, name] of cases) {
        expect(await site.recordSender({ id, created_at: madeAt }, `/build?with=${name}`), name).toBe("/build");
        expect(await w.store.getReferral(id), `${id} by ${name}`).toBeNull();
      }
    });

    test("nothing is kept in the browser: with no name in the address nobody is saved", async () => {
      const w = world(which);
      const maya = await w.affiliate();
      jar.set("exhbt_ref", { value: maya });
      const [sam, ann] = [w.person("sam"), w.person("ann")];
      for (const [id, next] of [[sam, "/portfolio"], [ann, `/portfolio?with=${maya}`]] as const) await site.recordSender({ id, created_at: new Date().toISOString() }, next);
      expect(await w.store.getReferral(sam)).toBeNull();
      expect((await w.row(ann)).referrerId).toBe(maya);
      expect([...jar.keys()]).toEqual(["exhbt_ref"]);
      jar.clear();
    });

    test("a name typed on Billing is saved, changed and taken out, until they pay", async () => {
      const w = world(which);
      const [maya, theo] = [await w.affiliate(), await w.affiliate("theo")];
      const sam = w.person("sam", 80);
      expect(await site.senderOf(sam)).toEqual({ name: null, left: false, canChange: true, came: null });
      expect(await site.saySender(sam, `https://exhbt.co.uk/with/${maya}`)).toEqual({ ok: true });
      expect(await site.senderOf(sam)).toEqual({ name: maya, left: false, canChange: true, came: null });
      expect(await site.saySender(sam, theo)).toEqual({ ok: true });
      expect((await w.row(sam)).referrerId).toBe(theo);
      expect(await site.saySender(sam, "nobody-has-this")).toMatchObject({ ok: false, error: expect.stringContaining("Nobody has that name") });
      expect((await w.row(sam)).referrerId).toBe(theo);
      expect(await site.saySender(sam, "")).toEqual({ ok: true });
      expect(await w.store.getReferral(sam)).toBeNull();
      expect(await site.saySender(sam, maya)).toEqual({ ok: true });
      await w.pays(sam);
      expect((await w.row(sam)).status).toBe("earned");
      for (const typed of [theo, ""]) expect(await site.saySender(sam, typed)).toMatchObject({ ok: false });
      expect(await site.senderOf(sam)).toEqual({ name: maya, left: false, canChange: false, came: null });
      expect((await w.row(sam)).referrerId).toBe(maya);

      // The name as we show it to them, and the address their browser shows after the link.
      const no = ++n, society = `leeds-physics-${no}`, leeds = w.person("leeds", 400);
      expect(await site.join(leeds, { name: society, adult: true, ad: true, visa: false })).toEqual({ ok: true });
      for (const typed of [`Leeds Physics ${no}`, ` leeds  physics ${no} `, `https://www.exhbt.co.uk/?with=${society}`, `www.exhbt.co.uk/pricing?asked=1&with=${society}#top`]) {
        const kim = w.person("kim");
        expect(await site.saySender(kim, typed), typed).toEqual({ ok: true });
        expect((await w.row(kim)).referrerId, typed).toBe(leeds);
      }
      expect(await site.saySender(maya, maya)).toMatchObject({ ok: false, error: expect.stringContaining("That’s you") });
      const old = w.person("old", 91);
      expect(await site.saySender(old, maya)).toMatchObject({ ok: false, error: expect.stringContaining("90 days") });
      expect(await site.senderOf(old)).toEqual({ name: null, left: false, canChange: false, came: null });
      // Somebody who has paid for a plan before, and one we gave a plan to.
      const [before, given] = [w.person("before"), w.person("given")];
      for (const [id, sub] of [[before, "sub_old"], [given, "comp_1"]] as const) await w.store.upsertSubscription({ userId: id, plan: "premium", status: "canceled", customerId: null, subscriptionId: `${sub}${id}`, renewsAt: null });
      expect(await site.saySender(before, maya)).toMatchObject({ ok: false });
      expect(await site.saySender(given, maya)).toEqual({ ok: true });
    });

    test("somebody with an account who comes by a link is offered its name, and nothing is saved by looking", async () => {
      const w = world(which);
      const [maya, theo] = [await w.affiliate(), await w.affiliate("theo")];
      const [sam, old, paid] = [w.person("sam", 30), w.person("old", 91), w.person("paid", 30)];
      const came = async (id: string, said: unknown) => (await site.senderOf(id, said)).came;
      expect(await came(sam, maya)).toBe(maya);
      expect(await w.store.getReferral(sam), "looking saves nobody").toBeNull();
      for (const said of [undefined, "", "nobody-has-this", "<b>x</b>", [maya, theo], { with: maya }]) expect(await came(sam, said), JSON.stringify(said)).toBeNull();
      expect(await came(maya, maya), "their own").toBeNull();
      expect(await came(old, maya), "too late to say").toBeNull();
      await w.pays(paid);
      expect(await came(paid, maya), "has paid before").toBeNull();
      // Whoever is saved stays, whatever the next address says.
      expect(await site.saySender(sam, theo)).toEqual({ ok: true });
      expect(await site.senderOf(sam, maya)).toMatchObject({ name: theo, came: null });

      // Closed: nobody is offered it, and somebody who has it saved is told what it comes to.
      expect(await site.leave(theo)).toMatchObject({ ok: true });
      expect(await site.senderOf(sam)).toMatchObject({ name: theo, left: true, canChange: true });
      const kim = w.person("kim", 1);
      expect(await came(kim, theo)).toBeNull();
      expect(await site.saySender(kim, theo)).toMatchObject({ ok: false, error: "That link isn’t open at the moment. Check with whoever sent you." });
    });

    test("a first year earns once, however often the event comes, and a second plan earns nothing", async () => {
      const w = world(which);
      const maya = await w.affiliate();
      const sam = w.person("sam");
      await w.store.setReferrer(sam, maya);
      const at = ago(0);
      await w.pays(sam, { at });
      const first = await w.row(sam);
      expect(first).toMatchObject({ status: "earned", earnedAt: at.toISOString(), customerId: `cus_${sam}`, pence: PRICE_PENCE.premium, reward: AFFILIATE_PENCE, plan: "premium" });
      await w.pays(sam, { at: new Date() });
      await w.pays(sam, { subscriptionId: `sub_2${sam}`, plan: "max", pence: PRICE_PENCE.max });
      expect(await w.row(sam)).toEqual(first);
      expect(await w.store.listReferrals(maya)).toHaveLength(1);
    });

    test("what they bought is what counts, though they have moved to another plan by the time Stripe's word is read", async () => {
      const w = world(which);
      const maya = await w.affiliate();
      const [sam, cheap] = [w.person("sam"), w.person("sam")];
      for (const id of [sam, cheap]) await w.store.setReferrer(id, maya);
      await stripeSays("checkout.session.completed", { userId: sam, bought: "premium", now: "max", pence: PRICE_PENCE.premium });
      expect(await w.row(sam)).toMatchObject({ status: "earned", plan: "premium", pence: PRICE_PENCE.premium });
      // Max for the price of Premium is still too much off.
      await stripeSays("checkout.session.completed", { userId: cheap, bought: "max", now: "max", pence: PRICE_PENCE.premium });
      expect((await w.row(cheap)).status).toBe("pending");
    });

    test("money that takes days to arrive counts on the day it does", async () => {
      const w = world(which);
      const maya = await w.affiliate();
      const sam = w.person("sam");
      await w.store.setReferrer(sam, maya);
      await stripeSays("checkout.session.completed", { userId: sam, bought: "premium", pence: PRICE_PENCE.premium, paid: false });
      expect((await w.row(sam)).status).toBe("pending");
      await stripeSays("checkout.session.async_payment_succeeded", { userId: sam, bought: "premium", pence: PRICE_PENCE.premium });
      expect((await w.row(sam)).status).toBe("earned");
    });

    test("somebody who paid while the link was open counts, however late we hear of it", async () => {
      const w = world(which);
      const maya = await w.affiliate();
      const [before, after] = [w.person("sam"), w.person("sam")];
      for (const id of [before, after]) await w.store.setReferrer(id, maya);
      const paidAt = new Date(Date.now() - 3_600_000);
      expect(await site.leave(maya)).toEqual({ ok: true });
      await w.pays(before, { at: paidAt });
      await w.pays(after, { at: new Date(Date.now() + 1000) });
      expect((await w.row(before)).status).toBe("earned");
      expect((await w.row(after)).status).toBe("pending");
    });

    test("a payment that isn't a sale leaves the student as they were", async () => {
      const w = world(which);
      const maya = await w.affiliate();
      const cases: [why: string, over: Parameters<typeof w.pays>[1], days?: number][] = [
        ["a free first year", { pence: 0 }],
        ["a sale of a pound", { pence: 100 }],
        ["a Max at half price", { plan: "max", pence: PRICE_PENCE.max / 2 }],
        ["money that hasn't come", { paid: false }],
        ["an account of 91 days", {}, 91],
      ];
      for (const [why, over, days] of cases) {
        const sam = w.person("sam", days);
        await w.store.setReferrer(sam, maya);
        await w.pays(sam, over);
        expect((await w.row(sam)).status, why).toBe("pending");
      }
      // A free first year and then a paid one: that isn't their first. One that never went through doesn't use it up.
      const [free, stopped] = [w.person("sam"), w.person("sam")];
      for (const id of [free, stopped]) await w.store.setReferrer(id, maya);
      await w.pays(free, { pence: 0 });
      await w.pays(free, { subscriptionId: `sub_2${free}` });
      expect((await w.row(free)).status).toBe("pending");
      await w.store.upsertSubscription({ userId: stopped, plan: "premium", status: "incomplete_expired", customerId: null, subscriptionId: `sub_0${stopped}`, renewsAt: null });
      await w.pays(stopped);
      expect((await w.row(stopped)).status).toBe("earned");
      // Somebody nobody sent.
      const alone = w.person("sam");
      await w.pays(alone);
      expect(await w.store.getReferral(alone)).toBeNull();
    });

    // The memory store is refused on a finished site.
    if (which === "supabase") test("a test payment counts in development and never on a finished site", async () => {
      const w = world(which);
      const maya = await w.affiliate();
      const [a, b] = [w.person("sam"), w.person("sam")];
      for (const id of [a, b]) await w.store.setReferrer(id, maya);
      const env = process.env as Record<string, string | undefined>, had = env.NODE_ENV;
      try {
        env.NODE_ENV = "production";
        await w.pays(a, { livemode: false });
        await w.pays(b, { livemode: true });
      } finally {
        if (had === undefined) delete env.NODE_ENV;
        else env.NODE_ENV = had;
      }
      expect((await w.row(a)).status).toBe("pending");
      expect((await w.row(b)).status).toBe("earned");
    });

    test("left: what is there is paid however small, and no more is earned. Paused: earned, held, and paid once open", async () => {
      const w = world(which);
      const founder = w.founder();
      const [gone, paused] = [await w.affiliate("gone"), await w.affiliate("paused")];
      const late = [w.person("sam"), w.person("sam")];
      for (const [i, who] of [gone, paused].entries()) {
        await w.sold(who, 31);
        await w.store.setReferrer(late[i]!, who);
      }
      const due = async () => Object.fromEntries((await site.foundersList(founder, new Date(), good)).toPay.filter((p) => [gone, paused].includes(p.userId)).map((p) => [p.userId, p.pence]));
      expect(await due()).toEqual({});
      expect(await site.leave(gone)).toEqual({ ok: true });
      await site.pause(founder, paused);
      expect(await due()).toEqual({ [gone]: AFFILIATE_PENCE });
      for (const id of late) await w.pays(id, { at: new Date(Date.now() + 2 * DAY) });
      expect((await w.row(late[0]!)).status).toBe("pending");
      expect((await w.row(late[1]!)).status).toBe("earned");
      // Leaving doesn't end a pause, and coming back doesn't either.
      for (const go of [site.leave, site.comeBack]) expect(await go(paused)).toMatchObject({ ok: false });
      expect(await due()).toEqual({ [gone]: AFFILIATE_PENCE });
      for (let i = 0; i < 4; i++) await w.sold(paused, 31);
      await site.unpause(founder, paused);
      expect(await due()).toEqual({ [gone]: AFFILIATE_PENCE, [paused]: 5 * AFFILIATE_PENCE });
      expect(await site.comeBack(gone)).toEqual({ ok: true });
      expect((await w.store.getAffiliate(gone))!.closedAt).toBeNull();
    });

    test("Stripe is asked before anybody is paid: a refund, a dispute and no answer each hold their own sale back", async () => {
      const w = world(which);
      const founder = w.founder();
      const maya = await w.affiliate();
      const sams: string[] = [];
      for (let i = 0; i < 9; i++) sams.push(await w.sold(maya, 31));
      const young = await w.sold(maya, 1, { at: new Date(THE_1ST.getTime() - (DAYS_HELD - 1) * DAY) });
      const [refunded, disputed, silent, kind] = sams.map((s) => `cus_${s}`);
      const asked: string[] = [];
      const answers = async (customer: string): Promise<Charge> => {
        asked.push(customer);
        if (customer === silent) throw new Error("no answer");
        return { ...(await good()), refunded: customer === refunded ? 900 : customer === kind ? 100 : 0, disputed: customer === disputed };
      };
      const theirs = async (ask = answers) => {
        const list = await site.foundersList(founder, new Date(), ask);
        return { ...list, maya: list.toPay.find((p) => p.userId === maya), students: list.everyone.find((p) => p.userId === maya)!.students };
      };
      const list = await theirs();
      // The one with no answer isn't paid for, and is still a student who paid.
      expect(list).toMatchObject({ unchecked: 1, students: 8 });
      expect(list.maya).toMatchObject({ pence: 6 * AFFILIATE_PENCE, reference: expect.stringMatching(/^EXHBT [2-9A-HJ-NP-Z]{6}$/) });
      expect(asked).not.toContain(`cus_${young}`);
      expect(await w.row(sams[0]!)).toMatchObject({ status: "earned", voidWhy: "refunded" });
      expect(await w.row(sams[1]!)).toMatchObject({ status: "earned", voidWhy: "disputed" });
      // The next time it answers. What was voided stays voided, with the reason it had, and isn't asked about.
      asked.length = 0;
      const next = await theirs(async (c) => (asked.push(c), good()));
      expect(next).toMatchObject({ unchecked: 0, students: 8, maya: { pence: 7 * AFFILIATE_PENCE } });
      expect(asked).not.toContain(refunded);
      expect(next.maya!.reference).not.toBe(list.maya!.reference);
      expect((await theirs(good)).maya!.reference).toBe(next.maya!.reference);
    });

    test("a refund before a sale is processed is never due; one after it was paid comes out of the next payment", async () => {
      const w = world(which);
      const founder = w.founder();
      const maya = await w.affiliate();
      const [early] = [await w.sold(maya, 3)];
      const sams: string[] = [];
      for (let i = 0; i < 5; i++) sams.push(await w.sold(maya, 40));
      const back = new Set([`cus_${early}`]);
      const ask = async (c: string): Promise<Charge> => ({ ...(await good()), refunded: back.has(c) ? 900 : 0 });
      const list = async (now = new Date()) => (await site.foundersList(founder, now, ask)).toPay.find((p) => p.userId === maya);
      const first = (await list())!;
      expect(first.ready.map((r) => r.referredId).sort()).toEqual([...sams].sort());
      expect(await site.markPaid(founder, await site.shownToPay([first]))).toEqual({ ok: true });
      expect(await list()).toBeUndefined();

      back.add(`cus_${sams[0]}`);
      for (let i = 0; i < 5; i++) await w.sold(maya, 35);
      // Five ready and one to come off is under the least we pay, so it waits.
      expect(await list()).toBeUndefined();
      expect(await w.row(sams[0]!)).toMatchObject({ status: "credited", voidWhy: "refunded", creditRef: first.reference });
      await w.sold(maya, 35);
      const second = (await list())!;
      expect(second).toMatchObject({ pence: 5 * AFFILIATE_PENCE, off: [{ referredId: sams[0] }] });
      expect(await site.markPaid(founder, await site.shownToPay([second]))).toEqual({ ok: true });
      expect((await w.row(sams[0]!)).takenOff).toBe(second.reference);
      const mine = (await site.myAffiliate(maya))!;
      expect(mine.payments.map((p) => [p.ref, p.students, p.pence]).sort()).toEqual([[first.reference, 5, 5 * AFFILIATE_PENCE], [second.reference, 6, 5 * AFFILIATE_PENCE]].sort());
      expect(await list(new Date(Date.now() + 25 * DAY))).toBeUndefined();
    });

    test("Paid pays exactly what was shown, once, whoever presses first, and says who", async () => {
      const w = world(which);
      const [rory, alex] = [w.founder("one"), w.founder("two")];
      const [maya, theo] = [await w.affiliate(), await w.affiliate("theo")];
      for (let i = 0; i < 5; i++) for (const who of [maya, theo]) await w.sold(who, 31);
      const people = async () => (await site.foundersList(rory, new Date(), good)).toPay.filter((p) => [maya, theo].includes(p.userId));
      const shown = await site.shownToPay(await people());
      // Ready since the page was opened, so not on it.
      const later = await w.sold(maya, 31);
      const both = await Promise.all([site.markPaid(rory, shown), site.markPaid(alex, shown)]);
      expect(both.filter((r) => r.ok)).toHaveLength(1);
      const [first, second] = both[0]!.ok ? [rory, both[1]!] : [alex, both[0]!];
      expect(second).toEqual({ ok: false, error: expect.stringMatching(new RegExp(`^${first} marked these paid at \\d\\d:\\d\\d on \\d+ \\w+\\. Nothing has changed\\.$`)) });
      const rows = [...(await w.store.listReferrals(maya)), ...(await w.store.listReferrals(theo))];
      expect(rows.filter((r) => r.status === "credited")).toHaveLength(10);
      expect(new Set(rows.filter((r) => r.status === "credited").map((r) => r.paidBy))).toEqual(new Set([first]));
      expect(new Set(rows.map((r) => r.creditRef).filter(Boolean)).size).toBe(2);
      expect((await w.row(later)).status).toBe("earned");
      // Pressed again by the same person.
      expect(await site.markPaid(first, shown)).toEqual({ ok: false, error: expect.stringMatching(/^You marked these paid at /) });
      // A list with one paid row in it and one that isn't pays neither.
      const mixed = await site.shownToPay([{ ready: [rows.find((r) => r.status === "credited")!, await w.row(later)], off: [], reference: "EXHBT MIXED" }]);
      expect(await site.markPaid(rory, mixed)).toMatchObject({ ok: false });
      expect((await w.row(later)).status).toBe("earned");
      // Nothing but a list we signed, and nobody but a founder.
      for (const made of ["", "pay|[]", `${shown.slice(0, -3)}abc`]) expect(await site.markPaid(rory, made)).toMatchObject({ ok: false });
      await expect(site.markPaid(maya, shown)).rejects.toThrow("forbidden");
      for (const only of [() => site.foundersList(maya), () => site.pause(maya, theo), () => site.unpause(maya, theo)]) await expect(only()).rejects.toThrow("forbidden");
    });

    test("the list is what was ready on the 1st it names, so days later it is the same list; what was ready since waits for the next", async () => {
      const w = world(which);
      const founder = w.founder();
      const maya = await w.affiliate();
      const the1st = new Date("2027-01-01T09:00:00Z"), later = new Date("2027-01-04T20:00:00Z");
      const at = (days: number) => new Date(the1st.getTime() - days * DAY);
      for (let i = 0; i < 5; i++) await w.sold(maya, 40, { at: at(DAYS_HELD + 1) });
      const sixth = await w.sold(maya, 40, { at: at(DAYS_HELD - 2) });
      const list = async (now: Date) => {
        const all = await site.foundersList(founder, now, good);
        const maya_ = all.toPay.find((p) => p.userId === maya);
        return { day: maya_?.day.toISOString().slice(0, 10), isDue: maya_?.isDue, maya: maya_ };
      };
      // Before the day: the same people, and nothing is late.
      expect(await list(new Date("2026-12-27T09:00:00Z"))).toMatchObject({ day: "2027-01-01", isDue: false, maya: { pence: 5 * AFFILIATE_PENCE } });
      const first = await list(the1st), again = await list(later);
      expect(first).toMatchObject({ day: "2027-01-01", isDue: true, maya: { pence: 5 * AFFILIATE_PENCE } });
      expect(again).toMatchObject({ day: "2027-01-01", isDue: true, maya: { late: true } });
      expect(again.maya!.reference).toBe(first.maya!.reference);
      expect(says((await site.myAffiliate(maya, later))!)).toContain(`${pounds(6)} ready. ${pounds(5)} has been due since 1 January`);
      expect(await site.markPaid(founder, await site.shownToPay([again.maya!]))).toEqual({ ok: true });
      expect((await w.row(sixth)).status).toBe("earned");
      expect((await list(later)).maya).toBeUndefined();
    });

    test("somebody who leaves is paid what is ready on the 1st after that, however small", async () => {
      const w = world(which);
      const founder = w.founder();
      const gone = await w.affiliate("gone");
      await w.sold(gone, 100);
      await site.leave(gone);
      const { toPay } = await site.foundersList(founder, new Date(), good);
      expect(toPay.find((p) => p.userId === gone)).toMatchObject({ day: THE_1ST, isDue: false, pence: AFFILIATE_PENCE });
      expect((await site.myAffiliate(gone))!.payment).toMatchObject({ day: THE_1ST, due: AFFILIATE_PENCE, late: false });
    });

    test("their dashboard names the right 1st, and says why the money and the students don't match", async () => {
      const w = world(which);
      const founder = w.founder();
      const [late, near, back] = [await w.affiliate("late"), await w.affiliate("near"), await w.affiliate("back")];
      const dec = (day: string) => new Date(`2026-12-${day}T09:00:00Z`);
      const on = (who: string, day: string) => site.myAffiliate(who, new Date(`${day}T09:00:00Z`)).then((mine) => says(mine!));
      for (let i = 0; i < 5; i++) await w.sold(late, 1, { at: new Date("2026-12-16T09:00:00Z") });
      expect(await on(late, "2026-12-26")).toContain(`${pounds(5)} ready, paid on 1 January|`);
      expect(await on(late, "2026-12-26")).toContain(`1 January, 5 students, to come. We’ll email you to ask which account to pay it into., ${pounds(5)}`);
      expect(await on(late, "2027-01-01")).toContain(`${pounds(5)} ready, paid on 1 January|`);
      // A founder is a day behind: it is still January's money.
      expect(await on(late, "2027-01-02")).toContain(`${pounds(5)} ready, due since 1 January|`);
      expect(await on(late, "2027-01-02")).toContain(`1 January, 5 students, due now. We’ll email you to ask which account to pay it into., ${pounds(5)}`);

      for (let i = 0; i < 4; i++) await w.sold(near, 1, { at: new Date("2026-11-16T09:00:00Z") });
      expect(await on(near, "2026-12-26")).toContain(`1 January, Under ${LEAST}, so it waits, ${pounds(4)}`);
      expect(await on(near, "2026-12-26")).toContain(`${pounds(4)} ready. We pay from ${LEAST}|`);
      // The fifth is processed before the 1st.
      await w.sold(near, 1, { at: new Date("2026-12-22T09:00:00Z") });
      expect(await on(near, "2026-12-26")).toContain(`${pounds(4)} ready. ${pounds(5)} is paid on 1 January|${pounds(1)} processing, which takes ${DAYS_HELD} days|`);
      expect(await on(near, "2026-12-26")).toContain("1 January, 5 students, to come.");
      expect(await on(near, "2026-12-26")).not.toContain("waits");

      const sams: string[] = [];
      for (let i = 0; i < 5; i++) sams.push(await w.sold(back, 1, { at: new Date("2026-10-20T09:00:00Z") }));
      const refunds = async (c: string): Promise<Charge> => ({ ...(await good()), refunded: c === `cus_${sams[0]}` ? 900 : 0 });
      const first = (await site.foundersList(founder, new Date("2026-12-01T09:00:00Z"), good)).toPay.find((p) => p.userId === back)!;
      await site.markPaid(founder, await site.shownToPay([first]));
      for (let i = 0; i < 6; i++) await w.sold(back, 1, { at: new Date("2026-11-25T09:00:00Z") });
      const second = (await site.foundersList(founder, dec("27"), refunds)).toPay.find((p) => p.userId === back)!;
      expect(await on(back, "2026-12-27")).toContain(`${pounds(5)} ready, paid on 1 January|${pounds(1)} already taken off, for a student who got their money back|`);
      expect(await on(back, "2026-12-27")).toContain(`1 January, 6 students, less ${pounds(1)} for one who got their money back, to come.`);
      await site.markPaid(founder, await site.shownToPay([second]));
      expect(await on(back, "2027-01-02")).toContain(`6 students, less ${pounds(1)} for one who got their money back, by bank transfer. The reference was ${second.reference}., ${pounds(5)}`);
    });

    test("what a student can still cancel is named on the day, and can be left for the next 1st", async () => {
      const w = world(which);
      const founder = w.founder();
      const [maya, theo] = [await w.affiliate(), await w.affiliate("theo")];
      w.alone();
      const sold = async (who: string, n: number, on: string) => {
        for (let i = 0; i < n; i++) await w.sold(who, 1, { at: new Date(`${on}T10:00:00Z`) });
      };
      await sold(maya, 5, "2027-01-02");
      await sold(maya, 1, "2027-01-20");
      await sold(maya, 1, "2027-01-24");
      await sold(theo, 4, "2027-01-05");
      await sold(theo, 1, "2027-01-22");
      const on = async (day: string, leave = false) => {
        const list = await site.foundersList(founder, new Date(`${day}T09:00:00Z`), good, leave);
        return { open: list.open, leaves: list.leaves, maya: list.toPay.find((p) => p.userId === maya), theo: list.toPay.find((p) => p.userId === theo) };
      };
      const end = (day: string) => new Date(`${day}T23:59:59.999Z`);
      // Before the day a refund takes a sale off by itself, so nothing is said of it.
      expect(await on("2027-01-30")).toMatchObject({ open: null, maya: { isDue: false, open: null, pence: 7 * AFFILIATE_PENCE } });
      const all = await on("2027-02-01");
      expect(all).toMatchObject({
        open: { students: 3, pence: 3 * AFFILIATE_PENCE, until: end("2027-02-07") },
        maya: { isDue: true, pence: 7 * AFFILIATE_PENCE, open: { students: 2, pence: 2 * AFFILIATE_PENCE, until: end("2027-02-07") } },
        theo: { isDue: true, pence: 5 * AFFILIATE_PENCE, open: { students: 1, pence: AFFILIATE_PENCE, until: end("2027-02-05") } },
      });
      // Theo would be under the least without theirs, so one press would leave Maya's two and no more.
      expect(all).toMatchObject({ leaves: { students: 2, pence: 2 * AFFILIATE_PENCE }, maya: { open: { stays: false } }, theo: { open: { stays: true } } });
      // Left: what remains of Maya's is due, and Theo's stays whole, with the reference it had.
      const less = await on("2027-02-01", true);
      expect(less).toMatchObject({ leaves: all.leaves, maya: { isDue: true, pence: 5 * AFFILIATE_PENCE }, theo: { isDue: true, pence: 5 * AFFILIATE_PENCE, day: new Date("2027-02-01"), reference: all.theo!.reference } });
      expect(less.maya!.reference).not.toBe(all.maya!.reference);
      // A week on nobody can, so there is nothing to leave.
      expect(await on("2027-02-08", true)).toMatchObject({ open: null, leaves: null, maya: { isDue: true, late: true, pence: 7 * AFFILIATE_PENCE } });

      await onDay("2027-02-01T09:30:00Z", async () => expect(await site.markPaid(founder, await site.shownToPay([less.maya!]))).toEqual({ ok: true }));
      const mine = (await site.myAffiliate(maya, new Date("2027-02-01T10:00:00Z")))!;
      expect(mine.payment).toMatchObject({ day: new Date("2027-03-01"), late: false, owed: 2 * AFFILIATE_PENCE, due: 0 });
      expect(mine.pence).toMatchObject({ paid: 5 * AFFILIATE_PENCE, ready: 2 * AFFILIATE_PENCE });
    });

    test("what was left is the next 1st's once the rest is paid, for them and for the other founder; undone, all of it is due again", async () => {
      const w = world(which);
      const [rory, alex] = [w.founder("one"), w.founder("two")];
      const [maya, few, gone] = [await w.affiliate(), await w.affiliate("few"), await w.affiliate("gone")];
      const sold = async (who: string, n: number, on: string) => {
        const them: string[] = [];
        for (let i = 0; i < n; i++) them.push(await w.sold(who, 1, { at: new Date(`${on}T10:00:00Z`) }));
        return them;
      };
      const [old, young] = [await sold(maya, 5, "2026-12-05"), await sold(maya, 6, "2026-12-22")];
      for (const [who, n] of [[few, 5], [gone, 1]] as const) await sold(who, n, "2026-12-05");
      await sold(few, 2, "2026-12-22");
      await sold(gone, 1, "2026-12-22");
      await onDay("2026-12-28T10:00:00Z", () => site.leave(gone));
      const back = new Set<string>();
      const ask = async (c: string): Promise<Charge> => ({ ...(await good()), refunded: back.has(c) ? 900 : 0 });
      const list = async (when: string, leave = false) => {
        const all = await site.foundersList(alex, new Date(when), ask, leave);
        const of = (who: string) => all.toPay.find((p) => p.userId === who);
        return { maya: of(maya), few: of(few), gone: of(gone) };
      };
      const on = async (who: string, when: string) => says((await site.myAffiliate(who, new Date(when)))!);

      const jan = new Date("2027-01-01"), feb = new Date("2027-02-01");
      const less = await list("2027-01-01T09:00:00Z", true);
      expect(less).toMatchObject({ maya: { isDue: true, pence: 5 * AFFILIATE_PENCE }, few: { isDue: true, pence: 5 * AFFILIATE_PENCE }, gone: { isDue: true, pence: AFFILIATE_PENCE } });
      // Only looked at so far: nothing is left until the rest is paid.
      expect(await list("2027-01-02T09:00:00Z")).toMatchObject({ maya: { day: jan, isDue: true, pence: 11 * AFFILIATE_PENCE }, gone: { day: jan, pence: 2 * AFFILIATE_PENCE } });
      await onDay("2027-01-01T09:30:00Z", async () => {
        for (const p of [less.maya!, less.few!, less.gone!]) expect(await site.markPaid(rory, await site.shownToPay([p]))).toEqual({ ok: true });
      });

      for (const when of ["2027-01-01T10:00:00Z", "2027-01-04T09:00:00Z", "2027-01-31T23:00:00Z"]) {
        const rest = await list(when);
        expect(rest, when).toMatchObject({ maya: { day: feb, isDue: false, late: false, pence: 6 * AFFILIATE_PENCE, open: null }, few: undefined, gone: { day: feb, isDue: false, pence: AFFILIATE_PENCE } });
        const said = await on(maya, when);
        expect(said, when).toContain(`${pounds(5)} paid on 1 January|${pounds(6)} ready, paid on 1 February|`);
        expect(said, when).toContain("1 February, 6 students, to come.");
        expect(said, when).not.toContain("due");
        // Under the least, what was left waits, and isn't late.
        expect(await on(few, when), when).toContain(`1 February, Under ${LEAST}, so it waits, ${pounds(2)}`);
        expect(await on(gone, when), when).toContain(`${pounds(1)} ready, paid on 1 February|`);
      }
      expect(await list("2027-02-01T09:00:00Z")).toMatchObject({ maya: { day: feb, isDue: true, pence: 6 * AFFILIATE_PENCE }, few: undefined, gone: { isDue: true, pence: AFFILIATE_PENCE } });

      // Undone, all of it is January's again.
      expect(await site.unmarkPaid(alex, less.maya!.reference)).toEqual({ ok: true });
      expect(await list("2027-01-04T09:00:00Z")).toMatchObject({ maya: { day: jan, isDue: true, late: true, pence: 11 * AFFILIATE_PENCE } });
      expect(await on(maya, "2027-01-04T09:00:00Z")).toContain(`${pounds(11)} ready, due since 1 January|`);

      // Paid weeks late, one of what was left refunded and one of what was paid: both come off February's, once each.
      await onDay("2027-01-25T09:30:00Z", async () => expect(await site.markPaid(rory, await site.shownToPay([less.maya!]))).toEqual({ ok: true }));
      for (const id of [young[0]!, old[0]!]) back.add(`cus_${id}`);
      expect(await list("2027-01-26T09:00:00Z")).toMatchObject({ maya: undefined });
      expect(await on(maya, "2027-01-26T09:00:00Z")).toContain(`1 February, Under ${LEAST}, so it waits, ${pounds(4)}`);
      await sold(maya, 1, "2027-01-10");
      const next = (await list("2027-02-01T09:00:00Z")).maya!;
      expect(next).toMatchObject({ isDue: true, pence: 5 * AFFILIATE_PENCE, off: [{ referredId: old[0] }] });
      // Paid with the money taken off: nothing is left over, and nothing is taken off twice.
      await onDay("2027-02-03T09:30:00Z", async () => expect(await site.markPaid(rory, await site.shownToPay([next]))).toEqual({ ok: true }));
      expect((await site.myAffiliate(maya, new Date("2027-02-03T10:00:00Z")))!.pence).toMatchObject({ ready: 0, off: 0, paid: 10 * AFFILIATE_PENCE });

      // January's undone once February's has been paid: it is the next 1st's, as anything of theirs still to pay is.
      await sold(few, 3, "2027-01-10");
      const second = (await list("2027-02-01T09:00:00Z")).few!;
      await onDay("2027-02-01T09:30:00Z", async () => expect(await site.markPaid(rory, await site.shownToPay([second]))).toEqual({ ok: true }));
      expect(await site.unmarkPaid(rory, less.few!.reference)).toEqual({ ok: true });
      expect(await list("2027-02-04T09:00:00Z")).toMatchObject({ few: { day: new Date("2027-03-01"), isDue: false, pence: 5 * AFFILIATE_PENCE } });
    });

    test("somebody with too little without them keeps their whole payment, and is told of no wait", async () => {
      const w = world(which);
      const founder = w.founder();
      const [near, gone] = [await w.affiliate("near"), await w.affiliate("gone")];
      w.alone();
      for (let i = 0; i < 4; i++) await w.sold(near, 1, { at: new Date("2026-12-05T10:00:00Z") });
      for (const who of [near, gone]) await w.sold(who, 1, { at: new Date("2026-12-21T10:00:00Z") });
      // All that somebody who left has can still be cancelled.
      await onDay("2026-12-28T10:00:00Z", () => site.leave(gone));
      for (const leave of [false, true]) {
        const { open, leaves, toPay } = await site.foundersList(founder, new Date("2027-01-01T09:00:00Z"), good, leave);
        expect(leaves).toBeNull();
        expect(open).toMatchObject({ students: 2, pence: 2 * AFFILIATE_PENCE });
        expect(toPay.find((p) => p.userId === near)).toMatchObject({ isDue: true, pence: 5 * AFFILIATE_PENCE, open: { pence: AFFILIATE_PENCE, stays: true } });
        expect(toPay.find((p) => p.userId === gone)).toMatchObject({ isDue: true, pence: AFFILIATE_PENCE, open: { pence: AFFILIATE_PENCE, stays: true } });
      }
      for (const who of [near, gone]) for (const day of ["2026-12-30", "2027-01-01"]) expect(says((await site.myAffiliate(who, new Date(`${day}T09:00:00Z`)))!)).not.toContain("change their mind");
    });

    test("with money to come off, no more of a payment is said to be open than there is to pay", async () => {
      const w = world(which);
      const [founder, maya] = [w.founder(), await w.affiliate()];
      w.alone();
      const first: string[] = [];
      for (let i = 0; i < 5; i++) first.push(await w.sold(maya, 1, { at: new Date("2026-11-05T10:00:00Z") }));
      const ask = async (c: string): Promise<Charge> => ({ ...(await good()), refunded: back && c === `cus_${first[0]}` ? 900 : 0 });
      let back = false;
      const on = (when: string) => site.foundersList(founder, new Date(when), ask);
      const dec = (await on("2026-12-01T09:00:00Z")).toPay[0]!;
      await onDay("2026-12-01T09:30:00Z", async () => expect(await site.markPaid(founder, await site.shownToPay([dec]))).toEqual({ ok: true }));
      back = true;
      for (let i = 0; i < 6; i++) await w.sold(maya, 1, { at: new Date("2026-12-21T10:00:00Z") });
      // Six new sales, less the one refunded since: all twenty-five pounds of it can still be cancelled, and no thirty.
      const { open, toPay } = await on("2027-01-01T09:00:00Z");
      expect(toPay).toMatchObject([{ pence: 5 * AFFILIATE_PENCE, open: { students: 6, pence: 5 * AFFILIATE_PENCE, stays: true } }]);
      expect(open).toMatchObject({ pence: 5 * AFFILIATE_PENCE });
    });

    test("their dashboard says before the day what part may wait, once, and only while it is so", async () => {
      const w = world(which);
      const maya = await w.affiliate();
      const sold = async (n: number, on: string) => {
        for (let i = 0; i < n; i++) await w.sold(maya, 1, { at: new Date(`${on}T10:00:00Z`) });
      };
      const on = async (day: string) => says((await site.myAffiliate(maya, new Date(`${day}T09:00:00Z`)))!);
      await sold(5, "2026-12-05");
      expect(await on("2026-12-30")).not.toContain("change their mind");
      await sold(1, "2026-12-18");
      const one = `${pounds(1)} of the ${pounds(6)} due on 1 January is for a student who can still change their mind, so that part may wait until 1 February or longer.`;
      // Five pounds by themselves wouldn't be paid on that 1st either, unless more comes; five times that would.
      expect(await on("2026-12-30")).toContain(one);
      // The end of the 1st is the end of their 14 days.
      expect(await on("2027-01-01")).toContain(one);
      expect(await on("2027-01-02")).not.toContain("change their mind");
      await sold(4, "2026-12-23");
      // Said while some of it is still processing, and beside a list that names the same day and sum.
      for (const day of ["2026-12-26", "2026-12-30", "2027-01-01"]) {
        const said = await on(day);
        expect(said.split(`${pounds(5)} of the ${pounds(10)} due on 1 January is for students who can still change their mind, so that part may wait until 1 February.`), day).toHaveLength(2);
        expect(said, day).toMatch(new RegExp(`1 January, 10 students, to come\\..*, ${pounds(10)}`));
      }
      // Somebody who left is paid what is left of theirs then, however small.
      const gone = await w.affiliate("gone");
      for (const day of ["2026-12-05", "2026-12-19"]) await w.sold(gone, 1, { at: new Date(`${day}T10:00:00Z`) });
      await onDay("2026-12-28T10:00:00Z", () => site.leave(gone));
      expect(says((await site.myAffiliate(gone, new Date("2026-12-30T09:00:00Z")))!)).toContain("so that part may wait until 1 February.");
      // Under the least in all, nothing is due, so nothing is said to wait.
      const few = await w.affiliate("few");
      await w.sold(few, 1, { at: new Date("2026-12-23T10:00:00Z") });
      expect(says((await site.myAffiliate(few, new Date("2026-12-31T09:00:00Z")))!)).not.toContain("change their mind");
    });

    test("a founder can't pause somebody who has left, nor open their link: their last small payment stays due", async () => {
      const w = world(which);
      const founder = w.founder();
      const [gone, open] = [await w.affiliate("gone"), await w.affiliate("open")];
      await w.sold(gone, 40);
      expect(await site.leave(gone)).toEqual({ ok: true });
      const was = (await w.store.getAffiliate(gone))!;
      for (const press of [site.pause, site.unpause]) {
        await press(founder, gone);
        expect(await w.store.getAffiliate(gone)).toEqual(was);
      }
      expect((await site.foundersList(founder, new Date(), good)).toPay.find((p) => p.userId === gone)).toMatchObject({ state: "left", pence: AFFILIATE_PENCE });
      // Anybody else can be paused, and opened again.
      await site.pause(founder, open);
      expect(await w.store.getAffiliate(open)).toMatchObject({ paused: true });
      await site.unpause(founder, open);
      expect(await w.store.getAffiliate(open)).toMatchObject({ paused: false, closedAt: null });
    });

    test("a payment marked by mistake is taken back whole, by a founder, once, and not after a later one has taken money off for it", async () => {
      const w = world(which);
      const [rory, alex] = [w.founder("one"), w.founder("two")];
      const maya = await w.affiliate();
      const sams: string[] = [];
      const refunded = new Set<string>();
      const ask = async (c: string): Promise<Charge> => ({ ...(await good()), refunded: refunded.has(c) ? 900 : 0 });
      const list = async () => {
        const all = await site.foundersList(rory, new Date(), ask);
        return { due: all.toPay.find((p) => p.userId === maya), marked: all.marked.filter((m) => m.to === maya) };
      };
      const pay = async () => {
        const due = (await list()).due!;
        expect(await site.markPaid(rory, await site.shownToPay([due]))).toEqual({ ok: true });
        return due;
      };
      for (let i = 0; i < 5; i++) sams.push(await w.sold(maya, 40));
      const first = await pay();
      expect(await list()).toMatchObject({ due: undefined, marked: [{ ref: first.reference, pence: 5 * AFFILIATE_PENCE, by: rory }] });
      await expect(site.unmarkPaid(maya, first.reference)).rejects.toThrow("forbidden");
      expect(await site.unmarkPaid(alex, first.reference)).toEqual({ ok: true });
      expect(await site.unmarkPaid(alex, first.reference)).toMatchObject({ ok: false });
      expect(await list()).toMatchObject({ due: { reference: first.reference, pence: 5 * AFFILIATE_PENCE }, marked: [] });
      expect(await w.row(sams[0]!)).toMatchObject({ status: "earned", creditedAt: null, creditRef: null, paidBy: null });
      expect((await site.myAffiliate(maya))!.payments).toEqual([]);

      // Paid again, one refunded since, and the next payment five pounds less for it.
      await pay();
      refunded.add(`cus_${sams[0]}`);
      for (let i = 0; i < 6; i++) await w.sold(maya, 38);
      const second = await pay();
      expect(second.pence).toBe(5 * AFFILIATE_PENCE);
      expect(await site.unmarkPaid(rory, first.reference)).toMatchObject({ ok: false });
      expect((await w.row(sams[0]!)).status).toBe("credited");
      // The later one can be, and what it took off is still to come off.
      expect(await site.unmarkPaid(rory, second.reference)).toEqual({ ok: true });
      expect((await w.row(sams[0]!)).takenOff).toBeNull();
      expect((await list()).due).toMatchObject({ reference: second.reference, pence: 5 * AFFILIATE_PENCE });
    });

    test("two students on one card are marked, and so are many sales in one month", async () => {
      const w = world(which);
      const founder = w.founder();
      const [maya, theo] = [await w.affiliate(), await w.affiliate("theo")];
      const month = new Date("2027-03-20T12:00:00Z");
      const at = new Date("2027-02-02T12:00:00Z");
      const cards = new Map<string, string>();
      for (let i = 0; i < 6; i++) await w.sold(maya, 1, { at });
      for (let i = 0; i < 5; i++) cards.set(`cus_${await w.sold(theo, 1, { at })}`, i < 3 ? "one card" : `card ${i}`);
      const { toPay } = await site.foundersList(founder, month, async (c) => ({ ...(await good()), card: cards.get(c) ?? c }));
      expect(toPay.find((p) => p.userId === maya)!.look).toEqual({ sameCard: 0, inAMonth: 6 });
      expect(toPay.find((p) => p.userId === theo)!.look).toEqual({ sameCard: 3, inAMonth: 0 });
      // Whose sales they are, and which were on the one card, for the founder to open.
      const { sales } = toPay.find((p) => p.userId === theo)!;
      expect(sales.map((s) => s.card)).toEqual(["A", "A", "A", null, null]);
      expect(sales.map((s) => `cus_${s.student}`)).toEqual([...cards.keys()]);
    });

    test("their dashboard counts, and never says who", async () => {
      const w = world(which);
      const maya = await w.affiliate();
      sent.set("user-agent", "Mozilla/5.0");
      for (const opened of [site.linkOpened, site.linkOpened, site.startOpened]) expect((await opened(maya))!.userId).toBe(maya);
      sent.set("user-agent", "WhatsApp/2.2");
      expect((await site.linkOpened(maya))!.userId).toBe(maya);
      expect(await site.linkOpened("nobody-has-this")).toBeNull();
      const sams = [await w.sold(maya, 31), await w.sold(maya, 3), w.person("sam")];
      await w.store.setReferrer(sams[2]!, maya);
      await expect.poll(async () => (await site.myAffiliate(maya))!.counts).toEqual({ opened: 2, started: 1, accounts: 3, paid: 2 });
      const mine = (await site.myAffiliate(maya))!;
      expect(mine).toMatchObject({ name: maya, state: "open", pence: { waiting: AFFILIATE_PENCE, ready: AFFILIATE_PENCE, paid: 0, due: 0 }, payments: [] });
      expect(mine.sales.map((s) => s.is).sort()).toEqual(["ready", "waiting"]);
      for (const secret of [...sams, "cus_", "sub_"]) expect(JSON.stringify(mine)).not.toContain(secret);
      expect(await site.myAffiliate(sams[0]!)).toBeNull();
      expect(await site.owedTo(maya)).toBe(2 * AFFILIATE_PENCE);
      expect(await site.owedTo(sams[0]!)).toBe(0);
    });

    test("a lecture room that opens one link at once is counted whole, and a script on one connection isn't", async () => {
      const w = world(which);
      const maya = await w.affiliate();
      sent.set("user-agent", "Mozilla/5.0");
      sent.set("x-forwarded-for", `room-${maya}`);
      for (let i = 0; i < 130; i++) expect((await site.linkOpened(maya))!.userId).toBe(maya);
      sent.set("x-forwarded-for", `elsewhere-${maya}`);
      await site.linkOpened(maya);
      await expect.poll(async () => (await site.myAffiliate(maya))!.counts.opened).toBe(121);
    });

    test("a student who deletes their account takes nothing from the sender, and a sender who does leaves what was paid on record", async () => {
      const w = world(which);
      const founder = w.founder();
      const maya = await w.affiliate();
      const sams: string[] = [];
      for (let i = 0; i < 5; i++) sams.push(await w.sold(maya, 31));
      const [pending, theirs] = [w.person("sam"), w.person("sam")];
      for (const id of [pending, theirs]) await w.store.setReferrer(id, maya);
      await w.store.deleteUserData(sams[0]!);
      await w.store.deleteUserData(pending);
      const rows = await w.store.listReferrals(maya);
      expect(rows).toHaveLength(6);
      expect(rows.find((r) => r.customerId === `cus_${sams[0]}`)).toMatchObject({ referredId: null, status: "earned" });
      const due = (await site.foundersList(founder, new Date(), good)).toPay.find((p) => p.userId === maya)!;
      expect(due.pence).toBe(5 * AFFILIATE_PENCE);
      expect(await site.markPaid(founder, await site.shownToPay([due]))).toEqual({ ok: true });

      const said = JSON.stringify(await w.store.exportUserData(maya));
      expect(said).toContain(due.reference);
      for (const secret of [...sams, founder]) expect(said).not.toContain(secret);

      await w.store.deleteUserData(maya);
      const left = (await w.store.listReferrals()).filter((r) => r.creditRef === due.reference);
      expect(left).toHaveLength(5);
      expect(left.every((r) => r.referrerId === null && r.reward === AFFILIATE_PENCE && r.paidBy === founder)).toBe(true);
      // The student who hadn't paid yet has nobody to earn for.
      expect(await w.store.getReferral(theirs)).toBeNull();
      expect(await w.store.findAffiliate(maya)).toBeNull();
    });
  });

test.describe("A database that hasn't had the change", () => {
  test.beforeEach(() => NEW.forEach((c) => lacking.add(c)));

  test("with the switch off, nothing asks for a new column: signing in, a link, the webhook, deleting and the board", async () => {
    process.env.EXHBT_AFFILIATES = "off";
    const w = world("supabase");
    const [sam, founder] = [w.person("sam"), w.founder()];
    calls.length = 0;
    expect(await site.recordSender({ id: sam, created_at: new Date().toISOString() }, "/build?step=make&with=maya")).toBe("/build?step=make");
    expect(await site.linkOpened("maya")).toBeNull();
    expect(await site.startOpened("maya")).toBeNull();
    await site.recordSale({ userId: sam, livemode: true, paid: true, pence: 900, currency: "gbp", plan: "premium", customerId: "cus_1", subscriptionId: "sub_1", at: new Date() });
    // Not a question of the database, let alone one that names a column.
    expect(calls).toEqual([]);
    // These run whatever the switch says, on the columns there have always been.
    tables.set("referrals", [
      { id: "1", referrer_id: sam, referred_id: "x", status: "pending", created_at: ago(1).toISOString() },
      { id: "2", referrer_id: "y", referred_id: sam, status: "earned", created_at: ago(1).toISOString() },
    ]);
    expect(await w.store.exportUserData(sam)).toMatchObject({ referralsYouMade: [{ status: "pending" }], referralOnYourAccount: { status: "earned" } });
    expect((await w.store.adminRows(founder, "referrals", null)).rows).toHaveLength(2);
    await w.store.deleteUserData(sam);
    expect(tables.get("referrals")).toEqual([expect.objectContaining({ id: "2", referred_id: null })]);
    expect(tables.get("profiles")!.some((p) => p.id === sam)).toBe(false);
  });

  test("with it on, a page says the database isn't ready, and everybody else carries on", async () => {
    const w = world("supabase");
    const [sam, founder] = [w.person("sam"), w.founder()];
    const notReady = { ok: false, error: site.NOT_READY };
    expect(await site.ifReady(site.myAffiliate(sam))).toBeNull();
    expect(await site.ifReady(site.senderOf(sam))).toBeNull();
    expect(await site.ifReady(site.foundersList(founder))).toBeNull();
    expect(await site.ifReady(site.nameTaken("maya"))).toBeNull();
    expect(await site.join(sam, { name: "maya", adult: true, ad: true, visa: false })).toEqual(notReady);
    expect(await site.saySender(sam, "maya")).toEqual(notReady);
    expect(await site.leave(sam)).toEqual(notReady);
    functions.set("was", functions.get("pay_affiliates")!);
    functions.delete("pay_affiliates");
    try {
      expect(await site.markPaid(founder, await site.shownToPay([{ ready: [{ id: "1" } as never], off: [], reference: "EXHBT AAAAAA" }]))).toEqual(notReady);
    } finally {
      functions.set("pay_affiliates", functions.get("was")!);
    }
    expect(await site.owedTo(sam)).toBe(0);
    // Signing in, a link and the webhook: none of them throws.
    expect(await site.recordSender({ id: sam, created_at: new Date().toISOString() }, "/build?with=maya")).toBe("/build");
    expect(await site.linkOpened("maya")).toBeNull();
    await site.recordSale({ userId: sam, livemode: true, paid: true, pence: 900, currency: "gbp", plan: "premium", customerId: "cus_1", subscriptionId: "sub_1", at: new Date() });
  });

  test("another fault of the database is not taken for that: Stripe is told, and sends the event again", async () => {
    lacking.clear();
    const w = world("supabase");
    const sam = w.person("sam");
    const was = tables.get("referrals");
    // The second is what the layer over the database says while it can't reach it.
    const faults = [new Error("connection lost"), Object.assign(new Error("Could not query the database for the schema cache. Retrying."), { code: "PGRST002" })];
    for (const fault of faults) {
      tables.set("referrals", null as never);
      Object.defineProperty(tables, "get", { value: (k: string) => { if (k === "referrals") throw fault; return Map.prototype.get.call(tables, k); }, configurable: true });
      try {
        await expect(site.recordSale({ userId: sam, livemode: true, paid: true, pence: 900, currency: "gbp", plan: "premium", customerId: "cus_1", subscriptionId: "sub_1", at: new Date() })).rejects.toThrow(fault.message);
      } finally {
        delete (tables as { get?: unknown }).get;
        tables.set("referrals", was ?? []);
      }
    }
  });
});
