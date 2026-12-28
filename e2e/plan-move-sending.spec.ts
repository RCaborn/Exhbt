import { expect, test } from "@playwright/test";
import { NextRequest } from "next/server";
import Stripe from "stripe";
import { AFFILIATE_PENCE, PRICE_PENCE } from "../lib/entitlements";
import { LEGAL_UPDATED, PLAN_FACTS_UPDATED } from "../lib/legal";
import { londonDay, MOVE_FAILED, OFF_FOR_PREMIUM, paySentence, plusYear } from "../lib/plan-facts";
import { moveNote } from "../lib/plan-move";
import { lacking, on, STORES, tables, type Which } from "./graphs-stores";

/*
 * Moving from Premium to Max (decision 0068) as it is sent: what is asked of Stripe for the coupon and the payment page, and what the
 * webhook does with Stripe's events, on both stores. No page is opened. Stripe and Resend are stand-ins at the network's edge, as in
 * e2e/plan-law-sending.spec.ts. The sum and the words are e2e/plan-move-rules.spec.ts.
 */
const jar = new Map<string, string>();
/* eslint-disable @typescript-eslint/no-require-imports */
const request = require("next/headers") as Record<string, unknown>;
const webhook = require("../app/api/stripe/webhook/route") as { POST(req: Request): Promise<Response> };
const job = require("../app/api/plan-reminders/route") as { POST(req: Request): Promise<Response> };
const clock = require("../lib/clock") as typeof import("../lib/clock");
const billing = require("../app/(app)/account/billing/actions") as typeof import("../app/(app)/account/billing/actions");
const account = require("../app/api/account/delete/route") as { POST(req: NextRequest): Promise<Response> };
const affiliates = require("../lib/affiliates-server") as typeof import("../lib/affiliates-server");
const storeModule = require("../lib/store") as typeof import("../lib/store");
/* eslint-enable @typescript-eslint/no-require-imports */
const realHeaders = { ...request }, realFetch = globalThis.fetch, realEnv = { ...process.env };

type Sub = { id: string; status: string; metadata: Record<string, string>; latest_invoice: { status: string; total: number }; items: { data: { price: { id: string }; current_period_start: number; current_period_end: number }[] } } & Record<string, unknown>;
type Form = Record<string, string>;
let asked: { method: string; path: string; form: Form }[] = [];
let mail: { to: string; subject: string; text: string }[] = [];
/** How many emails to refuse from here on. */
let refuse = 0;
/** Stripe's subscriptions, and its payment pages. */
const subs = new Map<string, Sub>();
const pages = new Map<string, { status: string; expires_at: number; subscription?: unknown }>();
/** What Stripe says to a request in place of its answer: an error, or "away" for no answer at all. */
let says: (method: string, path: string, form: Form) => Record<string, unknown> | "away" | null = () => null;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const NO_SUCH = { error: { type: "invalid_request_error", code: "resource_missing", message: "No such subscription" } };
const payAt = (id: string) => `https://checkout.stripe.test/${id}`;
const network = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(input instanceof Request ? input.url : input), body = String(init?.body ?? "");
  if (url.host === "api.resend.com") {
    if (refuse > 0) return refuse--, json({ message: "down" }, 500);
    const m = JSON.parse(body) as { to: string[]; subject: string; text: string };
    mail.push({ ...m, to: m.to[0]! });
    return json({ id: "email" });
  }
  if (url.host !== "api.stripe.com") throw new Error(`Nothing here should ask ${url.host}`);
  const method = init?.method ?? "GET", path = url.pathname.replace("/v1/", ""), form = Object.fromEntries(new URLSearchParams(method === "POST" ? body : url.search)) as Form;
  asked.push({ method, path, form });
  const no = says(method, path, form);
  if (no === "away") return json({ error: { type: "api_error", message: "Stripe is away" } }, 500);
  if (no) return json({ error: no }, 400);
  if (path.startsWith("prices/")) return json({ id: path.slice(7), object: "price", active: true, type: "recurring", currency: "gbp", recurring: { interval: "year" } });
  if (path === "coupons") return json({ id: `co_${asked.filter((a) => a.path === "coupons").length}`, object: "coupon" });
  if (path === "checkout/sessions") {
    const id = `cs_${pages.size + 1}`;
    pages.set(id, { status: "open", expires_at: Number(form.expires_at ?? Math.floor(Date.now() / 1000) + 24 * 3600) });
    return json({ id, object: "checkout.session", url: payAt(id) });
  }
  if (path.startsWith("checkout/sessions/")) {
    const [, , id, close] = path.split("/"), page = pages.get(id!)!;
    if (close && page.status !== "open") return json({ error: { type: "invalid_request_error", message: "It is closed" } }, 400);
    if (close) page.status = "expired";
    return json({ id, object: "checkout.session", ...page, url: page.status === "open" ? payAt(id!) : null });
  }
  if (path === "invoices/create_preview") return json({ object: "invoice", amount_due: PRICE_PENCE.max });
  if (path === "invoices") return json({ object: "list", has_more: false, data: [{ id: "in_first", object: "invoice", status: "paid", billing_reason: "subscription_create", amount_due: 1104, total: 1104, created: 0 }] });
  if (path.startsWith("invoices/")) return json(NO_SUCH, 404);
  const sub = subs.get(path.replace("subscriptions/", ""));
  if (!sub || (method === "DELETE" && sub.status === "canceled")) return json(NO_SUCH, 404);
  if (method === "DELETE") {
    const comment = new URLSearchParams(body || url.search).get("cancellation_details[comment]");
    asked.at(-1)!.form = Object.fromEntries(new URLSearchParams(body || url.search)) as Form;
    Object.assign(sub, { status: "canceled", ended_at: Math.floor(Date.now() / 1000), cancellation_details: { reason: "cancellation_requested", comment } });
  }
  // Asked for by its number alone, unless they say they want it whole.
  return json({ ...sub, latest_invoice: form["expand[0]"] === "latest_invoice" ? sub.latest_invoice : "in_1" });
};

test.beforeEach(() => {
  Object.assign(request, { headers: async () => new Headers(), cookies: async () => ({ get: (n: string) => (jar.has(n) ? { value: jar.get(n)! } : undefined), has: (n: string) => jar.has(n), set() {}, getAll: () => [] }) });
  Object.assign(process.env, { STRIPE_SECRET_KEY: "sk_test_x", STRIPE_WEBHOOK_SECRET: "whsec_x", STRIPE_PRICE_PREMIUM: "price_p", STRIPE_PRICE_MAX: "price_m", RESEND_API_KEY: "re_x", NEXT_PUBLIC_SITE_URL: "https://app.test", EXHBT_PHASE2: "on" });
  for (const k of ["EXHBT_AFFILIATES", "EXHBT_STRIPE_CANCEL_TEST"]) delete process.env[k];
  globalThis.fetch = network as typeof fetch;
  [asked, mail, refuse, says] = [[], [], 0, () => null];
  for (const m of [pages, subs, jar]) m.clear();
  tables.set("subscriptions", []);
  storeModule.memorySnapshot()?.subscriptions.clear();
});
test.afterEach(() => {
  Object.assign(request, realHeaders);
  globalThis.fetch = realFetch;
  lacking.clear();
  for (const k of Object.keys(process.env)) if (!(k in realEnv)) delete process.env[k];
  Object.assign(process.env, realEnv);
});

/** Runs `work` as if it were another moment. */
async function at<T>(when: string, work: () => Promise<T>): Promise<T> {
  const Real = Date, moment = Real.parse(when);
  globalThis.Date = class extends Real {
    constructor(...of: unknown[]) {
      super(...((of.length ? of : [moment]) as [number]));
    }
    static now = () => moment;
  } as DateConstructor;
  try {
    return await work();
  } finally {
    globalThis.Date = Real;
  }
}
const seconds = (when: string) => Date.parse(when) / 1000;

let n = 0;
function world(which: Which) {
  const { store } = on(which);
  const person = (days = 1) => {
    const email = `mo-${++n}@x.test`, id = `dev-${email}`;
    const created_at = new Date(Date.now() - days * 86_400_000).toISOString();
    if (which === "supabase") tables.set("profiles", [...(tables.get("profiles") ?? []), { id, email, name: "Mo", created_at, affiliate_at: null, affiliate_name: null, affiliate_closed_at: null, affiliate_paused: false }]);
    return { id, email };
  };
  /** A plan as Stripe has it, bought on `began`. */
  const plan = (userId: string, name: "premium" | "max", began: string, over: Record<string, unknown> = {}): Sub => {
    const start = seconds(began), sub: Sub = {
      id: `sub_${++n}`, object: "subscription", customer: "cus_1", status: "active", metadata: { user_id: userId, plan: name }, cancel_at: null, cancel_at_period_end: false, canceled_at: null, ended_at: null, billing_cycle_anchor: start, cancellation_details: { comment: null },
      latest_invoice: { status: "paid", total: PRICE_PENCE[name] },
      items: { data: [{ price: { id: name === "max" ? "price_m" : "price_p" }, current_period_start: start, current_period_end: seconds(plusYear(new Date(began).toISOString())) }] }, ...over,
    };
    subs.set(sub.id, sub);
    return sub;
  };
  /** One of Stripe's events, signed, to the route itself. */
  const event = async (type: string, object: unknown, when: string, previous?: object) => {
    const payload = JSON.stringify({ id: `evt_${++n}`, object: "event", type, created: seconds(when), livemode: false, data: { object, previous_attributes: previous } });
    const send = () => at(when, () => webhook.POST(new Request("https://app.test/api/stripe/webhook", { method: "POST", body: payload, headers: { "stripe-signature": Stripe.webhooks.generateTestHeaderString({ payload, secret: "whsec_x", timestamp: Math.floor(Date.now() / 1000) }) } })));
    return { send, status: (await send()).status };
  };
  const bought = (sub: Sub, userId: string, when: string, over: Record<string, unknown> = {}, type = "checkout.session.completed") =>
    event(type, { id: "cs_1", object: "checkout.session", mode: "subscription", client_reference_id: userId, metadata: sub.metadata, payment_status: "paid", amount_total: 900, currency: "gbp", subscription: sub.id, ...over }, when);
  /** Somebody who bought Premium on 25 December, and Max on the 27th with what was left of it taken off. The money for Max: `paid`, or still on its way. */
  const moving = async (over: { replaces?: string } = {}) => {
    const { id, email } = person();
    const old = plan(id, "premium", "2026-12-25T10:00:00Z");
    await bought(old, id, "2026-12-25T10:00:00Z");
    mail = [];
    const note = moveNote({ replaces: over.replaces ?? old.id, left: 896, days: 363, of: 365, paid: 900 });
    const max = plan(id, "max", MOVED, { metadata: { user_id: id, plan: "max", ...note }, latest_invoice: { status: "paid", total: 1104 } });
    const pays = (paid = true, type?: string) => bought(max, id, MOVED, { amount_total: 1104, payment_status: paid ? "paid" : "unpaid" }, type);
    /** Stripe's own word that the old plan is over, as it stands there. */
    const over_ = () => event("customer.subscription.deleted", subs.get(old.id), "2026-12-27T10:00:02Z");
    return { id, email, old, max, pays, over: over_ };
  };
  const rows = async (userId: string) => Object.fromEntries((await store.listSubscriptions(userId)).map((s) => [s.plan, s.status]));
  return { store, person, plan, event, bought, moving, rows };
}
const MOVED = "2026-12-27T10:00:00Z";
const ended = () => asked.filter((a) => a.method === "DELETE");
const subjects = () => mail.map((m) => m.subject);

test.describe("What goes to Stripe", () => {
  const press = async (plan: "premium" | "max", left?: number | string, ticked = true) => {
    const form = new FormData();
    if (ticked) form.set("startNow", "on");
    if (left !== undefined) form.set("left", String(left));
    const e = (await billing.startCheckout(plan, form).then(() => null, (e: unknown) => e)) as { digest?: string } | null;
    return decodeURIComponent(e?.digest?.split(";").slice(2, -2).join(";") ?? "");
  };
  const ORDER = "/account/billing/order?plan=max";
  const made = () => asked.filter((a) => a.path === "checkout/sessions").map((a) => a.form);
  const coupons = () => asked.filter((a) => a.path === "coupons").map((a) => a.form);
  /** Logged in, on a plan bought on 25 December at ten. */
  const buyer = async (plan: "premium" | "max" = "premium", over: Record<string, unknown> = {}, status = "active") => {
    const w = world("memory"), who = w.person();
    jar.set("exhbt_dev_user", who.email);
    const sub = w.plan(who.id, plan, "2026-12-25T10:00:00Z", { status, ...over });
    await w.store.upsertSubscription({ userId: who.id, plan, status, customerId: "cus_1", subscriptionId: sub.id, renewsAt: "2027-12-25T10:00:00.000Z", lastEventAt: null });
    return { ...w, ...who, sub };
  };
  const now = <T>(work: () => Promise<T>) => at(MOVED, work);

  test("what's left of Premium goes as a coupon for this page alone, and the page names the plan it replaces, today's sum and £20 every year", async () => {
    const { id, sub, store } = await buyer();
    expect(await now(() => press("max", 896))).toBe(payAt("cs_1"));
    expect(coupons()).toEqual([{ amount_off: "896", currency: "gbp", duration: "once", max_redemptions: "1", redeem_by: String(seconds(MOVED) + 25 * 3600), name: OFF_FOR_PREMIUM }]);
    expect(OFF_FOR_PREMIUM).toBe("What’s left of Premium");
    expect(OFF_FOR_PREMIUM.length).toBeLessThanOrEqual(40);
    const note = moveNote({ replaces: sub.id, left: 896, days: 363, of: 365, paid: 900 });
    const kept = (at: string) => Object.fromEntries(Object.entries({ user_id: id, plan: "max", ...note }).map(([k, v]) => [`${at}[${k}]`, v]));
    expect(made()).toEqual([{
      mode: "subscription", "line_items[0][price]": "price_m", "line_items[0][quantity]": "1", customer: "cus_1", client_reference_id: id, ...kept("metadata"), ...kept("subscription_data[metadata]"),
      "discounts[0][coupon]": "co_1", success_url: "https://app.test/account/billing?status=moved", cancel_url: "https://app.test/account/billing?status=cancelled", submit_type: "pay",
      "custom_text[submit][message]": "When you press the button to pay, you agree to pay £11.04 now and £20 every year until you end your plan. Premium stops as soon as your payment goes through.",
    }]);
    // A discount of ours and a box for codes are refused together, so the box stays out.
    expect(made()[0]).not.toHaveProperty("allow_promotion_codes");
    const props = { left: 896, replaces: sub.id };
    expect((await store.eventsNamed(["start_now_requested", "checkout_opened"], id)).map((e) => e.props)).toEqual([
      { plan: "max", price: "£20 a year", terms: LEGAL_UPDATED.terms, facts: PLAN_FACTS_UPDATED, ...props },
      { plan: "max", price: "price_m", facts: PLAN_FACTS_UPDATED, session: "cs_1", ...props },
    ]);
    // Nothing is done to Premium until they have paid.
    expect([ended(), subs.get(sub.id)!.status]).toEqual([[], "active"]);
  });

  test("a word Stripe refuses for the button, and a customer it doesn't know, never cost them what came off", async () => {
    const word = { type: "invalid_request_error", param: "submit_type", message: "Invalid submit_type" };
    const unknown = { type: "invalid_request_error", code: "resource_missing", param: "customer", message: "No such customer" };
    for (const refuses of [(f: Form) => f.submit_type && word, (f: Form) => f.customer && unknown, (f: Form) => (f.customer ? unknown : f.submit_type && word)]) {
      await buyer();
      [asked, says] = [[], (_, path, form) => (path === "checkout/sessions" && refuses(form)) || null];
      pages.clear();
      expect(await now(() => press("max", 896))).toBe(payAt("cs_1"));
      expect(coupons()).toHaveLength(1);
      expect(made().length).toBeGreaterThan(1);
      for (const form of made()) expect(form).toMatchObject({ "discounts[0][coupon]": "co_1", "metadata[left]": "896" });
    }
  });

  test("a coupon Stripe won't make, or won't take, opens nothing: never the page without it", async () => {
    for (const [refused, pagesAsked] of [["coupons", 0], ["checkout/sessions", 1]] as const) {
      const { store, id } = await buyer();
      [asked, says] = [[], (_, path) => (path === refused ? { type: "invalid_request_error", param: "discounts[0][coupon]", message: "Coupon expired: co_1" } : null)];
      expect(await now(() => press("max", 896))).toBe(`/account/billing?status=error&reason=${MOVE_FAILED}`);
      expect(made()).toHaveLength(pagesAsked);
      expect(pages.size).toBe(0);
      expect(await store.eventsNamed(["checkout_opened"], id)).toEqual([]);
    }
  });

  test("a sum that isn't today's any more sends nothing to Stripe, and shows the page again", async () => {
    const { sub, store, id } = await buyer();
    // Midnight has passed in London. The number in the form is never used.
    for (const left of [899, 0, 2000, "896.0", "", undefined]) expect(await now(() => press("max", left)), String(left)).toBe(`${ORDER}&status=changed`);
    expect(await at("2026-12-28T00:00:01Z", () => press("max", 896))).toBe(`${ORDER}&status=changed`);
    // What they paid was less than the page had it.
    sub.latest_invoice.total = 450;
    expect(await now(() => press("max", 896))).toBe(`${ORDER}&status=changed`);
    expect(asked.map((a) => a.path)).toEqual(asked.map(() => `subscriptions/${sub.id}`));
    expect(await store.eventsNamed(["start_now_requested"], id)).toEqual([]);
    expect(await now(() => press("max", 448))).toBe(payAt("cs_1"));
    expect(coupons()[0]).toMatchObject({ amount_off: "448" });
  });

  test("Premium that ended while the page was open isn't sold at the whole price without a word, and nor is one that started", async () => {
    const w = await buyer();
    await w.store.upsertSubscription({ userId: w.id, plan: "premium", status: "canceled", customerId: "cus_1", subscriptionId: w.sub.id, renewsAt: null, lastEventAt: null });
    expect(await now(() => press("max", 896))).toBe(`${ORDER}&status=changed`);
    expect(asked).toEqual([]);
    // Now they've seen £20, and it is a first order like any other.
    expect(await now(() => press("max"))).toBe(payAt("cs_1"));
    expect(made()[0]).toMatchObject({ allow_promotion_codes: "true", "custom_text[submit][message]": paySentence("max"), success_url: "https://app.test/account/billing?status=success" });
    expect(coupons()).toEqual([]);
    expect(JSON.stringify(made())).not.toMatch(/replaces|discounts/);
  });

  test("without the tick nothing goes", async () => {
    await buyer();
    expect(await now(() => press("max", 896, false))).toBe(`${ORDER}&status=agree#start-now`);
    expect(asked.every((a) => a.method === "GET")).toBe(true);
  });

  test("who can move: Premium that is paid, set to end or not; not one whose payment hasn't come, not down, and not from a plan we gave", async () => {
    await buyer("premium", { cancel_at_period_end: true, cancel_at: seconds("2027-12-25T10:00:00Z") });
    expect(await now(() => press("max", 896))).toBe(payAt("cs_1"));
    const no = async (status: string, plan: "premium" | "max", ...of: Parameters<typeof buyer>) => {
      const w = await buyer(...of);
      asked = [];
      expect(await now(() => press(plan, 896))).toBe(`/account/billing?status=${status}`);
      expect([made(), coupons()]).toEqual([[], []]);
      return w;
    };
    await no("unpaid", "max", "premium", { latest_invoice: { status: "open", total: 900 } }, "past_due");
    // An invoice of a founder's own may have been paid since the one that was turned down.
    await no("unpaid", "max", "premium", { latest_invoice: { status: "paid", total: 900 } }, "past_due");
    // Stripe hasn't had the money, and we haven't heard yet that the card was turned down.
    for (const status of ["open", "draft", "void", "uncollectible"]) await no("unpaid", "max", "premium", { latest_invoice: { status, total: 900 } });
    await no("already", "premium", "premium");
    await no("already", "max", "max");
    await no("already", "premium", "max");
    // Moved up in Stripe by hand, and not known here yet.
    await no("already", "max", "premium", { items: { data: [{ price: { id: "price_m" }, current_period_start: seconds("2026-12-25T10:00:00Z"), current_period_end: seconds("2027-12-25T10:00:00Z") }] } });
    const w = await buyer();
    await w.store.upsertSubscription({ userId: w.id, plan: "premium", status: "active", customerId: null, subscriptionId: "comp_1", renewsAt: null, lastEventAt: null });
    asked = [];
    expect(await now(() => press("max"))).toBe("/account/billing?status=already");
    expect(asked).toEqual([]);
  });

  test("when Stripe can't be asked, or says that Premium is over and we don't know yet, nothing is sent and they're told", async () => {
    const { sub } = await buyer();
    says = (_, path) => (path.startsWith("subscriptions/") ? "away" : null);
    expect(await now(() => press("max", 896))).toBe(`${ORDER}&status=away`);
    says = () => null;
    sub.status = "canceled";
    expect(await now(() => press("max", 896))).toBe(`${ORDER}&status=away`);
    expect([made(), coupons()]).toEqual([[], []]);
  });

  test("on the last day the page closes as Premium's year ends, so that nobody pays for a renewal too; with less than half an hour left there is none", async () => {
    await buyer();
    expect(await at("2027-12-24T12:00:00Z", () => press("max", 3))).toBe(payAt("cs_1"));
    expect(made()[0]).toMatchObject({ expires_at: String(seconds("2027-12-25T10:00:00Z")), "discounts[0][coupon]": "co_1" });
    // The day itself: nothing is left, so there is no coupon, and no box for a code either.
    expect(await at("2027-12-25T08:00:00Z", () => press("max", 0))).toBe(payAt("cs_2"));
    expect(coupons()).toHaveLength(1);
    const last = made()[1]!;
    expect(last["custom_text[submit][message]"]).toContain("you agree to pay £20 now and £20 every year");
    expect(JSON.stringify(last)).not.toMatch(/discounts|allow_promotion_codes/);
    expect(await at("2027-12-25T09:40:00Z", () => press("max", 0))).toBe("/account/billing?status=soon");
    expect(made()).toHaveLength(2);
  });

  test("one payment page at a time: the same order goes back to it, and another sum, or the order of before they had Premium, closes it", async () => {
    const { store, id } = await buyer();
    // Max as a first plan, opened in another tab before Premium was bought.
    pages.set("cs_1", { status: "open", expires_at: seconds(MOVED) + 7200 });
    await at("2026-12-27T09:00:00Z", () => store.logEvent("checkout_opened", id, { plan: "max", price: "price_m", facts: PLAN_FACTS_UPDATED, session: "cs_1" }));
    expect(await now(() => press("max", 896))).toBe(payAt("cs_2"));
    expect(await now(() => press("max", 896))).toBe(payAt("cs_2"));
    expect([coupons().length, made().length]).toEqual([1, 1]);
    expect(await at("2026-12-28T09:00:00Z", () => press("max", 893))).toBe(payAt("cs_3"));
    expect([...pages.values()].map((p) => p.status)).toEqual(["expired", "expired", "open"]);
    expect(coupons().map((c) => c.amount_off)).toEqual(["896", "893"]);
    // The same sum off another Premium of theirs, which that page would leave running.
    await at("2026-12-28T09:00:00Z", () => store.logEvent("checkout_opened", id, { plan: "max", price: "price_m", facts: PLAN_FACTS_UPDATED, session: "cs_3", left: 893, replaces: "sub_before" }));
    expect(await at("2026-12-28T09:00:00Z", () => press("max", 893))).toBe(payAt("cs_4"));
    expect(pages.get("cs_3")!.status).toBe("expired");
  });

  test("somebody who bought Premium an hour ago can move, and somebody who has just paid for Max isn't asked again", async () => {
    const { store, id, sub } = await buyer();
    pages.set("cs_1", { status: "complete", expires_at: seconds(MOVED) + 7200, subscription: sub });
    await at("2026-12-27T09:00:00Z", () => store.logEvent("checkout_opened", id, { plan: "premium", price: "price_p", facts: PLAN_FACTS_UPDATED, session: "cs_1" }));
    expect(await now(() => press("max", 896))).toBe(payAt("cs_2"));
    Object.assign(pages.get("cs_2")!, { status: "complete", subscription: { id: "sub_max", object: "subscription", status: "active" } });
    expect(await now(() => press("max", 896))).toBe("/account/billing?status=moved");
    expect(made()).toHaveLength(1);
  });

  test("somebody who paid for Max days ago isn't sold it again while Stripe's word about it is late", async () => {
    await buyer();
    expect(await now(() => press("max", 896))).toBe(payAt("cs_1"));
    Object.assign(pages.get("cs_1")!, { status: "complete", subscription: { id: "sub_max", object: "subscription", status: "active" } });
    expect(await at("2026-12-29T10:00:01Z", () => press("max", 891))).toBe("/account/billing?status=moved");
    expect(made()).toHaveLength(1);
    // One that nobody paid on, and that has closed by itself since, is no reason to stop.
    Object.assign(pages.get("cs_1")!, { status: "expired", subscription: null });
    expect(await at("2026-12-29T10:00:01Z", () => press("max", 891))).toBe(payAt("cs_2"));
  });

  test("when Stripe doesn't say whether the last page was paid, or doesn't close it, a move opens no other; one that Stripe doesn't know is no reason to stop", async () => {
    const { store, id } = await buyer();
    expect(await now(() => press("max", 896))).toBe(payAt("cs_1"));
    for (const method of ["GET", "POST"]) {
      says = (how, path) => (how === method && path.startsWith("checkout/sessions/") ? "away" : null);
      if (method === "GET") expect(await now(() => press("max", 896)), method).toBe(`${ORDER}&status=away`);
      // Another day, another sum: the first page has to be closed before there is a second.
      else expect(await at("2026-12-28T09:00:00Z", () => press("max", 893)), method).toBe(`${ORDER}&status=away`);
      expect([made().length, pages.size]).toEqual([1, 1]);
    }
    says = (how, path) => (path.startsWith("checkout/sessions/") ? { type: "invalid_request_error", code: "resource_missing", message: "No such checkout.session" } : null);
    await store.logEvent("checkout_opened", id, { plan: "premium", price: "price_p", facts: PLAN_FACTS_UPDATED, session: "cs_test_gone" });
    expect(await now(() => press("max", 896))).toBe(payAt("cs_2"));
  });

  test("with 60 days or less of Premium left they pay by card, so that the money can't come after Premium has renewed", async () => {
    await buyer();
    for (const [when, left, page] of [["2027-10-25T10:00:00Z", 151, "cs_1"], ["2027-10-26T10:00:00Z", 148, "cs_2"], ["2027-12-24T12:00:00Z", 3, "cs_3"]] as const) expect(await at(when, () => press("max", left)), when).toBe(payAt(page));
    expect(made().map((f) => f["allowed_payment_method_types[0]"])).toEqual([undefined, "card", "card"]);
  });
});

for (const which of STORES)
  test.describe(`The webhook, ${which}`, () => {
    test("Max is saved, then Premium ends at once with nothing given or taken for it, then one email says so", async () => {
      const w = world(which), m = await w.moving();
      const paid = await m.pays();
      expect(paid.status).toBe(200);
      expect(ended()).toEqual([{ method: "DELETE", path: `subscriptions/${m.old.id}`, form: { "cancellation_details[comment]": `Moved to Max: ${m.max.id}` } }]);
      expect(await w.store.planFor(m.id)).toBe("max");
      expect(subjects()).toEqual(["Your Max plan has started"]);
      expect(mail[0]!.text).toContain("Max takes the place of Premium. Premium has stopped, and nothing more is taken for it.");
      expect(mail[0]!.text).toContain("£11.04 on 27 December 2026: £20 for a year of Max, less £8.96 for the 363 days you had left of Premium.");
      // Our proof: which plan it took the place of, and what came off.
      const [, kept] = await w.store.eventsNamed(["plan_confirmation_emailed"], m.id);
      expect(kept!.props).toMatchObject({ plan: "max", subscription: m.max.id, replaces: m.old.id, left: 896 });
      // Stripe's word about Premium, and both events again: no email, nothing ended twice.
      expect((await m.over()).status).toBe(200);
      expect((await paid.send()).status).toBe(200);
      expect((await m.over()).status).toBe(200);
      expect([subjects(), ended().length, await w.rows(m.id)]).toEqual([["Your Max plan has started"], 1, { premium: "canceled", max: "active" }]);
    });

    test("Stripe's word that Premium is over may come in the middle, and twice: still no email about it, and one about Max", async () => {
      const w = world(which), m = await w.moving();
      let sent = 0;
      says = (method) => {
        // It ends there, and the event about it is here before our own request has its answer.
        if (method === "DELETE" && !sent++) Object.assign(subs.get(m.old.id)!, { status: "canceled", ended_at: seconds(MOVED), cancellation_details: { reason: "cancellation_requested", comment: `Moved to Max: ${m.max.id}` } });
        return null;
      };
      expect((await m.pays()).status).toBe(200);
      expect([(await m.over()).status, (await m.over()).status]).toEqual([200, 200]);
      expect(subjects()).toEqual(["Your Max plan has started"]);
      expect(await w.rows(m.id)).toEqual({ premium: "canceled", max: "active" });
    });

    test("a Premium that they ended themselves still has its email, whatever they wrote to Stripe as they did", async () => {
      const w = world(which), m = await w.moving();
      Object.assign(m.old, { status: "canceled", ended_at: seconds("2026-12-26T10:00:00Z"), cancellation_details: { reason: "cancellation_requested", comment: "I moved to Maxwell Street" } });
      expect((await m.over()).status).toBe(200);
      expect(subjects()).toEqual(["You’ve ended your Premium plan. It stopped on 26 December 2026"]);
    });

    test("if Premium can't be ended, or Stripe doesn't answer, the event is asked for again: Max is saved, and no email has said that Premium stopped", async () => {
      for (const method of ["DELETE", "GET"]) {
        const w = world(which), m = await w.moving();
        says = (how, path) => (how === method && path === `subscriptions/${m.old.id}` ? "away" : null);
        const paid = await m.pays();
        expect(paid.status).toBe(500);
        expect([await w.store.planFor(m.id), subjects(), subs.get(m.old.id)!.status]).toEqual(["max", [], "active"]);
        says = () => null;
        expect((await paid.send()).status).toBe(200);
        expect([subjects(), subs.get(m.old.id)!.status]).toEqual([["Your Max plan has started"], "canceled"]);
      }
    });

    test("an email that couldn't go is sent the second time, and Premium isn't ended twice", async () => {
      const w = world(which), m = await w.moving();
      refuse = 1;
      const paid = await m.pays();
      expect([paid.status, ended().length]).toEqual([500, 1]);
      expect((await paid.send()).status).toBe(200);
      expect((await paid.send()).status).toBe(200);
      expect([subjects(), ended().length]).toEqual([["Your Max plan has started"], 1]);
      expect(mail[0]!.text).toContain("Premium has stopped, and nothing more is taken for it.");
    });

    test("money that takes days: both plans are on and Max counts, and Premium ends when it comes", async () => {
      const w = world(which), m = await w.moving();
      expect((await m.pays(false)).status).toBe(200);
      expect([ended(), await w.rows(m.id), await w.store.planFor(m.id)]).toEqual([[], { premium: "active", max: "active" }, "max"]);
      expect(subjects()).toEqual(["Your Max plan has started"]);
      expect(mail[0]!.text).toContain("Premium stops when your payment goes through, and nothing more is taken for it after that. If the payment doesn’t go through, you keep Premium.");
      expect(mail[0]!.text).not.toContain("Premium has stopped, and");
      expect((await m.pays(true, "checkout.session.async_payment_succeeded")).status).toBe(200);
      expect((await m.over()).status).toBe(200);
      expect([ended().length, await w.rows(m.id), subjects()]).toEqual([1, { premium: "canceled", max: "active" }, ["Your Max plan has started"]]);
      // The first event again, late: it still says that nothing has been paid, and changes nothing.
      expect((await m.pays(false)).status).toBe(200);
      expect([ended().length, subjects().length]).toEqual([1, 1]);
    });

    test("money that was turned down and comes when Stripe tries again ends Premium too: only the invoice says so", async () => {
      const w = world(which), m = await w.moving();
      const bill = (reason: string) => ({ id: "in_1", object: "invoice", billing_reason: reason, created: seconds(MOVED), status: "paid", amount_due: 1104, total: 1104, parent: { type: "subscription_details", subscription_details: { subscription: m.max.id } } });
      await m.pays(false);
      m.max.status = "past_due";
      expect((await w.event("invoice.payment_failed", bill("subscription_create"), "2026-12-31T10:00:00Z")).status).toBe(200);
      expect([ended(), subs.get(m.old.id)!.status]).toEqual([[], "active"]);
      m.max.status = "active";
      says = (method) => (method === "DELETE" ? "away" : null);
      const paid = await w.event("invoice.paid", bill("subscription_create"), "2027-01-03T10:00:00Z");
      expect([paid.status, subs.get(m.old.id)!.status]).toEqual([500, "active"]);
      says = () => null;
      asked = [];
      expect([(await paid.send()).status, (await paid.send()).status, (await m.over()).status]).toEqual([200, 200, 200]);
      expect(ended()).toEqual([{ method: "DELETE", path: `subscriptions/${m.old.id}`, form: { "cancellation_details[comment]": `Moved to Max: ${m.max.id}` } }]);
      expect([await w.rows(m.id), subjects()]).toEqual([{ premium: "canceled", max: "active" }, ["Your Max plan has started"]]);
      // A renewal of Max a year on ends nothing: whatever Premium runs by then has been paid for since.
      const again = await w.moving();
      await again.pays(false);
      asked = [];
      expect((await w.event("invoice.paid", { ...bill("subscription_cycle"), parent: { type: "subscription_details", subscription_details: { subscription: again.max.id } } }, "2027-12-27T10:00:00Z")).status).toBe(200);
      expect(ended()).toEqual([]);
    });

    test("the invoice's event may come first, as it often does: Premium ends once, and the one email says that it has", async () => {
      const w = world(which), m = await w.moving();
      const bill = { id: "in_1", object: "invoice", billing_reason: "subscription_create", status: "paid", parent: { type: "subscription_details", subscription_details: { subscription: m.max.id } } };
      expect((await w.event("invoice.paid", bill, MOVED)).status).toBe(200);
      expect([ended().length, m.old.status, await w.store.planFor(m.id), subjects()]).toEqual([1, "canceled", "max", []]);
      expect([(await m.over()).status, (await m.pays()).status]).toEqual([200, 200]);
      expect([ended().length, await w.rows(m.id), subjects()]).toEqual([1, { premium: "canceled", max: "active" }, ["Your Max plan has started"]]);
      expect(mail[0]!.text).toContain("Premium has stopped, and nothing more is taken for it.");
    });

    test("a Premium that a founder ends and pays back closes the page that would still take it off Max, and no other page", async () => {
      for (const [replaces, status] of [[true, "expired"], [false, "open"]] as const) {
        const w = world(which), m = await w.moving(), id = `cs_${++n}`;
        pages.set(id, { status: "open", expires_at: Math.floor(Date.now() / 1000) + 7200 });
        await w.store.logEvent("checkout_opened", m.id, { plan: "max", price: "price_m", facts: PLAN_FACTS_UPDATED, session: id, ...(replaces && { left: 896, replaces: m.old.id }) });
        Object.assign(m.old, { status: "canceled", ended_at: seconds(MOVED), cancellation_details: { reason: "cancellation_requested", comment: null } });
        // Stripe not answering is no reason to keep back the email.
        if (replaces) says = (_, path) => (path.endsWith("/expire") ? "away" : null);
        const over = await m.over();
        expect([over.status, subjects()]).toEqual([200, ["You’ve ended your Premium plan. It stopped on 27 December 2026"]]);
        says = () => null;
        expect((await over.send()).status).toBe(200);
        expect(pages.get(id)!.status).toBe(status);
        mail = [];
      }
    });

    test("money that never comes leaves them on Premium", async () => {
      const w = world(which), m = await w.moving();
      await m.pays(false);
      Object.assign(m.max, { status: "canceled", ended_at: seconds("2027-01-03T10:00:00Z"), cancellation_details: { reason: "payment_failed", comment: null } });
      expect((await w.event("customer.subscription.deleted", m.max, "2027-01-03T10:00:00Z")).status).toBe(200);
      expect([ended(), await w.store.planFor(m.id), await w.rows(m.id)]).toEqual([[], "premium", { premium: "active", max: "canceled" }]);
      expect(mail[1]!.text).toContain("This doesn’t change your other plan, Premium.");
      expect(mail[1]!.text).not.toMatch(/£8\.96|get all of that back/);
    });

    test("an event about Max that comes once Max is over ends nothing: Premium is all they have", async () => {
      const w = world(which), m = await w.moving();
      Object.assign(m.max, { status: "canceled", ended_at: seconds("2026-12-27T12:00:00Z"), cancellation_details: { reason: "cancellation_requested", comment: null } });
      expect((await m.pays()).status).toBe(200);
      const bill = { id: "in_1", object: "invoice", billing_reason: "subscription_create", status: "paid", parent: { type: "subscription_details", subscription_details: { subscription: m.max.id } } };
      expect((await w.event("invoice.paid", bill, MOVED)).status).toBe(200);
      expect([ended(), await w.store.planFor(m.id), subjects()]).toEqual([[], "premium", []]);
    });

    test("Premium that is over already, or that Stripe has never heard of, is no reason to fail", async () => {
      const w = world(which);
      for (const gone of [true, false]) {
        const m = await w.moving();
        if (gone) subs.delete(m.old.id);
        else Object.assign(m.old, { status: "canceled", ended_at: seconds("2026-12-27T09:59:00Z") });
        asked = [];
        expect((await m.pays()).status).toBe(200);
        expect([ended(), subjects()]).toEqual([[], ["Your Max plan has started"]]);
        mail = [];
      }
    });

    test("somebody else's plan is never ended, whatever the order names", async () => {
      const w = world(which), other = w.person(), theirs = w.plan(other.id, "premium", "2026-12-25T10:00:00Z");
      const m = await w.moving({ replaces: theirs.id });
      expect((await m.pays()).status).toBe(200);
      expect([ended(), theirs.status, m.old.status]).toEqual([[], "active", "active"]);
      expect(subjects()).toEqual(["Your Max plan has started"]);
      expect(mail[0]!.text).not.toContain("takes the place of Premium");
    });

    test("a first order of Max ends nothing, asks for nothing more, and has the email it had", async () => {
      const w = world(which), { id } = w.person(), max = w.plan(id, "max", MOVED);
      expect((await w.bought(max, id, MOVED, { amount_total: 2000 })).status).toBe(200);
      expect(asked.map((a) => [a.method, a.path])).toEqual([["GET", `subscriptions/${max.id}`]]);
      expect(mail[0]!.text).toContain("£20 on 27 December 2026, then £20 every year.");
      expect(mail[0]!.text).not.toMatch(/Premium has|came off/);
    });

    test("whoever sent them gets £5 for the first plan, no second for the move, and keeps the one", async () => {
      process.env.EXHBT_AFFILIATES = "on";
      const w = world(which), sender = w.person(400), founder = w.person(400);
      const name = `mo${sender.id.replace(/\D/g, "")}x`;
      if (which === "memory") for (const p of [sender]) storeModule.memorySnapshot()!.profiles.set(p.id, { userId: p.id, name: "Mo", createdAt: "2025-01-01T00:00:00.000Z", layout: {} } as never);
      expect(await affiliates.join(sender.id, { name, adult: true, ad: true, visa: false })).toEqual({ ok: true });
      const { id } = w.person();
      if (which === "memory") storeModule.memorySnapshot()!.profiles.set(id, { userId: id, name: "Mo", createdAt: "2026-12-24T10:00:00.000Z", layout: {} } as never);
      else Object.assign(tables.get("profiles")!.find((p) => p.id === id)!, { created_at: "2026-12-24T10:00:00.000Z" });
      expect(await w.store.setReferrer(id, sender.id)).toBe(true);
      const old = w.plan(id, "premium", "2026-12-25T10:00:00Z");
      expect((await w.bought(old, id, "2026-12-25T10:00:00Z")).status).toBe(200);
      const first = await w.store.getReferral(id);
      expect(first).toMatchObject({ status: "earned", plan: "premium", pence: 900, reward: AFFILIATE_PENCE });
      const max = w.plan(id, "max", MOVED, { metadata: { user_id: id, plan: "max", ...moveNote({ replaces: old.id, left: 896, days: 363, of: 365, paid: 900 }) } });
      const paid = await w.bought(max, id, MOVED, { amount_total: 1104 });
      await paid.send();
      await w.event("customer.subscription.deleted", subs.get(old.id), "2026-12-27T10:00:02Z");
      expect(await w.store.getReferral(id)).toEqual(first);
      // Asked on the 1st, Stripe has the first payment as it was: a move refunds nothing, so the £5 stands.
      if (which === "supabase") tables.get("profiles")!.find((p) => p.id === founder.id)!.role = "exhbt_admin";
      else (storeModule.memorySnapshot()!.admins ??= new Set()).add(founder.id);
      const list = await affiliates.foundersList(founder.id, new Date("2027-02-01T10:00:00Z"), async () => ({ pence: 900, refunded: 0, disputed: false, card: null }));
      expect(JSON.stringify(list)).toContain(sender.id);
      expect((await w.store.getReferral(id))!.voidedAt).toBeNull();
      // Bought Premium with nobody's link, and came by one before the move: that is no first year.
      const late = await w.moving();
      await w.store.setReferrer(late.id, sender.id);
      await late.pays();
      expect((await w.store.getReferral(late.id))!.status).toBe("pending");
    });

    test("ending Max in the first 14 days says that both sums come back; a year on, only the renewal is spoken of", async () => {
      const w = world(which), m = await w.moving();
      await m.pays();
      mail = [];
      const end = m.max.items.data[0]!.current_period_end, before = { cancel_at_period_end: false, cancel_at: null, canceled_at: null };
      await w.event("customer.subscription.updated", { ...m.max, cancel_at_period_end: true, cancel_at: end, canceled_at: seconds("2026-12-30T10:00:00Z") }, "2026-12-30T10:00:00Z", before);
      // A founder then stops it at once, and pays them back.
      await w.event("customer.subscription.deleted", { ...m.max, status: "canceled", ended_at: seconds("2026-12-31T10:00:00Z") }, "2026-12-31T10:00:00Z");
      expect(subjects()).toEqual(["You’ve ended your Max plan. It stops on 27 December 2027", "You’ve ended your Max plan. It stopped on 31 December 2026"]);
      for (const { text } of mail) expect(text).toContain("so you can still get all of that back, and the £8.96 that came off for Premium.");

      const later = await w.moving();
      await later.pays();
      mail = [];
      Object.assign(later.max.items.data[0]!, { current_period_start: seconds("2027-12-27T10:00:00Z"), current_period_end: seconds("2028-12-27T10:00:00Z") });
      const again = seconds("2028-12-27T10:00:00Z");
      await w.event("customer.subscription.updated", { ...later.max, cancel_at_period_end: true, cancel_at: again, canceled_at: seconds("2027-12-29T10:00:00Z") }, "2027-12-29T10:00:00Z", before);
      expect(mail[0]!.text).toContain("You paid on 27 December 2027, so you can still get all of that back. Email");
    });

    test("the reminders before its first renewal say £20, and nothing of what they paid on the day they moved", async () => {
      const w = world(which), m = await w.moving();
      await m.pays();
      await m.over();
      mail = [];
      const hour = clock.onTheHour({ fetch: (req) => job.POST(req) });
      for (const when of ["2027-11-20T09:00:00Z", "2027-12-15T09:00:00Z"]) await at(when, () => hour({}, {}, {}));
      expect(mail.map((x) => [x.to, x.subject])).toEqual([1, 2].map(() => [m.email, "Your Max plan renews on 27 December 2027 for £20"]));
      for (const { text } of mail) {
        expect(text).toContain("You’ll be charged £20 on 27 December 2027, unless you end your plan before then.");
        expect(text).not.toMatch(/Last time|11\.04|8\.96|usual|more\./);
      }
    });
  });

test.describe("An account deleted in between", () => {
  const gone = () => account.POST(new NextRequest("https://app.test/api/account/delete", { method: "POST", body: new URLSearchParams({ confirm: "yes" }), headers: { accept: "application/json" } }));

  test("deleting it closes the page for the move, ends both plans if it was paid a moment ago, and leaves no number of either plan behind", async () => {
    const w = world("memory"), m = await w.moving();
    jar.set("exhbt_dev_user", m.email);
    await m.pays(false);
    await w.store.logEvent("checkout_opened", m.id, { plan: "max", price: "price_m", facts: PLAN_FACTS_UPDATED, session: "cs_1", left: 896, replaces: m.old.id });
    pages.set("cs_1", { status: "open", expires_at: Math.floor(Date.now() / 1000) + 3600 });
    const from = storeModule.memorySnapshot()!.events.filter((e) => e.userId === m.id);
    expect(from.some((e) => e.props.replaces === m.old.id)).toBe(true);
    expect(await (await gone()).json()).toMatchObject({ deleted: true });
    expect([pages.get("cs_1")!.status, m.old.status, m.max.status]).toEqual(["expired", "canceled", "canceled"]);
    expect(from.length).toBeGreaterThan(2);
    expect(JSON.stringify(from)).not.toMatch(/sub_|cs_/);
  });

  test("a payment for Max that comes after the account has gone is ended and shown to the founders, with no email and no second ending", async () => {
    const w = world("supabase"), m = await w.moving();
    // The account's Premium was ended with it.
    Object.assign(m.old, { status: "canceled", ended_at: seconds(MOVED) });
    tables.set("profiles", tables.get("profiles")!.filter((p) => p.id !== m.id));
    tables.set("subscriptions", []);
    asked = [];
    expect((await m.pays()).status).toBe(200);
    expect(ended().map((a) => a.path)).toEqual([`subscriptions/${m.max.id}`]);
    expect(mail).toEqual([]);
    expect(tables.get("events")!.filter((e) => e.name === "paid_without_account").map((e) => (e.props as { subscription: string }).subscription)).toContain(m.max.id);
  });
});

test("the days in these tests are London's, as the site counts them", () => {
  expect(londonDay(MOVED)).toBe("2026-12-27");
});
